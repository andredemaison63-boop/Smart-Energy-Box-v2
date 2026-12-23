const { historiqueTelemetrie, ajouterAlerte, lireReglages } = require('./database');

const NB_PIECES = 3;
const NB_CHARGES = 7;
const NB_HEURES = 24;
const MARGE_ANOMALIE_W = 10; // W
const DELAI_ALERTES_MS = 300000; // ms
const LIMITE_ANOMALIES_RECENTES = 50;
const DUREE_ESTIMATION_HEURES = 1; // h
const SEUILS_ALERTES_PIECES_DEFAUT = [25, 25, 60]; // W
const CHARGES_PAR_PIECE = [2, 2, 3];

// Heure locale de la télémesure.
function heureTelemetrie(telemetrie) {
  const timestamp = telemetrie.timestampReceptionServeur_ms || telemetrie.timestamp_ms || 0;
  return new Date(timestamp).getHours();
}

// Calcule la puissance moyenne de chaque pièce par heure.
function calculerProfils(historique) {
  const sommes = Array.from({ length: NB_PIECES }, () => Array(NB_HEURES).fill(0));
  const comptages = Array.from({ length: NB_PIECES }, () => Array(NB_HEURES).fill(0));
  for (const telemetrie of historique) {
    const heure = heureTelemetrie(telemetrie);
    const puissances = Array.isArray(telemetrie.puissancePiece_W) ? telemetrie.puissancePiece_W : [];
    for (let piece = 0; piece < NB_PIECES; piece += 1) {
      sommes[piece][heure] += Number(puissances[piece]) || 0;
      comptages[piece][heure] += 1;
    }
  }
  return sommes.map((liste, piece) => liste.map((somme, heure) => {
    return comptages[piece][heure] ? somme / comptages[piece][heure] : null;
  }));
}

// Détecte une puissance nettement au-dessus du profil horaire.
function detecterAnomalies(telemetrie, profils) {
  const heure = heureTelemetrie(telemetrie);
  const anomalies = [];
  for (let piece = 0; piece < NB_PIECES; piece += 1) {
    const profil = profils[piece][heure];
    const puissance = telemetrie.puissancePiece_W[piece];
    if (profil !== null && puissance > profil + MARGE_ANOMALIE_W) {
      anomalies.push({ type: 'anomalie', piece, puissance_W: puissance, profil_W: profil });
    }
  }
  return anomalies;
}

// Détecte les alertes de seuil fixe.
function detecterAlertesSeuil(telemetrie, reglages) {
  const alertes = [];
  const seuils = Array.isArray(reglages.seuilAlertePieceW) ?
    reglages.seuilAlertePieceW : SEUILS_ALERTES_PIECES_DEFAUT;
  for (let piece = 0; piece < NB_PIECES; piece += 1) {
    const seuil = seuils[piece] ?? SEUILS_ALERTES_PIECES_DEFAUT[piece];
    const puissance = telemetrie.puissancePiece_W[piece];
    if (puissance > seuil) {
      alertes.push({ type: 'seuil_piece', piece, puissance_W: puissance, seuil_W: seuil });
    }
  }
  const plafond = Number(reglages.puissanceTotaleMaxW);
  if (telemetrie.puissanceTotale_W > plafond) {
    alertes.push({ type: 'seuil_total', piece: null, puissance_W: telemetrie.puissanceTotale_W, plafond_W: plafond });
  }
  return alertes;
}

// Estime la journée à partir du profil horaire.
function prevoirJournee(profils, tarifKwhFcfa) {
  let energieWh = 0;
  for (let piece = 0; piece < NB_PIECES; piece += 1) {
    for (let heure = 0; heure < NB_HEURES; heure += 1) {
      energieWh += profils[piece][heure] || 0;
    }
  }
  return { energieWh, coutFcfa: energieWh / 1000 * tarifKwhFcfa };
}

// Indice de la pièce associée à une charge.
function pieceDeCharge(index) {
  if (index < NB_PIECES) {
    return index;
  }
  if (index < 2 * NB_PIECES) {
    return index - NB_PIECES;
  }
  return NB_PIECES - 1;
}

// Estime les économies sur une heure à partir des états.
function calculerEconomies(telemetrie, profils, tarifKwhFcfa) {
  const heure = heureTelemetrie(telemetrie);
  let puissanceEvitee_W = 0;
  for (let index = 0; index < NB_CHARGES; index += 1) {
    const piece = pieceDeCharge(index);
    const profil = profils[piece][heure] || 0;
    const puissanceEstimee_W = profil / CHARGES_PAR_PIECE[piece];
    const videEtEteinte = !telemetrie.pieceOccupee[piece] && !telemetrie.chargeAllumee[index];
    if (telemetrie.chargeDelestee[index] || videEtEteinte) {
      puissanceEvitee_W += puissanceEstimee_W;
    }
  }
  const energieWh = puissanceEvitee_W * DUREE_ESTIMATION_HEURES;
  return { puissanceEvitee_W, energieWh, coutFcfa: energieWh / 1000 * tarifKwhFcfa };
}

const dernieresAlertes = new Map();
const anomaliesRecentes = [];

// Évite de recréer la même alerte trop fréquemment.
function enregistrerAlerteSiNecessaire(alerte) {
  const cle = `${alerte.type}:${alerte.piece}`;
  const maintenant = Date.now();
  const precedente = dernieresAlertes.get(cle) || 0;
  if (maintenant - precedente < DELAI_ALERTES_MS) {
    return false;
  }
  dernieresAlertes.set(cle, maintenant);
  ajouterAlerte(alerte);
  return true;
}

// Analyse une télémesure et crée les alertes nécessaires.
function analyserTelemetrie(telemetrie) {
  const profils = calculerProfils(historiqueTelemetrie());
  const reglages = lireReglages();
  const anomalies = detecterAnomalies(telemetrie, profils);
  anomaliesRecentes.push(...anomalies);
  if (anomaliesRecentes.length > LIMITE_ANOMALIES_RECENTES) {
    anomaliesRecentes.splice(0, anomaliesRecentes.length - LIMITE_ANOMALIES_RECENTES);
  }
  for (const anomalie of anomalies) {
    enregistrerAlerteSiNecessaire(anomalie);
  }
  const alertes = detecterAlertesSeuil(telemetrie, reglages);
  for (const alerte of alertes) {
    enregistrerAlerteSiNecessaire(alerte);
  }
  return { anomalies, alertes };
}

// Résume les profils, anomalies, prévision et économies.
function resumeAnalytique() {
  const historique = historiqueTelemetrie();
  const profils = calculerProfils(historique);
  const reglages = lireReglages();
  const prevision = prevoirJournee(profils, reglages.tarifKwhFcfa);
  const derniere = historique[historique.length - 1] || null;
  const economies = derniere ? calculerEconomies(derniere, profils, reglages.tarifKwhFcfa) :
    { puissanceEvitee_W: 0, energieWh: 0, coutFcfa: 0 };
  return {
    profils,
    anomaliesRecentes: anomaliesRecentes.slice(-LIMITE_ANOMALIES_RECENTES),
    prevision,
    economies
  };
}

module.exports = {
  analyserTelemetrie,
  resumeAnalytique,
  calculerProfils,
  detecterAnomalies,
  detecterAlertesSeuil,
  prevoirJournee,
  calculerEconomies
};