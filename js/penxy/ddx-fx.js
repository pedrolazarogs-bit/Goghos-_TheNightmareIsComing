/* Integrado à arena GOGHOS (v0.80.0): mira na moldura pintada da carta (GoghosCardShape). */
/*!
 * DdxFX v1.0 — efeitos visuais e sonoros do DD-X (GOGHOS: The Nightmare Is Coming)
 * Sem dependências. Animação em <canvas> + Web Animations API, sons sintetizados com WebAudio
 * (nenhum arquivo de áudio ou imagem externo é necessário).
 *
 * Uso rápido:
 *   <script src="ddx-fx.js"> (tag script comum; ou cole este arquivo inteiro dentro de uma tag script)
 *   document.addEventListener('pointerdown', () => DdxFX.unlock(), { once: true });
 *
 *   await DdxFX.attack(cartaDDX, cartaAlvo, { damage: 75 });     // Fish: 2 peixadas
 *   await DdxFX.cardume(cartaDDX, cartaAlvo, { damage: 70 });    // Cardume: 4 braços, 4 peixes (70 x4)
 *   await DdxFX.damage(cartaDDX, 120);  await DdxFX.death(cartaDDX);
 *
 * Todos os métodos aceitam um Element, um seletor CSS ou {x, y, w, h} (coordenadas da viewport)
 * e retornam uma Promise que resolve quando a animação termina.
 */
