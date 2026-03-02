(function () {
    const predictor = new window.JetxPredictor();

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

    function parseTime(raw) {
        const m = (raw || "").trim().match(/^(\d{1,2}):(\d{1,2}):(\d{1,2})$/);
        if (!m) {
            return null;
        }
        const h = Math.min(23, Math.max(0, Number.parseInt(m[1], 10) || 0));
        const mm = Math.min(59, Math.max(0, Number.parseInt(m[2], 10) || 0));
        const s = Math.min(59, Math.max(0, Number.parseInt(m[3], 10) || 0));
        return { h, m: mm, s, text: `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}:${String(s).padStart(2, "0")}` };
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

    function resetOutput() {
        setText("jxPredTime", "--:--:--");
        setText("jxPredValue", "x--");
        setText("jxMin", "x--");
        setText("jxAvg", "x--");
        setText("jxMax", "x--");
        setText("jxProbNext", "--%");
        setText("jxProb3", "--%");
        setText("jxConf", "--%");
        setHtml("jxRounds", '<span class="interval-chip">Remplissez les entrees pour lancer une prediction</span>');
    }

    function update() {
        const rawTime = (byId("jxInputTime").value || "").trim();
        const rawDec = (byId("jxInputDec").value || "").trim();
        const rawPrev = (byId("jxInputPrev").value || "").trim();

        if (!rawTime || !rawDec || !rawPrev) {
            resetOutput();
            return;
        }

        const t = parseTime(rawTime);
        const dec = rawDec.replace(/\D/g, "").slice(0, 10);
        const prev = Number.parseFloat(rawPrev.replace(/[^\d.]/g, ""));

        if (!t || !dec || !Number.isFinite(prev) || prev <= 0) {
            resetOutput();
            return;
        }

        byId("jxInputTime").value = t.text;
        byId("jxInputDec").value = dec;
        byId("jxInputPrev").value = String(prev);

        const res = predictor.predict(dec, t.h, t.m, t.s, prev);

        setText("jxPredTime", res.predictionTime);
        setText("jxPredValue", `x${res.predictionValue}`);
        setText("jxMin", `x${res.min}`);
        setText("jxAvg", `x${res.avg}`);
        setText("jxMax", `x${res.max}`);
        setText("jxProbNext", `${res.probNext}%`);
        setText("jxProb3", `${res.probThree}%`);
        setText("jxConf", `${res.confidence}%`);

        const rows = res.rounds.map((r) => `
            <div class="interval-row ${r.isHigh ? "is-high" : ""}">
                <span class="interval-round">Tour ${r.round}</span>
                <span class="interval-time">${r.time}</span>
                <span class="interval-metric">Min x${r.min}</span>
                <span class="interval-metric">Moy x${r.avg}</span>
                <span class="interval-metric">Max x${r.max}</span>
            </div>
        `).join("");
        setHtml("jxRounds", rows);
    }

    window.addEventListener("load", () => {
        const runPrediction = (e) => {
            e.preventDefault();
            update();
        };

        byId("jxCalcBtn").addEventListener("click", runPrediction);

        byId("jxResetBtn").addEventListener("click", () => {
            byId("jxInputTime").value = "";
            byId("jxInputPrev").value = "";
            byId("jxInputDec").value = "";
            resetOutput();
        });

        byId("jxInputTime").addEventListener("input", function () {
            this.value = formatTimeInputLive(this.value);
        });
        byId("jxInputDec").addEventListener("input", function () {
            this.value = (this.value || "").replace(/\D/g, "").slice(0, 10);
        });
        byId("jxInputPrev").addEventListener("input", function () {
            this.value = (this.value || "").replace(/[^\d.]/g, "");
        });

        document.addEventListener("keydown", (event) => {
            if (event.ctrlKey && event.key === "Enter") {
                runPrediction(event);
            }
        });

        resetOutput();
    });
})();
