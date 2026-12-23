# Guide de câblage — Smart Energy Box v2

## 1. Précautions générales
Couper l’alimentation 12 V avant chaque opération de câblage.
Ne jamais brancher ou débrancher un fil sous tension.
Utiliser des fils de section adaptée, des borniers et des fusibles 4 A.
Suivre `hardware/netlist-proteus.csv`, `hardware/schema-commande.svg` et `hardware/schema-puissance.svg`.
Conserver les références exactes de `hardware/nomenclature.csv`.

## 2. Correspondance des broches ESP32
- `CAP-TENSION-0-25V OUT` → `GPIO34` (ADC1_CH6).
- `ACS712-20A` pièce 1 `OUT1` → `GPIO35` (ADC1_CH7).
- `ACS712-20A` pièce 2 `OUT2` → `GPIO32` (ADC1_CH4).
- `ACS712-20A` pièce 3 `OUT3` → `GPIO33` (ADC1_CH5).
- `HC-SR501` pièce 1 `OUT1` → `GPIO27`.
- `HC-SR501` pièce 2 `OUT2` → `GPIO26`.
- `HC-SR501` pièce 3 `OUT3` → `GPIO25`.
- `RELAIS-8-CANALS-5V IN1` → `GPIO23` : lampe pièce 1.
- `IN2` → `GPIO22` : lampe pièce 2.
- `IN3` → `GPIO21` : lampe pièce 3.
- `IN4` → `GPIO19` : ventilateur pièce 1.
- `IN5` → `GPIO18` : ventilateur pièce 2.
- `IN6` → `GPIO5` : ventilateur pièce 3.
- `IN7` → `GPIO17` : plaque chauffante.
- `IN8` → `GPIO16` : voie de réserve, contacts non câblés.
- Seules `GPIO34`, `GPIO35`, `GPIO32` et `GPIO33` sont utilisées en ADC1 pour les capteurs analogiques.

## 3. Câblage étape par étape
### Étape 1 — Couper l’alimentation
Mettre `ALIM-12V-5A` hors tension et vérifier l’absence de tension aux borniers.
### Étape 2 — Préparer le LM2596
Brancher `LM2596 IN+` sur `12V_PLUS` et `IN-` sur `12V_MINUS`.
Régler le LM2596 à 5 V au multimètre sur `OUT+` avant toute connexion à l’ESP32 et aux capteurs.
Ne pas connecter `OUT+` à `ESP32-DEVKIT 5V` tant que la tension n’est pas validée.
### Étape 3 — Installer la masse commune
Relier `LM2596 OUT-`, `ESP32-DEVKIT GND`, `RELAIS-8-CANALS-5V GND` et les masses des capteurs au `12V_MINUS` commun.
Vérifier au multimètre la continuité de la masse entre 12 V, LM2596, ESP32, ACS712, PIR et relais.
### Étape 4 — Câbler l’alimentation 5 V
Relier `LM2596 OUT+` au rail `5V_LOGIQUE`.
Alimentation : `ESP32-DEVKIT 5V`, `RELAIS-8-CANALS-5V VCC`, `CAP-TENSION-0-25V VCC`, `ACS712-20A VCC1/VCC2/VCC3` et `HC-SR501 VCC1/VCC2/VCC3`.
### Étape 5 — Câbler le capteur de tension
Relier `CAP-TENSION-0-25V IN+` à `12V_PLUS` et `IN-` à `12V_MINUS`.
Relier `CAP-TENSION-0-25V OUT` à `ESP32-DEVKIT GPIO34`.
Ne pas dépasser environ 16 V sur le bus avec ce diviseur.
### Étape 6 — Câbler les ACS712 dans le sens du courant
Pièce 1 : `LOT-FUSIBLES-BORNIERS Entree piece 1` sur `12V_PLUS`, puis `Sortie piece 1` vers `ACS712-20A IP+1`.
Relier `ACS712-20A IP-1` aux relais `COM1` et `COM4`.
Pièce 2 : fusible `Entree piece 2` sur `12V_PLUS`, `Sortie piece 2` vers `ACS712-20A IP+2`.
Relier `ACS712-20A IP-2` aux relais `COM2` et `COM5`.
Pièce 3 : fusible `Entree piece 3` sur `12V_PLUS`, `Sortie piece 3` vers `ACS712-20A IP+3`.
Relier `ACS712-20A IP-3` aux relais `COM3`, `COM6` et `COM7`.
Installer un fusible 4 A dans chaque circuit de pièce.
### Étape 7 — Câbler les relais et les charges
`RELAIS-8-CANALS-5V NO1` vers `LAMPE-12V-12-20W P1+` de la pièce 1.
`NO2` vers `LAMPE-12V-12-20W P2+` de la pièce 2.
`NO3` vers `LAMPE-12V-12-20W P3+` de la pièce 3.
`NO4` vers `VENTILATEUR-12V P1+` de la pièce 1.
`NO5` vers `VENTILATEUR-12V P2+` de la pièce 2.
`NO6` vers `VENTILATEUR-12V P3+` de la pièce 3.
`NO7` vers `PLAQUE-12V-50W-100C P+`.
Relier tous les retours de charges `P1-`, `P2-`, `P3-` et `P-` à `12V_MINUS`.
Laisser `COM8` et `NO8` non câblés.
### Étape 8 — Câbler les commandes des relais
Relier `ESP32-DEVKIT GPIO23`, `GPIO22`, `GPIO21`, `GPIO19`, `GPIO18`, `GPIO5`, `GPIO17` et `GPIO16` aux relais `IN1` à `IN8` dans cet ordre.
Point de vigilance : `GPIO5` commande `IN6`, donc le ventilateur de la pièce 3.
Vérifier que le module relais ne perturbe pas le démarrage de l’ESP32 et que les relais restent désactivés au reset.
### Étape 9 — Câbler les PIR
Relier `HC-SR501 pièce 1 OUT1` à `GPIO27`, pièce 2 `OUT2` à `GPIO26` et pièce 3 `OUT3` à `GPIO25`.
Alimenter chaque `HC-SR501` en 5 V avec la masse commune.

