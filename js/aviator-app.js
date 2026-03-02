(function () {
    const predictor = new window.AviatorGamePredictor();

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
            return { h: 2, m: 53, s: 0, text: "02:53:00" };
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

    function update() {
        const t = parseTime(byId("avInputTime").value);
        const dec = (byId("avInputDec").value || "").replace(/\D/g, "").slice(0, 10);
        const prev = Number.parseFloat((byId("avInputPrev").value || "").replace(/[^\d.]/g, "")) || 1;

        byId("avInputTime").value = t.text;
        byId("avInputDec").value = dec;
        byId("avInputPrev").value = String(prev);

        const res = predictor.predict(dec, t.h, t.m, t.s, prev);

        setText("avPredTime", res.predictionTime);
        setText("avPredValue", `x${res.predictionValue}`);
        setText("avMin", `x${res.min}`);
        setText("avAvg", `x${res.avg}`);
        setText("avMax", `x${res.max}`);
        setText("avProbNext", `${res.probNext}%`);
        setText("avProb3", `${res.probThree}%`);
        setText("avConf", `${res.confidence}%`);

        const rows = res.rounds.map((r) => `
            <div class="interval-row ${r.isHigh ? "is-high" : ""}">
                <span class="interval-round">Tour ${r.round}</span>
                <span class="interval-time">${r.time}</span>
                <span class="interval-metric">Min x${r.min}</span>
                <span class="interval-metric">Moy x${r.avg}</span>
                <span class="interval-metric">Max x${r.max}</span>
            </div>
        `).join("");
        setHtml("avRounds", rows);
    }

    window.addEventListener("load", () => {
        const runPrediction = (e) => {
            e.preventDefault();
            update();
        };

        byId("avCalcBtn").addEventListener("click", runPrediction);

        byId("avSampleBtn").addEventListener("click", () => {
            byId("avInputTime").value = "02:53:00";
            byId("avInputPrev").value = "2.24";
            byId("avInputDec").value = "4808686729";
            update();
        });

        byId("avResetBtn").addEventListener("click", () => {
            byId("avInputTime").value = "02:53:00";
            byId("avInputPrev").value = "1.00";
            byId("avInputDec").value = "";
            update();
        });

        byId("avInputTime").addEventListener("input", function () {
            this.value = formatTimeInputLive(this.value);
        });
        byId("avInputDec").addEventListener("input", function () {
            this.value = (this.value || "").replace(/\D/g, "").slice(0, 10);
        });
        byId("avInputPrev").addEventListener("input", function () {
            this.value = (this.value || "").replace(/[^\d.]/g, "");
        });

        document.addEventListener("keydown", (event) => {
            if (event.ctrlKey && event.key === "Enter") {
                runPrediction(event);
            }
        });

        update();
    });
})();
