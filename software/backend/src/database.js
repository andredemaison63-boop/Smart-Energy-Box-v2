const fs = require('fs');
const path = require('path');

const CHEMIN_FICHIER = process.env.DATA_FILE || './data/smart-energy-box.json';
const CHEMIN_TEMPORAIRE = `${CHEMIN_FICHIER}.tmp`;
const LIMITE_HISTORIQUE = 500; // télémesures

let donnees;

// Structure vide avec les réglages par défaut.
function structureVide() {
  return {
    derniereTelemetrie: null,
    historiqueTelemetries: [],
    alertes: [],
    reglages: {
      tarifKwhFcfa: Number(process.env.TARIF_KWH_FCFA || 100),
      puissanceTotaleMaxW: Number(process.env.PUISSANCE_TOTALE_MAX_W || 50)
    }
  };
}

// Complète une structure lue sans faire planter le serveur.
function normaliserDonnees(brut) {
  const base = structureVide();
  if (!brut || typeof brut !== 'object') {
    return base;
  }
  return {
    derniereTelemetrie: brut.derniereTelemetrie || null,
    historiqueTelemetries: Array.isArray(brut.historiqueTelemetries) ?
      brut.historiqueTelemetries.slice(-LIMITE_HISTORIQUE) : [],
    alertes: Array.isArray(brut.alertes) ? brut.alertes : [],
    reglages: Object.assign(base.reglages, brut.reglages || {})
  };
}

// Écrit via un fichier temporaire puis un renommage.
function ecrireDonnees() {
  try {
    fs.writeFileSync(CHEMIN_TEMPORAIRE, JSON.stringify(donnees, null, 2), 'utf8');
    fs.renameSync(CHEMIN_TEMPORAIRE, CHEMIN_FICHIER);
  } catch (erreur) {
    console.error('Erreur d’écriture de la persistance');
  }
}

// Initialise le dossier, le fichier et les données en mémoire.
function initialiserDatabase() {
  fs.mkdirSync(path.dirname(CHEMIN_FICHIER), { recursive: true });
  if (!fs.existsSync(CHEMIN_FICHIER)) {
    donnees = structureVide();
    ecrireDonnees();
    return;
  }
  try {
    const brut = JSON.parse(fs.readFileSync(CHEMIN_FICHIER, 'utf8'));
    donnees = normaliserDonnees(brut);
  } catch (erreur) {
    donnees = structureVide();
    ecrireDonnees();
  }
}

// Enregistre une télémesure avec l'horodatage serveur.
function enregistrerTelemetrie(telemetrie) {
  const enregistree = {
    ...telemetrie,
    timestampReceptionServeur_ms: Date.now()
  };
  donnees.derniereTelemetrie = enregistree;
  donnees.historiqueTelemetries.push(enregistree);
  if (donnees.historiqueTelemetries.length > LIMITE_HISTORIQUE) {
    donnees.historiqueTelemetries = donnees.historiqueTelemetries.slice(-LIMITE_HISTORIQUE);
  }
  ecrireDonnees();
  return enregistree;
}

function derniereTelemetrie() {
  return donnees.derniereTelemetrie;
}

function historiqueTelemetrie() {
  return donnees.historiqueTelemetries.slice();
}

function ajouterAlerte(alerte) {
  donnees.alertes.push(alerte);
  ecrireDonnees();
  return alerte;
}

function listeAlertes() {
  return donnees.alertes.slice();
}

function lireReglages() {
  return { ...donnees.reglages };
}

function enregistrerReglages(reglages) {
  donnees.reglages = { ...donnees.reglages, ...reglages };
  ecrireDonnees();
  return { ...donnees.reglages };
}

module.exports = {
  initialiserDatabase,
  enregistrerTelemetrie,
  derniereTelemetrie,
  historiqueTelemetrie,
  ajouterAlerte,
  listeAlertes,
  lireReglages,
  enregistrerReglages
};