(function (global) {
  'use strict';

  // ---------------------------------------------------------------------------
  // Paleta (tirada da arte do DD-X)
  // ---------------------------------------------------------------------------
  const C = {
    lime: '#e2ec5a',
    neon: '#d4ff00',
    mint: '#7dff8a',
    teal: '#44d6a0',
    purple: '#8a3ff0',
    violet: '#c08cff',
    aqua: '#7fe8ff',
    ink: '#1a1022',
    peach: '#f8dfa0',
    cream: '#fff7dc'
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
    if (state.ctx.state === 'suspended') state.ctx.resume();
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
  // Molhados e divertidos: peixadas, respingos, bolhas, "bloops" e um zumbido alienígena.
  // ---------------------------------------------------------------------------
  function bubbles(c, n, t0, span, gain) { // bolhas subindo: bloops curtos
    for (let i = 0; i < n; i++) {
      const f = rand(500, 1100), t = t0 + Math.random() * span;
      tone(c, { type: 'sine', f0: f, f1: f * rand(1.5, 2.1), dur: rand(0.05, 0.1), gain: gain * rand(0.6, 1), attack: 0.003, t, wet: 0.3 });
    }
  }
  function splash(c, t0, gain, dur) { // respingo de água
    noise(c, { type: 'bandpass', f0: 3200, f1: 1400, q: 0.8, dur: dur || 0.35, gain, attack: 0.004, t: t0, wet: 0.4 });
    noise(c, { type: 'highpass', f0: 5000, f1: 8000, q: 0.7, dur: (dur || 0.35) * 0.6, gain: gain * 0.5, attack: 0.004, t: t0 });
  }
  function slap(c, t0, gain) { // peixada: tapa molhado + guinchinho de brinquedo
    noise(c, { type: 'bandpass', f0: 1100, f1: 500, q: 1.2, dur: 0.09, gain: 1.8 * gain, attack: 0.001, t: t0 });
    tone(c, { type: 'sine', f0: 190, f1: 70, dur: 0.18, gain: 0.8 * gain, attack: 0.002, t: t0 });
    tone(c, { type: 'triangle', f0: 600, f1: 1500, dur: 0.1, gain: 0.18 * gain, attack: 0.003, t: t0 + 0.01, wet: 0.2 });
  }
  function sparkle(c, n, t0, span, gain) {
    for (let i = 0; i < n; i++) {
      const f = pick(PENTA) * pick([1, 1, 2]);
      tone(c, { type: 'sine', f0: f, f1: f * 0.99, dur: rand(0.15, 0.45), gain: gain * rand(0.5, 1), attack: 0.002, t: t0 + Math.random() * span, wet: 0.9 });
    }
  }

  const SFX = {
    // Peixe sendo brandido (i alterna a altura do som)
    fishSwing(i = 0) {
      const c = audio(); if (!c) return;
      noise(c, { type: 'bandpass', f0: 800 + (i % 2) * 500, f1: 3500, q: 1.1, dur: 0.2, gain: 1.1, attack: 0.02 });
      tone(c, { type: 'sine', f0: 400 + (i % 4) * 90, f1: 900 + (i % 4) * 120, dur: 0.15, gain: 0.1, attack: 0.01 });
    },
    // Peixada acertando (scale 0.3–1.5; i sobe o tom nos golpes do Cardume)
    fishSlap(scale = 1, i = 0) {
      const c = audio(); if (!c) return;
      const s = clamp(scale, 0.3, 1.5);
      slap(c, 0, s);
      splash(c, 0.02, 0.9 * s, 0.3);
      bubbles(c, 4, 0.05, 0.3, 0.1 * s);
      A.bell(c, [1046.5, 1174.7, 1318.5, 1568][i % 4], { t: 0.02, gain: 0.14 * s, dur: 0.8 });
    },
    // Cardume: abertura mágica antes dos golpes
    cardumeStart() {
      const c = audio(); if (!c) return;
      for (let i = 0; i < 4; i++) tone(c, { type: 'sine', f0: 400 + i * 150, f1: 800 + i * 220, dur: 0.18, gain: 0.14, attack: 0.01, t: i * 0.07, wet: 0.5 });
      noise(c, { type: 'bandpass', f0: 1500, f1: 5000, q: 1.5, dur: 0.4, gain: 0.7, attack: 0.2, wet: 0.5 });
      sparkle(c, 8, 0, 0.4, 0.07);
    },
    // Cardume de peixinhos girando e estourando
    shoal() {
      const c = audio(); if (!c) return;
      bubbles(c, 16, 0, 0.8, 0.12);
      noise(c, { type: 'bandpass', f0: 600, f1: 3500, q: 1.2, dur: 0.8, gain: 0.8, attack: 0.5, wet: 0.5 });
      tone(c, { type: 'triangle', f0: 260, f1: 520, dur: 0.8, gain: 0.1, attack: 0.5, wet: 0.5 });
      // estouro final
      splash(c, 0.85, 1.4, 0.6);
      tone(c, { type: 'sine', f0: 150, f1: 45, dur: 0.5, gain: 0.8, attack: 0.003, t: 0.85 });
      [1046.5, 1318.5, 1568, 2093].forEach((f, i) => A.bell(c, f, { t: 0.86 + i * 0.03, gain: 0.22, dur: 1.6 }));
      sparkle(c, 14, 0.9, 0.7, 0.07);
    },
    hit(scale = 1) {
      const c = audio(); if (!c) return;
      const s = clamp(scale, 0.3, 1.5);
      noise(c, { type: 'bandpass', f0: 3000, f1: 1100, q: 1, dur: 0.1, gain: 1.6 * s, attack: 0.001 });
      tone(c, { type: 'sine', f0: 600, f1: 220, dur: 0.16, gain: 0.45 * s, attack: 0.002 });
      tone(c, { type: 'sine', f0: 170, f1: 65, dur: 0.22, gain: 0.85 * s, attack: 0.002 });
      splash(c, 0.03, 0.5 * s, 0.25);
      bubbles(c, 3, 0.05, 0.2, 0.08 * s);
    },
    // Derrota: o alien é puxado pela nave — "uu-uu-uu" e plim final
    death() {
      const c = audio(); if (!c) return;
      for (let i = 0; i < 10; i++) { // zumbido que sobe
        const f = 330 + i * 55;
        tone(c, { type: 'sine', f0: f, f1: f * 1.35, dur: 0.17, gain: 0.13, attack: 0.02, t: i * 0.19, wet: 0.5 });
        tone(c, { type: 'triangle', f0: f * 1.5, f1: f * 1.9, dur: 0.17, gain: 0.04, attack: 0.02, t: i * 0.19 + 0.02, wet: 0.5 });
      }
      noise(c, { type: 'bandpass', f0: 400, f1: 4500, q: 1.2, dur: 2, gain: 0.8, attack: 1, wet: 0.5 });
      tone(c, { type: 'sawtooth', f0: 110, f1: 330, dur: 2, gain: 0.07, attack: 1, lp: 800, wet: 0.4 });
      sparkle(c, 22, 0.3, 1.8, 0.06);
      // plim: ele some
      tone(c, { type: 'sine', f0: 900, f1: 2400, dur: 0.12, gain: 0.3, attack: 0.002, t: 2.1 });
      A.bell(c, 2093, { t: 2.12, gain: 0.3, dur: 1.8 });
      A.bell(c, 1568, { t: 2.15, gain: 0.2, dur: 1.6 });
      bubbles(c, 6, 2.1, 0.4, 0.1);
    }
  };

  // ---------------------------------------------------------------------------
  // Motor visual: um único <canvas> fixo cobrindo a tela + camada DOM para textos
  // ---------------------------------------------------------------------------
  function ensureLayers() {
    if (state.canvas) return;
    const cv = document.createElement('canvas');
    cv.setAttribute('data-ddx-fx', 'canvas');
    cv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:' + state.zIndex;
    document.body.appendChild(cv);
    const dom = document.createElement('div');
    dom.setAttribute('data-ddx-fx', 'dom');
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
    const p = new Promise((res) => { item._res = res; });
    item.stop = () => { item.dead = true; };
    state.items.push(item);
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
    const alive = [];
    for (const it of state.items) {
      it.t += dt;
      if (it.update) it.update(dt);
      g.save();
      it.draw(g);
      g.restore();
      if (it.dead || it.t >= it.dur) {
        if (it.onEnd) it.onEnd();
        it._res();
      } else {
        alive.push(it);
      }
    }
    state.items = alive;
    state.raf = alive.length ? requestAnimationFrame(frame) : 0;
    if (!alive.length) g.clearRect(0, 0, state.w, state.h);
  }

  // ---------------------------------------------------------------------------
  // Utilitários
  // ---------------------------------------------------------------------------
  /** Aceita Element, seletor CSS ou {x,y,w,h} (canto superior esquerdo, px da viewport). */
  function rectOf(t) {
    if (typeof t === 'string') { const q = document.querySelector(t); if (!q) console.warn('DdxFX: elemento não encontrado:', t); t = q; }
    if (t && t.getBoundingClientRect) {
      const f = global.GoghosCardShape && global.GoghosCardShape.bounds(t);   // arena: moldura pintada da carta
      const r = f ? { left: f.x, top: f.y, width: f.w, height: f.h } : t.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2, el: t };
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
        color: pick(o.colors || [C.mint, C.violet, C.cream]), shape,
        poly: shape === 'chip' ? chipPoly() : null, edge: o.edge,
        add: o.add, grow: o.grow, shrink: o.shrink, alpha: o.alpha, fadeFrom: o.fadeFrom, floor: o.floor, bounce: o.bounce,
        rot: rand(0, 6.28), spin: rand(-8, 8), delay: o.delay || 0
      });
    }
    return list;
  }

  // ---------------------------------------------------------------------------
  // Desenhos reutilizados: peixe, clarão, impacto de água, bolhas, brilhos
  // ---------------------------------------------------------------------------
  const ANCH = { hands: [{ x: 0.3, y: 0.6 }, { x: 0.78, y: 0.66 }, { x: 0.3, y: 0.34 }, { x: 0.82, y: 0.4 }] }; // os 4 braços (0–1 da carta)
  const FISH = [['#ff9a5a', '#ffe0b0'], ['#3fd0ff', '#c8f6ff'], ['#c06bff', '#f0d8ff'], ['#7dff8a', '#e6ffe0']]; // [dorso, barriga]
  const pt = (r, a) => ({ x: r.x + r.w * a.x, y: r.y + r.h * a.y });
  const bez = (p0, c, p1, s) => {
    const u = 1 - s;
    return { x: u * u * p0.x + 2 * u * s * c.x + s * s * p1.x, y: u * u * p0.y + 2 * u * s * c.y + s * s * p1.y };
  };
  const easeOutBack = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

  /** Peixe de desenho animado virado para +x (rot = direção). pal = [dorso, barriga]; sx/sy = amassado. */
  function drawFish(g, x, y, len, rot, alpha, t, pal, sx, sy) {
    if (alpha <= 0 || len < 2) return;
    const L = len, H = len * 0.22, w = Math.sin(t * 22) * H * 0.55;
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(sx || 1, sy || 1); g.globalAlpha = alpha; g.globalCompositeOperation = 'source-over';
    g.beginPath();
    g.moveTo(L * 0.5, 0);
    g.quadraticCurveTo(L * 0.3, -H * 1.2, -L * 0.2, -H * 0.7);
    g.lineTo(-L * 0.36, -H * 0.15 + w * 0.3);
    g.lineTo(-L * 0.6, -H * 1.3 + w);
    g.quadraticCurveTo(-L * 0.47, w * 0.2, -L * 0.6, H * 1.3 + w);
    g.lineTo(-L * 0.36, H * 0.15 + w * 0.3);
    g.lineTo(-L * 0.2, H * 0.7);
    g.quadraticCurveTo(L * 0.3, H * 1.2, L * 0.5, 0);
    g.closePath();
    const f = g.createLinearGradient(0, -H, 0, H); f.addColorStop(0, pal[0]); f.addColorStop(0.55, pal[0]); f.addColorStop(0.62, pal[1]); f.addColorStop(1, pal[1]);
    g.fillStyle = f; g.fill();
    g.lineJoin = 'round'; g.lineWidth = Math.max(1.5, L * 0.05); g.strokeStyle = C.ink; g.stroke();
    g.beginPath(); g.moveTo(L * 0.1, -H * 0.95); g.lineTo(-L * 0.05, -H * 1.75); g.lineTo(-L * 0.22, -H * 0.8); g.closePath(); g.fillStyle = pal[0]; g.fill(); g.stroke(); // nadadeira
    g.beginPath(); g.arc(L * 0.14, 0, H * 1.0, -1.1, 1.1); g.lineWidth = Math.max(1, L * 0.03); g.stroke(); // guelra
    g.beginPath(); g.arc(L * 0.3, -H * 0.2, H * 0.34, 0, 6.2832); g.fillStyle = '#fff'; g.fill(); g.lineWidth = Math.max(1, L * 0.025); g.stroke();
    g.beginPath(); g.arc(L * 0.32, -H * 0.2, H * 0.15, 0, 6.2832); g.fillStyle = C.ink; g.fill();
    g.restore();
  }

  /** Clarão de 4 pontas com raios longos. */
  function flare(g, x, y, R, alpha, col, rot) {
    if (alpha <= 0 || R < 2) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(alpha, 0, 1); g.translate(x, y); g.rotate(rot || 0);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, R * 0.55);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, col); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R * 0.55, 0, 6.2832); g.fill();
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
        g.beginPath(); g.arc(x, y, R * (0.25 + 0.75 * k), 0, 6.2832); g.stroke();
      }
    });
  }

  function hitFlash(el, color, ms) {
    return animate(el, [
      { filter: 'brightness(1)' },
      { filter: 'brightness(1.4) saturate(1.2) drop-shadow(0 0 12px ' + color + ')', offset: 0.18 },
      { filter: 'brightness(1)' }
    ], { duration: ms || 280, easing: 'ease-out' });
  }

  /** Bolhas de sabão subindo e balançando, com brilho. */
  function bubbleBurst(x, y, n, spread) {
    const bs = [];
    for (let i = 0; i < n; i++) bs.push({ x: x + rand(-spread, spread), y: y + rand(-spread * 0.5, spread * 0.5), r: rand(4, 12), vy: rand(-110, -40), ph: rand(0, 6.28), life: rand(0.8, 1.5), age: -rand(0, 0.15) });
    addItem({
      dur: 1.8,
      update(dt) { for (const b of bs) { b.age += dt; if (b.age > 0) { b.y += b.vy * dt; b.x += Math.sin(b.age * 6 + b.ph) * 24 * dt; } } },
      draw(g) {
        g.globalCompositeOperation = 'lighter'; g.lineWidth = 1.8;
        for (const b of bs) {
          if (b.age < 0 || b.age > b.life) continue;
          const k = b.age / b.life, a = 1 - k * k;
          g.globalAlpha = a * 0.9; g.strokeStyle = C.aqua; g.beginPath(); g.arc(b.x, b.y, b.r * (0.6 + 0.5 * Math.min(1, k * 3)), 0, 6.2832); g.stroke();
          g.globalAlpha = a; g.fillStyle = '#fff'; g.beginPath(); g.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, Math.max(1, b.r * 0.2), 0, 6.2832); g.fill();
        }
      }
    });
  }

  /** Impacto de peixada: clarão em estrela, respingo d'água, bolhas, anéis e brilhos. scale 0.5–2. */
  function splashImpact(r, o) {
    o = o || {};
    const col = o.col || C.mint, sc = o.scale || 1, R = Math.max(r.w, r.h) * 0.5 * sc, n = 12 + ((Math.random() * 4) | 0), ph = rand(0, 6.28);
    addItem({
      dur: 0.5,
      draw(g) {
        const k = this.t / 0.5, e = easeOut(k);
        flare(g, r.cx, r.cy, R * (0.6 + 0.9 * e), 1 - k, col, k * 0.6);
        g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = C.aqua; g.lineCap = 'round'; g.shadowColor = C.aqua; g.shadowBlur = 8;
        for (let i = 0; i < n; i++) {
          const ang = ph + (i / n) * 6.2832 + Math.sin(i * 7.1) * 0.12, r0 = R * (0.25 + 0.7 * e), r1 = R * (0.4 + 1.2 * e);
          g.globalAlpha = (1 - k) * 0.9; g.lineWidth = 2.5 * (1 - k) + 0.5;
          g.beginPath(); g.moveTo(r.cx + Math.cos(ang) * r0, r.cy + Math.sin(ang) * r0); g.lineTo(r.cx + Math.cos(ang) * r1, r.cy + Math.sin(ang) * r1); g.stroke();
        }
        g.restore();
      }
    });
    ring(r.cx, r.cy, R * 1.5, C.aqua, 0.5, 6 * sc);
    ring(r.cx, r.cy, R * 1.0, '#fff', 0.3, 3);
    addItem(particleSystem(burst(r.cx, r.cy, Math.round(18 * sc + 8), { min: 140, max: 480 * sc, drag: 0.93, gravity: 900, lifeMin: 0.5, lifeMax: 1.0, sizeMin: 3, sizeMax: 8,
      colors: ['#9be8ff', '#c8f4ff', '#fff', C.aqua], shapes: ['dot'], add: false, shrink: false, fadeFrom: 0.5 }), { dur: 1.2 })); // gotas
    addItem(particleSystem(burst(r.cx, r.cy, Math.round(10 * sc + 4), { min: 100, max: 360, drag: 0.93, gravity: 100, lifeMin: 0.4, lifeMax: 0.9, sizeMin: 3, sizeMax: 8,
      colors: [col, C.violet, C.cream, C.neon], shapes: ['star', 'spark'] }), { dur: 1 })); // brilhos
    bubbleBurst(r.cx, r.cy, Math.round(6 * sc + 2), Math.min(r.w, r.h) * 0.3);
  }

  // ---------------------------------------------------------------------------
  // ATAQUE — "Fish" (2 peixadas) e PODER — "Cardume" (4 braços, 4 peixes)
  // ---------------------------------------------------------------------------
  function lunge(el, to, from, ms, L) {
    if (!el || state.reduceMotion) return;
    const dx = to.cx - from.cx, dy = to.cy - from.cy, d = Math.hypot(dx, dy) || 1, tx = (dx / d) * L + 'px ' + (dy / d) * L + 'px';
    animate(el, [{ translate: '0px 0px', scale: '1' }, { translate: '0px 4px', scale: '1.03 .97', offset: 0.15 }, { translate: tx, scale: '1.06', offset: 0.4 }, { translate: tx, scale: '1.06', offset: 0.75 }, { translate: '0px 0px', scale: '1' }], { duration: ms, easing: 'ease-out' });
  }

  /**
   * Um peixe sai de uma das mãos, voa em arco, bate no alvo (amassa) e volta.
   * Devolve { hit: Promise (resolve no impacto), done: Promise (fim do voo de volta) }.
   */
  function fishFlight(from, to, i, o) {
    o = o || {};
    const a = rectOf(from), r = rectOf(to), p0 = pt(a, ANCH.hands[i % 4]);
    const tgt = { x: r.cx + rand(-r.w * 0.12, r.w * 0.12), y: r.cy + rand(-r.h * 0.1, r.h * 0.1) };
    const dist = Math.hypot(tgt.x - p0.x, tgt.y - p0.y) || 1, side = i % 2 ? 1 : -1;
    const c = { x: (p0.x + tgt.x) / 2 - ((tgt.y - p0.y) / dist) * dist * 0.35 * side, y: (p0.y + tgt.y) / 2 + ((tgt.x - p0.x) / dist) * dist * 0.35 * side - 40 };
    const T = clamp(dist / 1500, 0.2, 0.38), size = Math.max(a.w * (o.size || 0.46), 56), pal = FISH[i % FISH.length], hist = [], drops = [];
    let pos = p0, rot = 0, atContact;
    const hit = new Promise(resolve => { atContact = resolve; });
    SFX.fishSwing(i);
    const done = addItem({
      dur: T + 0.45,
      update(dt) {
        if (this.t < T) {
          const prev = pos; pos = bez(p0, c, tgt, Math.pow(clamp(this.t / T, 0, 1), 1.25));
          rot = Math.atan2(pos.y - prev.y, pos.x - prev.x) || rot;
          hist.push({ x: pos.x, y: pos.y, rot });
          for (let k = 0; k < 2; k++) drops.push({ x: pos.x + rand(-6, 6), y: pos.y + rand(-6, 6), vx: rand(-60, 60), vy: rand(-30, 60), age: 0, life: rand(0.3, 0.6), s: rand(2, 4.5) });
        } else if (atContact) {
          atContact();
          atContact = null;
        }
        if (hist.length > 9) hist.shift();
        for (let k = drops.length - 1; k >= 0; k--) { const d = drops[k]; d.age += dt; d.vy += 700 * dt; d.x += d.vx * dt; d.y += d.vy * dt; if (d.age > d.life) drops.splice(k, 1); }
      },
      draw(g) {
        g.globalCompositeOperation = 'source-over';
        for (const d of drops) { g.globalAlpha = (1 - d.age / d.life) * 0.9; g.fillStyle = C.aqua; g.beginPath(); g.arc(d.x, d.y, d.s, 0, 6.2832); g.fill(); }
        if (this.t < T) { // voo: rastro de cópias + peixe
          for (let k = 0; k < hist.length - 1; k += 2) drawFish(g, hist[k].x, hist[k].y, size, hist[k].rot, (k / hist.length) * 0.25, this.t, pal);
          drawFish(g, pos.x, pos.y, size, rot, 1, this.t, pal);
        } else if (this.t < T + 0.12) { // impacto: amassa
          const k = (this.t - T) / 0.12, sq = Math.sin(Math.PI * Math.min(1, k * 1.2));
          drawFish(g, tgt.x, tgt.y, size, rot, 1, this.t, pal, 1 - 0.25 * sq, 1 + 0.4 * sq);
        } else { // volta para a mão e some
          const k = clamp((this.t - T - 0.12) / 0.3, 0, 1), p = bez(tgt, c, p0, easeOut(k));
          drawFish(g, p.x, p.y, size * (1 - 0.3 * k), rot + k * 5, 1 - k, this.t, pal);
        }
      }
    });
    done.then(() => atContact?.());
    return { hit, done, tgt };
  }

  /** Efeito de um golpe de peixe no alvo. */
  function slapFx(to, scale, i) {
    const r = rectOf(to);
    SFX.fishSlap(scale, i);
    shake(r.el, 6 + 6 * scale, 260);
    hitFlash(r.el, C.mint, 260);
    splashImpact(r, { col: [C.mint, C.violet, C.neon, C.aqua][i % 4], scale });
  }

  function dmgText(to, dmg, i, n) {
    const r = rectOf(to);
    return floatText(r, '-' + dmg, { color: '#fff', glow: [C.purple, C.teal][i % 2], stroke: '#1a1022', size: 44 + i * 3, rise: 70, dx: (i % 2 ? 30 : -30), dy: -r.h * 0.06 - (i % 2) * 38 - Math.floor(i / 2) * 16, dur: 1200 });
  }

  /**
   * Ataque Fish: duas peixadas, uma de cada mão.
   * @param o { damage?: dano de CADA golpe (75), hits = 2 }
   */
  async function attack(from, to, o) {
    o = o || {};
    const hits = o.hits || 2, a = rectOf(from);
    lunge(a.el, rectOf(to), a, 380 + hits * 260, 34);
    await wait(150);
    for (let i = 0; i < hits; i++) {
      const f = fishFlight(from, to, i * 2 + (i % 2)); // alterna braço de baixo e de cima
      await f.hit;
      if (!i && o.onImpact) try { o.onImpact(); } catch (e) { console.error(e); }   // arena: o dano entra no 1º golpe
      o.onHit?.(i);
      const dm = o.damages ? o.damages[i] : o.damage;   // arena: dano real de cada golpe
      if (!o.damages || dm>0) slapFx(to, 0.8, i);
      if (dm != null) dmgText(to, dm, i, hits);
      await wait(190);
    }
    await wait(o.damage != null || o.damages ? 1000 : 400);
  }

  /** Cardume de peixinhos que gira e se fecha sobre o alvo, e então estoura para fora. */
  function shoal(to, n) {
    const r = rectOf(to), fish = [], R0 = Math.max(r.w, r.h) * 0.85, size = Math.max(22, Math.min(r.w, r.h) * 0.26);
    for (let i = 0; i < n; i++) fish.push({ a0: (i / n) * 6.2832, off: rand(-0.25, 0.25), pal: FISH[i % 4], lane: rand(0.85, 1.15), sz: rand(0.8, 1.2) });
    SFX.shoal();
    return addItem({
      dur: 1.25,
      draw(g) {
        const rr = rectOf(to), t = this.t;
        for (const f of fish) {
          const k = clamp(t / 0.8, 0, 1), out = clamp((t - 0.85) / 0.35, 0, 1);
          const ang = f.a0 + t * 7.5 * (0.9 + 0.2 * f.lane), rad = (lerp(R0 * f.lane, R0 * 0.45, easeOut(k)) + out * out * R0 * 2.2) * (1 + 0.06 * Math.sin(t * 10 + f.a0));
          const x = rr.cx + Math.cos(ang) * rad, y = rr.cy + Math.sin(ang) * rad * 0.8, rot = ang + 1.5708 + f.off;
          drawFish(g, x, y, size * f.sz, rot, clamp(t / 0.15, 0, 1) * (1 - out), t + f.a0, f.pal);
        }
      }
    });
  }

  /**
   * Cardume: DD-X usa os 4 braços — quatro peixes em sequência rápida e um cardume no final.
   * @param o { damage?: dano de CADA peixe (70), hits = 4 }
   */
  async function cardume(from, to, o) {
    o = o || {};
    const hits = o.hits || 4, a = rectOf(from);
    SFX.cardumeStart();
    floatText(a, 'CARDUME', { color: C.neon, glow: C.purple, stroke: '#1a1022', size: 30, rise: 40, dy: -a.h * 0.42, dur: 1400 });
    ANCH.hands.forEach((h, i) => setTimeout(() => { const p = pt(rectOf(from), h); ring(p.x, p.y, a.w * 0.3, C.violet, 0.5, 5); addItem(particleSystem(burst(p.x, p.y, 6, { min: 40, max: 160, drag: 0.93, lifeMin: 0.3, lifeMax: 0.7, sizeMin: 3, sizeMax: 6, colors: [C.violet, C.mint, C.cream], shapes: ['spark', 'star'] }), { dur: 0.9 })); }, i * 70));
    if (a.el && !state.reduceMotion) {
      animate(a.el, [{ scale: '1', filter: 'brightness(1)' }, { scale: '1.07', filter: 'brightness(1.3) drop-shadow(0 0 16px ' + C.violet + ')', offset: 0.3 }, { scale: '1.04', filter: 'brightness(1.2) drop-shadow(0 0 14px ' + C.violet + ')', offset: 0.8 }, { scale: '1', filter: 'brightness(1)' }], { duration: 400 + hits * 230 + 300, easing: 'ease-out' });
    }
    await wait(480);
    const ord = [0, 1, 2, 3];
    for (let i = 0; i < hits; i++) {
      const f = fishFlight(from, to, ord[i % 4], { size: 0.46 });
      await f.hit;
      if (!i && o.onImpact) try { o.onImpact(); } catch (e) { console.error(e); }
      o.onHit?.(i);
      const dm = o.damages ? o.damages[i] : o.damage;
      if (!o.damages || dm>0) slapFx(to, 0.7 + i * 0.12, i);
      if (dm != null) dmgText(to, dm, i, hits);
      await wait(100);
    }
    await wait(150);
    const R = rectOf(to);
    screenFlash('rgba(190,255,120,.22)', 1, 400);
    shoal(to, 12);
    await wait(950);
    splashImpact(rectOf(to), { col: C.neon, scale: 1.7 });
    shake(R.el, 14, 420);
    hitFlash(R.el, C.neon, 380);
    await wait(o.damage != null || o.damages ? 1300 : 700);
  }

  // ---------------------------------------------------------------------------
  // DANO e DERROTA
  // ---------------------------------------------------------------------------
  /** Dano recebido por qualquer carta: cacos lima/roxos, respingo e número. */
  function damage(target, amount) {
    const r = rectOf(target), scale = clamp((amount || 100) / 220, 0.35, 1.5);
    SFX.hit(scale);
    shake(r.el, 4 + 8 * scale, 200 + 260 * scale);
    hitFlash(r.el, C.mint, 280);
    addItem(particleSystem(burst(r.cx, r.cy, Math.round(10 + 12 * scale), {
      min: 120, max: 120 + 320 * scale, drag: 0.93, gravity: 500, lifeMin: 0.5, lifeMax: 1.0, sizeMin: 5, sizeMax: 11,
      colors: [C.lime, C.neon, C.violet, C.mint], shapes: ['shard'], fadeFrom: 0.5
    }), { dur: 1.2 }));
    splashImpact(r, { col: C.mint, scale: 0.5 + 0.35 * scale });
    if (scale > 1) screenFlash('rgba(125,255,138,.2)', 0.5, 220);
    return floatText(r, '-' + (amount == null ? '' : amount), {
      color: '#fff', glow: C.purple, stroke: '#1a1022', size: 44 + 14 * scale, rise: 80, dy: -r.h * 0.1
    });
  }

  /** Crescente roxo (a marca da testa do DD-X). */
  function crescent(g, x, y, R, rot, alpha) {
    g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = alpha; g.fillStyle = C.purple; g.shadowColor = C.violet; g.shadowBlur = 20;
    g.beginPath(); g.arc(0, 0, R, 0, 6.2832); g.clip(); g.beginPath(); g.rect(-R * 2, -R * 2, R * 4, R * 4); g.arc(R * 0.4, -R * 0.08, R * 0.82, 0, 6.2832); g.fill('evenodd');
    g.restore();
  }

  /**
   * Derrota: o DD-X é puxado para cima por um raio de nave — gira, encolhe e some num "plim" com o crescente roxo.
   * @param o { hide = true }
   */
  async function death(target, o) {
    o = o || {};
    const r = rectOf(target), el = r.el, rise = Math.min(r.h * 0.9, r.y + r.h * 0.4), sp = [];
    SFX.death();
    if (el && !state.reduceMotion) {
      animate(el, [
        { translate: '0px 0px', scale: '1', rotate: '0deg', opacity: 1, filter: 'brightness(1) saturate(1)' },
        { translate: '0px -6px', scale: '1.04', rotate: '-4deg', opacity: 1, filter: 'brightness(1.3) saturate(1.2) drop-shadow(0 0 18px ' + C.neon + ')', offset: 0.2 },
        { translate: '0px ' + -rise * 0.5 + 'px', scale: '0.75', rotate: '200deg', opacity: 1, filter: 'brightness(1.6) saturate(1.2) drop-shadow(0 0 22px ' + C.neon + ')', offset: 0.65 },
        { translate: '0px ' + -rise + 'px', scale: '0.12', rotate: '540deg', opacity: 0.9, filter: 'brightness(2) drop-shadow(0 0 26px #fff)', offset: 0.92 },
        { translate: '0px ' + -rise + 'px', scale: '0', rotate: '600deg', opacity: 0, filter: 'brightness(2)' }
      ], { duration: 2100, easing: 'ease-in-out', fill: 'forwards' });
    }
    await addItem({
      dur: 3.3,
      update(dt) {
        const t = this.t;
        if (t > 0.2 && t < 2.0) for (let i = 0, n = Math.ceil(dt * 70); i < n; i++) { // brilhos subindo no raio
          sp.push({ x: r.cx + rand(-r.w * 0.45, r.w * 0.45), y: r.y + r.h * rand(0.3, 1.0), vy: rand(-260, -120), age: 0, life: rand(0.5, 1.0), s: rand(2.5, 6), col: pick([C.neon, C.mint, '#fff', C.violet]) });
        }
        for (let i = sp.length - 1; i >= 0; i--) { const p = sp[i]; p.age += dt; p.y += p.vy * dt; p.x += (r.cx - p.x) * dt * 0.8; if (p.age > p.life) sp.splice(i, 1); }
      },
      draw(g) {
        const t = this.t, k = clamp(t / 2.1, 0, 1), beam = clamp(t / 0.4, 0, 1) * (1 - clamp((t - 2.0) / 0.3, 0, 1));
        const cardY = r.cy - rise * easeInOut(k);
        if (beam > 0) { // raio da nave: do topo da tela até o chão da carta
          const topW = r.w * 0.25, botW = r.w * 0.85, y1 = r.y + r.h * 1.05;
          const gr = g.createLinearGradient(0, 0, 0, y1); gr.addColorStop(0, 'rgba(212,255,0,.05)'); gr.addColorStop(0.7, 'rgba(160,255,120,.22)'); gr.addColorStop(1, 'rgba(200,255,200,.4)');
          g.globalCompositeOperation = 'lighter'; g.globalAlpha = beam; g.fillStyle = gr;
          g.beginPath(); g.moveTo(r.cx - topW, 0); g.lineTo(r.cx + topW, 0); g.lineTo(r.cx + botW, y1); g.lineTo(r.cx - botW, y1); g.closePath(); g.fill();
          for (let i = 0; i < 3; i++) { // anéis de energia subindo
            const u = ((t * 0.9 + i / 3) % 1), y = y1 - u * (y1 - 10), w = lerp(botW, topW, u);
            g.globalAlpha = beam * (1 - u) * 0.7; g.strokeStyle = C.mint; g.lineWidth = 2.5;
            g.beginPath(); g.ellipse(r.cx, y, w, w * 0.18, 0, 0, 6.2832); g.stroke();
          }
          g.globalAlpha = beam * 0.5; g.fillStyle = C.neon; g.beginPath(); g.ellipse(r.cx, y1, botW * 1.05, botW * 0.16, 0, 0, 6.2832); g.fill(); // poça de luz no chão
        }
        g.globalCompositeOperation = 'lighter';
        for (const p of sp) { g.globalAlpha = 1 - p.age / p.life; g.fillStyle = p.col; sparkPath(g, p.x, p.y, p.s * 1.8, p.age * 4); g.fill(); }
        if (t >= 2.05) { // plim: o crescente roxo estoura onde ele sumiu
          const u = clamp((t - 2.05) / 1.0, 0, 1), cx = r.cx, cy = r.cy - rise;
          flare(g, cx, cy, r.w * 0.7 * easeOut(u) + 10, 1 - u, '#fff', u * 1.2);
          crescent(g, cx, cy, r.w * 0.22 * easeOutBack(clamp(u * 3, 0, 1)), -0.5 + u * 0.8, 1 - clamp((u - 0.5) / 0.5, 0, 1));
        }
      },
      onEnd() {
        if (el) {
          el.getAnimations().forEach((a) => a.cancel());
          if (o.hide !== false) el.style.visibility = 'hidden';
        }
      }
    });
    await wait(250);
  }

  /** Desfaz a derrota (mostra a carta de novo). */
  function restore(target) {
    const r = rectOf(target);
    if (r.el) { r.el.style.visibility = ''; r.el.style.clipPath = ''; r.el.getAnimations().forEach((a) => a.cancel()); }
  }

  // ---------------------------------------------------------------------------
  // API pública
  // ---------------------------------------------------------------------------
  if (global.matchMedia) {
    try { state.reduceMotion = global.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* ignore */ }
  }

  const DdxFX = {
    version: '1.0.0',
    colors: C,

    // ataque Fish (2 peixadas) e poder Cardume (4 braços, 4 peixes)
    attack, cardume,
    // dano e derrota
    damage, death, restore,

    // sons soltos (DdxFX.sfx.hit(), …)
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
    /** Interrompe as animações em andamento (marcas ativas incluídas). */
    clear() { state.items.forEach((i) => { i.dead = true; }); }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = DdxFX;
  global.DdxFX = DdxFX;
})(typeof window !== 'undefined' ? window : globalThis);
