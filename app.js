"use strict";

(function () {
    const canvas = document.getElementById("gl-canvas");
    const gl = canvas.getContext("webgl2", {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: "high-performance"
    });

    if (!gl) {
        document.body.innerHTML = "<div style='padding:32px;color:#e6bdb8;font-family:sans-serif'>此瀏覽器不支援 WebGL2。</div>";
        return;
    }

    // UI elements
    const elLevel = document.getElementById("val-level");
    const elScore = document.getElementById("val-score");
    const elHarvest = document.getElementById("val-harvest");
    const elRescue = document.getElementById("val-rescue");
    const elGifts = document.getElementById("val-gifts");
    const elBar = document.getElementById("warmth-bar");
    const elNoteBox = document.getElementById("love-note");
    const elNoteText = document.getElementById("note-text");
    const elPopLayer = document.getElementById("pop-layer");
    const ctrlSpeed = document.getElementById("ctrl-speed");
    const lblSpeed = document.getElementById("lbl-speed");
    const btnAuto = document.getElementById("btn-auto");
    const btnFirework = document.getElementById("btn-firework");
    const btnConan = document.getElementById("btn-conan");
    const btnDrone = document.getElementById("btn-drone");
    const btnAudio = document.getElementById("btn-audio");
    const btnStorm = document.getElementById("btn-storm");
    const btnReset = document.getElementById("btn-reset");
    const btnCollapse = document.getElementById("btn-collapse");
    const controlsPanel = document.getElementById("controls-panel");
    const elTitleText = document.querySelector(".title span:first-child");

    // 1/1 Wedding Anniversary Detection (supports ?anniversary=1 preview)
    const nowDate = new Date();
    const params = new URLSearchParams(window.location.search);
    const isAnniversary = (nowDate.getMonth() === 0 && nowDate.getDate() === 1) || params.get("anniversary") === "1";
    const daysToAnniv = (nowDate.getMonth() === 11 && nowDate.getDate() >= 20) ? (32 - nowDate.getDate()) : 0;

    if (isAnniversary && elTitleText) {
        elTitleText.textContent = "1/1 紀念日菜園 ♥ 美林";
    }

    const LEVELS = [
        {
            score: 0,
            title: isAnniversary ? "Lv.1 紀念日小農" : "Lv.1 萌芽菜園",
            note: isAnniversary
                ? "1/1 結婚紀念日快樂，美林！一起在星空下種菜看煙火 ♥"
                : (daysToAnniv > 0
                    ? `再過 ${daysToAnniv} 天就是 1/1 結婚紀念日！先來幫美林的小菜園澆水收成 ♥`
                    : "美林，點菜圃播種、滑過去澆水加速，成熟收成會放煙火喔 ♥")
        },
        { score: 180, title: "Lv.2 暖心花農", note: "小熊幫美林鬆土澆水，草莓跟紅蘿蔔長得好快～" },
        { score: 450, title: "Lv.3 豐收小園丁", note: "從 1/1 開始的每一天，都想陪美林把生活種得甜甜的" },
        { score: 850, title: "Lv.4 星光莊園主", note: "戴上圍巾跟小皇冠！美林的小菜園大豐收 ♥" },
        { score: 1350, title: "Lv.5 幸福大滿貫", note: "解鎖老公 24H 專屬煮飯＋種菜幫手！一輩子陪你看煙火 ♥" }
    ];

    // 5 Cute Crops: 1=Strawberry, 2=Carrot, 3=Tomato, 4=Sunflower, 5=Tulip
    const CROPS = {
        1: { name: "草莓", icon: "🍓", pts: 40 },
        2: { name: "紅蘿蔔", icon: "🥕", pts: 35 },
        3: { name: "小番茄", icon: "🍅", pts: 35 },
        4: { name: "向日葵", icon: "🌻", pts: 45 },
        5: { name: "鬱金香", icon: "🌷", pts: 55 }
    };

    const VOUCHERS = [
        "豐收彩蛋券：1/1 紀念日大餐老公全包 ♥",
        "豐收彩蛋券：老公肩頸按摩 10 分鐘",
        "豐收彩蛋券：隨時指定宵夜點餐一次",
        "豐收彩蛋券：專屬暖手寶 24 小時服務",
        "豐收彩蛋券：無條件抱緊撒嬌特權",
        "豐收彩蛋券：週末睡到自然醒 + 早餐"
    ];

    const EXTRA_NOTES = [
        "美林種出來的菜一定最甜最好吃",
        "謝謝你在 1/1 成為我的老婆，餘生請多指教 ♥",
        "美林是最可愛的園丁，沒有之一",
        "想看柯南煙火？點下方「柯南」按鈕馬上放給你看！",
        "累的時候就靠著老公，一起看星空無人機吧 ♥"
    ];

    const game = {
        speed: parseFloat(ctrlSpeed.value),
        autoPlay: true,
        droneShow: true,
        audioEnabled: false,
        score: 0,
        harvested: 0,
        rescued: 0,
        gifts: 0,
        combo: 0,
        comboTimer: 0.0,
        joyTimer: 0.0,
        levelIdx: 0,
        time: 0.0,
        animTime: 0.0,
        noteCooldown: 0.0,
        hazardTimer: 6.0,
        stormActive: false,
        stormTimer: 0.0,
        stormIntensity: 0.0,
        stormSpawnCd: 0.0,
        stormBlocked: 0,
        stormCooldown: 24.0,
        fwGlowPos: [0.5, 0.72, 0.0],
        fwGlowCol: [0.90, 0.68, 0.72]
    };

    const HAZARDS = {
        1: { name: "小火苗", alert: "🔥 菜圃起火！快連點或來回滑動灑水滅火！", ok: "💦 滅火成功" },
        2: { name: "貪吃蟲", alert: "🐛 貪吃蟲入侵！快連點／搓揉趕走牠！", ok: "✨ 驅蟲成功" },
        3: { name: "寒流霜", alert: "❄️ 暴風雪結霜！快來回搓暖融冰！", ok: "♥ 融冰成功" }
    };

    ctrlSpeed.addEventListener("input", () => {
        game.speed = parseFloat(ctrlSpeed.value);
        lblSpeed.textContent = game.speed.toFixed(2) + "x";
    });

    function showNote(text) {
        elNoteText.textContent = text;
        elNoteBox.classList.remove("pop");
        void elNoteBox.offsetWidth;
        elNoteBox.classList.add("pop");
        setTimeout(() => elNoteBox.classList.remove("pop"), 450);
    }

    function spawnFloatText(uvX, uvY, text, isSpecial) {
        const el = document.createElement("div");
        el.className = isSpecial ? "float-pop special" : "float-pop";
        el.textContent = text;
        el.style.left = (uvX * 100).toFixed(1) + "%";
        el.style.top = ((1.0 - uvY) * 100).toFixed(1) + "%";
        elPopLayer.appendChild(el);
        setTimeout(() => el.remove(), 1250);
    }

    btnAuto.addEventListener("click", () => {
        game.autoPlay = !game.autoPlay;
        btnAuto.classList.toggle("active", game.autoPlay);
    });

    btnDrone.addEventListener("click", () => {
        if (!game.droneShow) {
            game.droneShow = true;
            drones.formIdx = 0;
            drones.timer = 0.0;
        } else if (drones.formIdx < DRONE_FORMATIONS.length - 1) {
            drones.formIdx++;
            drones.timer = 0.0;
        } else {
            game.droneShow = false;
        }
        updateDroneBtn();
    });

    btnCollapse.addEventListener("click", () => {
        const collapsed = controlsPanel.classList.toggle("collapsed");
        btnCollapse.textContent = collapsed ? "▴" : "▾";
    });

    // --- Gentle Music-Box & Soft Firework Audio ---
    const audio = {
        ctx: null,
        noiseBuf: null,
        scale: [392.0, 440.0, 493.88, 587.33, 659.25, 783.99],
        init() {
            if (this.ctx) return;
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            this.ctx = new AudioCtx();
            const bufLen = this.ctx.sampleRate * 2;
            const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
            const data = buf.getChannelData(0);
            let last = 0;
            for (let i = 0; i < bufLen; i++) {
                last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04;
                data[i] = last * 2.4;
            }
            this.noiseBuf = buf;
        },
        playNote(freq, delay, vol) {
            if (!this.ctx || !game.audioEnabled) return;
            if (this.ctx.state === "suspended") this.ctx.resume();
            const now = this.ctx.currentTime + delay;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, now);
            gain.gain.setValueAtTime(0.0008, now);
            gain.gain.exponentialRampToValueAtTime(vol, now + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.45);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.48);
        },
        chimePlant() { this.playNote(329.63, 0, 0.032); },
        chimeWater() { this.playNote(493.88, 0, 0.022); },
        chimeAlert() {
            this.playNote(392.0, 0.0, 0.030);
            this.playNote(329.63, 0.11, 0.028);
        },
        chimeRescue() {
            this.playNote(523.25, 0.0, 0.042);
            this.playNote(659.25, 0.08, 0.040);
            this.playNote(783.99, 0.16, 0.038);
        },
        chimeHarvest(combo, isBonus) {
            const idx = Math.min(this.scale.length - 1, Math.max(0, combo - 1));
            const base = this.scale[idx];
            this.playNote(base, 0.0, 0.044);
            this.playNote(base * 1.25, 0.08, 0.036);
            if (isBonus) this.playNote(base * 1.5, 0.16, 0.038);
        },
        fireworkBloom() {
            if (!this.ctx || !game.audioEnabled || !this.noiseBuf) return;
            if (this.ctx.state === "suspended") this.ctx.resume();
            const now = this.ctx.currentTime;
            const src = this.ctx.createBufferSource();
            src.buffer = this.noiseBuf;
            const filt = this.ctx.createBiquadFilter();
            filt.type = "lowpass";
            filt.frequency.setValueAtTime(400, now);
            filt.frequency.exponentialRampToValueAtTime(110, now + 0.55);
            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.08, now + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.58);
            src.connect(filt);
            filt.connect(gain);
            gain.connect(this.ctx.destination);
            src.start(now, Math.random() * 0.8, 0.62);
        }
    };

    btnAudio.addEventListener("click", () => {
        game.audioEnabled = !game.audioEnabled;
        if (game.audioEnabled) {
            audio.init();
            audio.chimeHarvest(1, false);
        }
        btnAudio.classList.toggle("active", game.audioEnabled);
        btnAudio.textContent = game.audioEnabled ? "音效:開" : "音效:關";
    });

    // --- WebGL2 shader helpers ---
    function compileShader(type, source) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            throw new Error(gl.getShaderInfoLog(shader));
        }
        return shader;
    }

    function createProgram(vsSource, fsSource) {
        const vs = compileShader(gl.VERTEX_SHADER, vsSource);
        const fs = compileShader(gl.FRAGMENT_SHADER, fsSource);
        const prog = gl.createProgram();
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
            throw new Error(gl.getProgramInfoLog(prog));
        }
        return prog;
    }

    const QUAD_VS = `#version 300 es
    precision highp float;
    const vec2 POS[4] = vec2[4](
        vec2(-1.0, -1.0),
        vec2( 1.0, -1.0),
        vec2(-1.0,  1.0),
        vec2( 1.0,  1.0)
    );
    out vec2 vUv;
    void main() {
        vec2 p = POS[gl_VertexID];
        vUv = p * 0.5 + 0.5;
        gl_Position = vec4(p, 0.0, 1.0);
    }`;

    // --- Main Scene Shader: Starry Night Sky + Cozy 6-Plot Garden + 5 Crops + Bear & Bunny ---
    const RENDER_FS = `#version 300 es
    precision highp float;

    in vec2 vUv;
    out vec4 fragColor;

    uniform vec2 uRes;
    uniform float uTime;
    uniform float uJoy;
    uniform float uLevel;
    uniform vec4 uBear;
    uniform vec4 uBunny;
    // 6 garden plots: xy = center UV, z = cropType (0=empty, 1..5), w = growth (0..1, >=1 ripe!)
    uniform vec4 uPlots[6];
    uniform float uWaterBoost[6];
    // 0=none, 1=mini fire, 2=caterpillar bug, 3=frost cloud
    uniform float uHazards[6];
    uniform float uHazardHp[6];
    // Up to 6 falling storm hazards: xy = pos UV, z = type (1=fireball, 2=bug, 3=ice shard), w = active
    uniform vec4 uMeteors[6];
    uniform float uStorm;
    uniform vec3 uFwGlowPos;
    uniform vec3 uFwGlowCol;

    float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
    }

    float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
        );
    }

    float sdCircle(vec2 p, vec2 c, float r) { return length(p - c) - r; }

    float sdBox(vec2 p, vec2 b) {
        vec2 d = abs(p) - b;
        return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
    }

    float sdEllipse(vec2 p, vec2 c, vec2 r) {
        vec2 q = (p - c) / r;
        return (length(q) - 1.0) * min(r.x, r.y);
    }

    float smin(float a, float b, float k) {
        float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
        return mix(b, a, h) - k * h * (1.0 - h);
    }

    vec3 drawFace(vec3 col, vec2 local, float happy, float blink, vec3 cheekCol) {
        float cheekL = exp(-dot(local - vec2(-0.028, -0.007), local - vec2(-0.028, -0.007)) * 5200.0);
        float cheekR = exp(-dot(local - vec2( 0.028, -0.007), local - vec2( 0.028, -0.007)) * 5200.0);
        col = mix(col, cheekCol, clamp((cheekL + cheekR) * (0.38 + happy * 0.45), 0.0, 0.78));

        vec3 ink = vec3(0.24, 0.17, 0.19);
        float eyeMask = 0.0;

        if (happy > 0.30 || blink > 0.5) {
            for (int s = -1; s <= 1; s += 2) {
                vec2 e = local - vec2(float(s) * 0.020, 0.005);
                float arc = abs(length(e - vec2(0.0, -0.005)) - 0.010);
                eyeMask = max(eyeMask, smoothstep(0.0035, 0.0012, arc) * step(-0.002, e.y));
            }
        } else {
            float eL = smoothstep(0.0062, 0.0038, length(local - vec2(-0.020, 0.006)));
            float eR = smoothstep(0.0062, 0.0038, length(local - vec2( 0.020, 0.006)));
            eyeMask = max(eL, eR);
        }

        vec2 m = local - vec2(0.0, -0.003);
        float smileArc = abs(length(m - vec2(0.0, 0.007)) - 0.010);
        float smileMask = smoothstep(0.0030, 0.0010, smileArc) * step(m.y, 0.002);

        return mix(col, ink, max(eyeMask, smileMask) * 0.88);
    }

    // Draw cute crop inside a garden plot (local coords normalized to plot scale)
    vec3 drawCrop(vec3 col, vec2 q, float type, float growth, float time) {
        if (type < 0.5) return col;

        float ripe = step(0.99, growth);
        float bob = ripe * 0.06 * abs(sin(time * 4.2));
        q.y -= bob;

        // Stage 1: Cute twin green sprout leaves
        float sGrow = clamp(growth * 2.0, 0.15, 1.0);
        vec2 qs = q / sGrow;
        float stem = sdBox(qs - vec2(0.0, 0.08), vec2(0.04, 0.12));
        float leafL = sdEllipse(qs - vec2(-0.16, 0.22), vec2(0.0), vec2(0.16, 0.085));
        float leafR = sdEllipse(qs - vec2( 0.16, 0.22), vec2(0.0), vec2(0.16, 0.085));
        float dSprout = min(stem, min(leafL, leafR));
        vec3 leafCol = vec3(0.42, 0.64, 0.44);
        col = mix(col, leafCol, smoothstep(0.04, -0.02, dSprout));

        if (growth < 0.42) return col;

        // Stage 2 & 3: Plump cute crop grows in!
        float cScale = clamp((growth - 0.35) / 0.65, 0.2, 1.0);
        vec2 qc = (q - vec2(0.0, 0.26 * cScale)) / cScale;

        if (type < 1.5) {
            // 1: Strawberry (草莓)
            vec2 sb = qc;
            sb.x /= (1.0 + sb.y * 0.45);
            float dBerry = length(sb) - 0.34;
            float dCap = sdEllipse(qc - vec2(0.0, 0.30), vec2(0.0), vec2(0.24, 0.09));
            vec3 berryCol = mix(vec3(0.74, 0.48, 0.50), vec3(0.88, 0.38, 0.46), cScale);
            // Tiny cream seeds
            float seed = smoothstep(0.06, 0.02, length(fract(qc * 3.8 + 0.5) - 0.5));
            berryCol = mix(berryCol, vec3(0.92, 0.86, 0.72), seed * 0.45);
            col = mix(col, berryCol, smoothstep(0.04, -0.02, dBerry));
            col = mix(col, vec3(0.38, 0.62, 0.40), smoothstep(0.04, -0.02, dCap));
        } else if (type < 2.5) {
            // 2: Carrot (紅蘿蔔)
            vec2 cr = qc;
            cr.x /= clamp(0.65 + (cr.y + 0.35) * 0.85, 0.25, 1.4);
            float dRoot = sdEllipse(cr - vec2(0.0, -0.04), vec2(0.0), vec2(0.24, 0.36));
            float top1 = sdEllipse(qc - vec2(-0.10, 0.34), vec2(0.0), vec2(0.09, 0.16));
            float top2 = sdEllipse(qc - vec2( 0.10, 0.34), vec2(0.0), vec2(0.09, 0.16));
            col = mix(col, vec3(0.88, 0.56, 0.36), smoothstep(0.04, -0.02, dRoot));
            col = mix(col, vec3(0.40, 0.64, 0.42), smoothstep(0.04, -0.02, min(top1, top2)));
        } else if (type < 3.5) {
            // 3: Tomato (小番茄)
            float dTom = sdEllipse(qc, vec2(0.0), vec2(0.36, 0.31));
            float dStar = sdEllipse(qc - vec2(0.0, 0.28), vec2(0.0), vec2(0.20, 0.08));
            vec3 tomCol = mix(vec3(0.68, 0.58, 0.40), vec3(0.86, 0.38, 0.36), cScale);
            float shine = smoothstep(0.12, 0.04, length(qc - vec2(-0.12, 0.10)));
            tomCol = mix(tomCol, vec3(0.95, 0.84, 0.80), shine * 0.45);
            col = mix(col, tomCol, smoothstep(0.04, -0.02, dTom));
            col = mix(col, vec3(0.38, 0.62, 0.40), smoothstep(0.04, -0.02, dStar));
        } else if (type < 4.5) {
            // 4: Sunflower (向日葵)
            float ang = atan(qc.y, qc.x);
            float rad = length(qc);
            float dPetal = rad - (0.34 + 0.09 * cos(ang * 8.0));
            float dCore = rad - 0.19;
            col = mix(col, vec3(0.90, 0.78, 0.42), smoothstep(0.04, -0.02, dPetal));
            col = mix(col, vec3(0.44, 0.30, 0.24), smoothstep(0.04, -0.02, dCore));
        } else {
            // 5: Tulip (鬱金香)
            float pL = sdEllipse(qc - vec2(-0.14, 0.02), vec2(0.0), vec2(0.18, 0.30));
            float pR = sdEllipse(qc - vec2( 0.14, 0.02), vec2(0.0), vec2(0.18, 0.30));
            float pC = sdEllipse(qc - vec2( 0.00, 0.08), vec2(0.0), vec2(0.19, 0.32));
            float dTulip = min(pC, min(pL, pR));
            vec3 tCol = mix(vec3(0.84, 0.54, 0.66), vec3(0.92, 0.72, 0.78), clamp(qc.y + 0.4, 0.0, 1.0));
            col = mix(col, tCol, smoothstep(0.04, -0.02, dTulip));
        }

        // Gentle warm golden halo when ripe & ready to harvest!
        if (ripe > 0.5) {
            float ring = exp(-pow((length(qc) - 0.52) * 8.0, 2.0)) * (0.45 + 0.35 * sin(time * 4.0));
            col = mix(col, vec3(0.94, 0.84, 0.62), ring * 0.60);
        }

        return col;
    }

    // Draw cute garden disaster icon scaled by remaining HP (shrinks as you rescue!)
    vec3 drawHazard(vec3 col, vec2 q, float hType, float hp, float time) {
        if (hType < 0.5 || hp <= 0.01) return col;
        float sc = 0.55 + 0.55 * clamp(hp, 0.0, 1.0);
        vec2 hq = q / sc;
        if (hType < 1.5) {
            vec2 fq = hq - vec2(0.0, 0.22);
            fq.x += sin(fq.y * 9.0 - time * 11.0) * 0.07;
            fq.x /= clamp(1.1 - fq.y * 1.15, 0.25, 1.4);
            float dOut = sdEllipse(fq, vec2(0.0), vec2(0.26, 0.36));
            float dIn = sdEllipse(fq - vec2(0.0, -0.08), vec2(0.0), vec2(0.14, 0.22));
            col = mix(col, vec3(0.92, 0.44, 0.26), smoothstep(0.05, -0.02, dOut));
            col = mix(col, vec3(0.96, 0.82, 0.44), smoothstep(0.05, -0.02, dIn));
        } else if (hType < 2.5) {
            float w1 = sin(time * 9.0) * 0.07;
            float w2 = sin(time * 9.0 + 1.5) * 0.07;
            float w3 = sin(time * 9.0 + 3.0) * 0.07;
            float b1 = sdCircle(hq, vec2(-0.22, 0.20 + w1), 0.13);
            float b2 = sdCircle(hq, vec2( 0.00, 0.22 + w2), 0.14);
            float b3 = sdCircle(hq, vec2( 0.22, 0.20 + w3), 0.15);
            col = mix(col, vec3(0.68, 0.82, 0.38), smoothstep(0.04, -0.02, min(b1, min(b2, b3))));
            col = mix(col, vec3(0.22, 0.16, 0.18), smoothstep(0.02, -0.01, sdCircle(hq, vec2(0.27, 0.24 + w3), 0.04)));
        } else {
            vec2 cq = hq - vec2(0.0, 0.34 + sin(time * 3.5) * 0.04);
            float dCloud = min(sdCircle(cq, vec2(-0.20, -0.04), 0.18), min(sdCircle(cq, vec2(0.20, -0.04), 0.17), sdCircle(cq, vec2(0.0, 0.08), 0.22)));
            col = mix(col, vec3(0.62, 0.78, 0.92), smoothstep(0.05, -0.02, dCloud) * 0.92);
        }
        // Rescue progress bar right above the disaster
        vec2 bp = q - vec2(0.0, 0.72);
        float barBg = smoothstep(0.055, 0.02, abs(bp.y)) * step(abs(bp.x), 0.42);
        float barFill = barBg * step(bp.x, -0.42 + hp * 0.84);
        col = mix(col, vec3(0.18, 0.14, 0.16), barBg * 0.75);
        col = mix(col, vec3(0.92, 0.50, 0.42), barFill * 0.92);
        return col;
    }

    void main() {
        vec2 aspect = vec2(uRes.x / max(uRes.y, 1.0), 1.0);
        vec2 p = vUv * aspect;
        float mob = clamp(uRes.x / max(uRes.y, 1.0), 0.60, 1.0);

        // --- Cozy Split Background: Starry Twilight Sky (top) + Soft Garden Meadow (bottom) ---
        float horizon = 0.53 + 0.015 * sin(vUv.x * 5.0);
        float skyGrad = clamp((vUv.y - horizon) / (1.0 - horizon), 0.0, 1.0);
        vec3 skyCol = mix(vec3(0.22, 0.19, 0.26), vec3(0.14, 0.14, 0.21), skyGrad);

        // Tiny gentle twinkling background stars in the sky
        vec2 starGrid = floor(p * 34.0);
        float sHash = hash(starGrid);
        if (vUv.y > horizon + 0.02 && sHash > 0.965) {
            vec2 sf = fract(p * 34.0) - 0.5;
            float tw = 0.5 + 0.5 * sin(uTime * 2.5 + sHash * 40.0);
            float starDot = smoothstep(0.22, 0.04, length(sf)) * tw * 0.45;
            skyCol += vec3(0.90, 0.86, 0.78) * starDot;
        }

        // Soft firework reflection across the night sky
        if (uFwGlowPos.z > 0.005) {
            vec2 fc = uFwGlowPos.xy * aspect;
            float skyGlow = exp(-dot(p - fc, p - fc) * 4.0) * uFwGlowPos.z;
            skyCol += uFwGlowCol * skyGlow * 0.20;
        }

        // Subtle storm mood tint + soft diagonal rain streaks during Super Storm Wave
        if (uStorm > 0.01) {
            skyCol = mix(skyCol, vec3(0.14, 0.15, 0.25), uStorm * 0.55);
            vec2 rp = vec2(p.x * 26.0 + p.y * 8.0, p.y * 7.0 + uTime * 9.5);
            float rain = smoothstep(0.92, 0.99, sin(rp.x * 3.14159)) * smoothstep(0.6, 0.95, fract(rp.y + hash(floor(vec2(rp.x, 0.0)))));
            skyCol += vec3(0.55, 0.68, 0.84) * rain * uStorm * 0.25;
        }

        // Soft matte evening meadow ground
        float grassTex = noise(p * 45.0) * 0.025;
        vec3 meadowCol = mix(vec3(0.18, 0.24, 0.20), vec3(0.22, 0.29, 0.23), clamp(vUv.y / horizon, 0.0, 1.0)) + grassTex;
        vec3 col = mix(meadowCol, skyCol, smoothstep(horizon - 0.015, horizon + 0.015, vUv.y));

        // --- 6 Cozy Raised Garden Soil Plots (3 x 2) ---
        vec2 plotHalf = vec2(0.088, 0.044) * mob;
        for (int i = 0; i < 6; i++) {
            vec4 pl = uPlots[i];
            vec2 pc = pl.xy * aspect;
            vec2 q = p - pc;

            // Soft wooden/stone border + warm soil bed
            float dFrame = sdBox(q, plotHalf + vec2(0.010, 0.008) * mob) - 0.018 * mob;
            float dSoil = sdBox(q, plotHalf) - 0.014 * mob;

            vec3 frameCol = vec3(0.38, 0.30, 0.26);
            float haz = uHazards[i];
            if (haz > 0.5) {
                // Gentle pulsing rescue alert border around affected plot
                float pulse = 0.5 + 0.5 * sin(uTime * 6.5);
                vec3 alertCol = haz < 1.5 ? vec3(0.90, 0.46, 0.34)
                    : (haz < 2.5 ? vec3(0.76, 0.82, 0.42) : vec3(0.58, 0.76, 0.92));
                frameCol = mix(frameCol, alertCol, 0.45 + 0.40 * pulse);
            }
            // Soil darkens slightly into rich moist cocoa when watered!
            float wet = clamp(uWaterBoost[i], 0.0, 1.0);
            vec3 drySoil = haz > 2.5 ? vec3(0.28, 0.32, 0.38) : vec3(0.30, 0.23, 0.20);
            vec3 wetSoil = vec3(0.24, 0.18, 0.18);
            vec3 soilCol = mix(drySoil, wetSoil, wet) + noise(p * 90.0) * 0.02;

            col = mix(col, frameCol, smoothstep(0.005, -0.003, dFrame));
            col = mix(col, soilCol, smoothstep(0.005, -0.003, dSoil));

            // Tiny soil furrow lines
            float furrow = smoothstep(0.004, 0.001, abs(sin(q.y * 190.0 / mob))) * smoothstep(0.0, -0.008, dSoil);
            col = mix(col, soilCol * 0.85, furrow * 0.35);

            // Subtle growth progress bar along front edge of soil
            if (pl.z > 0.5 && pl.w < 0.99) {
                vec2 bp = q - vec2(0.0, -plotHalf.y - 0.003 * mob);
                float barBg = smoothstep(0.004 * mob, 0.001, abs(bp.y)) * step(abs(bp.x), plotHalf.x * 0.85);
                float barFill = barBg * step(bp.x, -plotHalf.x * 0.85 + pl.w * plotHalf.x * 1.7);
                col = mix(col, vec3(0.20, 0.17, 0.18), barBg * 0.6);
                col = mix(col, vec3(0.60, 0.78, 0.56), barFill * 0.9);
            }

            // Draw the crop & any active disaster on this plot
            vec2 cropLocal = (q - vec2(0.0, -0.006 * mob)) / (0.095 * mob);
            col = drawCrop(col, cropLocal, pl.z, pl.w, uTime + float(i));
            col = drawHazard(col, cropLocal, haz, uHazardHp[i], uTime + float(i));
        }

        // --- Falling Storm Hazards (Tap/Swipe in mid-air to intercept!) ---
        for (int i = 0; i < 6; i++) {
            vec4 m = uMeteors[i];
            if (m.w < 0.5) continue;
            vec2 mc = m.xy * aspect;
            vec2 mq = (p - mc) / (0.044 * mob);
            float dOrb = length(mq) - 0.68;
            // Glowing falling tail above projectile
            float tail = sdEllipse(mq - vec2(0.0, 0.75), vec2(0.0), vec2(0.32, 0.85));
            vec3 mCol = m.z < 1.5 ? vec3(0.94, 0.48, 0.30)
                : (m.z < 2.5 ? vec3(0.74, 0.84, 0.42) : vec3(0.60, 0.82, 0.96));
            col = mix(col, mCol, smoothstep(0.25, -0.15, tail) * 0.35);
            col = mix(col, mCol, smoothstep(0.15, -0.10, dOrb) * 0.92);
            col = mix(col, vec3(0.96, 0.92, 0.84), smoothstep(0.32, 0.05, length(mq)) * 0.75);
            // Pulsing target ring inviting a tap/swipe!
            float tRing = exp(-pow((length(mq) - (0.95 + 0.15 * sin(uTime * 8.0))) * 6.0, 2.0));
            col = mix(col, mCol, tRing * 0.55);
        }

        // --- Cute Gardener Bear & Bunny ---
        float hop = sin(uJoy * 3.14159) * 0.015;
        vec2 cBear = (uBear.xy + vec2(0.0, hop)) * aspect;
        vec2 cBunny = (uBunny.xy + vec2(0.0, hop)) * aspect;
        vec3 fwRim = uFwGlowCol * uFwGlowPos.z * 0.24;

        vec2 lb = (p - cBear) / (mob * 0.82);
        float dBear = smin(
            sdEllipse(lb, vec2(0.0), vec2(0.068, 0.062)),
            min(sdCircle(lb, vec2(-0.045, 0.048), 0.022), sdCircle(lb, vec2(0.045, 0.048), 0.022)),
            0.012
        ) * mob * 0.82;

        float bearMask = smoothstep(0.004, -0.003, dBear);
        if (bearMask > 0.001) {
            float shade = clamp(0.75 + lb.y * 2.8 - lb.x * 1.2, 0.65, 1.05);
            vec3 bearCol = vec3(0.78, 0.58, 0.50) * shade;
            bearCol = mix(bearCol, vec3(0.86, 0.72, 0.64), smoothstep(0.036, 0.012, length(lb - vec2(0.0, -0.02))) * 0.45);
            bearCol += fwRim * smoothstep(-0.01, 0.05, lb.y);
            if (uLevel >= 1.0) {
                float scarf = smoothstep(0.013, 0.006, abs(lb.y + 0.035)) * smoothstep(0.058, 0.044, abs(lb.x));
                bearCol = mix(bearCol, vec3(0.76, 0.42, 0.48), scarf * 0.88);
            }
            bearCol = drawFace(bearCol, lb, uJoy, uBear.w, vec3(0.86, 0.52, 0.54));
            col = mix(col, bearCol, bearMask);
        }

        if (uLevel >= 3.0) {
            vec2 cr = lb - vec2(0.0, 0.068);
            float dCrown = min(sdBox(cr, vec2(0.020, 0.009)), sdCircle(cr, vec2(0.0, 0.014), 0.008));
            col = mix(col, vec3(0.90, 0.78, 0.56), smoothstep(0.004, -0.002, dCrown));
        }

        vec2 lr = (p - cBunny) / (mob * 0.82);
        float dBunny = smin(
            sdEllipse(lr, vec2(0.0), vec2(0.064, 0.060)),
            min(sdEllipse(lr, vec2(-0.024, 0.068), vec2(0.016, 0.038)), sdEllipse(lr, vec2(0.024, 0.068), vec2(0.016, 0.038))),
            0.010
        ) * mob * 0.82;

        float bunnyMask = smoothstep(0.004, -0.003, dBunny);
        if (bunnyMask > 0.001) {
            float shade = clamp(0.76 + lr.y * 2.8 + lr.x * 1.2, 0.65, 1.05);
            vec3 bunnyCol = vec3(0.84, 0.66, 0.70) * shade;
            bunnyCol = mix(bunnyCol, vec3(0.90, 0.79, 0.81), smoothstep(0.034, 0.012, length(lr - vec2(0.0, -0.018))) * 0.45);
            bunnyCol += fwRim * smoothstep(-0.01, 0.05, lr.y);
            if (uLevel >= 1.0) {
                float scarf = smoothstep(0.013, 0.006, abs(lr.y + 0.033)) * smoothstep(0.054, 0.042, abs(lr.x));
                bunnyCol = mix(bunnyCol, vec3(0.88, 0.76, 0.62), scarf * 0.88);
            }
            bunnyCol = drawFace(bunnyCol, lr, uJoy, uBunny.w, vec3(0.88, 0.50, 0.58));
            col = mix(col, bunnyCol, bunnyMask);
        }

        if (uLevel >= 3.0) {
            vec2 bw = lr - vec2(0.024, 0.054);
            float dBow = min(sdEllipse(bw, vec2(-0.012, 0.0), vec2(0.013, 0.008)), sdEllipse(bw, vec2(0.012, 0.0), vec2(0.013, 0.008)));
            col = mix(col, vec3(0.88, 0.54, 0.64), smoothstep(0.004, -0.002, dBow));
        }

        float edge = length((vUv - 0.5) * vec2(1.25, 1.15));
        col *= 1.0 - smoothstep(0.68, 1.35, edge) * 0.18;

        fragColor = vec4(clamp(col, 0.0, 0.88), 1.0);
    }`;

    // --- Soft Particles (Water Drops, Leaves, Stars, Hearts) ---
    const PARTICLE_VS = `#version 300 es
    precision highp float;
    layout(location = 0) in vec2 aPos;
    layout(location = 1) in float aLife;
    layout(location = 2) in float aSize;
    layout(location = 3) in float aKind; // 0=water drop, 1=star, 2=heart
    uniform float uDpr;
    out float vLife;
    out float vKind;
    void main() {
        gl_Position = vec4(aPos * 2.0 - 1.0, 0.0, 1.0);
        gl_PointSize = aSize * uDpr * clamp(0.4 + aLife * 0.7, 0.3, 1.0);
        vLife = aLife;
        vKind = aKind;
    }`;

    const PARTICLE_FS = `#version 300 es
    precision highp float;
    in float vLife;
    in float vKind;
    out vec4 fragColor;

    float sdHeart(vec2 p) {
        p.x = abs(p.x);
        p.y = -p.y + 0.22;
        if (p.y + p.x > 1.0) return sqrt(dot(p - vec2(0.25, 0.75), p - vec2(0.25, 0.75))) - sqrt(2.0) / 4.0;
        return sqrt(min(dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)),
            dot(p - 0.5 * max(p.x + p.y, 0.0), p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y);
    }

    void main() {
        vec2 uv = (gl_PointCoord - 0.5) * 2.2;
        float fade = smoothstep(0.0, 0.25, vLife) * smoothstep(1.0, 0.82, vLife);
        if (vKind > 1.5) {
            float mask = smoothstep(0.14, -0.08, sdHeart(uv * 0.95));
            if (mask < 0.01) discard;
            fragColor = vec4(0.88, 0.58, 0.64, mask * fade * 0.72);
        } else if (vKind > 0.5) {
            vec2 a = abs(uv);
            float mask = smoothstep(0.95, 0.50, pow(a.x, 0.65) + pow(a.y, 0.65));
            if (mask < 0.01) discard;
            fragColor = vec4(0.90, 0.80, 0.60, mask * fade * 0.70);
        } else {
            // Soft sky-blue water droplet
            float r = length(vec2(uv.x * 1.25, uv.y));
            float mask = smoothstep(0.85, 0.40, r);
            if (mask < 0.01) discard;
            fragColor = vec4(0.62, 0.82, 0.94, mask * fade * 0.68);
        }
    }`;

    // --- Fireworks & Drones Shaders ---
    const FW_VS = `#version 300 es
    precision highp float;
    layout(location = 0) in vec2 aPos;
    layout(location = 1) in vec3 aColor;
    layout(location = 2) in float aLife;
    layout(location = 3) in float aSize;
    uniform float uDpr;
    uniform float uTime;
    out vec3 vColor;
    out float vLife;
    out float vTwinkle;
    void main() {
        gl_Position = vec4(aPos * 2.0 - 1.0, 0.0, 1.0);
        gl_PointSize = aSize * uDpr * clamp(0.35 + aLife * 0.85, 0.25, 1.15);
        vColor = aColor;
        vLife = aLife;
        vTwinkle = 0.78 + 0.22 * sin(uTime * 14.0 + float(gl_VertexID) * 2.3);
    }`;

    const FW_FS = `#version 300 es
    precision highp float;
    in vec3 vColor;
    in float vLife;
    in float vTwinkle;
    out vec4 fragColor;
    void main() {
        vec2 d = gl_PointCoord - 0.5;
        float r2 = dot(d, d);
        if (r2 > 0.25) discard;
        float core = exp(-r2 * 18.0);
        float halo = exp(-r2 * 5.2) * 0.45;
        float alpha = (core + halo) * smoothstep(0.0, 0.35, vLife) * vTwinkle * 0.78;
        vec3 col = mix(vColor, vec3(0.95, 0.90, 0.86), core * 0.28);
        fragColor = vec4(col, clamp(alpha, 0.0, 0.85));
    }`;

    const DRONE_FS = `#version 300 es
    precision highp float;
    in vec3 vColor;
    in float vLife;
    in float vTwinkle;
    out vec4 fragColor;
    void main() {
        vec2 d = gl_PointCoord - 0.5;
        float r = length(d);
        if (r > 0.5) discard;
        float ledCore = smoothstep(0.22, 0.08, r);
        float ledHalo = exp(-dot(d, d) * 9.5) * 0.65;
        float alpha = clamp((ledCore * 0.95 + ledHalo) * vLife * vTwinkle, 0.0, 0.95);
        vec3 col = mix(vColor, vec3(0.96, 0.93, 0.90), ledCore * 0.45);
        fragColor = vec4(col, alpha);
    }`;

    const renderProg = createProgram(QUAD_VS, RENDER_FS);
    const particleProg = createProgram(PARTICLE_VS, PARTICLE_FS);
    const fwProg = createProgram(FW_VS, FW_FS);
    const droneProg = createProgram(FW_VS, DRONE_FS);

    const renderLoc = {
        uRes: gl.getUniformLocation(renderProg, "uRes"),
        uTime: gl.getUniformLocation(renderProg, "uTime"),
        uJoy: gl.getUniformLocation(renderProg, "uJoy"),
        uLevel: gl.getUniformLocation(renderProg, "uLevel"),
        uBear: gl.getUniformLocation(renderProg, "uBear"),
        uBunny: gl.getUniformLocation(renderProg, "uBunny"),
        uPlots: gl.getUniformLocation(renderProg, "uPlots"),
        uWaterBoost: gl.getUniformLocation(renderProg, "uWaterBoost"),
        uHazards: gl.getUniformLocation(renderProg, "uHazards"),
        uHazardHp: gl.getUniformLocation(renderProg, "uHazardHp"),
        uMeteors: gl.getUniformLocation(renderProg, "uMeteors"),
        uStorm: gl.getUniformLocation(renderProg, "uStorm"),
        uFwGlowPos: gl.getUniformLocation(renderProg, "uFwGlowPos"),
        uFwGlowCol: gl.getUniformLocation(renderProg, "uFwGlowCol")
    };

    const particleLoc = { uDpr: gl.getUniformLocation(particleProg, "uDpr") };
    const fwLoc = { uDpr: gl.getUniformLocation(fwProg, "uDpr"), uTime: gl.getUniformLocation(fwProg, "uTime") };
    const droneLoc = { uDpr: gl.getUniformLocation(droneProg, "uDpr"), uTime: gl.getUniformLocation(droneProg, "uTime") };

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
        canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    }
    window.addEventListener("resize", resize);
    resize();

    const quadVao = gl.createVertexArray();

    // --- 6 Cozy Garden Plots (3 columns x 2 rows) ---
    const PLOT_COORDS = [
        [0.24, 0.42], [0.50, 0.42], [0.76, 0.42],
        [0.24, 0.25], [0.50, 0.25], [0.76, 0.25]
    ];
    const plots = PLOT_COORDS.map(([x, y], idx) => ({
        x, y,
        type: (idx % 5) + 1,
        growth: 0.25 + idx * 0.14,
        water: 0.0,
        hazard: 0,
        hazardHp: 0.0,
        hazardAge: 0.0
    }));
    const plotUniform = new Float32Array(24);
    const waterUniform = new Float32Array(6);
    const hazardUniform = new Float32Array(6);
    const hazardHpUniform = new Float32Array(6);

    // Falling storm projectiles to intercept in mid-air!
    const MAX_METEORS = 6;
    const meteors = Array.from({ length: MAX_METEORS }, () => ({
        active: false, x: 0.5, y: 1.0, vy: -0.2, type: 1, targetIdx: 0
    }));
    const meteorUniform = new Float32Array(MAX_METEORS * 4);

    function startStormWave() {
        if (game.stormActive) return;
        game.stormActive = true;
        game.stormTimer = 11.0;
        game.stormSpawnCd = 0.25;
        game.stormBlocked = 0;
        audio.chimeAlert();
        showNote("⚡ 大災害防衛戰開始！快在空中攔截火球與冰雹守護菜園！");
    }

    btnStorm.addEventListener("click", startStormWave);

    const bear = { x: 0.42, y: 0.36, tx: 0.42, ty: 0.36 };
    const bunny = { x: 0.58, y: 0.36, tx: 0.58, ty: 0.36 };

    // --- Pass 3 Particle Pool (Water Drops, Harvest Stars & Hearts) ---
    const MAX_P = 260;
    const pPool = {
        x: new Float32Array(MAX_P),
        y: new Float32Array(MAX_P),
        vx: new Float32Array(MAX_P),
        vy: new Float32Array(MAX_P),
        life: new Float32Array(MAX_P),
        size: new Float32Array(MAX_P),
        kind: new Float32Array(MAX_P),
        cursor: 0,
        gpu: new Float32Array(MAX_P * 5)
    };
    const pVao = gl.createVertexArray();
    const pVbo = gl.createBuffer();
    gl.bindVertexArray(pVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, pVbo);
    gl.bufferData(gl.ARRAY_BUFFER, pPool.gpu.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 20, 12);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 20, 16);
    gl.bindVertexArray(null);

    function emitGardenParticles(x, y, count, kind) {
        const aspect = canvas.width / Math.max(1, canvas.height);
        for (let i = 0; i < count; i++) {
            const idx = pPool.cursor;
            pPool.cursor = (pPool.cursor + 1) % MAX_P;
            const ang = Math.random() * Math.PI * 2;
            const spd = 0.03 + Math.random() * 0.06;
            pPool.x[idx] = x + (Math.random() - 0.5) * 0.05;
            pPool.y[idx] = y + (Math.random() - 0.5) * 0.03;
            pPool.vx[idx] = (Math.cos(ang) * spd) / aspect;
            pPool.vy[idx] = kind === 0 ? -(0.04 + Math.random() * 0.04) : (0.05 + Math.random() * 0.06);
            pPool.life[idx] = 0.9;
            pPool.size[idx] = kind === 0 ? (7 + Math.random() * 4) : (10 + Math.random() * 8);
            pPool.kind[idx] = kind;
        }
    }

    function updateParticles(dt) {
        let n = 0;
        for (let i = 0; i < MAX_P; i++) {
            if (pPool.life[i] <= 0) continue;
            pPool.life[i] -= dt * 0.85;
            if (pPool.life[i] <= 0) continue;
            pPool.x[i] += pPool.vx[i] * dt;
            pPool.y[i] += pPool.vy[i] * dt;
            const b = n * 5;
            pPool.gpu[b] = pPool.x[i];
            pPool.gpu[b + 1] = pPool.y[i];
            pPool.gpu[b + 2] = pPool.life[i];
            pPool.gpu[b + 3] = pPool.size[i];
            pPool.gpu[b + 4] = pPool.kind[i];
            n++;
        }
        return n;
    }

    // --- Fireworks System (Pastel + Detective Conan!) ---
    const FW_PALETTES = [
        [[0.90, 0.64, 0.68], [0.92, 0.80, 0.64]],
        [[0.78, 0.74, 0.90], [0.90, 0.70, 0.66]],
        [[0.92, 0.78, 0.58], [0.88, 0.60, 0.64]],
        [[0.70, 0.84, 0.82], [0.90, 0.74, 0.78]]
    ];
    const MAX_FW = 3200;
    const fw = {
        x: new Float32Array(MAX_FW), y: new Float32Array(MAX_FW),
        vx: new Float32Array(MAX_FW), vy: new Float32Array(MAX_FW),
        r: new Float32Array(MAX_FW), g: new Float32Array(MAX_FW), b: new Float32Array(MAX_FW),
        life: new Float32Array(MAX_FW), decay: new Float32Array(MAX_FW),
        size: new Float32Array(MAX_FW), isTrail: new Uint8Array(MAX_FW),
        canSplit: new Uint8Array(MAX_FW), cursor: 0,
        gpu: new Float32Array(MAX_FW * 7)
    };
    const rockets = [];
    const fwStride = 28;
    const fwVao = gl.createVertexArray();
    const fwVbo = gl.createBuffer();
    gl.bindVertexArray(fwVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, fwVbo);
    gl.bufferData(gl.ARRAY_BUFFER, fw.gpu.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, fwStride, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, fwStride, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, fwStride, 20);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, fwStride, 24);
    gl.bindVertexArray(null);

    function addFwSpark(x, y, vx, vy, col, life, decay, size, isTrail, canSplit) {
        const idx = fw.cursor;
        fw.cursor = (fw.cursor + 1) % MAX_FW;
        fw.x[idx] = x; fw.y[idx] = y;
        fw.vx[idx] = vx; fw.vy[idx] = vy;
        fw.r[idx] = col[0]; fw.g[idx] = col[1]; fw.b[idx] = col[2];
        fw.life[idx] = life; fw.decay[idx] = decay;
        fw.size[idx] = size; fw.isTrail[idx] = isTrail ? 1 : 0;
        fw.canSplit[idx] = canSplit ? 1 : 0;
    }

    function launchFirework(targetX, targetY, pattern) {
        const pal = FW_PALETTES[Math.floor(Math.random() * FW_PALETTES.length)];
        const tx = targetX !== undefined ? targetX : (0.18 + Math.random() * 0.64);
        const ty = targetY !== undefined ? targetY : (0.64 + Math.random() * 0.22);
        rockets.push({
            x: tx, y: 0.45, startX: tx, tx, ty,
            progress: 0, duration: 0.55 + Math.random() * 0.18,
            pal, pattern: pattern !== undefined ? pattern : Math.floor(Math.random() * 4)
        });
    }

    function burstFirework(x, y, pal, pattern) {
        const aspect = canvas.width / Math.max(1, canvas.height);
        const mob = Math.min(1.0, Math.max(0.56, aspect * 1.15));
        audio.fireworkBloom();

        const glowCol = pattern >= 4 ? [0.64, 0.78, 0.94] : pal[0];
        game.fwGlowPos = [x, y, 0.95];
        game.fwGlowCol = [glowCol[0], glowCol[1], glowCol[2]];

        if (pattern === 4) {
            // Conan Glasses + Red Bowtie
            const glassCol = [0.80, 0.90, 0.98], glintCol = [0.96, 0.96, 0.92], bowCol = [0.94, 0.36, 0.44];
            for (const side of [-1, 1]) {
                for (let i = 0; i < 34; i++) {
                    const a = (i / 34) * Math.PI * 2;
                    addFwSpark(x, y, ((side * 0.165 + Math.cos(a) * 0.115) * mob) / aspect, (0.08 + Math.sin(a) * 0.088) * mob, glassCol, 1.0, 0.34, 12.0, false, false);
                }
            }
            for (let i = 0; i < 8; i++) addFwSpark(x, y, ((-0.045 + (i / 7) * 0.09) * mob) / aspect, 0.095 * mob, glassCol, 1.0, 0.35, 11.0, false, false);
            for (let i = 0; i < 10; i++) addFwSpark(x, y, ((0.10 + (i / 9) * 0.12) * mob) / aspect, (0.03 + (i / 9) * 0.10) * mob, glintCol, 1.0, 0.38, 12.5, false, i === 5);
            const bowSegs = [[[0, -0.14], [-0.15, -0.06]], [[-0.15, -0.06], [-0.15, -0.22]], [[-0.15, -0.22], [0, -0.14]], [[0, -0.14], [0.15, -0.06]], [[0.15, -0.06], [0.15, -0.22]], [[0.15, -0.22], [0, -0.14]]];
            for (const [a, b] of bowSegs) {
                for (let i = 0; i < 10; i++) {
                    const t = i / 9;
                    addFwSpark(x, y, ((a[0] + (b[0] - a[0]) * t) * mob) / aspect, (a[1] + (b[1] - a[1]) * t) * mob, bowCol, 1.0, 0.33, 12.8, false, i === 5);
                }
            }
        } else if (pattern === 5) {
            // Conan Keyhole
            const keyGold = [0.94, 0.80, 0.54], keyBlue = [0.62, 0.78, 0.96];
            for (let i = 0; i < 52; i++) {
                const a = -Math.PI * 0.34 + (i / 51) * (Math.PI * 1.68);
                addFwSpark(x, y, (Math.cos(a) * 0.145 * mob) / aspect, (0.11 + Math.sin(a) * 0.145) * mob, keyGold, 1.0, 0.34, 12.8, false, i % 10 === 0);
            }
            const skirt = [[[-0.070, -0.015], [-0.145, -0.26]], [[-0.145, -0.26], [0.145, -0.26]], [[0.145, -0.26], [0.070, -0.015]]];
            for (const [a, b] of skirt) {
                for (let i = 0; i < 16; i++) {
                    const t = i / 15;
                    addFwSpark(x, y, ((a[0] + (b[0] - a[0]) * t) * mob) / aspect, (a[1] + (b[1] - a[1]) * t) * mob, keyGold, 1.0, 0.34, 12.8, false, i === 8);
                }
            }
            for (let i = 0; i < 24; i++) {
                const a = (i / 24) * Math.PI * 2;
                addFwSpark(x, y, (Math.cos(a) * 0.07 * mob) / aspect, (0.11 + Math.sin(a) * 0.07) * mob, keyBlue, 0.95, 0.42, 10.0, false, false);
            }
        } else if (pattern === 6) {
            // Conan Soccer Ball
            const ballWhite = [0.94, 0.93, 0.90], ballBlue = [0.58, 0.76, 0.96];
            for (let i = 0; i < 64; i++) {
                const a = (i / 64) * Math.PI * 2;
                addFwSpark(x, y, (Math.cos(a) * 0.23 * mob) / aspect, Math.sin(a) * 0.23 * mob, ballWhite, 1.0, 0.35, 12.5, false, i % 12 === 0);
            }
            for (let side = 0; side < 5; side++) {
                const a1 = (side / 5) * Math.PI * 2 + Math.PI * 0.1;
                const a2 = ((side + 1) / 5) * Math.PI * 2 + Math.PI * 0.1;
                const p1x = Math.cos(a1) * 0.095 * mob, p1y = Math.sin(a1) * 0.095 * mob;
                const p2x = Math.cos(a2) * 0.095 * mob, p2y = Math.sin(a2) * 0.095 * mob;
                for (let j = 0; j < 7; j++) addFwSpark(x, y, (p1x + (p2x - p1x) * (j / 6)) / aspect, p1y + (p2y - p1y) * (j / 6), ballBlue, 1.0, 0.36, 11.8, false, false);
                for (let j = 1; j <= 7; j++) {
                    const r = (0.095 + (j / 7) * 0.135) * mob;
                    addFwSpark(x, y, (Math.cos(a1) * r) / aspect, Math.sin(a1) * r, ballBlue, 1.0, 0.37, 11.0, false, false);
                }
            }
        } else if (pattern === 3) {
            for (let i = 0; i < 90; i++) {
                const t = (i / 90) * Math.PI * 2;
                const hx = 16 * Math.pow(Math.sin(t), 3) * 0.022 * mob;
                const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.022 * mob;
                addFwSpark(x, y, hx / aspect, hy, pal[0], 1.0, 0.38, 13.0, false, i % 8 === 0);
            }
        } else if (pattern === 1) {
            for (let i = 0; i < 86; i++) {
                const a = (i / 86) * Math.PI * 2;
                const spd = (0.40 + Math.random() * 0.07) * mob;
                addFwSpark(x, y, (Math.cos(a) * spd) / aspect, Math.sin(a) * spd, pal[0], 1.0, 0.38, 13.0, false, i % 6 === 0);
            }
            for (let i = 0; i < 48; i++) {
                const a = (i / 48) * Math.PI * 2;
                const spd = (0.22 + Math.random() * 0.04) * mob;
                addFwSpark(x, y, (Math.cos(a) * spd) / aspect, Math.sin(a) * spd, pal[1], 1.0, 0.44, 11.0, false, false);
            }
        } else {
            for (let i = 0; i < 110; i++) {
                const a = Math.random() * Math.PI * 2;
                const spd = (0.18 + Math.random() * 0.32) * mob;
                addFwSpark(x, y, (Math.cos(a) * spd) / aspect, Math.sin(a) * spd + 0.04, i % 2 === 0 ? pal[0] : pal[1], 1.0, 0.34, 12.5, false, i % 6 === 0);
            }
        }
    }

    function launchVolley(count) {
        for (let i = 0; i < count; i++) {
            setTimeout(() => {
                const tx = 0.22 + (i / Math.max(1, count - 1 || 1)) * 0.56 + (Math.random() - 0.5) * 0.10;
                launchFirework(Math.max(0.18, Math.min(0.82, tx)), 0.64 + Math.random() * 0.20);
            }, i * 280);
        }
    }

    function launchConanShow() {
        const pats = [4, 5, 6];
        const xs = [0.28, 0.52, 0.74];
        const ys = [0.68, 0.76, 0.66];
        for (let i = 0; i < 3; i++) setTimeout(() => launchFirework(xs[i], ys[i], pats[i]), i * 380);
        showNote("真相只有一個！老公最愛美林了 ♥");
    }

    btnFirework.addEventListener("click", () => launchVolley(3));
    btnConan.addEventListener("click", () => launchConanShow());

    function updateFireworks(dt) {
        const fwDt = dt * 0.9;
        for (let i = rockets.length - 1; i >= 0; i--) {
            const rk = rockets[i];
            rk.progress += fwDt / rk.duration;
            const ease = 1.0 - Math.pow(1.0 - Math.min(1.0, rk.progress), 2.2);
            rk.x = rk.startX + (rk.tx - rk.startX) * ease;
            rk.y = 0.45 + (rk.ty - 0.45) * ease;
            addFwSpark(rk.x, rk.y, (Math.random() - 0.5) * 0.012, -0.02, rk.pal[1], 0.60, 1.6, 8.2, true, false);
            if (rk.progress >= 1.0) {
                burstFirework(rk.tx, rk.ty, rk.pal, rk.pattern);
                rockets.splice(i, 1);
            }
        }
        let alive = 0;
        const out = fw.gpu;
        const aspect = canvas.width / Math.max(1, canvas.height);
        for (let i = 0; i < MAX_FW; i++) {
            if (fw.life[i] <= 0) continue;
            fw.life[i] -= fw.decay[i] * fwDt;
            if (fw.life[i] <= 0) continue;
            if (!fw.isTrail[i]) {
                fw.vx[i] *= Math.pow(0.38, fwDt);
                fw.vy[i] = fw.vy[i] * Math.pow(0.42, fwDt) - 0.12 * fwDt;
                fw.x[i] += fw.vx[i] * fwDt;
                fw.y[i] += fw.vy[i] * fwDt;
                if (fw.canSplit[i] && fw.life[i] < 0.34) {
                    fw.canSplit[i] = 0;
                    for (let s = 0; s < 5; s++) {
                        const a = (s / 5) * Math.PI * 2 + Math.random() * 0.6;
                        const sp = 0.05 + Math.random() * 0.05;
                        addFwSpark(fw.x[i], fw.y[i], (Math.cos(a) * sp) / aspect, Math.sin(a) * sp, [0.95, 0.88, 0.76], 0.52, 1.25, 6.2, false, false);
                    }
                }
                if (fw.life[i] > 0.18 && Math.random() < 0.52) {
                    addFwSpark(fw.x[i], fw.y[i], 0, 0, [fw.r[i], fw.g[i], fw.b[i]], fw.life[i] * 0.55, 1.6, fw.size[i] * 0.6, true, false);
                }
            } else {
                fw.y[i] -= 0.015 * fwDt;
            }
            const b = alive * 7;
            out[b] = fw.x[i]; out[b + 1] = fw.y[i];
            out[b + 2] = fw.r[i]; out[b + 3] = fw.g[i]; out[b + 4] = fw.b[i];
            out[b + 5] = fw.life[i]; out[b + 6] = fw.size[i];
            alive++;
        }
        return alive;
    }

    // --- 320-Drone 3D Light Show ("美林", "1/1 ♥ 美林", "我愛美林", 雙心, 鑽戒, 櫻花) ---
    const DRONE_COUNT = 320;
    const droneGpu = new Float32Array(DRONE_COUNT * 7);
    const droneVao = gl.createVertexArray();
    const droneVbo = gl.createBuffer();
    gl.bindVertexArray(droneVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, droneVbo);
    gl.bufferData(gl.ARRAY_BUFFER, droneGpu.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, fwStride, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, fwStride, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, fwStride, 20);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, fwStride, 24);
    gl.bindVertexArray(null);

    function sampleTextPoints(text, count, colA, colB, widthScale) {
        const cw = 360, ch = 120;
        const off = document.createElement("canvas");
        off.width = cw; off.height = ch;
        const ctx = off.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        const fontSize = text.length <= 2 ? 86 : 64;
        ctx.font = `700 ${fontSize}px "PingFang TC", "Microsoft JhengHei", "Noto Sans TC", sans-serif`;
        ctx.fillText(text, cw / 2, ch / 2 + 4);

        const img = ctx.getImageData(0, 0, cw, ch).data;
        const raw = [];
        let minX = cw, maxX = 0, minY = ch, maxY = 0;
        for (let y = 0; y < ch; y += 3) {
            for (let x = 0; x < cw; x += 3) {
                if (img[(y * cw + x) * 4 + 3] > 125) {
                    raw.push([x, y]);
                    if (x < minX) minX = x; if (x > maxX) maxX = x;
                    if (y < minY) minY = y; if (y > maxY) maxY = y;
                }
            }
        }
        const pts = [];
        const spanX = Math.max(1, maxX - minX), spanY = Math.max(1, maxY - minY);
        const midX = (minX + maxX) * 0.5, midY = (minY + maxY) * 0.5;
        const norm = Math.max(spanX / widthScale, spanY / 0.85);
        for (let i = 0; i < count; i++) {
            const p = raw.length ? raw[Math.floor((i * raw.length) / count)] : [cw / 2, ch / 2];
            const nx = (p[0] - midX) / norm;
            const ny = -(p[1] - midY) / norm;
            const tCol = Math.max(0, Math.min(1, (p[0] - minX) / spanX));
            pts.push({
                x: nx, y: ny, z: Math.sin(nx * 2.2) * 0.06,
                r: colA[0] + (colB[0] - colA[0]) * tCol,
                g: colA[1] + (colB[1] - colA[1]) * tCol,
                b: colA[2] + (colB[2] - colA[2]) * tCol
            });
        }
        return pts;
    }

    function buildDroneFormations() {
        const cream = [0.95, 0.88, 0.80], rose = [0.94, 0.62, 0.70], gold = [0.94, 0.80, 0.58];
        const f0 = sampleTextPoints("美林", 230, rose, gold, 1.35);
        for (let i = 0; i < DRONE_COUNT - 230; i++) {
            const t = (i / (DRONE_COUNT - 230)) * Math.PI * 2;
            const hx = 16 * Math.pow(Math.sin(t), 3) * 0.062;
            const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.052;
            f0.push({ x: hx, y: hy + 0.06, z: -0.10, r: cream[0], g: cream[1], b: cream[2] });
        }
        const fAnniv = sampleTextPoints("1/1 ♥ 美林", DRONE_COUNT, gold, rose, 2.25);
        const fLove = sampleTextPoints("我愛美林", DRONE_COUNT, cream, rose, 2.05);
        const fHeart = [];
        for (let i = 0; i < DRONE_COUNT; i++) {
            const outer = i < 200;
            const n = outer ? 200 : DRONE_COUNT - 200;
            const t = ((outer ? i : i - 200) / n) * Math.PI * 2;
            const s = outer ? 0.048 : 0.026;
            const c = outer ? rose : gold;
            fHeart.push({
                x: 16 * Math.pow(Math.sin(t), 3) * s,
                y: (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * s + 0.04,
                z: Math.sin(t * 2) * 0.12, r: c[0], g: c[1], b: c[2]
            });
        }
        return isAnniversary ? [fAnniv, f0, fLove, fHeart] : [f0, fAnniv, fLove, fHeart];
    }

    const DRONE_FORMATIONS = buildDroneFormations();
    const DRONE_NAMES = isAnniversary ? ["1/1美林", "美林", "我愛美林", "雙心"] : ["美林", "1/1美林", "我愛美林", "雙心"];
    const drones = {
        x: new Float32Array(DRONE_COUNT), y: new Float32Array(DRONE_COUNT), z: new Float32Array(DRONE_COUNT),
        r: new Float32Array(DRONE_COUNT), g: new Float32Array(DRONE_COUNT), b: new Float32Array(DRONE_COUNT),
        formIdx: 0, timer: 0.0, alpha: 1.0
    };
    for (let i = 0; i < DRONE_COUNT; i++) {
        const f = DRONE_FORMATIONS[0][i];
        drones.x[i] = f.x; drones.y[i] = f.y + 0.25; drones.z[i] = f.z;
        drones.r[i] = f.r; drones.g[i] = f.g; drones.b[i] = f.b;
    }

    function updateDroneBtn() {
        btnDrone.classList.toggle("active", game.droneShow);
        btnDrone.textContent = game.droneShow ? DRONE_NAMES[drones.formIdx] : "無人機:關";
    }
    function nextDroneFormation() {
        drones.formIdx = (drones.formIdx + 1) % DRONE_FORMATIONS.length;
        drones.timer = 0.0;
        updateDroneBtn();
    }

    function updateDrones(dt) {
        drones.alpha += ((game.droneShow ? 1.0 : 0.0) - drones.alpha) * Math.min(1, dt * 4.0);
        if (drones.alpha < 0.01) return 0;
        drones.timer += dt;
        if (drones.timer > 8.0) nextDroneFormation();
        const form = DRONE_FORMATIONS[drones.formIdx];
        const aspect = canvas.width / Math.max(1, canvas.height);
        const rotY = Math.sin(game.time * 0.45) * 0.28;
        const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
        const scale = Math.min(0.28, 0.34 * aspect);
        for (let i = 0; i < DRONE_COUNT; i++) {
            const tgt = form[i];
            const k = Math.min(1, dt * (2.2 + (i % 7) * 0.14));
            drones.x[i] += (tgt.x - drones.x[i]) * k;
            drones.y[i] += (tgt.y - drones.y[i]) * k;
            drones.z[i] += (tgt.z - drones.z[i]) * k;
            drones.r[i] += (tgt.r - drones.r[i]) * Math.min(1, dt * 2.5);
            drones.g[i] += (tgt.g - drones.g[i]) * Math.min(1, dt * 2.5);
            drones.b[i] += (tgt.b - drones.b[i]) * Math.min(1, dt * 2.5);
            const rx = drones.x[i] * cosY - drones.z[i] * sinY;
            const rz = drones.x[i] * sinY + drones.z[i] * cosY;
            const persp = 1.0 / (1.0 - rz * 0.25);
            const b = i * 7;
            droneGpu[b] = 0.50 + (rx * scale * persp) / aspect;
            droneGpu[b + 1] = 0.76 + (drones.y[i] + Math.sin(game.time * 2.2 + i) * 0.008) * scale * persp;
            droneGpu[b + 2] = drones.r[i]; droneGpu[b + 3] = drones.g[i]; droneGpu[b + 4] = drones.b[i];
            droneGpu[b + 5] = drones.alpha; droneGpu[b + 6] = 7.8 + 2.2 * persp;
        }
        return DRONE_COUNT;
    }

    // --- Core Farming Actions (Plant, Water, Harvest) ---
    function addScore(pts) {
        game.score += pts;
        for (let i = LEVELS.length - 1; i >= 0; i--) {
            if (game.score >= LEVELS[i].score) {
                if (i > game.levelIdx) {
                    game.levelIdx = i;
                    showNote(LEVELS[i].note);
                    audio.chimeHarvest(5, true);
                    launchVolley(3);
                    nextDroneFormation();
                }
                break;
            }
        }
    }

    let nextCropSeq = 1;
    function interactWithPlot(pl, isClick) {
        bear.tx = Math.max(0.10, pl.x - 0.055);
        bear.ty = pl.y + 0.04;
        bunny.tx = Math.min(0.90, pl.x + 0.055);
        bunny.ty = pl.y + 0.04;

        // Priority 1: Interactive Multi-Tap / Rub Rescue!
        if (pl.hazard > 0) {
            const hInfo = HAZARDS[pl.hazard];
            const hKind = pl.hazard;
            const dmg = isClick ? 0.42 : 0.24; // 3 quick taps or quick back-and-forth rub clears it!
            pl.hazardHp = Math.max(0, pl.hazardHp - dmg);
            pl.water = 1.0;
            emitGardenParticles(pl.x, pl.y + 0.03, isClick ? 7 : 4, hKind === 1 ? 0 : (hKind === 3 ? 2 : 1));

            if (pl.hazardHp > 0.01) {
                audio.chimeWater();
                if (isClick) spawnFloatText(pl.x, pl.y + 0.06, hKind === 1 ? "💦 滅火中!" : (hKind === 3 ? "♥ 搓暖中!" : "✨ 驅蟲中!"), false);
                return;
            }

            // Fully rescued!
            const speedBonus = pl.hazardAge < 4.5 ? 25 : 0;
            pl.hazard = 0;
            pl.hazardHp = 0;
            pl.hazardAge = 0;
            if (pl.type > 0) pl.growth = Math.min(1.0, pl.growth + 0.28);

            game.rescued++;
            game.joyTimer = 1.0;
            const totalPts = 55 + speedBonus;
            addScore(totalPts);

            emitGardenParticles(pl.x, pl.y + 0.03, 12, 2);
            audio.chimeRescue();
            spawnFloatText(pl.x, pl.y + 0.07, (speedBonus ? "極速" : "") + hInfo.ok + " +" + totalPts, true);

            if (game.rescued % 3 === 0) {
                game.gifts++;
                showNote(VOUCHERS[(game.gifts - 1) % VOUCHERS.length]);
                launchVolley(3);
                nextDroneFormation();
            } else {
                const fwPat = Math.random() < 0.45 ? (4 + Math.floor(Math.random() * 3)) : undefined;
                launchFirework(pl.x, 0.68 + Math.random() * 0.16, fwPat);
            }
            return;
        }

        if (pl.type === 0) {
            // Plant a new cute crop!
            pl.type = ((nextCropSeq++ + Math.floor(Math.random() * 2)) % 5) + 1;
            pl.growth = 0.08;
            pl.water = 0.7;
            emitGardenParticles(pl.x, pl.y + 0.02, 5, 0);
            audio.chimePlant();
            spawnFloatText(pl.x, pl.y + 0.05, "種下" + CROPS[pl.type].name, false);
        } else if (pl.growth >= 1.0) {
            // Harvest ripe crop!
            const crop = CROPS[pl.type];
            game.harvested++;
            game.combo = Math.min(8, game.combo + 1);
            game.comboTimer = 6.0;
            game.joyTimer = 1.0;

            const bonus = crop.pts + (game.combo - 1) * 6;
            addScore(bonus);
            emitGardenParticles(pl.x, pl.y + 0.03, 9, 2);
            emitGardenParticles(pl.x, pl.y + 0.03, 5, 1);

            const isVoucher = game.harvested % 5 === 0;
            audio.chimeHarvest(game.combo, isVoucher);
            spawnFloatText(pl.x, pl.y + 0.06, `${crop.icon} 收成${crop.name} +${bonus}`, isVoucher);

            if (isVoucher) {
                game.gifts++;
                showNote(VOUCHERS[(game.gifts - 1) % VOUCHERS.length]);
                launchVolley(3);
                nextDroneFormation();
            } else {
                const fwPat = Math.random() < 0.25 ? (4 + Math.floor(Math.random() * 3)) : undefined;
                launchFirework(pl.x, 0.64 + Math.random() * 0.20, fwPat);
                if (game.noteCooldown <= 0 && game.harvested % 4 === 0) {
                    game.noteCooldown = 8.0;
                    showNote(EXTRA_NOTES[Math.floor(Math.random() * EXTRA_NOTES.length)]);
                }
            }

            // Reset plot to empty soil ready for next seed
            pl.type = 0;
            pl.growth = 0.0;
            pl.water = 0.2;
        } else {
            // Water / Warm up growing crop for rapid growth!
            pl.water = 1.0;
            pl.growth = Math.min(1.0, pl.growth + (isClick ? 0.24 : 0.08));
            emitGardenParticles(pl.x, pl.y + 0.03, isClick ? 5 : 2, 0);
            if (isClick) {
                audio.chimeWater();
                spawnFloatText(pl.x, pl.y + 0.05, "澆水長大中 💧", false);
            }
        }
    }

    function findPlotAt(uvX, uvY) {
        const aspect = canvas.width / Math.max(1, canvas.height);
        const mob = Math.min(1.0, Math.max(0.60, aspect));
        for (const pl of plots) {
            const dx = Math.abs((uvX - pl.x) * aspect);
            const dy = Math.abs(uvY - pl.y);
            if (dx < 0.115 * mob && dy < 0.075 * mob) return pl;
        }
        return null;
    }

    let pointerDown = false;
    let lastWaterTime = 0;

    function toUv(clientX, clientY) {
        return {
            x: clientX / Math.max(1, window.innerWidth),
            y: 1.0 - clientY / Math.max(1, window.innerHeight)
        };
    }

    function tryInterceptMeteor(uvX, uvY) {
        const aspect = canvas.width / Math.max(1, canvas.height);
        const mob = Math.min(1.0, Math.max(0.60, aspect));
        for (const m of meteors) {
            if (!m.active) continue;
            const d = Math.hypot((uvX - m.x) * aspect, uvY - m.y);
            if (d < 0.085 * mob) {
                m.active = false;
                game.rescued++;
                game.stormBlocked++;
                game.joyTimer = 1.0;
                addScore(45);
                emitGardenParticles(m.x, m.y, 10, m.type === 1 ? 0 : 1);
                audio.chimeRescue();
                spawnFloatText(m.x, m.y, "⚡ 空中攔截 +45!", true);
                const fwPat = Math.random() < 0.45 ? (4 + Math.floor(Math.random() * 3)) : undefined;
                launchFirework(m.x, Math.min(0.84, Math.max(0.60, m.y + 0.05)), fwPat);
                return true;
            }
        }
        return false;
    }

    canvas.addEventListener("pointerdown", (e) => {
        pointerDown = true;
        const uv = toUv(e.clientX, e.clientY);
        if (tryInterceptMeteor(uv.x, uv.y)) return;
        const pl = findPlotAt(uv.x, uv.y);
        if (pl) {
            interactWithPlot(pl, true);
        } else if (uv.y > 0.54) {
            const pat = Math.random() < 0.30 ? (4 + Math.floor(Math.random() * 3)) : undefined;
            launchFirework(uv.x, Math.min(0.86, Math.max(0.60, uv.y)), pat);
        } else {
            bear.tx = Math.max(0.10, uv.x - 0.05); bear.ty = uv.y;
            bunny.tx = Math.min(0.90, uv.x + 0.05); bunny.ty = uv.y;
        }
    });

    canvas.addEventListener("pointermove", (e) => {
        if (!pointerDown) return;
        const uv = toUv(e.clientX, e.clientY);
        tryInterceptMeteor(uv.x, uv.y);
        const now = performance.now();
        if (now - lastWaterTime > 105) {
            const pl = findPlotAt(uv.x, uv.y);
            if (pl) {
                lastWaterTime = now;
                interactWithPlot(pl, false);
            }
        }
    });

    canvas.addEventListener("pointerup", () => { pointerDown = false; });
    canvas.addEventListener("pointercancel", () => { pointerDown = false; });

    function resetGame() {
        game.score = 0; game.harvested = 0; game.rescued = 0; game.gifts = 0;
        game.combo = 0; game.levelIdx = 0; game.hazardTimer = 6.0;
        game.stormActive = false; game.stormTimer = 0; game.stormCooldown = 24.0;
        meteors.forEach(m => { m.active = false; });
        plots.forEach((pl, i) => {
            pl.type = (i % 5) + 1;
            pl.growth = 0.2 + i * 0.12;
            pl.water = 0.3;
            pl.hazard = 0;
            pl.hazardHp = 0;
            pl.hazardAge = 0;
        });
        showNote(LEVELS[0].note);
        launchFirework(0.5, 0.72, 3);
    }
    btnReset.addEventListener("click", resetGame);

    showNote(LEVELS[0].note);
    updateDroneBtn();
    setTimeout(() => launchVolley(isAnniversary ? 5 : 2), 600);

    let autoTimer = 0;
    let hudTimer = 0;
    let lastTs = performance.now();

    function frame(now) {
        const dt = Math.min(0.033, Math.max(0.001, (now - lastTs) * 0.001));
        lastTs = now;
        game.time += dt;
        game.animTime += dt * game.speed;
        game.noteCooldown = Math.max(0, game.noteCooldown - dt);
        game.joyTimer = Math.max(0, game.joyTimer - dt * 1.2);
        if (game.comboTimer > 0) {
            game.comboTimer -= dt;
            if (game.comboTimer <= 0) game.combo = 0;
        }
        if (game.fwGlowPos[2] > 0) game.fwGlowPos[2] = Math.max(0, game.fwGlowPos[2] - dt * 0.95);

        // --- Super Storm Defense Wave (Falling Hazards + Grand Victory Bonus!) ---
        game.stormIntensity += ((game.stormActive ? 1.0 : 0.0) - game.stormIntensity) * Math.min(1, dt * 3.0);
        if (game.stormActive) {
            game.stormTimer -= dt;
            game.stormSpawnCd -= dt * Math.max(0.6, game.speed);
            if (game.stormSpawnCd <= 0 && game.stormTimer > 1.5) {
                game.stormSpawnCd = 1.25;
                const slot = meteors.find(m => !m.active);
                if (slot) {
                    const targetIdx = Math.floor(Math.random() * 6);
                    slot.active = true;
                    slot.targetIdx = targetIdx;
                    slot.x = plots[targetIdx].x + (Math.random() - 0.5) * 0.08;
                    slot.y = 0.96;
                    slot.vy = -(0.16 + Math.random() * 0.07);
                    slot.type = 1 + Math.floor(Math.random() * 3);
                }
            }
            if (game.stormTimer <= 0) {
                game.stormActive = false;
                game.stormCooldown = 26.0;
                // Storm cleared! Instant full-garden ripen + grand Conan/Pastel finale!
                plots.forEach(p => { if (p.type > 0 && p.hazard === 0) p.growth = 1.0; });
                addScore(150);
                game.gifts++;
                showNote(`🎉 守護菜園成功！攔截 ${game.stormBlocked} 次災害，全田瞬間大豐收 + 彩蛋券 ♥`);
                launchConanShow();
                nextDroneFormation();
            }
        } else {
            game.stormCooldown -= dt * Math.max(0.5, game.speed);
            if (game.stormCooldown <= 0) startStormWave();
        }

        // Update falling meteors
        meteorUniform.fill(0);
        for (let i = 0; i < MAX_METEORS; i++) {
            const m = meteors[i];
            if (!m.active) continue;
            m.y += m.vy * dt * Math.max(0.55, game.speed);
            const targetPlot = plots[m.targetIdx];
            if (m.y <= targetPlot.y + 0.02) {
                m.active = false;
                if (targetPlot.hazard === 0) {
                    targetPlot.hazard = m.type;
                    targetPlot.hazardHp = 1.0;
                    targetPlot.hazardAge = 0;
                    audio.chimeAlert();
                }
            }
            meteorUniform[i * 4] = m.x;
            meteorUniform[i * 4 + 1] = m.y;
            meteorUniform[i * 4 + 2] = m.type;
            meteorUniform[i * 4 + 3] = m.active ? 1.0 : 0.0;
        }

        // Regular single-plot disaster outside storm
        if (!game.stormActive) {
            game.hazardTimer -= dt * Math.max(0.5, game.speed);
            if (game.hazardTimer <= 0) {
                game.hazardTimer = 9.0 + Math.random() * 5.0;
                if (plots.filter(p => p.hazard > 0).length < 2) {
                    const candidates = plots.filter(p => p.type > 0 && p.hazard === 0);
                    if (candidates.length > 0) {
                        const chosen = candidates[Math.floor(Math.random() * candidates.length)];
                        chosen.hazard = 1 + Math.floor(Math.random() * 3);
                        chosen.hazardHp = 1.0;
                        chosen.hazardAge = 0;
                        audio.chimeAlert();
                        showNote(HAZARDS[chosen.hazard].alert);
                    }
                }
            }
        }

        for (let i = 0; i < 6; i++) {
            const pl = plots[i];
            if (pl.hazard > 0) {
                pl.hazardAge += dt;
            } else if (pl.type > 0 && pl.growth < 1.0) {
                const boost = 1.0 + pl.water * 2.2;
                pl.growth = Math.min(1.0, pl.growth + dt * 0.085 * game.speed * boost);
            }
            pl.water = Math.max(0.0, pl.water - dt * 0.22);

            plotUniform[i * 4] = pl.x;
            plotUniform[i * 4 + 1] = pl.y;
            plotUniform[i * 4 + 2] = pl.type;
            plotUniform[i * 4 + 3] = pl.growth;
            waterUniform[i] = pl.water;
            hazardUniform[i] = pl.hazard;
            hazardHpUniform[i] = pl.hazardHp;
        }

        // Auto-farm helper (gives player 4s to rescue disasters manually first!)
        if (game.autoPlay && !pointerDown) {
            autoTimer += dt * game.speed;
            if (autoTimer > 1.35) {
                autoTimer = 0;
                let pick = plots.find(p => p.hazard > 0 && p.hazardAge > 4.0)
                    || plots.find(p => p.type > 0 && p.hazard === 0 && p.growth >= 1.0)
                    || plots.find(p => p.type === 0)
                    || plots.find(p => p.hazard === 0);
                if (pick) interactWithPlot(pick, false);
            }
        }

        // Smoothly hop Bear & Bunny to their garden target
        bear.x += (bear.tx - bear.x) * Math.min(1, dt * 4.5);
        bear.y += (bear.ty - bear.y) * Math.min(1, dt * 4.5);
        bunny.x += (bunny.tx - bunny.x) * Math.min(1, dt * 4.5);
        bunny.y += (bunny.ty - bunny.y) * Math.min(1, dt * 4.5);

        const blinkA = Math.sin(game.time * 0.85) > 0.97 ? 1.0 : 0.0;
        const blinkB = Math.sin(game.time * 0.85 + 1.5) > 0.97 ? 1.0 : 0.0;

        // --- Pass 1: Garden Scene + Crops + Bear & Bunny ---
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.disable(gl.BLEND);
        gl.useProgram(renderProg);
        gl.bindVertexArray(quadVao);
        gl.uniform2f(renderLoc.uRes, canvas.width, canvas.height);
        gl.uniform1f(renderLoc.uTime, game.time);
        gl.uniform1f(renderLoc.uJoy, game.joyTimer);
        gl.uniform1f(renderLoc.uLevel, game.levelIdx);
        gl.uniform4f(renderLoc.uBear, bear.x, bear.y, 1.0, blinkA);
        gl.uniform4f(renderLoc.uBunny, bunny.x, bunny.y, 1.0, blinkB);
        gl.uniform4fv(renderLoc.uPlots, plotUniform);
        gl.uniform1fv(renderLoc.uWaterBoost, waterUniform);
        gl.uniform1fv(renderLoc.uHazards, hazardUniform);
        gl.uniform1fv(renderLoc.uHazardHp, hazardHpUniform);
        gl.uniform4fv(renderLoc.uMeteors, meteorUniform);
        gl.uniform1f(renderLoc.uStorm, game.stormIntensity);
        gl.uniform3fv(renderLoc.uFwGlowPos, game.fwGlowPos);
        gl.uniform3fv(renderLoc.uFwGlowCol, game.fwGlowCol);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        // --- Pass 2: 3D Drone Light Show ---
        const aliveDrones = updateDrones(dt);
        if (aliveDrones > 0) {
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            gl.useProgram(droneProg);
            gl.uniform1f(droneLoc.uDpr, dpr);
            gl.uniform1f(droneLoc.uTime, game.time);
            gl.bindVertexArray(droneVao);
            gl.bindBuffer(gl.ARRAY_BUFFER, droneVbo);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, droneGpu);
            gl.drawArrays(gl.POINTS, 0, aliveDrones);
            gl.disable(gl.BLEND);
        }

        // --- Pass 3: Pastel & Conan Fireworks ---
        const aliveFw = updateFireworks(dt);
        if (aliveFw > 0) {
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            gl.useProgram(fwProg);
            gl.uniform1f(fwLoc.uDpr, dpr);
            gl.uniform1f(fwLoc.uTime, game.time);
            gl.bindVertexArray(fwVao);
            gl.bindBuffer(gl.ARRAY_BUFFER, fwVbo);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, fw.gpu.subarray(0, aliveFw * 7));
            gl.drawArrays(gl.POINTS, 0, aliveFw);
            gl.disable(gl.BLEND);
        }

        // --- Pass 4: Water Droplets & Harvest Hearts/Stars ---
        const aliveP = updateParticles(dt);
        if (aliveP > 0) {
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            gl.useProgram(particleProg);
            gl.uniform1f(particleLoc.uDpr, dpr);
            gl.bindVertexArray(pVao);
            gl.bindBuffer(gl.ARRAY_BUFFER, pVbo);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, pPool.gpu.subarray(0, aliveP * 5));
            gl.drawArrays(gl.POINTS, 0, aliveP);
            gl.disable(gl.BLEND);
        }

        hudTimer += dt;
        if (hudTimer >= 0.1) {
            hudTimer = 0;
            elScore.textContent = String(game.score);
            elHarvest.textContent = game.harvested + " 顆";
            elRescue.textContent = game.rescued + " 次";
            elGifts.textContent = game.gifts + " 張";
            elLevel.textContent = LEVELS[game.levelIdx].title;
            const curReq = LEVELS[game.levelIdx].score;
            const nextReq = LEVELS[Math.min(LEVELS.length - 1, game.levelIdx + 1)].score;
            const pct = game.levelIdx === LEVELS.length - 1
                ? 100
                : Math.min(100, Math.round(((game.score - curReq) / Math.max(1, nextReq - curReq)) * 100));
            elBar.style.width = pct + "%";
        }

        requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
})();
