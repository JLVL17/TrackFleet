#include <Arduino.h>
#include <ArduinoJson.h>
#include "radio_config.h"

String serialLine;
bool discardLine = false;
bool ready = false;
String lastBoot;
uint32_t lastSequence = 0;

void setup() {
  Serial.begin(115200);
  ready = startRadio();
  if (ready) LoRa.receive();
  Serial.println(ready ? "# BASE LoRa USB lista" : "# ERROR radio: comprobar conexiones");
}

void loop() {
  if (!ready) { delay(100); return; }
  const int size = LoRa.parsePacket();
  if (size > 0) {
    String frame;
    while (LoRa.available()) {
      char c = char(LoRa.read());
      if (frame.length() < 241) frame += c;
    }
    if (size <= 240) {
      JsonDocument packet;
      if (!deserializeJson(packet, frame) && packet["v"].as<int>() == 1 && String(packet["id"].as<const char*>()) == "TF-HW01") {
        const char* boot = packet["boot"] | "";
        if (strlen(boot) == 8) {
          lastBoot = boot; lastSequence = packet["seq"].as<uint32_t>();
          packet["link"] = "lora"; packet["rssi"] = LoRa.packetRssi(); packet["snr"] = LoRa.packetSnr();
          serializeJson(packet, Serial); Serial.println();
        }
      }
    }
    LoRa.receive();
  }
  while (Serial.available()) {
    const char c = char(Serial.read());
    if (c == '\r') continue;
    if (c != '\n') {
      if (!discardLine) serialLine += c;
      if (serialLine.length() > 80) { serialLine = ""; discardLine = true; }
      continue;
    }
    const String expected = String("ACK|") + lastBoot + "|" + lastSequence;
    if (!discardLine && lastSequence > 0 && serialLine == expected) {
      LoRa.idle(); LoRa.beginPacket(); LoRa.print(serialLine); LoRa.endPacket(); LoRa.receive();
    }
    serialLine = ""; discardLine = false;
  }
  delay(1);
}
