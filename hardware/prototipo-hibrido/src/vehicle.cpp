#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <Preferences.h>
#include <TinyGPSPlus.h>
#include <ArduinoJson.h>
#include "radio_config.h"

#if __has_include("device_config.local.h")
#include "device_config.local.h"
#else
#include "device_config.example.h"
#endif
// Set true to demonstrate the radio link without needing to disconnect Wi-Fi.
constexpr bool FORCE_LORA = false;
enum class LinkMode { Auto, WiFiOnly, LoRaOnly, Offline };
LinkMode linkMode = FORCE_LORA ? LinkMode::LoRaOnly : LinkMode::Auto;
String commandLine;
bool discardCommand = false;
constexpr int GPS_RX = 16, GPS_TX = 17, SOS = 27;
constexpr int LED_GPS = 25, LED_LORA = 26, LED_SOS = 33;
constexpr unsigned long REPORT_MS = 5000;
TinyGPSPlus gps;
HardwareSerial gpsSerial(2);
Preferences preferences;
char bootId[9];
uint32_t sequence = 0, sosCount = 0, confirmedSOS = 0;
bool radioReady = false, raw = HIGH, stable = HIGH, lastLoRa = false;
unsigned long buttonChanged = 0, lastReport = 0;

void serviceInputs() {
  while (gpsSerial.available()) gps.encode(gpsSerial.read());
  while (Serial.available()) {
    const char c = char(Serial.read());
    if (c == '\r') continue;
    if (c != '\n') {
      if (!discardCommand) commandLine += c;
      if (commandLine.length() > 32) { commandLine = ""; discardCommand = true; }
      continue;
    }
    if (!discardCommand) {
      commandLine.trim(); commandLine.toUpperCase();
      if (commandLine == "LINK AUTO") linkMode = LinkMode::Auto;
      else if (commandLine == "LINK WIFI") linkMode = LinkMode::WiFiOnly;
      else if (commandLine == "LINK LORA") linkMode = LinkMode::LoRaOnly;
      else if (commandLine == "LINK OFFLINE") linkMode = LinkMode::Offline;
      else Serial.println("Comandos: LINK AUTO / LINK WIFI / LINK LORA / LINK OFFLINE");
      Serial.printf("Modo enlace: %s\n", linkMode == LinkMode::Auto ? "AUTO" : linkMode == LinkMode::WiFiOnly ? "WIFI" : linkMode == LinkMode::LoRaOnly ? "LORA" : "OFFLINE");
    }
    commandLine = ""; discardCommand = false;
  }
  const bool reading = digitalRead(SOS);
  if (reading != raw) { raw = reading; buttonChanged = millis(); }
  if (millis() - buttonChanged >= 60 && stable != raw) {
    stable = raw;
    if (stable == LOW && sosCount < 0xffffffff) {
      ++sosCount;
      preferences.putUInt("sos", sosCount);
      Serial.printf("SOS registrado: %lu\n", (unsigned long)sosCount);
    }
  }
  digitalWrite(LED_GPS, gps.location.isValid() && gps.location.age() <= 5000);
  digitalWrite(LED_LORA, lastLoRa);
  digitalWrite(LED_SOS, sosCount > confirmedSOS);
}

bool sendWiFi(JsonDocument& packet) {
  if (linkMode == LinkMode::LoRaOnly || linkMode == LinkMode::Offline || WiFi.status() != WL_CONNECTED) return false;
  packet["link"] = "wifi";
  String body; serializeJson(packet, body);
  WiFiClient client; HTTPClient http;
  http.setConnectTimeout(700); http.setTimeout(800);
  if (!http.begin(client, String(SERVER_URL) + "/api/hardware/telemetry")) return false;
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Key", DEVICE_KEY);
  const int code = http.POST(body);
  if (code != 200) Serial.printf("HTTP telemetria: %d\n", code);
  bool accepted = false;
  if (code == 200) {
    JsonDocument reply;
    if (!deserializeJson(reply, http.getString()))
      accepted = reply["accepted"].as<bool>() && reply["seq"].as<uint32_t>() == sequence && String(reply["boot"].as<const char*>()) == bootId;
  }
  http.end();
  return accepted;
}