## 4. Calibration des mesures
Mettre les charges hors tension et les ACS712 à courant nul.
Mesurer la sortie de chaque `ACS712-20A` : elle doit être proche de 2,5 V.
Mémoriser ce zéro pour chaque pièce et le soustraire aux lectures ultérieures.
Présenter une charge connue de chaque pièce et vérifier le sens de mesure.
Placer le bus à 12 V et vérifier `CAP-TENSION-0-25V OUT` sur `GPIO34`.
Utiliser une moyenne d’environ cent lectures ADC1 pour réduire le bruit.
Calibrer la linéarité ADC1 avec des mesures de référence.
Ne pas utiliser ADC2 avec le Wi-Fi.

## 5. Réglage des PIR HC-SR501
Régler la sensibilité pour éviter les déclenchements parasites.
Régler la temporisation selon le délai de coupure souhaité.
Choisir le mode de déclenchement : répétable ou non répétable.
Tester chaque pièce séparément avec `HC-SR501 OUT1`, `OUT2` et `OUT3`.

## 6. Vérifications avant première mise sous tension
Contrôler la continuité de chaque fil et de chaque bornier.
Vérifier l’absence de court-circuit entre `12V_PLUS` et `12V_MINUS`.
Contrôler les polarités de l’alimentation, du LM2596, des ACS712 et des charges.
Vérifier que les trois fusibles 4 A sont en place.
Contrôler que toutes les masses sont communes et que le LM2596 délivre 5 V.
Relire le câblage avec `hardware/netlist-proteus.csv` et les deux schémas SVG.

## 7. Ordre des premiers tests
Mettre sous tension avec les relais désactivés et observer le démarrage de l’ESP32.
Tester une pièce à la fois, en commençant par la pièce 1.
Tester d’abord la lampe, puis le ventilateur de cette pièce.
Répéter pour les pièces 2 et 3 avec leurs lampes et ventilateurs.
Vérifier les mesures de tension, de courant, de puissance et d’énergie.
Tester les commandes manuelles depuis le back-end et le dashboard.
Tester le délestage sans plaque chauffante.
Tester la plaque chauffante en dernier, pièce 3, relais 7 et `GPIO17`.
Surveiller la température et couper immédiatement l’alimentation en cas d’anomalie.

## 8. Références à conserver
`ALIM-12V-5A`, `LM2596`, `ESP32-DEVKIT`, `CAP-TENSION-0-25V`.
`ACS712-20A`, `HC-SR501`, `RELAIS-8-CANALS-5V`, `LOT-FUSIBLES-BORNIERS`.
`LAMPE-12V-12-20W`, `VENTILATEUR-12V`, `PLAQUE-12V-50W-100C`.