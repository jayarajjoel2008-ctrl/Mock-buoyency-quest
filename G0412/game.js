/* ============================================================================
 * Ballast Bay (G0412) — Single-Screen 2D Buoyancy Physics Game
 * Vanilla JS + HTML5 Canvas | Archimedes' Principle | Single rAF Loop
 * ============================================================================ */

(() => {
  'use strict';

  // ---- World Constants (virtual coordinates mapped smoothly to viewport) ----
  const WORLD_W = 1200;
  const WORLD_H = 700;
  const TANK_LEFT = 24;
  const TANK_RIGHT = 1176;
  const WATER_Y = 128;
  const FLOOR_Y = 648;
  const GRAVITY = 560; // px/s^2
  const MIN_DENSITY = 0.50;
  const MAX_DENSITY = 1.65;
  const BALLAST_RATE = 0.58; // density units per second while holding float/sink
  const WAVE_NODES = 48;

  // ---- Color Palette for Pod Types ----
  const POD_TYPES = {
    amber: {
      name: 'Amber',
      shell: '#f5b942',
      shellDark: '#a86b13',
      glow: '#ffe082',
      rim: '#fff4cc',
    },
    cobalt: {
      name: 'Cobalt',
      shell: '#4ca6ff',
      shellDark: '#1b5599',
      glow: '#9ed2ff',
      rim: '#e0f1ff',
    },
    coral: {
      name: 'Coral',
      shell: '#ff7a59',
      shellDark: '#a83c23',
      glow: '#ffb6a3',
      rim: '#ffe7e0',
    },
    pearl: {
      name: 'Pearl',
      shell: '#6ce8d4',
      shellDark: '#1b7a6f',
      glow: '#b8fff3',
      rim: '#ebfffc',
    },
  };

  // ---- 5 Handcrafted Single-Screen Stages ----
  const STAGES = [
    {
      name: 'Surface Drift',
      brineY: null,
      brineDensity: 1.0,
      parTime: 18,
      currents: [
        { y1: WATER_Y, y2: 300, vx: 160, vy: 0 },
        { y1: 455, y2: FLOOR_Y, vx: -28, vy: 0 },
      ],
      obstacles: [
        { x: 430, y: 390, w: 145, h: 260, moss: true },
        { x: 890, y: 555, w: 286, h: 95, moss: true },
      ],
      vents: [],
      gates: [],
      docks: [
        { type: 'amber', x: 1020, y: 500, w: 124, h: 106 },
      ],
      pods: [
        { type: 'amber', x: 145, y: 590, r: 27, density: 1.28 },
      ],
      tip: 'Pump air in to float into the upper current, then flood ballast to drop into the dock.',
    },
    {
      name: 'Counter-Current',
      brineY: null,
      brineDensity: 1.0,
      parTime: 28,
      currents: [
        { y1: WATER_Y, y2: 280, vx: 165, vy: 0 },
        { y1: 318, y2: 462, vx: -155, vy: 0 },
        { y1: 502, y2: FLOOR_Y, vx: 155, vy: 0 },
      ],
      obstacles: [
        { x: TANK_LEFT, y: 462, w: 836, h: 40, moss: true },
        { x: 340, y: 278, w: 836, h: 40, moss: true },
      ],
      vents: [],
      gates: [],
      docks: [
        { type: 'coral', x: 1010, y: 204, w: 126, h: 106 },
      ],
      pods: [
        { type: 'coral', x: 140, y: 585, r: 26, density: 1.25 },
      ],
      tip: 'Ride each current layer through the S-curve by tuning your buoyancy carefully.',
    },
    {
      name: 'Twin Ballast',
      brineY: null,
      brineDensity: 1.0,
      parTime: 36,
      currents: [
        { y1: WATER_Y, y2: 295, vx: 145, vy: 0 },
        { y1: 325, y2: 505, vx: -92, vy: 0 },
        { y1: 520, y2: FLOOR_Y, vx: 135, vy: 0 },
      ],
      obstacles: [
        { x: 500, y: 315, w: 92, h: 245, moss: true },
        { x: 880, y: 285, w: 296, h: 40, moss: true },
      ],
      vents: [
        { x: 392, y: 648, w: 66, topY: 185, power: 540 },
      ],
      gates: [],
      docks: [
        { type: 'cobalt', x: 1020, y: 224, w: 122, h: 102 },
        { type: 'coral', x: 1020, y: 575, w: 122, h: 102 },
      ],
      pods: [
        { type: 'cobalt', x: 140, y: 585, r: 26, density: 1.22 },
        { type: 'coral', x: 225, y: 585, r: 26, density: 1.26 },
      ],
      tip: 'Click a pod or press Tab to switch. Match each pod to its glowing dock.',
    },
    {
      name: 'Brine Basin',
      brineY: 435,
      brineDensity: 1.38,
      parTime: 28,
      currents: [
        { y1: WATER_Y, y2: 300, vx: -72, vy: 0 },
        { y1: 310, y2: 472, vx: 148, vy: 0 },
        { y1: 475, y2: FLOOR_Y, vx: 125, vy: 0 },
      ],
      obstacles: [
        { x: 375, y: WATER_Y - 12, w: 80, h: 282, moss: false },
        { x: 675, y: 498, w: 96, h: 152, moss: true },
        { x: 865, y: WATER_Y - 12, w: 72, h: 235, moss: false },
      ],
      vents: [],
      gates: [],
      docks: [
        { type: 'pearl', x: 1038, y: 575, w: 126, h: 106 },
      ],
      pods: [
        { type: 'pearl', x: 135, y: 380, r: 26, density: 1.18 },
      ],
      tip: 'Dense brine (1.38×) lifts pods higher — flood ballast past 1.40 to dive deep!',
    },
    {
      name: 'Harbor Lock',
      brineY: 505,
      brineDensity: 1.34,
      parTime: 52,
      currents: [
        { y1: WATER_Y, y2: 285, vx: 148, vy: 0 },
        { y1: 295, y2: 495, vx: 112, vy: 0 },
        { y1: 505, y2: FLOOR_Y, vx: 130, vy: 0 },
      ],
      obstacles: [
        { x: 895, y: 274, w: 281, h: 28, moss: true },
        { x: 895, y: 462, w: 281, h: 28, moss: true },
      ],
      vents: [
        { x: 350, y: 648, w: 68, topY: 180, power: 560 },
      ],
      gates: [
        { x: 560, w: 36, h: 168, minY: WATER_Y + 4, maxY: FLOOR_Y - 172, speed: 0.92, phase: 0 },
      ],
      docks: [
        { type: 'amber', x: 1035, y: 212, w: 118, h: 98 },
        { type: 'cobalt', x: 1035, y: 380, w: 118, h: 98 },
        { type: 'coral', x: 1035, y: 566, w: 118, h: 98 },
      ],
      pods: [
        { type: 'amber', x: 120, y: 225, r: 25, density: 0.72 },
        { type: 'cobalt', x: 140, y: 425, r: 25, density: 1.02 },
        { type: 'coral', x: 165, y: 585, r: 25, density: 1.46 },
      ],
      tip: 'Three pods, three buoyancy regimes. Watch the moving lock gate!',
    },
  ];

  // ---- Audio Synthesizer (Web Audio, zero external files) ----
  const Sound = (() => {
    let ctx = null;
    let muted = false;
    let lastBlip = 0;

    function ensure() {
      if (muted) return null;
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) ctx = new AudioCtx();
      }
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    function tone(freq, endFreq, duration, type = 'sine', gainVal = 0.08, delay = 0) {
      const c = ensure();
      if (!c) return;
      const now = c.currentTime + delay;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainVal, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    return {
      unlock: ensure,
      isMuted: () => muted,
      toggleMute: () => {
        muted = !muted;
        return muted;
      },
      bubble(rising) {
        const now = performance.now();
        if (now - lastBlip < 95) return;
        lastBlip = now;
        const base = rising ? 340 + Math.random() * 140 : 190 + Math.random() * 90;
        tone(base, rising ? base * 1.45 : base * 0.72, 0.08, 'sine', 0.045);
      },
      splash() {
        tone(220, 95, 0.16, 'triangle', 0.06);
        tone(520, 260, 0.12, 'sine', 0.03, 0.02);
      },
      bump(intensity) {
        const vol = Math.min(0.11, Math.max(0.02, intensity * 0.00045));
        tone(135, 65, 0.09, 'triangle', vol);
      },
      hurt() {
        tone(190, 72, 0.22, 'sawtooth', 0.07);
      },
      dock() {
        tone(440, null, 0.24, 'triangle', 0.08, 0);
        tone(554.37, null, 0.28, 'triangle', 0.08, 0.08);
        tone(659.25, null, 0.42, 'sine', 0.09, 0.16);
      },
      stageClear() {
        const notes = [392, 493.88, 587.33, 783.99];
        notes.forEach((n, i) => tone(n, null, 0.36, 'triangle', 0.08, i * 0.09));
      },
      click() {
        tone(520, 620, 0.055, 'sine', 0.04);
      },
    };
  })();

  // ---- DOM References ----
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const hud = document.getElementById('hud');
  const controlPanel = document.getElementById('controlPanel');
  const titleOverlay = document.getElementById('titleOverlay');
  const clearOverlay = document.getElementById('clearOverlay');
  const victoryOverlay = document.getElementById('victoryOverlay');

  const hudStage = document.getElementById('hudStage');
  const hudStageName = document.getElementById('hudStageName');
  const hudDocked = document.getElementById('hudDocked');
  const hudTime = document.getElementById('hudTime');
  const hullPips = document.getElementById('hullPips');

  const podSelector = document.getElementById('podSelector');
  const densitySlider = document.getElementById('densitySlider');
  const fluidMarker = document.getElementById('fluidMarker');
  const podDensityVal = document.getElementById('podDensityVal');
  const waterDensityVal = document.getElementById('waterDensityVal');

  const btnFloat = document.getElementById('btnFloat');
  const btnNeutral = document.getElementById('btnNeutral');
  const btnSink = document.getElementById('btnSink');
  const btnVectors = document.getElementById('btnVectors');
  const btnMute = document.getElementById('btnMute');
  const muteIcon = document.getElementById('muteIcon');
  const btnReset = document.getElementById('btnReset');

  const startBtn = document.getElementById('startBtn');
  const btnReplayStage = document.getElementById('btnReplayStage');
  const btnNextStage = document.getElementById('btnNextStage');
  const btnPlayAgain = document.getElementById('btnPlayAgain');

  const clearTitle = document.getElementById('clearTitle');
  const clearTime = document.getElementById('clearTime');
  const clearHull = document.getElementById('clearHull');
  const clearStars = document.getElementById('clearStars');
  const victoryTime = document.getElementById('victoryTime');
  const victoryStars = document.getElementById('victoryStars');

  // ---- Game State ----
  let mode = 'title'; // 'title' | 'playing' | 'clear' | 'victory'
  let stageIdx = 0;
  let elapsed = 0;
  let stageTime = 0;
  let totalTime = 0;
  let totalStars = 0;
  let stageStars = [];
  let hull = 3;
  const maxHull = 3;
  let showVectors = true;
  let activePodIdx = 0;
  let hitFlash = 0;
  let screenShake = 0;
  let toastText = '';
  let toastTimer = 0;

  let pods = [];
  let docks = [];
  let obstacles = [];
  let currents = [];
  let vents = [];
  let gates = [];
  let particles = [];
  let streamMotes = [];
  let kelpBlades = [];
  let bgBubbles = [];
  let clouds = [];

  // Spring-damper wave surface
  const waveY = new Float32Array(WAVE_NODES);
  const waveV = new Float32Array(WAVE_NODES);

  // Viewport transform state
  const view = {
    dpr: 1,
    cssW: 1200,
    cssH: 700,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  };

  // Input state
  const keys = new Set();
  let holdDir = 0; // -1 float (lower density), +1 sink (raise density)
  let pointerWorld = { x: 0, y: 0, inside: false };

  // ---- Utility Helpers ----
  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = window.innerWidth;
    const cssH = window.innerHeight;
    view.dpr = dpr;
    view.cssW = cssW;
    view.cssH = cssH;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);

    // Fit full WORLD cleanly inside viewport while preserving full canvas bleed
    const scale = Math.min(cssW / WORLD_W, cssH / WORLD_H);
    view.scale = scale;
    view.offsetX = (cssW - WORLD_W * scale) * 0.5;
    view.offsetY = (cssH - WORLD_H * scale) * 0.5;
  }

  function clientToWorld(clientX, clientY) {
    return {
      x: (clientX - view.offsetX) / view.scale,
      y: (clientY - view.offsetY) / view.scale,
    };
  }

  function waterSurfaceY(x) {
    const t = clamp((x - TANK_LEFT) / (TANK_RIGHT - TANK_LEFT), 0, 1) * (WAVE_NODES - 1);
    const i0 = Math.floor(t);
    const i1 = Math.min(WAVE_NODES - 1, i0 + 1);
    const f = t - i0;
    const base = lerp(waveY[i0], waveY[i1], f);
    const ambient = Math.sin(elapsed * 1.9 + x * 0.022) * 2.5 + Math.cos(elapsed * 1.2 - x * 0.036) * 1.5;
    return WATER_Y + base + ambient;
  }

  function splashAt(x, strength) {
    const idx = clamp(
      Math.round(((x - TANK_LEFT) / (TANK_RIGHT - TANK_LEFT)) * (WAVE_NODES - 1)),
      1,
      WAVE_NODES - 2
    );
    waveV[idx] += strength;
    waveV[idx - 1] += strength * 0.55;
    waveV[idx + 1] += strength * 0.55;
    Sound.splash();
    const count = Math.min(14, Math.max(4, Math.round(Math.abs(strength) * 0.08)));
    for (let i = 0; i < count; i++) {
      particles.push({
        kind: 'drop',
        x: x + (Math.random() - 0.5) * 28,
        y: WATER_Y,
        vx: (Math.random() - 0.5) * 140,
        vy: -80 - Math.random() * 140,
        r: 2 + Math.random() * 3,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color: '#dff9ff',
      });
    }
  }

  function spawnBubble(x, y, vx = 0, vy = -40, r = 3, color = 'rgba(220,250,255,0.75)') {
    if (particles.length > 260) return;
    particles.push({
      kind: 'bubble',
      x,
      y,
      vx: vx + (Math.random() - 0.5) * 24,
      vy: vy - Math.random() * 35,
      r,
      life: 0.7 + Math.random() * 0.9,
      maxLife: 1.6,
      color,
    });
  }

  function getLocalWaterDensity(y) {
    const st = STAGES[stageIdx];
    if (st.brineY !== null && y > st.brineY) {
      // Smooth transition across halocline (~24px)
      const t = clamp((y - st.brineY) / 24, 0, 1);
      return lerp(1.0, st.brineDensity, t);
    }
    return 1.0;
  }

  function getCurrentAt(x, y) {
    let vx = 0;
    let vy = 0;
    for (let i = 0; i < currents.length; i++) {
      const c = currents[i];
      if (y >= c.y1 && y <= c.y2) {
        vx += c.vx;
        vy += c.vy;
      }
    }
    // Add rising bubble vents
    for (let i = 0; i < vents.length; i++) {
      const v = vents[i];
      if (x >= v.x - v.w * 0.5 && x <= v.x + v.w * 0.5 && y <= v.y && y >= v.topY) {
        const heightFrac = 1 - (v.y - y) / (v.y - v.topY);
        vy -= v.power * (0.45 + 0.55 * heightFrac);
      }
    }
    return { vx, vy };
  }

  function showToast(text, duration = 2.6) {
    toastText = text;
    toastTimer = duration;
  }

  // ---- Scenery Generators ----
  function initAmbience() {
    kelpBlades = [];
    for (let i = 0; i < 28; i++) {
      kelpBlades.push({
        x: TANK_LEFT + 22 + Math.random() * (TANK_RIGHT - TANK_LEFT - 44),
        h: 36 + Math.random() * 68,
        w: 6 + Math.random() * 5,
        phase: Math.random() * Math.PI * 2,
        hue: 145 + Math.random() * 32,
      });
    }

    bgBubbles = [];
    for (let i = 0; i < 36; i++) {
      bgBubbles.push({
        x: TANK_LEFT + Math.random() * (TANK_RIGHT - TANK_LEFT),
        y: WATER_Y + Math.random() * (FLOOR_Y - WATER_Y),
        r: 1.4 + Math.random() * 3.1,
        vy: 14 + Math.random() * 24,
        phase: Math.random() * Math.PI * 2,
      });
    }

    clouds = [
      { x: 180, y: 46, s: 1.0, spd: 8 },
      { x: 520, y: 36, s: 0.78, spd: 6 },
      { x: 890, y: 52, s: 1.15, spd: 10 },
      { x: 1120, y: 30, s: 0.65, spd: 5 },
    ];
  }

  function initStreamMotes() {
    streamMotes = [];
    for (let i = 0; i < currents.length; i++) {
      const c = currents[i];
      const count = Math.max(8, Math.round((c.y2 - c.y1) / 14));
      for (let j = 0; j < count; j++) {
        streamMotes.push({
          cIdx: i,
          x: TANK_LEFT + Math.random() * (TANK_RIGHT - TANK_LEFT),
          y: c.y1 + 10 + Math.random() * Math.max(10, c.y2 - c.y1 - 20),
          len: 16 + Math.random() * 28,
          alpha: 0.25 + Math.random() * 0.4,
          speedScale: 0.78 + Math.random() * 0.44,
        });
      }
    }
  }

  // ---- Stage Loader ----
  function loadStage(index, showHint = true) {
    stageIdx = clamp(index, 0, STAGES.length - 1);
    const st = STAGES[stageIdx];
    stageTime = 0;
    hull = maxHull;
    hitFlash = 0;
    screenShake = 0;
    particles = [];
    waveY.fill(0);
    waveV.fill(0);

    currents = st.currents.map((c) => ({ ...c }));
    obstacles = st.obstacles.map((o) => ({ ...o }));
    vents = st.vents.map((v) => ({ ...v }));
    gates = st.gates.map((g) => ({
      ...g,
      y: (g.minY + g.maxY) * 0.5,
      vy: 0,
    }));
    docks = st.docks.map((d) => ({
      ...d,
      occupiedBy: null,
      pulse: Math.random() * Math.PI * 2,
    }));
    pods = st.pods.map((p, idx) => ({
      id: idx,
      type: p.type,
      x: p.x,
      y: p.y,
      vx: 0,
      vy: 0,
      r: p.r,
      density: p.density,
      wasSubmerged: p.y > WATER_Y,
      docked: false,
      dockProgress: 0,
      dockTarget: null,
      tilt: 0,
      tiltV: 0,
      hurtCooldown: 0,
      buoyForce: 0,
      gravForce: 0,
      localFluid: getLocalWaterDensity(p.y),
      submergedFrac: 1,
    }));

    activePodIdx = 0;
    initStreamMotes();
    buildPodSelector();
    syncHud();
    syncControlPanel();

    if (showHint && st.tip) {
      showToast(st.tip, 4.2);
    }
  }

  function buildPodSelector() {
    podSelector.innerHTML = '';
    if (pods.length <= 1) return;
    pods.forEach((p, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pod-chip';
      const meta = POD_TYPES[p.type];
      btn.style.setProperty('--chip-color', meta.shell);
      btn.dataset.idx = String(idx);
      btn.innerHTML = `<span class="pod-swatch"></span><span>${idx + 1}. ${meta.name}</span>`;
      btn.addEventListener('click', () => {
        if (!p.docked) {
          selectPod(idx);
          Sound.click();
        }
      });
      podSelector.appendChild(btn);
    });
    updatePodSelectorUI();
  }

  function updatePodSelectorUI() {
    const chips = podSelector.querySelectorAll('.pod-chip');
    chips.forEach((chip) => {
      const idx = Number(chip.dataset.idx);
      const pod = pods[idx];
      chip.classList.toggle('selected', idx === activePodIdx && pod && !pod.docked);
      chip.classList.toggle('docked', Boolean(pod && pod.docked));
    });
  }

  function selectPod(idx) {
    if (idx < 0 || idx >= pods.length) return;
    activePodIdx = idx;
    updatePodSelectorUI();
    syncControlPanel();
  }

  function selectNextActivePod() {
    for (let step = 1; step <= pods.length; step++) {
      const i = (activePodIdx + step) % pods.length;
      if (!pods[i].docked) {
        selectPod(i);
        Sound.click();
        return;
      }
    }
  }

  function syncHud() {
    hudStage.textContent = `${stageIdx + 1} / ${STAGES.length}`;
    hudStageName.textContent = STAGES[stageIdx].name;
    const dockedCount = pods.filter((p) => p.docked).length;
    hudDocked.textContent = `${dockedCount} / ${pods.length}`;
    hudTime.textContent = formatTime(stageTime);

    hullPips.innerHTML = '';
    for (let i = 0; i < maxHull; i++) {
      const pip = document.createElement('span');
      pip.className = i < hull ? 'hull-pip' : 'hull-pip lost';
      hullPips.appendChild(pip);
    }
  }

  function syncControlPanel() {
    const pod = pods[activePodIdx];
    if (!pod) return;
    densitySlider.value = pod.density.toFixed(2);
    podDensityVal.textContent = pod.density.toFixed(2);
    waterDensityVal.textContent = pod.localFluid.toFixed(2);
    const pct = ((pod.localFluid - MIN_DENSITY) / (MAX_DENSITY - MIN_DENSITY)) * 100;
    fluidMarker.style.left = `${clamp(pct, 0, 100)}%`;
    updatePodSelectorUI();
  }

  // ---- Screen / Mode Transitions ----
  function startGame() {
    Sound.unlock();
    Sound.click();
    mode = 'playing';
    totalTime = 0;
    totalStars = 0;
    stageStars = [];
    titleOverlay.classList.add('hidden');
    clearOverlay.classList.add('hidden');
    victoryOverlay.classList.add('hidden');
    hud.classList.remove('hidden');
    controlPanel.classList.remove('hidden');
    loadStage(0, true);
  }

  function triggerStageClear() {
    const st = STAGES[stageIdx];
    const stars = (hull === maxHull ? 1 : 0) + (stageTime <= st.parTime ? 1 : 0) + 1;
    stageStars[stageIdx] = stars;
    totalTime += stageTime;
    totalStars = stageStars.reduce((a, b) => a + (b || 0), 0);
    Sound.stageClear();

    if (stageIdx >= STAGES.length - 1) {
      mode = 'victory';
      victoryTime.textContent = formatTime(totalTime);
      victoryStars.textContent = `${totalStars} / ${STAGES.length * 3}`;
      hud.classList.add('hidden');
      controlPanel.classList.add('hidden');
      victoryOverlay.classList.remove('hidden');
    } else {
      mode = 'clear';
      clearTitle.textContent = `${st.name} Cleared!`;
      clearTime.textContent = formatTime(stageTime);
      clearHull.textContent = `${hull} / ${maxHull}`;
      clearStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      clearOverlay.classList.remove('hidden');
    }
  }

  // ---- Physics Update ----
  function resolveCircleRect(pod, rx, ry, rw, rh, isHardImpact = true) {
    const cx = clamp(pod.x, rx, rx + rw);
    const cy = clamp(pod.y, ry, ry + rh);
    let dx = pod.x - cx;
    let dy = pod.y - cy;
    let distSq = dx * dx + dy * dy;

    if (distSq >= pod.r * pod.r) return;

    let dist = Math.sqrt(distSq);
    let nx = 0;
    let ny = -1;
    let overlap = 0;

    if (dist > 0.0001) {
      nx = dx / dist;
      ny = dy / dist;
      overlap = pod.r - dist;
    } else {
      // Pod center inside rectangle: push out nearest edge
      const left = Math.abs(pod.x - rx);
      const right = Math.abs(rx + rw - pod.x);
      const top = Math.abs(pod.y - ry);
      const bottom = Math.abs(ry + rh - pod.y);
      const m = Math.min(left, right, top, bottom);
      if (m === left) { nx = -1; ny = 0; overlap = left + pod.r; }
      else if (m === right) { nx = 1; ny = 0; overlap = right + pod.r; }
      else if (m === top) { nx = 0; ny = -1; overlap = top + pod.r; }
      else { nx = 0; ny = 1; overlap = bottom + pod.r; }
    }

    pod.x += nx * overlap;
    pod.y += ny * overlap;

    const vn = pod.vx * nx + pod.vy * ny;
    if (vn < 0) {
      const impact = -vn;
      const restitution = 0.28;
      pod.vx -= (1 + restitution) * vn * nx;
      pod.vy -= (1 + restitution) * vn * ny;
      // Friction along tangent
      const tx = -ny;
      const ty = nx;
      const vt = pod.vx * tx + pod.vy * ty;
      pod.vx -= vt * 0.14 * tx;
      pod.vy -= vt * 0.14 * ty;

      if (impact > 55) {
        Sound.bump(impact);
        spawnBubble(cx, cy, nx * 22, -25, 2.5 + Math.random() * 2);
      }

      if (isHardImpact && impact > 265 && pod.hurtCooldown <= 0 && mode === 'playing') {
        damageHull(cx, cy);
        pod.hurtCooldown = 1.0;
      }
    }
  }

  function damageHull(x, y) {
    hull = Math.max(0, hull - 1);
    hitFlash = 0.35;
    screenShake = 8;
    Sound.hurt();
    syncHud();
    for (let i = 0; i < 10; i++) {
      particles.push({
        kind: 'spark',
        x,
        y,
        vx: (Math.random() - 0.5) * 200,
        vy: (Math.random() - 0.5) * 200,
        r: 2.5 + Math.random() * 2.5,
        life: 0.4,
        maxLife: 0.4,
        color: '#ff9b7a',
      });
    }
    if (hull <= 0) {
      showToast('Hull breached! Resetting stage...', 2.2);
      loadStage(stageIdx, false);
    }
  }

  function updateWaves(dt) {
    const k = 95;
    const damp = 0.94;
    const spread = 0.22;

    for (let i = 0; i < WAVE_NODES; i++) {
      waveV[i] += -k * waveY[i] * dt;
      waveV[i] *= Math.pow(damp, dt * 60);
      waveY[i] += waveV[i] * dt;
    }

    const leftDelta = new Float32Array(WAVE_NODES);
    const rightDelta = new Float32Array(WAVE_NODES);
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < WAVE_NODES; i++) {
        if (i > 0) {
          leftDelta[i] = spread * (waveY[i] - waveY[i - 1]);
          waveV[i - 1] += leftDelta[i];
        }
        if (i < WAVE_NODES - 1) {
          rightDelta[i] = spread * (waveY[i] - waveY[i + 1]);
          waveV[i + 1] += rightDelta[i];
        }
      }
      for (let i = 0; i < WAVE_NODES; i++) {
        if (i > 0) waveY[i - 1] += leftDelta[i] * 0.14;
        if (i < WAVE_NODES - 1) waveY[i + 1] += rightDelta[i] * 0.14;
      }
    }
  }

  function adjustActivePodDensity(delta) {
    const pod = pods[activePodIdx];
    if (!pod || pod.docked || mode !== 'playing') return;
    const prev = pod.density;
    pod.density = clamp(pod.density + delta, MIN_DENSITY, MAX_DENSITY);
    if (Math.abs(pod.density - prev) > 0.0005) {
      const rising = delta < 0;
      Sound.bubble(rising);
      if (Math.random() < 0.65) {
        spawnBubble(
          pod.x + (Math.random() - 0.5) * pod.r * 0.9,
          rising ? pod.y + pod.r * 0.5 : pod.y - pod.r * 0.6,
          pod.vx * 0.25,
          rising ? -28 : -58,
          2 + Math.random() * 2.8
        );
      }
    }
    syncControlPanel();
  }

  function setNeutralBuoyancy() {
    const pod = pods[activePodIdx];
    if (!pod || pod.docked || mode !== 'playing') return;
    pod.density = clamp(pod.localFluid, MIN_DENSITY, MAX_DENSITY);
    Sound.click();
    for (let i = 0; i < 6; i++) {
      spawnBubble(
        pod.x + (Math.random() - 0.5) * pod.r,
        pod.y,
        (Math.random() - 0.5) * 40,
        -25 - Math.random() * 25,
        2.4
      );
    }
    syncControlPanel();
  }

  function update(dt) {
    elapsed += dt;

    if (hitFlash > 0) hitFlash = Math.max(0, hitFlash - dt);
    if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 26);
    if (toastTimer > 0) toastTimer = Math.max(0, toastTimer - dt);

    // Move clouds
    for (const c of clouds) {
      c.x += c.spd * dt;
      if (c.x > WORLD_W + 130) c.x = -130;
    }

    // Background bubbles
    for (const b of bgBubbles) {
      b.y -= b.vy * dt;
      b.x += Math.sin(elapsed * 2 + b.phase) * 10 * dt;
      if (b.y < WATER_Y + 4) {
        b.y = FLOOR_Y - 4;
        b.x = TANK_LEFT + Math.random() * (TANK_RIGHT - TANK_LEFT);
      }
    }

    // Vent ambient bubbles
    for (const v of vents) {
      if (Math.random() < dt * 26) {
        spawnBubble(
          v.x + (Math.random() - 0.5) * v.w * 0.78,
          v.y - 6,
          (Math.random() - 0.5) * 18,
          -140 - Math.random() * 70,
          2.2 + Math.random() * 4.2,
          'rgba(205, 252, 255, 0.8)'
        );
      }
    }

    // Oscillating floodgates
    for (const g of gates) {
      const prevY = g.y;
      const mid = (g.minY + g.maxY) * 0.5;
      const amp = (g.maxY - g.minY) * 0.5;
      g.y = mid + Math.sin(elapsed * g.speed + g.phase) * amp;
      g.vy = (g.y - prevY) / Math.max(0.001, dt);
    }

    // Stream motes follow currents
    for (const m of streamMotes) {
      const c = currents[m.cIdx];
      if (!c) continue;
      m.x += c.vx * m.speedScale * dt;
      if (c.vx > 0 && m.x > TANK_RIGHT + m.len) m.x = TANK_LEFT - m.len;
      if (c.vx < 0 && m.x < TANK_LEFT - m.len) m.x = TANK_RIGHT + m.len;
    }

    // Title attract mode gently bobs pods
    if (mode === 'title') {
      updateWaves(dt);
      const demo = pods[0];
      if (demo) {
        demo.density = 0.96 + Math.sin(elapsed * 0.85) * 0.34;
        demo.y = 390 + Math.sin(elapsed * 0.85 - 0.6) * 145;
        demo.x = 590 + Math.sin(elapsed * 0.36) * 280;
        demo.tilt = Math.cos(elapsed * 0.85) * 0.1;
        demo.submergedFrac = 1;
        demo.localFluid = 1.0;
        if (Math.random() < dt * 8) {
          spawnBubble(demo.x + (Math.random() - 0.5) * 18, demo.y + demo.r * 0.6, 0, -45, 2.5);
        }
      }
      updateParticles(dt);
      return;
    }

    if (mode !== 'playing') {
      updateWaves(dt);
      updateParticles(dt);
      return;
    }

    // Active play timer
    stageTime += dt;
    hudTime.textContent = formatTime(stageTime);

    // Handle continuous buoyancy adjustments (keyboard + hold buttons)
    let inputDir = holdDir;
    if (keys.has('ArrowUp') || keys.has('KeyW')) inputDir = -1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) inputDir = 1;
    if (inputDir !== 0) {
      adjustActivePodDensity(inputDir * BALLAST_RATE * dt);
    }

    // Integrate each pod with Archimedes' buoyancy + fluid drag + currents
    for (const pod of pods) {
      if (pod.hurtCooldown > 0) pod.hurtCooldown = Math.max(0, pod.hurtCooldown - dt);

      if (pod.docked && pod.dockTarget) {
        pod.x = lerp(pod.x, pod.dockTarget.x, dt * 6);
        pod.y = lerp(pod.y, pod.dockTarget.y, dt * 6);
        pod.vx *= 0.85;
        pod.vy *= 0.85;
        pod.tilt = lerp(pod.tilt, 0, dt * 6);
        pod.dockProgress = Math.min(1, pod.dockProgress + dt * 2.5);
        continue;
      }

      const surfY = waterSurfaceY(pod.x);
      const top = pod.y - pod.r;
      const bottom = pod.y + pod.r;
      const subFrac = clamp((bottom - surfY) / (2 * pod.r), 0, 1);
      pod.submergedFrac = subFrac;

      const isSub = subFrac > 0.08;
      if (isSub !== pod.wasSubmerged && Math.abs(pod.vy) > 40) {
        splashAt(pod.x, clamp(pod.vy * 0.45, -180, 180));
      }
      pod.wasSubmerged = isSub;

      // Fluid density at pod center
      const fluidDensity = subFrac > 0 ? getLocalWaterDensity(pod.y) : 0.0012;
      pod.localFluid = fluidDensity;

      // Archimedes Principle:
      // Downward gravity acceleration = +g
      // Upward buoyant acceleration   = -g * (fluidDensity * subFrac) / pod.density
      const buoyRatio = (fluidDensity * subFrac) / pod.density;
      const ayBuoy = -GRAVITY * buoyRatio;
      const ayGrav = GRAVITY;
      pod.gravForce = pod.density; // normalized for visual force arrow
      pod.buoyForce = fluidDensity * subFrac;

      // Currents & bubble vents
      const cur = subFrac > 0 ? getCurrentAt(pod.x, pod.y) : { vx: 0, vy: 0 };
      const relVx = pod.vx - cur.vx;
      const relVy = pod.vy;

      // Fluid drag proportional to submerged fraction
      const dragLin = 0.2 + subFrac * 2.45;
      const dragQuad = subFrac * 0.0032;
      const axDrag = -(relVx * dragLin + relVx * Math.abs(relVx) * dragQuad);
      const ayDrag = -(relVy * (0.2 + subFrac * 2.85) + relVy * Math.abs(relVy) * dragQuad);

      const ayVent = subFrac * cur.vy;

      pod.vx += axDrag * dt;
      pod.vy += (ayGrav + ayBuoy + ayDrag + ayVent) * dt;

      // Clamp maximum velocity for clean, forgiving feel
      const speed = Math.hypot(pod.vx, pod.vy);
      if (speed > 420) {
        const s = 420 / speed;
        pod.vx *= s;
        pod.vy *= s;
      }

      pod.x += pod.vx * dt;
      pod.y += pod.vy * dt;

      // Gentle sway/tilt based on horizontal acceleration
      const targetTilt = clamp(pod.vx * 0.0016, -0.24, 0.24);
      pod.tiltV += (targetTilt - pod.tilt) * 28 * dt;
      pod.tiltV *= Math.pow(0.84, dt * 60);
      pod.tilt += pod.tiltV * dt;

      // Keep inside tank walls and seabed floor
      if (pod.x - pod.r < TANK_LEFT) {
        pod.x = TANK_LEFT + pod.r;
        if (pod.vx < 0) pod.vx = -pod.vx * 0.35;
      }
      if (pod.x + pod.r > TANK_RIGHT) {
        pod.x = TANK_RIGHT - pod.r;
        if (pod.vx > 0) pod.vx = -pod.vx * 0.35;
      }
      if (pod.y + pod.r > FLOOR_Y) {
        pod.y = FLOOR_Y - pod.r;
        if (pod.vy > 0) {
          if (pod.vy > 85) Sound.bump(pod.vy);
          pod.vy = -pod.vy * 0.22;
          pod.vx *= 0.9;
        }
      }
      if (pod.y - pod.r < 28) {
        pod.y = 28 + pod.r;
        if (pod.vy < 0) pod.vy = 0;
      }

      // Resolve obstacles
      for (const o of obstacles) {
        resolveCircleRect(pod, o.x, o.y, o.w, o.h, true);
      }

      // Resolve moving floodgates
      for (const g of gates) {
        resolveCircleRect(pod, g.x, g.y, g.w, g.h, true);
      }

      // Gentle bubbles trailing moving pods
      if (subFrac > 0.3 && speed > 70 && Math.random() < dt * 11) {
        spawnBubble(
          pod.x - pod.vx * 0.08 + (Math.random() - 0.5) * pod.r,
          pod.y + (Math.random() - 0.5) * pod.r * 0.6,
          0,
          -32,
          1.8 + Math.random() * 2.2
        );
      }

      // Check matching dock capture!
      for (const d of docks) {
        if (d.occupiedBy !== null || d.type !== pod.type) continue;
        const dx = pod.x - d.x;
        const dy = pod.y - d.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 62) {
          // Soft magnetic docking guide when close
          pod.vx += (-dx * 4.5 - pod.vx * 2.5) * dt;
          pod.vy += (-dy * 4.5 - pod.vy * 2.5) * dt;
        }
        if (dist < 30 && speed < 150) {
          pod.docked = true;
          pod.dockTarget = d;
          d.occupiedBy = pod.id;
          Sound.dock();
          for (let i = 0; i < 16; i++) {
            const ang = (i / 16) * Math.PI * 2;
            particles.push({
              kind: 'spark',
              x: d.x,
              y: d.y,
              vx: Math.cos(ang) * (70 + Math.random() * 80),
              vy: Math.sin(ang) * (70 + Math.random() * 80),
              r: 3 + Math.random() * 2.5,
              life: 0.65,
              maxLife: 0.65,
              color: POD_TYPES[pod.type].glow,
            });
          }
          syncHud();
          // Select next undocked pod automatically
          if (pods.some((p) => !p.docked)) {
            if (pod.id === activePodIdx) selectNextActivePod();
          } else {
            triggerStageClear();
          }
          break;
        }
      }
    }

    // Pod-to-pod elastic collisions
    for (let i = 0; i < pods.length; i++) {
      for (let j = i + 1; j < pods.length; j++) {
        const a = pods[i];
        const b = pods[j];
        if (a.docked || b.docked) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.r + b.r;
        if (dist > 0.001 && dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.5;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            const jImp = -(1 + 0.45) * vn * 0.5;
            a.vx -= jImp * nx;
            a.vy -= jImp * ny;
            b.vx += jImp * nx;
            b.vy += jImp * ny;
            if (-vn > 40) Sound.bump(-vn);
          }
        }
      }
    }

    updateWaves(dt);
    updateParticles(dt);

    // Keep gauge water-density marker synced smoothly
    const ap = pods[activePodIdx];
    if (ap) {
      waterDensityVal.textContent = ap.localFluid.toFixed(2);
      const pct = ((ap.localFluid - MIN_DENSITY) / (MAX_DENSITY - MIN_DENSITY)) * 100;
      fluidMarker.style.left = `${clamp(pct, 0, 100)}%`;
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      if (p.kind === 'drop') {
        p.vy += 480 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y > WATER_Y + 4 && p.vy > 0) p.life = 0;
      } else if (p.kind === 'bubble') {
        p.y += p.vy * dt;
        p.x += (p.vx + Math.sin(elapsed * 6 + i) * 14) * dt;
        if (p.y < WATER_Y + 2) p.life = 0;
      } else if (p.kind === 'spark') {
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }
  }

  // ---- Rendering ----
  function render() {
    const { dpr, cssW, cssH, scale, offsetX, offsetY } = view;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Deep maritime bleed behind the virtual tank
    const bgGrad = ctx.createLinearGradient(0, 0, 0, cssH);
    bgGrad.addColorStop(0, '#0d2e42');
    bgGrad.addColorStop(1, '#071b27');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    // Camera shake
    const sx = screenShake > 0 ? (Math.random() - 0.5) * screenShake : 0;
    const sy = screenShake > 0 ? (Math.random() - 0.5) * screenShake : 0;

    ctx.save();
    ctx.translate(offsetX + sx, offsetY + sy);
    ctx.scale(scale, scale);

    // Clip cleanly to rounded aquarium frame
    ctx.save();
    roundRectPath(ctx, TANK_LEFT, 16, TANK_RIGHT - TANK_LEFT, WORLD_H - 32, 22);
    ctx.clip();

    drawSky();
    drawWaterBackground();
    drawGodRays();
    drawCurrentLayers();
    drawBrineLayer();
    drawKelp();
    drawVents();
    drawDocks();
    drawObstacles();
    drawGates();
    drawSeabed();
    drawBgBubbles();
    drawPods();
    drawParticles();
    drawWaterSurface();

    ctx.restore();

    // Brass-glass frame border around the harbor tank
    drawTankFrame();

    // Subtle in-world tip toast near top of water tank
    if (toastTimer > 0 && mode === 'playing') {
      drawToast();
    }

    // Brief damage flash
    if (hitFlash > 0) {
      ctx.fillStyle = `rgba(255, 95, 70, ${hitFlash * 0.45})`;
      ctx.fillRect(TANK_LEFT, 16, TANK_RIGHT - TANK_LEFT, WORLD_H - 32);
    }

    ctx.restore();
  }

  function roundRectPath(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function drawSky() {
    const g = ctx.createLinearGradient(0, 16, 0, WATER_Y + 8);
    g.addColorStop(0, '#8dd5f2');
    g.addColorStop(0.55, '#cdeefa');
    g.addColorStop(1, '#fff3d6');
    ctx.fillStyle = g;
    ctx.fillRect(TANK_LEFT, 16, TANK_RIGHT - TANK_LEFT, WATER_Y);

    // Warm morning sun
    const sunX = 240;
    const sunY = 74;
    const sg = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 90);
    sg.addColorStop(0, 'rgba(255, 250, 224, 0.98)');
    sg.addColorStop(0.35, 'rgba(255, 232, 163, 0.55)');
    sg.addColorStop(1, 'rgba(255, 232, 163, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 90, 0, Math.PI * 2);
    ctx.fill();

    // Distant lighthouse & harbor island
    ctx.fillStyle = '#5c93a8';
    ctx.beginPath();
    ctx.moveTo(850, WATER_Y + 4);
    ctx.quadraticCurveTo(960, 88, 1085, WATER_Y + 4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f5f2e6';
    ctx.fillRect(962, 74, 14, 34);
    ctx.fillStyle = '#d9534f';
    ctx.fillRect(962, 84, 14, 8);
    ctx.beginPath();
    ctx.moveTo(958, 74);
    ctx.lineTo(969, 62);
    ctx.lineTo(980, 74);
    ctx.closePath();
    ctx.fill();

    // Soft drifting clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    for (const c of clouds) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, 18 * c.s, 0, Math.PI * 2);
      ctx.arc(c.x + 18 * c.s, c.y - 6 * c.s, 22 * c.s, 0, Math.PI * 2);
      ctx.arc(c.x + 40 * c.s, c.y, 16 * c.s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawWaterBackground() {
    const g = ctx.createLinearGradient(0, WATER_Y, 0, FLOOR_Y + 20);
    g.addColorStop(0, '#1aa5be');
    g.addColorStop(0.28, '#137799');
    g.addColorStop(0.68, '#0b4a6e');
    g.addColorStop(1, '#082c47');
    ctx.fillStyle = g;
    ctx.fillRect(TANK_LEFT, WATER_Y - 12, TANK_RIGHT - TANK_LEFT, WORLD_H - WATER_Y);

    // Distant silhouette ridges for parallax depth
    ctx.fillStyle = 'rgba(6, 36, 56, 0.34)';
    ctx.beginPath();
    ctx.moveTo(TANK_LEFT, FLOOR_Y + 20);
    ctx.lineTo(TANK_LEFT, 505);
    ctx.quadraticCurveTo(220, 420, 410, 510);
    ctx.quadraticCurveTo(640, 390, 860, 520);
    ctx.quadraticCurveTo(1040, 445, TANK_RIGHT, 510);
    ctx.lineTo(TANK_RIGHT, FLOOR_Y + 20);
    ctx.closePath();
    ctx.fill();
  }

  function drawGodRays() {
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const rx = 140 + i * 190 + Math.sin(elapsed * 0.45 + i * 1.4) * 28;
      const rw = 55 + (i % 3) * 28;
      const rg = ctx.createLinearGradient(rx, WATER_Y, rx + 120, FLOOR_Y - 40);
      rg.addColorStop(0, 'rgba(182, 248, 255, 0.16)');
      rg.addColorStop(0.6, 'rgba(130, 232, 245, 0.05)');
      rg.addColorStop(1, 'rgba(130, 232, 245, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(rx, WATER_Y);
      ctx.lineTo(rx + rw, WATER_Y);
      ctx.lineTo(rx + rw + 165, FLOOR_Y - 20);
      ctx.lineTo(rx + 95, FLOOR_Y - 20);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCurrentLayers() {
    for (let i = 0; i < currents.length; i++) {
      const c = currents[i];
      if (Math.abs(c.vx) < 1) continue;
      const dir = c.vx > 0 ? 1 : -1;

      // Subtle translucent band
      ctx.fillStyle = dir > 0
        ? 'rgba(102, 238, 255, 0.055)'
        : 'rgba(148, 224, 210, 0.065)';
      ctx.fillRect(TANK_LEFT, c.y1, TANK_RIGHT - TANK_LEFT, c.y2 - c.y1);

      // Animated directional chevron signs along middle of band
      const midY = (c.y1 + c.y2) * 0.5;
      const spacing = 148;
      const shift = ((elapsed * c.vx * 0.45) % spacing + spacing) % spacing;
      ctx.strokeStyle = 'rgba(206, 250, 255, 0.22)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let x = TANK_LEFT - spacing + shift; x < TANK_RIGHT + spacing; x += spacing) {
        ctx.beginPath();
        ctx.moveTo(x - 10 * dir, midY - 12);
        ctx.lineTo(x + 6 * dir, midY);
        ctx.lineTo(x - 10 * dir, midY + 12);
        ctx.stroke();
      }
    }

    // Drifting stream motes
    ctx.lineCap = 'round';
    for (const m of streamMotes) {
      const c = currents[m.cIdx];
      if (!c) continue;
      ctx.strokeStyle = `rgba(218, 252, 255, ${m.alpha})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(m.x + (c.vx > 0 ? -m.len : m.len), m.y);
      ctx.stroke();
    }
  }

  function drawBrineLayer() {
    const st = STAGES[stageIdx];
    if (st.brineY === null) return;

    const by = st.brineY;
    const bg = ctx.createLinearGradient(0, by, 0, FLOOR_Y + 10);
    bg.addColorStop(0, 'rgba(240, 200, 74, 0.28)');
    bg.addColorStop(0.25, 'rgba(196, 152, 48, 0.24)');
    bg.addColorStop(1, 'rgba(116, 98, 30, 0.36)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(TANK_LEFT, FLOOR_Y + 20);
    ctx.lineTo(TANK_LEFT, by);
    for (let x = TANK_LEFT; x <= TANK_RIGHT; x += 24) {
      ctx.lineTo(x, by + Math.sin(elapsed * 2.2 + x * 0.025) * 4);
    }
    ctx.lineTo(TANK_RIGHT, FLOOR_Y + 20);
    ctx.closePath();
    ctx.fill();

    // Shimmering halocline ribbon
    ctx.strokeStyle = 'rgba(255, 229, 133, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = TANK_LEFT; x <= TANK_RIGHT; x += 20) {
      const y = by + Math.sin(elapsed * 2.2 + x * 0.025) * 4;
      if (x === TANK_LEFT) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Subtle density badge on left edge
    ctx.save();
    ctx.fillStyle = 'rgba(20, 42, 48, 0.65)';
    roundRectPath(ctx, TANK_LEFT + 14, by + 12, 136, 24, 12);
    ctx.fill();
    ctx.fillStyle = '#ffe285';
    ctx.font = 'bold 11.5px "Segoe UI", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(`DENSE BRINE · ρ ${st.brineDensity.toFixed(2)}`, TANK_LEFT + 26, by + 24);
    ctx.restore();
  }

  function drawKelp() {
    ctx.save();
    for (const k of kelpBlades) {
      const sway = Math.sin(elapsed * 1.5 + k.phase) * 14;
      ctx.strokeStyle = `hsla(${k.hue}, 52%, 34%, 0.55)`;
      ctx.lineWidth = k.w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(k.x, FLOOR_Y + 6);
      ctx.quadraticCurveTo(k.x + sway * 0.5, FLOOR_Y - k.h * 0.5, k.x + sway, FLOOR_Y - k.h);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawVents() {
    for (const v of vents) {
      // Shimmering updraft column
      const vg = ctx.createLinearGradient(v.x, v.y, v.x, v.topY);
      vg.addColorStop(0, 'rgba(180, 255, 255, 0.28)');
      vg.addColorStop(0.7, 'rgba(155, 245, 255, 0.12)');
      vg.addColorStop(1, 'rgba(155, 245, 255, 0)');
      ctx.fillStyle = vg;
      ctx.fillRect(v.x - v.w * 0.5, v.topY, v.w, v.y - v.topY);

      // Rising subtle chevrons inside vent
      const chevSpacing = 54;
      const offset = (elapsed * 125) % chevSpacing;
      ctx.strokeStyle = 'rgba(218, 255, 255, 0.35)';
      ctx.lineWidth = 2.5;
      for (let y = v.y - 20 - offset; y > v.topY; y -= chevSpacing) {
        ctx.beginPath();
        ctx.moveTo(v.x - 14, y + 8);
        ctx.lineTo(v.x, y - 4);
        ctx.lineTo(v.x + 14, y + 8);
        ctx.stroke();
      }

      // Metallic vent grate on seabed
      ctx.fillStyle = '#253f4e';
      roundRectPath(ctx, v.x - v.w * 0.54, v.y - 14, v.w * 1.08, 20, 6);
      ctx.fill();
      ctx.strokeStyle = '#6bb4c7';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawDocks() {
    for (const d of docks) {
      const meta = POD_TYPES[d.type];
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3.6 + d.pulse);
      const locked = d.occupiedBy !== null;

      ctx.save();
      // Glowing capture halo
      const rg = ctx.createRadialGradient(d.x, d.y, 12, d.x, d.y, locked ? 68 : 62 + pulse * 14);
      rg.addColorStop(0, locked ? `${meta.glow}aa` : `${meta.glow}55`);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(d.x, d.y, locked ? 68 : 76, 0, Math.PI * 2);
      ctx.fill();

      // Dashed brass docking cradle ring
      ctx.strokeStyle = locked ? meta.glow : meta.shell;
      ctx.lineWidth = locked ? 4 : 3;
      ctx.setLineDash(locked ? [] : [9, 7]);
      ctx.beginPath();
      ctx.arc(d.x, d.y, 38 + (locked ? 0 : pulse * 3), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Subtle inner label
      ctx.fillStyle = locked ? '#ffffff' : meta.rim;
      ctx.font = '800 10.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (!locked) {
        ctx.fillText('DOCK', d.x, d.y - 48);
      } else {
        ctx.fillText('✓ LOCKED', d.x, d.y - 49);
      }
      ctx.restore();
    }
  }

  function drawObstacles() {
    for (const o of obstacles) {
      const rg = ctx.createLinearGradient(o.x, o.y, o.x + o.w, o.y + o.h);
      rg.addColorStop(0, '#44606f');
      rg.addColorStop(0.5, '#2b4452');
      rg.addColorStop(1, '#1a2f3b');

      ctx.fillStyle = rg;
      roundRectPath(ctx, o.x, o.y, o.w, o.h, 12);
      ctx.fill();

      // Subtle rim highlight
      ctx.strokeStyle = 'rgba(173, 224, 236, 0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Sand/moss cap along top edge for warm sunlit readability
      if (o.moss && o.y > WATER_Y + 20) {
        ctx.fillStyle = 'rgba(116, 194, 152, 0.55)';
        ctx.beginPath();
        ctx.moveTo(o.x + 10, o.y);
        ctx.lineTo(o.x + o.w - 10, o.y);
        ctx.quadraticCurveTo(o.x + o.w - 6, o.y + 11, o.x + o.w - 18, o.y + 9);
        ctx.quadraticCurveTo(o.x + o.w * 0.5, o.y + 15, o.x + 16, o.y + 9);
        ctx.quadraticCurveTo(o.x + 6, o.y + 11, o.x + 10, o.y);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function drawGates() {
    for (const g of gates) {
      // Brass guide rail
      ctx.strokeStyle = 'rgba(245, 200, 102, 0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(g.x + g.w * 0.5, WATER_Y);
      ctx.lineTo(g.x + g.w * 0.5, FLOOR_Y);
      ctx.stroke();

      // Moving gate slab
      const gg = ctx.createLinearGradient(g.x, g.y, g.x + g.w, g.y);
      gg.addColorStop(0, '#d6a043');
      gg.addColorStop(0.5, '#f2c86b');
      gg.addColorStop(1, '#9c6c20');
      ctx.fillStyle = gg;
      roundRectPath(ctx, g.x, g.y, g.w, g.h, 8);
      ctx.fill();

      // Hazard diagonal stripes
      ctx.save();
      roundRectPath(ctx, g.x, g.y, g.w, g.h, 8);
      ctx.clip();
      ctx.strokeStyle = 'rgba(28, 34, 42, 0.28)';
      ctx.lineWidth = 8;
      for (let sy = -20; sy < g.h + 40; sy += 24) {
        ctx.beginPath();
        ctx.moveTo(g.x - 10, g.y + sy);
        ctx.lineTo(g.x + g.w + 10, g.y + sy + 18);
        ctx.stroke();
      }
      ctx.restore();

      ctx.strokeStyle = '#5c4014';
      ctx.lineWidth = 2;
      roundRectPath(ctx, g.x, g.y, g.w, g.h, 8);
      ctx.stroke();
    }
  }

  function drawSeabed() {
    const sg = ctx.createLinearGradient(0, FLOOR_Y - 12, 0, WORLD_H);
    sg.addColorStop(0, '#c7b07b');
    sg.addColorStop(0.35, '#9d8354');
    sg.addColorStop(1, '#5e4c2e');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(TANK_LEFT, WORLD_H);
    ctx.lineTo(TANK_LEFT, FLOOR_Y);
    for (let x = TANK_LEFT; x <= TANK_RIGHT; x += 40) {
      const bump = Math.sin(x * 0.014) * 3 + Math.cos(x * 0.032) * 2;
      ctx.lineTo(x, FLOOR_Y + bump);
    }
    ctx.lineTo(TANK_RIGHT, WORLD_H);
    ctx.closePath();
    ctx.fill();
  }

  function drawBgBubbles() {
    ctx.fillStyle = 'rgba(210, 248, 255, 0.28)';
    for (const b of bgBubbles) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPods() {
    for (let i = 0; i < pods.length; i++) {
      const p = pods[i];
      const meta = POD_TYPES[p.type];
      const isSelected = mode === 'playing' && i === activePodIdx && !p.docked;

      ctx.save();
      ctx.translate(p.x, p.y);

      // Selection reticle ring
      if (isSelected) {
        ctx.save();
        ctx.strokeStyle = meta.rim;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([7, 6]);
        ctx.rotate(elapsed * 0.8);
        ctx.beginPath();
        ctx.arc(0, 0, p.r + 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.rotate(p.tilt);

      // Soft ambient shadow/glow
      const halo = ctx.createRadialGradient(0, 0, p.r * 0.5, 0, 0, p.r + 14);
      halo.addColorStop(0, `${meta.glow}44`);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, p.r + 14, 0, Math.PI * 2);
      ctx.fill();

      // Outer brass/painted hull ring
      const hullGrad = ctx.createLinearGradient(-p.r, -p.r, p.r, p.r);
      hullGrad.addColorStop(0, meta.glow);
      hullGrad.addColorStop(0.5, meta.shell);
      hullGrad.addColorStop(1, meta.shellDark);
      ctx.fillStyle = hullGrad;
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.fill();

      // Inner cutaway glass ballast chamber — shows exact water fill!
      const innerR = p.r * 0.72;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, innerR, 0, Math.PI * 2);
      ctx.clip();

      // Air pocket background (light cyan air)
      ctx.fillStyle = 'rgba(232, 251, 255, 0.9)';
      ctx.fillRect(-innerR, -innerR, innerR * 2, innerR * 2);

      // Internal ballast water level mapped cleanly from density
      const fillFrac = clamp((p.density - MIN_DENSITY) / (MAX_DENSITY - MIN_DENSITY), 0.06, 0.95);
      const waterTop = innerR - fillFrac * (innerR * 2);
      ctx.fillStyle = '#0f6a8c';
      ctx.beginPath();
      ctx.moveTo(-innerR, innerR + 4);
      ctx.lineTo(-innerR, waterTop);
      ctx.quadraticCurveTo(0, waterTop + Math.sin(elapsed * 5 + i) * 3, innerR, waterTop);
      ctx.lineTo(innerR, innerR + 4);
      ctx.closePath();
      ctx.fill();

      // Specular glass sheen
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.beginPath();
      ctx.ellipse(-innerR * 0.35, -innerR * 0.4, innerR * 0.32, innerR * 0.16, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Outer rim stroke + brass rivets
      ctx.strokeStyle = meta.rim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.r - 1, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = meta.shellDark;
      for (let rIdx = 0; rIdx < 8; rIdx++) {
        const ang = (rIdx / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * (p.r * 0.86), Math.sin(ang) * (p.r * 0.86), 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Live density numeral tucked cleanly beneath pod when not docked
      ctx.rotate(-p.tilt);
      if (mode === 'playing' && !p.docked) {
        ctx.fillStyle = 'rgba(7, 26, 38, 0.72)';
        roundRectPath(ctx, -22, p.r + 6, 44, 16, 8);
        ctx.fill();
        ctx.fillStyle = '#f2fcff';
        ctx.font = 'bold 10.5px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.density.toFixed(2), 0, p.r + 14);
      }

      // Diegetic Archimedes Force Vectors (Fb upward vs Fg downward)
      if (showVectors && isSelected && mode === 'playing') {
        const fbLen = Math.min(64, p.buoyForce * 38);
        const fgLen = Math.min(64, p.gravForce * 38);
        drawForceArrow(p.r + 18, 0, -fbLen, '#45f5de', 'Fb');
        drawForceArrow(-p.r - 18, 0, fgLen, '#ff8e6e', 'Fg');
      }

      ctx.restore();
    }
  }

  function drawForceArrow(x, y, dy, color, label) {
    if (Math.abs(dy) < 6) return;
    const tipY = y + dy;
    const dir = dy < 0 ? -1 : 1;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, tipY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x, tipY + 4 * dir);
    ctx.lineTo(x - 5.5, tipY - 5 * dir);
    ctx.lineTo(x + 5.5, tipY - 5 * dir);
    ctx.closePath();
    ctx.fill();

    ctx.font = 'bold 10.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = dir < 0 ? 'bottom' : 'top';
    ctx.fillText(label, x, tipY + 8 * dir);
    ctx.restore();
  }

  function drawParticles() {
    for (const p of particles) {
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      if (p.kind === 'bubble') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawWaterSurface() {
    ctx.save();
    ctx.strokeStyle = 'rgba(232, 252, 255, 0.9)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let x = TANK_LEFT; x <= TANK_RIGHT; x += 12) {
      const y = waterSurfaceY(x);
      if (x === TANK_LEFT) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(130, 232, 245, 0.45)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    for (let x = TANK_LEFT; x <= TANK_RIGHT; x += 14) {
      const y = waterSurfaceY(x) + 6;
      if (x === TANK_LEFT) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawTankFrame() {
    ctx.save();
    roundRectPath(ctx, TANK_LEFT, 16, TANK_RIGHT - TANK_LEFT, WORLD_H - 32, 22);
    ctx.strokeStyle = 'rgba(182, 236, 248, 0.45)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }

  function drawToast() {
    const fade = Math.min(1, toastTimer / 0.6);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
    const textW = ctx.measureText(toastText).width;
    const boxW = Math.min(WORLD_W - 120, textW + 44);
    const boxX = (WORLD_W - boxW) * 0.5;
    const boxY = 66;
    ctx.fillStyle = 'rgba(8, 30, 44, 0.8)';
    roundRectPath(ctx, boxX, boxY, boxW, 34, 17);
    ctx.fill();
    ctx.strokeStyle = 'rgba(164, 228, 240, 0.38)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#edfaff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(toastText, WORLD_W * 0.5, boxY + 17);
    ctx.restore();
  }

  // ---- Event Wiring ----
  window.addEventListener('resize', resize);

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'Space', 'Tab'].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);

    if (mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
      startGame();
      return;
    }

    if (mode !== 'playing') return;

    if (e.code === 'Space') {
      setNeutralBuoyancy();
    } else if (e.code === 'Tab') {
      selectNextActivePod();
    } else if (e.code === 'KeyR') {
      loadStage(stageIdx, false);
      Sound.click();
    } else if (e.code === 'KeyV') {
      toggleVectors();
    } else if (e.code === 'KeyM') {
      toggleMute();
    } else if (e.code.startsWith('Digit')) {
      const n = Number(e.code.slice(5)) - 1;
      if (n >= 0 && n < pods.length && !pods[n].docked) {
        selectPod(n);
        Sound.click();
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  canvas.addEventListener('pointerdown', (e) => {
    Sound.unlock();
    const w = clientToWorld(e.clientX, e.clientY);
    pointerWorld = { ...w, inside: true };
    if (mode !== 'playing') return;

    // Click any pod directly to select it
    for (let i = 0; i < pods.length; i++) {
      const p = pods[i];
      if (p.docked) continue;
      if (Math.hypot(w.x - p.x, w.y - p.y) <= p.r + 16) {
        selectPod(i);
        Sound.click();
        return;
      }
    }
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      if (mode !== 'playing') return;
      e.preventDefault();
      adjustActivePodDensity(e.deltaY > 0 ? 0.04 : -0.04);
    },
    { passive: false }
  );

  // Slider direct control
  densitySlider.addEventListener('input', () => {
    const pod = pods[activePodIdx];
    if (!pod || pod.docked || mode !== 'playing') return;
    const val = parseFloat(densitySlider.value);
    const delta = val - pod.density;
    pod.density = clamp(val, MIN_DENSITY, MAX_DENSITY);
    podDensityVal.textContent = pod.density.toFixed(2);
    if (Math.abs(delta) > 0.008) Sound.bubble(delta < 0);
  });

  function bindHoldButton(btn, dir) {
    const start = (e) => {
      e.preventDefault();
      Sound.unlock();
      holdDir = dir;
      btn.classList.add('held');
    };
    const stop = () => {
      if (holdDir === dir) holdDir = 0;
      btn.classList.remove('held');
    };
    btn.addEventListener('pointerdown', start);
    btn.addEventListener('pointerup', stop);
    btn.addEventListener('pointerleave', stop);
    btn.addEventListener('pointercancel', stop);
  }

  bindHoldButton(btnFloat, -1);
  bindHoldButton(btnSink, 1);

  btnNeutral.addEventListener('click', () => {
    Sound.unlock();
    setNeutralBuoyancy();
  });

  function toggleVectors() {
    showVectors = !showVectors;
    btnVectors.classList.toggle('active', showVectors);
    Sound.click();
  }

  function toggleMute() {
    const m = Sound.toggleMute();
    muteIcon.textContent = m ? '🔇' : '🔊';
  }

  btnVectors.addEventListener('click', toggleVectors);
  btnMute.addEventListener('click', toggleMute);
  btnReset.addEventListener('click', () => {
    Sound.unlock();
    Sound.click();
    loadStage(stageIdx, false);
  });

  startBtn.addEventListener('click', startGame);

  btnReplayStage.addEventListener('click', () => {
    Sound.click();
    clearOverlay.classList.add('hidden');
    mode = 'playing';
    loadStage(stageIdx, false);
  });

  btnNextStage.addEventListener('click', () => {
    Sound.click();
    clearOverlay.classList.add('hidden');
    mode = 'playing';
    loadStage(stageIdx + 1, true);
  });

  btnPlayAgain.addEventListener('click', startGame);

  // ---- Boot & Single requestAnimationFrame Loop ----
  resize();
  initAmbience();
  loadStage(0, false);

  let lastFrameTime = performance.now();
  function gameLoop(timestamp) {
    const dt = Math.min(0.05, Math.max(0.001, (timestamp - lastFrameTime) / 1000));
    lastFrameTime = timestamp;

    update(dt);
    render();

    requestAnimationFrame(gameLoop);
  }

  requestAnimationFrame(gameLoop);
})();
