#include "measurements.h"

static Mesures mesuresInternes;
static float zeroACS712_V[NB_PIECES];
static uint32_t dernierCalcul_ms = 0;

// Lecture ADC moyenne convertie en volts.
static float lireMoyenneADC(uint8_t pin) {
  uint32_t somme = 0;
  for (uint16_t i = 0; i < NB_LECTURES_MOYENNEES; ++i) {
    somme += analogRead(pin);
  }
  float moyenne = static_cast<float>(somme) / NB_LECTURES_MOYENNEES;
  return moyenne * ADC_TENSION_REFERENCE_V / 4095.0f; // ADC 12 bits
}

void measurementsSetup() {
  pinMode(PIN_TENSION, INPUT);
  for (uint8_t i = 0; i < NB_PIECES; ++i) {
    pinMode(PIN_ACS712[i], INPUT);
    zeroACS712_V[i] = ACS712_ZERO_THEORIQUE_V;
  }
  mesuresInternes = {};
  mesuresInternes.valide = false;
  dernierCalcul_ms = millis();
}

void measurementsCalibrateZero() {
  // Charges éteintes pendant la calibration.
  for (uint8_t i = 0; i < NB_PIECES; ++i) {
    zeroACS712_V[i] = lireMoyenneADC(PIN_ACS712[i]);
  }
  mesuresInternes.valide = true;
  dernierCalcul_ms = millis();
}

void measurementsUpdate() {
  if (!mesuresInternes.valide) {
    return;
  }

  uint32_t maintenant = millis();
  float dtHeures = (maintenant - dernierCalcul_ms) / 3600000.0f;
  dernierCalcul_ms = maintenant;

  float tensionLue_V = lireMoyenneADC(PIN_TENSION);
  mesuresInternes.tensionBus_V = tensionLue_V / RAPPORT_DIVISEUR_TENSION;

  mesuresInternes.puissanceTotale_W = 0.0f;

  for (uint8_t i = 0; i < NB_PIECES; ++i) {
    float tensionACS_V = lireMoyenneADC(PIN_ACS712[i]);
    float courant_A = (tensionACS_V - zeroACS712_V[i]) / ACS712_SENSIBILITE_V_A;
    float bruit_A = (ADC_TENSION_REFERENCE_V / 4095.0f) / ACS712_SENSIBILITE_V_A;
    if (courant_A < 0.0f && courant_A >= -bruit_A) {
      courant_A = 0.0f; // Bruit faible uniquement
    }
    mesuresInternes.courantPiece_A[i] = courant_A;
    float puissance_W = mesuresInternes.tensionBus_V * courant_A;
    mesuresInternes.puissancePiece_W[i] = puissance_W;
    mesuresInternes.puissanceTotale_W += puissance_W;
    float energie_Ajoutee_Wh = puissance_W * dtHeures;
    mesuresInternes.energiePiece_Wh[i] += energie_Ajoutee_Wh;
    mesuresInternes.energieTotale_Wh += energie_Ajoutee_Wh;
  }
  float sommeEnergie_Wh = 0.0f;
  for (uint8_t i = 0; i < NB_PIECES; ++i) {
    sommeEnergie_Wh += mesuresInternes.energiePiece_Wh[i];
  }
  mesuresInternes.energieTotale_Wh = sommeEnergie_Wh;

  mesuresInternes.coutEstime_FCFA =
      mesuresInternes.energieTotale_Wh / 1000.0f * TARIF_KWH_FCFA;
  mesuresInternes.dernierMeasure_ms = maintenant;
}

const Mesures& mesuresLecture() {
  return mesuresInternes;
}

uint32_t mesuresDernierTimestamp() {
  return mesuresInternes.dernierMeasure_ms;
}

bool mesuresSontValides() {
  return mesuresInternes.valide;
}