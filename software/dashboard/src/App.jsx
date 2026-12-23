import { useEffect, useState } from 'react';
import {
  recupererDerniereTelemetrie,
  recupererAlertes,
  recupererAnalytique,
  recupererReglages,
  mettreAJourReglages,
  envoyerCommandeCharge,
  envoyerCommandeAutomatisation
} from './api.js';

const NOMS_PIECES = ['Pièce 1', 'Pièce 2', 'Pièce 3'];
const NOMS_CHARGES = [
  'Lampe 1',
  'Lampe 2',
  'Lampe 3',
  'Ventilateur 1',
  'Ventilateur 2',
  'Ventilateur 3',
  'Plaque chauffante'
];

// Affiche les mesures globales.
function ResumeGlobal({ telemetrie }) {
  return (
    <section className="resume-global">
      <h2>Mesures globales</h2>
      <p>Tension du bus : {telemetrie.tensionBus_V} V</p>
      <p>Puissance totale : {telemetrie.puissanceTotale_W} W</p>
      <p>Énergie totale : {telemetrie.energieTotale_Wh} Wh</p>
      <p>Coût estimé : {telemetrie.coutEstime_FCFA} FCFA</p>
    </section>
  );
}

// Affiche les mesures et l'automatisation d'une pièce.
function CartePiece({ piece, nom, telemetrie, onAutomatisation }) {
  const active = telemetrie.automationActive[piece];
  return (
    <article className="carte-piece">
      <h3>{nom}</h3>
      <p>Courant : {telemetrie.courantPiece_A[piece]} A</p>
      <p>Puissance : {telemetrie.puissancePiece_W[piece]} W</p>
      <p>Énergie : {telemetrie.energiePiece_Wh[piece]} Wh</p>
      <p>Occupation : {telemetrie.pieceOccupee[piece] ? 'occupée' : 'vide'}</p>
      <p>Automatisation : {active ? 'activée' : 'désactivée'}</p>
      <button onClick={() => onAutomatisation(piece, !active)}>
        {active ? 'Désactiver' : 'Activer'} l'automatisation
      </button>
    </article>
  );
}

// Affiche l'état et la commande d'une charge.
function CarteCharge({ index, nom, telemetrie, onCommande }) {
  const allumee = telemetrie.chargeAllumee[index];
  return (
    <article className="carte-charge">
      <h3>{nom}</h3>
      <p>État : {allumee ? 'allumée' : 'éteinte'}</p>
      {telemetrie.chargeDelestee[index] && <p className="delestage">Délestée</p>}
      <button onClick={() => onCommande(index, !allumee)}>
        {allumee ? 'Éteindre' : 'Allumer'}
      </button>
    </article>
  );
}

