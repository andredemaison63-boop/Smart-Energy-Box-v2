#pragma once
#include <Arduino.h>

// Dimensions
constexpr uint8_t NB_PIECES = 3;
constexpr uint8_t NB_RELAIS = 8;
constexpr uint8_t NB_CHARGES = 7;

// Série et périodes
constexpr uint32_t SERIAL_BAUD = 115200; // bauds
constexpr uint32_t PERIODE_MEASURE_MS = 1000UL; // ms
constexpr uint32_t PERIODE_CONTROLE_MS = 200UL; // ms
constexpr uint32_t PERIODE_PUBLICATION_MS = 2000UL; // ms

// Broches ESP32
constexpr uint8_t PIN_TENSION = 34; // GPIO34, ADC1_CH6
constexpr uint8_t PIN_ACS712[NB_PIECES] = {35, 32, 33}; // GPIO35, GPIO32, GPIO33
constexpr uint8_t PIN_PIR[NB_PIECES] = {27, 26, 25}; // GPIO27, GPIO26, GPIO25
constexpr uint8_t PIN_RELAIS[NB_RELAIS] = {23, 22, 21, 19, 18, 5, 17, 16};

// Association des relais
constexpr uint8_t RELAIS_LAMPE[NB_PIECES] = {0, 1, 2}; // IN1 à IN3
constexpr uint8_t RELAIS_VENTILATEUR[NB_PIECES] = {3, 4, 5}; // IN4 à IN6
constexpr uint8_t RELAIS_PLAQUE = 6; // IN7
constexpr uint8_t RELAIS_RESERVE = 7; // IN8

// Mesures ACS712 20 A
constexpr float ACS712_SENSIBILITE_V_A = 0.100f; // V/A, environ 100 mV/A
constexpr float ACS712_ZERO_THEORIQUE_V = 2.5f; // V
constexpr uint16_t NB_LECTURES_MOYENNEES = 100; // lectures

// Capteur de tension et ADC
constexpr float RAPPORT_DIVISEUR_TENSION = 0.20f; // V_de_sortie/V_bus
constexpr float ADC_TENSION_REFERENCE_V = 3.3f; // V
constexpr float TENSION_BUS_NOMINAL_V = 12.0f; // V

// Seuils de supervision
constexpr float PUISSANCE_TOTALE_MAX_W = 50.0f; // W, exemple configurable
constexpr float SEUIL_ALERT_PIECE_W[NB_PIECES] = {25.0f, 25.0f, 60.0f}; // W
constexpr float TARIF_KWH_FCFA = 100.0f; // FCFA/kWh

// Priorités des charges
enum PrioriteCharge : uint8_t {
  PRIORITE_CRITIQUE = 0,
  PRIORITE_CONFORT = 1,
  PRIORITE_DIFFERABLE = 2
};
// Ordre : lampes 1-3, ventilateurs 1-3, plaque chauffante.
constexpr PrioriteCharge PRIORITE_CHARGES[NB_CHARGES] = {
  PRIORITE_CONFORT, PRIORITE_CONFORT, PRIORITE_CONFORT,
  PRIORITE_CONFORT, PRIORITE_CONFORT, PRIORITE_CONFORT,
  PRIORITE_DIFFERABLE
};

// Automatisme d'occupation
constexpr uint32_t DELAI_PIECE_VIDE_MS = 300000UL; // ms, 5 min

// Relais : défaut actif à l'état bas
constexpr uint8_t RELAIS_NIVEAU_ACTIF = 0; // 0 = bas, 1 = haut
constexpr uint8_t RELAIS_NIVEAU_INACTIF = 1 - RELAIS_NIVEAU_ACTIF;

// Wi-Fi : valeurs fictives à remplacer
constexpr char WIFI_SSID[] = "RESEAU_FICTIF";
constexpr char WIFI_PASSWORD[] = "MOT_DE_PASSE_FICTIF";
constexpr uint32_t WIFI_TIMEOUT_MS = 10000UL; // ms

// MQTT : valeurs fictives à remplacer
constexpr char MQTT_SERVEUR[] = "broker.fictif.local";
constexpr uint16_t MQTT_PORT = 1883;
constexpr char MQTT_CLIENT_ID[] = "smart-energy-box-exemple";
constexpr char MQTT_USER[] = "utilisateur_fictif";
constexpr char MQTT_PASSWORD[] = "mot_de_passe_fictif";

// Topics partagés avec le back-end
constexpr char MQTT_TOPIC_TELEMETRIE[] = "smart-energy-box/telemetrie";
constexpr char MQTT_TOPIC_COMMANDES[] = "smart-energy-box/commandes";