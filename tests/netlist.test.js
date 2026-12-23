const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const CHEMIN_NETLIST = path.join(__dirname, '../hardware/netlist-proteus.csv');
const EN_TETE = 'reseau;depuis_composant;depuis_broche;vers_composant;vers_broche;remarque';

const existe = fs.existsSync(CHEMIN_NETLIST);
const contenu = existe ? fs.readFileSync(CHEMIN_NETLIST, 'utf8') : '';
const lignes = contenu.trim() ? contenu.trim().split(/\r?\n/) : [];
const connexions = lignes.slice(1).map((ligne) => {
  const c = ligne.split(';');
  return {
    reseau: c[0],
    depuis_composant: c[1],
    depuis_broche: c[2],
    vers_composant: c[3],
    vers_broche: c[4],
    remarque: c[5]
  };
});

// Exige une connexion et nomme son absence.
function exigerConnexion(predicate, description) {
  const connexion = connexions.find(predicate);
  assert.ok(connexion, `Connexion manquante : ${description}`);
  return connexion;
}

test('Le fichier netlist existe et n’est pas vide', () => {
  assert.ok(existe, `Fichier absent : ${CHEMIN_NETLIST}`);
  assert.ok(contenu.trim().length > 0, 'Le fichier netlist est vide');
});

test('L’en-tête et le nombre de colonnes sont corrects', () => {
  assert.equal(lignes[0], EN_TETE);
  lignes.forEach((ligne, index) => {
    assert.equal(ligne.split(';').length, 6, `Ligne ${index + 1} avec un nombre de colonnes incorrect`);
  });
});

// Vérifie les entrées analogiques et numérique des capteurs.
test('Les capteurs sont reliés aux bons GPIO de l’ESP32', () => {
  const capteurs = [
    ['CAP-TENSION-0-25V', 'OUT', 'GPIO34'],
    ['ACS712-20A', 'OUT1', 'GPIO35'],
    ['ACS712-20A', 'OUT2', 'GPIO32'],
    ['ACS712-20A', 'OUT3', 'GPIO33'],
    ['HC-SR501', 'OUT1', 'GPIO27'],
    ['HC-SR501', 'OUT2', 'GPIO26'],
    ['HC-SR501', 'OUT3', 'GPIO25']
  ];
  for (const [composant, broche, gpio] of capteurs) {
    exigerConnexion((c) => c.depuis_composant === composant &&
      c.depuis_broche === broche && c.vers_composant === 'ESP32-DEVKIT' &&
      c.vers_broche === gpio,
    `${composant} ${broche} → ESP32-DEVKIT ${gpio}`);
  }
});

// Vérifie les huit commandes du module relais.
test('Les relais IN1 à IN8 sont reliés aux bons GPIO', () => {
  const entrees = [
    ['IN1', 'GPIO23'],
    ['IN2', 'GPIO22'],
    ['IN3', 'GPIO21'],
    ['IN4', 'GPIO19'],
    ['IN5', 'GPIO18'],
    ['IN6', 'GPIO5'],
    ['IN7', 'GPIO17'],
    ['IN8', 'GPIO16']
  ];
  for (const [entree, gpio] of entrees) {
    exigerConnexion((c) => c.depuis_composant === 'ESP32-DEVKIT' &&
      c.depuis_broche === gpio && c.vers_composant === 'RELAIS-8-CANALS-5V' &&
      c.vers_broche === entree,
    `RELAIS-8-CANALS-5V ${entree} sur ESP32-DEVKIT ${gpio}`);
  }
});

// Vérifie qu’un GPIO n’a pas deux fonctions.
test('Aucun GPIO n’est utilisé pour deux fonctions différentes', () => {
  const usages = new Map();
  for (const c of connexions) {
    let gpio;
    let fonction;
    if (c.vers_composant === 'ESP32-DEVKIT') {
      gpio = c.vers_broche;
      fonction = `${c.depuis_composant}:${c.depuis_broche}`;
    } else if (c.depuis_composant === 'ESP32-DEVKIT') {
      gpio = c.depuis_broche;
      fonction = `${c.vers_composant}:${c.vers_broche}`;
    } else {
      continue;
    }
    if (!gpio.startsWith('GPIO')) {
      continue;
    }
    if (!usages.has(gpio)) {
      usages.set(gpio, new Set());
    }
    usages.get(gpio).add(fonction);
  }
  for (const [gpio, fonctions] of usages) {
    assert.equal(fonctions.size, 1, `GPIO ${gpio} utilisé pour plusieurs fonctions`);
  }
});

// Vérifie la présence des sept charges.
test('Les sept charges sont présentes dans la netlist', () => {
  const versCharge = (composant) => connexions.filter((c) =>
    c.depuis_composant === 'RELAIS-8-CANALS-5V' &&
    c.depuis_broche.startsWith('NO') && c.vers_composant === composant
  );
  assert.equal(versCharge('LAMPE-12V-12-20W').length, 3, 'Connexions manquantes pour les lampes 12 V');
  assert.equal(versCharge('VENTILATEUR-12V').length, 3, 'Connexions manquantes pour les ventilateurs 12 V');
  assert.equal(versCharge('PLAQUE-12V-50W-100C').length, 1, 'Connexion manquante pour la plaque chauffante 12 V');
});

// Vérifie que le relais 8 reste en réserve.
test('Le relais 8 reste en réserve sans charge branchée', () => {
  const contactsReserve = connexions.filter((c) =>
    ['COM8', 'NO8'].includes(c.depuis_broche) ||
    ['COM8', 'NO8'].includes(c.vers_broche)
  );
  assert.equal(contactsReserve.length, 0, 'Le relais 8 doit rester en réserve sans charge branchée');
});