// Affiche les alertes récentes.
function AlertesRecentes({ alertes }) {
  return (
    <section className="alertes">
      <h2>Alertes récentes</h2>
      {alertes.length === 0 ? (
        <p>Aucune alerte</p>
      ) : (
        <ul>
          {alertes.slice(-10).reverse().map((alerte, index) => (
            <li key={index}>
              {alerte.type} — pièce {alerte.piece === null ? 'totale' : alerte.piece + 1}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Affiche la prévision et les économies.
function Analyse({ analytique }) {
  if (!analytique) {
    return <p className="message">Analyse indisponible</p>;
  }
  return (
    <section className="analytique">
      <h2>Analyse</h2>
      <p>Prévision du jour : {analytique.prevision.energieWh} Wh</p>
      <p>Coût prévisionnel : {analytique.prevision.coutFcfa} FCFA</p>
      <p>Économies estimées : {analytique.economies.energieWh} Wh</p>
      <p>Coût évité : {analytique.economies.coutFcfa} FCFA</p>
    </section>
  );
}

// Formulaire des réglages du back-end.
function FormulaireReglages({ reglages, onChange, onSubmit }) {
  return (
    <section className="reglages">
      <h2>Réglages</h2>
      <form onSubmit={onSubmit}>
        <label>
          Tarif du kWh (FCFA)
          <input
            type="number"
            min="0"
            step="any"
            value={reglages.tarifKwhFcfa}
            onChange={(event) => onChange('tarifKwhFcfa', event.target.value)}
          />
        </label>
        <label>
          Puissance totale maximale (W)
          <input
            type="number"
            min="0"
            step="any"
            value={reglages.puissanceTotaleMaxW}
            onChange={(event) => onChange('puissanceTotaleMaxW', event.target.value)}
          />
        </label>
        <button type="submit">Enregistrer</button>
      </form>
    </section>
  );
}
// Composant principal du dashboard.
export default function App() {
  const [telemetrie, setTelemetrie] = useState(null);
  const [alertes, setAlertes] = useState([]);
  const [analytique, setAnalytique] = useState(null);
  const [reglages, setReglages] = useState({ tarifKwhFcfa: '', puissanceTotaleMaxW: '' });
  const [erreur, setErreur] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let actif = true;

    async function charger() {
      try {
        const [t, a, an, r] = await Promise.all([
          recupererDerniereTelemetrie(),
          recupererAlertes(),
          recupererAnalytique(),
          recupererReglages()
        ]);
        if (!actif) return;
        setTelemetrie(t);
        setAlertes(a);
        setAnalytique(an);
        setReglages((actuels) => ({
          tarifKwhFcfa: actuels.tarifKwhFcfa === '' ? r.tarifKwhFcfa : actuels.tarifKwhFcfa,
          puissanceTotaleMaxW: actuels.puissanceTotaleMaxW === '' ? r.puissanceTotaleMaxW : actuels.puissanceTotaleMaxW
        }));
        setErreur('');
      } catch (e) {
        if (actif) setErreur('Le back-end ne répond pas');
      }
    }

    charger();
    const intervalle = setInterval(charger, 5000);
    return () => {
      actif = false;
      clearInterval(intervalle);
    };
  }, []);

  async function executerCommande(promesse, texte) {
    try {
      await promesse;
      const nouvelleTelemetrie = await recupererDerniereTelemetrie();
      setTelemetrie(nouvelleTelemetrie);
      setMessage(texte);
      setErreur('');
    } catch (e) {
      setErreur('La commande a échoué');
    }
  }

  function changerReglage(champ, valeur) {
    setReglages({ ...reglages, [champ]: valeur });
  }

  async function soumettreReglages(evenement) {
    evenement.preventDefault();
    const tarif = Number(reglages.tarifKwhFcfa);
    const plafond = Number(reglages.puissanceTotaleMaxW);
    if (!Number.isFinite(tarif) || tarif <= 0 || !Number.isFinite(plafond) || plafond <= 0) {
      setErreur('Les réglages doivent être des nombres positifs');
      return;
    }
    try {
      const misAJour = await mettreAJourReglages({
        tarifKwhFcfa: tarif,
        puissanceTotaleMaxW: plafond
      });
      setReglages(misAJour);
      setMessage('Réglages mis à jour');
      setErreur('');
    } catch (e) {
      setErreur('Échec de la mise à jour des réglages');
    }
  }

  if (!telemetrie) {
    return (
      <main className="dashboard">
        <h1>Smart Energy Box</h1>
        {erreur && <p className="erreur">{erreur}</p>}
        <p>Aucune télémesure reçue pour le moment.</p>
      </main>
    );
  }

  return (
    <main className="dashboard">
      <h1>Smart Energy Box</h1>
      {erreur && <p className="erreur">{erreur}</p>}
      {message && <p className="message">{message}</p>}
      <ResumeGlobal telemetrie={telemetrie} />
      <section className="pieces">
        <h2>Pièces</h2>
        {NOMS_PIECES.map((nom, piece) => (
          <CartePiece key={nom} piece={piece} nom={nom} telemetrie={telemetrie}
            onAutomatisation={(p, v) => executerCommande(envoyerCommandeAutomatisation(p, v), 'Automatisation mise à jour')}
          />
        ))}
      </section>
      <section className="charges">
        <h2>Charges</h2>
        {NOMS_CHARGES.map((nom, index) => (
          <CarteCharge key={nom} index={index} nom={nom} telemetrie={telemetrie}
            onCommande={(i, v) => executerCommande(envoyerCommandeCharge(i, v), 'Charge mise à jour')}
          />
        ))}
      </section>
      <AlertesRecentes alertes={alertes} />
      <Analyse analytique={analytique} />
      <FormulaireReglages reglages={reglages} onChange={changerReglage} onSubmit={soumettreReglages} />
    </main>
  );
}