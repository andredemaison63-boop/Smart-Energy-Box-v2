#pragma once
#include "config.h"

// États des 7 charges : lampes 1-3, ventilateurs 1-3, plaque.
struct EtatsControle {
  bool chargeAllumee[NB_CHARGES]; // true si allumée
  bool chargeDelestee[NB_CHARGES]; // true si coupée par délestage
  bool pieceOccupee[NB_PIECES]; // true si présence PIR
  bool automationActive[NB_PIECES]; // true si automatisme activé
};

// Dernier délestage journalisé.
struct DernierDelestage {
  uint8_t chargeIndex; // indice de la charge coupée
  uint32_t timestamp_ms; // ms
  bool valide; // true si un délestage est journalisé
};

// Initialise les relais désactivés et les entrées PIR.
void controlSetup();
// Lit les trois PIR.
void controlReadPir();
// Applique les automatismes des pièces.
void controlApplyAutomatisms();
// Applique le délestage selon les priorités.
void controlApplyLoadShedding();

// Commandes manuelles, false si l'indice est invalide.
bool controleAllumerCharge(uint8_t index);
bool controleEteindreCharge(uint8_t index);
// Active ou désactive l'automatisation d'une pièce.
bool controleSetAutomationPiece(uint8_t piece, bool active);

// Accès en lecture seule aux états.
const EtatsControle& controleEtatsLecture();
// Accès en lecture seule au dernier délestage.
const DernierDelestage& controleDernierDelestageLecture();