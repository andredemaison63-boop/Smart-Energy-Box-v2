const mqtt = require('mqtt');
const { enregistrerTelemetrie } = require('./database');
const { analyserTelemetrie } = require('./analytics');

const MQTT_URL = process.env.MQTT_URL || 'mqtt://broker.fictif.local:1883';
const MQTT_USER = process.env.MQTT_USER || 'utilisateur_fictif';
const MQTT_PASSWORD = process.env.MQTT_PASSWORD || 'mot_de_passe_fictif';
const MQTT_CLIENT_ID = process.env.MQTT_CLIENT_ID || 'smart-energy-box-backend-exemple';
const MQTT_TOPIC_TELEMETRIE = process.env.MQTT_TOPIC_TELEMETRIE || 'smart-energy-box/telemetrie';
const MQTT_TOPIC_COMMANDES = process.env.MQTT_TOPIC_COMMANDES || 'smart-energy-box/commandes';

let client;

const CHAMPS_REQUIS = [
  'tensionBus_V',
  'courantPiece_A',
  'puissancePiece_W',
  'puissanceTotale_W',
  'energiePiece_Wh',
  'energieTotale_Wh',
  'coutEstime_FCFA',
  'chargeAllumee',
  'chargeDelestee',
  'pieceOccupee',
  'automationActive',
  'timestamp_ms'
];

// Vérifie la présence de tous les champs de télémesure.
function telemetrieValide(telemetrie) {
  if (!telemetrie || typeof telemetrie !== 'object') {
    return false;
  }
  return CHAMPS_REQUIS.every((champ) =>
    Object.prototype.hasOwnProperty.call(telemetrie, champ)
  );
}

// Vérifie les deux formats de commande acceptés.
function commandeValide(commande) {
  if (!commande || typeof commande !== 'object') {
    return false;
  }
  if (commande.type === 'charge') {
    return Number.isInteger(commande.index) && typeof commande.valeur === 'boolean';
  }
  if (commande.type === 'automatisation') {
    return Number.isInteger(commande.piece) && typeof commande.valeur === 'boolean';
  }
  return false;
}

// Traite une télémesure reçue du firmware.
function gererMessage(topic, message) {
  if (topic !== MQTT_TOPIC_TELEMETRIE) {
    return;
  }
  let telemetrie;
  try {
    telemetrie = JSON.parse(message.toString());
  } catch (erreur) {
    console.error('Télémesure JSON invalide ignorée');
    return;
  }
  if (!telemetrieValide(telemetrie)) {
    console.error('Télémesure incomplète ignorée');
    return;
  }
  const enregistree = enregistrerTelemetrie(telemetrie);
  analyserTelemetrie(enregistree);
}

// Initialise la connexion MQTT et les événements.
function initialiserMqtt() {
  if (client) {
    return client;
  }
  client = mqtt.connect(MQTT_URL, {
    clientId: MQTT_CLIENT_ID,
    username: MQTT_USER,
    password: MQTT_PASSWORD
  });
  client.on('connect', () => {
    console.log('Connecté au broker MQTT');
    client.subscribe(MQTT_TOPIC_TELEMETRIE, (erreur) => {
      if (erreur) {
        console.error('Erreur d’abonnement MQTT');
      }
    });
  });
  client.on('reconnect', () => {
    console.log('Reconnexion MQTT en cours');
  });
  client.on('message', gererMessage);
  client.on('error', (erreur) => {
    console.error(`Erreur MQTT : ${erreur.message}`);
  });
  client.on('close', () => {
    console.log('Connexion MQTT fermée');
  });
  return client;
}

// Publie une commande JSON et indique le résultat.
function publierCommande(commande) {
  if (!client || !client.connected) {
    return Promise.resolve({ succes: false, raison: 'mqtt_non_connecte' });
  }
  if (!commandeValide(commande)) {
    return Promise.resolve({ succes: false, raison: 'commande_invalide' });
  }
  return new Promise((resolve) => {
    client.publish(MQTT_TOPIC_COMMANDES, JSON.stringify(commande), {}, (erreur) => {
      if (erreur) {
        console.error('Erreur de publication MQTT');
        resolve({ succes: false, raison: 'erreur_publication' });
      } else {
        resolve({ succes: true });
      }
    });
  });
}

module.exports = {
  initialiserMqtt,
  publierCommande
};