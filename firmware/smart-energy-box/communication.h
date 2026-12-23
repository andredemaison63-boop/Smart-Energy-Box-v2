#pragma once
#include "config.h"

// Initialise Wi-Fi et MQTT.
void communicationSetup();
// Maintient les connexions et reçoit les commandes JSON.
void communicationUpdate();
// Publie les mesures JSON sur MQTT_TOPIC_TELEMETRIE.
void communicationPublishMeasurements();

// Commandes JSON sur MQTT_TOPIC_COMMANDES : charge ou automatisation.
 // Format : type, index ou piece, et valeur booléenne.

// État de connexion en lecture seule.
bool communicationWifiConnecte();
bool communicationMqttConnecte();