// TrackFleet: demostracion de aula por Wi-Fi, sin GPS/LTE/LoRa reales.
#include <WiFi.h>
#include <HTTPClient.h>

const char* WIFI_SSID = "CAMBIAR_RED_2_4_GHZ";
const char* WIFI_PASSWORD = "CAMBIAR_CLAVE";
// IP de la computadora que ejecuta npm run demo; no usar localhost.
const char* SERVER_URL = "http://192.168.1.100:8787";
const char* VEHICLE_ID = "TF-001";

constexpr int SOS_PIN = 27;  // Pulsador normalmente abierto entre GPIO27 y GND.
constexpr int GREEN_PIN = 25;  // Wi-Fi conectado (no indica LTE).
constexpr int AMBER_PIN = 26;  // SOS pendiente de confirmacion del servidor.
constexpr int RED_PIN = 33;    // SOS registrado localmente; queda enclavado.
bool pendingSOS = false, localSOS = false;
bool rawButton = HIGH, stableButton = HIGH;
unsigned long changedAt = 0, lastAttempt = 0;

bool sendSOS() {
  WiFiClient client;
  HTTPClient http;
  http.setConnectTimeout(1200);
  http.setTimeout(1500);
  if (!http.begin(client, String(SERVER_URL) + "/api/command")) return false;
  http.addHeader("Content-Type", "application/json");
  const String body = String("{\"type\":\"sos\",\"vehicleId\":\"") + VEHICLE_ID + "\"}";
  const int code = http.POST(body);
  http.end();
  Serial.printf("SOS: HTTP %d\n", code);
  return code == 200;
}

void setup() {
  Serial.begin(115200);
  pinMode(SOS_PIN, INPUT_PULLUP);
  const int ledPins[] = {GREEN_PIN, AMBER_PIN, RED_PIN};
  for (int pin : ledPins) {
    pinMode(pin, OUTPUT);
    digitalWrite(pin, LOW);
  }
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.println("TrackFleet demo: SOS por Wi-Fi; vehiculo y cobertura simulados.");
}

void loop() {
  const unsigned long now = millis();
  const bool reading = digitalRead(SOS_PIN);
  if (reading != rawButton) {
    rawButton = reading;
    changedAt = now;
  }
  if (now - changedAt >= 60 && stableButton != rawButton) {
    stableButton = rawButton;
    if (stableButton == LOW) {
      pendingSOS = true;
      localSOS = true;
      Serial.println("SOS pendiente (memoria RAM).");
    }
  }
  if (pendingSOS && WiFi.status() == WL_CONNECTED && now - lastAttempt >= 2500) {
    lastAttempt = now;
    if (sendSOS()) pendingSOS = false;
  }
  digitalWrite(GREEN_PIN, WiFi.status() == WL_CONNECTED);
  digitalWrite(AMBER_PIN, pendingSOS && (millis() / 350) % 2);
  digitalWrite(RED_PIN, localSOS);
  delay(5);
}
