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
    const elTemp = document.getElementById("val-temp");
    const elMelted = document.getElementById("val-melted");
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
    const btnReset = document.getElementById("btn-reset");
    const btnCollapse = document.getElementById("btn-collapse");
    const controlsPanel = document.getElementById("controls-panel");
    const elTitleText = document.querySelector(".title span:first-child");

    // --- 1/1 Wedding Anniversary Detection (supports ?anniversary=1 preview) ---
    const nowDate = new Date();
    const params = new URLSearchParams(window.location.search);
    const isAnniversary = (nowDate.getMonth() === 0 && nowDate.getDate() === 1) || params.get("anniversary") === "1";
    const daysToAnniv = (nowDate.getMonth() === 11 && nowDate.getDate() >= 20) ? (32 - nowDate.getDate()) : 0;

    if (isAnniversary && elTitleText) {
        elTitleText.textContent = "1/1 結婚紀念日 ♥ 美林";
    }

    const LEVELS = [
        {
            score: 0,
            title: isAnniversary ? "Lv.1 紀念日快樂" : "Lv.1 微涼搓手",
            note: isAnniversary
                ? "1/1 結婚紀念日快樂，美林！謝謝你嫁給我，今年也要一直貼貼 ♥"
                : (daysToAnniv > 0
                    ? `再過 ${daysToAnniv} 天就是 1/1 結婚紀念日囉，先幫美林搓暖手心 ♥`
                    : "美林，來回摩擦生熱，搓開冰霜小物就能放煙火跟無人機給你看 ♥")
        },
        { score: 160, title: "Lv.2 手心升溫", note: "美林手冰冰的嗎？來，老公幫你慢慢搓熱～" },
        { score: 420, title: "Lv.3 暖意融冰", note: "從 1/1 開始的每一天，都想把美林捧在手心搓暖" },
        { score: 780, title: "Lv.4 熱情貼貼", note: "越搓越暖和，不管過幾個 1/1 都最愛跟美林貼貼" },
        { score: 1250, title: "Lv.5 專屬暖爐", note: "解鎖老公 24H 專屬暖爐！陪美林看一輩子的 1/1 煙火 ♥" }
    ];

    const ITEM_WORDS = {
        1: ["搓暖愛心 ♥", "熱呼呼貼貼", "心動融化"],
        2: ["搓亮星星 ★", "暖心許願 ★", "星光融冰"],
        3: ["搓開小花 ✿", "暖陽花開 ✿", "溫柔綻放"],
        4: ["暖暖晚安 ☾", "月光升溫 ☾", "好夢融冰"]
    };

    const VOUCHERS = [
        "搓開彩蛋券：1/1 紀念日大餐老公全包 ♥",
        "搓開彩蛋券：老公肩頸按摩 10 分鐘",
        "搓開彩蛋券：隨時指定宵夜點餐一次",
        "搓開彩蛋券：專屬暖手寶 24 小時服務",
        "搓開彩蛋券：無條件抱緊撒嬌特權",
        "搓開彩蛋券：週末睡到自然醒 + 早餐"
    ];

    const EXTRA_NOTES = [
        "美林手冰冰的時候，直接伸進我口袋搓熱吧",
        "謝謝你在 1/1 成為我的老婆，餘生請多指教 ♥",
        "美林是最可愛的老婆，沒有之一",
        "累的時候就過來貼貼摩擦充電吧～",
        "美林想看煙火與無人機，隨時都能放給你看 ♥"
    ];

    const game = {
        speed: parseFloat(ctrlSpeed.value),
        autoPlay: true,
        droneShow: true,
        audioEnabled: false,
        score: 0,
        melted: 0,
        gifts: 0,
        combo: 0,
        comboTimer: 0.0,
        joyTimer: 0.0,
        levelIdx: 0,
        warmth: 0.18,
        frictionHeat: 0.0,
        time: 0.0,
        animTime: 0.0,
        noteCooldown: 0.0,
        popRing: [0.5, 0.5, 1.0, 0.0],
        fwGlowPos: [0.5, 0.7, 0.0],    // xy = last burst UV, z = intensity
        fwGlowCol: [0.90, 0.68, 0.72]  // rgb = soft pastel sky reflection tint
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

    // --- Soft Friction Rustle + Music-Box + Gentle Distant Firework Audio ---
    const audio = {
        ctx: null,
        rubGain: null,
        rubFilter: null,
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

            const src = this.ctx.createBufferSource();
            src.buffer = buf;
            src.loop = true;

            this.rubFilter = this.ctx.createBiquadFilter();
            this.rubFilter.type = "bandpass";
            this.rubFilter.frequency.value = 340;
            this.rubFilter.Q.value = 1.2;

            this.rubGain = this.ctx.createGain();
            this.rubGain.gain.value = 0.0;

            src.connect(this.rubFilter);
            this.rubFilter.connect(this.rubGain);
            this.rubGain.connect(this.ctx.destination);
            src.start();
        },
        updateRub(intensity) {
            if (!this.ctx || !this.rubGain) return;
            const now = this.ctx.currentTime;
            if (!game.audioEnabled) {
                this.rubGain.gain.setTargetAtTime(0.0, now, 0.05);
                return;
            }
            if (this.ctx.state === "suspended") this.ctx.resume();
            this.rubGain.gain.setTargetAtTime(Math.min(0.15, intensity * 0.14), now, 0.05);
            this.rubFilter.frequency.setTargetAtTime(240 + intensity * 360, now, 0.06);
        },
        playNote(freq, delay, vol) {
            if (!this.ctx || !game.audioEnabled) return;
            const now = this.ctx.currentTime + delay;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, now);
            gain.gain.setValueAtTime(0.0008, now);
            gain.gain.exponentialRampToValueAtTime(vol, now + 0.025);
            gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.55);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.58);
        },
        chimeItem(combo, isSpecial) {
            if (!this.ctx || !game.audioEnabled) return;
            if (this.ctx.state === "suspended") this.ctx.resume();
            const idx = Math.min(this.scale.length - 1, Math.max(0, combo - 1));
            const base = this.scale[idx];
            this.playNote(base, 0.0, 0.040);
            if (isSpecial) {
                this.playNote(base * 1.25, 0.10, 0.036);
                this.playNote(base * 1.5, 0.20, 0.034);
            } else if (combo >= 2) {
                this.playNote(base * 1.25, 0.09, 0.026);
            }
        },
        // Gentle muffled distant firework bloom sound
        fireworkBloom() {
            if (!this.ctx || !game.audioEnabled || !this.noiseBuf) return;
            if (this.ctx.state === "suspended") this.ctx.resume();
            const now = this.ctx.currentTime;
            const src = this.ctx.createBufferSource();
            src.buffer = this.noiseBuf;

            const filt = this.ctx.createBiquadFilter();
            filt.type = "lowpass";
            filt.frequency.setValueAtTime(420, now);
            filt.frequency.exponentialRampToValueAtTime(110, now + 0.55);

            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.085, now + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.60);

            src.connect(filt);
            filt.connect(gain);
            gain.connect(this.ctx.destination);
            src.start(now, Math.random() * 0.8, 0.65);
        }
    };

    btnAudio.addEventListener("click", () => {
        game.audioEnabled = !game.audioEnabled;
        if (game.audioEnabled) {
            audio.init();
            audio.chimeItem(1, false);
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

    // --- Pass 1: Friction Thermal Diffusion Field ---
    const SIM_FS = `#version 300 es
    precision highp float;

    in vec2 vUv;
    out vec4 outState;

    uniform sampler2D uPrev;
    uniform vec2 uTexel;
    uniform float uDt;
    uniform float uAspect;
    uniform vec4 uRubPos;
    uniform float uRubHeat;
    uniform vec3 uBurstPos;

    float distToSegment(vec2 p, vec2 a, vec2 b, vec2 scale) {
        vec2 pa = (p - a) * scale;
        vec2 ba = (b - a) * scale;
        float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
        return length(pa - ba * h);
    }

    void main() {
        vec4 c = texture(uPrev, vUv);
        vec4 l = texture(uPrev, vUv - vec2(uTexel.x, 0.0));
        vec4 r = texture(uPrev, vUv + vec2(uTexel.x, 0.0));
        vec4 d = texture(uPrev, vUv - vec2(0.0, uTexel.y));
        vec4 u = texture(uPrev, vUv + vec2(0.0, uTexel.y));

        float lap = (l.r + r.r + d.r + u.r - 4.0 * c.r);
        float heat = c.r + lap * 0.23;
        heat = max(0.0, heat - heat * 0.16 * uDt);

        vec2 scale = vec2(uAspect, 1.0);
        if (uRubHeat > 0.001) {
            float dist = distToSegment(vUv, uRubPos.zw, uRubPos.xy, scale);
            heat += uRubHeat * exp(-(dist * dist) / 0.0085);
        }

        if (uBurstPos.z > 0.001) {
            float db = length((vUv - uBurstPos.xy) * scale);
            heat += uBurstPos.z * exp(-(db * db) / 0.014);
        }

        outState = vec4(clamp(heat, 0.0, 1.0), 0.0, 0.0, 1.0);
    }`;

    // --- Pass 2: Frosted Canvas Melted by Friction + Plushies + Frosted Items ---
    const RENDER_FS = `#version 300 es
    precision highp float;

    in vec2 vUv;
    out vec4 fragColor;

    uniform sampler2D uWarmth;
    uniform vec2 uRes;
    uniform float uTime;
    uniform float uFriction;
    uniform float uJoy;
    uniform vec4 uBear;
    uniform vec4 uBunny;
    uniform vec4 uItems[6];
    uniform vec4 uPopRing;
    uniform vec3 uFwGlowPos; // xy = burst UV, z = soft intensity
    uniform vec3 uFwGlowCol; // rgb = soft pastel reflection color
    uniform float uLevel;    // 0..4 level-up accessories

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

    float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 3; i++) {
            v += a * noise(p);
            p *= 2.05;
            a *= 0.5;
        }
        return v;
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

    float sdHeart(vec2 p) {
        p.x = abs(p.x);
        p.y = p.y + 0.35;
        if (p.y + p.x > 1.0) {
            return sqrt(dot(p - vec2(0.25, 0.75), p - vec2(0.25, 0.75))) - sqrt(2.0) / 4.0;
        }
        return sqrt(min(
            dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)),
            dot(p - 0.5 * max(p.x + p.y, 0.0), p - 0.5 * max(p.x + p.y, 0.0))
        )) * sign(p.x - p.y);
    }

    float sdStar5(vec2 p, float r, float rf) {
        const vec2 k1 = vec2(0.809016994375, -0.587785252292);
        const vec2 k2 = vec2(-k1.x, k1.y);
        p.x = abs(p.x);
        p -= 2.0 * max(dot(k1, p), 0.0) * k1;
        p -= 2.0 * max(dot(k2, p), 0.0) * k2;
        p.x = abs(p.x);
        p.y -= r;
        vec2 ba = rf * vec2(-k1.y, k1.x) - vec2(0.0, 1.0);
        float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r);
        return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
    }

    float sdFlower(vec2 p) {
        float ang = atan(p.y, p.x);
        return length(p) - (0.55 + 0.24 * cos(ang * 5.0));
    }

    float sdMoon(vec2 p) {
        float d1 = length(p) - 0.68;
        float d2 = length(p - vec2(0.28, 0.14)) - 0.56;
        return max(d1, -d2);
    }

    vec3 drawFace(vec3 col, vec2 local, float happy, float blink, vec3 cheekCol) {
        float cheekL = exp(-dot(local - vec2(-0.032, -0.008), local - vec2(-0.032, -0.008)) * 4200.0);
        float cheekR = exp(-dot(local - vec2( 0.032, -0.008), local - vec2( 0.032, -0.008)) * 4200.0);
        col = mix(col, cheekCol, clamp((cheekL + cheekR) * (0.35 + happy * 0.52), 0.0, 0.80));

        vec3 ink = vec3(0.24, 0.17, 0.19);
        float eyeMask = 0.0;

        if (happy > 0.28 || blink > 0.5) {
            for (int s = -1; s <= 1; s += 2) {
                vec2 e = local - vec2(float(s) * 0.022, 0.006);
                float arc = abs(length(e - vec2(0.0, -0.006)) - 0.011);
                float topOnly = step(-0.002, e.y);
                eyeMask = max(eyeMask, smoothstep(0.0038, 0.0012, arc) * topOnly);
            }
        } else {
            float eL = smoothstep(0.0068, 0.0042, length(local - vec2(-0.022, 0.007)));
            float eR = smoothstep(0.0068, 0.0042, length(local - vec2( 0.022, 0.007)));
            eyeMask = max(eL, eR);
        }

        vec2 m = local - vec2(0.0, -0.004);
        float smileArc = abs(length(m - vec2(0.0, 0.008)) - 0.011);
        float smileMask = smoothstep(0.0032, 0.0010, smileArc) * step(m.y, 0.003);

        col = mix(col, ink, max(eyeMask, smileMask) * 0.88);
        return col;
    }

    void main() {
        vec2 aspect = vec2(uRes.x / max(uRes.y, 1.0), 1.0);
        vec2 p = vUv * aspect;

        float frostTex = fbm(p * 8.5);
        float paper = noise(p * 110.0) * 0.016;
        vec3 coldFrost = vec3(0.165, 0.185, 0.235) + frostTex * 0.050 + paper;
        vec3 warmCozy = vec3(0.275, 0.185, 0.215) + paper;

        float w = texture(uWarmth, vUv).r;
        vec3 col = mix(coldFrost, warmCozy, smoothstep(0.04, 0.35, w));
        col = mix(col, vec3(0.55, 0.34, 0.36), smoothstep(0.28, 0.90, w) * 0.70);

        // Soft ambient firework sky reflection across the frosted clouds
        if (uFwGlowPos.z > 0.005) {
            vec2 fc = uFwGlowPos.xy * aspect;
            float fDist = length(p - fc);
            float skyGlow = exp(-fDist * fDist * 4.2) * uFwGlowPos.z;
            col += uFwGlowCol * skyGlow * (0.14 + frostTex * 0.10);
        }

        if (uPopRing.z < 0.99) {
            vec2 pc = uPopRing.xy * aspect;
            float dist = length(p - pc);
            float rad = 0.03 + uPopRing.z * (uPopRing.w > 4.5 ? 0.22 : 0.15);
            float fade = (1.0 - uPopRing.z) * (1.0 - uPopRing.z);
            float ring = exp(-pow((dist - rad) * 40.0, 2.0)) * fade;
            vec3 ringCol = vec3(0.80, 0.56, 0.62);
            if (uPopRing.w > 4.5) ringCol = vec3(0.84, 0.70, 0.54);
            else if (uPopRing.w > 3.5) ringCol = vec3(0.72, 0.70, 0.84);
            else if (uPopRing.w > 2.5) ringCol = vec3(0.82, 0.66, 0.72);
            else if (uPopRing.w > 1.5) ringCol = vec3(0.84, 0.76, 0.58);
            col = mix(col, ringCol, ring * 0.52);
        }

        // Portrait-aware scale so characters & items have plenty of room on phones
        float mob = clamp(uRes.x / max(uRes.y, 1.0), 0.62, 1.0);

        // --- Frosted Collectibles ---
        for (int i = 0; i < 6; i++) {
            vec4 it = uItems[i];
            if (it.z < 0.5) continue;
            vec2 ic = it.xy * aspect;
            float melt = clamp(it.w, 0.0, 1.0);
            float r = 0.042 * mob * (1.0 + melt * 0.10 + 0.025 * sin(uTime * 2.2 + float(i)));

            float dBubble = length(p - ic) - r;
            float fill = smoothstep(0.006, -0.004, dBubble);
            float rim = smoothstep(0.008, 0.0, abs(dBubble));
            vec2 q = (p - ic) / (r * 0.76);

            vec3 iconCol = vec3(0.84, 0.58, 0.64);
            float iconMask = 0.0;

            if (it.z < 1.5) {
                iconMask = smoothstep(0.10, -0.06, sdHeart(q * 1.25));
            } else if (it.z < 2.5) {
                iconCol = vec3(0.88, 0.80, 0.60);
                iconMask = smoothstep(0.08, -0.04, sdStar5(q, 0.72, 0.48));
            } else if (it.z < 3.5) {
                iconCol = vec3(0.88, 0.70, 0.76);
                iconMask = smoothstep(0.08, -0.04, sdFlower(q));
                iconCol = mix(iconCol, vec3(0.88, 0.78, 0.58), smoothstep(0.24, 0.14, length(q)));
            } else if (it.z < 4.5) {
                iconCol = vec3(0.84, 0.80, 0.68);
                iconMask = smoothstep(0.08, -0.04, sdMoon(q));
            } else {
                float dBox = sdBox(q, vec2(0.48, 0.44)) - 0.08;
                iconMask = smoothstep(0.07, -0.03, dBox);
                float ribbon = max(smoothstep(0.14, 0.08, abs(q.x)), smoothstep(0.14, 0.08, abs(q.y)));
                iconCol = mix(vec3(0.86, 0.72, 0.58), vec3(0.82, 0.48, 0.54), ribbon);
            }

            vec3 shellCol = mix(vec3(0.38, 0.43, 0.52), vec3(0.62, 0.42, 0.46), melt);
            vec3 shownIcon = mix(mix(iconCol, vec3(0.62, 0.67, 0.74), 0.55), iconCol, melt);

            col = mix(col, shellCol, fill * (0.62 - melt * 0.22));
            col = mix(col, shownIcon, iconMask * (0.48 + melt * 0.45));
            col = mix(col, mix(vec3(0.62, 0.68, 0.78), vec3(0.86, 0.68, 0.64), melt), rim * 0.55);

            if (melt > 0.03) {
                vec2 rp = p - ic;
                float ang = fract(atan(rp.y, rp.x) / 6.2831853 + 0.25);
                float arcDist = abs(length(rp) - (r + 0.008));
                float arcMask = smoothstep(0.0045, 0.0015, arcDist) * step(ang, melt);
                col = mix(col, vec3(0.86, 0.64, 0.58), arcMask * 0.85);
            }
        }

        // --- Cute Rubbing Plushies ---
        float happyLevel = max(uFriction, uJoy);
        float hopOffset = sin(uJoy * 3.14159) * 0.015;

        vec2 cBear = (uBear.xy + vec2(0.0, hopOffset)) * aspect;
        vec2 cBunny = (uBunny.xy + vec2(0.0, hopOffset)) * aspect;

        float rubVib = uFriction * 0.075 * sin(uTime * 11.0);
        float sqA = 1.0 + rubVib;
        float sqB = 1.0 - rubVib;

        vec2 lb = (p - cBear) / mob;
        float bearBody = sdEllipse(lb, vec2(0.0), vec2(0.072 * sqA, 0.066 / sqA));
        float bearEarL = sdCircle(lb, vec2(-0.048, 0.052), 0.023);
        float bearEarR = sdCircle(lb, vec2( 0.048, 0.052), 0.023);
        float dBear = smin(bearBody, min(bearEarL, bearEarR), 0.012) * mob;

        vec2 lr = (p - cBunny) / mob;
        float bunnyBody = sdEllipse(lr, vec2(0.0), vec2(0.068 * sqB, 0.064 / sqB));
        float bunnyEarL = sdEllipse(lr, vec2(-0.026, 0.072), vec2(0.017, 0.040));
        float bunnyEarR = sdEllipse(lr, vec2( 0.026, 0.072), vec2(0.017, 0.040));
        float dBunny = smin(bunnyBody, min(bunnyEarL, bunnyEarR), 0.010) * mob;

        float dUnion = smin(dBear, dBunny, 0.036);
        float softAura = exp(-max(dUnion, 0.0) * 12.0) * (0.06 + uFriction * 0.24);
        col += vec3(0.68, 0.40, 0.40) * softAura;

        // Lv.4+ Gentle glowing warmth ribbon connecting Bear & Bunny when close
        if (uLevel >= 3.0) {
            vec2 pa = p - cBear;
            vec2 ba = cBunny - cBear;
            float hRib = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
            float dRib = length(pa - ba * hRib);
            float ribMask = smoothstep(0.014 * mob, 0.003 * mob, dRib) * smoothstep(0.32, 0.14, length(ba));
            col = mix(col, vec3(0.90, 0.72, 0.68), ribMask * 0.38);
        }

        // Firework top-rim reflection color on plushies
        vec3 fwRimCol = uFwGlowCol * uFwGlowPos.z * 0.24;

        float bearMask = smoothstep(0.005, -0.003, dBear);
        if (bearMask > 0.001) {
            float shade = clamp(0.75 + lb.y * 2.8 - lb.x * 1.2, 0.65, 1.05);
            vec3 bearCol = vec3(0.78, 0.58, 0.50) * shade;
            float belly = smoothstep(0.038, 0.012, length(lb - vec2(0.0, -0.022)));
            bearCol = mix(bearCol, vec3(0.86, 0.72, 0.64), belly * 0.45);
            // Soft firework ambient reflection on top of Bear's head
            bearCol += fwRimCol * smoothstep(-0.01, 0.06, lb.y);
            // Lv.2+ Cozy knitted pastel scarf
            if (uLevel >= 1.0) {
                float scarfBand = smoothstep(0.014, 0.007, abs(lb.y + 0.038)) * smoothstep(0.062, 0.048, abs(lb.x));
                float scarfTail = smoothstep(0.010, 0.004, abs(lb.x - 0.022)) * step(lb.y, -0.034) * step(-0.064, lb.y);
                bearCol = mix(bearCol, vec3(0.76, 0.42, 0.48), max(scarfBand, scarfTail) * 0.88);
            }
            bearCol = drawFace(bearCol, lb, happyLevel, uBear.w, vec3(0.86, 0.52, 0.54));
            col = mix(col, bearCol, bearMask);
        }

        // Lv.4+ Tiny champagne-gold crown on Bear
        if (uLevel >= 3.0) {
            vec2 cr = lb - vec2(0.0, 0.072);
            float baseC = sdBox(cr, vec2(0.022, 0.010));
            float p1 = sdCircle(cr, vec2(-0.016, 0.012), 0.007);
            float p2 = sdCircle(cr, vec2( 0.000, 0.016), 0.008);
            float p3 = sdCircle(cr, vec2( 0.016, 0.012), 0.007);
            float dCrown = min(baseC, min(p1, min(p2, p3)));
            col = mix(col, vec3(0.90, 0.78, 0.56), smoothstep(0.004, -0.002, dCrown));
        }

        float bunnyMask = smoothstep(0.005, -0.003, dBunny);
        if (bunnyMask > 0.001) {
            float shade = clamp(0.76 + lr.y * 2.8 + lr.x * 1.2, 0.65, 1.05);
            vec3 bunnyCol = vec3(0.84, 0.66, 0.70) * shade;
            float belly = smoothstep(0.036, 0.012, length(lr - vec2(0.0, -0.020)));
            bunnyCol = mix(bunnyCol, vec3(0.90, 0.79, 0.81), belly * 0.45);
            // Soft firework ambient reflection on top of Bunny's head
            bunnyCol += fwRimCol * smoothstep(-0.01, 0.06, lr.y);
            // Lv.2+ Cozy butter-cream scarf
            if (uLevel >= 1.0) {
                float scarfBand = smoothstep(0.014, 0.007, abs(lr.y + 0.036)) * smoothstep(0.058, 0.045, abs(lr.x));
                float scarfTail = smoothstep(0.010, 0.004, abs(lr.x + 0.020)) * step(lr.y, -0.032) * step(-0.062, lr.y);
                bunnyCol = mix(bunnyCol, vec3(0.88, 0.76, 0.62), max(scarfBand, scarfTail) * 0.88);
            }
            bunnyCol = drawFace(bunnyCol, lr, happyLevel, uBunny.w, vec3(0.88, 0.50, 0.58));
            col = mix(col, bunnyCol, bunnyMask);
        }

        // Lv.4+ Cute sakura ribbon bow on Bunny's ear
        if (uLevel >= 3.0) {
            vec2 bw = lr - vec2(0.026, 0.058);
            float bowL = sdEllipse(bw, vec2(-0.013, 0.0), vec2(0.014, 0.009));
            float bowR = sdEllipse(bw, vec2( 0.013, 0.0), vec2(0.014, 0.009));
            float bowC = sdCircle(bw, vec2(0.0), 0.006);
            float dBow = min(bowC, min(bowL, bowR));
            col = mix(col, vec3(0.88, 0.54, 0.64), smoothstep(0.004, -0.002, dBow));
        }

        float contactSeam = exp(-abs(dBear - dBunny) * 28.0) * exp(-max(dBear, dBunny) * 22.0);
        col = mix(col, vec3(0.88, 0.68, 0.58), clamp(contactSeam * uFriction * 0.75, 0.0, 0.65));

        float edge = length((vUv - 0.5) * vec2(1.25, 1.15));
        col *= 1.0 - smoothstep(0.65, 1.35, edge) * 0.20;

        fragColor = vec4(clamp(col, 0.0, 0.88), 1.0);
    }`;

    // --- Pass 3: Soft Pastel Collectible Particles ---
    const PARTICLE_VS = `#version 300 es
    precision highp float;

    layout(location = 0) in vec2 aPos;
    layout(location = 1) in float aLife;
    layout(location = 2) in float aSize;
    layout(location = 3) in float aKind;

    uniform float uDpr;
    out float vLife;
    out float vKind;

    void main() {
        gl_Position = vec4(aPos * 2.0 - 1.0, 0.0, 1.0);
        float pop = smoothstep(0.0, 0.20, 1.0 - aLife) * smoothstep(0.0, 0.30, aLife);
        gl_PointSize = aSize * uDpr * (0.45 + 0.55 * pop);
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
        if (p.y + p.x > 1.0) {
            return sqrt(dot(p - vec2(0.25, 0.75), p - vec2(0.25, 0.75))) - sqrt(2.0) / 4.0;
        }
        return sqrt(min(
            dot(p - vec2(0.0, 1.0), p - vec2(0.0, 1.0)),
            dot(p - 0.5 * max(p.x + p.y, 0.0), p - 0.5 * max(p.x + p.y, 0.0))
        )) * sign(p.x - p.y);
    }

    void main() {
        vec2 uv = (gl_PointCoord - 0.5) * 2.2;
        float fade = smoothstep(0.0, 0.24, vLife) * smoothstep(1.0, 0.80, vLife);

        if (vKind > 3.5) {
            float ang = atan(uv.y, uv.x);
            float rad = length(uv);
            float mask = smoothstep(0.82, 0.62, rad - 0.20 * cos(ang * 5.0));
            if (mask < 0.01) discard;
            vec3 col = mix(vec3(0.86, 0.70, 0.76), vec3(0.88, 0.80, 0.62), smoothstep(0.32, 0.14, rad));
            fragColor = vec4(col, mask * fade * 0.64);
        } else if (vKind > 2.5) {
            float rad = length(uv);
            float puff = smoothstep(0.95, 0.25, rad);
            if (puff < 0.01) discard;
            fragColor = vec4(0.84, 0.74, 0.72, puff * fade * 0.36);
        } else if (vKind > 1.5) {
            float d = sdHeart(uv * 0.95);
            float mask = smoothstep(0.14, -0.08, d);
            if (mask < 0.01) discard;
            fragColor = vec4(0.85, 0.57, 0.63, mask * fade * 0.64);
        } else if (vKind > 0.5) {
            vec2 q = vec2(uv.x * 1.45, uv.y * 0.95);
            float mask = smoothstep(0.82, 0.55, length(q));
            if (mask < 0.01) discard;
            fragColor = vec4(0.88, 0.68, 0.72, mask * fade * 0.55);
        } else {
            vec2 a = abs(uv);
            float mask = smoothstep(0.95, 0.52, pow(a.x, 0.65) + pow(a.y, 0.65));
            if (mask < 0.01) discard;
            fragColor = vec4(0.88, 0.78, 0.62, mask * fade * 0.60);
        }
    }`;

    // --- Pass 4: Soft Eye-Friendly Pastel Fireworks Shader ---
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
        // Gentle starlight shimmer as firework fades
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

        // Silky soft circular glow (capped brightness, zero harsh glare)
        float core = exp(-r2 * 18.0);
        float halo = exp(-r2 * 5.2) * 0.45;
        float alpha = (core + halo) * smoothstep(0.0, 0.35, vLife) * vTwinkle * 0.78;
        vec3 col = mix(vColor, vec3(0.95, 0.90, 0.86), core * 0.28);
        fragColor = vec4(col, clamp(alpha, 0.0, 0.85));
    }`;

    // --- Pass 5: Crisp Soft-LED Drone Shader (clearly visible without harsh glare) ---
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

    const simProg = createProgram(QUAD_VS, SIM_FS);
    const renderProg = createProgram(QUAD_VS, RENDER_FS);
    const particleProg = createProgram(PARTICLE_VS, PARTICLE_FS);
    const fwProg = createProgram(FW_VS, FW_FS);
    const droneProg = createProgram(FW_VS, DRONE_FS);

    const simLoc = {
        uPrev: gl.getUniformLocation(simProg, "uPrev"),
        uTexel: gl.getUniformLocation(simProg, "uTexel"),
        uDt: gl.getUniformLocation(simProg, "uDt"),
        uAspect: gl.getUniformLocation(simProg, "uAspect"),
        uRubPos: gl.getUniformLocation(simProg, "uRubPos"),
        uRubHeat: gl.getUniformLocation(simProg, "uRubHeat"),
        uBurstPos: gl.getUniformLocation(simProg, "uBurstPos")
    };

    const renderLoc = {
        uWarmth: gl.getUniformLocation(renderProg, "uWarmth"),
        uRes: gl.getUniformLocation(renderProg, "uRes"),
        uTime: gl.getUniformLocation(renderProg, "uTime"),
        uFriction: gl.getUniformLocation(renderProg, "uFriction"),
        uJoy: gl.getUniformLocation(renderProg, "uJoy"),
        uBear: gl.getUniformLocation(renderProg, "uBear"),
        uBunny: gl.getUniformLocation(renderProg, "uBunny"),
        uItems: gl.getUniformLocation(renderProg, "uItems"),
        uPopRing: gl.getUniformLocation(renderProg, "uPopRing"),
        uFwGlowPos: gl.getUniformLocation(renderProg, "uFwGlowPos"),
        uFwGlowCol: gl.getUniformLocation(renderProg, "uFwGlowCol"),
        uLevel: gl.getUniformLocation(renderProg, "uLevel")
    };

    const particleLoc = { uDpr: gl.getUniformLocation(particleProg, "uDpr") };
    const fwLoc = {
        uDpr: gl.getUniformLocation(fwProg, "uDpr"),
        uTime: gl.getUniformLocation(fwProg, "uTime")
    };
    const droneLoc = {
        uDpr: gl.getUniformLocation(droneProg, "uDpr"),
        uTime: gl.getUniformLocation(droneProg, "uTime")
    };

    let simW = 384;
    let simH = 384;
    let fbos = [null, null];
    let pingIdx = 0;

    function createTarget(w, h) {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

        const fbo = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        return { fbo, tex };
    }

    function clearWarmth() {
        for (let i = 0; i < 2; i++) {
            if (!fbos[i]) continue;
            gl.bindFramebuffer(gl.FRAMEBUFFER, fbos[i].fbo);
            gl.clearColor(0, 0, 0, 1);
            gl.clear(gl.COLOR_BUFFER_BIT);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
        canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
        if (!fbos[0]) {
            fbos[0] = createTarget(simW, simH);
            fbos[1] = createTarget(simW, simH);
        }
    }
    window.addEventListener("resize", resize);
    resize();

    const quadVao = gl.createVertexArray();

    const bear = { x: 0.45, y: 0.50, px: 0.45, py: 0.50 };
    const bunny = { x: 0.55, y: 0.50, px: 0.55, py: 0.50 };

    // --- Frosted Collectibles ---
    const MAX_ITEMS = 6;
    const items = [];
    const itemUniformData = new Float32Array(MAX_ITEMS * 4);
    const TYPE_POOL = [2, 3, 4, 1, 5, 3, 2, 4, 1, 5];
    let spawnSeq = 0;

    function spawnItem(index) {
        const type = TYPE_POOL[(spawnSeq++ + Math.floor(Math.random() * 2)) % TYPE_POOL.length];
        const angle = (index / MAX_ITEMS) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
        const radX = 0.16 + Math.random() * 0.18;
        const radY = 0.14 + Math.random() * 0.18;
        items[index] = {
            x: Math.max(0.14, Math.min(0.86, 0.5 + Math.cos(angle) * radX)),
            y: Math.max(0.20, Math.min(0.80, 0.5 + Math.sin(angle) * radY)),
            vx: (Math.random() - 0.5) * 0.010,
            vy: (Math.random() - 0.5) * 0.010,
            type,
            melt: 0.0
        };
    }
    for (let i = 0; i < MAX_ITEMS; i++) spawnItem(i);

    // --- Pass 3 Particle Pool (Steam, Flowers, Stars, Petals, Hearts) ---
    const MAX_P = 320;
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
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 20, 12);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 20, 16);
    gl.bindVertexArray(null);

    function emitBouquet(x, y, count, spreadScale, preferredKind) {
        const aspect = canvas.width / Math.max(1, canvas.height);
        for (let i = 0; i < count; i++) {
            const idx = pPool.cursor;
            pPool.cursor = (pPool.cursor + 1) % MAX_P;

            const kind = (preferredKind !== undefined && Math.random() < 0.6)
                ? preferredKind
                : Math.floor(Math.random() * 5);

            const angle = Math.random() * Math.PI * 2;
            const spd = (0.025 + Math.random() * 0.07) * spreadScale;

            pPool.x[idx] = x + (Math.random() - 0.5) * 0.03;
            pPool.y[idx] = y + (Math.random() - 0.5) * 0.03;
            pPool.vx[idx] = Math.cos(angle) * spd / aspect;
            pPool.vy[idx] = Math.sin(angle) * spd * 0.65 + 0.045;
            pPool.life[idx] = 0.90 + Math.random() * 0.15;
            pPool.size[idx] = 10 + Math.random() * 10;
            pPool.kind[idx] = kind;
        }
    }

    function updateParticles(dt) {
        let n = 0;
        const simDt = dt * Math.max(0.35, game.speed);
        for (let i = 0; i < MAX_P; i++) {
            if (pPool.life[i] <= 0) continue;
            pPool.life[i] -= simDt * 0.45;
            if (pPool.life[i] <= 0) continue;
            pPool.vx[i] *= Math.pow(0.45, simDt);
            pPool.x[i] += (pPool.vx[i] + Math.sin(game.animTime * 2.2 + i) * 0.014) * simDt;
            pPool.y[i] += pPool.vy[i] * simDt;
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

    // --- Pass 4: Pastel Fireworks System (Rockets + Chrysanthemum / Dual-Ring / Willow / Heart) ---
    const FW_PALETTES = [
        [[0.90, 0.64, 0.68], [0.92, 0.80, 0.64]], // Sakura Rose & Champagne Gold
        [[0.78, 0.74, 0.90], [0.90, 0.70, 0.66]], // Lavender Mist & Warm Peach
        [[0.92, 0.78, 0.58], [0.88, 0.60, 0.64]], // Butter Gold & Dusty Rose
        [[0.70, 0.84, 0.82], [0.90, 0.74, 0.78]], // Soft Mint & Blush Pink
        [[0.92, 0.68, 0.58], [0.82, 0.76, 0.90]]  // Coral Apricot & Soft Lilac
    ];

    const MAX_FW = 3200;
    const fw = {
        x: new Float32Array(MAX_FW),
        y: new Float32Array(MAX_FW),
        vx: new Float32Array(MAX_FW),
        vy: new Float32Array(MAX_FW),
        r: new Float32Array(MAX_FW),
        g: new Float32Array(MAX_FW),
        b: new Float32Array(MAX_FW),
        life: new Float32Array(MAX_FW),
        decay: new Float32Array(MAX_FW),
        size: new Float32Array(MAX_FW),
        isTrail: new Uint8Array(MAX_FW),
        canSplit: new Uint8Array(MAX_FW),
        cursor: 0,
        gpu: new Float32Array(MAX_FW * 7) // x, y, r, g, b, life, size
    };

    const rockets = [];

    const fwVao = gl.createVertexArray();
    const fwVbo = gl.createBuffer();
    gl.bindVertexArray(fwVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, fwVbo);
    gl.bufferData(gl.ARRAY_BUFFER, fw.gpu.byteLength, gl.DYNAMIC_DRAW);
    const fwStride = 7 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, fwStride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, fwStride, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, fwStride, 20);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, fwStride, 24);
    gl.bindVertexArray(null);

    function addFwSpark(x, y, vx, vy, col, life, decay, size, isTrail, canSplit) {
        const idx = fw.cursor;
        fw.cursor = (fw.cursor + 1) % MAX_FW;
        fw.x[idx] = x;
        fw.y[idx] = y;
        fw.vx[idx] = vx;
        fw.vy[idx] = vy;
        fw.r[idx] = col[0];
        fw.g[idx] = col[1];
        fw.b[idx] = col[2];
        fw.life[idx] = life;
        fw.decay[idx] = decay;
        fw.size[idx] = size;
        fw.isTrail[idx] = isTrail ? 1 : 0;
        fw.canSplit[idx] = canSplit ? 1 : 0;
    }

    function launchFirework(targetX, targetY, pattern) {
        const pal = FW_PALETTES[Math.floor(Math.random() * FW_PALETTES.length)];
        const tx = targetX !== undefined ? targetX : (0.18 + Math.random() * 0.64);
        const ty = targetY !== undefined ? targetY : (0.56 + Math.random() * 0.28);
        rockets.push({
            x: tx + (Math.random() - 0.5) * 0.08,
            y: 0.02,
            tx,
            ty,
            progress: 0,
            duration: 0.58 + Math.random() * 0.22,
            startX: tx + (Math.random() - 0.5) * 0.08,
            pal,
            pattern: pattern !== undefined ? pattern : Math.floor(Math.random() * 4) // 0=chrysanthemum, 1=dual-ring, 2=willow, 3=heart
        });
    }

    function burstFirework(x, y, pal, pattern) {
        const aspect = canvas.width / Math.max(1, canvas.height);
        const mob = Math.min(1.0, Math.max(0.56, aspect * 1.15));
        audio.fireworkBloom();

        // Trigger soft ambient sky & plushie reflection
        const glowCol = pattern >= 4 ? [0.64, 0.78, 0.94] : pal[0];
        game.fwGlowPos = [x, y, 0.95];
        game.fwGlowCol = [glowCol[0], glowCol[1], glowCol[2]];

        if (pattern === 4) {
            // Detective Conan Iconic Glasses + Red Voice-Changer Bowtie!
            const glassCol = [0.80, 0.90, 0.98];
            const glintCol = [0.96, 0.96, 0.92];
            const bowCol = [0.94, 0.36, 0.44];

            for (const side of [-1, 1]) {
                const cx = side * 0.165 * mob;
                const cy = 0.08 * mob;
                const pts = 34;
                for (let i = 0; i < pts; i++) {
                    const a = (i / pts) * Math.PI * 2;
                    const rx = Math.cos(a) * 0.115 * mob;
                    const ry = Math.sin(a) * 0.088 * mob;
                    addFwSpark(x, y, (cx + rx) / aspect, cy + ry, glassCol, 1.0, 0.34, 12.0, false, false);
                }
            }
            for (let i = 0; i < 8; i++) {
                const t = (-0.045 + (i / 7) * 0.09) * mob;
                addFwSpark(x, y, t / aspect, 0.095 * mob, glassCol, 1.0, 0.35, 11.0, false, false);
            }
            for (let i = 0; i < 10; i++) {
                const t = i / 9;
                addFwSpark(x, y, ((0.10 + t * 0.12) * mob) / aspect, (0.03 + t * 0.10) * mob, glintCol, 1.0, 0.38, 12.5, false, i === 5);
            }
            const bowSegs = [
                [[0, -0.14], [-0.15, -0.06]],
                [[-0.15, -0.06], [-0.15, -0.22]],
                [[-0.15, -0.22], [0, -0.14]],
                [[0, -0.14], [0.15, -0.06]],
                [[0.15, -0.06], [0.15, -0.22]],
                [[0.15, -0.22], [0, -0.14]]
            ];
            for (const [a, b] of bowSegs) {
                for (let i = 0; i < 10; i++) {
                    const t = i / 9;
                    const px = (a[0] + (b[0] - a[0]) * t) * mob;
                    const py = (a[1] + (b[1] - a[1]) * t) * mob;
                    addFwSpark(x, y, px / aspect, py, bowCol, 1.0, 0.33, 12.8, false, i === 5);
                }
            }
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2;
                addFwSpark(x, y, (Math.cos(a) * 0.025 * mob) / aspect, (-0.14 + Math.sin(a) * 0.025) * mob, glintCol, 1.0, 0.36, 11.5, false, false);
            }
        } else if (pattern === 5) {
            // Detective Conan Classic Keyhole Silhouette!
            const keyGold = [0.94, 0.80, 0.54];
            const keyBlue = [0.62, 0.78, 0.96];
            const arcPts = 52;
            for (let i = 0; i < arcPts; i++) {
                const a = -Math.PI * 0.34 + (i / (arcPts - 1)) * (Math.PI * 1.68);
                const px = Math.cos(a) * 0.145 * mob;
                const py = (0.11 + Math.sin(a) * 0.145) * mob;
                addFwSpark(x, y, px / aspect, py, keyGold, 1.0, 0.34, 12.8, false, i % 10 === 0);
            }
            const skirt = [
                [[-0.070, -0.015], [-0.145, -0.26]],
                [[-0.145, -0.26], [0.145, -0.26]],
                [[0.145, -0.26], [0.070, -0.015]]
            ];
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
            // Conan's Soccer Ball Firework!
            const ballWhite = [0.94, 0.93, 0.90];
            const ballBlue = [0.58, 0.76, 0.96];
            const outer = 64;
            for (let i = 0; i < outer; i++) {
                const a = (i / outer) * Math.PI * 2;
                addFwSpark(x, y, (Math.cos(a) * 0.23 * mob) / aspect, Math.sin(a) * 0.23 * mob, ballWhite, 1.0, 0.35, 12.5, false, i % 12 === 0);
            }
            for (let side = 0; side < 5; side++) {
                const a1 = (side / 5) * Math.PI * 2 + Math.PI * 0.1;
                const a2 = ((side + 1) / 5) * Math.PI * 2 + Math.PI * 0.1;
                const p1x = Math.cos(a1) * 0.095 * mob, p1y = Math.sin(a1) * 0.095 * mob;
                const p2x = Math.cos(a2) * 0.095 * mob, p2y = Math.sin(a2) * 0.095 * mob;
                for (let j = 0; j < 7; j++) {
                    const t = j / 6;
                    addFwSpark(x, y, (p1x + (p2x - p1x) * t) / aspect, p1y + (p2y - p1y) * t, ballBlue, 1.0, 0.36, 11.8, false, false);
                }
                for (let j = 1; j <= 7; j++) {
                    const r = (0.095 + (j / 7) * 0.135) * mob;
                    addFwSpark(x, y, (Math.cos(a1) * r) / aspect, Math.sin(a1) * r, ballBlue, 1.0, 0.37, 11.0, false, false);
                }
            }
        } else if (pattern === 3) {
            // Giant romantic heart-shaped firework burst
            const count = 96;
            for (let i = 0; i < count; i++) {
                const t = (i / count) * Math.PI * 2;
                const hx = 16 * Math.pow(Math.sin(t), 3) * 0.024;
                const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.024;
                const jitter = 0.93 + Math.random() * 0.14;
                addFwSpark(x, y, (hx * jitter) / aspect, hy * jitter, pal[0], 1.0, 0.38, 13.5, false, i % 8 === 0);
            }
            for (let i = 0; i < 42; i++) {
                const t = (i / 42) * Math.PI * 2;
                const hx = 16 * Math.pow(Math.sin(t), 3) * 0.013;
                const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.013;
                addFwSpark(x, y, hx / aspect, hy, pal[1], 0.96, 0.46, 10.5, false, false);
            }
        } else if (pattern === 1) {
            const outer = 92;
            for (let i = 0; i < outer; i++) {
                const ang = (i / outer) * Math.PI * 2 + (Math.random() - 0.5) * 0.05;
                const spd = 0.44 + Math.random() * 0.08;
                addFwSpark(x, y, (Math.cos(ang) * spd) / aspect, Math.sin(ang) * spd, pal[0], 1.0, 0.38, 13.5, false, i % 6 === 0);
            }
            const inner = 54;
            for (let i = 0; i < inner; i++) {
                const ang = (i / inner) * Math.PI * 2;
                const spd = 0.25 + Math.random() * 0.05;
                addFwSpark(x, y, (Math.cos(ang) * spd) / aspect, Math.sin(ang) * spd, pal[1], 1.0, 0.44, 11.2, false, false);
            }
        } else if (pattern === 2) {
            // Sweeping golden-rose drooping willow with secondary stardust crackle
            const count = 115;
            for (let i = 0; i < count; i++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = 0.16 + Math.random() * 0.38;
                const col = i % 2 === 0 ? pal[1] : pal[0];
                addFwSpark(x, y, (Math.cos(ang) * spd) / aspect, Math.sin(ang) * spd + 0.08, col, 1.0, 0.30, 12.2, false, i % 5 === 0);
            }
        } else {
            const count = 120;
            for (let i = 0; i < count; i++) {
                const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.10;
                const spd = 0.24 + Math.random() * 0.28;
                const col = Math.random() < 0.65 ? pal[0] : pal[1];
                addFwSpark(x, y, (Math.cos(ang) * spd) / aspect, Math.sin(ang) * spd, col, 1.0, 0.36, 13.0, false, i % 7 === 0);
            }
        }
    }

    function launchVolley(count) {
        for (let i = 0; i < count; i++) {
            setTimeout(() => {
                const tx = 0.20 + (i / Math.max(1, count - 1 || 1)) * 0.60 + (Math.random() - 0.5) * 0.12;
                const ty = 0.56 + Math.random() * 0.24;
                launchFirework(Math.max(0.18, Math.min(0.82, tx)), ty);
            }, i * 300);
        }
    }

    function launchConanShow() {
        const patterns = [4, 5, 6]; // Glasses+Bowtie, Keyhole, Soccer Ball
        const xs = [0.30, 0.52, 0.72];
        const ys = [0.66, 0.74, 0.64];
        for (let i = 0; i < 3; i++) {
            setTimeout(() => {
                launchFirework(xs[i], ys[i], patterns[i]);
            }, i * 380);
        }
        showNote("真相只有一個！老公最愛美林了 ♥");
    }

    btnFirework.addEventListener("click", () => {
        launchVolley(3);
    });

    btnConan.addEventListener("click", () => {
        launchConanShow();
    });

    function updateFireworks(dt) {
        const fwDt = dt * Math.max(0.55, Math.min(1.3, game.speed + 0.25));

        // Update rising rockets
        for (let i = rockets.length - 1; i >= 0; i--) {
            const rk = rockets[i];
            rk.progress += fwDt / rk.duration;
            const ease = 1.0 - Math.pow(1.0 - Math.min(1.0, rk.progress), 2.2);
            rk.x = rk.startX + (rk.tx - rk.startX) * ease;
            rk.y = 0.02 + (rk.ty - 0.02) * ease;

            // Leave soft glowing rocket tail
            addFwSpark(rk.x, rk.y, (Math.random() - 0.5) * 0.015, -0.025, rk.pal[1], 0.65, 1.5, 8.8, true);

            if (rk.progress >= 1.0) {
                burstFirework(rk.tx, rk.ty, rk.pal, rk.pattern);
                rockets.splice(i, 1);
            }
        }

        // Update burst sparks & silky drooping trails
        let alive = 0;
        const out = fw.gpu;
        for (let i = 0; i < MAX_FW; i++) {
            if (fw.life[i] <= 0) continue;
            fw.life[i] -= fw.decay[i] * fwDt;
            if (fw.life[i] <= 0) continue;

            if (!fw.isTrail[i]) {
                // Smooth air drag + graceful willow gravity droop
                fw.vx[i] *= Math.pow(0.38, fwDt);
                fw.vy[i] = fw.vy[i] * Math.pow(0.42, fwDt) - 0.135 * fwDt;
                fw.x[i] += fw.vx[i] * fwDt;
                fw.y[i] += fw.vy[i] * fwDt;

                // Secondary stardust sub-burst near end of spark arc!
                if (fw.canSplit[i] && fw.life[i] < 0.34) {
                    fw.canSplit[i] = 0;
                    const aspect = canvas.width / Math.max(1, canvas.height);
                    for (let s = 0; s < 5; s++) {
                        const a = (s / 5) * Math.PI * 2 + Math.random() * 0.6;
                        const sp = 0.05 + Math.random() * 0.05;
                        addFwSpark(
                            fw.x[i], fw.y[i],
                            (Math.cos(a) * sp) / aspect, Math.sin(a) * sp,
                            [0.95, 0.88, 0.76], 0.52, 1.25, 6.2, false, false
                        );
                    }
                }

                // Lush silky trailing arcs behind each spark
                if (fw.life[i] > 0.18 && Math.random() < 0.58) {
                    addFwSpark(
                        fw.x[i], fw.y[i], 0, 0,
                        [fw.r[i], fw.g[i], fw.b[i]],
                        fw.life[i] * 0.58, 1.55, fw.size[i] * 0.62, true, false
                    );
                }
            } else {
                fw.y[i] -= 0.015 * fwDt;
            }

            const base = alive * 7;
            out[base] = fw.x[i];
            out[base + 1] = fw.y[i];
            out[base + 2] = fw.r[i];
            out[base + 3] = fw.g[i];
            out[base + 4] = fw.b[i];
            out[base + 5] = fw.life[i];
            out[base + 6] = fw.size[i];
            alive++;
        }
        return alive;
    }

    // --- Pass 5: 3D Pastel Drone Light Show (Featuring 美林!) ---
    const DRONE_COUNT = 320;
    const droneGpu = new Float32Array(DRONE_COUNT * 7);
    const droneVao = gl.createVertexArray();
    const droneVbo = gl.createBuffer();
    gl.bindVertexArray(droneVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, droneVbo);
    gl.bufferData(gl.ARRAY_BUFFER, droneGpu.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, fwStride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, fwStride, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, fwStride, 20);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, fwStride, 24);
    gl.bindVertexArray(null);

    function samplePolylines(strokes, totalPts, col) {
        let totalLen = 0;
        const segs = [];
        for (const poly of strokes) {
            for (let i = 0; i < poly.length - 1; i++) {
                const a = poly[i], b = poly[i + 1];
                const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
                segs.push({ a, b, len });
                totalLen += len;
            }
        }
        const pts = [];
        for (let i = 0; i < totalPts; i++) {
            let d = (i / Math.max(1, totalPts - 1)) * totalLen;
            let chosen = segs[segs.length - 1];
            for (const s of segs) {
                if (d <= s.len) { chosen = s; break; }
                d -= s.len;
            }
            const t = chosen.len > 1e-5 ? Math.max(0, Math.min(1, d / chosen.len)) : 0;
            pts.push({
                x: chosen.a[0] + (chosen.b[0] - chosen.a[0]) * t,
                y: chosen.a[1] + (chosen.b[1] - chosen.a[1]) * t,
                z: 0,
                r: col[0], g: col[1], b: col[2]
            });
        }
        return pts;
    }

    // Sample crisp Chinese text ("美林", "我愛美林") via offscreen 2D canvas
    function sampleTextPoints(text, count, colA, colB, widthScale) {
        const cw = 360;
        const ch = 120;
        const off = document.createElement("canvas");
        off.width = cw;
        off.height = ch;
        const ctx = off.getContext("2d");
        ctx.clearRect(0, 0, cw, ch);
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const fontSize = text.length <= 2 ? 86 : 64;
        ctx.font = `700 ${fontSize}px "PingFang TC", "Microsoft JhengHei", "Noto Sans TC", sans-serif`;
        ctx.fillText(text, cw / 2, ch / 2 + 4);

        const img = ctx.getImageData(0, 0, cw, ch).data;
        const raw = [];
        const step = 3;
        let minX = cw, maxX = 0, minY = ch, maxY = 0;

        for (let y = 0; y < ch; y += step) {
            for (let x = 0; x < cw; x += step) {
                if (img[(y * cw + x) * 4 + 3] > 125) {
                    raw.push([x, y]);
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                }
            }
        }

        const pts = [];
        if (raw.length === 0) {
            for (let i = 0; i < count; i++) {
                pts.push({ x: 0, y: 0, z: 0, r: colA[0], g: colA[1], b: colA[2] });
            }
            return pts;
        }

        const spanX = Math.max(1, maxX - minX);
        const spanY = Math.max(1, maxY - minY);
        const midX = (minX + maxX) * 0.5;
        const midY = (minY + maxY) * 0.5;
        const norm = Math.max(spanX / widthScale, spanY / 0.85);

        for (let i = 0; i < count; i++) {
            const p = raw[Math.floor((i * raw.length) / count)];
            const nx = (p[0] - midX) / norm;
            const ny = -(p[1] - midY) / norm;
            const tCol = Math.max(0, Math.min(1, (p[0] - minX) / spanX));
            pts.push({
                x: nx,
                y: ny,
                z: Math.sin(nx * 2.2) * 0.06,
                r: colA[0] + (colB[0] - colA[0]) * tCol,
                g: colA[1] + (colB[1] - colA[1]) * tCol,
                b: colA[2] + (colB[2] - colA[2]) * tCol
            });
        }
        return pts;
    }

    function buildDroneFormations() {
        const cream = [0.95, 0.88, 0.80];
        const rose = [0.94, 0.62, 0.70];
        const gold = [0.94, 0.80, 0.58];
        const lilac = [0.82, 0.78, 0.94];

        // 0: "美林" framed by a soft pastel heart halo!
        const f0 = sampleTextPoints("美林", 230, rose, gold, 1.35);
        for (let i = 0; i < DRONE_COUNT - 230; i++) {
            const t = (i / (DRONE_COUNT - 230)) * Math.PI * 2;
            const hx = 16 * Math.pow(Math.sin(t), 3) * 0.062;
            const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.052;
            f0.push({ x: hx, y: hy + 0.06, z: -0.10, r: cream[0], g: cream[1], b: cream[2] });
        }

        // 1: "我愛美林"
        const f1 = sampleTextPoints("我愛美林", DRONE_COUNT, cream, rose, 2.05);

        // 2: 3D Double Heart
        const f2 = [];
        for (let i = 0; i < 200; i++) {
            const t = (i / 200) * Math.PI * 2;
            const hx = 16 * Math.pow(Math.sin(t), 3) * 0.048;
            const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.048;
            f2.push({ x: hx, y: hy + 0.04, z: Math.sin(t * 3) * 0.14, r: rose[0], g: rose[1], b: rose[2] });
        }
        for (let i = 0; i < DRONE_COUNT - 200; i++) {
            const t = (i / (DRONE_COUNT - 200)) * Math.PI * 2;
            const hx = 16 * Math.pow(Math.sin(t), 3) * 0.026;
            const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.026;
            f2.push({ x: hx, y: hy + 0.04, z: -Math.cos(t * 2) * 0.12, r: gold[0], g: gold[1], b: gold[2] });
        }

        // 3: Sparkling Diamond Ring
        const f3 = [];
        for (let i = 0; i < 200; i++) {
            const a = (i / 200) * Math.PI * 2;
            f3.push({ x: Math.cos(a) * 0.44, y: -0.14 + Math.sin(a) * 0.36, z: Math.sin(a) * 0.20, r: gold[0], g: gold[1], b: gold[2] });
        }
        f3.push(...samplePolylines([
            [[-0.24, 0.36], [-0.13, 0.54], [0.13, 0.54], [0.24, 0.36], [0.0, 0.16], [-0.24, 0.36]],
            [[-0.24, 0.36], [0.24, 0.36]],
            [[-0.13, 0.54], [0.0, 0.16], [0.13, 0.54]]
        ], DRONE_COUNT - 200, lilac));

        // 4: Blooming 5-Petal Sakura
        const f4 = [];
        for (let i = 0; i < 245; i++) {
            const a = (i / 245) * Math.PI * 2;
            const r = 0.44 + 0.25 * Math.cos(a * 5.0);
            f4.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z: Math.sin(a * 5.0) * 0.10, r: rose[0], g: rose[1], b: rose[2] });
        }
        for (let i = 0; i < DRONE_COUNT - 245; i++) {
            const a = (i / (DRONE_COUNT - 245)) * Math.PI * 2;
            f4.push({ x: Math.cos(a) * 0.15, y: Math.sin(a) * 0.15, z: 0.06, r: gold[0], g: gold[1], b: gold[2] });
        }

        // 5: "1/1 ♥ 美林" Wedding Anniversary Formation
        const f5 = sampleTextPoints("1/1 ♥ 美林", DRONE_COUNT, gold, rose, 2.25);

        return isAnniversary ? [f5, f0, f1, f3, f2, f4] : [f0, f5, f1, f2, f3, f4];
    }

    const DRONE_FORMATIONS = buildDroneFormations();
    const DRONE_NAMES = isAnniversary
        ? ["1/1美林", "美林", "我愛美林", "鑽戒", "雙心", "櫻花"]
        : ["美林", "1/1美林", "我愛美林", "雙心", "鑽戒", "櫻花"];
    const drones = {
        x: new Float32Array(DRONE_COUNT),
        y: new Float32Array(DRONE_COUNT),
        z: new Float32Array(DRONE_COUNT),
        r: new Float32Array(DRONE_COUNT),
        g: new Float32Array(DRONE_COUNT),
        b: new Float32Array(DRONE_COUNT),
        formIdx: 0,
        timer: 0.0,
        alpha: 1.0
    };

    function updateDroneBtn() {
        btnDrone.classList.toggle("active", game.droneShow);
        btnDrone.textContent = game.droneShow ? DRONE_NAMES[drones.formIdx] : "無人機:關";
    }

    for (let i = 0; i < DRONE_COUNT; i++) {
        const f = DRONE_FORMATIONS[0][i];
        drones.x[i] = f.x + (Math.random() - 0.5) * 0.4;
        drones.y[i] = f.y + 0.35;
        drones.z[i] = f.z;
        drones.r[i] = f.r;
        drones.g[i] = f.g;
        drones.b[i] = f.b;
    }

    function nextDroneFormation() {
        drones.formIdx = (drones.formIdx + 1) % DRONE_FORMATIONS.length;
        drones.timer = 0.0;
        updateDroneBtn();
    }

    function updateDrones(dt) {
        const targetAlpha = game.droneShow ? 1.0 : 0.0;
        drones.alpha += (targetAlpha - drones.alpha) * Math.min(1, dt * 4.0);
        if (drones.alpha < 0.01) return 0;

        const dDt = dt * Math.max(0.45, Math.min(1.4, game.speed + 0.2));
        drones.timer += dDt;
        if (drones.timer > 7.5) {
            nextDroneFormation();
        }

        const form = DRONE_FORMATIONS[drones.formIdx];
        const aspect = canvas.width / Math.max(1, canvas.height);
        const rotY = Math.sin(game.animTime * 0.55) * 0.32;
        const cosY = Math.cos(rotY);
        const sinY = Math.sin(rotY);
        const cx = 0.50;
        const cy = 0.73;
        const scale = Math.min(0.34, 0.36 * aspect);

        for (let i = 0; i < DRONE_COUNT; i++) {
            const tgt = form[i];
            const lerpK = Math.min(1, dDt * (2.0 + (i % 7) * 0.14));
            drones.x[i] += (tgt.x - drones.x[i]) * lerpK;
            drones.y[i] += (tgt.y - drones.y[i]) * lerpK;
            drones.z[i] += (tgt.z - drones.z[i]) * lerpK;
            drones.r[i] += (tgt.r - drones.r[i]) * Math.min(1, dDt * 2.5);
            drones.g[i] += (tgt.g - drones.g[i]) * Math.min(1, dDt * 2.5);
            drones.b[i] += (tgt.b - drones.b[i]) * Math.min(1, dDt * 2.5);

            const bobY = Math.sin(game.time * 2.2 + i * 0.7) * 0.010;
            const rx = drones.x[i] * cosY - drones.z[i] * sinY;
            const rz = drones.x[i] * sinY + drones.z[i] * cosY;
            const ry = drones.y[i] + bobY;

            const persp = 1.0 / (1.0 - rz * 0.28);
            const sx = cx + (rx * scale * persp) / aspect;
            const sy = cy + ry * scale * persp;

            const base = i * 7;
            droneGpu[base] = sx;
            droneGpu[base + 1] = sy;
            droneGpu[base + 2] = drones.r[i];
            droneGpu[base + 3] = drones.g[i];
            droneGpu[base + 4] = drones.b[i];
            droneGpu[base + 5] = drones.alpha;
            droneGpu[base + 6] = (8.2 + 2.4 * persp) * (1.0 + game.frictionHeat * 0.14);
        }
        return DRONE_COUNT;
    }

    function addScore(pts) {
        game.score += pts;
        for (let i = LEVELS.length - 1; i >= 0; i--) {
            if (game.score >= LEVELS[i].score) {
                if (i > game.levelIdx) {
                    game.levelIdx = i;
                    showNote(LEVELS[i].note);
                    audio.chimeItem(5, true);
                    launchVolley(3); // Level-up firework celebration!
                    nextDroneFormation();
                }
                break;
            }
        }
    }

    function resetGame() {
        game.score = 0;
        game.melted = 0;
        game.gifts = 0;
        game.combo = 0;
        game.comboTimer = 0;
        game.joyTimer = 0;
        game.levelIdx = 0;
        game.warmth = 0.18;
        game.frictionHeat = 0;
        bear.x = 0.45;
        bear.y = 0.50;
        bunny.x = 0.55;
        bunny.y = 0.50;
        clearWarmth();
        for (let i = 0; i < MAX_ITEMS; i++) spawnItem(i);
        showNote(LEVELS[0].note);
        launchFirework(0.5, 0.72, 3);
    }

    btnReset.addEventListener("click", resetGame);

    // Pointer rubbing & dragging control
    const drag = {
        active: false,
        pointerId: null,
        target: null,
        x: 0.5,
        y: 0.5,
        px: 0.5,
        py: 0.5,
        lastDirX: 0,
        lastDirY: 0,
        reversalBonus: 0
    };

    function toUv(clientX, clientY) {
        return {
            x: clientX / Math.max(1, window.innerWidth),
            y: 1.0 - clientY / Math.max(1, window.innerHeight)
        };
    }

    canvas.addEventListener("pointerdown", (e) => {
        canvas.setPointerCapture(e.pointerId);
        const uv = toUv(e.clientX, e.clientY);
        const aspect = canvas.width / Math.max(1, canvas.height);
        const dBear = Math.hypot((uv.x - bear.x) * aspect, uv.y - bear.y);
        const dBunny = Math.hypot((uv.x - bunny.x) * aspect, uv.y - bunny.y);

        drag.active = true;
        drag.pointerId = e.pointerId;
        drag.target = dBunny < dBear ? bunny : bear;
        drag.x = uv.x;
        drag.y = uv.y;
        drag.px = uv.x;
        drag.py = uv.y;
    });

    canvas.addEventListener("pointermove", (e) => {
        if (!drag.active || e.pointerId !== drag.pointerId) return;
        const uv = toUv(e.clientX, e.clientY);
        drag.x = Math.max(0.08, Math.min(0.92, uv.x));
        drag.y = Math.max(0.12, Math.min(0.88, uv.y));
    });

    function stopDrag(e) {
        if (e.pointerId === drag.pointerId) {
            drag.active = false;
            drag.pointerId = null;
            drag.target = null;
        }
    }

    canvas.addEventListener("pointerup", stopDrag);
    canvas.addEventListener("pointercancel", stopDrag);

    // Launch welcoming firework(s) & initial note shortly after load!
    showNote(LEVELS[0].note);
    updateDroneBtn();
    if (isAnniversary) {
        setTimeout(() => launchVolley(5), 550);
    } else {
        setTimeout(() => launchFirework(0.52, 0.74, 3), 650);
    }

    let prevMidX = 0.5;
    let prevMidY = 0.5;
    let steamAccum = 0;
    let hudTimer = 0;
    let lastTs = performance.now();

    function frame(now) {
        const dt = Math.min(0.033, Math.max(0.001, (now - lastTs) * 0.001));
        lastTs = now;
        const sDt = dt * game.speed;
        game.time += dt;
        game.animTime += sDt;
        game.noteCooldown = Math.max(0, game.noteCooldown - dt);
        game.joyTimer = Math.max(0, game.joyTimer - dt * 1.15);

        if (game.comboTimer > 0) {
            game.comboTimer -= dt;
            if (game.comboTimer <= 0) game.combo = 0;
        }

        const aspect = canvas.width / Math.max(1, canvas.height);

        bear.px = bear.x;
        bear.py = bear.y;
        bunny.px = bunny.x;
        bunny.py = bunny.y;

        drag.reversalBonus = Math.max(0, drag.reversalBonus - dt * 1.8);

        if (drag.active && drag.target) {
            const other = drag.target === bear ? bunny : bear;
            const ddx = (drag.x - drag.px) * aspect;
            const ddy = drag.y - drag.py;
            const dLen = Math.hypot(ddx, ddy);
            if (dLen > 0.002) {
                const nx = ddx / dLen;
                const ny = ddy / dLen;
                if (nx * drag.lastDirX + ny * drag.lastDirY < -0.25) {
                    drag.reversalBonus = Math.min(1.0, drag.reversalBonus + 0.45);
                }
                drag.lastDirX = nx;
                drag.lastDirY = ny;
            }
            drag.px = drag.x;
            drag.py = drag.y;

            drag.target.x += (drag.x - drag.target.x) * Math.min(1, dt * 13.0);
            drag.target.y += (drag.y - drag.target.y) * Math.min(1, dt * 13.0);

            const dx = drag.target.x - other.x;
            const dy = drag.target.y - other.y;
            const dist = Math.hypot(dx * aspect, dy);
            if (dist > 0.125) {
                other.x += dx * dt * 2.2;
                other.y += dy * dt * 2.2;
            }
        } else if (game.autoPlay) {
            let targetItem = items[0];
            let bestScore = -99;
            for (let i = 0; i < MAX_ITEMS; i++) {
                const it = items[i];
                const d = Math.hypot((it.x - bear.x) * aspect, it.y - bear.y);
                const priority = it.melt * 2.0 - d;
                if (priority > bestScore) {
                    bestScore = priority;
                    targetItem = it;
                }
            }

            const gx = targetItem ? targetItem.x : 0.5;
            const gy = targetItem ? targetItem.y : 0.5;

            const rubOsc = Math.sin(game.animTime * 4.6) * 0.040;
            const targetBearX = gx - 0.044 / aspect + rubOsc / aspect;
            const targetBearY = gy + Math.cos(game.animTime * 4.6) * 0.022;
            const targetBunnyX = gx + 0.044 / aspect - rubOsc / aspect;
            const targetBunnyY = gy - Math.cos(game.animTime * 4.6) * 0.022;

            bear.x += (targetBearX - bear.x) * Math.min(1, sDt * 2.4);
            bear.y += (targetBearY - bear.y) * Math.min(1, sDt * 2.4);
            bunny.x += (targetBunnyX - bunny.x) * Math.min(1, sDt * 2.4);
            bunny.y += (targetBunnyY - bunny.y) * Math.min(1, sDt * 2.4);
        }

        const sepX = (bunny.x - bear.x) * aspect;
        const sepY = bunny.y - bear.y;
        const sepDist = Math.hypot(sepX, sepY);
        const minSep = 0.112;
        if (sepDist < minSep && sepDist > 0.0001) {
            const push = (minSep - sepDist) * 0.45;
            const nx = sepX / sepDist;
            const ny = sepY / sepDist;
            bear.x -= (nx * push) / aspect;
            bear.y -= ny * push;
            bunny.x += (nx * push) / aspect;
            bunny.y += ny * push;
        }

        const isTouching = sepDist < 0.185;
        const relVx = ((bear.x - bear.px) - (bunny.x - bunny.px)) * aspect / dt;
        const relVy = ((bear.y - bear.py) - (bunny.y - bunny.py)) / dt;
        const dragVx = drag.active ? ((bear.x - bear.px + bunny.x - bunny.px) * 0.5 * aspect / dt) : 0;
        const dragVy = drag.active ? ((bear.y - bear.py + bunny.y - bunny.py) * 0.5 / dt) : 0;

        const rubSpeed = Math.hypot(relVx, relVy) + Math.hypot(dragVx, dragVy) * 0.65;
        const rawFriction = (isTouching ? rubSpeed * 1.35 : rubSpeed * 0.45) + drag.reversalBonus * 0.55;
        const targetFriction = Math.min(1.0, rawFriction);

        game.frictionHeat += (targetFriction - game.frictionHeat) * Math.min(1, dt * 7.0);
        audio.updateRub(game.frictionHeat);

        const midX = (bear.x + bunny.x) * 0.5;
        const midY = (bear.y + bunny.y) * 0.5;
        const rubHeatInject = game.frictionHeat > 0.08 ? Math.min(0.24, game.frictionHeat * 0.20) : 0.0;

        if (game.frictionHeat > 0.12) {
            game.warmth = Math.min(1.0, game.warmth + game.frictionHeat * dt * 0.22);
            steamAccum += game.frictionHeat * dt * 5.0;
            if (steamAccum >= 1.0) {
                steamAccum = 0;
                addScore(2);
                emitBouquet(midX, midY + 0.015, 1, 0.55, 3);
            }
        } else {
            game.warmth = Math.max(0.12, game.warmth - dt * 0.045);
        }

        let burstX = 0, burstY = 0, burstPow = 0;

        itemUniformData.fill(0);
        for (let i = 0; i < MAX_ITEMS; i++) {
            const it = items[i];
            it.x += it.vx * sDt;
            it.y += (it.vy + Math.sin(game.animTime * 1.3 + i) * 0.005) * sDt;

            if (it.x < 0.08 || it.x > 0.92) it.vx *= -1;
            if (it.y < 0.16 || it.y > 0.84) it.vy *= -1;

            const dMid = Math.hypot((it.x - midX) * aspect, it.y - midY);
            const dA = Math.hypot((it.x - bear.x) * aspect, it.y - bear.y);
            const dB = Math.hypot((it.x - bunny.x) * aspect, it.y - bunny.y);
            const dMin = Math.min(dMid, Math.min(dA, dB));

            if (dMin < 0.145 && game.frictionHeat > 0.10) {
                const proximity = 1.0 - dMin / 0.145;
                it.melt += dt * (0.45 + game.frictionHeat * 1.35) * (0.5 + proximity);

                if (it.melt >= 1.0) {
                    const isGift = it.type === 5;
                    game.melted++;
                    game.combo = Math.min(8, game.combo + 1);
                    game.comboTimer = 6.0;
                    game.joyTimer = 1.0;

                    const bonus = (isGift ? 60 : 30) + (game.combo - 1) * 10;
                    addScore(bonus);
                    game.warmth = Math.min(1.0, game.warmth + 0.16);

                    burstX = it.x;
                    burstY = it.y;
                    burstPow = isGift ? 0.44 : 0.30;
                    game.popRing = [it.x, it.y, 0.0, it.type];

                    const prefMap = { 1: 2, 2: 0, 3: 4, 4: 3, 5: 0 };
                    emitBouquet(it.x, it.y, isGift ? 14 : 8, isGift ? 1.3 : 0.95, prefMap[it.type]);
                    audio.chimeItem(game.combo, isGift);

                    // Launch pastel fireworks in the sky whenever an item melts!
                    if (isGift) {
                        game.gifts++;
                        showNote(VOUCHERS[(game.gifts - 1) % VOUCHERS.length]);
                        spawnFloatText(it.x, it.y, "搓開禮物 +" + bonus, true);
                        launchVolley(3);
                        nextDroneFormation();
                    } else {
                        launchFirework(
                            Math.max(0.18, Math.min(0.82, it.x + (Math.random() - 0.5) * 0.16)),
                            Math.max(0.55, Math.min(0.84, it.y + 0.18)),
                            it.type === 1 ? 3 : undefined
                        );
                        const list = ITEM_WORDS[it.type] || ITEM_WORDS[1];
                        const word = list[Math.floor(Math.random() * list.length)];
                        const label = game.combo >= 2
                            ? word + " x" + game.combo + " (+" + bonus + ")"
                            : word + " +" + bonus;
                        spawnFloatText(it.x, it.y, label, false);
                        if (game.noteCooldown <= 0 && game.melted % 3 === 0) {
                            game.noteCooldown = 7.0;
                            showNote(EXTRA_NOTES[Math.floor(Math.random() * EXTRA_NOTES.length)]);
                        }
                    }

                    spawnItem(i);
                }
            } else {
                it.melt = Math.max(0.0, it.melt - dt * 0.08);
            }

            const base = i * 4;
            itemUniformData[base] = it.x;
            itemUniformData[base + 1] = it.y;
            itemUniformData[base + 2] = it.type;
            itemUniformData[base + 3] = it.melt;
        }

        if (game.popRing[2] < 1.0) {
            game.popRing[2] = Math.min(1.0, game.popRing[2] + dt * 1.15);
        }
        if (game.fwGlowPos[2] > 0.0) {
            game.fwGlowPos[2] = Math.max(0.0, game.fwGlowPos[2] - dt * 0.95);
        }

        const blinkA = (Math.sin(game.time * 0.85) > 0.97) ? 1.0 : 0.0;
        const blinkB = (Math.sin(game.time * 0.85 + 1.4) > 0.97) ? 1.0 : 0.0;

        // --- Pass 1: Thermal diffusion ---
        const src = fbos[pingIdx];
        const dst = fbos[1 - pingIdx];
        gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
        gl.viewport(0, 0, simW, simH);
        gl.disable(gl.BLEND);
        gl.useProgram(simProg);
        gl.bindVertexArray(quadVao);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, src.tex);
        gl.uniform1i(simLoc.uPrev, 0);
        gl.uniform2f(simLoc.uTexel, 1.0 / simW, 1.0 / simH);
        gl.uniform1f(simLoc.uDt, dt);
        gl.uniform1f(simLoc.uAspect, aspect);
        gl.uniform4f(simLoc.uRubPos, midX, midY, prevMidX, prevMidY);
        gl.uniform1f(simLoc.uRubHeat, rubHeatInject);
        gl.uniform3f(simLoc.uBurstPos, burstX, burstY, burstPow);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        pingIdx = 1 - pingIdx;

        prevMidX = midX;
        prevMidY = midY;

        // --- Pass 2: Frosted-to-warm friction scene ---
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.useProgram(renderProg);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, fbos[pingIdx].tex);
        gl.uniform1i(renderLoc.uWarmth, 0);
        gl.uniform2f(renderLoc.uRes, canvas.width, canvas.height);
        gl.uniform1f(renderLoc.uTime, game.animTime);
        gl.uniform1f(renderLoc.uFriction, game.frictionHeat);
        gl.uniform1f(renderLoc.uJoy, game.joyTimer);
        gl.uniform4f(renderLoc.uBear, bear.x, bear.y, 1.0, blinkA);
        gl.uniform4f(renderLoc.uBunny, bunny.x, bunny.y, 1.0, blinkB);
        gl.uniform4fv(renderLoc.uItems, itemUniformData);
        gl.uniform4fv(renderLoc.uPopRing, game.popRing);
        gl.uniform3fv(renderLoc.uFwGlowPos, game.fwGlowPos);
        gl.uniform3fv(renderLoc.uFwGlowCol, game.fwGlowCol);
        gl.uniform1f(renderLoc.uLevel, game.levelIdx);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        // --- Pass 3: Soft collectible particles ---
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

        // --- Pass 5: 3D Pastel Drone Light Show ---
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

        // --- Pass 4: Soft Pastel Fireworks ---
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

        hudTimer += dt;
        if (hudTimer >= 0.1) {
            hudTimer = 0;
            elScore.textContent = String(game.score);
            elMelted.textContent = String(game.melted);
            elGifts.textContent = game.gifts + " 張";
            elTemp.textContent = (36.2 + game.warmth * 2.8 + game.frictionHeat * 0.8).toFixed(1) + " °C";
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
