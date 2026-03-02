(function () {
    const predictor = new window.CosmosPredictor();
    let historique = [];

    function byId(id) {
        return document.getElementById(id);
    }

    function setText(id, value) {
        const el = byId(id);
        if (el) {
            el.innerText = value;
        }
    }

    function setHtml(id, value) {
        const el = byId(id);
        if (el) {
            el.innerHTML = value;
        }
    }

    function getInputValue(id, fallback) {
        const el = byId(id);
        return el ? el.value : fallback;
    }

    function loadHist() {
        try {
            historique = JSON.parse(localStorage.getItem("cosmosHistFinal")) || [];
        } catch {
            historique = [];
        }
        renderHist();
    }

    function saveHist() {
        try {
            localStorage.setItem("cosmosHistFinal", JSON.stringify(historique.slice(0, 25)));
        } catch {
            // Ignore storage errors.
        }
        renderHist();
    }

    function saveLastState(state) {
        try {
            localStorage.setItem("cosmosLastState", JSON.stringify(state));
        } catch {
            // Ignore storage errors.
        }
    }

    function addHist(entry) {
        historique.unshift(entry);
        if (historique.length > 25) {
            historique = historique.slice(0, 25);
        }
        saveHist();
    }

    function clearHist() {
        historique = [];
        saveHist();
    }

    function renderHist() {
        const container = byId("historiqueContainer");
        if (!container) {
            return;
        }

        if (!historique.length) {
            container.innerHTML = '<div class="empty-history">Aucune prediction</div>';
            return;
        }

        container.innerHTML = historique
            .map(
                (e) => `<div class="historique-item">
                    <span class="historique-crash">x${e.predictedResult}</span>
                    <span class="historique-detail">${e.lastTime} | dec ${e.dec} | prev x${e.previousResult} | pred ${e.predictionTime} | P3>x1.50 ${e.probThree}% | tours: ${e.highThreeRounds ?? 0}/3</span>
                </div>`
            )
            .join("");
    }

    function sanitizeTime(value) {
        const match = (value || "").trim().match(/^(\d{1,2}):(\d{1,2}):(\d{1,2})$/);

        if (!match) {
            return { hour: 2, minute: 53, second: 0, time: "02:53:00" };
        }

        const hour = Math.min(23, Math.max(0, Number.parseInt(match[1], 10) || 0));
        const minute = Math.min(59, Math.max(0, Number.parseInt(match[2], 10) || 0));
        const second = Math.min(59, Math.max(0, Number.parseInt(match[3], 10) || 0));

        return {
            hour,
            minute,
            second,
            time: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:${String(second).padStart(2, "0")}`,
        };
    }

    function formatTimeInputLive(value) {
        const digits = (value || "").replace(/\D/g, "").slice(0, 6);
        const p1 = digits.slice(0, 2);
        const p2 = digits.slice(2, 4);
        const p3 = digits.slice(4, 6);

        if (digits.length <= 2) return p1;
        if (digits.length <= 4) return `${p1}:${p2}`;
        return `${p1}:${p2}:${p3}`;
    }

    function getEmpiricalMetrics(threshold) {
        const values = historique
            .map((e) => Number.parseFloat(e.previousResult))
            .filter((v) => Number.isFinite(v) && v > 0)
            .slice(0, 60);

        if (!values.length) {
            return { rate: Number.NaN, sampleSize: 0 };
        }

        const success = values.filter((v) => v > threshold).length;
        return {
            rate: success / values.length,
            sampleSize: values.length,
        };
    }

    function resetOutput() {
        setText("predictedTimeValue", "--:--:--");
        setText("minResultValue", "x--");
        setText("avgResultValue", "x--");
        setText("maxResultValue", "x--");
        setText("probNext150", "--%");
        setText("probThree150", "--%");
        setText("modelConfidence", "--%");
        setHtml("highIntervalsList", '<span class="interval-chip">Remplissez les entrees pour lancer une prediction</span>');
    }

    function sanitizeInputs() {
        const rawDec = (getInputValue("inputDec", "") || "").trim();
        const rawTime = (getInputValue("inputLastTime", "") || "").trim();
        const rawPrev = (getInputValue("inputResult", "") || "").trim();

        if (!rawDec || !rawTime || !rawPrev) {
            return null;
        }

        let dec = rawDec.replace(/\D/g, "").slice(0, 10);
        let previousResult = Number.parseFloat(rawPrev.replace(/[^\d.]/g, ""));

        if (!dec || !Number.isFinite(previousResult) || previousResult <= 0) {
            return null;
        }

        const parsedTime = sanitizeTime(rawTime);

        if (byId("inputDec")) byId("inputDec").value = dec;
        if (byId("inputResult")) byId("inputResult").value = String(previousResult);
        if (byId("inputLastTime")) byId("inputLastTime").value = parsedTime.time;

        return {
            dec,
            previousResult,
            lastHour: parsedTime.hour,
            lastMinute: parsedTime.minute,
            lastSecond: parsedTime.second,
            lastTime: parsedTime.time,
        };
    }

    function updateDisplay(addHistory) {
        const sanitized = sanitizeInputs();
        if (!sanitized) {
            resetOutput();
            return;
        }

        const { dec, previousResult, lastHour, lastMinute, lastSecond, lastTime } = sanitized;

        const threshold = 1.5;
        const empirical = getEmpiricalMetrics(threshold);
        const res = predictor.predict(
            null,
            dec,
            lastHour,
            lastMinute,
            lastSecond,
            null,
            null,
            previousResult,
            {
                threshold,
                empiricalRate: empirical.rate,
                sampleSize: empirical.sampleSize,
            }
        );

        setText("hexDisplay", res.hex);
        setText("decDisplay", res.dec.length > 10 ? `${res.dec.slice(0, 6)}...${res.dec.slice(-4)}` : res.dec);
        setText("constDisplay", String(res.constant));
        setText("rtpDisplay", String(res.rtp));
        setText("resultDisplay", String(res.previousResult));

        setText("firstHexDisplay", res.firstHexChar);
        setText("firstHexValue", `(${res.firstHex})`);
        setText("firstDecDisplay", String(res.firstDec));

        setText("minutesToAdd", String(res.minutesToAdd));
        setText("minutesCalc", `${res.firstHex} - ${res.firstDec} = ${res.minutesToAdd}`);
        setText("fixedSecondBadge", `${res.second} s (${res.last3Hex})`);

        setText("formulaBaseDisplay", `(${res.constant} x ${res.rtp}) / ${res.dec} = ${res.baseResult}`);
        setText("predictedTimeValue", res.predictionTime);

        const base = Number.parseFloat(res.baseResult) || 1;
        const predicted = Number.parseFloat(res.crashValue) || 1;
        const previous = Number.parseFloat(res.previousResult) || 1;
        const minResult = Math.min(base, predicted, previous);
        const maxResult = Math.max(base, predicted, previous);
        const avgResult = (base + predicted + previous) / 3;

        setText("minResultValue", `x${minResult.toFixed(2)}`);
        setText("avgResultValue", `x${avgResult.toFixed(2)}`);
        setText("maxResultValue", `x${maxResult.toFixed(2)}`);
        setText("probNext150", `${res.probAboveThreshold}%`);
        setText("probThree150", `${res.probThreeAboveThreshold}%`);
        setText("modelConfidence", `${res.confidenceScore}%`);

        const rounds = Array.isArray(res.threeRoundForecast) ? res.threeRoundForecast : [];
        const intervalsHtml = rounds.length
            ? rounds.map((r) => `
                <div class="interval-row ${r.isHigh ? "is-high" : ""}">
                    <span class="interval-round">Tour ${r.round}</span>
                    <span class="interval-time">${r.time}</span>
                    <span class="interval-metric">Min x${r.min}</span>
                    <span class="interval-metric">Moy x${r.avg}</span>
                    <span class="interval-metric">Max x${r.max}</span>
                </div>
            `).join("")
            : '<span class="interval-chip">Aucune projection disponible</span>';
        setHtml("highIntervalsList", intervalsHtml);

        saveLastState({
            predictionTime: res.predictionTime,
            crashValue: res.crashValue,
            hex: res.hex,
            dec: res.dec,
            constant: res.constant,
            rtp: res.rtp,
            previousResult: res.previousResult,
            firstHex: res.firstHex,
            firstHexChar: res.firstHexChar,
            firstDec: res.firstDec,
            minutesToAdd: res.minutesToAdd,
            second: res.second,
            last3Hex: res.last3Hex,
            baseResult: res.baseResult,
            formulaText: `(${res.constant} x ${res.rtp}) / ${res.dec} = ${res.baseResult}`,
            lastTime,
            minResult: minResult.toFixed(2),
            avgResult: avgResult.toFixed(2),
            maxResult: maxResult.toFixed(2),
            probAboveThreshold: res.probAboveThreshold,
            probThreeAboveThreshold: res.probThreeAboveThreshold,
            confidenceScore: res.confidenceScore,
            threeRoundForecast: rounds,
            highThreeRounds: (res.highThreeRounds || []).length,
        });

        if (addHistory) {
            addHist({
                predictedResult: res.crashValue,
                lastTime,
                dec: res.dec,
                previousResult: res.previousResult.toFixed(2),
                predictionTime: res.predictionTime,
                highThreeRounds: (res.highThreeRounds || []).length,
                probThree: res.probThreeAboveThreshold,
            });
        }
    }

    function setupEvents() {
        const runPrediction = (e) => {
            e.preventDefault();
            updateDisplay(true);
        };

        byId("predictBtn").addEventListener("click", runPrediction);

        byId("resetBtn").addEventListener("click", () => {
            byId("inputLastTime").value = "";
            byId("inputResult").value = "";
            byId("inputDec").value = "";
            resetOutput();
        });

        byId("clearHistoryBtn").addEventListener("click", clearHist);

        byId("inputDec").addEventListener("input", function () {
            this.value = (this.value || "").replace(/\D/g, "").slice(0, 10);
        });

        byId("inputResult").addEventListener("input", function () {
            this.value = (this.value || "").replace(/[^\d.]/g, "");
        });

        byId("inputLastTime").addEventListener("change", function () {
            this.value = sanitizeTime(this.value).time;
        });

        byId("inputLastTime").addEventListener("input", function () {
            this.value = formatTimeInputLive(this.value);
        });

        document.addEventListener("keydown", (event) => {
            if (event.ctrlKey && event.key === "Enter") {
                runPrediction(event);
            }
        });
    }

    window.addEventListener("load", () => {
        loadHist();
        setupEvents();
        resetOutput();
    });
})();
