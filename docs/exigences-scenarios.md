# Smart Energy Box v2 — Exigences et scénarios

## 1. Objectif
Concevoir une maquette IoT 12 V continu pour mesurer, piloter et optimiser la consommation de trois pièces.
Le système doit distinguer une automatisation de base et une couche intelligente pour chaque scénario.

## 2. Architecture matérielle
- Contrôleur : ESP32 DevKit avec Wi-Fi.
- Alimentation principale : 12 V, 5 A.
- Conversion logique : convertisseur abaisseur 12 V vers 5 V basé sur LM2596.
- Mesure de tension : un capteur 0-25 V sur le bus commun 12 V.
- Mesure de courant : trois capteurs ACS712 20 A, un par pièce.
- Détection : trois capteurs PIR HC-SR501, un par pièce.
- Pilotage : un module de huit relais 5 V pour sept charges et une voie de réserve.
- Charges : trois lampes 12 V, trois ventilateurs 12 V et une plaque chauffante 12 V 50 W.
- Protection : fusibles, porte-fusibles, borniers et fils de section adaptée.

## 3. Principes de mesure
La puissance d’une pièce est calculée par P = V × I.
La tension du bus commun est utilisée pour les trois circuits.
Le courant de chaque pièce est mesuré en série sur son fil positif.
La puissance totale est la somme des puissances des trois pièces.
L’énergie cumulée est calculée en Wh par intégration de P × dt.
Le coût est exprimé en FCFA avec un tarif de kWh configurable.

## 4. Contraintes techniques de mesure
La version ACS712 20 A est retenue avec une sensibilité d’environ 100 mV/A.
La sortie à courant nul est d’environ 2,5 V et doit être calibrée au démarrage.
Une moyenne d’environ cent lectures est utilisée pour réduire le bruit.
Seules les broches ADC1 de l’ESP32 sont utilisées pour les capteurs analogiques.
La lecture ADC doit être calibrée car l’ADC de l’ESP32 n’est pas parfaitement linéaire.
Le capteur de tension 0-25 V donne environ 2,4 V pour un bus de 12 V.
La tension du bus ne doit pas dépasser environ 16 V avec ce diviseur.
Les mesures sont continues en courant continu ; fréquence et facteur de puissance ne sont pas mesurés.
La précision attendue est moyenne et adaptée à une maquette éducative.
Les charges d’une pièce, lampe et ventilateur, sont mesurées ensemble par le même ACS712.

## 5. Scénario 1 — Surveillance et suivi de la consommation
### Partie automatisée
Afficher en temps réel la puissance de chaque circuit et l’énergie cumulée.
Déclencher une alerte lorsqu’un circuit dépasse un seuil fixe configurable.
### Partie intelligente
Apprendre le profil de consommation de chaque circuit par tranche horaire.
Détecter une consommation anormale par rapport au profil de cette tranche.
Estimer la consommation de la journée et son coût en FCFA.
### Tableau de bord
Afficher puissance, énergie, coût, courbe horaire, zone normale et alertes.

## 6. Scénario 2 — Élimination du gaspillage
### Partie automatisée
Éteindre l’éclairage et la ventilation d’une pièce vide après un délai fixe.
### Partie intelligente
Apprendre les horaires d’occupation de chaque pièce.
Adapter le délai de coupure à l’occupation habituelle de la tranche horaire.
Calculer l’énergie et le coût évités par rapport à un fonctionnement sans gestion.
### Tableau de bord et contrôle
Afficher l’état occupé ou vide de chaque pièce et l’état de ses charges.
Afficher l’énergie économisée et le coût évité.
Permettre de forcer l’allumage ou l’extinction d’une charge.
Permettre de désactiver l’automatisation d’une pièce.

## 7. Scénario 3 — Pic de puissance et délestage
Le bâtiment dispose d’un plafond de puissance totale configurable.
Les charges sont classées critiques, de confort ou différables.
Les charges critiques ne doivent jamais être coupées par le délestage.
La plaque chauffante est différable par défaut.
### Partie automatisée
Couper une charge fixe si la puissance totale dépasse le plafond.
### Partie intelligente
Suivre la tendance de la puissance pour anticiper un dépassement.
Couper d’abord les charges différables, puis les charges de confort.
Ne couper que la puissance nécessaire pour revenir sous le plafond.
Remettre les charges en service lorsque la marge redevient suffisante.
Reporter une charge différable vers une période de faible consommation.
### Tableau de bord et contrôle
Afficher la puissance totale, le plafond, la tendance et les charges coupées.
Afficher la priorité des charges et le journal des délestages.
Permettre de modifier le plafond et les priorités depuis l’application.

## 8. Bonus — Source d’énergie
Choisir entre réseau et source de secours ou solaire simulé.
Tenir compte de la disponibilité et du coût de la source.
Afficher la source utilisée.

## 9. Exigences communes
Assurer une supervision centralisée sur un tableau de bord unique.
Assurer la communication bidirectionnelle entre la box et le back-end.
Remonter les mesures, les alertes et l’historique.
Recevoir les commandes à distance et les réglages de l’opérateur.
Présenter clairement la base automatisée puis la couche intelligente.

## 10. Priorité de réalisation
Réaliser d’abord le scénario 1, car il conditionne les deux autres.
Réaliser ensuite le scénario 3, puis le scénario 2.

## 11. Critères d’acceptation
Les mesures de puissance et d’énergie sont cohérentes avec la maquette.
Les alertes de seuil et les commandes manuelles fonctionnent.
Le délestage respecte le plafond et les priorités configurées.
La gestion d’occupation éteint les charges pertinentes et calcule les économies.
Le dashboard présente les trois scénarios et leur couche intelligente.
Le firmware utilise Arduino IDE et les broches ADC1.
Le back-end assure la liaison avec l’ESP32 et le dashboard.
Le rapport Word regroupe les spécifications, schémas et codes.