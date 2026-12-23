const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');

const CHEMIN_BACKEND = path.join(__dirname, '../software/backend');
const express = require(require.resolve('express', { paths: [CHEMIN_BACKEND] }));

let dossierTemporaire;
let serveurHttp;
let urlBase;
let listenOriginal;

// Obtient un port libre pour le serveur de test.
function obtenirPortLibre() {
  return new Promise((resolve, reject) => {
    const serveur = net.createServer();
    serveur.on('error', reject);
    serveur.listen(0, '127.0.0.1', () => {
      const port = serveur.address().port;
      serveur.close(() => resolve(port));
    });
  });
}

// Démarre le back-end avec MQTT simulé et des données temporaires.
before(async () => {
  dossierTemporaire = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-energy-box-'));
  process.env.DATA_FILE = path.join(dossierTemporaire, 'data.json');
  process.env.TARIF_KWH_FCFA = '100';
  process.env.PUISSANCE_TOTALE_MAX_W = '50';
  process.env.PORT = String(await obtenirPortLibre());

  const mqttPath = require.resolve('../software/backend/src/mqtt.js');
  require.cache[mqttPath] = {
    id: mqttPath,
    filename: mqttPath,
    loaded: true,
    exports: {
      initialiserMqtt: () => {},
      publierCommande: async () => ({ succes: false, raison: 'mqtt_non_connecte' })
    }
  };

  let notifierEcoute;
  const ecoute = new Promise((resolve) => { notifierEcoute = resolve; });
  listenOriginal = express.application.listen;
  express.application.listen = function (...args) {
    serveurHttp = listenOriginal.apply(this, args);
    serveurHttp.once('listening', notifierEcoute);
    return serveurHttp;
  };
  urlBase = `http://127.0.0.1:${process.env.PORT}`;
  require('../software/backend/src/server.js');
  await ecoute;
});

// Ferme le serveur et supprime les données temporaires.
after(async () => {
  if (serveurHttp) {
    await new Promise((resolve) => {
      serveurHttp.close(resolve);
      serveurHttp.closeAllConnections?.();
    });
  }
  express.application.listen = listenOriginal;
  fs.rmSync(dossierTemporaire, { recursive: true, force: true });
});

// Vérifie la route de santé.
test('GET /api/sante répond que le serveur fonctionne', async () => {
  const reponse = await fetch(`${urlBase}/api/sante`);
  assert.equal(reponse.status, 200);
  const corps = await reponse.json();
  assert.equal(corps.statut, 'ok');
});

// Vérifie l'absence de télémesure au démarrage.
test('GET /api/telemetrie/derniere renvoie 404 sans télémesure', async () => {
  const reponse = await fetch(`${urlBase}/api/telemetrie/derniere`);
  assert.equal(reponse.status, 404);
  const corps = await reponse.json();
  assert.match(corps.erreur, /Aucune télémesure/);
});

// Vérifie les réglages par défaut.
test('GET /api/reglages renvoie les réglages par défaut', async () => {
  const reponse = await fetch(`${urlBase}/api/reglages`);
  assert.equal(reponse.status, 200);
  const corps = await reponse.json();
  assert.equal(corps.tarifKwhFcfa, 100);
  assert.equal(corps.puissanceTotaleMaxW, 50);
});

// Vérifie le refus des réglages invalides.
test('PUT /api/reglages refuse les valeurs invalides', async () => {
  const reponse = await fetch(`${urlBase}/api/reglages`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tarifKwhFcfa: -1, puissanceTotaleMaxW: 50 })
  });
  assert.equal(reponse.status, 400);
  const corps = await reponse.json();
  assert.match(corps.erreur, /nombres positifs/);
});

// Vérifie le refus d'un index de charge invalide.
test('POST /api/commandes/charge refuse un index invalide', async () => {
  const reponse = await fetch(`${urlBase}/api/commandes/charge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ index: 7, valeur: true })
  });
  assert.equal(reponse.status, 400);
});

// Vérifie le refus d'une pièce d'automatisation invalide.
test('POST /api/commandes/automatisation refuse une pièce invalide', async () => {
  const reponse = await fetch(`${urlBase}/api/commandes/automatisation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ piece: 3, valeur: false })
  });
  assert.equal(reponse.status, 400);
});

// Vérifie l'erreur claire pour une commande valide sans MQTT.
test('POST /api/commandes/charge valide signale MQTT non connecté', async () => {
  const reponse = await fetch(`${urlBase}/api/commandes/charge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ index: 0, valeur: true })
  });
  assert.equal(reponse.status, 503);
  const corps = await reponse.json();
  assert.equal(corps.erreur, 'MQTT non connecté');
});