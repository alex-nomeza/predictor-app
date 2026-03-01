# Roadmap Implementation (v2+)

## Suggested Next Priorities
- Add rolling quality metrics (20/50/100), FP/FN, calibration MAE.
- Add signal governance: strict mode, cooldown, threshold presets.
- Add export/import JSON with schema versioning.
- Add deterministic test suite for predictor outputs.
- Add backtest replay page with summary report.

## Constraint
- Projection logic remains capped to 3 rounds.

## Multi-Game Structure
- Cosmos: `js/cosmos-algorithms.js` + `js/cosmos-app.js`
- Aviator: `js/aviator-algorithms.js` + `js/aviator-app.js`
- Jet X: `js/jetx-algorithms.js` + `js/jetx-app.js`
