require('dotenv').config();
const express = require('express');
const cors = require('cors');
const routes = require('./routes');
const { initialiserDatabase } = require('./database');
const { initialiserMqtt } = require('./mqtt');

const app = express();
const port = process.env.PORT || 3000;

// Middlewares de base.
app.use(cors());
app.use(express.json());

// Route de santé de l'API.
app.get('/api/sante', (req, res) => {
  res.json({ statut: 'ok', message: 'Le serveur fonctionne' });
});

// Routes de l'API.
app.use('/api', routes);

// Route inconnue : réponse JSON 404.
app.use((req, res) => {
  res.status(404).json({ erreur: 'Route introuvable' });
});

// Erreur serveur : réponse JSON 500 sans détail interne.
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ erreur: 'Erreur interne du serveur' });
});

// Initialise la persistance et MQTT avant le démarrage.
async function demarrerServeur() {
  try {
    await initialiserDatabase();
    await initialiserMqtt();
    app.listen(port, () => {
      console.log(`Serveur Smart Energy Box démarré sur le port ${port}`);
    });
  } catch (erreur) {
    console.error('Impossible de démarrer le serveur');
    process.exit(1);
  }
}

demarrerServeur();