// Gère les réponses JSON et les erreurs HTTP.
async function gererReponse(reponse, autoriser404 = false) {
  if (autoriser404 && reponse.status === 404) {
    return null;
  }
  let donnees;
  try {
    donnees = await reponse.json();
  } catch (e) {
    if (!reponse.ok) {
      throw new Error(`Erreur HTTP ${reponse.status}`);
    }
    throw new Error('Réponse JSON invalide du back-end');
  }
  if (!reponse.ok) {
    const message = donnees && donnees.erreur ? donnees.erreur : `Erreur HTTP ${reponse.status}`;
    throw new Error(message);
  }
  return donnees;
}

// Récupère la dernière télémesure, null si absente.
export async function recupererDerniereTelemetrie() {
  const reponse = await fetch('/api/telemetrie/derniere');
  return gererReponse(reponse, true);
}

// Récupère les alertes.
export async function recupererAlertes() {
  const reponse = await fetch('/api/alertes');
  return gererReponse(reponse);
}

// Récupère le résumé analytique.
export async function recupererAnalytique() {
  const reponse = await fetch('/api/analytique');
  return gererReponse(reponse);
}

// Récupère les réglages.
export async function recupererReglages() {
  const reponse = await fetch('/api/reglages');
  return gererReponse(reponse);
}

// Met à jour le tarif et le plafond de puissance.
export async function mettreAJourReglages(reglages) {
  const reponse = await fetch('/api/reglages', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tarifKwhFcfa: reglages.tarifKwhFcfa,
      puissanceTotaleMaxW: reglages.puissanceTotaleMaxW
    })
  });
  return gererReponse(reponse);
}

// Envoie une commande de charge.
export async function envoyerCommandeCharge(index, valeur) {
  const reponse = await fetch('/api/commandes/charge', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ index, valeur })
  });
  return gererReponse(reponse);
}

// Envoie une commande d'automatisation.
export async function envoyerCommandeAutomatisation(piece, valeur) {
  const reponse = await fetch('/api/commandes/automatisation', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ piece, valeur })
  });
  return gererReponse(reponse);
}