const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  calculerProfils,
  detecterAnomalies,
  detecterAlertesSeuil,
  prevoirJournee,
  calculerEconomies
} = require('../software/backend/src/analytics.js');

// Crée une télémesure complète à une heure locale.
function telemetrieExemple(heure, puissances, total, etats = {}) {
  return {
    puissancePiece_W: puissances,
    puissanceTotale_W: total,
    chargeAllumee: etats.chargeAllumee || [true, true, true, true, true, true, false],
    chargeDelestee: etats.chargeDelestee || [false, false, false, false, false, false, false],
    pieceOccupee: etats.pieceOccupee || [true, true, true],
    timestampReceptionServeur_ms: new Date(2025, 0, 15, heure).getTime()
  };
}

// Vérifie les profils horaires et les heures sans mesure.
test('calculerProfils calcule les moyennes par pièce et par heure locale', () => {
  const historique = [
    telemetrieExemple(10, [10, 20, 30], 60),
    telemetrieExemple(10, [20, 40, 60], 120),
    telemetrieExemple(11, [5, 10, 15], 30)
  ];
  const profils = calculerProfils(historique);
  assert.deepEqual(profils.map((p) => p[10]), [15, 30, 45]);
  assert.deepEqual(profils.map((p) => p[11]), [5, 10, 15]);
  assert.deepEqual(profils.map((p) => p[12]), [null, null, null]);
});

// Vérifie la détection d'anomalie par rapport au profil.
test('detecterAnomalies signale seulement un dépassement net du profil', () => {
  const historique = [
    telemetrieExemple(10, [10, 20, 30], 60),
    telemetrieExemple(10, [20, 40, 60], 120)
  ];
  const profils = calculerProfils(historique);
  const normale = telemetrieExemple(10, [16, 30, 45], 91);
  const anormale = telemetrieExemple(10, [30, 30, 45], 105);
  assert.deepEqual(detecterAnomalies(normale, profils), []);
  const anomalies = detecterAnomalies(anormale, profils);
  assert.equal(anomalies.length, 1);
  assert.equal(anomalies[0].piece, 0);
});

// Vérifie les seuils par pièce et le plafond total.
test('detecterAlertesSeuil utilise les seuils par défaut et le plafond total', () => {
  const telemetrie = telemetrieExemple(10, [30, 20, 70], 120);
  const alertes = detecterAlertesSeuil(telemetrie, { puissanceTotaleMaxW: 100 });
  assert.equal(alertes.length, 3);
  assert.ok(alertes.some((a) => a.type === 'seuil_piece' && a.piece === 0));
  assert.ok(alertes.some((a) => a.type === 'seuil_piece' && a.piece === 2));
  assert.ok(alertes.some((a) => a.type === 'seuil_total'));
});

// Vérifie l'énergie et le coût de la prévision.
test('prevoirJournee calcule l’énergie et le coût avec un tarif connu', () => {
  const profils = Array.from({ length: 3 }, () => Array(24).fill(null));
  profils[0][10] = 15;
  profils[1][10] = 30;
  profils[2][10] = 45;
  const prevision = prevoirJournee(profils, 100);
  assert.equal(prevision.energieWh, 90);
  assert.ok(Math.abs(prevision.coutFcfa - 9) < 1e-9);
});

// Vérifie les économies d’une pièce vide et d’un délestage.
test('calculerEconomies retourne une puissance et un coût évités cohérents', () => {
  const profils = Array.from({ length: 3 }, () => Array(24).fill(null));
  profils[0][10] = 15;
  profils[1][10] = 30;
  profils[2][10] = 45;
  const telemetrie = telemetrieExemple(10, [0, 20, 50], 70, {
    chargeAllumee: [false, true, true, false, true, true, false],
    chargeDelestee: [false, false, false, false, false, false, true],
    pieceOccupee: [false, true, true]
  });
  const economies = calculerEconomies(telemetrie, profils, 100);
  assert.equal(economies.puissanceEvitee_W, 30);
  assert.equal(economies.energieWh, 30);
  assert.ok(Math.abs(economies.coutFcfa - 3) < 1e-9);
});