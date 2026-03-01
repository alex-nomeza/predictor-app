(function () {
    class CosmosPredictor {
        constructor() {
            this.defaultConstant = 94967295;
            this.defaultRtp = 0.97;
            this.defaultThreshold = 1.5;
        }

        sanitizeHex(hex) {
            return (hex || "").replace(/[^0-9a-f]/gi, "").toLowerCase().slice(0, 8) || "f960790f";
        }

        sanitizeDec(dec) {
            return (dec || "").replace(/\D/g, "").slice(0, 10) || "4808686729";
        }

        parsePositiveNumber(value, fallback) {
            const parsed = Number.parseFloat(value);
            return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
        }

        parseDecimalAsNumber(decSanitized) {
            const parsed = Number.parseFloat(decSanitized);
            return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
        }

        clamp(value, min, max) {
            return Math.max(min, Math.min(max, value));
        }

        deriveHexFromDec(decSanitized) {
            try {
                const fromDec = BigInt(decSanitized).toString(16).slice(-8);
                return fromDec.padStart(8, "0");
            } catch {
                return "f960790f";
            }
        }

        getLast3Hex(hexSanitized) {
            return hexSanitized.slice(-3) || "000";
        }

        getSecondFromLast3Hex(last3Hex) {
            return Number.parseInt(last3Hex, 16) % 60;
        }

        getMinutesToAdd(firstHex, firstDec) {
            return firstHex - firstDec;
        }

        calculatePrediction(lastHour, lastMinute, lastSecond, minutesToAdd) {
            const secondsPerDay = 24 * 3600;
            const startSeconds = (lastHour * 3600) + (lastMinute * 60) + lastSecond;
            const adjustedSeconds = startSeconds + (minutesToAdd * 60);
            const totalSeconds = ((adjustedSeconds % secondsPerDay) + secondsPerDay) % secondsPerDay;

            const dayOffset = Math.floor(adjustedSeconds / secondsPerDay);
            const predHour = Math.floor(totalSeconds / 3600);
            const predMinute = Math.floor((totalSeconds % 3600) / 60);
            const predSecond = totalSeconds % 60;

            return {
                hour: predHour,
                minute: predMinute,
                second: predSecond,
                timeStr: `${predHour.toString().padStart(2, "0")}:${predMinute
                    .toString()
                    .padStart(2, "0")}:${predSecond.toString().padStart(2, "0")}`,
                dayOffset,
            };
        }

        formatTimeFromSeconds(totalSeconds) {
            const secondsPerDay = 24 * 3600;
            const normalized = ((totalSeconds % secondsPerDay) + secondsPerDay) % secondsPerDay;
            const hour = Math.floor(normalized / 3600);
            const minute = Math.floor((normalized % 3600) / 60);
            const second = normalized % 60;
            return `${hour.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")}:${second.toString().padStart(2, "0")}`;
        }

        computeBaseResult(constant, rtp, decNumber) {
            const raw = (constant * rtp) / decNumber;
            return Math.max(1, raw);
        }

        computePredictedResult(baseResult, previousResult, minutesToAdd, second) {
            const trendShift = (previousResult - baseResult) * 0.05;
            const timeImpact = Math.sign(minutesToAdd) * Math.min(0.08, Math.abs(minutesToAdd) * 0.008);
            const hexNoise = (((second % 11) - 5) / 100);
            return Math.max(1, baseResult + trendShift + timeImpact + hexNoise);
        }

        computeThresholdProbability(rtp, threshold) {
            return this.clamp(rtp / threshold, 0, 1);
        }

        calibrateProbability(theoreticalProb, empiricalRate, sampleSize) {
            if (!Number.isFinite(empiricalRate) || !Number.isFinite(sampleSize) || sampleSize <= 0) {
                return theoreticalProb;
            }

            const boundedEmpirical = this.clamp(empiricalRate, 0, 1);
            const weight = this.clamp(sampleSize / 80, 0, 0.45);
            return this.clamp((theoreticalProb * (1 - weight)) + (boundedEmpirical * weight), 0, 1);
        }

        computeConfidence(theoreticalProb, calibratedProb, sampleSize) {
            const dataConfidence = this.clamp(0.5 + (sampleSize / 200), 0.5, 0.9);
            const drift = Math.abs(theoreticalProb - calibratedProb);
            const driftPenalty = this.clamp(1 - (drift * 1.8), 0.45, 1);
            return this.clamp(dataConfidence * driftPenalty, 0.4, 0.92);
        }

        computeThreeRoundScenarios(startSeconds, minutesToAdd, predictedResult, previousResult, threshold, baseProb) {
            const rounds = [];
            const stepMinutes = Math.max(1, Math.abs(minutesToAdd) || 1);
            const momentum = this.clamp((previousResult - threshold) * 0.03, -0.08, 0.08);

            for (let round = 1; round <= 3; round += 1) {
                const roundTime = this.formatTimeFromSeconds(startSeconds + (round * stepMinutes * 60));
                const roundProb = this.clamp(baseProb + momentum - ((round - 1) * 0.04), 0.05, 0.95);
                const expected = Math.max(1, threshold + ((roundProb - 0.5) * 2.4) + ((predictedResult - threshold) * 0.35));
                const spread = Math.max(0.15, ((1 - roundProb) * 0.9) + ((round - 1) * 0.1));
                const min = Math.max(1, expected - spread);
                const max = Math.max(expected, expected + (spread * 1.2));

                rounds.push({
                    round,
                    time: roundTime,
                    min: min.toFixed(2),
                    avg: expected.toFixed(2),
                    max: max.toFixed(2),
                    probAbove: (roundProb * 100).toFixed(1),
                    isHigh: min > threshold && expected > threshold && max > threshold,
                });
            }

            return rounds;
        }

        predict(hex, dec, lastHour, lastMinute, lastSecond, constant, rtp, previousResult, modelContext) {
            const context = modelContext || {};
            const threshold = this.parsePositiveNumber(context.threshold, this.defaultThreshold);
            const empiricalRate = Number.parseFloat(context.empiricalRate);
            const sampleSize = Number.parseInt(context.sampleSize, 10);

            const sanitizedDec = this.sanitizeDec(dec);
            const sanitizedHex = hex ? this.sanitizeHex(hex) : this.deriveHexFromDec(sanitizedDec);
            const firstHex = Number.parseInt(sanitizedHex[0], 16);
            const firstDec = Number.parseInt(sanitizedDec[0], 10);
            const minutesToAdd = this.getMinutesToAdd(firstHex, firstDec);

            const last3Hex = this.getLast3Hex(sanitizedHex);
            const second = this.getSecondFromLast3Hex(last3Hex);
            const prediction = this.calculatePrediction(lastHour, lastMinute, lastSecond, minutesToAdd);

            const safeConst = this.parsePositiveNumber(constant, this.defaultConstant);
            const safeRtp = this.parsePositiveNumber(rtp, this.defaultRtp);
            const safePreviousResult = this.parsePositiveNumber(previousResult, 1);
            const decNumber = this.parseDecimalAsNumber(sanitizedDec);

            const baseResult = this.computeBaseResult(safeConst, safeRtp, decNumber);
            const predictedResult = this.computePredictedResult(baseResult, safePreviousResult, minutesToAdd, second);

            const theoreticalProb = this.computeThresholdProbability(safeRtp, threshold);
            const calibratedProb = this.calibrateProbability(theoreticalProb, empiricalRate, sampleSize);
            const threeRoundProb = Math.pow(calibratedProb, 3);
            const confidence = this.computeConfidence(theoreticalProb, calibratedProb, sampleSize);

            const startSeconds = (prediction.hour * 3600) + (prediction.minute * 60) + prediction.second;
            const threeRoundForecast = this.computeThreeRoundScenarios(
                startSeconds,
                minutesToAdd,
                predictedResult,
                safePreviousResult,
                threshold,
                calibratedProb
            );
            const highThreeRounds = threeRoundForecast.filter((r) => r.isHigh);

            return {
                minutesToAdd,
                second,
                last3Hex,
                predictionTime: prediction.timeStr,
                predictionHour: prediction.hour,
                predictionMinute: prediction.minute,
                predictionSecond: prediction.second,
                dayOffset: prediction.dayOffset,
                crashValue: predictedResult.toFixed(2),
                baseResult: baseResult.toFixed(2),
                firstHex,
                firstHexChar: firstHex.toString(16),
                firstDec,
                hex: sanitizedHex,
                dec: sanitizedDec,
                constant: safeConst,
                rtp: safeRtp,
                previousResult: safePreviousResult,
                threshold: threshold.toFixed(2),
                probAboveThreshold: (calibratedProb * 100).toFixed(2),
                probThreeAboveThreshold: (threeRoundProb * 100).toFixed(2),
                confidenceScore: (confidence * 100).toFixed(1),
                theoreticalProbAboveThreshold: (theoreticalProb * 100).toFixed(2),
                threeRoundForecast,
                highThreeRounds,
                lastHour,
                lastMinute,
                lastSecond,
            };
        }
    }

    window.CosmosPredictor = CosmosPredictor;
})();
