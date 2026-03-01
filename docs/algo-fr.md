# Documentation de l'algorithme Aviator (v2)

## Fichier source
- `js/cosmos-algorithms.js`

## Objectif
Predire:
- l'heure probable du prochain tour,
- un resultat estime (`x`),
- des probabilites de depassement de seuil (`x1.50`),
- 3 scenarios de tours (min/moy/max) avec filtre `> x1.50`.

## Entrees
- `decimal` (10 chiffres)
- `heure dernier crash` (`hh:mm:ss`)
- `resultat precedent` (`x`)
- contexte local optionnel: `empiricalRate`, `sampleSize`, `threshold`

## Formule de base
- `baseResult = max(1.0, (Constante x RTP) / Decimal)`
- Par defaut: `Constante=94967295`, `RTP=0.97`

## Couche probabiliste
1. Theorie:
- `P(X > seuil) ~= RTP / seuil`

2. Calibration locale:
- combinaison theorie + empirique (historique)

3. Confiance:
- depend de la taille d'echantillon et de l'ecart theorie/calibration

4. Projection 3 tours (max):
- sorties: `min`, `moy`, `max`, `probAbove`, `isHigh`

## Sorties clefs
- `probAboveThreshold` (%), `probThreeAboveThreshold` (%)
- `confidenceScore` (%)
- `threeRoundForecast` (3 tours max)
- `highThreeRounds`
