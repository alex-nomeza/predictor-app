(function () {
    class JetxPredictor {
        constructor() {
            this.defaultConstant = 88500000;
            this.defaultRtp = 0.95;
            this.defaultThreshold = 1.6;
        }

        sanitizeDec(dec) {
            return (dec || "").replace(/\D/g, "").slice(0, 10) || "6284062193";
        }

        parsePositiveNumber(value, fallback) {
            const parsed = Number.parseFloat(value);
            return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
        }

        clamp(value, min, max) {
            return Math.max(min, Math.min(max, value));
        }

        formatTimeFromSeconds(totalSeconds) {
            const secondsPerDay = 24 * 3600;
            const normalized = ((totalSeconds % secondsPerDay) + secondsPerDay) % secondsPerDay;
            const h = Math.floor(normalized / 3600);
            const m = Math.floor((normalized % 3600) / 60);
            const s = normalized % 60;
            return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
        }

        predict(dec, lastHour, lastMinute, lastSecond, previousResult) {
            const cleanDec = this.sanitizeDec(dec);
            const prev = this.parsePositiveNumber(previousResult, 1);
            const decNum = this.parsePositiveNumber(cleanDec, 1);
            const threshold = this.defaultThreshold;

            const midDigit = Number.parseInt(cleanDec[Math.floor(cleanDec.length / 2)], 10);
            const tailDigit = Number.parseInt(cleanDec[cleanDec.length - 1], 10);
            const deltaMinutes = (midDigit % 6) - (tailDigit % 4);

            const base = Math.max(1, (this.defaultConstant * this.defaultRtp) / decNum);
            const riskPenalty = this.clamp((threshold - prev) * 0.04, -0.08, 0.12);
            const predicted = Math.max(1, base + ((prev - 1) * 0.05) - riskPenalty);

            const pNext = this.clamp((this.defaultRtp / threshold) - 0.04, 0, 1);
            const p3 = Math.pow(pNext, 3);
            const confidence = this.clamp(0.52 + ((predicted > threshold ? 0.05 : 0) - (Math.abs(deltaMinutes) * 0.01)), 0.35, 0.82);

            const startSec = (lastHour * 3600) + (lastMinute * 60) + lastSecond;
            const step = Math.max(1, Math.abs(deltaMinutes) || 1) * 60;
            const rounds = [];

            for (let i = 1; i <= 3; i += 1) {
                const t = this.formatTimeFromSeconds(startSec + (i * step));
                const avg = Math.max(1, predicted - (i * 0.08));
                const spread = 0.18 + (i * 0.06);
                const min = Math.max(1, avg - spread);
                const max = Math.max(avg, avg + (spread * 1.2));
                rounds.push({
                    round: i,
                    time: t,
                    min: min.toFixed(2),
                    avg: avg.toFixed(2),
                    max: max.toFixed(2),
                    isHigh: min > threshold && avg > threshold && max > threshold,
                });
            }

            return {
                threshold: threshold.toFixed(2),
                predictionTime: this.formatTimeFromSeconds(startSec + (deltaMinutes * 60)),
                predictionValue: predicted.toFixed(2),
                min: Math.min(base, predicted, prev).toFixed(2),
                avg: ((base + predicted + prev) / 3).toFixed(2),
                max: Math.max(base, predicted, prev).toFixed(2),
                probNext: (pNext * 100).toFixed(2),
                probThree: (p3 * 100).toFixed(2),
                confidence: (confidence * 100).toFixed(1),
                rounds,
            };
        }
    }

    window.JetxPredictor = JetxPredictor;
})();
