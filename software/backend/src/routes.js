const express = require('express');
const { derniereTelemetrie, historiqueTelemetrie, listeAlertes, lireReglages, enregistrerReglages } = require('./database');
const { resumeAnalytique } = require('./analytics');
const { publierCommande } = require('./mqtt');

const router = express.Router();

// Vérifie un nombre strictement positif.
function nombrePositif(valeur) {
  return typeof valeur === 'number' && Number.isFinite(valeur) && valeur > 0;
}

// Traduit le résultat de publication MQTT en réponse JSON.
function repondrePublication(res, resultat, commande) {
  if (resultat.succes) {
    return res.status(200).json({ message: 'Commande publiée', commande });
  }
  if (resultat.raison === 'mqtt_non_connecte') {
    return res.status(503).json({ erreur: 'MQTT non connecté' });
  }
  if (resultat.raison === 'commande_invalide') {
    return res.status(400).json({ erreur: 'Commande invalide' });
  }
  return res.status(502).json({ erreur: 'Échec de publication MQTT' });
}

// Renvoie la dernière télémesure reçue.
function getDerniereTelemetrie(req, res) {
  const telemetrie = derniereTelemetrie();
  if (!telemetrie) {
    return res.status(404).json({ erreur: 'Aucune télémesure reçue' });
  }
  return res.json(telemetrie);
}

// Renvoie l'historique des télémesures.
function getHistoriqueTelemetrie(req, res) {
  return res.json(historiqueTelemetrie());
}

// Renvoie la liste des alertes.
function getAlertes(req, res) {
  return res.json(listeAlertes());
}

// Renvoie le résumé analytique.
function getAnalytique(req, res) {
  return res.json(resumeAnalytique());
}

// Renvoie les réglages actuels.
function getReglages(req, res) {
  return res.json(lireReglages());
}

// Modifie le tarif et le plafond de puissance.
function putReglages(req, res) {
  const corps = req.body || {};
  const { tarifKwhFcfa, puissanceTotaleMaxW } = corps;
  if (!nombrePositif(tarifKwhFcfa) || !nombrePositif(puissanceTotaleMaxW)) {
    return res.status(400).json({ erreur: 'Réglages invalides, nombres positifs requis' });
  }
  const reglages = enregistrerReglages({ tarifKwhFcfa, puissanceTotaleMaxW });
  return res.json(reglages);
}

// Publie une commande de charge.
async function postCharge(req, res) {
  const corps = req.body || {};
  const { index, valeur } = corps;
  if (!Number.isInteger(index) || index < 0 || index > 6 || typeof valeur !== 'boolean') {
    return res.status(400).json({ erreur: 'Index entre 0 et 6 et valeur booléenne requises' });
  }
  const commande = { type: 'charge', index, valeur };
  try {
    const resultat = await publierCommande(commande);
    return repondrePublication(res, resultat, commande);
  } catch (erreur) {
    return res.status(500).json({ erreur: 'Erreur de publication MQTT' });
  }
}

// Publie une commande d'automatisation.
async function postAutomatisation(req, res) {
  const corps = req.body || {};
  const { piece, valeur } = corps;
  if (!Number.isInteger(piece) || piece < 0 || piece > 2 || typeof valeur !== 'boolean') {
    return res.status(400).json({ erreur: 'Pièce entre 0 et 2 et valeur booléenne requises' });
  }
  const commande = { type: 'automatisation', piece, valeur };
  try {
    const resultat = await publierCommande(commande);
    return repondrePublication(res, resultat, commande);
  } catch (erreur) {
    return res.status(500).json({ erreur: 'Erreur de publication MQTT' });
  }
}

// Enregistre les routes de l'API.
router.get('/telemetrie/derniere', getDerniereTelemetrie);
router.get('/telemetrie/historique', getHistoriqueTelemetrie);
router.get('/alertes', getAlertes);
router.get('/analytique', getAnalytique);
router.get('/reglages', getReglages);
router.put('/reglages', putReglages);
router.post('/commandes/charge', postCharge);
router.post('/commandes/automatisation', postAutomatisation);

module.exports = router;