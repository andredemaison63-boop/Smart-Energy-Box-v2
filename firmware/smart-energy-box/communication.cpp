// Bibliothèques : WiFi (ESP32), PubSubClient, ArduinoJson 7.x.
#include "communication.h"
#include "measurements.h"
#include "control.h"
#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>

WiFiClient clientWifi;
PubSubClient clientMQTT(clientWifi);
static uint32_t dernierEssaiWifi_ms = 0;
static uint32_t dernierEssaiMqtt_ms = 0;

// Traite une commande JSON reçue.
static void callbackMQTT(char* topic, byte* payload, unsigned int length) {
  (void)topic;
  if (length >= 256) {
    return;
  }
  char message[256];
  memcpy(message, payload, length);
  message[length] = '\0';

  JsonDocument doc;
  if (deserializeJson(doc, message)) {
    return;
  }
  const char* type = doc["type"].as<const char*>();
  if (type == nullptr) {
    return;
  }

  if (strcmp(type, "charge") == 0) {
    if (!doc["index"].is<int>() || !doc["valeur"].is<bool>()) {
      return;
    }
    int index = doc["index"].as<int>();
    if (index < 0 || index >= NB_CHARGES) {
      return;
    }
    bool valeur = doc["valeur"].as<bool>();
    if (valeur) {
      controleAllumerCharge(index);
    } else {
      controleEteindreCharge(index);
    }
    return;
  }

  if (strcmp(type, "automatisation") == 0) {
    if (!doc["piece"].is<int>() || !doc["valeur"].is<bool>()) {
      return;
    }
    int piece = doc["piece"].as<int>();
    if (piece < 0 || piece >= NB_PIECES) {
      return;
    }
    bool valeur = doc["valeur"].as<bool>();
    controleSetAutomationPiece(piece, valeur);
  }
  // Type inconnu ou message incomplet : ignoré.
}

void communicationSetup() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  clientMQTT.setServer(MQTT_SERVEUR, MQTT_PORT);
  clientMQTT.setCallback(callbackMQTT);
  clientMQTT.setBufferSize(1024);
  dernierEssaiWifi_ms = millis();
  dernierEssaiMqtt_ms = millis();
}

void communicationUpdate() {
  uint32_t maintenant = millis();

  if (WiFi.status() != WL_CONNECTED && maintenant - dernierEssaiWifi_ms >= WIFI_TIMEOUT_MS) {
    WiFi.disconnect();
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    dernierEssaiWifi_ms = maintenant;
  }

  if (WiFi.status() == WL_CONNECTED && !clientMQTT.connected() &&
      maintenant - dernierEssaiMqtt_ms >= PERIODE_PUBLICATION_MS) {
    if (clientMQTT.connect(MQTT_CLIENT_ID, MQTT_USER, MQTT_PASSWORD)) {
      clientMQTT.subscribe(MQTT_TOPIC_COMMANDES);
    }
    dernierEssaiMqtt_ms = maintenant;
  }

  if (clientMQTT.connected()) {
    clientMQTT.loop();
  }
}

void communicationPublishMeasurements() {
  if (!clientMQTT.connected()) {
    return;
  }

  const Mesures& mesures = mesuresLecture();
  const EtatsControle& etats = controleEtatsLecture();
  JsonDocument doc;
  doc["tensionBus_V"] = mesures.tensionBus_V;
  JsonArray courants = doc["courantPiece_A"].to<JsonArray>();
  JsonArray puissances = doc["puissancePiece_W"].to<JsonArray>();
  JsonArray energies = doc["energiePiece_Wh"].to<JsonArray>();
  for (uint8_t i = 0; i < NB_PIECES; ++i) {
    courants.add(mesures.courantPiece_A[i]);
    puissances.add(mesures.puissancePiece_W[i]);
    energies.add(mesures.energiePiece_Wh[i]);
  }
  doc["puissanceTotale_W"] = mesures.puissanceTotale_W;
  doc["energieTotale_Wh"] = mesures.energieTotale_Wh;
  doc["coutEstime_FCFA"] = mesures.coutEstime_FCFA;

  JsonArray allumees = doc["chargeAllumee"].to<JsonArray>();
  JsonArray delestees = doc["chargeDelestee"].to<JsonArray>();
  for (uint8_t i = 0; i < NB_CHARGES; ++i) {
    allumees.add(etats.chargeAllumee[i]);
    delestees.add(etats.chargeDelestee[i]);
  }

  JsonArray occupees = doc["pieceOccupee"].to<JsonArray>();
  JsonArray automatizations = doc["automationActive"].to<JsonArray>();
  for (uint8_t i = 0; i < NB_PIECES; ++i) {
    occupees.add(etats.pieceOccupee[i]);
    automatizations.add(etats.automationActive[i]);
  }
  doc["timestamp_ms"] = mesures.dernierMeasure_ms;

  String payload;
  serializeJson(doc, payload);
  clientMQTT.publish(MQTT_TOPIC_TELEMETRIE, payload.c_str());
}

bool communicationWifiConnecte() {
  return WiFi.status() == WL_CONNECTED;
}

bool communicationMqttConnecte() {
  return clientMQTT.connected();
}