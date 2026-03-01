# Aviator Algorithm Documentation (v2)

## Source file
- `js/cosmos-algorithms.js`

## Goal
Predict:
- likely next round time,
- estimated result (`x`),
- threshold probabilities (`x1.50`),
- 3-round scenarios (min/avg/max) with `> x1.50` filtering.

## Inputs
- `decimal` (10 digits)
- `last crash time` (`hh:mm:ss`)
- `previous result` (`x`)
- optional local context: `empiricalRate`, `sampleSize`, `threshold`

## Core formula
- `baseResult = max(1.0, (Constant x RTP) / Decimal)`
- Defaults: `Constant=94967295`, `RTP=0.97`

## Probabilistic layer
1. Theory:
- `P(X > threshold) ~= RTP / threshold`

2. Local calibration:
- blend theoretical and local empirical rates

3. Confidence:
- depends on sample size and drift between theory/calibration

4. 3-round projection (max):
- outputs: `min`, `avg`, `max`, `probAbove`, `isHigh`

## Key outputs
- `probAboveThreshold` (%)
- `probThreeAboveThreshold` (%)
- `confidenceScore` (%)
- `threeRoundForecast` (max 3 rounds)
- `highThreeRounds`
