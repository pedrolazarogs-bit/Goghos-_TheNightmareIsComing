/*!
 * JohnFX v1.0 — efeitos visuais e sonoros do JOHN (GOGHOS: The Nightmare Is Coming)
 * Sem dependências. Animação em <canvas> + Web Animations API, sons sintetizados com WebAudio
 * (nenhum arquivo de áudio ou imagem externo é necessário).
 *
 * Uso rápido:
 *   <script src="john-fx.js"> (tag script comum; ou cole este arquivo inteiro dentro de uma tag script)
 *   document.addEventListener('pointerdown', () => JohnFX.unlock(), { once: true });
 *
 *   await JohnFX.attack(cartaJohn, cartaAlvo, { damage: 120 });        // Sharp Guitar: guitarrada (damage é opcional: mostra "-120")
 *
 *   // REBELDE: arremessa a guitarra e crava no inimigo (dano contínuo + inimigo causa -65%)
 *   const guitarra = await JohnFX.rebelde(cartaJohn, cartaAlvo, { damage: 30 });  // devolve o controle da guitarra cravada
 *   await guitarra.tick({ damage: 30 });         // a cada turno com a guitarra cravada: 30 de dano
 *   await guitarra.weaken();                     // quando o inimigo ataca: aviso "-65%"
 *   await guitarra.retrieve();                   // JOHN recolhe a guitarra (sem atacar) ...
 *   await guitarra.retrieve({ damage: 120 });    // ... ou recolhe e já ataca com ela
 *   guitarra.remove();                           // tira a guitarra sem animação (ex.: o alvo morreu)
 *   guitarra.active                              // true enquanto a guitarra estiver cravada
 *
 *   await JohnFX.damage(cartaJohn, 120);         // JOHN apanha
 *   await JohnFX.death(cartaJohn);               // derrota: fogo, caveira em chamas e morcegos ({ hide: false } mantém a carta visível)
 *   JohnFX.restore(cartaJohn);                   // desfaz a derrota (a carta volta a aparecer)
 *
 * Extras: JohnFX.sfx.<nome>() para sons soltos (swing, smash, charge, throwFly, stick, tick, weaken, retrieve, hit, death),
 *   JohnFX.setVolume(0–1), JohnFX.mute(true|false), JohnFX.setReducedMotion(true|false) e JohnFX.clear() (interrompe tudo).
 *
 * Todos os métodos aceitam um Element, um seletor CSS ou {x, y, w, h} (coordenadas da viewport)
 * e retornam uma Promise que resolve quando a animação termina.
 *
 * Arena GOGHOS v1.8.1: nas cartas da arena, os efeitos medem a moldura pintada (GoghosCardShape) e não o botão inteiro;
 * a aura da guitarra cravada contorna a silhueta da carta, a guitarra tem o tamanho da carta em que está (menor na mão,
 * do tamanho do alvo ao bater ou cravar), o corpo cravado cabe dentro da moldura e as cartas da frente cobrem o efeito.
 */
