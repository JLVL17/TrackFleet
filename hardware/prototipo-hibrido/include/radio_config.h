#pragma once
#include <Arduino.h>
#include <SPI.h>
#include <LoRa.h>

// Both radios MUST be SX1276/RFM95W for 915 MHz, with antennas connected.
constexpr long RADIO_HZ = 915000000;
#if defined(ESP8266)
constexpr int RADIO_CS = 5;     // D1
constexpr int RADIO_RST = 16;   // D0
constexpr int RADIO_DIO0 = 4;   // D2. SPI: SCK14/D5, MISO12/D6, MOSI13/D7.
#else
constexpr int RADIO_CS = 5;
constexpr int RADIO_RST = 14;
constexpr int RADIO_DIO0 = 4;    // SPI: SCK18, MISO19, MOSI23.
#endif

inline bool startRadio() {
#if defined(ESP8266)
  SPI.begin();
#else
  SPI.begin(18, 19, 23, RADIO_CS);
#endif
  LoRa.setPins(RADIO_CS, RADIO_RST, RADIO_DIO0);
  LoRa.setSPIFrequency(4000000);
  if (!LoRa.begin(RADIO_HZ)) return false;
  LoRa.setSpreadingFactor(7);
  LoRa.setSignalBandwidth(125000);
  LoRa.setCodingRate4(5);
  LoRa.setSyncWord(0x54);
  LoRa.enableCrc();
  LoRa.setTxPower(10); // Low power for classroom tests. No range guarantee.
  return true;
}
