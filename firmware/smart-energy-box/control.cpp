#include "control.h"
#include "measurements.h"

static EtatsControle etats;
static DernierDelestage dernierDelestage;
static uint32_t dernierePresence_ms[NB_PIECES];
static uint32_t dernierTimestampMesure = 0;

// Indice du relais associé à une charge.
static uint8_t relaisDeCharge(uint8_t index) {
  if (index < NB_PIECES) {
    return RELAIS_LAMPE[index];
  }
  if (index < 2 * NB_PIECES) {
    return RELAIS_VENTILATEUR[index - NB_PIECES];
  }
  return RELAIS_PLAQUE;
}

// Écrit un relais avec le niveau configuré.
static void ecrireRelais(uint8_t relais, bool allume) {
  digitalWrite(PIN_RELAIS[relais], allume ? RELAIS_NIVEAU_ACTIF : RELAIS_NIVEAU_INACTIF);
}

// Applique l'état d'une charge sans changer son marquage.
static void appliquerCharge(uint8_t index, bool allume) {
  ecrireRelais(relaisDeCharge(index), allume);
  etats.chargeAllumee[index] = allume;
}

// Charge différable ou de confort à couper.
static int8_t chargeAShed() {
  for (int8_t priorite = PRIORITE_DIFFERABLE; priorite >= PRIORITE_CONFORT; --priorite) {
    for (uint8_t i = 0; i < NB_CHARGES; ++i) {
      if (PRIORITE_CHARGES[i] == priorite && etats.chargeAllumee[i] && !etats.chargeDelestee[i]) {
        return i;
      }
    }
  }
  return -1;
}

// Autorise la remise en service hors période d'extinction.
static bool restorationAutorisee(uint8_t index) {
  if (index < NB_PIECES) {
    return !etats.automationActive[index] || etats.pieceOccupee[index];
  }
  if (index < 2 * NB_PIECES) {
    uint8_t piece = index - NB_PIECES;
    return !etats.automationActive[piece] || etats.pieceOccupee[piece];
  }
  return true; // Plaque chauffante
}

// Charge délestée à rallumer en priorité.
static int8_t chargeARestaurer() {
  for (int8_t priorite = PRIORITE_CONFORT; priorite <= PRIORITE_DIFFERABLE; ++priorite) {
    for (uint8_t i = 0; i < NB_CHARGES; ++i) {
      if (PRIORITE_CHARGES[i] == priorite && etats.chargeDelestee[i] && restorationAutorisee(i)) {
        return i;
      }
    }
  }
  return -1;
}

void controlSetup() {
  etats = {};
  dernierDelestage = {};
  for (uint8_t i = 0; i < NB_RELAIS; ++i) {
    digitalWrite(PIN_RELAIS[i], RELAIS_NIVEAU_INACTIF);
    pinMode(PIN_RELAIS[i], OUTPUT);
  }
  for (uint8_t i = 0; i < NB_PIECES; ++i) {
    pinMode(PIN_PIR[i], INPUT);
    etats.automationActive[i] = true;
    dernierePresence_ms[i] = millis();
  }
  dernierTimestampMesure = 0;
}

void controlReadPir() {
  uint32_t maintenant = millis();
  for (uint8_t i = 0; i < NB_PIECES; ++i) {
    bool presence = digitalRead(PIN_PIR[i]) == HIGH;
    etats.pieceOccupee[i] = presence;
    if (presence) {
      dernierePresence_ms[i] = maintenant;
    }
  }
}
void controlApplyAutomatisms() {
  uint32_t maintenant = millis();
  for (uint8_t piece = 0; piece < NB_PIECES; ++piece) {
    if (!etats.automationActive[piece] || etats.pieceOccupee[piece]) {
      continue;
    }
    if (maintenant - dernierePresence_ms[piece] <= DELAI_PIECE_VIDE_MS) {
      continue;
    }
    appliquerCharge(piece, false); // Lampe
    appliquerCharge(NB_PIECES + piece, false); // Ventilateur
  }
}

void controlApplyLoadShedding() {
  uint32_t timestamp = mesuresDernierTimestamp();
  if (timestamp == dernierTimestampMesure) {
    return; // Attend une nouvelle mesure
  }
  dernierTimestampMesure = timestamp;

  const Mesures& mesures = mesuresLecture();
  if (mesures.puissanceTotale_W > PUISSANCE_TOTALE_MAX_W) {
    int8_t index = chargeAShed();
    if (index >= 0) {
      appliquerCharge(index, false);
      etats.chargeDelestee[index] = true;
      dernierDelestage.chargeIndex = index;
      dernierDelestage.timestamp_ms = millis();
      dernierDelestage.valide = true;
    }
    return;
  }

  float marge_W = PUISSANCE_TOTALE_MAX_W * 0.10f; // Marge de retour, 10 % du plafond
  if (mesures.puissanceTotale_W >= PUISSANCE_TOTALE_MAX_W - marge_W) {
    return; // Zone d'hystérésis
  }
  int8_t index = chargeARestaurer();
  if (index >= 0) {
    appliquerCharge(index, true);
    etats.chargeDelestee[index] = false;
  }
}

bool controleAllumerCharge(uint8_t index) {
  if (index >= NB_CHARGES) {
    return false;
  }
  appliquerCharge(index, true);
  etats.chargeDelestee[index] = false;
  return true;
}

bool controleEteindreCharge(uint8_t index) {
  if (index >= NB_CHARGES) {
    return false;
  }
  appliquerCharge(index, false);
  etats.chargeDelestee[index] = false;
  return true;
}

bool controleSetAutomationPiece(uint8_t piece, bool active) {
  if (piece >= NB_PIECES) {
    return false;
  }
  etats.automationActive[piece] = active;
  return true;
}

const EtatsControle& controleEtatsLecture() {
  return etats;
}

const DernierDelestage& controleDernierDelestageLecture() {
  return dernierDelestage;
}