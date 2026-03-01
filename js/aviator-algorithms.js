(function () {
    class AviatorGamePredictor {
        constructor() {
            this.defaultConstant = 91234567;
            this.defaultRtp = 0.96;
            this.defaultThreshold = 1.4;
        }

        sanitizeDec(dec) {
            return (dec || "").replace(/\D/g, "").slice(0, 10) || "4808686729";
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

        calculateTime(lastHour, lastMinute, lastSecond, deltaMinutes) {
            const total = (lastHour * 3600) + (lastMinute * 60) + lastSecond + (deltaMinutes * 60);
            return this.formatTimeFromSeconds(total);
        }

        predict(dec, lastHour, lastMinute, lastSecond, previousResult) {
            const cleanDec = this.sanitizeDec(dec);
            const prev = this.parsePositiveNumber(previousResult, 1);
            const decNum = this.parsePositiveNumber(cleanDec, 1);
            const threshold = this.defaultThreshold;

            const first = Number.parseInt(cleanDec[0], 10);
            const last = Number.parseInt(cleanDec[cleanDec.length - 1], 10);
            const deltaMinutes = first - last;

            const base = Math.max(1, (this.defaultConstant * this.defaultRtp) / decNum);
            const predicted = Math.max(1, base + ((prev - 1) * 0.07) + (Math.abs(deltaMinutes) * 0.01));

            const pNext = this.clamp(this.defaultRtp / threshold, 0, 1);
            const p3 = Math.pow(pNext, 3);
            const confidence = this.clamp(0.55 + ((prev > threshold ? 0.08 : 0) - (Math.abs(deltaMinutes) * 0.01)), 0.4, 0.88);

            const startSec = (lastHour * 3600) + (lastMinute * 60) + lastSecond;
            const step = Math.max(1, Math.abs(deltaMinutes) || 1) * 60;
            const rounds = [];

            for (let i = 1; i <= 3; i += 1) {
                const t = this.formatTimeFromSeconds(startSec + (i * step));
                const avg = Math.max(1, predicted - (i * 0.06));
                const spread = 0.14 + (i * 0.05);
                const min = Math.max(1, avg - spread);
                const max = Math.max(avg, avg + (spread * 1.25));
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
                dec: cleanDec,
                threshold: threshold.toFixed(2),
                predictionTime: this.calculateTime(lastHour, lastMinute, lastSecond, deltaMinutes),
                predictionValue: predicted.toFixed(2),
                min: Math.min(base, predicted, prev).toFixed(2),
                avg: ((base + predicted + prev) / 3).toFixed(2),
                max: Math.max(base, predicted, prev).toFixed(2),
                probNext: (pNext * 100).toFixed(2),
                probThree: (p3 * 100).toFixed(2),
                confidence: (confidence * 100).toFixed(1),
                deltaMinutes,
                rounds,
            };
        }
    }

    window.AviatorGamePredictor = AviatorGamePredictor;
})();