(function (global) {
  'use strict';

  // ---------------------------------------------------------------------------
  // Paleta (tirada da arte do JOHN: roxo, preto, prata, bandana vermelha, guitarra dourada)
  // ---------------------------------------------------------------------------
  const C = {
    purple: '#7b2cff',
    violet: '#b68cff',
    plum: '#3b1466',
    ink: '#120818',
    red: '#ff2d4a',
    blood: '#b3122f',
    ember: '#ff7a1c',
    fire: '#ffc43d',
    gold: '#ffd24a',
    amber: '#e59a14',
    silver: '#dcdaf0',
    steel: '#8d90b0',
    bone: '#f3ecdc',
    cream: '#fff6e0'
  };

  const state = {
    volume: 0.8,
    muted: false,
    reduceMotion: false,
    zIndex: 9999,
    ctx: null,
    master: null,
    verb: null,
    canvas: null,
    g: null,
    items: [],
    raf: 0,
    last: 0,
    w: 0,
    h: 0,
    dpr: 1
  };

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---------------------------------------------------------------------------
  // Áudio — motor mínimo com WebAudio
  // ---------------------------------------------------------------------------
  function makeReverb(ctx, seconds, decay) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    const conv = ctx.createConvolver();
    conv.buffer = buf;
    return conv;
  }

  function audio() {
    if (state.muted) return null;
    if (!state.ctx) {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      const ctx = new AC();
      const master = ctx.createGain();
      master.gain.value = state.volume;
      // limitador suave (tanh): segura picos sem engolir os golpes curtos
      // (o DynamicsCompressor do navegador atenuava demais os transientes)
      const lim = ctx.createWaveShaper();
      const curve = new Float32Array(2048);
      for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / (curve.length - 1)) * 2 - 1);
      lim.curve = curve;
      lim.oversample = '2x';
      master.connect(lim);
      lim.connect(ctx.destination);
      const verb = makeReverb(ctx, 1.8, 2.6);
      const verbGain = ctx.createGain();
      verbGain.gain.value = 0.28;
      verb.connect(verbGain);
      verbGain.connect(master);
      state.ctx = ctx;
      state.master = master;
      state.verb = verb;
    }
    if (state.ctx.state === 'suspended') { const rp = state.ctx.resume(); if (rp && rp.catch) rp.catch(function () { /* o navegador ainda não liberou o áudio */ }); }
    return state.ctx;
  }

  let noiseBuf = null;
  function noiseBuffer(ctx) {
    if (noiseBuf && noiseBuf.sampleRate === ctx.sampleRate) return noiseBuf;
    const len = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }

  // Liga um nó ao master (e opcionalmente ao reverb)
  function out(ctx, node, wet) {
    node.connect(state.master);
    if (wet) {
      const send = ctx.createGain();
      send.gain.value = wet;
      node.connect(send);
      send.connect(state.verb);
    }
  }

  /**
   * Tom com envelope.  o = { type, f0, f1, t, dur, gain, attack, detune, wet, lp }
   * f0 -> f1 faz um glissando exponencial durante a duração.
   */
  function tone(ctx, o) {
    const t0 = ctx.currentTime + (o.t || 0);
    const dur = o.dur || 0.3;
    const osc = ctx.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f0, t0);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1), t0 + dur);
    if (o.detune) osc.detune.value = o.detune;
    const g = ctx.createGain();
    const peak = o.gain == null ? 0.3 : o.gain;
    const atk = o.attack == null ? 0.005 : o.attack;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = osc;
    if (o.lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.lp;
      osc.connect(f);
      node = f;
    }
    node.connect(g);
    out(ctx, g, o.wet);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
    return osc;
  }

  /**
   * Ruído filtrado com varredura.  o = { t, dur, gain, attack, type, f0, f1, q, wet }
   */
  function noise(ctx, o) {
    const t0 = ctx.currentTime + (o.t || 0);
    const dur = o.dur || 0.3;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = o.type || 'bandpass';
    f.Q.value = o.q == null ? 1 : o.q;
    f.frequency.setValueAtTime(o.f0 || 1000, t0);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t0 + dur);
    const g = ctx.createGain();
    const peak = o.gain == null ? 0.3 : o.gain;
    const atk = o.attack == null ? 0.005 : o.attack;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    out(ctx, g, o.wet);
    src.start(t0, Math.random());
    src.stop(t0 + dur + 0.05);
    return src;
  }

  // notas pentatônicas (C maior) para os brilhos
  const PENTA = [1046.5, 1174.7, 1318.5, 1568, 1760, 2093, 2349, 2637, 3136];

  /** Sino: fundamental + parciais, cauda longa (reverb) — o "tin" mágico. */
  function bell(ctx, f, o) {
    o = o || {};
    [[1, 1], [2.01, 0.35], [3.98, 0.15]].forEach((p) => {
      tone(ctx, { type: 'sine', f0: f * p[0], f1: f * p[0] * 0.998, t: o.t || 0, dur: (o.dur || 1.2) / (p[0] > 1 ? 1.6 : 1),
        gain: (o.gain || 0.25) * p[1], attack: 0.004, wet: o.wet == null ? 0.8 : o.wet });
    });
  }

  const A = { tone, noise, audio, bell };

  // ---------------------------------------------------------------------------
  // Efeitos sonoros (síntese pura — nada para baixar)
  // Rock pesado: guitarra distorcida, power chords, bumbo e prato, microfonia, fogo e morcegos.
  // ---------------------------------------------------------------------------
  const distCurves = {};
  function distCurve(k) { // saturação de amplificador valvulado (levemente assimétrica)
    if (distCurves[k]) return distCurves[k];
    const n = 2048, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(k * (x + 0.12 * x * x)); }
    return (distCurves[k] = c);
  }

  const E2 = 82.41, B2 = 123.47, E3 = 164.81, BB2 = 116.54, A2 = 110;
  const POWER_E = [E2, B2, E3];            // power chord de Mi (raiz, quinta, oitava)
  const TRITONE = [E2, BB2, E3];           // trítono: o acorde "maligno"

  /**
   * Guitarra elétrica: serras desafinadas → distorção → caixa (filtros) → envelope.
   * o = { f: [freqs], f1 (razão final do glissando), t, dur, gain, drive, lp, lpFrom, hp, detune, attack, wet,
   *       vib: { rate, depth (cents), decay }, pick (false = sem palhetada) }
   */
  function gtr(ctx, o) {
    const t0 = ctx.currentTime + (o.t || 0), dur = o.dur || 0.5, k = o.drive == null ? 14 : o.drive;
    const mix = ctx.createGain(); mix.gain.value = 0.2;
    const sh = ctx.createWaveShaper(); sh.curve = distCurve(k); sh.oversample = '2x';
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = o.hp || 90; hp.Q.value = 0.7;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.1;
    if (o.lpFrom) { lp.frequency.setValueAtTime(o.lpFrom, t0); lp.frequency.exponentialRampToValueAtTime(Math.max(200, o.lp || 1600), t0 + dur * 0.7); }
    else lp.frequency.value = o.lp || 3400;
    const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 2300; pk.gain.value = 4; pk.Q.value = 0.8;
    const env = ctx.createGain(), peak = o.gain == null ? 0.3 : o.gain, atk = o.attack == null ? 0.004 : o.attack;
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(peak, t0 + atk);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    mix.connect(sh); sh.connect(hp); hp.connect(lp); lp.connect(pk); pk.connect(env);
    out(ctx, env, o.wet);
    let lg = null;
    if (o.vib) {
      const lfo = ctx.createOscillator(); lfo.frequency.value = o.vib.rate || 6;
      lg = ctx.createGain();
      lg.gain.setValueAtTime(o.vib.depth || 20, t0);
      lg.gain.exponentialRampToValueAtTime(0.5, t0 + dur * (o.vib.decay || 1));
      lfo.connect(lg); lfo.start(t0); lfo.stop(t0 + dur + 0.05);
    }
    o.f.forEach((f) => {
      [-1, 1].forEach((sg) => {
        const osc = ctx.createOscillator(); osc.type = o.type || 'sawtooth';
        osc.frequency.setValueAtTime(f, t0);
        if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f * o.f1), t0 + dur);
        osc.detune.value = sg * (o.detune == null ? 7 : o.detune);
        if (lg) lg.connect(osc.detune);
        osc.connect(mix); osc.start(t0); osc.stop(t0 + dur + 0.05);
      });
    });
    if (o.pick !== false) noise(ctx, { type: 'highpass', f0: 3500, q: 0.7, dur: 0.03, gain: 0.22 * (peak / 0.3), attack: 0.001, t: o.t || 0 });
    return env;
  }

  /** Microfonia: tom longo que sobe e vibra (a guitarra "gritando" no amplificador). */
  function squeal(ctx, f, t, dur, gain, f1) {
    const t0 = ctx.currentTime + t;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(gain, t0 + dur * 0.5);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    const sh = ctx.createWaveShaper(); sh.curve = distCurve(3);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4200;
    sh.connect(lp); lp.connect(env); out(ctx, env, 0.5);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 5.5;
    const lg = ctx.createGain(); lg.gain.value = 22; lfo.connect(lg); lfo.start(t0); lfo.stop(t0 + dur + 0.05);
    [[1, 'triangle', 1], [2, 'sine', 0.35], [1.5, 'sine', 0.18]].forEach((p) => {
      const osc = ctx.createOscillator(); osc.type = p[1];
      osc.frequency.setValueAtTime(f * p[0], t0);
      if (f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * p[0]), t0 + dur);
      lg.connect(osc.detune);
      const g = ctx.createGain(); g.gain.value = p[2];
      osc.connect(g); g.connect(sh); osc.start(t0); osc.stop(t0 + dur + 0.05);
    });
  }

  // bateria
  function kick(ctx, t, gain) {
    tone(ctx, { type: 'sine', f0: 150, f1: 42, t, dur: 0.2, gain: 0.95 * gain, attack: 0.002 });
    noise(ctx, { type: 'lowpass', f0: 2600, f1: 700, q: 0.7, t, dur: 0.03, gain: 0.9 * gain, attack: 0.001 });
  }
  function snare(ctx, t, gain) {
    noise(ctx, { type: 'bandpass', f0: 1900, f1: 1300, q: 0.7, t, dur: 0.17, gain: 1.4 * gain, attack: 0.001 });
    tone(ctx, { type: 'triangle', f0: 210, f1: 150, t, dur: 0.1, gain: 0.35 * gain, attack: 0.002 });
  }
  function cymbal(ctx, t, gain, dur) { // prato de ataque: parciais metálicas + ruído agudo
    dur = dur || 0.9;
    [205, 304, 369, 522, 540, 800].forEach((f) => {
      const osc = ctx.createOscillator(); osc.type = 'square'; osc.frequency.value = f * 1.9;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6500;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 9500; bp.Q.value = 0.6;
      const g = ctx.createGain(), t0 = ctx.currentTime + t;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.05 * gain, t0 + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(hp); hp.connect(bp); bp.connect(g); out(ctx, g, 0.3); osc.start(t0); osc.stop(t0 + dur + 0.05);
    });
    noise(ctx, { type: 'highpass', f0: 6000, f1: 9000, q: 0.6, t, dur, gain: 0.55 * gain, attack: 0.002, wet: 0.3 });
  }
  function clang(ctx, t, base, gain) { // "clang" de metal/corpo da guitarra: parciais inarmônicas curtas
    [1, 2.32, 4.25, 6.63].forEach((r, i) => tone(ctx, { type: 'sine', f0: base * r, f1: base * r * 0.995, t, dur: 0.5 / (1 + i * 0.5), gain: gain / (1 + i * 0.55), attack: 0.002, wet: 0.3 }));
  }
  function chirp(ctx, t, gain) { // guincho de morcego
    const f = rand(5200, 6800);
    tone(ctx, { type: 'sine', f0: f, f1: f * rand(1.25, 1.5), t, dur: 0.045, gain, attack: 0.004, wet: 0.2 });
    tone(ctx, { type: 'sine', f0: f * 1.05, f1: f * 1.4, t: t + 0.07, dur: 0.04, gain: gain * 0.8, attack: 0.004, wet: 0.2 });
  }
  function growl(ctx, t, dur, gain) { // rosnado grave da caveira (serra grave com tremolo rápido)
    const t0 = ctx.currentTime + t;
    const sh = ctx.createWaveShaper(); sh.curve = distCurve(10);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 650; lp.Q.value = 2;
    const am = ctx.createGain(); am.gain.value = 0.55;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 26;
    const lg = ctx.createGain(); lg.gain.value = 0.45; lfo.connect(lg); lg.connect(am.gain); lfo.start(t0); lfo.stop(t0 + dur + 0.05);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0); env.gain.exponentialRampToValueAtTime(gain, t0 + 0.12); env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    sh.connect(lp); lp.connect(am); am.connect(env); out(ctx, env, 0.4);
    [[1, 0], [1.005, 0]].forEach((p) => {
      const osc = ctx.createOscillator(); osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(96, t0); osc.frequency.exponentialRampToValueAtTime(52, t0 + dur);
      osc.detune.value = p[1] || 8;
      const g = ctx.createGain(); g.gain.value = 0.4; osc.connect(g); g.connect(sh); osc.start(t0); osc.stop(t0 + dur + 0.05);
    });
  }
  function crackle(ctx, n, t0, span, gain) { // estalos de fogo
    for (let i = 0; i < n; i++) noise(ctx, { type: 'highpass', f0: rand(2500, 5000), q: 0.8, t: t0 + Math.random() * span, dur: rand(0.01, 0.035), gain: gain * rand(0.5, 1), attack: 0.001 });
  }

  const SFX = {
    // Guitarra materializa na mão e é levantada: raspada de palheta + "sssh" do amplificador
    swing() {
      const c = audio(); if (!c) return;
      noise(c, { type: 'bandpass', f0: 700, f1: 3800, q: 2.2, dur: 0.34, gain: 0.5, attack: 0.25 });
      noise(c, { type: 'bandpass', f0: 3200, f1: 7000, q: 1.5, dur: 0.12, gain: 0.45, attack: 0.002 });
      gtr(c, { f: [E2 * 2], f1: 1.9, dur: 0.3, gain: 0.07, drive: 6, lp: 1800, attack: 0.1, pick: false });
      // a guitarrada cortando o ar
      noise(c, { type: 'bandpass', f0: 500, f1: 2800, q: 1.1, t: 0.3, dur: 0.24, gain: 1.5, attack: 0.1 });
      tone(c, { type: 'sawtooth', f0: 260, f1: 110, t: 0.3, dur: 0.24, gain: 0.05, attack: 0.1, lp: 900 });
    },
    // Impacto da guitarra (scale 0.4–1.5)
    smash(scale = 1) {
      const c = audio(); if (!c) return;
      const s = clamp(scale, 0.4, 1.5);
      kick(c, 0, s);
      noise(c, { type: 'bandpass', f0: 2400, f1: 700, q: 1, dur: 0.13, gain: 1.5 * s, attack: 0.001 });
      gtr(c, { f: POWER_E, dur: 0.6, gain: 0.3 * s, drive: 16, lp: 3200, lpFrom: 5200, wet: 0.25, attack: 0.003 });
      gtr(c, { f: [E3, B2 * 2, E3 * 2], t: 0.012, dur: 0.35, gain: 0.1 * s, drive: 12, lp: 3800, pick: false });
      clang(c, 0, 520, 0.09 * s);
      cymbal(c, 0.01, 0.55 * s, 1.0);
      tone(c, { type: 'sine', f0: 2600, f1: 1900, t: 0.03, dur: 0.12, gain: 0.07 * s, attack: 0.001, wet: 0.3 });
    },
    // REBELDE: a guitarra carrega (microfonia crescendo) antes do arremesso
    charge() {
      const c = audio(); if (!c) return;
      squeal(c, 780, 0, 0.62, 0.13, 1500);
      noise(c, { type: 'bandpass', f0: 300, f1: 2600, q: 2.4, dur: 0.6, gain: 0.5, attack: 0.5, wet: 0.3 });
      gtr(c, { f: [E2], dur: 0.32, gain: 0.16, drive: 18, lp: 1500, t: 0.06, wet: 0.2 });   // palm mute
      gtr(c, { f: [E2], dur: 0.32, gain: 0.18, drive: 18, lp: 1500, t: 0.34, wet: 0.2 });
    },
    // arremesso: a guitarra cortando o ar girando
    throwFly(dur = 0.4) {
      const c = audio(); if (!c) return;
      noise(c, { type: 'bandpass', f0: 1800, f1: 500, q: 1.3, dur: dur + 0.12, gain: 0.95, attack: 0.04 });
      for (let i = 0; i < 4; i++) tone(c, { type: 'sawtooth', f0: 520, f1: 180, t: i * dur * 0.24, dur: dur * 0.3, gain: 0.025, attack: 0.02, lp: 1200 }); // "uu-uu" da rotação
    },
    // guitarra cravando: baque de madeira, trinca e "twaaang" que vibra
    stick() {
      const c = audio(); if (!c) return;
      tone(c, { type: 'sine', f0: 130, f1: 46, dur: 0.24, gain: 0.95, attack: 0.002 });
      noise(c, { type: 'lowpass', f0: 1000, f1: 300, q: 0.8, dur: 0.12, gain: 1.4, attack: 0.001 });
      noise(c, { type: 'bandpass', f0: 1900, f1: 700, q: 2, dur: 0.07, gain: 1.2, attack: 0.001 });
      gtr(c, { f: [A2 * 2], dur: 1.15, gain: 0.2, drive: 5, lp: 900, lpFrom: 5200, vib: { rate: 13, depth: 70, decay: 0.95 }, wet: 0.35, attack: 0.002 }); // twang
      gtr(c, { f: [A2 * 4], dur: 0.7, gain: 0.07, drive: 3, lp: 2400, lpFrom: 6000, vib: { rate: 15, depth: 40, decay: 0.8 }, pick: false });
      clang(c, 0.01, 410, 0.09);
      A.bell(c, 1568, { t: 0.05, gain: 0.07, dur: 1.0, wet: 0.6 });
    },
    // 30 de dano por turno: choque elétrico + acorde abafado
    tick() {
      const c = audio(); if (!c) return;
      noise(c, { type: 'bandpass', f0: 4500, f1: 900, q: 3, dur: 0.2, gain: 0.8, attack: 0.002 });
      noise(c, { type: 'highpass', f0: 6000, f1: 9000, q: 0.7, dur: 0.12, gain: 0.35, attack: 0.002 });
      gtr(c, { f: POWER_E, dur: 0.24, gain: 0.26, drive: 18, lp: 1900, lpFrom: 3400, attack: 0.003, wet: 0.2 });
      tone(c, { type: 'sine', f0: 72, f1: 40, dur: 0.22, gain: 0.7, attack: 0.002 });
      tone(c, { type: 'sine', f0: 900, f1: 300, dur: 0.14, gain: 0.08, attack: 0.002, wet: 0.3 });
      noise(c, { type: 'lowpass', f0: 400, f1: 1800, q: 0.8, t: 0.05, dur: 0.3, gain: 0.35, attack: 0.04, wet: 0.2 }); // chama da caveira
    },
    // inimigo cravado ataca: corda desafinando para baixo (-65%)
    weaken() {
      const c = audio(); if (!c) return;
      gtr(c, { f: [196], f1: 0.5, dur: 0.55, gain: 0.2, drive: 9, lp: 1700, lpFrom: 3600, detune: 25, attack: 0.01, wet: 0.3 });
      tone(c, { type: 'sine', f0: 110, f1: 52, dur: 0.34, gain: 0.55, attack: 0.004 });
      noise(c, { type: 'lowpass', f0: 1200, f1: 250, q: 0.8, dur: 0.32, gain: 0.55, attack: 0.02 });
    },
    // pegar a guitarra de volta: "shink" de metal, voo e a pegada
    retrieve() {
      const c = audio(); if (!c) return;
      noise(c, { type: 'highpass', f0: 1500, f1: 5200, q: 1, dur: 0.16, gain: 0.85, attack: 0.002 });   // sai da carta
      tone(c, { type: 'triangle', f0: 320, f1: 940, dur: 0.11, gain: 0.1, attack: 0.003 });
      noise(c, { type: 'bandpass', f0: 500, f1: 2600, q: 1.2, t: 0.1, dur: 0.46, gain: 0.8, attack: 0.18 });  // voo de volta
      noise(c, { type: 'bandpass', f0: 2300, q: 1.4, t: 0.58, dur: 0.05, gain: 1.3, attack: 0.001 });       // pegou!
      tone(c, { type: 'sine', f0: 210, f1: 120, t: 0.58, dur: 0.12, gain: 0.55, attack: 0.002 });
      gtr(c, { f: [E3, B2 * 2, E3 * 2], t: 0.6, dur: 0.5, gain: 0.15, drive: 5, lp: 2800, wet: 0.3 });
    },
    // dano recebido (scale 0.3–1.5): estalo distorcido + trítono + corda arrebentando
    hit(scale = 1) {
      const c = audio(); if (!c) return;
      const s = clamp(scale, 0.3, 1.5);
      noise(c, { type: 'bandpass', f0: 2600, f1: 800, q: 1, dur: 0.1, gain: 1.5 * s, attack: 0.001 });
      tone(c, { type: 'sine', f0: 170, f1: 60, dur: 0.2, gain: 0.85 * s, attack: 0.002 });
      gtr(c, { f: [E3, E3 * 1.414], dur: 0.24, gain: 0.2 * s, drive: 20, lp: 2600, attack: 0.002, wet: 0.2 });
      tone(c, { type: 'sine', f0: 2400, f1: 1700, t: 0.02, dur: 0.12, gain: 0.07 * s, attack: 0.001, wet: 0.3 });
      noise(c, { type: 'highpass', f0: 6000, f1: 8500, q: 0.7, t: 0.02, dur: 0.18, gain: 0.3 * s, attack: 0.002 });
    },
    // morte: glitch de distorção, fogo, caveira rosnando, morcegos, acorde final e microfonia sumindo (≈ 4 s)
    death() {
      const c = audio(); if (!c) return;
      // 0.0 – glitch: o amplificador "engasga"
      for (let i = 0; i < 3; i++) gtr(c, { f: TRITONE, t: i * 0.085, dur: 0.07, gain: 0.2, drive: 22, lp: 2800, attack: 0.002, pick: false });
      noise(c, { type: 'bandpass', f0: 3000, f1: 600, q: 1.5, dur: 0.28, gain: 1.1, attack: 0.002 });
      tone(c, { type: 'sine', f0: 140, f1: 38, dur: 0.4, gain: 0.9, attack: 0.002 });
      [0.22, 0.3, 0.37].forEach((t, i) => tone(c, { type: 'sine', f0: 2600 - i * 300, f1: 1900 - i * 250, t, dur: 0.1, gain: 0.07, attack: 0.001, wet: 0.3 })); // cordas estourando
      // 0.3 – 2.0: o fogo sobe
      noise(c, { type: 'lowpass', f0: 250, f1: 2600, q: 0.9, t: 0.3, dur: 1.8, gain: 0.8, attack: 1.0, wet: 0.2 });
      noise(c, { type: 'bandpass', f0: 600, f1: 1800, q: 0.7, t: 0.3, dur: 1.8, gain: 0.35, attack: 0.9 });
      crackle(c, 22, 0.4, 1.7, 0.35);
      // 0.9 – 2.3: a caveira ruge
      growl(c, 0.9, 1.35, 0.34);
      noise(c, { type: 'bandpass', f0: 800, f1: 2200, q: 5, t: 0.95, dur: 1.2, gain: 0.55, attack: 0.15, wet: 0.35 });
      squeal(c, 700, 0.95, 1.4, 0.11, 1500);
      for (let i = 0; i < 9; i++) chirp(c, 0.95 + i * 0.16 + Math.random() * 0.08, 0.045);
      // 1.55 – 2.05: crescendo de prato invertido e o acorde final
      noise(c, { type: 'highpass', f0: 3000, f1: 9000, q: 0.7, t: 1.5, dur: 0.55, gain: 0.6, attack: 0.5, wet: 0.3 });
      kick(c, 2.05, 1);
      gtr(c, { f: TRITONE, t: 2.05, dur: 1.9, gain: 0.3, drive: 20, lp: 2400, lpFrom: 4600, wet: 0.6, attack: 0.003 });
      tone(c, { type: 'sine', f0: 41, f1: 34, t: 2.05, dur: 1.6, gain: 0.55, attack: 0.01 });
      cymbal(c, 2.06, 0.6, 1.6);
      squeal(c, 880, 2.15, 1.7, 0.06, 760);
    }
  };

  // ---------------------------------------------------------------------------
  // Motor visual: um único <canvas> fixo cobrindo a tela + camada DOM para textos
  // ---------------------------------------------------------------------------
  function ensureLayers() {
    if (state.canvas) return;
    const cv = document.createElement('canvas');
    cv.setAttribute('data-john-fx', 'canvas');
    cv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:' + state.zIndex;
    document.body.appendChild(cv);
    const dom = document.createElement('div');
    dom.setAttribute('data-john-fx', 'dom');
    dom.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;overflow:hidden;z-index:' + (state.zIndex + 1);
    document.body.appendChild(dom);
    state.canvas = cv;
    state.dom = dom;
    state.g = cv.getContext('2d');
    resize();
    global.addEventListener('resize', resize);
  }

  function resize() {
    if (!state.canvas) return;
    state.dpr = Math.min(global.devicePixelRatio || 1, 2);
    state.w = global.innerWidth;
    state.h = global.innerHeight;
    state.canvas.width = Math.round(state.w * state.dpr);
    state.canvas.height = Math.round(state.h * state.dpr);
  }

  /**
   * Registra um item animado.
   * item = { dur (s, ou Infinity), update?(dt), draw(g), onEnd?() }
   * Devolve uma Promise que resolve quando o item termina; item.stop() encerra antes.
   */
  function addItem(item) {
    ensureLayers();
    item.t = 0;
    item.dead = false;
    item.z = item.z || 0; // z maior desenha por cima
    const p = new Promise((res) => { item._res = res; });
    item.stop = () => { item.dead = true; };
    let at = state.items.length; // insere respeitando z (itens com z maior ficam por cima)
    while (at > 0 && (state.items[at - 1].z || 0) > item.z) at--;
    state.items.splice(at, 0, item);
    if (!state.raf) {
      state.last = performance.now();
      state.raf = requestAnimationFrame(frame);
    }
    return p;
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - state.last) / 1000);
    state.last = now;
    const g = state.g;
    g.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    g.clearRect(0, 0, state.w, state.h);
    const list = state.items, alive = [];
    state.items = []; // itens criados durante este quadro entram aqui e só começam no próximo
    for (const it of list) {
      it.t += dt;
      if (!it.dead) {
        if (it.update) it.update(dt);
        if (!it.dead) {
          g.save();
          it.draw(g);
          g.restore();
        }
      }
      if (it.dead || it.t >= it.dur) {
        if (it.onEnd) it.onEnd();
        it._res();
      } else {
        alive.push(it);
      }
    }
    const all = alive.concat(state.items);
    all.sort((a, b) => (a.z || 0) - (b.z || 0)); // estável: mesma ordem de criação dentro de cada z
    state.items = all;
    state.raf = all.length ? requestAnimationFrame(frame) : 0;
    if (!all.length) g.clearRect(0, 0, state.w, state.h);
  }

  // ---------------------------------------------------------------------------
  // Utilitários
  // ---------------------------------------------------------------------------
  /**
   * Aceita Element, seletor CSS ou {x,y,w,h} (canto superior esquerdo, px da viewport).
   * Arena GOGHOS (v1.8.1): numa carta da arena, o retângulo é o da moldura pintada (GoghosCardShape), sem a faixa de vida;
   * `box` guarda a caixa do botão inteiro e `shaped` diz se dá para contornar a silhueta da carta.
   */
  function rectOf(t) {
    if (typeof t === 'string') { const q = document.querySelector(t); if (!q) console.warn('JohnFX: elemento não encontrado:', t); t = q; }
    if (t && t.getBoundingClientRect) {
      const b = t.getBoundingClientRect(), S = global.GoghosCardShape;
      const shaped = !!(S && t.querySelector && t.querySelector('svg.original-card')), f = shaped ? S.bounds(t) : null;
      const r = f && f.w ? { left: f.x, top: f.y, width: f.w, height: f.h } : b;
      return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2, el: t, shaped: !!(f && f.w),
        box: { x: b.left, y: b.top, w: b.width, h: b.height } };
    }
    if (t && typeof t === 'object') {
      const w = t.w || 0, h = t.h || 0;
      return { x: t.x, y: t.y, w, h, cx: t.x + w / 2, cy: t.y + h / 2, el: null };
    }
    const w = 160, h = 220;
    return { x: state.w / 2 - w / 2, y: state.h / 2 - h / 2, w, h, cx: (state.w || global.innerWidth) / 2, cy: (state.h || global.innerHeight) / 2, el: null };
  }

  function animate(el, frames, opts) {
    if (!el || !el.animate) return Promise.resolve();
    const a = el.animate(frames, Object.assign({ fill: 'none' }, opts));
    return a.finished.catch(() => {});
  }

  /** Texto flutuante (dano, cura, "-1 VEL"…) */
  function floatText(r, text, o) {
    ensureLayers();
    o = o || {};
    const el = document.createElement('div');
    el.textContent = text;
    const size = o.size || 44;
    el.style.cssText = 'position:absolute;left:' + (r.cx + (o.dx || 0)) + 'px;top:' + (r.cy + (o.dy || 0)) +
      'px;transform:translate(-50%,-50%);font:900 ' + size + 'px/1 "Trebuchet MS","Arial Black",Impact,sans-serif;' +
      'color:' + (o.color || '#fff') + ';letter-spacing:1px;white-space:nowrap;' +
      '-webkit-text-stroke:' + Math.max(3, size / 9) + 'px ' + (o.stroke || '#1a0f3a') + ';paint-order:stroke fill;' +
      'text-shadow:0 4px 0 ' + (o.stroke || '#1a0f3a') + ',0 0 18px ' + (o.glow || o.color || '#fff') + ';will-change:transform,opacity';
    state.dom.appendChild(el);
    const rise = o.rise == null ? 70 : o.rise;
    return animate(el, [
      { transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(1.35)', opacity: 1, offset: 0.18 },
      { transform: 'translate(-50%,-' + (50 + rise * 0.35) + 'px) scale(1)', opacity: 1, offset: 0.6 },
      { transform: 'translate(-50%,calc(-50% - ' + rise + 'px)) scale(.95)', opacity: 0 }
    ], { duration: o.dur || 1100, easing: 'cubic-bezier(.2,.8,.3,1)' }).then(() => el.remove());
  }

  /** Tremor de carta (WAAPI). */
  function shake(el, power, ms) {
    if (!el || state.reduceMotion) return Promise.resolve();
    power = power || 10;
    const f = [];
    const n = 10;
    for (let i = 0; i <= n; i++) {
      const k = 1 - i / n;
      // propriedades individuais (translate/rotate): não sobrescrevem o transform da sua carta
      f.push(i === n ? { translate: '0px 0px', rotate: '0deg' } :
        { translate: rand(-power, power) * k + 'px ' + rand(-power, power) * k * 0.6 + 'px', rotate: rand(-3, 3) * k + 'deg' });
    }
    return animate(el, f, { duration: ms || 380, easing: 'linear' });
  }

  /** Clarão colorido por cima da carta (brightness + drop-shadow). */
  function flash(el, color, ms) {
    if (!el) return Promise.resolve();
    return animate(el, [
      { filter: 'brightness(1)' },
      { filter: 'brightness(2.4) saturate(1.4) drop-shadow(0 0 14px ' + color + ')', offset: 0.18 },
      { filter: 'brightness(1)' }
    ], { duration: ms || 320, easing: 'ease-out' });
  }

  /** Cobre a tela inteira com uma cor que some (hit-stop visual). */
  function screenFlash(color, alpha, ms) {
    ensureLayers();
    const el = document.createElement('div');
    el.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;background:' + color;
    state.dom.appendChild(el);
    return animate(el, [{ opacity: state.reduceMotion ? alpha * 0.4 : alpha }, { opacity: 0 }], { duration: ms || 260, easing: 'ease-out' })
      .then(() => el.remove());
  }

  // ---------------------------------------------------------------------------
  // Desenho de formas
  // ---------------------------------------------------------------------------
  function starPath(g, x, y, r, rot, inner) {
    const ir = r * (inner || 0.5);
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = rot + (i * Math.PI) / 5 - Math.PI / 2;
      const rr = i % 2 ? ir : r;
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      i ? g.lineTo(px, py) : g.moveTo(px, py);
    }
    g.closePath();
  }

  function sparkPath(g, x, y, r, rot) { // brilho de 4 pontas
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = rot + (i * Math.PI) / 4;
      const rr = i % 2 ? r * 0.22 : r;
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      i ? g.lineTo(px, py) : g.moveTo(px, py);
    }
    g.closePath();
  }

  // ---------------------------------------------------------------------------
  // Partículas (pedra, poeira, fagulhas) — cada partícula escolhe seu modo de mistura
  // ---------------------------------------------------------------------------
  function chipPoly() { // polígono irregular = pedaço de rocha
    const n = 5 + ((Math.random() * 3) | 0), pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832 + rand(-0.3, 0.3), r = rand(0.55, 1);
      pts.push([Math.cos(a) * r, Math.sin(a) * r * 0.8]);
    }
    return pts;
  }

  function drawChip(g, x, y, s, rot, pts, fill, edge) {
    g.save(); g.translate(x, y); g.rotate(rot);
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p[0] * s, p[1] * s) : g.moveTo(p[0] * s, p[1] * s)));
    g.closePath();
    g.fillStyle = fill; g.fill();
    g.lineWidth = Math.max(1, s * 0.2); g.lineJoin = 'round'; g.strokeStyle = edge || '#17131f'; g.stroke();
    g.restore();
  }

  function particleSystem(list, o) {
    o = o || {};
    return {
      dur: o.dur || 2,
      update(dt) {
        for (const p of list) {
          p.age = (p.age || 0) + dt;
          if (p.age < (p.delay || 0)) continue;
          const d = Math.pow(p.drag == null ? 0.96 : p.drag, dt * 60);
          p.vx *= d; p.vy *= d;
          p.vy += (p.g || 0) * dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.floor != null && p.y > p.floor) { // quica no chão e assenta
            p.y = p.floor; p.vy *= -(p.bounce == null ? 0.3 : p.bounce); p.vx *= 0.7;
            if (Math.abs(p.vy) < 25) { p.vy = 0; p.g = 0; p.spin = 0; p.vx = 0; }
          }
          if (p.spin) p.rot = (p.rot || 0) + p.spin * dt;
        }
      },
      draw(g) {
        for (const p of list) {
          const a = p.age - (p.delay || 0);
          if (a < 0 || a > p.life) continue;
          const k = a / p.life;
          const fadeK = p.fadeFrom ? (k < p.fadeFrom ? 1 : 1 - (k - p.fadeFrom) / (1 - p.fadeFrom)) : 1 - k;
          g.globalAlpha = clamp((p.fade === false ? 1 : fadeK) * (p.alpha == null ? 1 : p.alpha), 0, 1);
          const s = p.grow ? p.size * (1 + k * p.grow) : p.size * (p.shrink === false ? 1 : 1 - k * 0.7);
          g.globalCompositeOperation = p.add === false ? 'source-over' : 'lighter';
          g.fillStyle = p.color;
          if (p.shape === 'chip') drawChip(g, p.x, p.y, s, p.rot || 0, p.poly, p.color, p.edge);
          else if (p.shape === 'note') drawNote(g, p.x, p.y, s, (p.rot || 0) * 0.15, p.color, p.kind);
          else if (p.shape === 'star') { starPath(g, p.x, p.y, s, p.rot || 0); g.fill(); }
          else if (p.shape === 'spark') { sparkPath(g, p.x, p.y, s, p.rot || 0); g.fill(); }
          else if (p.shape === 'shard') {
            g.save(); g.translate(p.x, p.y); g.rotate(p.rot || 0);
            g.beginPath(); g.moveTo(-s, 0); g.lineTo(0, -s * 0.35); g.lineTo(s, 0); g.lineTo(0, s * 0.35); g.closePath(); g.fill();
            g.restore();
          } else { g.beginPath(); g.arc(p.x, p.y, Math.max(0.1, s), 0, 6.2832); g.fill(); }
        }
      }
    };
  }

  function burst(x, y, n, o) {
    const list = [];
    for (let i = 0; i < n; i++) {
      const a = o.angle == null ? rand(0, 6.2832) : o.angle + rand(-o.spread, o.spread);
      const sp = rand(o.min || 80, o.max || 380);
      const shape = pick(o.shapes || ['dot']);
      list.push({
        x: x + rand(-(o.jitter || 0), o.jitter || 0), y: y + rand(-(o.jitter || 0), o.jitter || 0),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: o.gravity || 0, drag: o.drag,
        life: rand(o.lifeMin || 0.35, o.lifeMax || 0.9), size: rand(o.sizeMin || 3, o.sizeMax || 8),
        color: pick(o.colors || [C.violet, C.red, C.cream]), shape,
        poly: shape === 'chip' ? chipPoly() : null, edge: o.edge,
        add: o.add, grow: o.grow, shrink: o.shrink, alpha: o.alpha, fadeFrom: o.fadeFrom, floor: o.floor, bounce: o.bounce, kind: (Math.random() < 0.5 ? 1 : 2),
        rot: rand(0, 6.28), spin: rand(-8, 8), delay: o.delay || 0
      });
    }
    return list;
  }

  // ---------------------------------------------------------------------------
  // Desenhos reutilizados: guitarra, raios, ondas sonoras, notas, morcegos, caveira em chamas…
  // ---------------------------------------------------------------------------
  // Pontos de ancoragem (0–1 da carta). A arte do JOHN não mostra a guitarra: ela "aparece" na mão levantada (esquerda).
  const ANCH = {
    hand: { x: 0.22, y: 0.34 },   // onde a guitarra surge na carta do JOHN
    stuck: { x: 0.4, y: 0.64 }    // onde a ponta da guitarra fica cravada na carta do alvo (v1.8.1: o corpo cabe dentro da moldura)
  };
  const CUT = 0.2;                // parte da guitarra (da ponta) que fica enterrada na carta cravada
  const CM = 0.52;                // centro de massa (a guitarra gira em torno dele quando arremessada)
  const HOLD = 0.24;              // fração do comprimento onde JOHN segura a guitarra (no braço)
  const STUCK_ANG = -1.18;        // inclinação da guitarra cravada (rad): corpo apontando para cima e um pouco para a direita
  // Tamanho da guitarra (v1.8.1): proporcional à moldura da carta em que ela está. Na mão do JOHN fica menor que a carta
  // dele; no alvo (golpe ou cravada) cabe dentro da carta do alvo. No voo, o tamanho passa de um para o outro (perspectiva).
  const sizeIn = (r) => clamp(r.h * 0.4, 46, 150);
  const sizeOn = (r) => clamp(r.h * 0.5, 50, 160);
  const pt = (r, a) => ({ x: r.x + r.w * a.x, y: r.y + r.h * a.y });
  /** Lado para onde o corpo da guitarra cravada aponta: 1 = direita, -1 = esquerda (o lado que nenhuma carta da frente cobre). */
  function stuckDir(r) { const s = r.el && global.GoghosCardShape ? global.GoghosCardShape.freeSide(r.el) : 0; return s < 0 ? -1 : 1; }
  const stuckTip = (r, dir) => pt(r, { x: dir < 0 ? 1 - ANCH.stuck.x : ANCH.stuck.x, y: ANCH.stuck.y });
  const stuckAng = (a, dir) => (dir < 0 ? Math.PI - a : a);
  /** Contorno da carta (silhueta da moldura) ou, fora da arena, um retângulo arredondado. */
  function cardPath(g, r, pad) {
    pad = pad || 0;
    if (r.shaped && global.GoghosCardShape) global.GoghosCardShape.path(g, r, pad);
    else roundRect(g, r.x - pad, r.y - pad, r.w + pad * 2, r.h + pad * 2, Math.min(r.w, r.h) * 0.07);
  }
  /** Não pinta por cima das cartas que estão à frente da carta `r` (perspectiva da arena). */
  function behindFront(g, r) { if (r.el && global.GoghosCardShape) global.GoghosCardShape.behind(g, r.el); }
  /** Ponto do selo "-65%": na borda lateral da moldura, do lado livre (sem carta da frente por cima), abaixo do corpo da guitarra. */
  function badgeAt(r, bs, dir) {
    const y = r.y + r.h * 0.47, s = spanAt(r, y);
    return { x: (dir || stuckDir(r)) < 0 ? s[0] + bs * 0.2 : s[1] - bs * 0.2, y };
  }
  /** Largura da silhueta da carta na altura y (px de tela): [esquerda, direita]. */
  function spanAt(r, y) {
    const P = r.shaped && global.GoghosCardShape ? global.GoghosCardShape.POLY : null;
    if (!P) return [r.x, r.x + r.w];
    const v = (y - r.y) / r.h, xs = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      if ((a[1] <= v && b[1] > v) || (b[1] <= v && a[1] > v)) xs.push(a[0] + ((v - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    }
    if (xs.length < 2) return [r.cx, r.cx];
    return [r.x + Math.min.apply(null, xs) * r.w, r.x + Math.max.apply(null, xs) * r.w];
  }
  const bez = (p0, c, p1, s) => {
    const u = 1 - s;
    return { x: u * u * p0.x + 2 * u * s * c.x + s * s * p1.x, y: u * u * p0.y + 2 * u * s * c.y + s * s * p1.y };
  };
  const easeOutBack = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  const TAU = 6.2832;
  // Arte da carta: <img> ou, na arena, a <image class="card-art"> do SVG (carregada uma vez como imagem comum).
  // Devolve { img, x, y, w, h } com a caixa onde a arte está desenhada (a silhueta transparente acompanha a moldura).
  const artCache = new Map();
  function artOf(r) {
    const el = r.el;
    if (!el || !el.querySelector) return null;
    const node = el.tagName === 'IMG' ? el : el.querySelector('image.card-art') || el.querySelector('img');
    if (!node) return null;
    const b = node.getBoundingClientRect();
    if (node.tagName === 'IMG') return node.complete && node.naturalWidth ? { img: node, x: b.left, y: b.top, w: b.width, h: b.height } : null;
    const src = node.getAttribute('href') || node.getAttribute('xlink:href');
    if (!src) return null;
    let img = artCache.get(src);
    if (!img) { img = new Image(); img.decoding = 'async'; img.src = src; artCache.set(src, img); }
    return img.complete && img.naturalWidth ? { img, x: b.left, y: b.top, w: b.width, h: b.height } : null;
  }

  // ---------------------------------------------------------------------------
  // A guitarra: uma Flying V dourada, pontuda, com espinhos de prata (desenhada uma vez, fora da tela)
  // Unidades do desenho: 1 = comprimento total; origem = ponta da paleta; +x vai até as pontas do corpo.
  // ---------------------------------------------------------------------------
  const GW = 760, GH = 380, GL = 680, GPAD = 36;
  let gSprite = null;

  function buildGuitar() {
    const cv = document.createElement('canvas');
    cv.width = GW; cv.height = GH;
    const g = cv.getContext('2d');
    g.translate(GPAD, GH / 2); g.scale(GL, GL);
    g.lineJoin = 'miter'; g.miterLimit = 3.5; g.lineCap = 'round';
    const ink = C.ink, lw = 0.021;
    const poly = (pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); };

    // braço escuro com trastes dourados
    poly([[0.15, -0.027], [0.53, -0.037], [0.53, 0.037], [0.15, 0.027]]);
    let gr = g.createLinearGradient(0, -0.035, 0, 0.035); gr.addColorStop(0, '#34195a'); gr.addColorStop(1, '#150a28');
    g.fillStyle = gr; g.fill(); g.lineWidth = lw; g.strokeStyle = ink; g.stroke();
    g.strokeStyle = C.gold; g.lineWidth = 0.0055;
    let fx = 0.19, step = 0.062;
    for (let i = 0; i < 8; i++, fx += step, step *= 0.93) {
      const hw = 0.027 + (fx - 0.15) * 0.026;
      g.beginPath(); g.moveTo(fx, -hw + 0.002); g.lineTo(fx, hw - 0.002); g.stroke();
      if (i === 2 || i === 4 || i === 6) { g.fillStyle = C.silver; g.beginPath(); g.arc(fx - step * 0.5, 0, 0.0075, 0, TAU); g.fill(); }
    }

    // paleta (ponta de lança) com tarraxas
    for (let s = -1; s <= 1; s += 2) {
      [0.098, 0.122, 0.146].forEach((x) => {
        const edge = x < 0.075 ? 0 : 0.05 - (0.05 - 0.034) * ((x - 0.075) / 0.09);
        g.fillStyle = C.silver; g.strokeStyle = ink; g.lineWidth = 0.008;
        g.beginPath(); g.arc(x, s * (edge + 0.006), 0.0105, 0, TAU); g.fill(); g.stroke();
      });
    }
    poly([[0, 0], [0.075, -0.05], [0.168, -0.034], [0.168, 0.034], [0.075, 0.05]]);
    gr = g.createLinearGradient(0, -0.05, 0, 0.05); gr.addColorStop(0, '#4a2688'); gr.addColorStop(0.5, '#2a1450'); gr.addColorStop(1, '#170b2d');
    g.fillStyle = gr; g.fill(); g.lineWidth = lw; g.strokeStyle = ink; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 0.006;
    g.beginPath(); g.moveTo(0.012, -0.004); g.lineTo(0.074, -0.04); g.stroke();
    g.fillStyle = C.gold; g.strokeStyle = ink; g.lineWidth = 0.006; // osso (nut)
    g.fillRect(0.165, -0.03, 0.01, 0.06); g.strokeRect(0.165, -0.03, 0.01, 0.06);

    // espinhos de prata na borda externa de cada braço
    const edgeAt = (u) => { // ponto/tangente da borda externa superior (curva quadrática)
      const p0 = [0.49, -0.034], p1 = [0.8, -0.13], p2 = [0.99, -0.266], v = 1 - u;
      return { x: v * v * p0[0] + 2 * v * u * p1[0] + u * u * p2[0], y: v * v * p0[1] + 2 * v * u * p1[1] + u * u * p2[1],
        tx: 2 * v * (p1[0] - p0[0]) + 2 * u * (p2[0] - p1[0]), ty: 2 * v * (p1[1] - p0[1]) + 2 * u * (p2[1] - p1[1]) };
    };
    for (let s = -1; s <= 1; s += 2) {
      [0.2, 0.42, 0.64, 0.84].forEach((u, i) => {
        const e = edgeAt(u), d = Math.hypot(e.tx, e.ty), tx = e.tx / d, ty = e.ty / d, nx = ty, ny = -tx; // normal para fora (y<0)
        const h = 0.046 - i * 0.004, b = 0.02;
        poly([[e.x - tx * b, s * (e.y - ty * b)], [e.x + nx * h + tx * b * 0.2, s * (e.y + ny * h + ty * b * 0.2)], [e.x + tx * b, s * (e.y + ty * b)]]);
        gr = g.createLinearGradient(e.x, s * e.y, e.x + nx * h, s * (e.y + ny * h)); gr.addColorStop(0, '#8d90b0'); gr.addColorStop(1, '#ffffff');
        g.fillStyle = gr; g.fill(); g.lineWidth = 0.012; g.strokeStyle = ink; g.stroke();
      });
    }

    // corpo Flying V
    const body = new Path2D();
    body.moveTo(0.49, -0.034);
    body.quadraticCurveTo(0.8, -0.13, 0.99, -0.266);
    body.lineTo(1.0, -0.172);
    body.quadraticCurveTo(0.9, -0.1, 0.795, -0.012);
    body.lineTo(0.795, 0.012);
    body.quadraticCurveTo(0.9, 0.1, 1.0, 0.172);
    body.lineTo(0.99, 0.266);
    body.quadraticCurveTo(0.8, 0.13, 0.49, 0.034);
    body.closePath();
    gr = g.createLinearGradient(0, -0.27, 0, 0.27);
    gr.addColorStop(0, '#fff0a0'); gr.addColorStop(0.28, '#ffd24a'); gr.addColorStop(0.62, '#f0a81c'); gr.addColorStop(1, '#a8600c');
    g.fillStyle = gr; g.fill(body);
    g.save(); g.clip(body);
    // brilho do topo, sombra de baixo e riscos de "metal"
    gr = g.createLinearGradient(0.5, -0.27, 1.0, -0.02); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.45, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0.4, -0.3, 0.7, 0.3);
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 0.008;
    g.beginPath(); g.moveTo(0.56, -0.05); g.quadraticCurveTo(0.8, -0.14, 0.94, -0.225); g.stroke();
    g.beginPath(); g.moveTo(0.56, 0.05); g.quadraticCurveTo(0.8, 0.14, 0.94, 0.225); g.strokeStyle = 'rgba(120,60,0,.45)'; g.stroke();
    // placa preta com filete vermelho
    poly([[0.52, -0.046], [0.775, -0.082], [0.775, 0.082], [0.52, 0.046]]);
    g.fillStyle = '#1a0c2b'; g.fill(); g.lineWidth = 0.011; g.strokeStyle = ink; g.stroke();
    g.strokeStyle = C.red; g.lineWidth = 0.009; g.beginPath(); g.moveTo(0.53, 0); g.lineTo(0.77, 0); g.stroke();
    g.restore();
    g.lineWidth = lw; g.strokeStyle = ink; g.stroke(body);

    // captadores, ponte, botões
    [0.58, 0.65].forEach((x) => {
      g.fillStyle = C.silver; g.strokeStyle = ink; g.lineWidth = 0.008;
      g.beginPath(); g.rect(x, -0.056, 0.03, 0.112); g.fill(); g.stroke();
      g.fillStyle = ink; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x + 0.015, -0.04 + i * 0.016, 0.0042, 0, TAU); g.fill(); }
    });
    g.fillStyle = C.gold; g.strokeStyle = ink; g.lineWidth = 0.008; g.fillRect(0.735, -0.058, 0.02, 0.116); g.strokeRect(0.735, -0.058, 0.02, 0.116);
    for (let s = -1; s <= 1; s += 2) {
      g.fillStyle = C.silver; g.strokeStyle = ink; g.lineWidth = 0.008;
      g.beginPath(); g.arc(0.84, s * 0.118, 0.017, 0, TAU); g.fill(); g.stroke();
      g.beginPath(); g.arc(0.9, s * 0.145, 0.017, 0, TAU); g.fill(); g.stroke();
      g.strokeStyle = ink; g.lineWidth = 0.006; g.beginPath(); g.moveTo(0.84, s * 0.118); g.lineTo(0.848, s * 0.104); g.stroke();
      g.beginPath(); g.moveTo(0.9, s * 0.145); g.lineTo(0.909, s * 0.131); g.stroke();
    }
    // o "X" vermelho da bandana, no braço de cima
    g.save(); g.translate(0.925, -0.172); g.rotate(0.5); g.lineCap = 'round';
    g.strokeStyle = ink; g.lineWidth = 0.026; g.beginPath(); g.moveTo(-0.02, -0.02); g.lineTo(0.02, 0.02); g.moveTo(0.02, -0.02); g.lineTo(-0.02, 0.02); g.stroke();
    g.strokeStyle = C.red; g.lineWidth = 0.014; g.beginPath(); g.moveTo(-0.02, -0.02); g.lineTo(0.02, 0.02); g.moveTo(0.02, -0.02); g.lineTo(-0.02, 0.02); g.stroke();
    g.restore();
    // cordas
    g.strokeStyle = '#f2f0ff'; g.lineWidth = 0.0034;
    for (let i = 0; i < 6; i++) {
      const u = (i - 2.5) / 2.5;
      g.beginPath(); g.moveTo(0.172, u * 0.02); g.lineTo(0.745, u * 0.05); g.stroke();
    }
    return cv;
  }

  function guitarSprite() { return gSprite || (gSprite = buildGuitar()); }

  /**
   * Desenha a guitarra. (x, y) = ponto na fração `pivot` do eixo (0 = ponta da paleta, 1 = pontas do corpo);
   * `ang` aponta da paleta para o corpo. o = { pivot, alpha, glow, glowCol, strum (0–1), time }
   */
  function drawGuitar(g, x, y, L, ang, o) {
    o = o || {};
    if (L < 4) return;
    const sp = guitarSprite(), k = L / GL, pv = o.pivot == null ? 0 : o.pivot;
    g.save();
    g.translate(x, y); g.rotate(ang); g.translate(-pv * L, 0);
    if (o.cut) { g.beginPath(); g.rect(o.cut * L, -L * 1.2, L * 2.2, L * 2.4); g.clip(); } // esconde a ponta enterrada na carta
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = clamp(o.alpha == null ? 1 : o.alpha, 0, 1);
    if (o.glow) { g.shadowColor = o.glowCol || C.violet; g.shadowBlur = o.glow; }
    g.scale(k, k);
    g.drawImage(sp, -GPAD, -GH / 2);
    g.shadowBlur = 0;
    if (o.strum > 0) { // cordas vibrando (brilho branco-violeta por cima)
      const t = o.time || 0, A = o.strum * 0.016;
      g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const u = (i - 2.5) / 2.5, off = Math.sin(t * (46 + i * 5) + i) * A;
        g.globalAlpha = clamp(o.strum, 0, 1) * (o.alpha == null ? 1 : o.alpha) * 0.9;
        g.strokeStyle = i % 2 ? '#ffffff' : C.violet; g.lineWidth = 0.007 * GL;
        g.save(); g.scale(1 / GL, 1 / GL); g.scale(GL, GL);
        g.beginPath(); g.moveTo(0.172, u * 0.02); g.quadraticCurveTo(0.46, u * 0.035 + off * 2, 0.745, u * 0.05); g.lineWidth = 0.007; g.stroke();
        g.restore();
      }
    }
    g.restore();
  }

  /** Posição (no sistema da tela) de um ponto da guitarra: fração `u` do eixo e deslocamento lateral `v` (unidades de L). */
  function guitarPoint(x, y, L, ang, pivot, u, v) {
    const lx = (u - pivot) * L, ly = (v || 0) * L, c = Math.cos(ang), s = Math.sin(ang);
    return { x: x + lx * c - ly * s, y: y + lx * s + ly * c };
  }

  // ---------------------------------------------------------------------------
  // Raios, ondas sonoras, explosão de quadrinhos, espinhos
  // ---------------------------------------------------------------------------
  function boltPts(x0, y0, x1, y1, jit, seg) {
    const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, pts = [[x0, y0]];
    seg = seg || Math.max(4, Math.round(d / 14));
    for (let i = 1; i < seg; i++) {
      const u = i / seg, j = (Math.random() - 0.5) * 2 * jit * Math.min(1, Math.sin(Math.PI * u) * 1.6);
      pts.push([x0 + dx * u + nx * j, y0 + dy * u + ny * j]);
    }
    pts.push([x1, y1]);
    return pts;
  }

  function drawBolt(g, pts, w, alpha, col) {
    if (alpha <= 0) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round'; g.lineCap = 'round';
    const path = () => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); };
    g.shadowColor = col; g.shadowBlur = 16; g.strokeStyle = col; g.globalAlpha = alpha * 0.8; g.lineWidth = w * 2.6; path(); g.stroke();
    g.shadowBlur = 0; g.strokeStyle = '#fff'; g.globalAlpha = alpha; g.lineWidth = Math.max(1, w); path(); g.stroke();
    g.restore();
  }

  /** Anel de "forma de onda": um círculo cujo raio vibra, como um sinal de áudio enrolado. */
  function waveRing(g, x, y, R, amp, freq, phase, alpha, col, lw) {
    if (alpha <= 0 || R < 2) return;
    const n = 110;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(alpha, 0, 1); g.strokeStyle = col; g.lineWidth = lw;
    g.shadowColor = col; g.shadowBlur = 12; g.lineJoin = 'round';
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU, r = R + amp * Math.sin(a * freq + phase) * (0.65 + 0.35 * Math.sin(a * 3 + phase * 1.7));
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      i ? g.lineTo(px, py) : g.moveTo(px, py);
    }
    g.closePath(); g.stroke(); g.restore();
  }

  /** Onda sonora que se espalha (dois anéis defasados). */
  function soundWave(x, y, R, col, dur, o) {
    o = o || {};
    const ph = rand(0, 6.28);
    return addItem({
      dur,
      draw(g) {
        const k = this.t / dur, e = easeOut(k);
        waveRing(g, x, y, R * (0.15 + 0.85 * e), R * 0.075 * (1 - k * 0.6), o.freq || 14, ph + this.t * 30, (1 - k) * 0.95, col, (o.w || 6) * (1 - k) + 1);
        waveRing(g, x, y, R * (0.1 + 0.7 * e), R * 0.05 * (1 - k * 0.6), (o.freq || 14) - 4, -ph - this.t * 24, (1 - k) * 0.7, '#fff', 2.2 * (1 - k) + 0.6);
      }
    });
  }

  /** Estrela irregular de quadrinhos (explosão com contorno preto e miolo claro). */
  function comicBurst(g, x, y, R, rot, fill, core, alpha) {
    if (alpha <= 0 || R < 3) return;
    const n = 14, star = (rr, tw) => {
      g.beginPath();
      for (let i = 0; i < n * 2; i++) {
        const a = rot + (i * Math.PI) / n, long = 0.9 + 0.3 * Math.abs(Math.sin(i * 2.7 + tw)), rad = i % 2 ? rr * 0.55 : rr * long;
        const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
        i ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.closePath();
    };
    g.save(); g.globalAlpha = clamp(alpha, 0, 1); g.lineJoin = 'miter'; g.miterLimit = 4; g.globalCompositeOperation = 'source-over';
    star(R, 0); g.lineWidth = Math.max(2, R * 0.1); g.strokeStyle = C.ink; g.stroke(); g.fillStyle = fill; g.fill();
    star(R * 0.66, 1.3); g.fillStyle = core; g.fill();
    star(R * 0.34, 2.1); g.fillStyle = '#fff'; g.fill();
    g.restore();
  }

  /** Anel de espinhos de prata (como as pulseiras do JOHN) que se abre. */
  function spikeRing(x, y, R, dur, col) {
    const n = 14, ph = rand(0, 6.28);
    return addItem({
      dur,
      draw(g) {
        const k = this.t / dur, e = easeOut(k), r0 = R * (0.2 + 0.8 * e), h = R * 0.2 * (1 - k * 0.5), b = R * 0.055;
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = (1 - k) * 0.95; g.fillStyle = '#fff'; g.shadowColor = col || C.violet; g.shadowBlur = 10;
        g.beginPath(); // todos os espinhos num só caminho: a sombra é calculada uma vez só
        for (let i = 0; i < n; i++) {
          const a = ph + (i / n) * TAU, c = Math.cos(a), s = Math.sin(a);
          g.moveTo(x + c * r0 - s * b, y + s * r0 + c * b); g.lineTo(x + c * (r0 + h), y + s * (r0 + h)); g.lineTo(x + c * r0 + s * b, y + s * r0 - c * b); g.closePath();
        }
        g.fill();
      }
    });
  }

  /** Clarão de 4 pontas com raios longos. */
  function flare(g, x, y, R, alpha, col, rot) {
    if (alpha <= 0 || R < 2) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(alpha, 0, 1); g.translate(x, y); g.rotate(rot || 0);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, R * 0.55);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, col); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R * 0.55, 0, TAU); g.fill();
    const lg = g.createLinearGradient(0, 0, R, 0); lg.addColorStop(0, '#fff'); lg.addColorStop(0.5, col); lg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = lg;
    for (let i = 0; i < 4; i++) {
      g.save(); g.rotate(i * 1.5708); const w = R * (i % 2 ? 0.045 : 0.07), L = R * (i % 2 ? 0.7 : 1);
      g.beginPath(); g.moveTo(0, -w); g.lineTo(L, 0); g.lineTo(0, w); g.closePath(); g.fill(); g.restore();
    }
    g.restore();
  }

  function ring(x, y, R, color, dur, w) {
    return addItem({
      dur,
      draw(g) {
        const k = easeOut(this.t / dur);
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - k;
        g.lineWidth = (w || 6) * (1 - k) + 1; g.strokeStyle = color;
        g.beginPath(); g.arc(x, y, R * (0.25 + 0.75 * k), 0, TAU); g.stroke();
      }
    });
  }

  function hitFlash(el, color, ms) {
    return animate(el, [
      { filter: 'brightness(1)' },
      { filter: 'brightness(1.5) saturate(1.3) drop-shadow(0 0 14px ' + color + ')', offset: 0.18 },
      { filter: 'brightness(1)' }
    ], { duration: ms || 280, easing: 'ease-out' });
  }

  /** Corte em crescente com núcleo branco, brilho e rastro. Devolve a ponta (x,y) do corte. */
  function slashArc(g, x, y, R, mid, span, k, alpha, col) {
    if (alpha <= 0 || k <= 0) return null;
    const head = easeOut(clamp(k / 0.5, 0, 1)), tail = easeOut(clamp((k - 0.25) / 0.75, 0, 1));
    const cx = x - Math.cos(mid) * R, cy = y - Math.sin(mid) * R, a0 = mid - span, a1 = mid + span;
    const t0 = lerp(a0, a1, tail * 0.96), t1 = lerp(a0, a1, head);
    const tip = { x: cx + Math.cos(t1) * R, y: cy + Math.sin(t1) * R };
    if (t1 - t0 < 0.02) return tip;
    const n = 30, pts = (scale) => {
      const outer = [], inner = [];
      for (let i = 0; i <= n; i++) {
        const u = i / n, ang = lerp(t0, t1, u), w = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 0.9) * R * 0.075 * scale * (1 - tail * 0.45);
        outer.push([cx + Math.cos(ang) * (R + w), cy + Math.sin(ang) * (R + w)]);
        inner.push([cx + Math.cos(ang) * (R - w * 0.8), cy + Math.sin(ang) * (R - w * 0.8)]);
      }
      return { outer, inner };
    };
    const draw = (scale, fill, blur, op) => {
      const p = pts(scale);
      g.globalCompositeOperation = op; g.shadowColor = col; g.shadowBlur = blur; g.fillStyle = fill;
      g.beginPath(); p.outer.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); for (let i = n; i >= 0; i--) g.lineTo(p.inner[i][0], p.inner[i][1]); g.closePath(); g.fill();
    };
    g.save();
    g.globalAlpha = alpha * 0.45; draw(2.2, col, 30, 'lighter'); // brilho largo
    g.globalAlpha = alpha * 0.9; draw(1.15, col, 14, 'lighter'); // corpo colorido
    g.globalAlpha = alpha; draw(0.5, '#ffffff', 6, 'source-over'); // núcleo branco
    g.restore();
    return tip;
  }

  // ---------------------------------------------------------------------------
  // Notas musicais, morcegos, caveira e chamas
  // ---------------------------------------------------------------------------
  /** Nota musical (kind 1 = colcheia, 2 = duas notas ligadas). s = tamanho da cabeça. */
  function drawNote(g, x, y, s, rot, col, kind) {
    if (s < 1) return;
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.lineJoin = 'round'; g.lineCap = 'round';
    const head = (hx, hy) => { g.beginPath(); g.ellipse(hx, hy, s * 0.55, s * 0.4, -0.45, 0, TAU); };
    const draw = (stroke, fill) => {
      g.strokeStyle = stroke; g.fillStyle = fill; g.lineWidth = s * (stroke === C.ink ? 0.5 : 0.01);
      if (kind === 2) {
        head(0, 0); stroke === C.ink ? g.stroke() : g.fill();
        head(s * 1.55, -s * 0.3); stroke === C.ink ? g.stroke() : g.fill();
        g.beginPath(); g.moveTo(s * 0.45, -s * 0.1); g.lineTo(s * 0.45, -s * 2.4); g.lineTo(s * 2.0, -s * 2.7); g.lineTo(s * 2.0, -s * 0.4);
        if (stroke === C.ink) { g.lineWidth = s * 0.34; g.stroke(); } else { g.lineWidth = s * 0.26; g.strokeStyle = fill; g.stroke(); g.beginPath(); g.moveTo(s * 0.45, -s * 2.4); g.lineTo(s * 2.0, -s * 2.7); g.lineWidth = s * 0.6; g.stroke(); }
      } else {
        head(0, 0); stroke === C.ink ? g.stroke() : g.fill();
        g.beginPath(); g.moveTo(s * 0.45, -s * 0.1); g.lineTo(s * 0.45, -s * 2.3); g.quadraticCurveTo(s * 0.5, -s * 1.5, s * 1.35, -s * 1.15);
        if (stroke === C.ink) { g.lineWidth = s * 0.34; g.stroke(); } else { g.lineWidth = s * 0.26; g.strokeStyle = fill; g.stroke(); }
      }
    };
    g.translate(-s * (kind === 2 ? 0.9 : 0.4), s * 1.1);
    draw(C.ink, C.ink); draw(col, col);
    g.restore();
  }

  /** Morcego visto de frente, asas batendo (flap −1…1). */
  function drawBat(g, x, y, s, rot, flap, alpha) {
    if (alpha <= 0 || s < 2) return;
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.globalAlpha = clamp(alpha, 0, 1); g.globalCompositeOperation = 'source-over';
    g.lineJoin = 'round';
    for (let side = -1; side <= 1; side += 2) {
      g.save(); g.translate(side * s * 0.1, -s * 0.05); g.scale(side, 1); g.rotate(-flap * 0.75);
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(s * 0.55, -s * 0.62, s * 1.4, -s * 0.34);
      g.quadraticCurveTo(s * 1.18, -s * 0.06, s * 1.12, s * 0.22);
      g.quadraticCurveTo(s * 0.92, -s * 0.02, s * 0.74, s * 0.3);
      g.quadraticCurveTo(s * 0.58, s * 0.04, s * 0.38, s * 0.32);
      g.quadraticCurveTo(s * 0.26, s * 0.14, 0, s * 0.18);
      g.closePath();
      g.fillStyle = '#1a0a2c'; g.fill(); g.lineWidth = Math.max(1, s * 0.07); g.strokeStyle = '#8a4dff'; g.stroke();
      g.restore();
    }
    g.beginPath(); g.ellipse(0, s * 0.08, s * 0.2, s * 0.3, 0, 0, TAU); g.fillStyle = '#1a0a2c'; g.fill(); g.lineWidth = Math.max(1, s * 0.06); g.strokeStyle = '#8a4dff'; g.stroke();
    g.beginPath(); g.arc(0, -s * 0.22, s * 0.16, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-s * 0.15, -s * 0.3); g.lineTo(-s * 0.2, -s * 0.52); g.lineTo(-s * 0.04, -s * 0.36); g.moveTo(s * 0.15, -s * 0.3); g.lineTo(s * 0.2, -s * 0.52); g.lineTo(s * 0.04, -s * 0.36); g.fill(); g.stroke();
    g.globalCompositeOperation = 'lighter'; g.fillStyle = C.red;
    g.globalAlpha = clamp(alpha, 0, 1) * 0.35; g.beginPath(); g.arc(-s * 0.06, -s * 0.23, Math.max(2, s * 0.085), 0, TAU); g.arc(s * 0.06, -s * 0.23, Math.max(2, s * 0.085), 0, TAU); g.fill();
    g.globalAlpha = clamp(alpha, 0, 1); g.beginPath(); g.arc(-s * 0.06, -s * 0.23, Math.max(1, s * 0.035), 0, TAU); g.arc(s * 0.06, -s * 0.23, Math.max(1, s * 0.035), 0, TAU); g.fill();
    g.restore();
  }

  function flameTongue(g, x, y, w, h, sway) {
    g.beginPath();
    g.moveTo(x - w / 2, y);
    g.bezierCurveTo(x - w * 0.8, y - h * 0.36, x - w * 0.12 + sway * w * 0.5, y - h * 0.7, x + sway * w, y - h);
    g.bezierCurveTo(x + w * 0.2 + sway * w * 0.5, y - h * 0.64, x + w * 0.8, y - h * 0.36, x + w / 2, y);
    g.closePath();
  }

  /** Chama em camadas (violeta → vermelho → laranja → amarelo → branco). base em (x,y). */
  function flame(g, x, y, w, h, t, ph, alpha) {
    if (alpha <= 0 || h < 3) return;
    const sw = Math.sin(t * 9 + ph) * 0.3, hh = h * (0.9 + 0.1 * Math.sin(t * 14 + ph * 2));
    g.save(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = clamp(alpha, 0, 1);
    [[1.2, 1.08, '#7b2cff'], [1, 1, C.red], [0.76, 0.82, C.ember], [0.5, 0.6, C.fire], [0.26, 0.36, '#fff6d0']].forEach((l) => {
      flameTongue(g, x, y + h * 0.02, w * l[0], hh * l[1], sw * (1.1 - l[0] * 0.3)); g.fillStyle = l[2]; g.fill();
    });
    g.restore();
  }

  /**
   * Caveira de desenho animado (como o ícone do passivo), com coroa de chamas.
   * s = largura; o = { alpha, jaw (0–1 abre a boca), t, fire (0–1), eyes (0–1 brilho) }
   */
  function skullRaw(g, x, y, s, o) {
    o = o || {};
    const al = clamp(o.alpha == null ? 1 : o.alpha, 0, 1), jaw = o.jaw || 0, t = o.t || 0, fire = o.fire == null ? 1 : o.fire;
    if (al <= 0 || s < 6) return;
    g.save(); g.translate(x, y); g.globalAlpha = al;
    // brilho de fogo atrás
    g.globalCompositeOperation = 'lighter';
    const gl = g.createRadialGradient(0, -s * 0.15, 0, 0, -s * 0.15, s * 1.0);
    gl.addColorStop(0, 'rgba(255,150,40,' + 0.55 * fire + ')'); gl.addColorStop(0.5, 'rgba(160,50,255,' + 0.28 * fire + ')'); gl.addColorStop(1, 'rgba(120,30,255,0)');
    g.fillStyle = gl; g.beginPath(); g.arc(0, -s * 0.15, s * 1.0, 0, TAU); g.fill();
    g.globalCompositeOperation = 'source-over';
    // chamas da coroa (atrás do crânio)
    if (fire > 0) {
      [[-0.42, 0.1, 0.34, 0.62], [-0.25, -0.1, 0.4, 0.95], [-0.05, -0.2, 0.46, 1.2], [0.17, -0.12, 0.4, 0.98], [0.37, 0.04, 0.34, 0.7], [-0.52, 0.22, 0.26, 0.42], [0.52, 0.22, 0.26, 0.44]]
        .forEach((f, i) => flame(g, f[0] * s, f[1] * s - s * 0.2, f[2] * s, f[3] * s * fire, t + i * 0.7, i * 1.9, 1));
    }
    // crânio
    const skull = new Path2D();
    skull.moveTo(-0.5 * s, -0.08 * s);
    skull.bezierCurveTo(-0.52 * s, -0.56 * s, 0.52 * s, -0.56 * s, 0.5 * s, -0.08 * s);
    skull.bezierCurveTo(0.5 * s, 0.08 * s, 0.4 * s, 0.16 * s, 0.36 * s, 0.22 * s);
    skull.lineTo(0.31 * s, 0.44 * s); skull.lineTo(-0.31 * s, 0.44 * s); skull.lineTo(-0.36 * s, 0.22 * s);
    skull.bezierCurveTo(-0.4 * s, 0.16 * s, -0.5 * s, 0.08 * s, -0.5 * s, -0.08 * s);
    skull.closePath();
    const jy = jaw * s * 0.2, jawP = new Path2D();
    jawP.moveTo(-0.3 * s, 0.42 * s + jy); jawP.lineTo(-0.28 * s, 0.6 * s + jy);
    jawP.quadraticCurveTo(-0.22 * s, 0.72 * s + jy, 0, 0.72 * s + jy); jawP.quadraticCurveTo(0.22 * s, 0.72 * s + jy, 0.28 * s, 0.6 * s + jy);
    jawP.lineTo(0.3 * s, 0.42 * s + jy); jawP.closePath();
    g.lineJoin = 'round'; g.lineWidth = s * 0.065; g.strokeStyle = C.ink;
    if (jy > 1) { g.fillStyle = '#2a0a1c'; g.fillRect(-0.3 * s, 0.38 * s, 0.6 * s, jy + 0.06 * s); } // interior da boca
    g.stroke(jawP); let gr = g.createLinearGradient(0, 0.4 * s, 0, 0.72 * s); gr.addColorStop(0, '#e8dfc8'); gr.addColorStop(1, '#b6a9cf'); g.fillStyle = gr; g.fill(jawP);
    g.stroke(skull); gr = g.createLinearGradient(-0.4 * s, -0.5 * s, 0.4 * s, 0.4 * s); gr.addColorStop(0, '#fffaf0'); gr.addColorStop(0.6, C.bone); gr.addColorStop(1, '#bcaed6'); g.fillStyle = gr; g.fill(skull);
    // dentes (em cima e embaixo)
    g.strokeStyle = C.ink; g.lineWidth = s * 0.03; g.lineCap = 'round';
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 0.11 * s, 0.35 * s); g.lineTo(i * 0.11 * s, 0.44 * s); g.stroke(); }
    g.beginPath(); g.moveTo(-0.3 * s, 0.44 * s); g.lineTo(0.3 * s, 0.44 * s); g.stroke();
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 0.11 * s, 0.42 * s + jy); g.lineTo(i * 0.11 * s, 0.52 * s + jy); g.stroke(); }
    // olhos furiosos: órbitas com a borda de cima inclinada para o centro, brilho vermelho
    for (let sd = -1; sd <= 1; sd += 2) {
      g.beginPath();
      g.moveTo(sd * 0.37 * s, -0.1 * s); g.lineTo(sd * 0.05 * s, 0.0);
      g.bezierCurveTo(sd * 0.03 * s, 0.13 * s, sd * 0.12 * s, 0.2 * s, sd * 0.25 * s, 0.19 * s);
      g.bezierCurveTo(sd * 0.36 * s, 0.18 * s, sd * 0.42 * s, 0.07 * s, sd * 0.37 * s, -0.1 * s);
      g.closePath(); g.fillStyle = C.ink; g.fill();
      g.save(); g.globalCompositeOperation = 'lighter'; g.shadowColor = C.red; g.shadowBlur = s * 0.12;
      g.fillStyle = 'rgba(255,45,74,' + (0.65 + 0.35 * (o.eyes == null ? 1 : o.eyes)) + ')'; g.beginPath(); g.arc(sd * 0.22 * s, 0.075 * s, 0.065 * s, 0, TAU); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(sd * 0.22 * s, 0.075 * s, 0.024 * s, 0, TAU); g.fill();
      g.restore();
    }
    g.globalCompositeOperation = 'source-over'; g.shadowBlur = 0;
    g.fillStyle = C.ink; g.beginPath(); g.moveTo(0, 0.14 * s); g.lineTo(-0.06 * s, 0.27 * s); g.lineTo(0.06 * s, 0.27 * s); g.closePath(); g.fill(); // nariz
    g.strokeStyle = 'rgba(18,8,24,.55)'; g.lineWidth = s * 0.025; g.lineCap = 'round'; // rachadura
    g.beginPath(); g.moveTo(0.1 * s, -0.46 * s); g.lineTo(0.06 * s, -0.36 * s); g.lineTo(0.13 * s, -0.28 * s); g.lineTo(0.08 * s, -0.2 * s); g.stroke();
    g.restore();
  }

  let skullBuf = null;
  /** Caveira com transparência de grupo: desenha opaca num buffer e cola com o alpha (as partes não aparecem através umas das outras). */
  function drawSkull(g, x, y, s, o) {
    o = o || {};
    const al = clamp(o.alpha == null ? 1 : o.alpha, 0, 1);
    if (al <= 0 || s < 6) return;
    if (al > 0.985) { skullRaw(g, x, y, s, o); return; }
    const bw = Math.ceil(s * 2.1), bh = Math.ceil(s * 2.8), ox = bw / 2, oy = s * 1.78;
    const bs = Math.min(state.dpr || 1, 1.5, 2400 / Math.max(bw, bh));
    const pw = Math.ceil(bw * bs), ph = Math.ceil(bh * bs);
    if (!skullBuf) skullBuf = document.createElement('canvas');
    if (skullBuf.width < pw || skullBuf.height < ph) { skullBuf.width = Math.max(skullBuf.width, pw); skullBuf.height = Math.max(skullBuf.height, ph); }
    const b = skullBuf.getContext('2d');
    b.setTransform(1, 0, 0, 1, 0, 0); b.globalAlpha = 1; b.globalCompositeOperation = 'source-over'; b.clearRect(0, 0, skullBuf.width, skullBuf.height);
    b.setTransform(bs, 0, 0, bs, 0, 0);
    skullRaw(b, ox, oy, s, Object.assign({}, o, { alpha: 1 }));
    g.save(); g.globalAlpha = al; g.globalCompositeOperation = 'source-over';
    g.drawImage(skullBuf, 0, 0, pw, ph, x - ox, y - oy, bw, bh);
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Rachaduras (onde a guitarra entra na carta)
  // ---------------------------------------------------------------------------
  function makeCracks(n, len) {
    const lines = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rand(-0.28, 0.28), pts = [[0, 0]];
      let r = 0, ang = a;
      const segs = 4 + ((Math.random() * 3) | 0), total = len * rand(0.65, 1.15);
      for (let j = 0; j < segs; j++) { r += total / segs; ang += rand(-0.3, 0.3); pts.push([Math.cos(ang) * r, Math.sin(ang) * r]); }
      lines.push(pts);
    }
    return lines;
  }

  /** k (0–1) = quanto das rachaduras já abriu; glow = brilho roxo/vermelho que pulsa dentro delas. */
  function drawCracks(g, x, y, cracks, k, alpha, glow) {
    if (alpha <= 0 || k <= 0) return;
    g.save(); g.translate(x, y); g.lineJoin = 'round'; g.lineCap = 'round';
    const path = (l) => {
      g.beginPath();
      const total = (l.length - 1) * k;
      for (let i = 0; i < l.length && i <= total + 1; i++) {
        let px = l[i][0], py = l[i][1];
        if (i > total) { const f = total - (i - 1); px = l[i - 1][0] + (l[i][0] - l[i - 1][0]) * f; py = l[i - 1][1] + (l[i][1] - l[i - 1][1]) * f; }
        i ? g.lineTo(px, py) : g.moveTo(px, py);
      }
    };
    g.globalAlpha = alpha; g.globalCompositeOperation = 'source-over'; g.strokeStyle = C.ink; g.lineWidth = 4.2;
    cracks.forEach((l) => { path(l); g.stroke(); });
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = glow > 0.5 ? C.red : C.violet;
    g.globalAlpha = clamp(alpha * (0.45 + 0.55 * glow) * 0.3, 0, 1); g.lineWidth = 6;
    cracks.forEach((l) => { path(l); g.stroke(); });
    g.globalAlpha = clamp(alpha * (0.45 + 0.55 * glow), 0, 1); g.lineWidth = 1.8;
    cracks.forEach((l) => { path(l); g.stroke(); });
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Cópias tingidas da arte da carta (rastro de velocidade e glitch)
  // ---------------------------------------------------------------------------
  const tintCache = new WeakMap();
  function tinted(img, col) {
    if (!img || !img.complete || !img.naturalWidth) return null;
    let m = tintCache.get(img);
    if (!m || m.src !== img.currentSrc) { m = { src: img.currentSrc, c: {} }; tintCache.set(img, m); }
    if (m.c[col]) return m.c[col];
    const cv = document.createElement('canvas');
    cv.width = img.naturalWidth; cv.height = img.naturalHeight;
    const c = cv.getContext('2d');
    c.drawImage(img, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = col; c.fillRect(0, 0, cv.width, cv.height);
    m.c[col] = cv;
    return cv;
  }

  /** Rastro da investida: cópias roxas da arte da carta que ficam para trás. */
  function ghosts(from, ms, col) {
    const r0 = rectOf(from), art = artOf(r0);
    if (!art || state.reduceMotion) return Promise.resolve();
    const tint = tinted(art.img, col || C.purple), hist = [];
    if (!tint) return Promise.resolve();
    return addItem({
      dur: ms / 1000,
      update() { const a = artOf(rectOf(from)); if (a) hist.push({ x: a.x, y: a.y, w: a.w, h: a.h }); if (hist.length > 16) hist.shift(); },
      draw(g) {
        if (hist.length < 2) return;
        const cur = hist[hist.length - 1];
        for (let i = 0; i < hist.length - 1; i += 3) {
          const h = hist[i];
          if (Math.hypot(h.x - cur.x, h.y - cur.y) < cur.w * 0.32) continue; // só cópias que já se afastaram (não lavam a carta)
          g.globalAlpha = (i / hist.length) * 0.24; g.globalCompositeOperation = 'lighter';
          g.drawImage(tint, h.x, h.y, h.w, h.h);
        }
      }
    });
  }

  /** Glitch de pedal de distorção: a arte "racha" em canais vermelho/ciano e faixas deslocadas. */
  function glitch(target, ms, power) {
    const r0 = rectOf(target), art0 = artOf(r0), img = art0 && art0.img;
    if (!img || state.reduceMotion) return Promise.resolve();
    const tr = tinted(img, '#ff2040'), tc = tinted(img, '#20d8ff');
    if (!tr || !tc) return Promise.resolve();
    power = power || 1;
    let slices = [], nextAt = 0;
    return addItem({
      dur: ms / 1000,
      update() {
        if (this.t >= nextAt) { // novas faixas a cada ~50 ms
          nextAt = this.t + 0.05;
          slices = [];
          for (let i = 0, n = 3 + ((Math.random() * 3) | 0); i < n; i++) slices.push({ y: Math.random() * 0.9, h: rand(0.04, 0.13), dx: rand(-1, 1) * 22 * power });
        }
      },
      draw(g) {
        const r = artOf(rectOf(target)) || art0, k = 1 - this.t / (ms / 1000), off = (5 + 7 * Math.random()) * power * k;
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = 0.45 * k; g.drawImage(tr, r.x - off, r.y, r.w, r.h); // v1.8.1: mais leve (a arte da carta da arena agora entra no glitch)
        g.globalAlpha = 0.45 * k; g.drawImage(tc, r.x + off, r.y, r.w, r.h);
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, k * 1.4);
        for (const s of slices) {
          const nw = img.naturalWidth, nh = img.naturalHeight;
          g.drawImage(img, 0, s.y * nh, nw, s.h * nh, r.x + s.dx * k, r.y + s.y * r.h, r.w, s.h * r.h);
        }
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Impactos
  // ---------------------------------------------------------------------------
  /** Notas quebradas e faíscas: sobem e giram. */
  function noteBurst(x, y, n, col, o) {
    o = o || {};
    addItem(particleSystem(burst(x, y, n, {
      min: o.min || 120, max: o.max || 360, drag: 0.94, gravity: o.gravity == null ? 260 : o.gravity, lifeMin: 0.7, lifeMax: 1.3, sizeMin: o.sizeMin || 6, sizeMax: o.sizeMax || 11,
      colors: col || [C.violet, C.silver, C.gold, C.red], shapes: ['note'], add: false, shrink: false, fadeFrom: 0.55, angle: o.angle, spread: o.spread
    }), { dur: 1.6 }));
  }

  /** Cordas arrebentadas: linhas prateadas que chicoteiam para fora. */
  function stringWhips(x, y, R, n) {
    const ws = [];
    for (let i = 0; i < n; i++) ws.push({ a: rand(0, TAU), len: R * rand(0.7, 1.4), curl: rand(-1, 1), life: rand(0.3, 0.5) });
    return addItem({
      dur: 0.55,
      draw(g) {
        g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
        for (const w of ws) {
          const k = this.t / w.life; if (k >= 1) continue;
          const e = easeOut(k), L = w.len * e, ca = w.a + w.curl * (0.4 + 0.5 * k), tx = x + Math.cos(w.a) * L, ty = y + Math.sin(w.a) * L;
          g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(ca) * L * 0.6, y + Math.sin(ca) * L * 0.6, tx, ty);
          g.strokeStyle = C.violet; g.globalAlpha = (1 - k) * 0.4; g.lineWidth = 6 * (1 - k) + 1.5; g.stroke(); // brilho
          g.strokeStyle = '#fff'; g.globalAlpha = 1 - k; g.lineWidth = 2 * (1 - k) + 0.6; g.stroke();
        }
      }
    });
  }

  /**
   * Impacto do JOHN: explosão de quadrinhos, onda sonora, anel de espinhos, clarão, riscos e notas quebradas.
   * o = { col, scale (0.5–2), x, y }
   */
  function impactBurst(r, o) {
    o = o || {};
    const col = o.col || C.violet, sc = o.scale || 1, R = r.w * 0.45 * sc, x = o.x == null ? r.cx : o.x, y = o.y == null ? r.cy : o.y; // v1.8.1: do tamanho da carta
    const n = 14 + ((Math.random() * 4) | 0), ph = rand(0, 6.28), rot = rand(0, 6.28);
    addItem({
      dur: 0.5,
      draw(g) {
        const k = this.t / 0.5, e = easeOut(k);
        if (k < 0.5) comicBurst(g, x, y, R * (0.45 + 0.8 * easeOutBack(clamp(k / 0.34, 0, 1))), rot, col, o.core || C.fire, 1 - clamp((k - 0.3) / 0.2, 0, 1));
        flare(g, x, y, R * (0.6 + 1.0 * e), 1 - k, col, k * 0.6);
        g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = col; g.lineCap = 'round'; g.shadowColor = col; g.shadowBlur = 8;
        g.globalAlpha = (1 - k) * 0.9; g.lineWidth = 2.5 * (1 - k) + 0.5;
        g.beginPath();
        for (let i = 0; i < n; i++) {
          const ang = ph + (i / n) * TAU + Math.sin(i * 7.1) * 0.12, r0 = R * (0.3 + 0.7 * e), r1 = R * (0.45 + 1.3 * e);
          g.moveTo(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0); g.lineTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1);
        }
        g.stroke();
        g.restore();
      }
    });
    soundWave(x, y, R * 1.7, col, 0.6, { w: 6 * sc });
    if (sc >= 0.8) spikeRing(x, y, R * 1.05, 0.5, col);
    ring(x, y, R * 1.0, '#fff', 0.3, 3);
    addItem(particleSystem(burst(x, y, Math.round(12 * sc + 6), { min: 140, max: 440 * sc, drag: 0.92, gravity: 300, lifeMin: 0.3, lifeMax: 0.8, sizeMin: 3, sizeMax: 9,
      colors: [col, '#fff', C.cream, C.gold], shapes: ['spark', 'star', 'dot'] }), { dur: 1 }));
    if (sc >= 0.7) noteBurst(x, y, Math.round(2 + sc * 2), null, { min: 120, max: 300 });
  }

  // ---------------------------------------------------------------------------
  // Aura, selo "-65%" em forma de palheta e rastro
  // ---------------------------------------------------------------------------
  function roundRect(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  /** Palheta de guitarra (triângulo arredondado, ponta para baixo) centrada em (cx, cy). */
  function pickPath(g, cx, cy, s) {
    g.beginPath();
    g.moveTo(cx - s * 0.62, cy - s * 0.98);
    g.quadraticCurveTo(cx, cy - s * 1.14, cx + s * 0.62, cy - s * 0.98);
    g.quadraticCurveTo(cx + s * 1.18, cy - s * 0.7, cx + s * 0.98, cy - s * 0.05);
    g.quadraticCurveTo(cx + s * 0.55, cy + s * 0.78, cx + s * 0.16, cy + s * 1.08);
    g.quadraticCurveTo(cx, cy + s * 1.22, cx - s * 0.16, cy + s * 1.08);
    g.quadraticCurveTo(cx - s * 0.55, cy + s * 0.78, cx - s * 0.98, cy - s * 0.05);
    g.quadraticCurveTo(cx - s * 1.18, cy - s * 0.7, cx - s * 0.62, cy - s * 0.98);
    g.closePath();
  }

  /** Selo de status: palheta escura com borda de prata e o texto (ex.: "-65%"). pop = 0–1 (pulo), flash = 0–1 (brilho). */
  function drawBadge(g, cx, cy, s, text, pop, flash, alpha) {
    if (alpha <= 0 || s < 6) return;
    g.save(); g.translate(cx, cy); const sc = 1 + 0.4 * pop; g.scale(sc, sc); g.globalAlpha = clamp(alpha, 0, 1); g.globalCompositeOperation = 'source-over';
    g.shadowColor = flash > 0.05 ? C.violet : C.red; g.shadowBlur = 8 + 18 * flash;
    pickPath(g, 0, 0, s);
    const gr = g.createLinearGradient(0, -s, 0, s); gr.addColorStop(0, '#4a1f86'); gr.addColorStop(0.55, '#24103f'); gr.addColorStop(1, '#120818');
    g.fillStyle = gr; g.fill();
    g.shadowBlur = 0; g.lineJoin = 'round'; g.lineWidth = Math.max(2, s * 0.13); g.strokeStyle = C.silver; g.stroke();
    pickPath(g, 0, 0, s * 0.8); g.lineWidth = Math.max(1, s * 0.05); g.strokeStyle = C.red; g.stroke();
    g.font = '900 ' + Math.round(s * 0.62) + 'px "Trebuchet MS","Arial Black",Impact,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = s * 0.2; g.strokeStyle = C.ink; g.strokeText(text, 0, -s * 0.1); g.fillStyle = '#fff'; g.fillText(text, 0, -s * 0.1);
    g.restore();
  }

  /** Rastro (cometa) ao longo de uma lista de pontos {x,y}: fino atrás, grosso na frente. */
  function trail(g, pts, w, col, alpha) {
    if (pts.length < 2) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.strokeStyle = col;
    for (let i = 1; i < pts.length; i++) {
      const k = i / (pts.length - 1), al = clamp(alpha, 0, 1) * k * 0.7;
      g.beginPath(); g.moveTo(pts[i - 1].x, pts[i - 1].y); g.lineTo(pts[i].x, pts[i].y);
      g.globalAlpha = al * 0.35; g.lineWidth = Math.max(1, w * k * 2.4); g.stroke(); // brilho (no lugar da sombra, bem mais leve)
      g.globalAlpha = al; g.lineWidth = Math.max(0.5, w * k); g.stroke();
    }
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // ATAQUE — "Sharp Guitar": JOHN arma a guitarra, avança e a descarrega em arco sobre o alvo
  // ---------------------------------------------------------------------------
  const dirOf = (a, t) => {
    const dx = t.cx - a.cx, dy = t.cy - a.cy, d = Math.hypot(dx, dy) || 1;
    return { d, ux: dx / d, uy: dy / d, ang: Math.atan2(dy, dx) };
  };

  const guitarLen = (a, T) => sizeOn(T); // tamanho final (no alvo); na mão: sizeIn(a)
  /** lado do giro: o arco passa por cima (guitarra levantada atrás da cabeça) e ângulo da guitarra levantada */
  const raisedPose = (ang) => { const sgn = Math.sin(ang - 1.25) <= Math.sin(ang + 1.25) ? 1 : -1; return { sgn, raised: ang - sgn * 1.95 }; }; // v1.8.1: mais em pé (fica sobre a carta do JOHN)

  /**
   * Guitarra levantada que caiba na tela (v1.8.1): na carta da ponta, a pose "atrás da cabeça" jogava o corpo para fora
   * da janela; gira em direção à vertical até a ponta do corpo ficar dentro (só para a carta do canto).
   */
  function fitRaised(a, L, ang, sgn, swing) {
    const hand = pt(a, ANCH.hand), W = state.w || global.innerWidth || 1e4, m = 6;
    const out = (q) => { let o = 0; for (const u of [0.85, 1]) for (const v of [-0.27, 0.27]) { const p = guitarPoint(hand.x, hand.y, L, q, HOLD, u, v); o = Math.max(o, m - p.x, p.x - (W - m), m - p.y); } return o; };
    let best = ang;
    for (let i = 0; i < 12 && out(best - sgn * (swing || 0)) > 0; i++) best += sgn * 0.08;
    return best;
  }

  /** Corte em crescente com faíscas na ponta (a "guitarrada" cortando o alvo). */
  function slashCut(r, mid, o) {
    o = o || {};
    const R = r.h * (o.big ? 0.5 : 0.4), col = o.col || C.violet, sparks = []; // v1.8.1: o corte cruza a carta sem invadir as vizinhas
    let tip = null;
    return addItem({
      dur: 0.5,
      update(dt) {
        if (tip && this.t < 0.28) for (let i = 0; i < 4; i++) sparks.push({ x: tip.x, y: tip.y, vx: rand(-120, 120), vy: rand(-160, 40), age: 0, life: rand(0.25, 0.55), s: rand(2, 5) });
        for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; p.age += dt; p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.age > p.life) sparks.splice(i, 1); }
      },
      draw(g) {
        const k = this.t / 0.5, al = 1 - clamp((k - 0.7) / 0.3, 0, 1);
        for (let j = 2; j >= 0; j--) tip = slashArc(g, r.cx, r.cy, R, mid, 0.85, Math.max(0, k - j * 0.05), al * (j ? 0.25 / j : 1), col) || tip; // rastro + corte
        g.globalCompositeOperation = 'lighter'; g.fillStyle = '#fff';
        for (const p of sparks) { g.globalAlpha = 1 - p.age / p.life; g.fillRect(p.x, p.y, p.s, p.s); }
      }
    });
  }

  /** Carga de energia convergindo na guitarra (faíscas que entram). */
  function converge(list, cx, cy, scale) {
    for (let i = 0; i < 3; i++) list.push({ a: rand(0, 6.28), r: rand(70, 130) * scale, age: 0, life: rand(0.14, 0.24), cx, cy, col: Math.random() < 0.5 ? C.violet : C.red });
  }

  /**
   * Ataque Sharp Guitar.
   * @param o { damage?: número mostrado no alvo, held?: true se a guitarra já está na mão (após retrieve) }
   * Devolve uma Promise que resolve alguns instantes depois do impacto.
   */
  async function attack(from, to, o) {
    o = o || {};
    const a0 = rectOf(from), T0 = rectOf(to), d0 = dirOf(a0, T0);
    let dmg = o.damage;
    const L = guitarLen(a0, T0), Lh = sizeIn(a0), WIND = 0.36, SWING = 0.2, IMP = WIND + SWING; // L: no alvo; Lh: na mão
    const rp = raisedPose(d0.ang), sgn = rp.sgn;
    const angRaised = fitRaised(a0, Lh, rp.raised, sgn, 0.22), angHit = d0.ang, BODY = 0.78 - HOLD; // BODY: do cabo até o centro do corpo
    const lungeD = clamp(d0.d * 0.36, 28, 170);
    let hand = pt(a0, ANCH.hand), startP = null, startAng = 0, endP = null, ctrl = null, impacted = false, dissolved = false, nextEv = 0;
    const hist = [], sparks = [];
    let resolveImpact, rejectImpact;
    const impact = new Promise((res, rej) => { resolveImpact = res; rejectImpact = rej; });

    SFX.swing();
    if (a0.el && !state.reduceMotion) {
      const ux = d0.ux, uy = d0.uy, D = 1250, off = (s) => s / (D / 1000);
      animate(a0.el, [
        { translate: '0px 0px', scale: '1', rotate: '0deg', offset: 0, easing: 'ease-out' },
        { translate: -ux * 16 + 'px ' + -uy * 16 + 'px', scale: '1.03 .96', rotate: -3 * sgn + 'deg', offset: off(WIND - 0.04), easing: 'cubic-bezier(.6,0,.95,.5)' },
        { translate: ux * lungeD + 'px ' + uy * lungeD + 'px', scale: '1.08', rotate: 2 * sgn + 'deg', offset: off(IMP), easing: 'linear' },
        { translate: ux * lungeD + 'px ' + uy * lungeD + 'px', scale: '1.08', rotate: 2 * sgn + 'deg', offset: off(IMP + 0.14), easing: 'ease-in-out' },
        { translate: '0px 0px', scale: '1', rotate: '0deg', offset: 1 }
      ], { duration: D, easing: 'linear' });
    }

    const onImpact = () => {
      impacted = true;
      try {
        if (o.onImpact) {
          dmg = o.onImpact();
          if (!(dmg > 0)) return;
        }
        const r = rectOf(to), sc = o.scale || 1, R = r.h;
        SFX.smash(sc);
        slashCut(r, d0.ang + (sgn - 1) * 1.5708, { col: C.violet, big: true });
        setTimeout(() => slashCut(rectOf(to), d0.ang + (sgn - 1) * 1.5708 + 1.5708, { col: C.red, big: true }), 90); // o segundo corte forma o "X"
        impactBurst(r, { col: C.violet, core: C.fire, scale: 1.15 * sc });
        stringWhips(r.cx, r.cy, R * 0.42, 6);
        shake(r.el, 11 * sc, 360);
        hitFlash(r.el, C.violet, 320);
        screenFlash('rgba(123,44,255,.15)', 1, 240);
        if (r.el && !state.reduceMotion) animate(r.el, [{ translate: '0px 0px', scale: '1' }, { translate: d0.ux * 10 + 'px ' + d0.uy * 10 + 'px', scale: '.97', offset: 0.2 }, { translate: '0px 0px', scale: '1' }], { duration: 360, easing: 'ease-out' });
        if (dmg != null) floatText(r, '-' + dmg, { color: '#fff', glow: C.purple, stroke: C.ink, size: 60, rise: 90, dy: -r.h * 0.06, dur: 1400 });
      } catch (error) {
        rejectImpact(error);
      } finally {
        resolveImpact();
      }
    };

    addItem({
      z: 3,
      dur: IMP + 0.58,
      onEnd: resolveImpact,
      update(dt) {
        const t = this.t;
        if (t < WIND && t > 0.1) { const gp = guitarPoint(hand.x, hand.y, Lh, angRaised, HOLD, 0.75, 0); converge(sparks, gp.x, gp.y, Lh / 150); }
        for (let i = sparks.length - 1; i >= 0; i--) { sparks[i].age += dt; if (sparks[i].age > sparks[i].life) sparks.splice(i, 1); }
        if (!nextEv && t >= WIND) { nextEv = 1; ghosts(from, 650, C.purple); }
        if (!impacted && t >= IMP) onImpact();
      },
      draw(g) {
        const t = this.t, rA = rectOf(from), rT = rectOf(to);
        hand = pt(rA, ANCH.hand);
        let x, y, ang, alpha = 1, scale = 1, glow = 0, strum = 0, Lc = Lh;
        if (t < WIND) { // materializa na mão e levanta, juntando energia
          const m = clamp(t / 0.16, 0, 1), w = clamp((t - 0.12) / (WIND - 0.12), 0, 1), e = easeOut(w);
          scale = o.held ? 1 : 0.35 + 0.65 * easeOutBack(m); alpha = o.held ? 1 : clamp(t / 0.08, 0, 1);
          x = hand.x - d0.ux * 14 * e; y = hand.y - d0.uy * 14 * e;
          ang = lerp(angRaised + sgn * 0.7, angRaised - sgn * 0.22, e);
          glow = 8 + 20 * w;
          startP = { x, y }; startAng = ang;
          endP = { x: rT.cx - d0.ux * L * BODY, y: rT.cy - d0.uy * L * BODY };
          const dd = Math.hypot(endP.x - startP.x, endP.y - startP.y);
          ctrl = { x: (startP.x + endP.x) / 2 + d0.uy * dd * 0.28 * -sgn, y: (startP.y + endP.y) / 2 - d0.ux * dd * 0.28 * -sgn - dd * 0.12 };
        } else if (t < IMP) { // giro: acelera até bater
          const k = clamp((t - WIND) / SWING, 0, 1), kk = Math.pow(k, 1.6);
          endP = { x: rT.cx - d0.ux * L * BODY, y: rT.cy - d0.uy * L * BODY };
          const p = bez(startP, ctrl, endP, kk);
          x = p.x; y = p.y; ang = lerp(startAng, angHit, kk); glow = 28; scale = 1; Lc = lerp(Lh, L, kk);
          hist.push({ x, y, ang, L: Lc }); if (hist.length > 7) hist.shift();
        } else { // impacto: recua, vibra e se desfaz em notas
          const k = clamp((t - IMP) / 0.16, 0, 1), sp = Math.sin(Math.PI * k), dis = clamp((t - IMP - 0.2) / 0.36, 0, 1);
          endP = { x: rT.cx - d0.ux * L * BODY, y: rT.cy - d0.uy * L * BODY };
          x = endP.x - d0.ux * 12 * sp; y = endP.y - d0.uy * 12 * sp; ang = angHit + sgn * 0.12 * sp;
          strum = 1 - k; glow = 28 * (1 - dis); alpha = 1 - dis; scale = 1 - 0.1 * dis; Lc = L;
          if (dis > 0 && !dissolved) { dissolved = true; const bp = guitarPoint(x, y, L, ang, HOLD, 0.78, 0); noteBurst(bp.x, bp.y, 5, null, { min: 60, max: 220, gravity: 160 }); addItem(particleSystem(burst(bp.x, bp.y, 16, { min: 60, max: 260, drag: 0.93, lifeMin: 0.4, lifeMax: 0.9, sizeMin: 3, sizeMax: 7, colors: [C.gold, C.cream, C.violet], shapes: ['spark', 'star'] }), { dur: 1 })); }
        }
        // rastro (cópias esmaecidas) durante o giro
        if (t >= WIND && t < IMP + 0.02) for (let i = 0; i < hist.length - 1; i++) drawGuitar(g, hist[i].x, hist[i].y, hist[i].L, hist[i].ang, { pivot: HOLD, alpha: 0.2 * (i / hist.length) });
        g.globalCompositeOperation = 'lighter';
        for (const s of sparks) { const k = s.age / s.life, rr = s.r * (1 - k); g.globalAlpha = k; g.fillStyle = s.col; g.beginPath(); g.arc(s.cx + Math.cos(s.a) * rr, s.cy + Math.sin(s.a) * rr, 2.6, 0, TAU); g.fill(); }
        if (alpha > 0.01) drawGuitar(g, x, y, Lc * scale, ang, { pivot: HOLD, alpha, glow: glow * Lc / 140, glowCol: t < WIND ? C.violet : C.red, strum, time: t });
      }
    });
    await impact;
    await wait(dmg != null ? 950 : 500);
  }

  // ---------------------------------------------------------------------------
  // REBELDE — JOHN arremessa a guitarra e a crava no inimigo
  //   · 30 de dano a cada turno consecutivo  → handle.tick()
  //   · o inimigo cravado ataca com -65%     → handle.weaken()
  //   · JOHN pega a guitarra e ataca         → handle.retrieve()
  // ---------------------------------------------------------------------------
  const marks = new Set();

  function spawnMark(from, to, o) {
    const r0 = rectOf(to);
    const st = {
      wa: o.wa == null ? 0.55 : o.wa, wv: 0, strum: 1, flare: 1, pop: 0, popFlash: 0,
      closing: false, closeAt: 0, closeDur: 0.35, hideGuitar: false,
      skullAt: -9, arcT: 0.6, arcs: [], notes: [], noteT: 0.9, embers: [], emberT: 0,
      cracks: makeCracks(8, r0.w * 0.34), badge: o.badge || '-65%', seed: rand(0, 100), L0: o.L || sizeOn(r0), w0: r0.w || 1,
      dir: o.dir || stuckDir(r0)
    };
    const handle = { target: to, source: from, active: true };
    // os raios caem dentro da carta (pontos até 0,32 da largura e 0,36 da altura a partir do centro)
    const newArc = (big, dx, dy, delay) => ({ u: rand(0.55, 0.95), v: rand(-0.06, 0.06), dx: dx == null ? rand(-0.32, 0.32) : dx, dy: dy == null ? rand(-0.36, 0.36) : dy, age: -(delay || 0), life: big ? 0.34 : rand(0.14, 0.26), big });

    const item = {
      z: 2,
      dur: Infinity,
      update(dt) {
        const t = this.t;
        st.wv += (-820 * st.wa - 5.2 * st.wv) * dt; st.wa += st.wv * dt; // a guitarra balança presa na carta
        st.strum = Math.max(0, st.strum - dt * 1.4); st.flare = Math.max(0, st.flare - dt * 1.6);
        st.pop = Math.max(0, st.pop - dt * 2.8); st.popFlash = Math.max(0, st.popFlash - dt * 2.2);
        if (st.closing && t - st.closeAt >= st.closeDur) { this.dead = true; return; }
        if (!st.closing) {
          st.arcT -= dt; if (st.arcT <= 0) { st.arcT = rand(0.6, 1.4); st.arcs.push(newArc(false)); }
          st.noteT -= dt; if (st.noteT <= 0) { st.noteT = rand(0.9, 1.6); st.notes.push({ u: rand(0.55, 0.9), v: rand(-0.1, 0.1), age: 0, life: 1.3, sway: rand(0, 6.28), kind: Math.random() < 0.5 ? 1 : 2, col: pick([C.violet, C.silver, C.gold]) }); }
          st.emberT -= dt; if (st.emberT <= 0) { st.emberT = rand(0.12, 0.28); const r = rectOf(to), tp = stuckTip(r, st.dir); st.embers.push({ x: tp.x + rand(-10, 10), y: tp.y + rand(-6, 6), vx: rand(-14, 14), vy: rand(-60, -28), age: 0, life: rand(0.6, 1.1), col: Math.random() < 0.6 ? C.red : C.violet }); }
        }
        for (let i = st.arcs.length - 1; i >= 0; i--) { st.arcs[i].age += dt; if (st.arcs[i].age > st.arcs[i].life) st.arcs.splice(i, 1); }
        for (let i = st.notes.length - 1; i >= 0; i--) { st.notes[i].age += dt; if (st.notes[i].age > st.notes[i].life) st.notes.splice(i, 1); }
        for (let i = st.embers.length - 1; i >= 0; i--) { const e = st.embers[i]; e.age += dt; e.x += e.vx * dt; e.y += e.vy * dt; if (e.age > e.life) st.embers.splice(i, 1); }
      },
      draw(g) {
        const t = this.t, r = rectOf(to);
        if (!r.w || (r.el && !r.el.isConnected)) return;
        const fade = st.closing ? 1 - clamp((t - st.closeAt) / st.closeDur, 0, 1) : clamp(t / 0.2, 0, 1);
        if (fade <= 0) return;
        const L = st.L0 * (r.w / st.w0), tip = stuckTip(r, st.dir), ang = stuckAng(STUCK_ANG + st.wa + 0.014 * Math.sin(t * 2.1 + st.seed), st.dir);
        const pul = 0.5 + 0.5 * Math.sin(t * 3.1 + st.seed);

        // v1.8.1: tudo o que fica na carta do alvo passa por trás das cartas da frente (perspectiva da arena)
        g.save();
        behindFront(g, r);

        // aura roxa/vermelha no contorno da carta (silhueta da moldura, sem a faixa de vida)
        g.save();
        cardPath(g, r, 2);
        const gr = g.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h); gr.addColorStop(0, C.violet); gr.addColorStop(0.5, C.purple); gr.addColorStop(1, C.red);
        const aA = fade * (0.3 + 0.18 * pul + 0.5 * st.flare), lk = clamp(r.w / 150, 0.6, 1.2);
        g.globalCompositeOperation = 'lighter'; g.strokeStyle = gr; g.lineJoin = 'round';
        g.globalAlpha = clamp(aA * 0.14, 0, 1); g.lineWidth = (16 + 12 * st.flare) * lk; g.stroke(); // brilho em camadas (sem shadowBlur: roda todo quadro enquanto a guitarra está cravada)
        g.globalAlpha = clamp(aA * 0.28, 0, 1); g.lineWidth = (8 + 5 * st.flare) * lk; g.stroke();
        g.globalAlpha = clamp(aA, 0, 1); g.lineWidth = 2.2; g.stroke();
        g.restore();

        // buraco, rachaduras e brasas ficam dentro da carta
        g.save();
        cardPath(g, r, 0); g.clip();
        g.save(); g.translate(tip.x, tip.y); g.rotate(ang); g.globalAlpha = fade; g.fillStyle = C.ink;
        g.beginPath(); g.ellipse(0, 0, L * 0.035, L * 0.075, 0, 0, TAU); g.fill(); g.restore();
        drawCracks(g, tip.x, tip.y, st.cracks, easeOut(clamp(t / 0.22, 0, 1)), fade, 0.5 + 0.5 * Math.sin(t * 4 + st.seed) + st.flare);
        g.restore();

        // brasas subindo das rachaduras
        g.globalCompositeOperation = 'lighter';
        for (const e of st.embers) { const k = e.age / e.life; g.globalAlpha = (1 - k) * fade; g.fillStyle = e.col; g.beginPath(); g.arc(e.x, e.y, 2.2 * (1 - k * 0.6), 0, TAU); g.fill(); }

        // arcos elétricos da guitarra para a carta
        for (const a of st.arcs) {
          if (a.age < 0) continue;
          const k = a.age / a.life, p0 = guitarPoint(tip.x, tip.y, L, ang, CUT, a.u, a.v), p1 = { x: r.x + r.w * (0.5 + a.dx), y: r.y + r.h * (0.5 + a.dy) };
          drawBolt(g, boltPts(p0.x, p0.y, p1.x, p1.y, L * 0.07), a.big ? 2.6 : 1.7, (1 - k) * fade * (0.6 + 0.4 * Math.random()), a.big || Math.random() < 0.7 ? C.violet : C.red);
          if (a.big) flare(g, p1.x, p1.y, L * 0.22, (1 - k) * fade, C.violet, 0);
        }

        // a guitarra
        if (!st.hideGuitar) drawGuitar(g, tip.x, tip.y, L, ang, { pivot: CUT, cut: CUT, alpha: fade, glow: (6 + 8 * pul + 18 * st.flare) * clamp(L / 140, 0.5, 1), glowCol: st.flare > 0.25 ? C.violet : C.red, strum: st.strum, time: t });

        // notas que sobem da guitarra
        for (const n of st.notes) {
          const k = n.age / n.life, p = guitarPoint(tip.x, tip.y, L, ang, CUT, n.u, n.v);
          g.globalCompositeOperation = 'source-over'; g.globalAlpha = (1 - k) * Math.min(1, k * 6) * fade;
          drawNote(g, p.x + Math.sin(n.sway + k * 5) * 6, p.y - k * L * 0.45, Math.max(4, L * 0.04), Math.sin(n.sway + k * 4) * 0.4, n.col, n.kind);
        }
        g.restore(); // fim do recorte das cartas da frente

        // caveira em chamas (ícone do passivo) pisca a cada turno
        const sk = (t - st.skullAt) / 0.8;
        if (sk >= 0 && sk < 1) {
          const sp = pt(r, { x: 0.32, y: 0.34 }), al = Math.sin(Math.PI * Math.pow(sk, 0.7));
          drawSkull(g, sp.x, sp.y - sk * L * 0.12, L * 0.4 * (0.5 + 0.5 * easeOutBack(clamp(sk / 0.35, 0, 1))), { alpha: al * fade, jaw: 0.6 * Math.abs(Math.sin(sk * 14)), t, fire: 1 });
        }

        // selo "-65%" no ombro da moldura, do lado que nenhuma carta da frente cobre
        const bs = clamp(r.w * 0.14, 12, 26), bp = badgeAt(r, bs, st.dir);
        drawBadge(g, bp.x, bp.y + Math.sin(t * 2.4) * 1.5, bs, st.badge, st.pop, st.popFlash, fade);
      },
      onEnd() { handle.active = false; marks.delete(handle); }
    };
    const done = addItem(item);
    marks.add(handle);

    /** 30 de dano por turno: choque elétrico percorre a carta. opt = { damage: 30 } */
    handle.tick = async (opt) => {
      if (!handle.active) return;
      opt = opt || {};
      const r = rectOf(to), tip = stuckTip(r, st.dir), R = r.h, dmg = opt.damage == null ? 30 : opt.damage;
      SFX.tick();
      st.wv += 7 * (Math.random() < 0.5 ? 1 : -1); st.strum = 1; st.flare = 1; st.skullAt = item.t;
      [[-0.53, -0.53], [0.53, -0.53], [-0.53, 0.53], [0.53, 0.53]].forEach((c, i) => st.arcs.push(newArc(true, c[0], c[1], i * 0.04)));
      shake(r.el, 6, 300); hitFlash(r.el, C.purple, 280); glitch(to, 220, 0.5);
      ring(tip.x, tip.y, R * 0.4, C.violet, 0.45, 5); soundWave(tip.x, tip.y, R * 0.45, C.violet, 0.5, { w: 4 });
      if (opt.number !== false && dmg > 0) floatText(r, '-' + dmg, { color: '#efe0ff', glow: C.purple, stroke: C.ink, size: 50, rise: 80, dy: r.h * 0.06, dur: 1300 });
      await wait(900);
    };

    /** Inimigo cravado ataca (-65%): corda desafinando, selo pulsa, carta murcha. opt = { text } */
    handle.weaken = async (opt) => {
      if (!handle.active) return;
      opt = opt || {};
      const r = rectOf(to), tip = stuckTip(r, st.dir), R = r.h;
      SFX.weaken();
      st.pop = 1; st.popFlash = 1; st.wv += 3.5; st.strum = 0.7;
      ring(tip.x, tip.y, R * 0.45, C.red, 0.55, 5); soundWave(tip.x, tip.y, R * 0.4, C.violet, 0.5, { w: 4 });
      if (r.el && !state.reduceMotion) animate(r.el, [{ filter: 'saturate(1) brightness(1)', scale: '1' }, { filter: 'saturate(.35) brightness(.8)', scale: '.97', offset: 0.3 }, { filter: 'saturate(1) brightness(1)', scale: '1' }], { duration: 520, easing: 'ease-out' });
      floatText(r, opt.text || st.badge, { color: '#ff7088', glow: C.red, stroke: C.ink, size: 44, rise: 70, dy: -r.h * 0.34, dur: 1200 });
      await wait(700);
    };

    /** Desfaz a guitarra sem animação de volta (alvo morreu, fim do efeito…). */
    handle.remove = handle.release = () => {
      if (!handle.active) return done;
      handle.active = false; st.closing = true; st.closeAt = item.t; st.closeDur = 0.25;
      return done;
    };

    /**
     * JOHN pega a guitarra de volta: ela se solta (lascas e estilhaços), voa até a mão e some.
     * opt = { from: carta do JOHN (padrão: a do arremesso), damage: se informado, JOHN já ataca em seguida }
     */
    handle.retrieve = async (opt) => {
      if (!handle.active) return;
      opt = opt || {};
      handle.active = false;
      const src = opt.from || from, aR = rectOf(src), r = rectOf(to), tip = stuckTip(r, st.dir), R = r.h;
      const L = st.L0 * (r.w / st.w0), Lh = sizeIn(aR), ang0 = stuckAng(STUCK_ANG + st.wa, st.dir), chain = opt.damage != null || opt.attack; // volta ao tamanho da mão
      const d1 = dirOf(aR, r), rp = raisedPose(d1.ang), angEnd = rp.raised + rp.sgn * 0.7;
      const YANK = 0.2, BACK = 0.42, END = YANK + BACK;
      SFX.retrieve();
      st.hideGuitar = true; st.closing = true; st.closeAt = item.t; st.closeDur = 0.3;
      const bs = clamp(r.w * 0.14, 12, 26), bp = badgeAt(r, bs, st.dir);
      addItem(particleSystem(burst(bp.x, bp.y, 12, { min: 80, max: 300, gravity: 500, lifeMin: 0.3, lifeMax: 0.7, sizeMin: 3, sizeMax: 7, colors: [C.violet, C.silver, C.purple], shapes: ['shard', 'chip'] }), { dur: 1 }));
      addItem(particleSystem(burst(tip.x, tip.y, 18, { min: 90, max: 340, gravity: 420, lifeMin: 0.3, lifeMax: 0.7, sizeMin: 3, sizeMax: 7, colors: [C.violet, C.red, C.silver, C.cream], shapes: ['chip', 'spark', 'shard'] }), { dur: 1 }));
      shake(r.el, 6, 260); hitFlash(r.el, C.red, 240);
      ring(tip.x, tip.y, R * 0.4, '#fff', 0.35, 4);
      let startC = null, startAng = 0, ctrl = null, caught = false, chained = null;
      const hist = [];
      await addItem({
        z: 3,
        dur: END + (chain ? 0 : 0.2),
        onEnd() { if (chain) chained = attack(src, to, { damage: opt.damage, held: true, scale: opt.scale }); }, // o golpe começa no mesmo quadro em que a guitarra chega à mão
        draw(g) {
          const t = this.t, rT = rectOf(to), rA = rectOf(src), tipL = stuckTip(rT, st.dir), hand = pt(rA, ANCH.hand);
          const u = { x: Math.cos(ang0), y: Math.sin(ang0) };
          if (t < YANK) { // a guitarra é puxada para fora, tremendo
            const k = t / YANK, j = easeOut(k);
            const x = tipL.x + u.x * L * 0.2 * j, y = tipL.y + u.y * L * 0.2 * j;
            drawGuitar(g, x, y, L, ang0 + 0.1 * Math.sin(k * 22) * (1 - k), { pivot: CUT, cut: CUT * (1 - j), glow: 16 + 14 * k, glowCol: C.red, strum: 1 - k, time: t });
            startC = guitarPoint(x, y, L, ang0, CUT, CM, 0); startAng = ang0;
            return;
          }
          const e = clamp((t - YANK) / BACK, 0, 1), kk = easeOut(e), Lc = lerp(L, Lh, kk);
          const endC = guitarPoint(hand.x, hand.y, Lh, angEnd, HOLD, CM, 0);
          if (!ctrl) { const dd = Math.hypot(endC.x - startC.x, endC.y - startC.y); ctrl = { x: (startC.x + endC.x) / 2 + d1.uy * dd * 0.2 * -rp.sgn, y: (startC.y + endC.y) / 2 - d1.ux * dd * 0.2 * -rp.sgn - dd * 0.1 }; }
          const c = bez(startC, ctrl, endC, kk);
          let delta = ((angEnd - startAng) * rp.sgn) % TAU; if (delta < 0) delta += TAU;
          const ang = startAng + (delta + TAU) * rp.sgn * kk;
          hist.push({ x: c.x, y: c.y }); if (hist.length > 9) hist.shift();
          trail(g, hist, Lc * 0.08, C.violet, 1 - e * 0.5);
          if (t >= END && !caught) { caught = true; catchFx(hand); }
          const fadeOut = chain ? 1 : 1 - clamp((t - END) / 0.2, 0, 1);
          drawGuitar(g, c.x, c.y, Lc, ang, { pivot: CM, glow: 22 * fadeOut * clamp(Lc / 140, 0.5, 1), glowCol: C.violet, alpha: fadeOut });
        }
      });
      function catchFx(hand) { // pegada: clarão na mão e a carta do JOHN "recebe" a guitarra
        const gp = guitarPoint(hand.x, hand.y, Lh, angEnd, HOLD, 0.6, 0);
        ring(gp.x, gp.y, Lh * 0.5, C.violet, 0.4, 4);
        addItem({ dur: 0.35, draw(g) { flare(g, gp.x, gp.y, Lh * 0.7, 1 - this.t / 0.35, C.violet, this.t * 2); } });
        noteBurst(gp.x, gp.y, 3, null, { min: 60, max: 200, gravity: 120 });
        if (aR.el && !state.reduceMotion) animate(aR.el, [{ scale: '1' }, { scale: '1.06', offset: 0.3 }, { scale: '1' }], { duration: 300, easing: 'ease-out' });
      }
      if (chained) await chained; else await wait(150);
    };

    return handle;
  }

  /**
   * REBELDE: JOHN carrega, arremessa a guitarra girando e a crava no alvo.
   * @param o { damage?: número mostrado ao cravar, badge?: texto do selo, onImpact?: recebe o controle da guitarra ao cravar }
   * @returns Promise<handle> — handle = { target, active, tick(), weaken(), retrieve(), remove() }
   */
  async function rebelde(from, to, o) {
    o = o || {};
    const a0 = rectOf(from), T0 = rectOf(to), d0 = dirOf(a0, T0), rp = raisedPose(d0.ang), sgn = rp.sgn;
    const L = guitarLen(a0, T0), Lh = sizeIn(a0), angRaised = fitRaised(a0, Lh, rp.raised, sgn, 0.3), CHARGE = 0.62, FLY = clamp(d0.d / 1700, 0.3, 0.46), LAND = CHARGE + FLY, OFF0 = 0.55; // L: cravada no alvo; Lh: na mão
    const dir = stuckDir(T0), angLand = stuckAng(STUCK_ANG + OFF0, dir); // o corpo aponta para o lado livre da carta do alvo
    let hand = pt(a0, ANCH.hand), launched = false, landed = false, startC = null, startAng = 0, ctrl = null, last = null, handle = null;
    const hist = [], sparks = [];
    let resolveLand, rejectLand;
    const landP = new Promise((res, rej) => { resolveLand = res; rejectLand = rej; });

    SFX.charge();
    floatText({ cx: a0.cx, cy: (a0.box ? a0.box.y + a0.box.h : a0.y + a0.h) + 12 }, 'REBELDE', { size: 30, color: '#ff4a62', glow: C.purple, stroke: C.ink, rise: -34, dur: 1300 }); // abaixo da carta (a caveira ocupa o alto)
    if (a0.el && !state.reduceMotion) {
      const ux = d0.ux, uy = d0.uy, D = 1500, off = (s) => s / (D / 1000);
      animate(a0.el, [
        { translate: '0px 0px', scale: '1', rotate: '0deg', offset: 0, easing: 'ease-out' },
        { translate: -ux * 18 + 'px ' + -uy * 18 + 'px', scale: '1.04 .96', rotate: -4 * sgn + 'deg', offset: off(CHARGE - 0.06), easing: 'cubic-bezier(.5,0,.9,.3)' },
        { translate: ux * 20 + 'px ' + uy * 20 + 'px', scale: '1.07', rotate: 3 * sgn + 'deg', offset: off(CHARGE + 0.1), easing: 'ease-in-out' },
        { translate: '0px 0px', scale: '1', rotate: '0deg', offset: 1 }
      ], { duration: D, easing: 'linear' });
    }

    const land = () => {
      landed = true;
      const r = rectOf(to), tip = stuckTip(r, dir), R = r.h;
      SFX.stick();
      shake(r.el, 9, 340); hitFlash(r.el, C.violet, 300);
      impactBurst({ x: r.x, y: r.y, w: r.w, h: r.h, cx: tip.x, cy: tip.y }, { col: C.violet, core: C.red, scale: 0.85, x: tip.x, y: tip.y });
      stringWhips(tip.x, tip.y, R * 0.32, 5);
      screenFlash('rgba(123,44,255,.12)', 1, 220);
      if (r.el && !state.reduceMotion) animate(r.el, [{ translate: '0px 0px' }, { translate: d0.ux * 9 + 'px ' + d0.uy * 9 + 'px', offset: 0.2 }, { translate: '0px 0px' }], { duration: 340, easing: 'ease-out' });
      if (o.damage != null) floatText(r, '-' + o.damage, { color: '#fff', glow: C.purple, stroke: C.ink, size: 54, rise: 85, dy: -r.h * 0.08, dur: 1300 });
      handle = spawnMark(from, to, { badge: o.badge, L, wa: OFF0, dir });
      try {
        o.onImpact?.(handle);
        resolveLand(handle);
      } catch (error) {
        handle.remove();
        rejectLand(error);
      }
    };

    addItem({
      z: 3,
      dur: LAND + 0.02,
      onEnd: () => resolveLand(null),
      update(dt) {
        const t = this.t;
        if (t < CHARGE && t > 0.1) { const gp = guitarPoint(hand.x, hand.y, Lh, angRaised, HOLD, 0.75, 0); converge(sparks, gp.x, gp.y, Lh / 150); }
        for (let i = sparks.length - 1; i >= 0; i--) { sparks[i].age += dt; if (sparks[i].age > sparks[i].life) sparks.splice(i, 1); }
        if (!launched && t >= CHARGE) {
          launched = true; SFX.throwFly(FLY);
          if (last) { ring(last.x, last.y, Lh * 0.55, C.red, 0.3, 4); soundWave(last.x, last.y, Lh * 0.7, C.red, 0.4, { w: 4 }); }
        }
        if (!landed && t >= LAND) land();
      },
      draw(g) {
        const t = this.t, rA = rectOf(from), rT = rectOf(to);
        hand = pt(rA, ANCH.hand);
        if (t < CHARGE) { // materializa na mão, levanta e treme de tanta carga
          const m = clamp(t / 0.16, 0, 1), w = clamp((t - 0.12) / (CHARGE - 0.12), 0, 1), e = easeOut(w), trem = w > 0.5 ? (w - 0.5) * 2 : 0;
          const x = hand.x - d0.ux * 14 * e + (Math.random() - 0.5) * 3 * trem, y = hand.y - d0.uy * 14 * e + (Math.random() - 0.5) * 3 * trem;
          const ang = lerp(angRaised + sgn * 0.7, angRaised - sgn * 0.3, e) + (Math.random() - 0.5) * 0.05 * trem;
          last = { x, y, ang };
          const sk = clamp((t - 0.1) / 0.3, 0, 1) * (1 - clamp((t - CHARGE) / 0.18, 0, 1)); // caveira em chamas sobre a carta
          if (sk > 0.01) { const sp = pt(rA, { x: 0.5, y: -0.1 }); drawSkull(g, sp.x, sp.y, rA.w * 0.34 * (0.55 + 0.45 * easeOutBack(clamp((t - 0.1) / 0.3, 0, 1))), { alpha: sk * 0.95, jaw: 0.15 + 0.35 * Math.abs(Math.sin(t * 13)), t, fire: 1 }); }
          g.globalCompositeOperation = 'lighter';
          for (const s of sparks) { const k = s.age / s.life, rr = s.r * (1 - k); g.globalAlpha = k; g.fillStyle = s.col; g.beginPath(); g.arc(s.cx + Math.cos(s.a) * rr, s.cy + Math.sin(s.a) * rr, 2.6, 0, TAU); g.fill(); }
          drawGuitar(g, x, y, Lh * (0.35 + 0.65 * easeOutBack(m)), ang, { pivot: HOLD, alpha: clamp(t / 0.08, 0, 1), glow: (8 + 28 * w) * clamp(Lh / 140, 0.5, 1), glowCol: w > 0.55 ? C.red : C.violet, strum: w * 0.8, time: t });
          return;
        }
        // voo: gira em torno do centro até a ponta (paleta) entrar na carta
        const e = clamp((t - CHARGE) / FLY, 0, 1), kk = Math.pow(e, 1.25);
        if (!startC) {
          startAng = last ? last.ang : angRaised;
          startC = guitarPoint(last ? last.x : hand.x, last ? last.y : hand.y, Lh, startAng, HOLD, CM, 0);
        }
        const tipE = stuckTip(rT, dir), endC = guitarPoint(tipE.x, tipE.y, L, angLand, CUT, CM, 0);
        if (!ctrl) { const dd = Math.hypot(endC.x - startC.x, endC.y - startC.y); ctrl = { x: (startC.x + endC.x) / 2 + d0.uy * dd * 0.14 * -sgn, y: (startC.y + endC.y) / 2 - d0.ux * dd * 0.14 * -sgn - dd * 0.08 }; }
        const c = bez(startC, ctrl, endC, kk);
        let delta = ((angLand - startAng) * sgn) % TAU; if (delta < 0) delta += TAU;
        const ang = startAng + (delta + TAU) * sgn * easeOut(e);
        const Lc = lerp(Lh, L, kk); // o tamanho passa da mão do JOHN para a carta do alvo
        hist.push({ x: c.x, y: c.y }); if (hist.length > 11) hist.shift();
        trail(g, hist, Lc * 0.1, C.violet, 1); trail(g, hist.slice(-6), Lc * 0.05, C.red, 1);
        drawGuitar(g, c.x, c.y, Lc, ang, { pivot: CM, glow: 26 * clamp(Lc / 140, 0.5, 1), glowCol: C.red, cut: CUT * clamp((e - 0.84) / 0.16, 0, 1) });
      }
    });

    await landP;
    await wait(450);
    return handle;
  }

  // ---------------------------------------------------------------------------
  // DANO — JOHN apanha: estalo distorcido, glitch de canais, cordas arrebentando e rachaduras vermelhas
  // ---------------------------------------------------------------------------
  const sameTarget = (a, b) => { const ea = rectOf(a).el, eb = rectOf(b).el; return !!ea && ea === eb; };

  /** Rachadura em zigue-zague de canto a canto (aparece e some). */
  function crackFlash(r, col, dur) {
    const lines = [];
    for (let i = 0; i < 3; i++) {
      const x0 = r.x + r.w * rand(0.1, 0.9), y0 = r.y + r.h * rand(0.0, 0.2), x1 = r.x + r.w * rand(0.1, 0.9), y1 = r.y + r.h * rand(0.8, 1.0);
      lines.push(boltPts(x0, y0, x1, y1, r.w * 0.08, 9));
    }
    return addItem({
      dur,
      draw(g) {
        const k = this.t / dur;
        cardPath(g, r, 0); g.clip(); // as rachaduras ficam dentro da carta
        for (const l of lines) drawBolt(g, l, 1.8, (1 - k) * (k < 0.15 ? 1 : 0.8), col);
      }
    });
  }

  /**
   * Dano recebido (qualquer carta, mas pensado no JOHN).
   * @param o { scale: 0.3–1.5 (padrão: calculado pelo valor) }
   */
  async function damage(target, amount, o) {
    o = o || {};
    const r = rectOf(target), R = r.h;
    const sc = o.scale || (amount != null ? clamp(amount / 120, 0.4, 1.4) : 0.8);
    SFX.hit(sc);
    hitFlash(r.el, C.red, 280);
    shake(r.el, 7 + 7 * sc, 360);
    glitch(target, 260, sc);
    impactBurst(r, { col: C.red, core: C.violet, scale: 0.65 * sc + 0.1 });
    stringWhips(r.cx, r.cy, R * 0.36 * sc, 5);
    crackFlash(r, C.red, 0.35);
    if (sc >= 0.9) screenFlash('rgba(255,40,70,.14)', 1, 200);
    if (amount != null && o.number !== false) floatText(r, '-' + amount, { color: '#fff', glow: C.red, stroke: C.ink, size: 52, rise: 80, dy: -r.h * 0.08, dur: 1200 });
    await wait(amount != null ? 800 : 450);
  }

  // ---------------------------------------------------------------------------
  // MORTE — o amplificador estoura, o fogo sobe pela carta, a caveira ruge e os morcegos fogem
  // ---------------------------------------------------------------------------
  /**
   * @param o { hide: false mantém a carta visível no final (padrão: some) }
   * Guitarras cravadas nesta carta são removidas automaticamente.
   */
  async function death(target, o) {
    o = o || {};
    // v1.8.1: a linha de queima corre no botão inteiro (B: carta + faixa de vida, o clip-path do elemento);
    // fuligem e chamas ficam dentro da silhueta da carta; caveira e morcegos usam a moldura (r0).
    const r0 = rectOf(target), el = r0.el, B = r0.box || r0, W = B.w, H = B.h;
    marks.forEach((h) => { if (h.active && sameTarget(h.target, target)) h.remove(); });
    SFX.death();
    const DUR = 3.4, B0 = 0.3, B1 = 1.85, N = 17;
    const edge = new Array(N).fill(100);            // linha de queima (% da altura) em cada coluna
    const embers = [], smoke = [], bats = [];
    let batsFired = false, screamed = false;

    if (el && !state.reduceMotion) {
      animate(el, [
        { filter: 'brightness(1)', offset: 0 },
        { filter: 'brightness(1.8) saturate(1.5)', offset: 0.03 },
        { filter: 'brightness(.6)', offset: 0.06 },
        { filter: 'brightness(1.5) saturate(1.4)', offset: 0.09 },
        { filter: 'brightness(.8) saturate(.75)', offset: 0.16 },
        { filter: 'brightness(.7) saturate(.6)', offset: 0.9 },
        { filter: 'brightness(.7) saturate(.6)', offset: 1 }
      ], { duration: DUR * 1000, easing: 'linear' });
    }
    shake(el, 11, 480);
    glitch(target, 380, 1.5);
    screenFlash('rgba(255,40,70,.16)', 1, 260);
    crackFlash(r0, C.red, 0.4);

    const progAt = (t) => { const u = clamp((t - B0) / (B1 - B0), 0, 1); return lerp(u, u * u * (3 - 2 * u), 0.4); }; // quanto da carta já queimou (0–1)
    const burnY = (i, t) => { // linha de queima da coluna i no instante t (em % da altura da carta)
      const prog = progAt(t), base = 100 - prog * 108;
      const n = (Math.sin(i * 2.3 + t * 17) + Math.sin(i * 5.1 - t * 11)) * 2.4 * Math.min(1, prog * 6);
      return base + n;
    };
    const lineAt = (x, t) => { // y (px de tela) da linha de queima na posição x
      const u = clamp((x - B.x) / W, 0, 1) * (N - 1), i0 = Math.floor(u), i1 = Math.min(N - 1, i0 + 1), f = u - i0;
      return B.y + (H * lerp(edge[i0], edge[i1], f)) / 100;
    };
    const ribbon = { x: B.x + B.w * 0.2, w: B.w * 0.66 }; // faixa de vida embaixo da moldura
    const burnSpan = () => { // de onde a onde a linha de queima cruza a carta (silhueta da moldura ou a faixa de vida)
      const y = lineAt(r0.cx);
      if (y > r0.y + r0.h * 0.97) return [ribbon.x, ribbon.x + ribbon.w];
      const sp = spanAt(r0, clamp(y, r0.y + 1, r0.y + r0.h - 1));
      return sp[1] - sp[0] > 4 ? sp : [r0.cx - 2, r0.cx + 2];
    };

    await addItem({
      dur: DUR,
      update(dt) {
        const t = this.t, prog = progAt(t);
        for (let i = 0; i < N; i++) edge[i] = burnY(i, t);
        if (el) {
          let pts = '0 0,100% 0';
          for (let i = N - 1; i >= 0; i--) pts += ',' + ((100 * i) / (N - 1)).toFixed(1) + '% ' + clamp(edge[i], -12, 100).toFixed(1) + '%';
          el.style.clipPath = t >= DUR - 0.001 ? 'none' : 'polygon(' + pts + ')';
        }
        if (t > B0 && prog < 1) { // brasas e fumaça saem da linha de queima
          const sp = burnSpan();
          for (let k = 0; k < 3; k++) { const x = lerp(sp[0], sp[1], Math.random()); embers.push({ x, y: lineAt(x, t) - 4, vx: rand(-30, 30), vy: rand(-170, -60), age: 0, life: rand(0.6, 1.3), s: rand(1.6, 3.6), col: pick([C.fire, C.ember, C.red, C.violet]) }); }
          if (Math.random() < 0.5) { const x = lerp(sp[0], sp[1], Math.random()); smoke.push({ x, y: lineAt(x, t) - 10, vx: rand(-12, 12), vy: rand(-55, -25), age: 0, life: rand(1.0, 1.6), s: rand(14, 28) }); }
        }
        for (let i = embers.length - 1; i >= 0; i--) { const e = embers[i]; e.age += dt; e.x += e.vx * dt + Math.sin(e.age * 9 + e.s) * 0.6; e.y += e.vy * dt; e.vy += 40 * dt; if (e.age > e.life) embers.splice(i, 1); }
        for (let i = smoke.length - 1; i >= 0; i--) { const s = smoke[i]; s.age += dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.age > s.life) smoke.splice(i, 1); }
        for (let i = bats.length - 1; i >= 0; i--) { const b = bats[i]; b.age += dt; b.vy -= 26 * dt; b.x += (b.vx + Math.sin(b.age * 6 + b.ph) * 60) * dt; b.y += b.vy * dt; if (b.age > b.life) bats.splice(i, 1); }
        if (!batsFired && t >= 1.0) { // morcegos saem de dentro da carta
          batsFired = true;
          for (let i = 0; i < 12; i++) { const a = -Math.PI / 2 + rand(-1.5, 1.5), sp = rand(150, 330); bats.push({ x: r0.cx + rand(-0.25, 0.25) * r0.w, y: r0.cy + rand(-0.2, 0.2) * r0.h, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: -i * 0.05, life: rand(1.5, 2.2), s: rand(0.07, 0.12) * Math.max(r0.w, 110), ph: rand(0, 6.28), fr: rand(13, 18) }); }
        }
        if (!screamed && t >= 2.05) { // o grito (junto do bumbo do som): clarão, explosão e onda de choque
          screamed = true;
          const sy = r0.cy - r0.h * 0.22;
          soundWave(r0.cx, sy, r0.h * 1.1, C.red, 0.85, { w: 8 });
          impactBurst(r0, { col: C.red, core: C.violet, scale: 0.9, y: sy });
          screenFlash('rgba(255,60,70,.22)', 1, 340);
        }
      },
      draw(g) {
        const t = this.t, prog = progAt(t);
        // faixa de fuligem e brilho logo acima da linha de queima
        if (t > B0 && prog < 1) {
          const band = r0.h * 0.1, pts = [];
          for (let i = 0; i < N; i++) pts.push([B.x + (W * i) / (N - 1), B.y + (H * edge[i]) / 100]);
          g.save();
          cardPath(g, r0, 1); g.rect(ribbon.x, r0.y + r0.h * 0.9, ribbon.w, B.y + B.h - (r0.y + r0.h * 0.9)); g.clip(); // silhueta + faixa de vida
          for (let pass = 0; pass < 2; pass++) {
            g.beginPath();
            pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1] - (pass ? 0 : band)) : g.moveTo(p[0], p[1] - (pass ? 0 : band))));
            for (let i = N - 1; i >= 0; i--) g.lineTo(pts[i][0], pts[i][1] + (pass ? band * 0.9 : 0) - (pass ? 0 : 0));
            g.closePath();
            const top = Math.min.apply(null, pts.map((p) => p[1])) - band, bot = Math.max.apply(null, pts.map((p) => p[1])) + band;
            const gr = g.createLinearGradient(0, top, 0, bot);
            if (!pass) { gr.addColorStop(0, 'rgba(10,4,16,0)'); gr.addColorStop(1, 'rgba(255,120,30,.6)'); g.globalCompositeOperation = 'source-over'; }
            else { gr.addColorStop(0, 'rgba(255,200,80,.7)'); gr.addColorStop(1, 'rgba(160,40,255,0)'); g.globalCompositeOperation = 'lighter'; }
            g.fillStyle = gr; g.fill();
          }
          g.restore();
          // chamas ao longo da linha
          const nF = 10, sp = burnSpan(), sw = sp[1] - sp[0];
          for (let i = 0; i < nF; i++) {
            const x = sp[0] + (sw * (i + 0.5)) / nF, y = lineAt(x, t), hh = r0.h * (0.14 + 0.08 * Math.sin(t * 8 + i * 1.7)) * (0.6 + 0.4 * Math.min(1, prog * 5)) * (1 - clamp((prog - 0.85) / 0.15, 0, 1));
            flame(g, x, y + 5, (sw / nF) * 1.9, hh, t, i * 1.7, 1);
          }
        }
        // fumaça
        g.globalCompositeOperation = 'source-over';
        for (const s of smoke) {
          const k = s.age / s.life, rad = s.s * (1 + k * 1.2), gr = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, rad);
          gr.addColorStop(0, 'rgba(46,20,80,' + 0.34 * Math.sin(Math.PI * k) + ')'); gr.addColorStop(1, 'rgba(46,20,80,0)');
          g.fillStyle = gr; g.beginPath(); g.arc(s.x, s.y, rad, 0, TAU); g.fill();
        }
        // brasas
        g.globalCompositeOperation = 'lighter';
        for (const e of embers) { const k = e.age / e.life; g.globalAlpha = 1 - k; g.fillStyle = e.col; g.beginPath(); g.arc(e.x, e.y, e.s * (1 - k * 0.5), 0, TAU); g.fill(); }
        g.globalAlpha = 1;
        // a caveira em chamas sobe e ruge; no clímax (2,05 s) a boca está no máximo e ela some
        if (t > 1.1 && t < 2.95) {
          const up = clamp((t - 1.1) / 0.95, 0, 1), fadeIn = clamp((t - 1.1) / 0.5, 0, 1), fadeOut = 1 - clamp((t - 2.05) / 0.85, 0, 1);
          const punch = t >= 2.05 ? 0.16 * Math.exp(-(t - 2.05) * 9) : 0;
          const grow = 0.5 + 0.65 * easeOut(up) + punch;
          const jaw = t < 2.05 ? clamp((t - 1.5) / 0.55, 0, 1) * (0.7 + 0.3 * Math.abs(Math.sin(t * 17))) : clamp(1 - (t - 2.25) / 0.6, 0, 1);
          drawSkull(g, r0.cx, r0.cy - r0.h * (0.1 + 0.14 * up), r0.w * 0.46 * grow, { alpha: 0.95 * Math.min(fadeIn, fadeOut), jaw, t, fire: 1, eyes: 1 }); // v1.8.1: do tamanho da carta
        }
        // morcegos
        for (const b of bats) { if (b.age < 0) continue; const k = b.age / b.life; drawBat(g, b.x, b.y, b.s, clamp(b.vx / 900, -0.4, 0.4), Math.sin(b.age * b.fr * 2), 1 - clamp((k - 0.7) / 0.3, 0, 1)); }
      },
      onEnd() {
        if (el) { el.style.clipPath = ''; if (o.hide !== false) el.style.visibility = 'hidden'; }
        // cinzas que sobram
        addItem(particleSystem(burst(r0.cx, r0.cy + r0.h * 0.2, 26, { min: 20, max: 110, gravity: 18, drag: 0.97, lifeMin: 0.8, lifeMax: 1.6, sizeMin: 1.5, sizeMax: 3.5, colors: ['#5a4a78', '#8a7aa8', '#2a1a40'], shapes: ['dot'], add: false, fadeFrom: 0.3, angle: -Math.PI / 2, spread: 1.4 }), { dur: 2 }));
      }
    });
    await wait(300);
  }

  /** Desfaz a morte (deixa a carta visível de novo). */
  function restore(target) {
    const el = rectOf(target).el;
    if (!el) return;
    el.style.visibility = '';
    el.style.clipPath = '';
  }

  // ---------------------------------------------------------------------------
  // API pública
  // ---------------------------------------------------------------------------
  if (global.matchMedia) {
    try { state.reduceMotion = global.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* ignore */ }
  }

  const JohnFX = {
    version: '1.1.0', // v1.8.1 (GOGHOS): moldura da carta, guitarra no tamanho da carta, recorte das cartas da frente
    colors: C,

    // ataque Sharp Guitar e poder REBELDE (guitarra cravada; "cravar" é o mesmo que "rebelde")
    attack, rebelde, cravar: rebelde,
    mark(from, to) { return spawnMark(from, to, { L: sizeOn(rectOf(to)), wa: 0 }); },
    // dano e derrota
    damage, death, restore,

    // sons soltos (JohnFX.sfx.hit(), …)
    sfx: SFX,

    /** Chame uma vez dentro de um clique/toque para liberar o áudio no navegador. */
    unlock() { audio(); },
    setVolume(v) {
      state.volume = clamp(v, 0, 1);
      if (state.master && !state.muted) state.master.gain.value = state.volume;
    },
    mute(m) {
      state.muted = m !== false;
      if (state.master) state.master.gain.value = state.muted ? 0 : state.volume;
    },
    setReducedMotion(b) { state.reduceMotion = !!b; },
    /** Interrompe as animações em andamento (guitarras cravadas incluídas). */
    clear() { marks.forEach((h) => { h.active = false; }); state.items.forEach((i) => { i.dead = true; }); }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = JohnFX;
  global.JohnFX = JohnFX;
})(typeof window !== 'undefined' ? window : globalThis);
