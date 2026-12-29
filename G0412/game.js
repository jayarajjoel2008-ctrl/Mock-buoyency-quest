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
  const RESOURCE_PER_DENSITY = 40; // air/ballast units spent per 1.00 density change
  const WAVE_NODES = 48;

  // ---- Color Palette for Cartoon Pod Types ----
  const POD_TYPES = {
    amber: {
      name: 'Amber',
      shell: '#ffc93c',
      shellDark: '#d97a16',
      glow: '#fff08a',
      rim: '#fffbe0',
    },
    cobalt: {
      name: 'Cobalt',
      shell: '#3da9fc',
      shellDark: '#1661b5',
      glow: '#9bd8ff',
      rim: '#ebf7ff',
    },
    coral: {
      name: 'Coral',
      shell: '#ff6b57',
      shellDark: '#c2362a',
      glow: '#ffb6a8',
      rim: '#fff0ec',
    },
    pearl: {
      name: 'Pearl',
      shell: '#2ee8c9',
      shellDark: '#12857b',
      glow: '#b0fff1',
      rim: '#eafffc',
    },
  };

  // ---- 8 Handcrafted Single-Screen Stages ----
  const STAGES = [
    {
      name: 'Surface Drift',
      objective: 'Float the Amber pod into the upper current, then sink it into the dock.',
      completion: 'Dock 1/1 Amber pod before time expires.',
      brineY: null,
      brineDensity: 1.0,
      pressureChallenge: false,
      depthZones: null,
      parTime: 18,
      timeLimit: 75,
      airLimit: null, // Unlimited air on guided beginner stage
      guided: true,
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
      platforms: [],
      switches: [],
      docks: [
        { type: 'amber', x: 1020, y: 500, w: 124, h: 106 },
      ],
      pods: [
        { type: 'amber', x: 145, y: 590, r: 27, density: 1.28 },
      ],
      tip: 'Level 1 Guide: Hold W / ↑ to float up, ride the current, then hold S / ↓ to dock!',
    },
    {
      name: 'Floodgate Circuit',
      objective: 'Flip GATE A and GEYSER switches using a strict 65 air budget.',
      completion: 'Unlock the gate and dock 1/1 Coral pod.',
      brineY: null,
      brineDensity: 1.0,
      pressureChallenge: false,
      depthZones: null,
      parTime: 30,
      timeLimit: 80,
      airLimit: 65, // Strict buoyancy resource limit!
      guided: false,
      currents: [
        { y1: WATER_Y, y2: 278, vx: 45, vy: 0 },
        { y1: 318, y2: 462, vx: -155, vy: 0 },
        { y1: 502, y2: FLOOR_Y, vx: 155, vy: 0 },
      ],
      obstacles: [
        { x: TANK_LEFT, y: 462, w: 836, h: 40, moss: true },
        { x: 340, y: 278, w: 836, h: 40, moss: true },
      ],
      vents: [
        { id: 'geyserB', x: 175, y: 462, w: 74, topY: 165, power: 590, active: false },
      ],
      gates: [
        { id: 'gateA', mode: 'switch', x: 540, y: 318, closedY: 318, openY: 172, w: 38, h: 144, open: false, openProgress: 0 },
      ],
      platforms: [],
      switches: [
        { id: 'swGate', x: 700, y: 585, r: 28, color: '#f5b942', label: 'GATE A', action: 'openGate', targetId: 'gateA', pressed: false },
        { id: 'swGeyser', x: 195, y: 390, r: 28, color: '#2dd4bf', label: 'GEYSER', action: 'boostFlow', targetId: 'geyserB', boostCurrentIdx: 0, boostVx: 175, pressed: false },
      ],
      docks: [
        { type: 'coral', x: 1010, y: 204, w: 126, h: 106 },
      ],
      pods: [
        { type: 'coral', x: 140, y: 585, r: 26, density: 1.25 },
      ],
      tip: 'Strict Air Limit (65)! Hit both switches to open Gate A & trigger the geyser.',
    },
    {
      name: 'Twin Ballast',
      objective: 'Guide Cobalt (high) and Coral (low) pods into their matching docks.',
      completion: 'Dock both 2/2 pods before time runs out.',
      brineY: null,
      brineDensity: 1.0,
      pressureChallenge: false,
      depthZones: null,
      parTime: 36,
      timeLimit: 95,
      airLimit: 180,
      guided: false,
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
        { x: 392, y: 648, w: 66, topY: 185, power: 540, active: true },
      ],
      gates: [],
      platforms: [],
      switches: [],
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
      name: 'Abyssal Pressure',
      objective: 'Cross 3 depth zones and dive through the high-pressure brine trench.',
      completion: 'Dock 1/1 Pearl pod before hull stress peaks.',
      brineY: 470,
      brineDensity: 1.42,
      pressureChallenge: true,
      depthZones: [
        { name: 'SHALLOWS', y1: WATER_Y, y2: 300, density: 1.00, atm: 1.2, tint: 'rgba(64, 232, 245, 0.04)', danger: false },
        { name: 'THERMOCLINE', y1: 300, y2: 470, density: 1.16, atm: 2.4, tint: 'rgba(56, 138, 224, 0.12)', danger: false },
        { name: 'HIGH PRESSURE', y1: 470, y2: FLOOR_Y, density: 1.42, atm: 3.9, tint: 'rgba(224, 96, 68, 0.14)', danger: true },
      ],
      parTime: 30,
      timeLimit: 80,
      airLimit: 125,
      guided: false,
      currents: [
        { y1: WATER_Y, y2: 295, vx: 115, vy: 0 },
        { y1: 305, y2: 468, vx: 148, vy: 0 },
        { y1: 472, y2: FLOOR_Y, vx: 132, vy: 0 },
      ],
      obstacles: [
        { x: 375, y: WATER_Y - 12, w: 80, h: 270, moss: false },
        { x: 675, y: 505, w: 96, h: 145, moss: true },
        { x: 865, y: WATER_Y - 12, w: 72, h: 255, moss: false },
      ],
      vents: [],
      gates: [],
      platforms: [],
      switches: [],
      docks: [
        { type: 'pearl', x: 1038, y: 562, w: 126, h: 106 },
      ],
      pods: [
        { type: 'pearl', x: 135, y: 220, r: 26, density: 0.94 },
      ],
      tip: '3 depth zones! Deep pressure compresses air — dive briskly into the dock before hull stress peaks.',
    },
    {
      name: 'Moving Locks',
      objective: 'Time your rises through sliding bridge platforms and the lock gate.',
      completion: 'Dock 1/1 Cobalt pod in the upper bay.',
      brineY: null,
      brineDensity: 1.0,
      pressureChallenge: false,
      depthZones: null,
      parTime: 36,
      timeLimit: 90,
      airLimit: 135,
      guided: false,
      currents: [
        { y1: WATER_Y, y2: 278, vx: 155, vy: 0 },
        { y1: 310, y2: 452, vx: -108, vy: 0 },
        { y1: 486, y2: FLOOR_Y, vx: 138, vy: 0 },
      ],
      obstacles: [
        { x: 895, y: 278, w: 281, h: 32, moss: true },
      ],
      vents: [],
      gates: [
        { mode: 'oscillate', x: 830, w: 34, h: 162, minY: WATER_Y + 4, maxY: FLOOR_Y - 166, speed: 1.08, phase: 0.6 },
      ],
      platforms: [
        { axis: 'x', x: 140, y: 452, w: 320, h: 30, minPos: 95, maxPos: 485, speed: 1.05, phase: 0 },
        { axis: 'x', x: 420, y: 278, w: 320, h: 30, minPos: 170, maxPos: 500, speed: 1.18, phase: Math.PI },
      ],
      switches: [],
      docks: [
        { type: 'cobalt', x: 1035, y: 212, w: 120, h: 100 },
      ],
      pods: [
        { type: 'cobalt', x: 135, y: 580, r: 26, density: 1.24 },
      ],
      tip: 'Time your buoyancy rises through the sliding platforms and oscillating lock gate!',
    },
    {
      name: 'Reef Relay',
      objective: 'Use Coral to unlock Amber’s gate and Amber to trigger the lift vent.',
      completion: 'Dock both 2/2 pods before air or time runs out.',
      brineY: null,
      brineDensity: 1.0,
      pressureChallenge: false,
      depthZones: null,
      parTime: 48,
      timeLimit: 115,
      airLimit: 155,
      guided: false,
      currents: [
        { y1: WATER_Y, y2: 285, vx: 132, vy: 0 },
        { y1: 295, y2: 455, vx: 105, vy: 0 },
        { y1: 485, y2: FLOOR_Y, vx: 142, vy: 0 },
      ],
      obstacles: [
        { x: 410, y: 295, w: 80, h: 225, moss: true },
        { x: 685, y: WATER_Y - 12, w: 70, h: 170, moss: false },
        { x: 910, y: 295, w: 266, h: 30, moss: true },
      ],
      vents: [
        { id: 'relayLift', x: 790, y: 648, w: 68, topY: 195, power: 575, active: false },
      ],
      gates: [
        { id: 'relayGate', mode: 'switch', x: 865, y: 130, closedY: 130, openY: -20, w: 34, h: 165, open: false, openProgress: 0 },
      ],
      platforms: [
        { axis: 'x', x: 520, y: 455, w: 195, h: 28, minPos: 495, maxPos: 655, speed: 0.95, phase: 0.8 },
      ],
      switches: [
        { id: 'swRelayGate', x: 600, y: 585, r: 27, color: '#f5b942', label: 'TOP GATE', action: 'openGate', targetId: 'relayGate', pressed: false },
        { id: 'swRelayLift', x: 605, y: 365, r: 27, color: '#2dd4bf', label: 'LIFT VENT', action: 'boostFlow', targetId: 'relayLift', boostCurrentIdx: 2, boostVx: 172, pressed: false },
      ],
      docks: [
        { type: 'amber', x: 1038, y: 224, w: 120, h: 100 },
        { type: 'coral', x: 1038, y: 575, w: 120, h: 100 },
      ],
      pods: [
        { type: 'amber', x: 135, y: 215, r: 25, density: 0.78 },
        { type: 'coral', x: 140, y: 585, r: 25, density: 1.24 },
      ],
      tip: 'Coral unlocks Amber’s gate; Amber activates the lift vent! Combine both pods.',
    },
    {
      name: 'Sovereign Trench',
      objective: 'Master switches, pressure zones, moving platforms & currents together.',
      completion: 'Dock all 3/3 pods inside the harbor bays.',
      brineY: 495,
      brineDensity: 1.40,
      pressureChallenge: true,
      depthZones: [
        { name: 'SHALLOWS', y1: WATER_Y, y2: 295, density: 1.00, atm: 1.2, tint: 'rgba(64, 232, 245, 0.04)', danger: false },
        { name: 'THERMOCLINE', y1: 295, y2: 495, density: 1.15, atm: 2.5, tint: 'rgba(56, 138, 224, 0.12)', danger: false },
        { name: 'TRENCH', y1: 495, y2: FLOOR_Y, density: 1.40, atm: 4.1, tint: 'rgba(224, 96, 68, 0.15)', danger: true },
      ],
      parTime: 65,
      timeLimit: 140,
      airLimit: 220,
      guided: false,
      currents: [
        { y1: WATER_Y, y2: 280, vx: 145, vy: 0 },
        { y1: 280, y2: 495, vx: 112, vy: 0 },
        { y1: 495, y2: FLOOR_Y, vx: 136, vy: 0 },
      ],
      obstacles: [
        { x: 525, y: WATER_Y - 12, w: 62, h: 120, moss: false },
        { x: 905, y: 274, w: 271, h: 28, moss: true },
        { x: 905, y: 462, w: 271, h: 28, moss: true },
      ],
      vents: [
        { id: 'finalVent', x: 435, y: 648, w: 66, topY: 185, power: 580, active: false },
      ],
      gates: [
        { id: 'finalLock', mode: 'switch', x: 865, y: 130, closedY: 130, openY: -22, w: 34, h: 144, open: false, openProgress: 0 },
        { mode: 'oscillate', x: 640, w: 34, h: 162, minY: WATER_Y + 4, maxY: FLOOR_Y - 166, speed: 1.0, phase: 0.4 },
      ],
      platforms: [
        { axis: 'x', x: 420, y: 454, w: 140, h: 26, minPos: 360, maxPos: 475, speed: 0.9, phase: 1.2 },
      ],
      switches: [
        { id: 'swFinalLock', x: 300, y: 388, r: 26, color: '#f5b942', label: 'LOCK', action: 'openGate', targetId: 'finalLock', pressed: false },
        { id: 'swFinalVent', x: 325, y: 580, r: 26, color: '#2dd4bf', label: 'GEYSER', action: 'boostFlow', targetId: 'finalVent', boostCurrentIdx: 1, boostVx: 148, pressed: false },
      ],
      docks: [
        { type: 'amber', x: 1038, y: 208, w: 118, h: 98 },
        { type: 'cobalt', x: 1038, y: 382, w: 118, h: 98 },
        { type: 'pearl', x: 1038, y: 566, w: 118, h: 98 },
      ],
      pods: [
        { type: 'amber', x: 115, y: 210, r: 24, density: 0.72 },
        { type: 'cobalt', x: 125, y: 390, r: 24, density: 1.08 },
        { type: 'pearl', x: 145, y: 580, r: 24, density: 1.44 },
      ],
      tip: 'Combine switches, pressure depths, moving platforms & currents to reach Level 8!',
    },
    {
      name: 'Maelstrom Finale',
      objective: 'Hit both switches, brave abyssal pressure & moving locks with 3 pods.',
      completion: 'Dock all 3/3 pods inside the final harbor bays.',
      brineY: 485,
      brineDensity: 1.44,
      pressureChallenge: true,
      depthZones: [
        { name: 'SHALLOWS', y1: WATER_Y, y2: 290, density: 1.00, atm: 1.2, tint: 'rgba(64, 232, 245, 0.04)', danger: false },
        { name: 'THERMOCLINE', y1: 290, y2: 485, density: 1.18, atm: 2.6, tint: 'rgba(56, 138, 224, 0.12)', danger: false },
        { name: 'ABYSS', y1: 485, y2: FLOOR_Y, density: 1.44, atm: 4.2, tint: 'rgba(224, 96, 68, 0.16)', danger: true },
      ],
      parTime: 70,
      timeLimit: 155,
      airLimit: 240,
      guided: false,
      currents: [
        { y1: WATER_Y, y2: 290, vx: 150, vy: 0 },
        { y1: 290, y2: 485, vx: 118, vy: 0 },
        { y1: 485, y2: FLOOR_Y, vx: 140, vy: 0 },
      ],
      obstacles: [
        { x: 520, y: WATER_Y - 12, w: 60, h: 118, moss: false },
        { x: 905, y: 274, w: 271, h: 28, moss: true },
        { x: 905, y: 462, w: 271, h: 28, moss: true },
      ],
      vents: [
        { id: 'vent8', x: 455, y: 648, w: 66, topY: 195, power: 590, active: false },
      ],
      gates: [
        { id: 'lock8', mode: 'switch', x: 865, y: 302, closedY: 302, openY: 140, w: 34, h: 160, open: false, openProgress: 0 },
        { mode: 'oscillate', x: 645, w: 34, h: 158, minY: WATER_Y + 4, maxY: FLOOR_Y - 162, speed: 1.12, phase: 0.7 },
      ],
      platforms: [
        { axis: 'x', x: 410, y: 462, w: 145, h: 26, minPos: 350, maxPos: 470, speed: 1.0, phase: 0.4 },
      ],
      switches: [
        { id: 'sw8Gate', x: 295, y: 212, r: 26, color: '#f5b942', label: 'MID GATE', action: 'openGate', targetId: 'lock8', pressed: false },
        { id: 'sw8Vent', x: 310, y: 580, r: 26, color: '#2dd4bf', label: 'SURGE', action: 'boostFlow', targetId: 'vent8', boostCurrentIdx: 1, boostVx: 160, pressed: false },
      ],
      docks: [
        { type: 'amber', x: 1042, y: 208, w: 118, h: 98 },
        { type: 'coral', x: 1042, y: 378, w: 118, h: 98 },
        { type: 'pearl', x: 1042, y: 566, w: 118, h: 98 },
      ],
      pods: [
        { type: 'amber', x: 115, y: 210, r: 24, density: 0.72 },
        { type: 'coral', x: 125, y: 382, r: 24, density: 1.14 },
        { type: 'pearl', x: 145, y: 580, r: 24, density: 1.48 },
      ],
      tip: 'Grand Finale! Unlock MID GATE with Amber, trigger SURGE with Pearl, and dock all 3!',
    },
  ];

  // ---- Separate Per-Level Constraint Rules Registry (isolated from base STAGES) ----
  // Level 5 only (0-indexed stageIdx === 4): secondary environment switches + strict air cap
  const LEVEL_RULES = Object.freeze({
    4: Object.freeze({
      id: 'l5-switch-strict-cap',
      hudBadge: '52 AIR + 2 SW',
      objectiveNote: 'Hit LOCK GATE & FREE LIFT switches under the strict 52 air cap, then dock.',
      completionNote: 'Both mandatory switches ON, 1/1 Cobalt pod docked, air ≤ 52 cap.',
      tip: 'L5 Rule: Strict 52 air cap! Ride bottom to LOCK GATE, float to FREE LIFT, then dock.',
      strictAirCap: 52,
      switches: [
        { id: 'sw5Lock', x: 355, y: 585, r: 27, color: '#f5b942', label: 'LOCK GATE', action: 'openGate', targetId: 'l5Lock', pressed: false },
        { id: 'sw5Vent', x: 640, y: 382, r: 27, color: '#2dd4bf', label: 'FREE LIFT', action: 'boostFlow', targetId: 'l5Vent', boostCurrentIdx: 0, boostVx: 170, pressed: false },
      ],
      gates: [
        { id: 'l5Lock', mode: 'switch', x: 895, y: 130, closedY: 130, openY: -22, w: 34, h: 148, open: false, openProgress: 0 },
      ],
      vents: [
        { id: 'l5Vent', x: 755, y: 452, w: 58, topY: 165, power: 585, active: false },
      ],
    }),
  });

  function getLevelRule(index) {
    return LEVEL_RULES[index] || null;
  }

  // ---- Audio Synthesizer (Web Audio, zero external files, starts after user input) ----
  const Sound = (() => {
    let ctx = null;
    let unlocked = false;
    let muted = false;
    let lastBlip = 0;
    let lastPressureWarn = 0;
    try {
      muted = window.localStorage.getItem('ballastBay_muted') === '1';
    } catch (_) {}

    function ensure() {
      // Strictly never create/start Web Audio before a real user gesture or while muted
      if (!unlocked || muted) return null;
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
      if (!c) return false;
      const now = c.currentTime + delay;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainVal, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
      return true;
    }

    return {
      unlock() {
        unlocked = true;
        return ensure();
      },
      isUnlocked: () => unlocked,
      isMuted: () => muted,
      toggleMute() {
        muted = !muted;
        try {
          window.localStorage.setItem('ballastBay_muted', muted ? '1' : '0');
        } catch (_) {}
        return muted;
      },
      // Buoyancy adjustment blip (distinct rising vs sinking pitch sweep)
      bubble(rising) {
        const now = performance.now();
        if (now - lastBlip < 95) return;
        lastBlip = now;
        const base = rising ? 360 + Math.random() * 110 : 210 + Math.random() * 60;
        tone(base, rising ? base * 1.48 : base * 0.7, 0.08, 'sine', 0.045);
      },
      // Valid action chime (crisp ascending major third, distinct from warnings/completions)
      validAction() {
        tone(523.25, null, 0.09, 'sine', 0.055, 0);
        tone(659.25, null, 0.14, 'triangle', 0.055, 0.055);
      },
      // Environment switch toggle (bright octave brass ping)
      switchOn() {
        tone(392, null, 0.11, 'triangle', 0.075, 0);
        tone(783.99, null, 0.22, 'triangle', 0.075, 0.07);
      },
      // Warning cues (distinguishable urgent tone signatures)
      warning(kind = 'air') {
        if (kind === 'timer') {
          tone(620, 465, 0.085, 'square', 0.032, 0);
        } else if (kind === 'pressure') {
          const now = performance.now();
          if (now - lastPressureWarn < 1150) return;
          lastPressureWarn = now;
          tone(118, 92, 0.14, 'sawtooth', 0.045, 0);
        } else {
          // Low / empty air double-beep
          tone(330, 270, 0.09, 'triangle', 0.06, 0);
          tone(262, 210, 0.12, 'triangle', 0.06, 0.11);
        }
      },
      splash() {
        tone(220, 95, 0.16, 'triangle', 0.06);
        tone(520, 260, 0.12, 'sine', 0.03, 0.02);
      },
      bump(intensity) {
        const vol = Math.min(0.11, Math.max(0.02, intensity * 0.00045));
        tone(135, 65, 0.09, 'triangle', vol);
      },
      // Distinct invalid-action cue (short dull low double-thud, rate-limited)
      invalid() {
        tone(152, 118, 0.08, 'square', 0.036, 0);
        tone(128, 96, 0.09, 'square', 0.034, 0.095);
      },
      hurt() {
        tone(190, 72, 0.22, 'sawtooth', 0.065);
      },
      // Pod docking completion chord (warm ascending triad)
      dock() {
        tone(440, null, 0.22, 'triangle', 0.075, 0);
        tone(554.37, null, 0.26, 'triangle', 0.075, 0.075);
        tone(659.25, null, 0.38, 'sine', 0.085, 0.15);
      },
      // Level completion fanfare (4-note major arpeggio + octave sparkle)
      stageClear() {
        const notes = [392, 493.88, 587.33, 783.99];
        notes.forEach((n, i) => tone(n, null, 0.34, 'triangle', 0.08, i * 0.085));
        tone(1046.5, null, 0.42, 'sine', 0.05, 0.34);
      },
      // Final campaign victory flourish (5-note triumphant cadence)
      victory() {
        const notes = [392, 523.25, 659.25, 783.99, 1046.5];
        notes.forEach((n, i) => tone(n, null, 0.4, 'triangle', 0.085, i * 0.095));
      },
      click() {
        tone(520, 620, 0.05, 'sine', 0.035);
      },
    };
  })();

  // ---- DOM References ----
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const hud = document.getElementById('hud');
  const controlPanel = document.getElementById('controlPanel');
  const titleOverlay = document.getElementById('titleOverlay');
  const controlsOverlay = document.getElementById('controlsOverlay');
  const levelSelectOverlay = document.getElementById('levelSelectOverlay');
  const pauseOverlay = document.getElementById('pauseOverlay');
  const clearOverlay = document.getElementById('clearOverlay');
  const loseOverlay = document.getElementById('loseOverlay');
  const victoryOverlay = document.getElementById('victoryOverlay');
  const levelGrid = document.getElementById('levelGrid');

  const hudStage = document.getElementById('hudStage');
  const hudStageName = document.getElementById('hudStageName');
  const hudBuoyPill = document.getElementById('hudBuoyPill');
  const hudBuoyLevel = document.getElementById('hudBuoyLevel');
  const hudResourcePill = document.getElementById('hudResourcePill');
  const resourceBar = document.getElementById('resourceBar');
  const hudResource = document.getElementById('hudResource');
  const hudScore = document.getElementById('hudScore');
  const hudDocked = document.getElementById('hudDocked');
  const hudSwitchesPill = document.getElementById('hudSwitchesPill');
  const hudSwitches = document.getElementById('hudSwitches');
  const hudRulePill = document.getElementById('hudRulePill');
  const hudRuleLabel = document.getElementById('hudRuleLabel');
  const hudTimePill = document.getElementById('hudTimePill');
  const hudTime = document.getElementById('hudTime');
  const hullPips = document.getElementById('hullPips');

  const podSelector = document.getElementById('podSelector');
  const densitySlider = document.getElementById('densitySlider');
  const fluidMarker = document.getElementById('fluidMarker');
  const buoyStateBadge = document.getElementById('buoyStateBadge');
  const podDensityVal = document.getElementById('podDensityVal');
  const waterDensityVal = document.getElementById('waterDensityVal');
  const adjStatus = document.getElementById('adjStatus');

  const btnLeft = document.getElementById('btnLeft');
  const btnRight = document.getElementById('btnRight');
  const btnFloat = document.getElementById('btnFloat');
  const btnNeutral = document.getElementById('btnNeutral');
  const btnSink = document.getElementById('btnSink');
  const btnVectors = document.getElementById('btnVectors');
  const btnControls = document.getElementById('btnControls');
  const btnMute = document.getElementById('btnMute');
  const muteIcon = document.getElementById('muteIcon');
  const muteLabel = document.getElementById('muteLabel');
  const cueIndicator = document.getElementById('cueIndicator');
  const cueIcon = document.getElementById('cueIcon');
  const cueText = document.getElementById('cueText');
  const btnPause = document.getElementById('btnPause');
  const btnReset = document.getElementById('btnReset');
  const btnRestartGame = document.getElementById('btnRestartGame');
  const btnHudLevels = document.getElementById('btnHudLevels');

  const startBtn = document.getElementById('startBtn');
  const btnOpenLevels = document.getElementById('btnOpenLevels');
  const btnTitleControls = document.getElementById('btnTitleControls');
  const btnControlsClose = document.getElementById('btnControlsClose');
  const btnLevelsBack = document.getElementById('btnLevelsBack');
  const pauseTitle = document.getElementById('pauseTitle');
  const pauseObjective = document.getElementById('pauseObjective');
  const pauseCompletion = document.getElementById('pauseCompletion');
  const pauseScore = document.getElementById('pauseScore');
  const pauseTime = document.getElementById('pauseTime');
  const pauseAir = document.getElementById('pauseAir');
  const btnResume = document.getElementById('btnResume');
  const btnPauseRetry = document.getElementById('btnPauseRetry');
  const btnPauseLevels = document.getElementById('btnPauseLevels');
  const btnPauseMenu = document.getElementById('btnPauseMenu');
  const btnReplayStage = document.getElementById('btnReplayStage');
  const btnClearLevels = document.getElementById('btnClearLevels');
  const btnClearRestart = document.getElementById('btnClearRestart');
  const btnNextStage = document.getElementById('btnNextStage');
  const btnVictoryMenu = document.getElementById('btnVictoryMenu');
  const btnVictoryLevels = document.getElementById('btnVictoryLevels');
  const btnPlayAgain = document.getElementById('btnPlayAgain');

  const clearTitle = document.getElementById('clearTitle');
  const clearScore = document.getElementById('clearScore');
  const clearTime = document.getElementById('clearTime');
  const clearBestTime = document.getElementById('clearBestTime');
  const clearStars = document.getElementById('clearStars');
  const bdClear = document.getElementById('bdClear');
  const bdObj = document.getElementById('bdObj');
  const bdAccPct = document.getElementById('bdAccPct');
  const bdAcc = document.getElementById('bdAcc');
  const bdEffPct = document.getElementById('bdEffPct');
  const bdEff = document.getElementById('bdEff');
  const bdTime = document.getElementById('bdTime');
  const loseBadge = document.getElementById('loseBadge');
  const loseTitle = document.getElementById('loseTitle');
  const loseMessage = document.getElementById('loseMessage');
  const loseLevel = document.getElementById('loseLevel');
  const loseDocked = document.getElementById('loseDocked');
  const loseAir = document.getElementById('loseAir');
  const loseScore = document.getElementById('loseScore');
  const loseChecklist = document.getElementById('loseChecklist');
  const btnLoseRetry = document.getElementById('btnLoseRetry');
  const btnLoseRestart = document.getElementById('btnLoseRestart');
  const btnLoseMenu = document.getElementById('btnLoseMenu');
  const victoryScore = document.getElementById('victoryScore');
  const victoryBest = document.getElementById('victoryBest');
  const victoryTime = document.getElementById('victoryTime');
  const victoryStars = document.getElementById('victoryStars');

  // ---- Game State ----
  let mode = 'title'; // 'title' | 'playing' | 'clear' | 'timeout' | 'victory'
  let stageIdx = 0;
  let elapsed = 0;
  let stageTime = 0;
  let timeRemaining = 75;
  let lastCountdownBeep = 99;
  let totalTime = 0;
  let totalScore = 0;
  let stageScore = 0;
  let hardBumps = 0;
  let totalStars = 0;
  let stageStars = [];
  let bestTimes = [];
  let bestScore = 0;
  try {
    bestScore = Number(window.localStorage.getItem('ballastBay_bestScore') || 0) || 0;
    const savedTimes = window.localStorage.getItem('ballastBay_bestTimes');
    if (savedTimes) bestTimes = JSON.parse(savedTimes);
  } catch (_) {}
  let airMax = null; // null = unlimited (Level 1), number = strict budget
  let airRemaining = Infinity;
  let activeRule = null; // Active separate constraint rule from LEVEL_RULES (Level 5 only)
  let airEmptyGrace = 0; // brief grace window before failing when air depletes
  let outOfAirWarned = false;
  let lowAirWarned = false;
  let resultLocked = false; // Guarantees strictly ONE result overlay per stage attempt
  let cueTimer = 0;
  let cueFlash = 0;
  let cueFlashColor = 'rgba(76, 247, 222, 0.45)';
  let invalidCueTimer = 0;
  let lastInvalidSound = 0;
  let reducedMotion = false;
  try {
    const mq = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq) {
      reducedMotion = Boolean(mq.matches);
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', (ev) => { reducedMotion = Boolean(ev.matches); });
      }
    }
  } catch (_) {}
  let hull = 3;
  const maxHull = 3;
  let showVectors = true;
  let activePodIdx = 0;
  let hitFlash = 0;
  let screenShake = 0;
  let stageFade = 0;
  let bannerTimer = 0;
  let bannerText = '';
  let bannerSub = '';
  const MAX_PARTICLES = 240;
  let toastText = '';
  let toastTimer = 0;

  let pods = [];
  let docks = [];
  let obstacles = [];
  let currents = [];
  let vents = [];
  let gates = [];
  let platforms = [];
  let switches = [];
  let floatingTexts = [];
  let particles = [];
  let streamMotes = [];
  let kelpBlades = [];
  let bgBubbles = [];
  let clouds = [];
  let fishSchools = [];
  let marineSnow = [];
  let floorProps = [];
  let coralClusters = [];
  let obsDetails = [];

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
  let holdTrimDir = 0; // -1 left, +1 right via dedicated on-screen move buttons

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

    // Reserve space for HUD & bottom console during active play so the seabed is never obscured
    const playingChrome = mode === 'playing' || mode === 'clear';
    const topPad = playingChrome ? (cssW < 720 ? 70 : 48) : 0;
    const bottomPad = playingChrome ? (cssW < 720 ? 182 : 124) : 0;
    const availH = Math.max(240, cssH - topPad - bottomPad);
    const scale = Math.min(cssW / WORLD_W, availH / WORLD_H);
    view.scale = scale;
    view.offsetX = (cssW - WORLD_W * scale) * 0.5;
    view.offsetY = topPad + (availH - WORLD_H * scale) * 0.5;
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
    if (reducedMotion) return WATER_Y;
    const base = lerp(waveY[i0], waveY[i1], f);
    const ambient = Math.sin(elapsed * 1.9 + x * 0.022) * 2.5 + Math.cos(elapsed * 1.2 - x * 0.036) * 1.5;
    return WATER_Y + base + ambient;
  }

  // Exact circular-segment submerged area fraction (scales upward buoyant force physically!)
  function getSubmergedFraction(podY, r, surfY) {
    const h = clamp(podY + r - surfY, 0, 2 * r);
    if (h <= 0) return 0;
    if (h >= 2 * r) return 1;
    const cosArg = clamp((r - h) / r, -1, 1);
    const theta = 2 * Math.acos(cosArg);
    return (theta - Math.sin(theta)) / (2 * Math.PI);
  }

  // Compute exact equilibrium depth where upward buoyant force equals downward weight (Fb = Fg)
  function getEquilibriumDepth(pod) {
    const st = STAGES[stageIdx];
    const surfY = waterSurfaceY(pod.x);
    const minY = surfY - pod.r;
    const maxY = FLOOR_Y - pod.r;
    const netAt = (y) => {
      const f = getSubmergedFraction(y, pod.r, surfY);
      const fl = f > 0 ? getLocalWaterDensity(y) : 0.0012;
      const atm = f > 0 ? getPressureAt(y) : 1.0;
      const comp = st.pressureChallenge ? Math.max(0, (atm - 1.6) * 0.028) : 0;
      return fl * f - (pod.density + comp); // >0 floats up, <0 sinks down
    };
    const steps = 48;
    let prevY = minY;
    let prevN = netAt(prevY);
    if (prevN >= 0) return { y: minY, kind: 'surface' };
    for (let i = 1; i <= steps; i++) {
      const y = lerp(minY, maxY, i / steps);
      const n = netAt(y);
      if (n >= 0) {
        // Binary refine exact zero-crossing
        let lo = prevY;
        let hi = y;
        for (let b = 0; b < 8; b++) {
          const mid = (lo + hi) * 0.5;
          if (netAt(mid) >= 0) hi = mid;
          else lo = mid;
        }
        const eqY = (lo + hi) * 0.5;
        return { y: eqY, kind: eqY <= surfY + pod.r * 0.85 ? 'surface' : 'layer' };
      }
      prevY = y;
      prevN = n;
    }
    return { y: maxY, kind: 'floor' };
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
    if (particles.length >= MAX_PARTICLES) return;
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

  function spawnCelebrationBurst(x, y, accentColor = '#ffe38e') {
    if (reducedMotion) {
      particles.push({ kind: 'ring', x, y, vx: 0, vy: 0, r: 22, life: 0.45, maxLife: 0.45, color: accentColor });
      return;
    }
    const colors = [accentColor, '#4cf7de', '#ffd166', '#ffffff'];
    for (let i = 0; i < 24; i++) {
      if (particles.length >= MAX_PARTICLES) break;
      const ang = (i / 24) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const spd = 75 + Math.random() * 145;
      particles.push({
        kind: i % 3 === 0 ? 'bubble' : 'spark',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        r: 2.5 + Math.random() * 3.5,
        life: 0.65 + Math.random() * 0.55,
        maxLife: 1.2,
        color: colors[i % colors.length],
      });
    }
    particles.push({
      kind: 'ring',
      x,
      y,
      vx: 0,
      vy: 0,
      r: 14,
      life: 0.7,
      maxLife: 0.7,
      color: accentColor,
    });
  }

  function pruneWake(wake, dt) {
    for (let i = wake.length - 1; i >= 0; i--) {
      wake[i].life -= dt;
      if (wake[i].life <= 0) wake.splice(i, 1);
    }
  }

  function getLocalWaterDensity(y) {
    const st = STAGES[stageIdx];
    if (st.depthZones && st.depthZones.length > 0) {
      for (let i = 0; i < st.depthZones.length; i++) {
        const z = st.depthZones[i];
        if (y <= z.y2) {
          if (i > 0 && y - z.y1 < 22) {
            const t = clamp((y - z.y1) / 22, 0, 1);
            return lerp(st.depthZones[i - 1].density, z.density, t);
          }
          return z.density;
        }
      }
      return st.depthZones[st.depthZones.length - 1].density;
    }
    if (st.brineY !== null && y > st.brineY) {
      // Smooth transition across halocline (~24px)
      const t = clamp((y - st.brineY) / 24, 0, 1);
      return lerp(1.0, st.brineDensity, t);
    }
    return 1.0;
  }

  function getPressureAt(y) {
    if (y <= WATER_Y) return 1.0;
    const depthFrac = clamp((y - WATER_Y) / (FLOOR_Y - WATER_Y), 0, 1);
    return 1.0 + depthFrac * 3.2; // 1.0 atm surface -> 4.2 atm abyss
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
    // Add rising bubble vents (skip inactive switch-controlled vents)
    for (let i = 0; i < vents.length; i++) {
      const v = vents[i];
      if (v.active === false) continue;
      if (x >= v.x - v.w * 0.5 && x <= v.x + v.w * 0.5 && y <= v.y && y >= v.topY) {
        const heightFrac = 1 - (v.y - y) / (v.y - v.topY);
        vy -= v.power * (0.45 + 0.55 * heightFrac);
      }
    }
    return { vx, vy };
  }

  function triggerVisualCue(kind, icon, text, duration = 1.6) {
    if (!cueIndicator || !cueIcon || !cueText) return;
    cueIndicator.classList.remove('hidden', 'valid', 'warning', 'hurt', 'complete', 'invalid');
    cueIndicator.classList.add(kind);
    cueIcon.textContent = icon;
    cueText.textContent = text;
    cueTimer = duration;
    if (kind === 'warning') {
      cueFlash = 0.28;
      cueFlashColor = 'rgba(255, 209, 102, 0.45)';
    } else if (kind === 'complete') {
      cueFlash = 0.34;
      cueFlashColor = 'rgba(110, 247, 178, 0.42)';
    } else if (kind === 'hurt' || kind === 'invalid') {
      cueFlash = 0.34;
      cueFlashColor = 'rgba(255, 94, 77, 0.5)';
    }
  }

  function triggerInvalidAction(reason, targetPod = null) {
    const now = performance.now();
    if (now - lastInvalidSound >= 240) {
      lastInvalidSound = now;
      Sound.invalid();
    }
    invalidCueTimer = 0.38;
    if (controlPanel) controlPanel.classList.add('invalid-cue');
    if (targetPod) targetPod.invalidPulse = 0.38;
    triggerVisualCue('invalid', '⛔', reason, 1.35);
  }

  function syncMuteUI() {
    const m = Sound.isMuted();
    muteIcon.textContent = m ? '🔇' : '🔊';
    if (muteLabel) muteLabel.textContent = m ? 'Muted' : 'Sound';
    btnMute.setAttribute('aria-pressed', m ? 'true' : 'false');
    btnMute.classList.toggle('muted', m);
  }

  function showToast(text, duration = 2.6) {
    toastText = text;
    toastTimer = duration;
  }

  // ---- Scenery Generators ----
  function seededRand(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  function initAmbience() {
    const rand = seededRand(41207);

    kelpBlades = [];
    for (let i = 0; i < 34; i++) {
      kelpBlades.push({
        x: TANK_LEFT + 22 + rand() * (TANK_RIGHT - TANK_LEFT - 44),
        h: 42 + rand() * 88,
        w: 4.5 + rand() * 4.5,
        segs: 5 + Math.floor(rand() * 3),
        phase: rand() * Math.PI * 2,
        hue: 140 + rand() * 34,
        hasLeaves: rand() > 0.25,
        depth: rand(), // 0 = background, 1 = foreground
      });
    }

    bgBubbles = [];
    for (let i = 0; i < 42; i++) {
      bgBubbles.push({
        x: TANK_LEFT + rand() * (TANK_RIGHT - TANK_LEFT),
        y: WATER_Y + rand() * (FLOOR_Y - WATER_Y),
        r: 1.4 + rand() * 3.6,
        vy: 14 + rand() * 26,
        phase: rand() * Math.PI * 2,
      });
    }

    // Subtle floating plankton / marine snow for ocean depth
    marineSnow = [];
    for (let i = 0; i < 55; i++) {
      marineSnow.push({
        x: TANK_LEFT + rand() * (TANK_RIGHT - TANK_LEFT),
        y: WATER_Y + 8 + rand() * (FLOOR_Y - WATER_Y - 16),
        r: 0.9 + rand() * 1.6,
        vx: 4 + rand() * 10,
        vy: 3 + rand() * 7,
        alpha: 0.16 + rand() * 0.28,
        phase: rand() * Math.PI * 2,
      });
    }

    // Colorful cartoon fish schools swimming across the ocean
    fishSchools = [
      { cx: 260, cy: 270, vx: 26, count: 5, scale: 1.05, phase: 0.4, color: '#ff8a3d', stripe: '#fff7e6', fin: '#ffd166' },
      { cx: 880, cy: 390, vx: -22, count: 5, scale: 0.92, phase: 2.1, color: '#ffe047', stripe: '#4cc9f0', fin: '#ff9f1c' },
      { cx: 610, cy: 225, vx: 19, count: 4, scale: 0.78, phase: 4.0, color: '#ff70a6', stripe: '#fff0f6', fin: '#ffbe0b' },
    ];
    for (const s of fishSchools) {
      s.offsets = [];
      for (let i = 0; i < s.count; i++) {
        s.offsets.push({
          dx: (rand() - 0.5) * 68,
          dy: (rand() - 0.5) * 26,
          p: rand() * Math.PI * 2,
          sc: 0.8 + rand() * 0.42,
        });
      }
    }

    // Ocean floor rocks, pebbles, starfish, shells
    floorProps = [];
    for (let i = 0; i < 42; i++) {
      const kindRoll = rand();
      let kind = 'pebble';
      if (kindRoll > 0.86) kind = 'starfish';
      else if (kindRoll > 0.74) kind = 'shell';
      else if (kindRoll > 0.52) kind = 'rock';
      floorProps.push({
        kind,
        x: TANK_LEFT + 28 + rand() * (TANK_RIGHT - TANK_LEFT - 56),
        yOff: 4 + rand() * 20,
        size: kind === 'rock' ? 12 + rand() * 16 : 6 + rand() * 8,
        tilt: (rand() - 0.5) * 0.5,
        hue: kind === 'starfish' ? (rand() > 0.5 ? 16 : 38) : (rand() > 0.5 ? 195 : 34),
      });
    }

    // Background coral clusters along the seabed edge
    coralClusters = [];
    const coralHues = [12, 345, 28, 178, 285];
    for (let i = 0; i < 16; i++) {
      coralClusters.push({
        x: TANK_LEFT + 44 + rand() * (TANK_RIGHT - TANK_LEFT - 88),
        h: 22 + rand() * 34,
        branches: 3 + Math.floor(rand() * 3),
        hue: coralHues[Math.floor(rand() * coralHues.length)],
        kind: rand() > 0.45 ? 'fan' : 'tube',
        phase: rand() * Math.PI * 2,
      });
    }

    clouds = [
      { x: 180, y: 46, s: 1.0, spd: 8 },
      { x: 520, y: 36, s: 0.78, spd: 6 },
      { x: 890, y: 52, s: 1.15, spd: 10 },
      { x: 1120, y: 30, s: 0.65, spd: 5 },
    ];
  }

  function buildObstacleDetails() {
    const rand = seededRand(1000 + stageIdx * 97);
    obsDetails = obstacles.map((o) => {
      const cracks = [];
      const strata = [];
      const barnacles = [];
      const topCorals = [];
      const isThinShelf = o.h <= 52;
      const isHanging = o.y <= WATER_Y + 4;

      if (!isThinShelf) {
        const sCount = Math.max(2, Math.floor(o.h / 46));
        for (let i = 1; i <= sCount; i++) {
          strata.push({
            y: o.y + (o.h * i) / (sCount + 1) + (rand() - 0.5) * 12,
            curve: (rand() - 0.5) * 10,
          });
        }
        const cCount = Math.max(1, Math.floor((o.w * o.h) / 14000));
        for (let i = 0; i < cCount; i++) {
          cracks.push({
            x: o.x + 16 + rand() * Math.max(12, o.w - 32),
            y: o.y + 18 + rand() * Math.max(12, o.h - 46),
            len: 18 + rand() * 34,
            dx: (rand() - 0.5) * 20,
          });
        }
      }

      // Barnacles clinging to sides
      const bCount = Math.max(2, Math.min(10, Math.floor((o.w + o.h) / 48)));
      for (let i = 0; i < bCount; i++) {
        const side = rand() > 0.5 ? 0 : 1;
        barnacles.push({
          x: side === 0 ? o.x + 3 + rand() * 8 : o.x + o.w - 3 - rand() * 8,
          y: o.y + 14 + rand() * Math.max(8, o.h - 28),
          r: 2.8 + rand() * 2.8,
        });
      }

      // Small reef coral/anemone tufts crowning mossed ledges
      if (o.moss && !isHanging) {
        const tCount = Math.max(1, Math.min(5, Math.floor(o.w / 62)));
        for (let i = 0; i < tCount; i++) {
          topCorals.push({
            x: o.x + 24 + rand() * Math.max(12, o.w - 48),
            h: 12 + rand() * 14,
            hue: [14, 344, 168, 36][Math.floor(rand() * 4)],
            phase: rand() * Math.PI * 2,
          });
        }
      }

      // Hanging algae strands underneath hanging stalactites
      const algae = [];
      if (isHanging) {
        const aCount = Math.max(2, Math.floor(o.w / 22));
        for (let i = 0; i < aCount; i++) {
          algae.push({
            x: o.x + 12 + rand() * Math.max(8, o.w - 24),
            len: 14 + rand() * 28,
            phase: rand() * Math.PI * 2,
          });
        }
      }

      return { cracks, strata, barnacles, topCorals, algae, isThinShelf, isHanging };
    });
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
    const rule = getLevelRule(stageIdx);
    activeRule = rule;
    stageTime = 0;
    timeRemaining = st.timeLimit || 90;
    lastCountdownBeep = 99;
    stageScore = 0;
    hardBumps = 0;
    const baseAirLimit = st.airLimit !== undefined ? st.airLimit : null;
    airMax = rule && typeof rule.strictAirCap === 'number' ? rule.strictAirCap : baseAirLimit;
    airRemaining = airMax === null ? Infinity : airMax;
    airEmptyGrace = 0;
    outOfAirWarned = false;
    lowAirWarned = false;
    resultLocked = false;
    invalidCueTimer = 0;
    if (controlPanel) controlPanel.classList.remove('invalid-cue');
    holdDir = 0;
    holdTrimDir = 0;
    keys.clear();
    hull = maxHull;
    hitFlash = 0;
    screenShake = 0;
    stageFade = reducedMotion ? 0 : 0.45;
    bannerText = `LEVEL ${stageIdx + 1}`;
    bannerSub = st.name;
    bannerTimer = mode === 'playing' ? 1.85 : 0;
    particles = [];
    floatingTexts = [];
    waveY.fill(0);
    waveV.fill(0);

    currents = st.currents.map((c) => ({ ...c }));
    obstacles = st.obstacles.map((o) => ({ ...o }));
    vents = [...st.vents, ...(rule && rule.vents ? rule.vents : [])].map((v) => ({ active: true, ...v }));
    gates = [...st.gates, ...(rule && rule.gates ? rule.gates : [])].map((g) => ({
      mode: 'oscillate',
      ...g,
      y: g.mode === 'switch' ? g.closedY : (g.minY + g.maxY) * 0.5,
      vy: 0,
    }));
    platforms = (st.platforms || []).map((pl) => ({
      ...pl,
      vx: 0,
      vy: 0,
    }));
    switches = [...(st.switches || []), ...(rule && rule.switches ? rule.switches : [])].map((s) => ({
      ...s,
      pressed: false,
      flash: 0,
    }));
    docks = st.docks.map((d) => ({
      ...d,
      occupiedBy: null,
      pulse: Math.random() * Math.PI * 2,
    }));
    pods = st.pods.map((p, idx) => {
      const localFluid = getLocalWaterDensity(p.y);
      const diff = localFluid - p.density;
      return {
        id: idx,
        type: p.type,
        x: p.x,
        y: p.y,
        spawnX: p.x,
        spawnY: p.y,
        vx: 0,
        vy: 0,
        prevVx: 0,
        r: p.r,
        density: p.density,
        wasSubmerged: p.y > WATER_Y,
        wasInBrine: st.brineY !== null && p.y > st.brineY,
        docked: false,
        dockProgress: 0,
        dockTarget: null,
        tilt: 0,
        tiltV: 0,
        sloshAngle: 0,
        sloshV: 0,
        squash: 0,
        propPhase: 0,
        trimDir: 0,
        valvePulse: 0,
        valveDir: 0,
        statePulse: 0,
        invalidPulse: 0,
        hurtCooldown: 0,
        pressureStress: 0,
        pressureAtm: 1.0,
        buoyForce: localFluid,
        gravForce: p.density,
        netForce: diff,
        buoyState: Math.abs(diff) <= 0.045 ? 'neutral' : diff > 0 ? 'positive' : 'negative',
        localFluid,
        submergedFrac: 1,
        wake: [],
        internalBubbles: [
          { x: -0.32, y: 0.25, r: 0.06, spd: 0.55 },
          { x: 0.14, y: 0.52, r: 0.05, spd: 0.42 },
          { x: 0.36, y: 0.1, r: 0.04, spd: 0.68 },
        ],
      };
    });

    activePodIdx = 0;
    buildObstacleDetails();
    initStreamMotes();
    buildPodSelector();
    syncHud();
    syncControlPanel();

    const tipText = (rule && rule.tip) || st.tip;
    if (showHint && tipText) {
      showToast(tipText, 4.2);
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

  function spawnFloatingText(x, y, text, color = '#ffe38e') {
    floatingTexts.push({ x, y, text, color, life: 1.05, maxLife: 1.05 });
  }

  function updateResourceUI() {
    const depleted = airMax !== null && airRemaining <= 0.001;
    btnFloat.disabled = depleted;
    btnSink.disabled = depleted;
    btnNeutral.disabled = depleted;
    densitySlider.disabled = depleted;
    btnFloat.classList.toggle('locked', depleted);
    btnSink.classList.toggle('locked', depleted);
    btnNeutral.classList.toggle('locked', depleted);

    if (airMax === null) {
      hudResource.textContent = '∞';
      resourceBar.style.width = '100%';
      hudResourcePill.classList.remove('low', 'empty');
      if (adjStatus) {
        adjStatus.textContent = '∞ AIR';
        adjStatus.style.color = '#79ffea';
      }
      return;
    }
    const clamped = Math.max(0, Math.round(airRemaining));
    const pct = clamp((airRemaining / airMax) * 100, 0, 100);
    hudResource.textContent = `${clamped}/${airMax}`;
    resourceBar.style.width = `${pct}%`;
    hudResourcePill.classList.toggle('empty', depleted);
    hudResourcePill.classList.toggle('low', !depleted && pct <= 30);
    if (adjStatus) {
      if (depleted) {
        adjStatus.textContent = 'LOCKED · 0 AIR';
        adjStatus.style.color = '#ff9c8a';
      } else {
        adjStatus.textContent = `${clamped} AIR LEFT`;
        adjStatus.style.color = pct <= 30 ? '#ffe28c' : '#a9d2e0';
      }
    }
  }

  function updateBuoyHudUI(pod) {
    if (!pod || !hudBuoyLevel || !hudBuoyPill) return;
    const rawPct = Math.round(((pod.buoyForce - pod.gravForce) / 0.5) * 100);
    const pct = clamp(rawPct, -100, 100);
    const prefix = pct > 0 ? '+' : '';
    hudBuoyLevel.textContent = `${prefix}${pct}%`;
    hudBuoyPill.classList.remove('positive', 'neutral', 'negative');
    hudBuoyPill.classList.add(pod.buoyState);
  }

  function updateTimerUI() {
    hudTime.textContent = formatTime(timeRemaining);
    if (hudTimePill) {
      hudTimePill.classList.toggle('critical', timeRemaining <= 10);
      hudTimePill.classList.toggle('low', timeRemaining > 10 && timeRemaining <= 20);
    }
  }

  function syncHud() {
    hudStage.textContent = `${stageIdx + 1} / ${STAGES.length}`;
    hudStageName.textContent = STAGES[stageIdx].name;
    const dockedCount = pods.filter((p) => p.docked).length;
    hudDocked.textContent = `${dockedCount} / ${pods.length}`;
    if (hudSwitchesPill && hudSwitches) {
      if (switches.length > 0) {
        const swDone = switches.filter((sw) => sw.pressed).length;
        hudSwitchesPill.classList.remove('hidden');
        hudSwitchesPill.classList.toggle('sw-done', swDone === switches.length);
        hudSwitches.textContent = `${swDone} / ${switches.length}`;
      } else {
        hudSwitchesPill.classList.add('hidden');
      }
    }
    if (hudRulePill && hudRuleLabel) {
      if (activeRule && activeRule.hudBadge) {
        hudRulePill.classList.remove('hidden');
        hudRuleLabel.textContent = activeRule.hudBadge;
      } else {
        hudRulePill.classList.add('hidden');
      }
    }
    hudScore.textContent = String(totalScore + stageScore);
    updateTimerUI();
    updateResourceUI();
    updateBuoyHudUI(pods[activePodIdx]);

    hullPips.innerHTML = '';
    for (let i = 0; i < maxHull; i++) {
      const pip = document.createElement('span');
      pip.className = i < hull ? 'hull-pip' : 'hull-pip lost';
      hullPips.appendChild(pip);
    }
  }

  function updateBuoyStateUI(pod) {
    if (!pod || !buoyStateBadge) return;
    buoyStateBadge.classList.remove('positive', 'neutral', 'negative');
    buoyStateBadge.classList.add(pod.buoyState);
    if (pod.buoyState === 'positive') buoyStateBadge.textContent = '▲ POSITIVE';
    else if (pod.buoyState === 'negative') buoyStateBadge.textContent = '▼ NEGATIVE';
    else buoyStateBadge.textContent = '● NEUTRAL';
  }

  function syncControlPanel() {
    const pod = pods[activePodIdx];
    if (!pod) return;
    densitySlider.value = pod.density.toFixed(2);
    podDensityVal.textContent = pod.density.toFixed(2);
    waterDensityVal.textContent = pod.localFluid.toFixed(2);
    const pct = ((pod.localFluid - MIN_DENSITY) / (MAX_DENSITY - MIN_DENSITY)) * 100;
    fluidMarker.style.left = `${clamp(pct, 0, 100)}%`;
    updateBuoyStateUI(pod);
    updatePodSelectorUI();
  }

  let levelsReturnMode = 'title';
  let controlsReturnMode = 'title';

  function hideAllOverlays() {
    titleOverlay.classList.add('hidden');
    controlsOverlay.classList.add('hidden');
    levelSelectOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    clearOverlay.classList.add('hidden');
    loseOverlay.classList.add('hidden');
    victoryOverlay.classList.add('hidden');
  }

  function openControlsModal(fromMode) {
    Sound.unlock();
    Sound.click();
    controlsReturnMode = fromMode || mode;
    if (mode === 'playing') {
      mode = 'paused';
      holdDir = 0;
      holdTrimDir = 0;
      keys.clear();
    }
    hideAllOverlays();
    controlsOverlay.classList.remove('hidden');
  }

  function closeControlsModal() {
    Sound.click();
    controlsOverlay.classList.add('hidden');
    if (controlsReturnMode === 'title') {
      titleOverlay.classList.remove('hidden');
    } else if (controlsReturnMode === 'paused') {
      pauseOverlay.classList.remove('hidden');
    } else {
      mode = 'playing';
      lastFrameTime = performance.now();
    }
  }

  function renderLevelGrid() {
    if (!levelGrid) return;
    levelGrid.innerHTML = '';
    STAGES.forEach((st, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'level-card' + (idx === stageIdx && mode !== 'title' ? ' current' : '');
      const stars = stageStars[idx] || 0;
      const starText = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      const rule = getLevelRule(idx);
      const best = typeof bestTimes[idx] === 'number' ? `${bestTimes[idx].toFixed(1)}s` : '--';
      const airCap = rule && typeof rule.strictAirCap === 'number' ? rule.strictAirCap : st.airLimit;
      const airText = airCap === null ? '∞ Air' : `${airCap} Air`;
      const objText = (rule && rule.objectiveNote) || st.objective;
      btn.innerHTML = `
        <div class="level-card-top">
          <span>LEVEL ${idx + 1}</span>
          <span class="level-card-stars">${starText}</span>
        </div>
        <div class="level-card-title">${st.name}</div>
        <div class="level-card-obj">${objText}</div>
        <div class="level-card-meta">
          <span>⏱ ${st.timeLimit}s</span>
          <span>•</span>
          <span>${airText}</span>
          <span>•</span>
          <span>Best: ${best}</span>
        </div>
      `;
      btn.addEventListener('click', () => {
        Sound.unlock();
        Sound.click();
        hideAllOverlays();
        mode = 'playing';
        hud.classList.remove('hidden');
        controlPanel.classList.remove('hidden');
        resize();
        loadStage(idx, true);
      });
      levelGrid.appendChild(btn);
    });
  }

  function openLevelSelect(fromMode) {
    Sound.unlock();
    Sound.click();
    levelsReturnMode = fromMode || mode;
    if (mode === 'playing') {
      mode = 'paused';
      holdDir = 0;
      holdTrimDir = 0;
      keys.clear();
    }
    hideAllOverlays();
    renderLevelGrid();
    levelSelectOverlay.classList.remove('hidden');
  }

  function openMainMenu() {
    Sound.click();
    holdDir = 0;
    keys.clear();
    mode = 'title';
    hideAllOverlays();
    hud.classList.add('hidden');
    controlPanel.classList.add('hidden');
    resize();
    loadStage(0, false);
    titleOverlay.classList.remove('hidden');
  }

  function pauseGame() {
    if (mode !== 'playing') return;
    Sound.click();
    mode = 'paused';
    holdDir = 0;
    holdTrimDir = 0;
    keys.clear();
    btnFloat.classList.remove('held');
    btnSink.classList.remove('held');
    btnLeft.classList.remove('held');
    btnRight.classList.remove('held');
    const st = STAGES[stageIdx];
    const rule = activeRule;
    pauseTitle.textContent = `Level ${stageIdx + 1} · ${st.name}`;
    pauseObjective.textContent = (rule && rule.objectiveNote) || st.objective;
    pauseCompletion.textContent = (rule && rule.completionNote) || st.completion;
    pauseScore.textContent = String(totalScore + stageScore);
    pauseTime.textContent = formatTime(timeRemaining);
    pauseAir.textContent = airMax === null ? '∞' : `${Math.round(Math.max(0, airRemaining))}`;
    pauseOverlay.classList.remove('hidden');
  }

  function resumeGame() {
    if (mode !== 'paused') return;
    Sound.click();
    pauseOverlay.classList.add('hidden');
    mode = 'playing';
    lastFrameTime = performance.now();
  }

  // ---- Screen / Mode Transitions ----
  function startGame() {
    Sound.unlock();
    Sound.click();
    mode = 'playing';
    totalTime = 0;
    totalScore = 0;
    stageScore = 0;
    totalStars = 0;
    stageStars = [];
    hideAllOverlays();
    hud.classList.remove('hidden');
    controlPanel.classList.remove('hidden');
    resize();
    loadStage(0, true);
  }

  function evaluateMandatoryConditions() {
    const dockedCount = pods.filter((p) => p.docked).length;
    const totalPods = pods.length;
    const allPodsDocked = totalPods > 0 && dockedCount === totalPods;
    const switchesDone = switches.filter((sw) => sw.pressed).length;
    const totalSwitches = switches.length;
    const missingSwitches = switches.filter((sw) => !sw.pressed).map((sw) => sw.label);
    const allSwitchesPressed = totalSwitches === 0 || missingSwitches.length === 0;
    const hasTimeLeft = timeRemaining > 0;
    const hasHullLeft = hull > 0;
    const withinAirCap = airMax === null || airRemaining >= -0.001;
    const allPassed = allPodsDocked && allSwitchesPressed && hasTimeLeft && hasHullLeft && withinAirCap;
    return {
      allPodsDocked,
      dockedCount,
      totalPods,
      allSwitchesPressed,
      switchesDone,
      totalSwitches,
      missingSwitches,
      hasTimeLeft,
      hasHullLeft,
      withinAirCap,
      allPassed,
    };
  }

  function renderLoseChecklist(cond, reason) {
    if (!loseChecklist) return;
    const rows = [
      {
        ok: cond.allPodsDocked,
        label: 'Pods Docked',
        val: `${cond.dockedCount} / ${cond.totalPods}`,
      },
    ];
    if (cond.totalSwitches > 0) {
      rows.push({
        ok: cond.allSwitchesPressed,
        label: 'Mandatory Switches',
        val: cond.allSwitchesPressed
          ? `${cond.switchesDone} / ${cond.totalSwitches} ON`
          : `${cond.switchesDone} / ${cond.totalSwitches} (missing: ${cond.missingSwitches.join(', ')})`,
      });
    }
    rows.push({
      ok: reason !== 'air' && cond.withinAirCap,
      label: airMax === null ? 'Buoyancy Resource' : `Air Cap (max ${airMax})`,
      val: airMax === null
        ? '∞ Unlimited'
        : `${Math.max(0, Math.round(airRemaining))} / ${airMax}${reason === 'air' ? ' EMPTY' : ''}`,
    });
    rows.push({
      ok: cond.hasHullLeft,
      label: 'Hull Integrity',
      val: `${hull} / ${maxHull}${cond.hasHullLeft ? '' : ' BREACHED'}`,
    });
    rows.push({
      ok: cond.hasTimeLeft,
      label: 'Countdown Timer',
      val: cond.hasTimeLeft ? formatTime(timeRemaining) : '00:00 EXPIRED',
    });

    loseChecklist.innerHTML = rows
      .map(
        (r) =>
          `<div class="bd-row ${r.ok ? 'cond-pass' : 'cond-fail'}"><span>${r.ok ? '✓' : '✕'} ${r.label}</span><strong>${r.val}</strong></div>`
      )
      .join('');
  }

  function triggerLose(reason) {
    if (resultLocked || mode !== 'playing') return;
    resultLocked = true;
    mode = 'lose';
    hideAllOverlays();
    holdDir = 0;
    holdTrimDir = 0;
    keys.clear();
    btnFloat.classList.remove('held');
    btnSink.classList.remove('held');
    btnLeft.classList.remove('held');
    btnRight.classList.remove('held');
    Sound.hurt();

    const cond = evaluateMandatoryConditions();
    const missingSwSuffix = !cond.allSwitchesPressed
      ? ` Mandatory switch(es) still OFF: ${cond.missingSwitches.join(', ')}.`
      : '';

    if (reason === 'hull') {
      loseBadge.textContent = 'HULL BREACHED';
      loseTitle.textContent = 'Pod Compromised!';
      loseMessage.textContent = `Critical impact or crush pressure breached the hull.${missingSwSuffix}`;
      triggerVisualCue('hurt', '✕', 'HULL BREACHED', 2.4);
    } else if (reason === 'air') {
      loseBadge.textContent = 'RESOURCE DEPLETED';
      loseTitle.textContent = 'Buoyancy Air Empty!';
      loseMessage.textContent = cond.allPodsDocked && !cond.allSwitchesPressed
        ? `Pod docked, but air ran out before activating mandatory switch(es): ${cond.missingSwitches.join(', ')}.`
        : `Air reserve (${airMax}) ran out before all mandatory objectives completed.${missingSwSuffix}`;
      triggerVisualCue('hurt', '✕', 'AIR DEPLETED', 2.4);
    } else {
      loseBadge.textContent = 'TIME EXPIRED';
      loseTitle.textContent = 'Out of Time!';
      loseMessage.textContent = cond.allPodsDocked && !cond.allSwitchesPressed
        ? `Pod docked, but time expired before activating mandatory switch(es): ${cond.missingSwitches.join(', ')}.`
        : `Countdown hit 00:00 with objectives incomplete.${missingSwSuffix}`;
      triggerVisualCue('hurt', '✕', 'TIME EXPIRED', 2.4);
    }

    loseLevel.textContent = `${stageIdx + 1} / ${STAGES.length}`;
    loseDocked.textContent = `${cond.dockedCount} / ${cond.totalPods}`;
    loseAir.textContent = airMax === null ? '∞' : String(Math.max(0, Math.round(airRemaining)));
    loseScore.textContent = String(totalScore + stageScore);
    renderLoseChecklist(cond, reason);
    loseOverlay.classList.remove('hidden');
  }

  function triggerStageClear() {
    if (resultLocked || mode !== 'playing') return;
    const cond = evaluateMandatoryConditions();
    if (!cond.allPassed) {
      if (cond.allPodsDocked && !cond.allSwitchesPressed) {
        const list = cond.missingSwitches.join(', ');
        showToast(`Mandatory switch(es) required: ${list}`, 3.0);
        triggerInvalidAction(`MISSING SWITCH: ${list}`);
      }
      return;
    }

    resultLocked = true;
    hideAllOverlays();
    const st = STAGES[stageIdx];
    const objScore = stageScore;
    const levelBase = (stageIdx + 1) * 300;
    const accuracyPct = clamp(100 - hardBumps * 10 - (maxHull - hull) * 20, 0, 100);
    const accuracyBonus = Math.round(accuracyPct * 3);
    const effPct = airMax === null ? 100 : Math.round(clamp((airRemaining / airMax) * 100, 0, 100));
    const efficiencyBonus = airMax === null ? 200 : Math.round(Math.max(0, airRemaining) * 10);
    const timeBonus = Math.round(Math.max(0, timeRemaining) * 8);

    stageScore = levelBase + objScore + accuracyBonus + efficiencyBonus + timeBonus;
    totalScore += stageScore;

    // Persist personal best score & completion time safely
    if (totalScore > bestScore) {
      bestScore = totalScore;
    }
    const prevBest = bestTimes[stageIdx];
    if (typeof prevBest !== 'number' || stageTime < prevBest) {
      bestTimes[stageIdx] = Number(stageTime.toFixed(1));
    }
    try {
      window.localStorage.setItem('ballastBay_bestScore', String(bestScore));
      window.localStorage.setItem('ballastBay_bestTimes', JSON.stringify(bestTimes));
    } catch (_) {}

    const stars =
      1 +
      (accuracyPct >= 80 && hull === maxHull ? 1 : 0) +
      (stageTime <= st.parTime || effPct >= 45 ? 1 : 0);
    stageStars[stageIdx] = stars;
    totalTime += stageTime;
    totalStars = stageStars.reduce((a, b) => a + (b || 0), 0);

    if (stageIdx >= STAGES.length - 1) {
      Sound.victory();
      triggerVisualCue('complete', '🏆', 'ALL 8 CLEAR!', 2.6);
      mode = 'victory';
      victoryScore.textContent = String(totalScore);
      victoryBest.textContent = String(bestScore);
      victoryTime.textContent = formatTime(totalTime);
      victoryStars.textContent = `${totalStars} / ${STAGES.length * 3}`;
      hud.classList.add('hidden');
      controlPanel.classList.add('hidden');
      resize();
      victoryOverlay.classList.remove('hidden');
    } else {
      Sound.stageClear();
      triggerVisualCue('complete', '★', 'STAGE CLEAR!', 2.2);
      mode = 'clear';
      clearTitle.textContent = `${st.name} Cleared!`;
      clearScore.textContent = String(stageScore);
      clearTime.textContent = `${stageTime.toFixed(1)}s`;
      clearBestTime.textContent = `${(bestTimes[stageIdx] ?? stageTime).toFixed(1)}s`;
      clearStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      bdClear.textContent = `+${levelBase}`;
      bdObj.textContent = `+${objScore}`;
      bdAccPct.textContent = `${accuracyPct}%`;
      bdAcc.textContent = `+${accuracyBonus}`;
      bdEffPct.textContent = airMax === null ? '∞' : `${effPct}%`;
      bdEff.textContent = `+${efficiencyBonus}`;
      bdTime.textContent = `+${timeBonus}`;
      clearOverlay.classList.remove('hidden');
    }
    hudScore.textContent = String(totalScore);
  }

  // ---- Physics Update & Solid Collision Resolution ----
  function resolveCircleRect(pod, rx, ry, rw, rh, isHardImpact = true, rectVy = 0, allowEffects = true, rectVx = 0) {
    const cx = clamp(pod.x, rx, rx + rw);
    const cy = clamp(pod.y, ry, ry + rh);
    const dx = pod.x - cx;
    const dy = pod.y - cy;
    const distSq = dx * dx + dy * dy;

    if (distSq >= pod.r * pod.r) return false;

    const dist = Math.sqrt(distSq);
    let nx = 0;
    let ny = -1;
    let overlap = 0;

    if (dist > 0.0001) {
      nx = dx / dist;
      ny = dy / dist;
      overlap = pod.r - dist;
    } else {
      // Pod center inside rectangle: eject cleanly along shallowest escape axis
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

    // Separate completely out of obstacle geometry
    pod.x += nx * overlap;
    pod.y += ny * overlap;

    // Account for moving obstacle/platform velocity
    const relVx = pod.vx - rectVx;
    const relVy = pod.vy - rectVy;
    const vn = relVx * nx + relVy * ny;

    if (vn < 0) {
      const impact = -vn;
      const restitution = 0.28;
      pod.vx -= (1 + restitution) * vn * nx;
      pod.vy -= (1 + restitution) * vn * ny;

      // Friction along tangent surface
      const tx = -ny;
      const ty = nx;
      const vt = relVx * tx + relVy * ty;
      pod.vx -= vt * 0.14 * tx;
      pod.vy -= vt * 0.14 * ty;

      if (allowEffects && impact > 52) {
        Sound.bump(impact);
        spawnBubble(cx, cy, nx * 26, -24, 2.4 + Math.random() * 2.2);
        if (impact > 95) {
          if (mode === 'playing') hardBumps += 1;
          particles.push({
            kind: 'ring',
            x: cx,
            y: cy,
            vx: 0,
            vy: 0,
            r: 5,
            life: 0.28,
            maxLife: 0.28,
            color: 'rgba(205, 248, 255, 0.72)',
          });
        }
      }

      if (allowEffects && isHardImpact && impact > 265 && pod.hurtCooldown <= 0 && mode === 'playing') {
        damageHull(cx, cy);
        pod.hurtCooldown = 1.0;
      }
    }
    return true;
  }

  function clampPodToBounds(pod, dt, allowEffects = true) {
    if (pod.x - pod.r < TANK_LEFT) {
      pod.x = TANK_LEFT + pod.r;
      if (pod.vx < 0) {
        if (allowEffects && -pod.vx > 75) Sound.bump(-pod.vx);
        pod.vx = -pod.vx * 0.35;
      }
    }
    if (pod.x + pod.r > TANK_RIGHT) {
      pod.x = TANK_RIGHT - pod.r;
      if (pod.vx > 0) {
        if (allowEffects && pod.vx > 75) Sound.bump(pod.vx);
        pod.vx = -pod.vx * 0.35;
      }
    }
    if (pod.y + pod.r > FLOOR_Y) {
      pod.y = FLOOR_Y - pod.r;
      if (pod.vy > 0) {
        if (allowEffects && pod.vy > 55) spawnSiltPuff(pod.x, FLOOR_Y, Math.min(10, Math.round(pod.vy * 0.04)));
        if (allowEffects && pod.vy > 85) Sound.bump(pod.vy);
        pod.vy = -pod.vy * 0.22;
        pod.vx *= 0.9;
      } else if (allowEffects && Math.abs(pod.vx) > 45 && Math.random() < dt * 8) {
        spawnSiltPuff(pod.x, FLOOR_Y, 1);
      }
    }
    if (pod.y - pod.r < 28) {
      pod.y = 28 + pod.r;
      if (pod.vy < 0) pod.vy = 0;
    }
  }

  function getKeyboardBuoyancyDir() {
    let dir = 0;
    const inc =
      keys.has('ArrowUp') ||
      keys.has('KeyW') ||
      keys.has('KeyE') ||
      keys.has('PageUp') ||
      keys.has('Equal') ||
      keys.has('NumpadAdd');
    const dec =
      keys.has('ArrowDown') ||
      keys.has('KeyS') ||
      keys.has('KeyQ') ||
      keys.has('PageDown') ||
      keys.has('Minus') ||
      keys.has('NumpadSubtract');
    if (inc && !dec) dir = -1; // Increase buoyancy -> lower density -> float up
    else if (dec && !inc) dir = 1; // Decrease buoyancy -> raise density -> sink down
    return dir;
  }

  function damageHull(x, y) {
    hull = Math.max(0, hull - 1);
    hitFlash = 0.35;
    screenShake = reducedMotion ? 0 : 8;
    Sound.hurt();
    triggerVisualCue('hurt', '⚠', 'HULL HIT!', 1.5);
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
      triggerLose('hull');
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

  function classifyBuoyancy(pod) {
    const diff = pod.buoyForce - pod.gravForce;
    pod.netForce = diff;
    if (Math.abs(diff) <= 0.045) return 'neutral';
    return diff > 0 ? 'positive' : 'negative';
  }

  function spawnSiltPuff(x, y, count = 6) {
    for (let i = 0; i < count; i++) {
      if (particles.length > 290) return;
      particles.push({
        kind: 'silt',
        x: x + (Math.random() - 0.5) * 24,
        y: y - Math.random() * 4,
        vx: (Math.random() - 0.5) * 65,
        vy: -14 - Math.random() * 34,
        r: 3 + Math.random() * 4.5,
        life: 0.65 + Math.random() * 0.55,
        maxLife: 1.2,
        color: 'rgba(204, 178, 122, 0.62)',
      });
    }
  }

  function spawnHaloclineRing(x, y) {
    particles.push({
      kind: 'ring',
      x,
      y,
      vx: 0,
      vy: 0,
      r: 10,
      life: 0.65,
      maxLife: 0.65,
      color: '#ffe588',
    });
    for (let i = 0; i < 8; i++) {
      spawnBubble(
        x + (Math.random() - 0.5) * 34,
        y + (Math.random() - 0.5) * 6,
        (Math.random() - 0.5) * 40,
        -25 - Math.random() * 25,
        2.2 + Math.random() * 2.2,
        'rgba(255, 232, 148, 0.85)'
      );
    }
  }

  function spendAirForDelta(delta) {
    if (airMax === null || Math.abs(delta) < 0.0001) return delta;
    if (airRemaining <= 0.001) {
      if (!outOfAirWarned) {
        outOfAirWarned = true;
        showToast('Air reserve empty! Press R to retry Stage ' + (stageIdx + 1) + '.', 3.0);
        Sound.warning('air');
        triggerVisualCue('warning', '⚠', 'AIR EMPTY', 2.4);
      }
      updateResourceUI();
      return 0;
    }
    const maxAffordableDelta = airRemaining / RESOURCE_PER_DENSITY;
    const actualDelta = Math.sign(delta) * Math.min(Math.abs(delta), maxAffordableDelta);
    airRemaining = Math.max(0, airRemaining - Math.abs(actualDelta) * RESOURCE_PER_DENSITY);
    if (!lowAirWarned && airRemaining > 0.001 && airRemaining / airMax <= 0.3) {
      lowAirWarned = true;
      Sound.warning('air');
      triggerVisualCue('warning', '⚠', 'LOW AIR', 2.0);
    }
    if (airRemaining <= 0.001 && !outOfAirWarned) {
      outOfAirWarned = true;
      showToast('Air reserve empty! Ride the currents or press R to retry.', 3.0);
      Sound.warning('air');
      triggerVisualCue('warning', '⚠', 'AIR EMPTY', 2.4);
    }
    updateResourceUI();
    return actualDelta;
  }

  function adjustActivePodDensity(delta) {
    const pod = pods[activePodIdx];
    if (!pod || pod.docked || mode !== 'playing') return;
    if (airMax !== null && airRemaining <= 0.001) {
      triggerInvalidAction('NO AIR LEFT', pod);
      updateResourceUI();
      return;
    }
    if (delta < 0 && pod.density <= MIN_DENSITY + 0.0005) {
      triggerInvalidAction('MAX BUOYANCY (0.50)', pod);
      return;
    }
    if (delta > 0 && pod.density >= MAX_DENSITY - 0.0005) {
      triggerInvalidAction('MIN BUOYANCY (1.65)', pod);
      return;
    }
    const targetDensity = clamp(pod.density + delta, MIN_DENSITY, MAX_DENSITY);
    const wantedDelta = targetDensity - pod.density;
    const allowedDelta = spendAirForDelta(wantedDelta);
    if (Math.abs(allowedDelta) <= 0.0005) {
      triggerInvalidAction('NO AIR LEFT', pod);
      return;
    }

    pod.density = clamp(pod.density + allowedDelta, MIN_DENSITY, MAX_DENSITY);
    pod.buoyState = classifyBuoyancy(pod);
    const rising = allowedDelta < 0;
    pod.valvePulse = 0.22;
    pod.statePulse = 0.36;
    pod.valveDir = rising ? -1 : 1;
    Sound.bubble(rising);
    if (Math.random() < 0.78) {
      if (rising) {
        // Expanding air valve pushes buoyant bubbles out of bottom ballast keel
        spawnBubble(
          pod.x + (Math.random() - 0.5) * pod.r * 0.65,
          pod.y + pod.r * 0.82,
          pod.vx * 0.25 + (Math.random() - 0.5) * 28,
          -38 - Math.random() * 35,
          2.2 + Math.random() * 2.8,
          'rgba(182, 255, 245, 0.88)'
        );
      } else {
        // Flooding ballast vents tiny trapped air out top snorkel hatch
        spawnBubble(
          pod.x + (Math.random() - 0.5) * pod.r * 0.4,
          pod.y - pod.r * 0.92,
          pod.vx * 0.25 + (Math.random() - 0.5) * 24,
          -70 - Math.random() * 40,
          2.0 + Math.random() * 2.6,
          'rgba(255, 210, 190, 0.85)'
        );
      }
    }
    syncControlPanel();
  }

  function setNeutralBuoyancy() {
    const pod = pods[activePodIdx];
    if (!pod || pod.docked || mode !== 'playing') return;
    const targetDensity = clamp(pod.localFluid, MIN_DENSITY, MAX_DENSITY);
    const allowedDelta = spendAirForDelta(targetDensity - pod.density);
    if (Math.abs(allowedDelta) <= 0.0005 && Math.abs(targetDensity - pod.density) > 0.005) return;

    pod.density = clamp(pod.density + allowedDelta, MIN_DENSITY, MAX_DENSITY);
    pod.gravForce = pod.density;
    pod.buoyState = classifyBuoyancy(pod);
    pod.valvePulse = 0.35;
    pod.statePulse = 0.55;
    pod.valveDir = 0;
    Sound.validAction();
    triggerVisualCue('valid', '●', 'NEUTRAL SET', 1.2);
    particles.push({
      kind: 'ring',
      x: pod.x,
      y: pod.y,
      vx: 0,
      vy: 0,
      r: pod.r * 0.8,
      life: 0.5,
      maxLife: 0.5,
      color: '#ffd166',
    });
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

  function cycleBuoyancyWithSpace() {
    const pod = pods[activePodIdx];
    if (!pod || pod.docked || mode !== 'playing') return;

    const waterRho = clamp(pod.localFluid, MIN_DENSITY, MAX_DENSITY);
    let targetDensity = waterRho;
    let label = '● NEUTRAL';
    let color = '#ffd166';
    let vDir = 0;

    if (pod.buoyState === 'neutral') {
      targetDensity = clamp(waterRho - 0.30, MIN_DENSITY, MAX_DENSITY);
      label = '▲ POSITIVE';
      color = '#4cf7de';
      vDir = -1;
    } else if (pod.buoyState === 'positive') {
      targetDensity = clamp(waterRho + 0.30, MIN_DENSITY, MAX_DENSITY);
      label = '▼ NEGATIVE';
      color = '#ff8e6b';
      vDir = 1;
    } else {
      targetDensity = waterRho;
      label = '● NEUTRAL';
      color = '#ffd166';
      vDir = 0;
    }

    const allowedDelta = spendAirForDelta(targetDensity - pod.density);
    if (Math.abs(allowedDelta) <= 0.0005 && Math.abs(targetDensity - pod.density) > 0.005) return;

    pod.density = clamp(pod.density + allowedDelta, MIN_DENSITY, MAX_DENSITY);
    pod.gravForce = pod.density;
    pod.buoyState = classifyBuoyancy(pod);
    pod.valvePulse = 0.35;
    pod.statePulse = 0.6;
    pod.valveDir = vDir;
    Sound.validAction();
    triggerVisualCue('valid', vDir < 0 ? '▲' : vDir > 0 ? '▼' : '●', label, 1.3);
    spawnFloatingText(pod.x, pod.y - pod.r - 18, `SPACE → ${label}`, color);
    particles.push({
      kind: 'ring',
      x: pod.x,
      y: pod.y,
      vx: 0,
      vy: 0,
      r: pod.r * 0.85,
      life: 0.48,
      maxLife: 0.48,
      color,
    });
    for (let i = 0; i < 6; i++) {
      spawnBubble(
        pod.x + (Math.random() - 0.5) * pod.r * 0.8,
        vDir < 0 ? pod.y + pod.r * 0.7 : pod.y - pod.r * 0.6,
        (Math.random() - 0.5) * 38,
        vDir < 0 ? -32 : -62,
        2.3,
        color
      );
    }
    syncControlPanel();
  }

  function update(dt) {
    elapsed += dt;

    if (hitFlash > 0) hitFlash = Math.max(0, hitFlash - dt);
    if (cueFlash > 0) cueFlash = Math.max(0, cueFlash - dt);
    if (invalidCueTimer > 0) {
      invalidCueTimer = Math.max(0, invalidCueTimer - dt);
      if (invalidCueTimer <= 0 && controlPanel) controlPanel.classList.remove('invalid-cue');
    }
    if (cueTimer > 0) {
      cueTimer = Math.max(0, cueTimer - dt);
      if (cueTimer <= 0 && cueIndicator) cueIndicator.classList.add('hidden');
    }
    if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 26);
    if (stageFade > 0) stageFade = Math.max(0, stageFade - dt * 1.45);
    if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);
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

    // Marine snow drifting gently through currents
    for (const s of marineSnow) {
      s.x += (s.vx + Math.sin(elapsed * 0.9 + s.phase) * 6) * dt;
      s.y += (s.vy + Math.cos(elapsed * 0.7 + s.phase) * 3) * dt;
      if (s.x > TANK_RIGHT + 10) s.x = TANK_LEFT - 10;
      if (s.y > FLOOR_Y - 6) {
        s.y = WATER_Y + 8;
        s.x = TANK_LEFT + Math.random() * (TANK_RIGHT - TANK_LEFT);
      }
    }

    // Distant fish schools cruising steadily
    for (const sc of fishSchools) {
      sc.cx += sc.vx * dt;
      if (sc.vx > 0 && sc.cx > TANK_RIGHT + 95) sc.cx = TANK_LEFT - 95;
      if (sc.vx < 0 && sc.cx < TANK_LEFT - 95) sc.cx = TANK_RIGHT + 95;
    }

    // Vent ambient bubbles (only when vent is active!)
    for (const v of vents) {
      if (v.active === false) continue;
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

    // Floodgates (oscillating OR switch-controlled)
    for (const g of gates) {
      const prevY = g.y;
      if (g.mode === 'switch') {
        const target = g.open ? 1 : 0;
        g.openProgress = lerp(g.openProgress, target, dt * 4.5);
        g.y = lerp(g.closedY, g.openY, g.openProgress);
      } else {
        const mid = (g.minY + g.maxY) * 0.5;
        const amp = (g.maxY - g.minY) * 0.5;
        g.y = mid + Math.sin(elapsed * g.speed + g.phase) * amp;
      }
      g.vy = (g.y - prevY) / Math.max(0.001, dt);
    }

    // Movable platforms (horizontal or vertical timing carriers)
    for (const pl of platforms) {
      const prevX = pl.x;
      const prevY = pl.y;
      const mid = (pl.minPos + pl.maxPos) * 0.5;
      const amp = (pl.maxPos - pl.minPos) * 0.5;
      if (pl.axis === 'x') {
        pl.x = mid + Math.sin(elapsed * pl.speed + pl.phase) * amp;
      } else {
        pl.y = mid + Math.sin(elapsed * pl.speed + pl.phase) * amp;
      }
      pl.vx = (pl.x - prevX) / Math.max(0.001, dt);
      pl.vy = (pl.y - prevY) / Math.max(0.001, dt);
    }

    // Environment switch flash timers & floating score popups
    for (const sw of switches) {
      if (sw.flash > 0) sw.flash = Math.max(0, sw.flash - dt);
    }
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.life -= dt;
      ft.y -= 34 * dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    // Stream motes follow currents
    for (const m of streamMotes) {
      const c = currents[m.cIdx];
      if (!c) continue;
      m.x += c.vx * m.speedScale * dt;
      if (c.vx > 0 && m.x > TANK_RIGHT + m.len) m.x = TANK_LEFT - m.len;
      if (c.vx < 0 && m.x < TANK_LEFT - m.len) m.x = TANK_RIGHT + m.len;
    }

    // Title attract mode gently cycles positive, neutral & negative buoyancy
    if (mode === 'title') {
      updateWaves(dt);
      const demo = pods[0];
      if (demo) {
        const wave = Math.sin(elapsed * 0.85);
        demo.density = 1.0 + wave * 0.36;
        demo.y = 390 + Math.sin(elapsed * 0.85 - 0.6) * 135;
        demo.x = 590 + Math.sin(elapsed * 0.36) * 260;
        demo.vx = Math.cos(elapsed * 0.36) * 94;
        demo.vy = Math.cos(elapsed * 0.85 - 0.6) * 115;
        demo.tilt = clamp(demo.vx * 0.0014, -0.18, 0.18);
        demo.sloshAngle = Math.sin(elapsed * 1.4) * 0.18;
        demo.submergedFrac = 1;
        demo.localFluid = 1.0;
        demo.buoyForce = 1.0;
        demo.gravForce = demo.density;
        demo.buoyState = classifyBuoyancy(demo);
        demo.propPhase += dt * 7;
        demo.wake.push({ x: demo.x, y: demo.y, life: 0.65, maxLife: 0.65, r: demo.r * 0.52 });
        if (demo.wake.length > 26) demo.wake.shift();
        pruneWake(demo.wake, dt);
        if (Math.random() < dt * 9) {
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

    // Active play countdown timer + elapsed completion time tracker
    stageTime += dt;
    timeRemaining = Math.max(0, timeRemaining - dt);
    updateTimerUI();
    if (timeRemaining <= 5.0 && timeRemaining > 0) {
      const secCeil = Math.ceil(timeRemaining);
      if (secCeil >= 1 && secCeil <= 5 && secCeil < lastCountdownBeep) {
        lastCountdownBeep = secCeil;
        Sound.warning('timer');
        triggerVisualCue('warning', '⏱', `00:0${secCeil} LEFT`, 0.9);
      }
    }
    if (timeRemaining <= 0) {
      triggerLose('timeout');
      return;
    }

    // Resource-depletion lose state with brief grace window so coasting pods can still dock
    if (airMax !== null && airRemaining <= 0.001 && pods.some((p) => !p.docked)) {
      airEmptyGrace += dt;
      if (airEmptyGrace >= 4.0) {
        triggerLose('air');
        return;
      }
    } else {
      airEmptyGrace = 0;
    }

    // Handle continuous buoyancy adjustments (keyboard + hold buttons)
    const kbDir = getKeyboardBuoyancyDir();
    const inputDir = kbDir !== 0 ? kbDir : holdDir;
    btnFloat.classList.toggle('held', inputDir < 0);
    btnSink.classList.toggle('held', inputDir > 0);
    if (inputDir !== 0) {
      adjustActivePodDensity(inputDir * BALLAST_RATE * dt);
    }

    // Gentle lateral trim thruster on active pod (A/D, Left/Right, or on-screen buttons)
    let trimInput = holdTrimDir;
    const goLeft = keys.has('ArrowLeft') || keys.has('KeyA');
    const goRight = keys.has('ArrowRight') || keys.has('KeyD');
    if (goLeft && !goRight) trimInput = -1;
    else if (goRight && !goLeft) trimInput = 1;
    else if (goLeft && goRight) trimInput = 0;
    btnLeft.classList.toggle('held', trimInput < 0);
    btnRight.classList.toggle('held', trimInput > 0);

    // Integrate each pod with Archimedes' buoyancy + fluid drag + currents
    for (let pIdx = 0; pIdx < pods.length; pIdx++) {
      const pod = pods[pIdx];
      if (pod.hurtCooldown > 0) pod.hurtCooldown = Math.max(0, pod.hurtCooldown - dt);
      if (pod.valvePulse > 0) pod.valvePulse = Math.max(0, pod.valvePulse - dt);
      if (pod.statePulse > 0) pod.statePulse = Math.max(0, pod.statePulse - dt);
      if (pod.invalidPulse > 0) pod.invalidPulse = Math.max(0, pod.invalidPulse - dt);

      // Update internal bubbles floating inside glass ballast belly
      for (const ib of pod.internalBubbles) {
        ib.y -= ib.spd * dt;
        if (ib.y < -0.65) {
          ib.y = 0.72;
          ib.x = (Math.random() - 0.5) * 0.78;
        }
      }

      if (pod.docked && pod.dockTarget) {
        pod.x = lerp(pod.x, pod.dockTarget.x, dt * 6);
        pod.y = lerp(pod.y, pod.dockTarget.y, dt * 6);
        pod.vx *= 0.85;
        pod.vy *= 0.85;
        pod.tilt = lerp(pod.tilt, 0, dt * 6);
        pod.sloshAngle = lerp(pod.sloshAngle, 0, dt * 6);
        pod.squash = lerp(pod.squash, 0, dt * 8);
        pod.trimDir = 0;
        pod.buoyState = 'neutral';
        pod.dockProgress = Math.min(1, pod.dockProgress + dt * 2.5);
        pod.wake = [];
        continue;
      }

      const surfY = waterSurfaceY(pod.x);
      const subFrac = getSubmergedFraction(pod.y, pod.r, surfY);
      pod.submergedFrac = subFrac;

      const isSub = subFrac > 0.08;
      if (isSub !== pod.wasSubmerged && Math.abs(pod.vy) > 36) {
        splashAt(pod.x, clamp(pod.vy * 0.48, -190, 190));
      }
      pod.wasSubmerged = isSub;

      // Gentle surface meniscus ripples while floating near the waterline
      if (subFrac > 0.12 && subFrac < 0.88 && Math.random() < dt * 8) {
        const idx = clamp(
          Math.round(((pod.x - TANK_LEFT) / (TANK_RIGHT - TANK_LEFT)) * (WAVE_NODES - 1)),
          1,
          WAVE_NODES - 2
        );
        waveV[idx] += pod.vy * 0.08 + Math.sin(elapsed * 5 + pIdx) * 1.4;
      }

      // Detect crossing the dense brine halocline interface
      const st = STAGES[stageIdx];
      const inBrine = st.brineY !== null && pod.y > st.brineY;
      if (inBrine !== pod.wasInBrine) {
        spawnHaloclineRing(pod.x, st.brineY);
      }
      pod.wasInBrine = inBrine;

      // Fluid density at pod center
      const fluidDensity = subFrac > 0 ? getLocalWaterDensity(pod.y) : 0.0012;
      pod.localFluid = fluidDensity;

      // Hydrostatic pressure physics (Boyle's Law air compression + high-pressure stress)
      const atm = subFrac > 0 ? getPressureAt(pod.y) : 1.0;
      pod.pressureAtm = atm;
      const pressureComp = st.pressureChallenge ? Math.max(0, (atm - 1.6) * 0.028) : 0;
      const effDensity = pod.density + pressureComp;

      if (st.pressureChallenge && !pod.docked && atm >= 3.25) {
        pod.pressureStress = Math.min(1, pod.pressureStress + dt * 0.16);
        if (pod.pressureStress >= 0.4 && pod.pressureStress < 1) {
          Sound.warning('pressure');
          if (cueTimer <= 0.2) {
            triggerVisualCue('warning', '⚠', `HIGH PRESSURE ${atm.toFixed(1)} atm`, 0.95);
          }
        }
        if (pod.pressureStress >= 1) {
          pod.pressureStress = 0.25;
          damageHull(pod.x, pod.y);
          spawnFloatingText(pod.x, pod.y - 34, 'CRUSH DAMAGE!', '#ff8b73');
        }
      } else {
        pod.pressureStress = Math.max(0, pod.pressureStress - dt * 0.34);
      }

      // Archimedes Principle:
      // Downward gravity acceleration = +g
      // Upward buoyant acceleration   = -g * (fluidDensity * subFrac) / effDensity
      const buoyRatio = (fluidDensity * subFrac) / effDensity;
      const ayBuoy = -GRAVITY * buoyRatio;
      const ayGrav = GRAVITY;
      pod.gravForce = effDensity; // normalized for visual force arrow
      pod.buoyForce = fluidDensity * subFrac;
      pod.buoyState = classifyBuoyancy(pod);

      // Currents & bubble vents (sheltered harbor docks calm nearby horizontal current!)
      const rawCur = subFrac > 0 ? getCurrentAt(pod.x, pod.y) : { vx: 0, vy: 0 };
      let dockShelter = 1.0;
      for (const d of docks) {
        if (d.occupiedBy !== null || d.type !== pod.type) continue;
        const dd = Math.hypot(pod.x - d.x, pod.y - d.y);
        if (dd < 92) {
          dockShelter = Math.min(dockShelter, clamp((dd - 26) / 66, 0, 1));
        }
      }
      const cur = { vx: rawCur.vx * dockShelter, vy: rawCur.vy };
      const relVx = pod.vx - cur.vx;
      const relVy = pod.vy;

      // Fluid drag proportional to submerged fraction (water resists motion realistically)
      const dragLin = 0.2 + subFrac * 2.45;
      const dragQuad = subFrac * 0.0032;
      const axDrag = -(relVx * dragLin + relVx * Math.abs(relVx) * dragQuad);
      const ayDrag = -(relVy * (0.2 + subFrac * 2.85) + relVy * Math.abs(relVy) * dragQuad);

      const ayVent = subFrac * cur.vy;

      // Active pod lateral trim propulsion (gentle — currents remain king!)
      let axTrim = 0;
      if (pIdx === activePodIdx && trimInput !== 0) {
        axTrim = trimInput * (subFrac > 0.1 ? 265 : 90);
        pod.trimDir = trimInput;
        pod.propPhase += dt * 24;
        if (subFrac > 0.25 && Math.random() < dt * 22) {
          spawnBubble(
            pod.x - trimInput * (pod.r + 7),
            pod.y + (Math.random() - 0.5) * 8,
            -trimInput * (35 + Math.random() * 25),
            -18 - Math.random() * 20,
            1.6 + Math.random() * 1.8
          );
        }
      } else {
        pod.trimDir = 0;
        pod.propPhase += dt * (2 + Math.abs(pod.vx) * 0.06);
      }

      // Subtle weightless micro-bob when in neutral buoyancy
      const neutralBob = pod.buoyState === 'neutral' && subFrac > 0.85
        ? Math.sin(elapsed * 2.4 + pIdx * 1.9) * 14
        : 0;

      const prevVx = pod.vx;
      pod.vx += (axDrag + axTrim) * dt;
      pod.vy += (ayGrav + ayBuoy + ayDrag + ayVent + neutralBob) * dt;

      // Clamp maximum velocity for clean, forgiving feel
      const speed = Math.hypot(pod.vx, pod.vy);
      if (speed > 420) {
        const s = 420 / speed;
        pod.vx *= s;
        pod.vy *= s;
      }

      const ax = (pod.vx - prevVx) / Math.max(0.001, dt);
      pod.prevVx = prevVx;

      // Substepped integration prevents high-speed tunneling through thin ledges/gates
      const disp = Math.hypot(pod.vx * dt, pod.vy * dt);
      const subSteps = clamp(Math.ceil(disp / Math.max(8, pod.r * 0.35)), 1, 4);
      const subDt = dt / subSteps;
      for (let s = 0; s < subSteps; s++) {
        pod.x += pod.vx * subDt;
        pod.y += pod.vy * subDt;
        clampPodToBounds(pod, subDt, s === 0);
        for (const o of obstacles) {
          resolveCircleRect(pod, o.x, o.y, o.w, o.h, true, 0, s === 0);
        }
        for (const g of gates) {
          if (g.mode === 'switch' && g.open && g.openProgress > 0.85) continue;
          resolveCircleRect(pod, g.x, g.y, g.w, g.h, true, g.vy, s === 0, 0);
        }
        for (const pl of platforms) {
          resolveCircleRect(pod, pl.x, pl.y, pl.w, pl.h, true, pl.vy, s === 0, pl.vx);
        }
      }

      // Gentle sway/tilt based on horizontal velocity + trim thrust
      const targetTilt = clamp(pod.vx * 0.0016 + pod.trimDir * 0.06, -0.26, 0.26);
      pod.tiltV += (targetTilt - pod.tilt) * 28 * dt;
      pod.tiltV *= Math.pow(0.84, dt * 60);
      pod.tilt += pod.tiltV * dt;

      // Realistic sloshing physics for internal ballast water driven by horizontal acceleration
      const sloshTarget = clamp(-ax * 0.0012 - pod.tilt * 0.65, -0.42, 0.42);
      pod.sloshV += (sloshTarget - pod.sloshAngle) * 34 * dt;
      pod.sloshV *= Math.pow(0.88, dt * 60);
      pod.sloshAngle = clamp(pod.sloshAngle + pod.sloshV * dt, -0.48, 0.48);

      // Subtle hydrodynamic squash/stretch proportional to vertical surge speed (disabled in reduced motion to keep shapes exact)
      const targetSquash = reducedMotion ? 0 : clamp((Math.abs(pod.vy) - 45) * 0.00028, 0, 0.065);
      pod.squash = lerp(pod.squash, targetSquash, dt * 10);

      // Hydrodynamic slipstream wake trail behind moving pods
      if (subFrac > 0.25 && speed > 32) {
        const lastW = pod.wake[pod.wake.length - 1];
        if (!lastW || Math.hypot(pod.x - lastW.x, pod.y - lastW.y) > 10) {
          pod.wake.push({
            x: pod.x,
            y: pod.y,
            life: 0.72,
            maxLife: 0.72,
            r: pod.r * clamp(0.35 + speed / 420, 0.35, 0.78),
          });
          if (pod.wake.length > 24) pod.wake.shift();
        }
      }
      pruneWake(pod.wake, dt);

      // Keep inside tank walls and seabed floor (post-slosh/wake pass handled in iterative solver below)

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

      // Check environment switches
      for (const sw of switches) {
        if (sw.pressed) continue;
        if (Math.hypot(pod.x - sw.x, pod.y - sw.y) <= pod.r + sw.r) {
          sw.pressed = true;
          sw.flash = 0.8;
          stageScore += 200;
          Sound.switchOn();
          triggerVisualCue('valid', '⚡', `${sw.label} ON`, 1.6);
          spawnFloatingText(sw.x, sw.y - 26, '+200 · ' + sw.label + ' ON', sw.color);
          spawnCelebrationBurst(sw.x, sw.y, sw.color);
          if (sw.action === 'openGate') {
            const targetGate = gates.find((g) => g.id === sw.targetId);
            if (targetGate) targetGate.open = true;
            showToast(`${sw.label} unlocked! Adjust buoyancy to ride the next channel.`, 3.2);
          } else if (sw.action === 'boostFlow') {
            const targetVent = vents.find((v) => v.id === sw.targetId);
            if (targetVent) targetVent.active = true;
            if (typeof sw.boostCurrentIdx === 'number' && currents[sw.boostCurrentIdx]) {
              currents[sw.boostCurrentIdx].vx = sw.boostVx;
            }
            showToast(`${sw.label} ON & current boosted! Ride the lift to save air.`, 3.2);
          }
          syncHud();
          if (evaluateMandatoryConditions().allPassed) {
            triggerStageClear();
          }
        }
      }

      // Check matching dock capture!
      for (const d of docks) {
        if (d.occupiedBy !== null || d.type !== pod.type) continue;
        const dx = pod.x - d.x;
        const dy = pod.y - d.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 84) {
          // Responsive magnetic docking cradle so strong currents don't sweep pods past their goal
          pod.vx += (-dx * 7.5 - pod.vx * 4.5) * dt;
          pod.vy += (-dy * 7.5 - pod.vy * 4.5) * dt;
        }
        if (dist < 34 && speed < 175) {
          pod.docked = true;
          pod.dockTarget = d;
          d.occupiedBy = pod.id;
          stageScore += 500;
          spawnFloatingText(d.x, d.y - 30, '+500 DOCKED', POD_TYPES[pod.type].glow);
          spawnCelebrationBurst(d.x, d.y, POD_TYPES[pod.type].glow);
          Sound.dock();
          triggerVisualCue('complete', '★', `${POD_TYPES[pod.type].name.toUpperCase()} DOCKED`, 1.7);
          syncHud();
          // Select next undocked pod automatically or run final victory check
          if (pods.some((p) => !p.docked)) {
            if (pod.id === activePodIdx) selectNextActivePod();
          } else {
            triggerStageClear();
          }
          break;
        }
      }
    }

    // Iterative collision solver: prevents pods from ever pushing each other into obstacles or out of bounds
    for (let iter = 0; iter < 3; iter++) {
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

            if (iter === 0) {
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
      }

      // Re-enforce all solid obstacle, moving gate, and tank boundary constraints
      for (const pod of pods) {
        if (pod.docked) continue;
        clampPodToBounds(pod, dt, false);
        for (const o of obstacles) {
          resolveCircleRect(pod, o.x, o.y, o.w, o.h, false, 0, false);
        }
        for (const g of gates) {
          if (g.mode === 'switch' && g.open && g.openProgress > 0.85) continue;
          resolveCircleRect(pod, g.x, g.y, g.w, g.h, false, g.vy, false, 0);
        }
        for (const pl of platforms) {
          resolveCircleRect(pod, pl.x, pl.y, pl.w, pl.h, false, pl.vy, false, pl.vx);
        }
      }
    }

    updateWaves(dt);
    updateParticles(dt);

    // Keep gauge water-density, buoyancy %, resource & score synced smoothly
    const ap = pods[activePodIdx];
    if (ap) {
      waterDensityVal.textContent = ap.localFluid.toFixed(2);
      const pct = ((ap.localFluid - MIN_DENSITY) / (MAX_DENSITY - MIN_DENSITY)) * 100;
      fluidMarker.style.left = `${clamp(pct, 0, 100)}%`;
      updateBuoyStateUI(ap);
      updateBuoyHudUI(ap);
    }
    hudScore.textContent = String(totalScore + stageScore);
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
      } else if (p.kind === 'silt') {
        p.vx *= 0.94;
        p.vy = lerp(p.vy, 10, dt * 3);
        p.r += dt * 4.5;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      } else if (p.kind === 'ring') {
        p.r += dt * 78;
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

    // Camera shake (strictly disabled when reduced motion is preferred)
    const sx = !reducedMotion && screenShake > 0 ? (Math.random() - 0.5) * screenShake : 0;
    const sy = !reducedMotion && screenShake > 0 ? (Math.random() - 0.5) * screenShake : 0;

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
    drawFishSchools();
    drawCurrentLayers();
    drawDepthZones();
    drawBrineLayer();
    drawKelp(0);
    drawCoralClusters();
    drawVents();
    drawSwitches();
    drawDocks();
    drawObstacles();
    drawPlatforms();
    drawGates();
    drawSeabed();
    drawKelp(1);
    drawBgBubbles();
    drawGuidedTutorial();
    drawEquilibriumMarker();
    drawPods();
    drawParticles();
    drawFloatingTexts();
    drawWaterSurface();

    ctx.restore();

    // Brass-glass frame border around the harbor tank
    drawTankFrame();

    // Subtle in-world tip toast near top of water tank
    if (toastTimer > 0 && mode === 'playing') {
      drawToast();
    }

    // Animated stage-start banner
    if (bannerTimer > 0 && mode === 'playing') {
      drawStageBanner();
    }

    // Smooth aqua stage-transition curtain fade
    if (stageFade > 0) {
      ctx.save();
      roundRectPath(ctx, TANK_LEFT, 16, TANK_RIGHT - TANK_LEFT, WORLD_H - 32, 22);
      ctx.fillStyle = `rgba(12, 62, 86, ${stageFade})`;
      ctx.fill();
      ctx.restore();
    }

    // Brief damage or visual sound-cue border flash
    if (hitFlash > 0) {
      ctx.fillStyle = `rgba(255, 95, 70, ${hitFlash * 0.45})`;
      ctx.fillRect(TANK_LEFT, 16, TANK_RIGHT - TANK_LEFT, WORLD_H - 32);
    } else if (cueFlash > 0) {
      ctx.save();
      roundRectPath(ctx, TANK_LEFT, 16, TANK_RIGHT - TANK_LEFT, WORLD_H - 32, 22);
      ctx.strokeStyle = cueFlashColor;
      ctx.globalAlpha = clamp(cueFlash * 2.5, 0, 1);
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.restore();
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
    // Cheerful bright sunny cartoon sky
    const g = ctx.createLinearGradient(0, 16, 0, WATER_Y + 8);
    g.addColorStop(0, '#4bc9ff');
    g.addColorStop(0.55, '#9ce8ff');
    g.addColorStop(1, '#fff2c2');
    ctx.fillStyle = g;
    ctx.fillRect(TANK_LEFT, 16, TANK_RIGHT - TANK_LEFT, WATER_Y);

    // Radiant golden cartoon sun with playful rotating rays
    const sunX = 240;
    const sunY = 70;
    const sg = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 92);
    sg.addColorStop(0, 'rgba(255, 249, 178, 0.95)');
    sg.addColorStop(0.42, 'rgba(255, 224, 102, 0.55)');
    sg.addColorStop(1, 'rgba(255, 224, 102, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 92, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(sunX, sunY);
    ctx.rotate(elapsed * 0.18);
    ctx.strokeStyle = 'rgba(255, 226, 98, 0.65)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let r = 0; r < 10; r++) {
      const a = (r / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 32, Math.sin(a) * 32);
      ctx.lineTo(Math.cos(a) * 44, Math.sin(a) * 44);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffe052';
    ctx.strokeStyle = '#d98a14';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Cute cartoon island & striped lighthouse
    ctx.fillStyle = '#53bf78';
    ctx.strokeStyle = '#1b5c3d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(852, WATER_Y + 6);
    ctx.quadraticCurveTo(960, 82, 1086, WATER_Y + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fffaf0';
    ctx.strokeStyle = '#244b66';
    ctx.lineWidth = 2;
    ctx.fillRect(961, 70, 16, 36);
    ctx.strokeRect(961, 70, 16, 36);
    ctx.fillStyle = '#ff5a4d';
    ctx.fillRect(962, 82, 14, 9);
    ctx.beginPath();
    ctx.moveTo(956, 70);
    ctx.lineTo(969, 55);
    ctx.lineTo(982, 70);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Fluffy outlined cartoon clouds
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(84, 174, 214, 0.55)';
    ctx.lineWidth = 2;
    for (const c of clouds) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, 17 * c.s, 0, Math.PI * 2);
      ctx.arc(c.x + 18 * c.s, c.y - 7 * c.s, 21 * c.s, 0, Math.PI * 2);
      ctx.arc(c.x + 39 * c.s, c.y, 15 * c.s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawWaterBackground() {
    // Vibrant bright blue cartoon ocean gradient
    const g = ctx.createLinearGradient(0, WATER_Y, 0, FLOOR_Y + 20);
    g.addColorStop(0, '#27dcff');
    g.addColorStop(0.24, '#15b0ee');
    g.addColorStop(0.6, '#0d7ec9');
    g.addColorStop(1, '#0955a3');
    ctx.fillStyle = g;
    ctx.fillRect(TANK_LEFT, WATER_Y - 12, TANK_RIGHT - TANK_LEFT, WORLD_H - WATER_Y);

    // Bright turquoise sunlit band beneath the waves
    const surfGlow = ctx.createLinearGradient(0, WATER_Y, 0, WATER_Y + 130);
    surfGlow.addColorStop(0, 'rgba(182, 255, 255, 0.34)');
    surfGlow.addColorStop(1, 'rgba(182, 255, 255, 0)');
    ctx.fillStyle = surfGlow;
    ctx.fillRect(TANK_LEFT, WATER_Y - 4, TANK_RIGHT - TANK_LEFT, 130);

    // Layer 1: Playful rolling far blue reef hills
    ctx.fillStyle = 'rgba(10, 92, 168, 0.42)';
    ctx.beginPath();
    ctx.moveTo(TANK_LEFT, FLOOR_Y + 20);
    ctx.lineTo(TANK_LEFT, 430);
    ctx.quadraticCurveTo(160, 345, 310, 445);
    ctx.quadraticCurveTo(490, 325, 675, 432);
    ctx.quadraticCurveTo(860, 308, 1020, 422);
    ctx.quadraticCurveTo(1115, 372, TANK_RIGHT, 438);
    ctx.lineTo(TANK_RIGHT, FLOOR_Y + 20);
    ctx.closePath();
    ctx.fill();

    // Cute cartoon sunken shipwreck silhouette in deep blue haze
    ctx.save();
    ctx.strokeStyle = 'rgba(10, 74, 138, 0.36)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(645, FLOOR_Y + 6);
    ctx.quadraticCurveTo(735, 575, 835, 595);
    ctx.stroke();
    for (let r = 0; r < 5; r++) {
      const rx = 672 + r * 30;
      const base = 610 - Math.sin((r / 4) * Math.PI) * 18;
      ctx.beginPath();
      ctx.moveTo(rx, base);
      ctx.quadraticCurveTo(rx - 10, base - 38, rx + 8, base - 64);
      ctx.stroke();
    }
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(742, 588);
    ctx.lineTo(758, 488);
    ctx.moveTo(724, 520);
    ctx.lineTo(786, 532);
    ctx.stroke();
    ctx.restore();

    // Layer 2: Mid-ground cartoon reef ridge
    ctx.fillStyle = 'rgba(9, 76, 148, 0.5)';
    ctx.beginPath();
    ctx.moveTo(TANK_LEFT, FLOOR_Y + 20);
    ctx.lineTo(TANK_LEFT, 525);
    ctx.quadraticCurveTo(185, 452, 340, 532);
    ctx.quadraticCurveTo(510, 438, 695, 536);
    ctx.quadraticCurveTo(890, 448, 1065, 525);
    ctx.quadraticCurveTo(1125, 500, TANK_RIGHT, 532);
    ctx.lineTo(TANK_RIGHT, FLOOR_Y + 20);
    ctx.closePath();
    ctx.fill();

    // Playful drifting cartoon jellyfish floating gently in mid-background
    const jellies = [
      { x: 300, y: 265, s: 0.9, p: 0.5, c: '#ff9de2' },
      { x: 750, y: 310, s: 0.72, p: 2.3, c: '#c79dff' },
      { x: 960, y: 405, s: 0.65, p: 4.1, c: '#ffbe85' },
    ];
    for (const j of jellies) {
      const jx = j.x + Math.sin(elapsed * 0.6 + j.p) * 18;
      const jy = j.y + Math.sin(elapsed * 1.3 + j.p) * 14;
      const pulse = 1 + Math.sin(elapsed * 2.8 + j.p) * 0.08;
      ctx.save();
      ctx.translate(jx, jy);
      ctx.scale(j.s * pulse, j.s / pulse);
      ctx.globalAlpha = 0.55;
      // Wavy cartoon tentacles
      ctx.strokeStyle = j.c;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      for (let t = -2; t <= 2; t++) {
        ctx.beginPath();
        ctx.moveTo(t * 5, 4);
        ctx.quadraticCurveTo(
          t * 5 + Math.sin(elapsed * 3.5 + t + j.p) * 5,
          14,
          t * 5 - Math.sin(elapsed * 3.5 + t + j.p) * 4,
          24
        );
        ctx.stroke();
      }
      // Dome bell
      ctx.fillStyle = j.c;
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 4, 15, Math.PI, 0, false);
      ctx.quadraticCurveTo(0, 8, -15, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawFishSchools() {
    ctx.save();
    for (const sc of fishSchools) {
      const dir = sc.vx >= 0 ? 1 : -1;
      for (const f of sc.offsets) {
        const fx = sc.cx + f.dx;
        const fy = sc.cy + f.dy + Math.sin(elapsed * 2.4 + f.p) * 6;
        const s = sc.scale * f.sc * 9.5;
        const tailWag = Math.sin(elapsed * 10 + f.p) * 0.3;

        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(dir, 1);

        // Cheerful wagging tail fin
        ctx.fillStyle = sc.fin || sc.color;
        ctx.strokeStyle = '#0c3554';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-s * 0.72, 0);
        ctx.lineTo(-s * 1.48, -s * (0.56 + tailWag));
        ctx.lineTo(-s * 1.48, s * (0.56 - tailWag));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Rounded cartoon fish body
        ctx.fillStyle = sc.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, s, s * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();

        // Playful clownfish stripe
        if (sc.stripe) {
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(0, 0, s, s * 0.56, 0, 0, Math.PI * 2);
          ctx.clip();
          ctx.fillStyle = sc.stripe;
          ctx.fillRect(-s * 0.22, -s, s * 0.28, s * 2);
          ctx.restore();
        }

        // Crisp dark outline
        ctx.beginPath();
        ctx.ellipse(0, 0, s, s * 0.56, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Cute big cartoon eye
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(s * 0.44, -s * 0.14, s * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0c2740';
        ctx.beginPath();
        ctx.arc(s * 0.5, -s * 0.14, s * 0.11, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }
    ctx.restore();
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

  function drawDepthZones() {
    const st = STAGES[stageIdx];
    if (!st.depthZones || st.depthZones.length === 0) return;

    ctx.save();
    for (let i = 0; i < st.depthZones.length; i++) {
      const z = st.depthZones[i];
      ctx.fillStyle = z.tint;
      ctx.fillRect(TANK_LEFT, z.y1, TANK_RIGHT - TANK_LEFT, z.y2 - z.y1);

      if (i > 0) {
        ctx.strokeStyle = z.danger ? 'rgba(255, 134, 102, 0.5)' : 'rgba(130, 210, 250, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(TANK_LEFT, z.y1);
        ctx.lineTo(TANK_RIGHT, z.y1);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Subtle depth & pressure ruler badge on left margin
      const badgeColor = z.danger ? '#ff9d82' : '#bce9fa';
      const label = `${z.name} · ${z.atm.toFixed(1)} atm`;
      ctx.fillStyle = 'rgba(7, 24, 36, 0.58)';
      roundRectPath(ctx, TANK_LEFT + 14, z.y1 + 10, 152, 20, 10);
      ctx.fill();
      ctx.fillStyle = badgeColor;
      ctx.font = 'bold 9.5px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, TANK_LEFT + 24, z.y1 + 20);
    }

    // Subtle vertical depth gauge ticks along right edge (0m -> 30m)
    const rx = TANK_RIGHT - 16;
    ctx.strokeStyle = 'rgba(204, 240, 250, 0.35)';
    ctx.fillStyle = 'rgba(204, 240, 250, 0.6)';
    ctx.font = 'bold 9px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'right';
    for (let m = 0; m <= 30; m += 10) {
      const y = lerp(WATER_Y + 8, FLOOR_Y - 12, m / 30);
      ctx.beginPath();
      ctx.moveTo(rx - 8, y);
      ctx.lineTo(rx, y);
      ctx.stroke();
      ctx.fillText(`${m}m`, rx - 11, y);
    }
    ctx.restore();
  }

  function drawPlatforms() {
    for (const pl of platforms) {
      // Steel guide rail track
      ctx.save();
      ctx.strokeStyle = 'rgba(195, 228, 240, 0.32)';
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      if (pl.axis === 'x') {
        const cy = pl.y + pl.h * 0.5;
        ctx.moveTo(pl.minPos, cy);
        ctx.lineTo(pl.maxPos + pl.w, cy);
      } else {
        const cx = pl.x + pl.w * 0.5;
        ctx.moveTo(cx, pl.minPos);
        ctx.lineTo(cx, pl.maxPos + pl.h);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Moving platform brass-steel carrier slab
      const pg = ctx.createLinearGradient(pl.x, pl.y, pl.x, pl.y + pl.h);
      pg.addColorStop(0, '#5a8ea3');
      pg.addColorStop(0.5, '#345e72');
      pg.addColorStop(1, '#1d3744');
      ctx.fillStyle = pg;
      roundRectPath(ctx, pl.x, pl.y, pl.w, pl.h, 8);
      ctx.fill();

      // Gold hazard chevron edge & rivets
      ctx.strokeStyle = '#f5c255';
      ctx.lineWidth = 2;
      roundRectPath(ctx, pl.x, pl.y, pl.w, pl.h, 8);
      ctx.stroke();

      ctx.fillStyle = '#ffe194';
      for (let rx = pl.x + 20; rx < pl.x + pl.w - 14; rx += 46) {
        ctx.beginPath();
        ctx.arc(rx, pl.y + pl.h * 0.5, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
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

  function drawKelp(depthPass) {
    ctx.save();
    for (const k of kelpBlades) {
      const isFront = k.depth >= 0.55;
      if ((depthPass === 1) !== isFront) continue;

      const light = isFront ? 48 : 38;
      const segH = k.h / k.segs;
      let px = k.x;
      let py = FLOOR_Y + 6;
      const pts = [{ x: px, y: py }];

      const buildPath = () => {
        px = k.x;
        py = FLOOR_Y + 6;
        ctx.beginPath();
        ctx.moveTo(px, py);
        for (let s = 1; s <= k.segs; s++) {
          const frac = s / k.segs;
          const sway = Math.sin(elapsed * 1.65 + k.phase - frac * 2.2) * (10 + frac * 14);
          const nx = k.x + sway;
          const ny = FLOOR_Y + 6 - segH * s;
          ctx.quadraticCurveTo(px, (py + ny) * 0.5, nx, ny);
          px = nx;
          py = ny;
          if (pts.length <= s) pts.push({ x: nx, y: ny });
        }
      };

      // Bold cartoon dark-teal outline stroke
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      buildPath();
      ctx.strokeStyle = isFront ? '#0b473e' : 'rgba(10, 62, 60, 0.72)';
      ctx.lineWidth = k.w + 4;
      ctx.stroke();

      // Vibrant juicy emerald kelp fill stroke
      buildPath();
      ctx.strokeStyle = `hsla(${k.hue}, 72%, ${light}%, ${isFront ? 0.96 : 0.76})`;
      ctx.lineWidth = k.w;
      ctx.stroke();

      // Bouncy outlined leaf fronds
      if (k.hasLeaves) {
        ctx.fillStyle = `hsla(${k.hue + 10}, 78%, ${light + 10}%, ${isFront ? 0.95 : 0.78})`;
        ctx.strokeStyle = '#0c473e';
        ctx.lineWidth = 1.6;
        for (let s = 1; s < pts.length; s++) {
          const p = pts[s];
          const side = s % 2 === 0 ? 1 : -1;
          const flutter = Math.sin(elapsed * 2.4 + k.phase + s) * 0.25;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(side * 0.58 + flutter);
          ctx.beginPath();
          ctx.ellipse(side * 10, 0, 11, 4.4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    ctx.restore();
  }

  function drawCoralClusters() {
    ctx.save();
    for (const c of coralClusters) {
      const sway = Math.sin(elapsed * 1.4 + c.phase) * 3.5;
      const baseY = FLOOR_Y + 4;
      if (c.kind === 'fan') {
        ctx.lineCap = 'round';
        for (let b = 0; b < c.branches; b++) {
          const spread = (b - (c.branches - 1) * 0.5) * 12;
          const tipX = c.x + spread + sway;
          const tipY = baseY - c.h * (0.72 + (b % 2) * 0.28);

          // Bold cartoon outline
          ctx.strokeStyle = '#0b3552';
          ctx.lineWidth = 8.5;
          ctx.beginPath();
          ctx.moveTo(c.x, baseY);
          ctx.quadraticCurveTo(c.x + spread * 0.4, baseY - c.h * 0.45, tipX, tipY);
          ctx.stroke();

          // Bright candy-coral branch
          ctx.strokeStyle = `hsl(${c.hue}, 86%, 62%)`;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(c.x, baseY);
          ctx.quadraticCurveTo(c.x + spread * 0.4, baseY - c.h * 0.45, tipX, tipY);
          ctx.stroke();

          ctx.fillStyle = `hsl(${c.hue}, 94%, 76%)`;
          ctx.beginPath();
          ctx.arc(tipX, tipY, 3.8, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Vibrant cartoon tube sponge cluster
        for (let b = 0; b < c.branches; b++) {
          const ox = (b - (c.branches - 1) * 0.5) * 10;
          const th = c.h * (0.62 + ((b * 7) % 3) * 0.2);
          ctx.fillStyle = `hsl(${c.hue}, 78%, 58%)`;
          ctx.strokeStyle = '#0b3552';
          ctx.lineWidth = 2.2;
          roundRectPath(ctx, c.x + ox - 5, baseY - th, 10, th, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = `hsl(${c.hue}, 90%, 78%)`;
          ctx.beginPath();
          ctx.ellipse(c.x + ox, baseY - th + 1.5, 4, 2.2, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function drawVents() {
    for (const v of vents) {
      const isActive = v.active !== false;
      if (isActive) {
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
      }

      // Metallic vent grate on seabed/shelf
      ctx.fillStyle = isActive ? '#253f4e' : '#1b2b36';
      roundRectPath(ctx, v.x - v.w * 0.54, v.y - 14, v.w * 1.08, 20, 6);
      ctx.fill();
      ctx.strokeStyle = isActive ? '#6bb4c7' : 'rgba(110, 145, 160, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawSwitches() {
    for (const sw of switches) {
      // Animated conduit line connecting switch directly to its target gate or geyser
      let tx = sw.x;
      let ty = sw.y;
      if (sw.action === 'openGate') {
        const g = gates.find((it) => it.id === sw.targetId);
        if (g) { tx = g.x + g.w * 0.5; ty = g.closedY + g.h * 0.5; }
      } else if (sw.action === 'boostFlow') {
        const v = vents.find((it) => it.id === sw.targetId);
        if (v) { tx = v.x; ty = v.y - 8; }
      }
      ctx.save();
      ctx.strokeStyle = sw.pressed ? sw.color : 'rgba(205, 232, 240, 0.32)';
      ctx.lineWidth = sw.pressed ? 3.5 : 2;
      ctx.setLineDash(sw.pressed ? [] : [8, 8]);
      ctx.lineDashOffset = -elapsed * 28;
      ctx.beginPath();
      ctx.moveTo(sw.x, sw.y);
      ctx.lineTo(tx, sw.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);

      // Switch outer glowing aura
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.2);
      const rg = ctx.createRadialGradient(sw.x, sw.y, 6, sw.x, sw.y, sw.r + 18 + pulse * 8);
      rg.addColorStop(0, sw.pressed ? `${sw.color}99` : `${sw.color}55`);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r + 24, 0, Math.PI * 2);
      ctx.fill();

      // Switch housing & crystal pressure plate
      ctx.fillStyle = '#1d3544';
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.pressed ? 4 : 3;
      ctx.stroke();

      ctx.fillStyle = sw.pressed ? sw.color : `${sw.color}44`;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r * (sw.pressed ? 0.58 : 0.45 + pulse * 0.08), 0, Math.PI * 2);
      ctx.fill();

      // Crisp label above switch
      ctx.fillStyle = sw.pressed ? '#ffffff' : sw.color;
      ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sw.pressed ? '✓ ON' : sw.label, sw.x, sw.y - sw.r - 12);
      ctx.restore();
    }
  }

  function drawGuidedTutorial() {
    const st = STAGES[stageIdx];
    if (!st.guided || mode !== 'playing') return;
    const pod = pods[0];
    if (!pod || pod.docked) return;

    const bob = Math.sin(elapsed * 4.5) * 7;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (pod.y > 315 && pod.x < 700) {
      // Step 1: Float upward into the upper current
      const gx = pod.x;
      const gy = pod.y - 68 + bob;
      ctx.strokeStyle = 'rgba(76, 247, 222, 0.88)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(gx, gy + 18);
      ctx.lineTo(gx, gy - 14);
      ctx.moveTo(gx - 10, gy - 3);
      ctx.lineTo(gx, gy - 14);
      ctx.lineTo(gx + 10, gy - 3);
      ctx.stroke();
      drawGuidePill(gx, gy - 36, '1 · HOLD W / ↑ OR PRESS SPACE', '#4cf7de');
    } else if (pod.x < 880) {
      // Step 2: Ride the current right across the reef
      const gx = Math.min(790, Math.max(300, pod.x + 120));
      const gy = 215;
      ctx.strokeStyle = 'rgba(255, 225, 115, 0.85)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(gx - 38, gy);
      ctx.lineTo(gx + 26 + bob * 0.5, gy);
      ctx.moveTo(gx + 14 + bob * 0.5, gy - 10);
      ctx.lineTo(gx + 26 + bob * 0.5, gy);
      ctx.lineTo(gx + 14 + bob * 0.5, gy + 10);
      ctx.stroke();
      drawGuidePill(gx, gy - 32, '2 · RIDE THE CURRENT →', '#ffd166');
    } else {
      // Step 3: Sink down into the Amber Dock
      const dock = docks[0];
      const gx = dock.x;
      const gy = dock.y - 108 - bob;
      ctx.strokeStyle = 'rgba(255, 142, 107, 0.9)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(gx, gy - 18);
      ctx.lineTo(gx, gy + 14);
      ctx.moveTo(gx - 10, gy + 3);
      ctx.lineTo(gx, gy + 14);
      ctx.lineTo(gx + 10, gy + 3);
      ctx.stroke();
      drawGuidePill(gx, gy - 38, '3 · HOLD S / ↓ TO SINK', '#ff8e6b');
    }

    ctx.restore();
  }

  function drawGuidePill(x, y, text, color) {
    ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
    const w = ctx.measureText(text).width + 26;
    ctx.fillStyle = 'rgba(7, 25, 38, 0.82)';
    roundRectPath(ctx, x - w * 0.5, y - 13, w, 26, 13);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  function drawFloatingTexts() {
    ctx.save();
    ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ft of floatingTexts) {
      const a = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(5, 18, 28, 0.65)';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1.5);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawDocks() {
    // Draw clear START spawn position pads behind each pod's initial location
    if (mode === 'playing' || mode === 'paused') {
      for (const p of pods) {
        const meta = POD_TYPES[p.type];
        ctx.save();
        ctx.fillStyle = `${meta.shell}22`;
        ctx.strokeStyle = `${meta.rim}bb`;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(p.spawnX, p.spawnY, p.r + 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#093452';
        roundRectPath(ctx, p.spawnX - 23, p.spawnY + p.r + 6, 46, 15, 7.5);
        ctx.fill();
        ctx.fillStyle = '#e8fbff';
        ctx.font = '800 8.5px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('START', p.spawnX, p.spawnY + p.r + 13.5);
        ctx.restore();
      }
    }

    for (const d of docks) {
      const meta = POD_TYPES[d.type];
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.2 + d.pulse);
      const locked = d.occupiedBy !== null;

      ctx.save();
      // High-visibility pulsing destination glow halo
      const rg = ctx.createRadialGradient(d.x, d.y, 12, d.x, d.y, locked ? 74 : 70 + pulse * 18);
      rg.addColorStop(0, locked ? `${meta.glow}cc` : `${meta.glow}88`);
      rg.addColorStop(0.55, `${meta.shell}33`);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(d.x, d.y, locked ? 74 : 88, 0, Math.PI * 2);
      ctx.fill();

      // Bold cartoon beacon portal outer outline + ring
      ctx.strokeStyle = '#0b3552';
      ctx.lineWidth = locked ? 9 : 8;
      ctx.beginPath();
      ctx.arc(d.x, d.y, 38 + (locked ? 0 : pulse * 3.5), 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = locked ? '#6ef7b2' : meta.shell;
      ctx.lineWidth = locked ? 5 : 4;
      ctx.setLineDash(locked ? [] : [11, 7]);
      ctx.lineDashOffset = -elapsed * 24;
      ctx.beginPath();
      ctx.arc(d.x, d.y, 38 + (locked ? 0 : pulse * 3.5), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Inner bright target bullseye ring
      if (!locked) {
        ctx.fillStyle = `${meta.shell}26`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 30, 0, Math.PI * 2);
        ctx.fill();
      }

      // Clearly visible bouncing cartoon pointer chevron above undocked destinations
      if (!locked) {
        const bounce = Math.sin(elapsed * 5.2 + d.pulse) * 5;
        const ay = d.y - 54 + bounce;
        ctx.fillStyle = meta.glow;
        ctx.strokeStyle = '#0b3552';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(d.x - 10, ay - 8);
        ctx.lineTo(d.x + 10, ay - 8);
        ctx.lineTo(d.x, ay + 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Bold outlined FINISH · DOCK badge
      const label = locked ? '✓ LOCKED!' : 'FINISH · DOCK';
      ctx.font = '900 10px "Segoe UI", system-ui, sans-serif';
      const lw = ctx.measureText(label).width + 18;
      const ly = d.y - 76 + (locked ? 0 : Math.sin(elapsed * 5.2 + d.pulse) * 3);
      ctx.fillStyle = locked ? '#128a58' : '#0b3552';
      roundRectPath(ctx, d.x - lw * 0.5, ly - 10, lw, 20, 10);
      ctx.fill();
      ctx.strokeStyle = locked ? '#a8ffd3' : meta.shell;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, d.x, ly);
      ctx.restore();
    }
  }

  function drawObstacles() {
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      const d = obsDetails[i] || {
        cracks: [],
        strata: [],
        barnacles: [],
        topCorals: [],
        algae: [],
        isThinShelf: o.h <= 52,
        isHanging: o.y <= WATER_Y + 4,
      };

      // Soft ambient drop shadow onto water/seabed behind rock
      ctx.save();
      ctx.fillStyle = 'rgba(4, 18, 28, 0.34)';
      roundRectPath(ctx, o.x + 5, o.y + 7, o.w, o.h, 12);
      ctx.fill();
      ctx.restore();

      // Main sculpted rock / harbor ledge body
      const rg = ctx.createLinearGradient(o.x, o.y, o.x + o.w, o.y + o.h);
      if (d.isThinShelf) {
        rg.addColorStop(0, '#5a7482');
        rg.addColorStop(0.5, '#375161');
        rg.addColorStop(1, '#1d323f');
      } else if (d.isHanging) {
        rg.addColorStop(0, '#4f6876');
        rg.addColorStop(0.55, '#2b4453');
        rg.addColorStop(1, '#182b37');
      } else {
        rg.addColorStop(0, '#4e6c7b');
        rg.addColorStop(0.45, '#2f4958');
        rg.addColorStop(1, '#182b37');
      }

      ctx.fillStyle = rg;
      roundRectPath(ctx, o.x, o.y, o.w, o.h, 12);
      ctx.fill();

      // Clipped geological details (strata, cracks, masonry seams)
      ctx.save();
      roundRectPath(ctx, o.x, o.y, o.w, o.h, 12);
      ctx.clip();

      // Sunlit caustic bounce highlight on top/left face
      const rimGrad = ctx.createLinearGradient(o.x, o.y, o.x, o.y + 42);
      rimGrad.addColorStop(0, 'rgba(182, 240, 248, 0.22)');
      rimGrad.addColorStop(1, 'rgba(182, 240, 248, 0)');
      ctx.fillStyle = rimGrad;
      ctx.fillRect(o.x, o.y, o.w, 42);

      if (d.isThinShelf) {
        // Weathered harbor masonry block seams + riveted corner plates
        ctx.strokeStyle = 'rgba(15, 30, 40, 0.38)';
        ctx.lineWidth = 2;
        for (let bx = o.x + 64; bx < o.x + o.w - 20; bx += 64) {
          ctx.beginPath();
          ctx.moveTo(bx, o.y);
          ctx.lineTo(bx, o.y + o.h);
          ctx.stroke();
        }
        // Subtle brass rivet highlights
        ctx.fillStyle = 'rgba(218, 188, 122, 0.42)';
        for (let rx = o.x + 22; rx < o.x + o.w - 14; rx += 64) {
          ctx.beginPath();
          ctx.arc(rx, o.y + o.h - 9, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Horizontal limestone/basalt strata bands
        ctx.strokeStyle = 'rgba(12, 28, 38, 0.34)';
        ctx.lineWidth = 2.5;
        for (const st of d.strata) {
          ctx.beginPath();
          ctx.moveTo(o.x - 4, st.y);
          ctx.quadraticCurveTo(o.x + o.w * 0.5, st.y + st.curve, o.x + o.w + 4, st.y - st.curve * 0.4);
          ctx.stroke();
        }
        // Subtle rock fractures
        ctx.strokeStyle = 'rgba(8, 22, 32, 0.42)';
        ctx.lineWidth = 1.6;
        for (const c of d.cracks) {
          ctx.beginPath();
          ctx.moveTo(c.x, c.y);
          ctx.lineTo(c.x + c.dx * 0.5, c.y + c.len * 0.45);
          ctx.lineTo(c.x + c.dx, c.y + c.len);
          ctx.stroke();
        }
      }

      // Dark bottom occlusion shadow
      ctx.fillStyle = 'rgba(6, 18, 26, 0.32)';
      ctx.fillRect(o.x, o.y + o.h - 10, o.w, 10);
      ctx.restore();

      // Crisp bold cartoon rock outline
      ctx.strokeStyle = '#0b3552';
      ctx.lineWidth = 3.2;
      roundRectPath(ctx, o.x, o.y, o.w, o.h, 12);
      ctx.stroke();

      // White barnacle clusters clinging along rock sides
      for (const b of d.barnacles) {
        ctx.fillStyle = 'rgba(224, 232, 224, 0.65)';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(30, 50, 62, 0.55)';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }

      // Small reef corals & moss cap along upper ledges
      if (o.moss && !d.isHanging && o.y > WATER_Y + 20) {
        // Coral tufts perched behind the moss edge
        for (const tc of d.topCorals) {
          const sway = Math.sin(elapsed * 1.8 + tc.phase) * 2.5;
          ctx.strokeStyle = `hsla(${tc.hue}, 70%, 62%, 0.72)`;
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(tc.x, o.y + 2);
          ctx.lineTo(tc.x - 5 + sway, o.y - tc.h * 0.8);
          ctx.moveTo(tc.x, o.y + 2);
          ctx.lineTo(tc.x + 1 + sway, o.y - tc.h);
          ctx.moveTo(tc.x, o.y + 2);
          ctx.lineTo(tc.x + 6 + sway, o.y - tc.h * 0.65);
          ctx.stroke();
        }

        // Lush sandy-moss cap draping gently over top edge
        ctx.fillStyle = 'rgba(116, 198, 152, 0.68)';
        ctx.beginPath();
        ctx.moveTo(o.x + 9, o.y + 1);
        ctx.lineTo(o.x + o.w - 9, o.y + 1);
        ctx.quadraticCurveTo(o.x + o.w - 4, o.y + 13, o.x + o.w - 18, o.y + 9);
        ctx.quadraticCurveTo(o.x + o.w * 0.68, o.y + 16, o.x + o.w * 0.5, o.y + 10);
        ctx.quadraticCurveTo(o.x + o.w * 0.3, o.y + 16, o.x + 16, o.y + 9);
        ctx.quadraticCurveTo(o.x + 4, o.y + 13, o.x + 9, o.y + 1);
        ctx.closePath();
        ctx.fill();
      }

      // Hanging algae strands + waterline foam collar for stalactites
      if (d.isHanging) {
        const bottomY = o.y + o.h;
        ctx.strokeStyle = 'rgba(84, 168, 134, 0.58)';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        for (const a of d.algae) {
          const sway = Math.sin(elapsed * 1.9 + a.phase) * 5;
          ctx.beginPath();
          ctx.moveTo(a.x, bottomY - 2);
          ctx.quadraticCurveTo(a.x + sway * 0.6, bottomY + a.len * 0.5, a.x + sway, bottomY + a.len);
          ctx.stroke();
        }

        // Foam line where stalactite pierces the animated water surface
        const wy = waterSurfaceY(o.x + o.w * 0.5);
        ctx.strokeStyle = 'rgba(235, 253, 255, 0.88)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(o.x - 4, wy);
        ctx.lineTo(o.x + o.w + 4, wy);
        ctx.stroke();
      }
    }
  }

  function drawGates() {
    for (const g of gates) {
      const isSwitch = g.mode === 'switch';
      const railTop = isSwitch ? g.openY : WATER_Y;
      const railBottom = isSwitch ? g.closedY + g.h : FLOOR_Y;

      // Brass guide rail
      ctx.strokeStyle = isSwitch && g.open
        ? 'rgba(76, 247, 222, 0.42)'
        : 'rgba(245, 200, 102, 0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(g.x + g.w * 0.5, railTop);
      ctx.lineTo(g.x + g.w * 0.5, railBottom);
      ctx.stroke();

      ctx.save();
      if (isSwitch && g.open) {
        ctx.globalAlpha = clamp(1 - g.openProgress * 0.92, 0.12, 1);
      }

      // Moving gate slab
      const gg = ctx.createLinearGradient(g.x, g.y, g.x + g.w, g.y);
      if (isSwitch && !g.open) {
        gg.addColorStop(0, '#c77c2e');
        gg.addColorStop(0.5, '#f2b84b');
        gg.addColorStop(1, '#8c5015');
      } else {
        gg.addColorStop(0, '#d6a043');
        gg.addColorStop(0.5, '#f2c86b');
        gg.addColorStop(1, '#9c6c20');
      }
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

      // Crisp locked status badge on switch-controlled gate
      if (isSwitch && !g.open) {
        ctx.fillStyle = 'rgba(10, 26, 38, 0.85)';
        roundRectPath(ctx, g.x - 14, g.y + g.h * 0.5 - 12, g.w + 28, 24, 12);
        ctx.fill();
        ctx.strokeStyle = '#f5b942';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = '#ffe28a';
        ctx.font = '800 9.5px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('LOCKED', g.x + g.w * 0.5, g.y + g.h * 0.5);
      }

      ctx.restore();
    }
  }

  function drawSeabed() {
    // Cheerful layered golden cartoon sand dune ridge
    ctx.fillStyle = '#e8c468';
    ctx.beginPath();
    ctx.moveTo(TANK_LEFT, WORLD_H);
    ctx.lineTo(TANK_LEFT, FLOOR_Y - 5);
    for (let x = TANK_LEFT; x <= TANK_RIGHT; x += 36) {
      const bump = Math.sin(x * 0.011 + 1.2) * 5 + Math.cos(x * 0.024) * 3;
      ctx.lineTo(x, FLOOR_Y - 6 + bump);
    }
    ctx.lineTo(TANK_RIGHT, WORLD_H);
    ctx.closePath();
    ctx.fill();

    // Primary vibrant sunny cartoon ocean floor sand
    const sg = ctx.createLinearGradient(0, FLOOR_Y - 12, 0, WORLD_H);
    sg.addColorStop(0, '#ffe184');
    sg.addColorStop(0.28, '#f0bc52');
    sg.addColorStop(0.7, '#c78c32');
    sg.addColorStop(1, '#8c5a18');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(TANK_LEFT, WORLD_H);
    ctx.lineTo(TANK_LEFT, FLOOR_Y);
    for (let x = TANK_LEFT; x <= TANK_RIGHT; x += 32) {
      const bump = Math.sin(x * 0.014) * 3.5 + Math.cos(x * 0.032) * 2;
      ctx.lineTo(x, FLOOR_Y + bump);
    }
    ctx.lineTo(TANK_RIGHT, WORLD_H);
    ctx.closePath();
    ctx.fill();

    // Crisp cartoon sand crest outline
    ctx.strokeStyle = '#734b18';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = TANK_LEFT; x <= TANK_RIGHT; x += 32) {
      const bump = Math.sin(x * 0.014) * 3.5 + Math.cos(x * 0.032) * 2;
      if (x === TANK_LEFT) ctx.moveTo(x, FLOOR_Y + bump);
      else ctx.lineTo(x, FLOOR_Y + bump);
    }
    ctx.stroke();

    // Animated dancing underwater caustics shimmering across the sand crest
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 248, 210, 0.32)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const cx = TANK_LEFT + 60 + i * 82 + Math.sin(elapsed * 1.4 + i * 1.1) * 18;
      const cw = 22 + Math.sin(elapsed * 2.1 + i * 0.9) * 8;
      const cy = FLOOR_Y + 6 + Math.sin(cx * 0.014) * 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw, 3.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Deeper sediment stratum curve
    ctx.fillStyle = 'rgba(66, 50, 26, 0.32)';
    ctx.beginPath();
    ctx.moveTo(TANK_LEFT, WORLD_H);
    ctx.lineTo(TANK_LEFT, FLOOR_Y + 24);
    for (let x = TANK_LEFT; x <= TANK_RIGHT; x += 60) {
      ctx.lineTo(x, FLOOR_Y + 26 + Math.sin(x * 0.018 + 0.5) * 4);
    }
    ctx.lineTo(TANK_RIGHT, WORLD_H);
    ctx.closePath();
    ctx.fill();

    // Pebbles, smooth stones, sea shells & starfish scattered on ocean floor
    ctx.save();
    for (const p of floorProps) {
      const py = FLOOR_Y + p.yOff;
      ctx.save();
      ctx.translate(p.x, py);
      ctx.rotate(p.tilt);

      if (p.kind === 'rock') {
        ctx.fillStyle = '#4f6d82';
        ctx.strokeStyle = '#0b3552';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(182, 224, 240, 0.45)';
        ctx.beginPath();
        ctx.ellipse(-p.size * 0.25, -p.size * 0.16, p.size * 0.42, p.size * 0.16, -0.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'pebble') {
        ctx.fillStyle = `hsl(${p.hue}, 28%, 62%)`;
        ctx.strokeStyle = '#1b415a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 0.7, p.size * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'shell') {
        ctx.fillStyle = '#ffe5cc';
        ctx.strokeStyle = '#995c40';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 2, p.size * 0.78, Math.PI, 0, false);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(176, 112, 82, 0.65)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(0, 2);
        ctx.lineTo(-p.size * 0.35, -p.size * 0.4);
        ctx.moveTo(0, 2);
        ctx.lineTo(0, -p.size * 0.5);
        ctx.moveTo(0, 2);
        ctx.lineTo(p.size * 0.35, -p.size * 0.4);
        ctx.stroke();
      } else if (p.kind === 'starfish') {
        ctx.fillStyle = `hsl(${p.hue}, 92%, 62%)`;
        ctx.strokeStyle = '#803514';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let arm = 0; arm < 10; arm++) {
          const r = arm % 2 === 0 ? p.size * 0.96 : p.size * 0.4;
          const a = (arm / 10) * Math.PI * 2 - Math.PI * 0.5;
          if (arm === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r * 0.58);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.58);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawBgBubbles() {
    // Drifting plankton / marine snow motes
    for (const s of marineSnow) {
      ctx.fillStyle = `rgba(218, 250, 255, ${s.alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Translucent rising ambient bubbles with specular glint
    for (const b of bgBubbles) {
      ctx.strokeStyle = 'rgba(218, 250, 255, 0.36)';
      ctx.fillStyle = 'rgba(180, 244, 255, 0.14)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (b.r > 2) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        ctx.arc(b.x - b.r * 0.32, b.y - b.r * 0.32, b.r * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Live balance depth indicator showing exactly where upward buoyant force equals downward weight (Fb = Fg)
  function drawEquilibriumMarker() {
    if (mode !== 'playing') return;
    const pod = pods[activePodIdx];
    if (!pod || pod.docked) return;
    const eq = getEquilibriumDepth(pod);
    const eqY = eq.y;
    const dist = Math.abs(eqY - pod.y);
    const balanced = dist < 10;

    ctx.save();
    const lineColor = balanced ? '#6ef7b2' : eq.kind === 'floor' ? '#ff9c7a' : '#ffe066';
    const span = 128;
    const x1 = Math.max(TANK_LEFT + 12, pod.x - span);
    const x2 = Math.min(TANK_RIGHT - 12, pod.x + span);

    // Subtle vertical connector line from pod toward balance depth
    if (dist > pod.r + 6) {
      ctx.strokeStyle = `${lineColor}55`;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(pod.x, pod.y);
      ctx.lineTo(pod.x, eqY);
      ctx.stroke();
    }

    // Crisp horizontal balance depth line
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = balanced ? 3 : 2.2;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(x1, eqY);
    ctx.lineTo(x2, eqY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Diamond balance marker at pod X
    ctx.fillStyle = lineColor;
    ctx.strokeStyle = '#0b3552';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pod.x, eqY - 6);
    ctx.lineTo(pod.x + 6, eqY);
    ctx.lineTo(pod.x, eqY + 6);
    ctx.lineTo(pod.x - 6, eqY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Concise label showing why forces balance here
    const tag = balanced
      ? '⇄ BALANCED (Fb = Fg)'
      : eq.kind === 'surface'
        ? '⇄ SURFACE BALANCE'
        : eq.kind === 'floor'
          ? '▼ SINKS TO FLOOR'
          : '⇄ DEPTH BALANCE';
    ctx.font = '800 9.5px "Segoe UI", system-ui, sans-serif';
    const tw = ctx.measureText(tag).width + 14;
    const lx = clamp(x2 + tw * 0.5 + 8, TANK_LEFT + tw * 0.5 + 8, TANK_RIGHT - tw * 0.5 - 8);
    ctx.fillStyle = 'rgba(7, 26, 40, 0.84)';
    roundRectPath(ctx, lx - tw * 0.5, eqY - 9.5, tw, 19, 9.5);
    ctx.fill();
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = lineColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, lx, eqY);
    ctx.restore();
  }

  function drawPods() {
    for (let i = 0; i < pods.length; i++) {
      const p = pods[i];
      const meta = POD_TYPES[p.type];
      const isSelected = mode === 'playing' && i === activePodIdx && !p.docked;
      const stateColor = p.buoyState === 'positive'
        ? '#4cf7de'
        : p.buoyState === 'negative'
          ? '#ff8e6b'
          : '#ffd166';

      // Smooth hydrodynamic wake trail rendered behind the pod
      if (p.wake && p.wake.length > 1) {
        ctx.save();
        for (let wi = 0; wi < p.wake.length; wi++) {
          const wk = p.wake[wi];
          const a = clamp(wk.life / wk.maxLife, 0, 1);
          ctx.strokeStyle = `rgba(210, 250, 255, ${a * 0.24})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(wk.x, wk.y, wk.r * (1.28 - a * 0.45), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      const invOff = !reducedMotion && p.invalidPulse > 0 ? Math.sin(elapsed * 55) * 4 * (p.invalidPulse / 0.38) : 0;
      ctx.save();
      ctx.translate(p.x + invOff, p.y);

      // Clear glowing success double-outline when pod is docked!
      if (p.docked) {
        ctx.save();
        ctx.strokeStyle = '#0b3552';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.arc(0, 0, p.r + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#39ffb5';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(0, 0, p.r + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Distinct red-coral dashed invalid-action outline
      if (p.invalidPulse > 0) {
        ctx.save();
        ctx.strokeStyle = '#ff5e4d';
        ctx.lineWidth = 3.5;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, p.r + 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Selection reticle ring colored by buoyancy state (static when reduced motion is preferred)
      if (isSelected) {
        ctx.save();
        ctx.strokeStyle = stateColor;
        ctx.globalAlpha = 0.88;
        ctx.lineWidth = 2.6;
        ctx.setLineDash([8, 6]);
        if (!reducedMotion) {
          ctx.rotate(elapsed * (p.buoyState === 'positive' ? 1.15 : p.buoyState === 'negative' ? -1.15 : 0.3));
        }
        ctx.beginPath();
        ctx.arc(0, 0, p.r + 11 + (reducedMotion ? 0 : p.statePulse * 5), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Apply pod tilt + subtle hydrodynamic squash/stretch during vertical surges
      ctx.rotate(p.tilt);
      ctx.scale(1 - p.squash * 0.55, 1 + p.squash);

      // Soft ambient buoyancy aura glow
      const halo = ctx.createRadialGradient(0, 0, p.r * 0.55, 0, 0, p.r + 16);
      halo.addColorStop(0, `${meta.glow}44`);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, p.r + 16, 0, Math.PI * 2);
      ctx.fill();

      // Side hydroplane stabilizer fins pitching with vertical velocity
      const finPitch = clamp(p.vy * 0.0022, -0.35, 0.35);
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * (p.r - 1), 2);
        ctx.rotate(side * finPitch);
        ctx.fillStyle = meta.shellDark;
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.lineTo(side * 10, -2);
        ctx.lineTo(side * 8, 5);
        ctx.lineTo(0, 4);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = meta.rim;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }

      // Tiny stern brass trim propeller spinning with movement/thrust
      const propSide = p.trimDir !== 0 ? -p.trimDir : (p.vx >= 0 ? -1 : 1);
      ctx.save();
      ctx.translate(propSide * (p.r + 4), 1);
      ctx.fillStyle = '#c89b45';
      ctx.fillRect(propSide < 0 ? -4 : 0, -2.5, 4, 5);
      const bladeSpan = 6 + Math.abs(Math.sin(p.propPhase)) * 5;
      ctx.strokeStyle = '#f5d98a';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(propSide * 5, -bladeSpan);
      ctx.lineTo(propSide * 5, bladeSpan);
      ctx.stroke();
      ctx.restore();

      // Bottom brass ballast keel / air intake nozzle
      ctx.fillStyle = p.valvePulse > 0 && p.valveDir < 0 ? '#6efce7' : meta.shellDark;
      roundRectPath(ctx, -9, p.r - 4, 18, 8, 3);
      ctx.fill();
      ctx.strokeStyle = meta.rim;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Top pressure hatch / snorkel valve + glowing buoyancy beacon light
      ctx.fillStyle = meta.shellDark;
      roundRectPath(ctx, -10, -p.r - 5, 20, 9, 4);
      ctx.fill();
      ctx.strokeStyle = meta.rim;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = stateColor;
      ctx.beginPath();
      ctx.arc(0, -p.r - 8, 3.8, 0, Math.PI * 2);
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

      // Inner cutaway glass ballast chamber — shows sloshing internal water fill!
      const innerR = p.r * 0.72;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, innerR, 0, Math.PI * 2);
      ctx.clip();

      // Air pocket background (light cyan air)
      const airGrad = ctx.createLinearGradient(0, -innerR, 0, innerR);
      airGrad.addColorStop(0, 'rgba(244, 253, 255, 0.96)');
      airGrad.addColorStop(1, 'rgba(196, 236, 246, 0.85)');
      ctx.fillStyle = airGrad;
      ctx.fillRect(-innerR, -innerR, innerR * 2, innerR * 2);

      // Rotate internal water level by slosh physics spring angle
      ctx.save();
      ctx.rotate(p.sloshAngle);
      const fillFrac = clamp((p.density - MIN_DENSITY) / (MAX_DENSITY - MIN_DENSITY), 0.06, 0.95);
      const waterTop = innerR - fillFrac * (innerR * 2);
      const wGrad = ctx.createLinearGradient(0, waterTop, 0, innerR + 6);
      wGrad.addColorStop(0, '#1aa5c7');
      wGrad.addColorStop(1, '#094361');
      ctx.fillStyle = wGrad;
      ctx.beginPath();
      ctx.moveTo(-innerR - 10, innerR + 14);
      ctx.lineTo(-innerR - 10, waterTop);
      ctx.quadraticCurveTo(0, waterTop + Math.sin(elapsed * 6 + i) * 2.5, innerR + 10, waterTop);
      ctx.lineTo(innerR + 10, innerR + 14);
      ctx.closePath();
      ctx.fill();

      // Bright meniscus line on internal ballast water surface
      ctx.strokeStyle = 'rgba(206, 250, 255, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-innerR - 8, waterTop);
      ctx.quadraticCurveTo(0, waterTop + Math.sin(elapsed * 6 + i) * 2.5, innerR + 8, waterTop);
      ctx.stroke();

      // Tiny bubbles rising inside the water chamber
      ctx.fillStyle = 'rgba(224, 252, 255, 0.65)';
      for (const ib of p.internalBubbles) {
        const bx = ib.x * innerR;
        const by = ib.y * innerR;
        if (by > waterTop + 2) {
          ctx.beginPath();
          ctx.arc(bx, by, ib.r * innerR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Specular glass sheen
      ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.beginPath();
      ctx.ellipse(-innerR * 0.36, -innerR * 0.42, innerR * 0.32, innerR * 0.16, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Bold cartoon dark outline + glossy inner rim + brass rivets
      ctx.strokeStyle = '#0b3552';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = meta.rim;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, p.r - 2.2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = meta.shellDark;
      for (let rIdx = 0; rIdx < 8; rIdx++) {
        const ang = (rIdx / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * (p.r * 0.86), Math.sin(ang) * (p.r * 0.86), 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Reset transform for crisp diegetic label + force arrows
      ctx.scale(1 / (1 - p.squash * 0.55), 1 / (1 + p.squash));
      ctx.rotate(-p.tilt);

      if (mode === 'playing' && !p.docked) {
        const tag = p.buoyState === 'positive' ? '▲ POS' : p.buoyState === 'negative' ? '▼ NEG' : '● NEU';
        ctx.fillStyle = 'rgba(7, 26, 38, 0.78)';
        roundRectPath(ctx, -40, p.r + 10, 80, 17, 8.5);
        ctx.fill();
        ctx.strokeStyle = `${stateColor}aa`;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = stateColor;
        ctx.font = 'bold 9.5px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`ρ${p.density.toFixed(2)} · ${tag}`, 0, p.r + 18.5);
      }

      // Diegetic high-pressure crush stress ring (Levels 4 & 7)
      if (mode === 'playing' && !p.docked && p.pressureStress > 0.03) {
        const startA = -Math.PI * 0.5;
        const endA = startA + Math.PI * 2 * p.pressureStress;
        ctx.save();
        ctx.strokeStyle = p.pressureStress > 0.65 ? '#ff5544' : '#ffaa55';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, p.r + 16, startA, endA);
        ctx.stroke();

        if (p.pressureStress > 0.25) {
          ctx.fillStyle = p.pressureStress > 0.65 ? '#ff7c6a' : '#ffd285';
          ctx.font = '800 9.5px "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`⚠ ${p.pressureAtm.toFixed(1)} atm`, 0, -p.r - 24);
        }
        ctx.restore();
      }

      // Diegetic Archimedes Force Vectors (Fb scales directly with fluid density × submerged volume!)
      if (showVectors && isSelected && mode === 'playing') {
        const fbLen = Math.min(68, p.buoyForce * 40);
        const fgLen = Math.min(68, p.gravForce * 40);
        const fbLabel = p.submergedFrac < 0.99 ? `Fb ${Math.round(p.submergedFrac * 100)}%` : 'Fb';
        drawForceArrow(p.r + 22, 0, -fbLen, '#45f5de', fbLabel);
        drawForceArrow(-p.r - 22, 0, fgLen, '#ff8e6e', 'Fg');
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
      if (p.kind === 'bubble' || p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.kind === 'ring' ? 2.4 * alpha + 0.6 : 1.4;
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

    // Glossy cartoon sky-reflection crest band beneath the waves
    ctx.beginPath();
    for (let x = TANK_LEFT; x <= TANK_RIGHT; x += 12) {
      const y = waterSurfaceY(x);
      if (x === TANK_LEFT) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let x = TANK_RIGHT; x >= TANK_LEFT; x -= 12) {
      ctx.lineTo(x, waterSurfaceY(x) + 20 + Math.sin(elapsed * 2.6 + x * 0.035) * 3);
    }
    ctx.closePath();
    const sheenGrad = ctx.createLinearGradient(0, WATER_Y - 6, 0, WATER_Y + 28);
    sheenGrad.addColorStop(0, 'rgba(232, 255, 255, 0.7)');
    sheenGrad.addColorStop(1, 'rgba(62, 232, 255, 0.08)');
    ctx.fillStyle = sheenGrad;
    ctx.fill();

    // Bright turquoise cartoon wave lip
    ctx.strokeStyle = '#38e8ff';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = TANK_LEFT; x <= TANK_RIGHT; x += 12) {
      const y = waterSurfaceY(x) + 4;
      if (x === TANK_LEFT) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Crisp bouncy cartoon dark-aqua outline behind white foam
    ctx.strokeStyle = 'rgba(13, 102, 152, 0.55)';
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    for (let x = TANK_LEFT; x <= TANK_RIGHT; x += 10) {
      const y = waterSurfaceY(x);
      if (x === TANK_LEFT) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Crisp sunlit white foam crest line
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let x = TANK_LEFT; x <= TANK_RIGHT; x += 10) {
      const y = waterSurfaceY(x);
      if (x === TANK_LEFT) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Playful sparkling 4-point cartoon glints dancing along the waves
    ctx.fillStyle = '#fffde6';
    for (let i = 0; i < 9; i++) {
      const gx = TANK_LEFT + 70 + ((i * 145 + elapsed * 24) % (TANK_RIGHT - TANK_LEFT - 140));
      const gy = waterSurfaceY(gx) - 1;
      const sz = 3.5 + Math.sin(elapsed * 5 + i * 1.7) * 1.5;
      ctx.beginPath();
      ctx.moveTo(gx, gy - sz * 1.6);
      ctx.lineTo(gx + sz * 0.45, gy - sz * 0.45);
      ctx.lineTo(gx + sz * 1.6, gy);
      ctx.lineTo(gx + sz * 0.45, gy + sz * 0.45);
      ctx.lineTo(gx, gy + sz * 1.6);
      ctx.lineTo(gx - sz * 0.45, gy + sz * 0.45);
      ctx.lineTo(gx - sz * 1.6, gy);
      ctx.lineTo(gx - sz * 0.45, gy - sz * 0.45);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  function drawStageBanner() {
    const t = bannerTimer;
    const alpha = t > 1.5 ? (1.85 - t) / 0.35 : Math.min(1, t / 0.55);
    const slideY = (1 - Math.min(1, (1.85 - t) / 0.3)) * -18;
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    const bx = WORLD_W * 0.5;
    const by = WORLD_H * 0.43 + slideY;
    ctx.fillStyle = 'rgba(7, 27, 40, 0.78)';
    roundRectPath(ctx, bx - 165, by - 36, 330, 72, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(121, 255, 234, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe28c';
    ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(bannerText, bx, by - 14);
    ctx.fillStyle = '#f2fcff';
    ctx.font = '800 22px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    ctx.fillText(bannerSub, bx, by + 12);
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
    Sound.unlock();
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Space', 'Tab'].includes(e.code)
    ) {
      e.preventDefault();
    }
    keys.add(e.code);

    if (mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
      startGame();
      return;
    }

    if (mode === 'lose' && (e.code === 'Enter' || e.code === 'KeyR')) {
      loseOverlay.classList.add('hidden');
      mode = 'playing';
      loadStage(stageIdx, false);
      Sound.click();
      return;
    }

    if (!controlsOverlay.classList.contains('hidden')) {
      if (e.code === 'Escape' || e.code === 'KeyP' || e.code === 'KeyH' || e.code === 'Enter') {
        closeControlsModal();
      }
      return;
    }

    if ((e.code === 'KeyP' || e.code === 'Escape') && mode === 'playing') {
      pauseGame();
      return;
    }

    if ((e.code === 'KeyP' || e.code === 'Escape') && mode === 'paused') {
      resumeGame();
      return;
    }

    if (e.code === 'KeyH') {
      openControlsModal(mode);
      return;
    }

    if (mode !== 'playing') return;

    if (e.code === 'Space') {
      if (!e.repeat) cycleBuoyancyWithSpace();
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

  window.addEventListener('blur', () => {
    keys.clear();
    holdDir = 0;
    holdTrimDir = 0;
    btnFloat.classList.remove('held');
    btnSink.classList.remove('held');
    btnLeft.classList.remove('held');
    btnRight.classList.remove('held');
  });

  window.addEventListener('pointerup', () => {
    holdDir = 0;
    holdTrimDir = 0;
    btnFloat.classList.remove('held');
    btnSink.classList.remove('held');
    btnLeft.classList.remove('held');
    btnRight.classList.remove('held');
  });

  canvas.addEventListener('pointerdown', (e) => {
    Sound.unlock();
    const w = clientToWorld(e.clientX, e.clientY);
    if (mode !== 'playing') return;

    // Click any pod directly to select it (invalid-action cue if already docked!)
    for (let i = 0; i < pods.length; i++) {
      const p = pods[i];
      if (Math.hypot(w.x - p.x, w.y - p.y) <= p.r + 16) {
        if (p.docked) {
          triggerInvalidAction('ALREADY DOCKED', p);
          return;
        }
        selectPod(i);
        Sound.validAction();
        triggerVisualCue('valid', '◎', `${POD_TYPES[p.type].name.toUpperCase()} SELECTED`, 1.0);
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
    const allowedDelta = spendAirForDelta(val - pod.density);
    if (Math.abs(allowedDelta) <= 0.0005) {
      densitySlider.value = pod.density.toFixed(2);
      return;
    }
    pod.density = clamp(pod.density + allowedDelta, MIN_DENSITY, MAX_DENSITY);
    pod.gravForce = pod.density;
    pod.buoyState = classifyBuoyancy(pod);
    densitySlider.value = pod.density.toFixed(2);
    podDensityVal.textContent = pod.density.toFixed(2);
    updateBuoyStateUI(pod);
    updateBuoyHudUI(pod);
    if (Math.abs(allowedDelta) > 0.008) {
      pod.valvePulse = 0.2;
      pod.valveDir = allowedDelta < 0 ? -1 : 1;
      Sound.bubble(allowedDelta < 0);
      spawnBubble(
        pod.x + (Math.random() - 0.5) * pod.r * 0.5,
        allowedDelta < 0 ? pod.y + pod.r * 0.8 : pod.y - pod.r * 0.9,
        pod.vx * 0.2,
        allowedDelta < 0 ? -36 : -62,
        2.1
      );
    }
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

  function bindTrimButton(btn, dir) {
    const start = (e) => {
      e.preventDefault();
      Sound.unlock();
      holdTrimDir = dir;
      btn.classList.add('held');
    };
    const stop = () => {
      if (holdTrimDir === dir) holdTrimDir = 0;
      btn.classList.remove('held');
    };
    btn.addEventListener('pointerdown', start);
    btn.addEventListener('pointerup', stop);
    btn.addEventListener('pointerleave', stop);
    btn.addEventListener('pointercancel', stop);
  }

  bindTrimButton(btnLeft, -1);
  bindTrimButton(btnRight, 1);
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
    syncMuteUI();
    triggerVisualCue('valid', m ? '🔇' : '🔊', m ? 'AUDIO MUTED' : 'AUDIO ON', 1.1);
    if (!m) {
      Sound.unlock();
      Sound.validAction();
    }
  }

  btnVectors.addEventListener('click', toggleVectors);
  btnControls.addEventListener('click', () => openControlsModal('playing'));
  btnTitleControls.addEventListener('click', () => openControlsModal('title'));
  btnControlsClose.addEventListener('click', closeControlsModal);
  btnMute.addEventListener('click', toggleMute);
  btnPause.addEventListener('click', () => {
    if (mode === 'playing') pauseGame();
    else if (mode === 'paused') resumeGame();
  });
  btnReset.addEventListener('click', () => {
    Sound.unlock();
    Sound.click();
    hideAllOverlays();
    mode = 'playing';
    loadStage(stageIdx, false);
  });

  btnRestartGame.addEventListener('click', startGame);
  btnHudLevels.addEventListener('click', () => openLevelSelect('playing'));

  startBtn.addEventListener('click', startGame);
  btnOpenLevels.addEventListener('click', () => openLevelSelect('title'));
  btnLevelsBack.addEventListener('click', () => {
    Sound.click();
    levelSelectOverlay.classList.add('hidden');
    if (levelsReturnMode === 'title') {
      titleOverlay.classList.remove('hidden');
    } else if (levelsReturnMode === 'clear') {
      clearOverlay.classList.remove('hidden');
    } else if (levelsReturnMode === 'victory') {
      victoryOverlay.classList.remove('hidden');
    } else if (levelsReturnMode === 'paused') {
      pauseOverlay.classList.remove('hidden');
    } else {
      mode = 'playing';
      lastFrameTime = performance.now();
    }
  });

  btnResume.addEventListener('click', resumeGame);
  btnPauseRetry.addEventListener('click', () => {
    Sound.click();
    hideAllOverlays();
    mode = 'playing';
    loadStage(stageIdx, false);
  });
  btnPauseLevels.addEventListener('click', () => openLevelSelect('paused'));
  btnPauseMenu.addEventListener('click', openMainMenu);

  btnReplayStage.addEventListener('click', () => {
    Sound.click();
    clearOverlay.classList.add('hidden');
    totalScore = Math.max(0, totalScore - stageScore);
    totalTime = Math.max(0, totalTime - stageTime);
    mode = 'playing';
    loadStage(stageIdx, false);
  });

  btnClearLevels.addEventListener('click', () => openLevelSelect('clear'));
  btnClearRestart.addEventListener('click', startGame);

  btnLoseRetry.addEventListener('click', () => {
    Sound.click();
    loseOverlay.classList.add('hidden');
    mode = 'playing';
    loadStage(stageIdx, false);
  });

  btnLoseRestart.addEventListener('click', startGame);
  btnLoseMenu.addEventListener('click', openMainMenu);

  btnNextStage.addEventListener('click', () => {
    Sound.click();
    clearOverlay.classList.add('hidden');
    mode = 'playing';
    loadStage(stageIdx + 1, true);
  });

  btnVictoryMenu.addEventListener('click', openMainMenu);
  btnVictoryLevels.addEventListener('click', () => openLevelSelect('victory'));
  btnPlayAgain.addEventListener('click', startGame);

  // ---- Boot & Single requestAnimationFrame Loop ----
  syncMuteUI();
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
