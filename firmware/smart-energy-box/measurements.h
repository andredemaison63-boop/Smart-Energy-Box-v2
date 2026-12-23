#pragma once
#include "config.h"

// Structure des mesures, accès en lecture seule.
struct Mesures {
  float tensionBus_V; // V
  float courantPiece_A[NB_PIECES]; // A
  float puissancePiece_W[NB_PIECES]; // W
  float puissanceTotale_W; // W
  float energiePiece_Wh[NB_PIECES]; // Wh
  float energieTotale_Wh; // Wh
  float coutEstime_FCFA; // FCFA
  uint32_t dernierMeasure_ms; // ms
  bool valide; // true après calibration du zéro
};

// Initialise les broches ADC1.
void measurementsSetup();
// Calibre le zéro des ACS712 charges éteintes.
void measurementsCalibrateZero();
// Met à jour tension, courants, puissances, énergies et coût.
void measurementsUpdate();

// Accès en lecture seule aux mesures.
const Mesures& mesuresLecture();
// Horodatage de la dernière mesure en ms.
uint32_t mesuresDernierTimestamp();
// Validité des mesures après calibration du zéro.
bool mesuresSontValides();