bool sendRadio(JsonDocument& packet, unsigned long capturedAt) {
  if (!radioReady || linkMode == LinkMode::WiFiOnly || linkMode == LinkMode::Offline) return false;
  packet.remove("link");
  packet["sampleAgeMs"] = millis() - capturedAt;
  String body; serializeJson(packet, body);
  if (body.length() > 240) { Serial.println("Paquete demasiado largo"); return false; }
  LoRa.idle(); LoRa.beginPacket(); LoRa.print(body); LoRa.endPacket(); LoRa.receive();
  const String expected = String("ACK|") + bootId + "|" + sequence;
  const unsigned long started = millis();
  while (millis() - started < 2000) {
    serviceInputs();
    const int size = LoRa.parsePacket();
    if (size > 0) {
      String reply;
      while (LoRa.available()) reply += char(LoRa.read());
      if (reply == expected) return true;
    }
    delay(1);
  }
  return false;
}

void setup() {
  Serial.begin(115200);
  pinMode(SOS, INPUT_PULLUP);
  const int leds[] = { LED_GPS, LED_LORA, LED_SOS };
  for (int pin : leds) { pinMode(pin, OUTPUT); digitalWrite(pin, LOW); }
  preferences.begin("trackfleet", false);
  sosCount = preferences.getUInt("sos", 0);
  confirmedSOS = preferences.getUInt("ack", 0);
  snprintf(bootId, sizeof(bootId), "%08lx", (unsigned long)esp_random());
  gpsSerial.begin(9600, SERIAL_8N1, GPS_RX, GPS_TX);
  radioReady = startRadio();
  Serial.println(radioReady ? "Radio 915 MHz listo" : "ERROR: revisar radio/alimentacion/pines");
  WiFi.mode(WIFI_STA); WiFi.setAutoReconnect(true); WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.println("GPS real: esperar fix al aire libre. No se inventan coordenadas.");
  Serial.println("USB: LINK AUTO / LINK WIFI / LINK LORA / LINK OFFLINE (modo temporal hasta reiniciar)");
}

void loop() {
  serviceInputs();
  if (millis() - lastReport < REPORT_MS) { delay(1); return; }
  lastReport = millis();
  const unsigned long capturedAt = millis();
  const uint32_t sentSOS = sosCount; // A new press during ACK wait must stay pending.
  JsonDocument packet;
  packet["v"] = 1; packet["id"] = "TF-HW01"; packet["boot"] = bootId; packet["seq"] = ++sequence;
  const bool fix = gps.location.isValid() && gps.location.age() <= 5000;
  packet["fix"] = fix;
  if (fix) { packet["lat"] = serialized(String(gps.location.lat(), 6)); packet["lng"] = serialized(String(gps.location.lng(), 6)); }
  else { packet["lat"] = nullptr; packet["lng"] = nullptr; }
  packet["kph"] = fix && gps.speed.isValid() && gps.speed.age() <= 5000 ? min(gps.speed.kmph(), 300.0) : 0.0;
  const uint32_t sats = gps.satellites.isValid() ? gps.satellites.value() : 0;
  packet["sats"] = sats > 99 ? 99 : sats;
  packet["gpsAgeMs"] = gps.location.isValid() ? uint32_t(gps.location.age()) : uint32_t(0xffffffff);
  packet["sampleAgeMs"] = 0; packet["sosCount"] = sentSOS;
  packet["sosPending"] = sentSOS > confirmedSOS;
  const bool wifiOK = sendWiFi(packet);
  const bool radioOK = !wifiOK && sendRadio(packet, capturedAt);
  lastLoRa = radioOK;
  if ((wifiOK || radioOK) && sentSOS > confirmedSOS) {
    confirmedSOS = sentSOS;
    preferences.putUInt("ack", confirmedSOS);
  }
  Serial.printf("seq %lu / GPS %d / NMEA %lu / entrega %s\n", (unsigned long)sequence, fix, (unsigned long)gps.charsProcessed(), wifiOK ? "Wi-Fi" : radioOK ? "LoRa" : "pendiente");
  Serial.printf("satelites %lu / SOS %lu / confirmados %lu / WiFi %d\n", (unsigned long)sats, (unsigned long)sosCount, (unsigned long)confirmedSOS, int(WiFi.status()));
  if (WiFi.status() == WL_CONNECTED) Serial.printf("WiFi IP: %s / servidor: %s\n", WiFi.localIP().toString().c_str(), SERVER_URL);
}
