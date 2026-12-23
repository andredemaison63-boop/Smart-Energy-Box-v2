// Smart Energy Box — contrôleur ESP32
// Les broches et les paramètres sont définis dans config.h.
#include "config.h"
#include "measurements.h"
#include "control.h"
#include "communication.h"

uint32_t dernierMesure = 0;
uint32_t dernierControle = 0;
uint32_t dernierePublication = 0;

void setup() {
  Serial.begin(SERIAL_BAUD);
  // Relais désactivés avant toute calibration.
  controlSetup();
  measurementsSetup();
  // Les charges sont éteintes pendant le zéro ACS712.
  measurementsCalibrateZero();
  // Connexion Wi-Fi et MQTT.
  communicationSetup();
}

void loop() {
  uint32_t maintenant = millis();

  // Maintient Wi-Fi/MQTT et lit les commandes.
  communicationUpdate();

  if (maintenant - dernierMesure >= PERIODE_MEASURE_MS) {
    dernierMesure = maintenant;
    measurementsUpdate();
  }

  if (maintenant - dernierControle >= PERIODE_CONTROLE_MS) {
    dernierControle = maintenant;
    controlReadPir();
    controlApplyAutomatisms();
    controlApplyLoadShedding();
  }

  if (maintenant - dernierePublication >= PERIODE_PUBLICATION_MS) {
    dernierePublication = maintenant;
    communicationPublishMeasurements();
  }
}