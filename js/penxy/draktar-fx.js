/*!
 * DraktarFX v1.0 — efeitos visuais e sonoros do DRAKTAR (GOGHOS: The Nightmare Is Coming)
 * Sem dependências. Animação em <canvas> + Web Animations API, sons sintetizados com WebAudio
 * (nenhum arquivo de áudio ou imagem externo é necessário).
 *
 * Uso rápido:
 *   <script src="draktar-fx.js"> (tag script comum; ou cole este arquivo inteiro dentro de uma tag script)
 *   document.addEventListener('pointerdown', () => DraktarFX.unlock(), { once: true });
 *
 *   await DraktarFX.attack(cartaDraktar, cartaAlvo, { damage: 70 });        // Duble Blade: 2 cortes
 *   const caca = await DraktarFX.hunt(cartaDraktar, cartaAlvo);             // Caça-Clisma: marca a presa
 *   await caca.strike({ damage: 240 });                                     // golpe forte na caça
 *   const nova = await caca.transfer(outraCarta);                           // a caça morreu: nova presa
 *   await DraktarFX.damage(cartaDraktar, 120);  await DraktarFX.death(cartaDraktar);
 *
 * Todos os métodos aceitam um Element, um seletor CSS ou {x, y, w, h} (coordenadas da viewport)
 * e retornam uma Promise que resolve quando a animação termina.
 */
(function (global) {
  'use strict';

  // ---------------------------------------------------------------------------
  // Paleta (tirada da arte do DRAKTAR)
  // ---------------------------------------------------------------------------
  const C = {
    gold: '#ffd36b',
    peach: '#f4a98a',
    plum: '#5b3fd0',
    dark: '#26242f',
    red: '#ff3b5c',
    rose: '#ff7a9a',
    sand: '#e8c88a',
    steel: '#cfd3e6',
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
  // Afiados e secos: lâminas, estalos metálicos, bipes de mira e vento do deserto.
  // ---------------------------------------------------------------------------
  function blip(c, t0, f, gain) { // bipe curto de mira
    tone(c, { type: 'square', f0: f, f1: f, dur: 0.06, gain, attack: 0.002, t: t0, lp: 3500 });
  }
  function ting(c, t0, f, gain) { // tinido metálico de lâmina
    [[1, 1], [2.76, 0.5], [5.4, 0.25]].forEach((p) => tone(c, { type: 'sine', f0: f * p[0], f1: f * p[0], dur: 0.5 / p[0] + 0.1, gain: gain * p[1], attack: 0.001, t: t0, wet: 0.5 }));
  }
  function thump(c, t0, gain, f) {
    tone(c, { type: 'sine', f0: f || 100, f1: 40, dur: 0.25, gain, attack: 0.003, t: t0 });
    noise(c, { type: 'lowpass', f0: 500, f1: 120, q: 1, dur: 0.1, gain: gain * 0.8, attack: 0.002, t: t0 });
  }
  function swish(c, t0, gain, dur) { // corte no ar
    noise(c, { type: 'bandpass', f0: 1500, f1: 7500, q: 1.1, dur: dur || 0.16, gain, attack: 0.01, t: t0 });
    noise(c, { type: 'highpass', f0: 4000, f1: 9000, q: 0.7, dur: (dur || 0.16) * 0.7, gain: gain * 0.5, attack: 0.01, t: t0 });
  }

  const SFX = {
    // Investida
    dash() {
      const c = audio(); if (!c) return;
      noise(c, { type: 'bandpass', f0: 600, f1: 2500, q: 1, dur: 0.2, gain: 1.6, attack: 0.02 });
    },
    // Um corte da lâmina (i = 0 ou 1: o segundo é mais agudo)
    slash(i = 0) {
      const c = audio(); if (!c) return;
      swish(c, 0, 1.3, 0.16);
      ting(c, 0.06, i ? 1900 : 1500, 0.1);
    },
    // Corte acertando
    slashHit(scale = 1) {
      const c = audio(); if (!c) return;
      const s = clamp(scale, 0.3, 1.5);
      noise(c, { type: 'bandpass', f0: 3500, f1: 1200, q: 1, dur: 0.09, gain: 1.5 * s, attack: 0.001 });
      thump(c, 0, 0.6 * s, 130);
      ting(c, 0.01, 2400, 0.12 * s);
    },
    // Mira travando na presa: bipes e clique
    huntLock() {
      const c = audio(); if (!c) return;
      [0, 0.12, 0.24].forEach((t, i) => blip(c, t, 900 + i * 220, 0.13));
      blip(c, 0.4, 2200, 0.2);
      noise(c, { type: 'bandpass', f0: 4000, f1: 2500, q: 2, dur: 0.05, gain: 1, attack: 0.001, t: 0.4 });
      thump(c, 0.42, 0.55, 90);
      tone(c, { type: 'triangle', f0: 120, f1: 180, dur: 0.6, gain: 0.1, attack: 0.3, t: 0.4, wet: 0.5 });
    },
    // Nova presa: a mira salta e trava
    transfer() {
      const c = audio(); if (!c) return;
      swish(c, 0, 0.9, 0.35);
      [0.35, 0.45].forEach((t, i) => blip(c, t, 1400 + i * 400, 0.14));
      blip(c, 0.58, 2400, 0.2);
      thump(c, 0.6, 0.5, 90);
    },
    // Golpe na caça: cruz de lâminas, impacto pesado
    huntStrike() {
      const c = audio(); if (!c) return;
      [0, 0.1].forEach((t, i) => blip(c, t, 1600 + i * 500, 0.16));
      swish(c, 0.25, 1.6, 0.2); swish(c, 0.38, 1.6, 0.2);
      ting(c, 0.3, 1300, 0.14); ting(c, 0.43, 1800, 0.14);
      noise(c, { type: 'bandpass', f0: 3000, f1: 700, q: 0.9, dur: 0.18, gain: 2, attack: 0.001, t: 0.52 });
      thump(c, 0.52, 1, 85);
      tone(c, { type: 'sine', f0: 200, f1: 45, dur: 0.7, gain: 0.5, attack: 0.005, t: 0.52, wet: 0.4 });
      A.bell(c, 330, { t: 0.55, gain: 0.2, dur: 1.4 });
    },
    // Dano recebido
    hit(scale = 1) {
      const c = audio(); if (!c) return;
      const s = clamp(scale, 0.3, 1.5);
      noise(c, { type: 'bandpass', f0: 3200, f1: 1200, q: 1, dur: 0.1, gain: 1.6 * s, attack: 0.001 });
      tone(c, { type: 'sine', f0: 600, f1: 220, dur: 0.16, gain: 0.45 * s, attack: 0.002 });
      tone(c, { type: 'sine', f0: 170, f1: 70, dur: 0.22, gain: 0.85 * s, attack: 0.002 });
      ting(c, 0.02, 1800, 0.08 * s);
    },
    // Derrota: vento e areia levando o corpo
    death() {
      const c = audio(); if (!c) return;
      noise(c, { type: 'bandpass', f0: 500, f1: 2500, q: 0.8, dur: 2.2, gain: 1, attack: 0.8, wet: 0.5 });
      noise(c, { type: 'highpass', f0: 3500, f1: 7000, q: 0.7, dur: 1.8, gain: 0.5, attack: 0.5, t: 0.3 });
      tone(c, { type: 'triangle', f0: 220, f1: 73, dur: 2.2, gain: 0.17, attack: 0.3, wet: 0.7 });
      for (let i = 0; i < 4; i++) A.bell(c, [392, 349, 294, 220][i], { t: i * 0.35, gain: 0.18, dur: 1.6 });
      thump(c, 1.7, 0.55, 75);
      A.bell(c, 659, { t: 2.2, gain: 0.15, dur: 2 });
    }
  };

  // ---------------------------------------------------------------------------
  // Motor visual: um único <canvas> fixo cobrindo a tela + camada DOM para textos
  // ---------------------------------------------------------------------------
  function ensureLayers() {
    if (state.canvas) return;
    const cv = document.createElement('canvas');
    cv.setAttribute('data-draktar-fx', 'canvas');
    cv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:' + state.zIndex;
    document.body.appendChild(cv);
    const dom = document.createElement('div');
    dom.setAttribute('data-draktar-fx', 'dom');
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
  // Arena: enquanto ownerScope aponta para uma carta, os efeitos criados pertencem a ela e ficam atrás das cartas da frente.
  let ownerScope = null;
  function addItem(item) {
    ensureLayers();
    if (item.owner === undefined && ownerScope) item.owner = ownerScope;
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
      if (it.owner && global.GoghosCardShape) global.GoghosCardShape.behind(g, it.owner);   // perspectiva: não pinta sobre as cartas da frente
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
    if (typeof t === 'string') { const q = document.querySelector(t); if (!q) console.warn('DraktarFX: elemento não encontrado:', t); t = q; }
    if (t && t.getBoundingClientRect) {
      const r = t.getBoundingClientRect();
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
        color: pick(o.colors || [C.gold, C.peach, C.cream]), shape,
        poly: shape === 'chip' ? chipPoly() : null, edge: o.edge,
        add: o.add, grow: o.grow, shrink: o.shrink, alpha: o.alpha, fadeFrom: o.fadeFrom, floor: o.floor, bounce: o.bounce,
        rot: rand(0, 6.28), spin: rand(-8, 8), delay: o.delay || 0
      });
    }
    return list;
  }

  // ---------------------------------------------------------------------------
  // Desenhos reutilizados: lâmina, mira, areia
  // ---------------------------------------------------------------------------
  const SAND = ['#e8c88a', '#d9a86a', '#f4a98a', '#fff1c8'];
  const pt = (r, a) => ({ x: r.x + r.w * a.x, y: r.y + r.h * a.y });
  const bez = (p0, c, p1, s) => {
    const u = 1 - s;
    return { x: u * u * p0.x + 2 * u * s * c.x + s * s * p1.x, y: u * u * p0.y + 2 * u * s * c.y + s * s * p1.y };
  };
  const easeOutBack = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

  function rrPath(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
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

  /** Impacto: clarão em estrela + raios radiais + anéis + faíscas. scale 0.5–2. */
  function impactBurst(r, o) {
    o = o || {};
    const col = o.col || C.gold, sc = o.scale || 1, R = Math.max(r.w, r.h) * 0.5 * sc, n = 14 + ((Math.random() * 4) | 0), ph = rand(0, 6.28);
    addItem({
      dur: 0.5,
      draw(g) {
        const k = this.t / 0.5, e = easeOut(k);
        flare(g, r.cx, r.cy, R * (0.6 + 0.9 * e), 1 - k, col, k * 0.6);
        g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = col; g.lineCap = 'round'; g.shadowColor = col; g.shadowBlur = 8;
        for (let i = 0; i < n; i++) {
          const ang = ph + (i / n) * 6.2832 + Math.sin(i * 7.1) * 0.12, r0 = R * (0.25 + 0.7 * e), r1 = R * (0.4 + 1.2 * e);
          g.globalAlpha = (1 - k) * 0.9; g.lineWidth = 2.5 * (1 - k) + 0.5;
          g.beginPath(); g.moveTo(r.cx + Math.cos(ang) * r0, r.cy + Math.sin(ang) * r0); g.lineTo(r.cx + Math.cos(ang) * r1, r.cy + Math.sin(ang) * r1); g.stroke();
        }
        g.restore();
      }
    });
    ring(r.cx, r.cy, R * 1.5, col, 0.45, 6 * sc);
    ring(r.cx, r.cy, R * 1.0, '#fff', 0.3, 3);
    addItem(particleSystem(burst(r.cx, r.cy, Math.round(12 * sc + 6), { min: 140, max: 420 * sc, drag: 0.92, gravity: 300, lifeMin: 0.3, lifeMax: 0.8, sizeMin: 3, sizeMax: 9,
      colors: [col, '#fff', C.cream], shapes: ['spark', 'star', 'dot'] }), { dur: 1 }));
  }

  /** Mira (como o ícone da passiva): anel graduado, setas, tracejado girando e cruz. */
  function reticle(g, x, y, R, rot, alpha, col) {
    if (alpha <= 0 || R < 3) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha; g.strokeStyle = col; g.fillStyle = col;
    g.shadowColor = col; g.shadowBlur = 12; g.lineWidth = Math.max(1.5, R * 0.05); g.lineCap = 'round';
    g.beginPath(); g.arc(x, y, R, 0, 6.2832); g.stroke();
    g.lineWidth = Math.max(1, R * 0.025); // graduação
    for (let i = 0; i < 24; i++) {
      const a = rot * 0.5 + i * 0.2618, l = i % 6 === 0 ? 0.16 : 0.07;
      g.beginPath(); g.moveTo(x + Math.cos(a) * R * (1 - l), y + Math.sin(a) * R * (1 - l)); g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); g.stroke();
    }
    g.lineWidth = Math.max(1.5, R * 0.05);
    g.save(); g.setLineDash([R * 0.2, R * 0.12]); g.lineDashOffset = -rot * R; g.beginPath(); g.arc(x, y, R * 0.6, 0, 6.2832); g.stroke(); g.restore();
    for (let i = 0; i < 4; i++) { // cruz com vão no meio + setas apontando para dentro
      const a = rot + i * 1.5708, c = Math.cos(a), s = Math.sin(a);
      g.beginPath(); g.moveTo(x + c * R * 0.18, y + s * R * 0.18); g.lineTo(x + c * R * 0.5, y + s * R * 0.5); g.stroke();
      g.beginPath(); g.moveTo(x + c * R * 1.32, y + s * R * 1.32); g.lineTo(x + c * R * 1.1 - s * R * 0.09, y + s * R * 1.1 + c * R * 0.09); g.lineTo(x + c * R * 1.1 + s * R * 0.09, y + s * R * 1.1 - c * R * 0.09); g.closePath(); g.fill();
    }
    g.beginPath(); g.arc(x, y, Math.max(2, R * 0.07), 0, 6.2832); g.fill();
    g.restore();
  }

  /** Colchetes nos 4 cantos de um retângulo (visual de mira/HUD). */
  function brackets(g, x, y, w, h, len, alpha, col, lw) {
    if (alpha <= 0) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha; g.strokeStyle = col; g.lineWidth = lw || 3; g.lineCap = 'round'; g.lineJoin = 'round';
    g.shadowColor = col; g.shadowBlur = 10;
    [[x, y, 1, 1], [x + w, y, -1, 1], [x + w, y + h, -1, -1], [x, y + h, 1, -1]].forEach((c) => {
      g.beginPath(); g.moveTo(c[0] + c[2] * len, c[1]); g.lineTo(c[0], c[1]); g.lineTo(c[0], c[1] + c[3] * len); g.stroke();
    });
    g.restore();
  }

  /** Rastro do corpo na investida: cópias douradas da arte da carta que ficam para trás. */
  function ghosts(from, ms) {
    const r0 = rectOf(from), img = r0.el && (r0.el.tagName === 'IMG' ? r0.el : r0.el.querySelector && r0.el.querySelector('.original-card image, img'));
    if (!img || state.reduceMotion) return Promise.resolve();
    const hist = [];
    return addItem({
      dur: ms / 1000,
      update() { const r = rectOf(from); hist.push({ x: r.x, y: r.y, w: r.w, h: r.h }); if (hist.length > 16) hist.shift(); },
      draw(g) {
        if ((!img.href?.baseVal && (!img.complete || !img.naturalWidth)) || hist.length < 2) return;
        const cur = hist[hist.length - 1];
        for (let i = 0; i < hist.length - 1; i += 2) {
          const h = hist[i];
          if (Math.hypot(h.x - cur.x, h.y - cur.y) < 6) continue;
          g.globalAlpha = (i / hist.length) * 0.18; g.globalCompositeOperation = 'lighter';
          g.drawImage(img, h.x, h.y, h.w, h.h);
        }
      }
    });
  }

  /** Nuvem de areia levada pelo vento. */
  function sandBurst(x, y, n, o) {
    o = o || {};
    addItem(particleSystem(burst(x, y, n, {
      min: o.min || 60, max: o.max || 260, drag: 0.94, gravity: 120, lifeMin: 0.5, lifeMax: 1.2, sizeMin: 2, sizeMax: 6,
      colors: SAND, shapes: ['dot'], add: false, shrink: false, fadeFrom: 0.5
    }), { dur: 1.3 }));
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

  /** Lâmina em um alvo: corte com rastro e chuva de faíscas na ponta. big = corte maior. */
  function bladeCut(r, mid, o) {
    o = o || {};
    const R = Math.max(r.w, r.h) * (o.big ? 1.5 : 1.05), col = o.col || C.gold, sparks = []; let tip = null;
    return addItem({
      dur: 0.5,
      update(dt) {
        if (tip && this.t < 0.28) for (let i = 0; i < 4; i++) sparks.push({ x: tip.x, y: tip.y, vx: rand(-120, 120), vy: rand(-160, 40), age: 0, life: rand(0.25, 0.55), s: rand(2, 5) });
        for (let i = sparks.length - 1; i >= 0; i--) { const p = sparks[i]; p.age += dt; p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.age > p.life) sparks.splice(i, 1); }
      },
      draw(g) {
        const k = this.t / 0.5, al = 1 - clamp((k - 0.7) / 0.3, 0, 1);
        for (let j = 2; j >= 0; j--) tip = slashArc(g, r.cx, r.cy, R, mid, 0.85, Math.max(0, k - j * 0.05), al * (j ? 0.25 / j : 1), col) || tip; // cópias de rastro + corte
        g.globalCompositeOperation = 'lighter'; g.fillStyle = '#fff';
        for (const p of sparks) { g.globalAlpha = 1 - p.age / p.life; g.fillRect(p.x, p.y, p.s, p.s); }
      }
    });
  }

  // ---------------------------------------------------------------------------
  // PASSIVA — "Caça-Clisma"
  // A mira trava num oponente (a caça): ele sofre mais dano. Se a caça for
  // eliminada, a mira salta para uma nova presa.
  // ---------------------------------------------------------------------------
  function crouch(el) {
    if (!el || state.reduceMotion) return Promise.resolve();
    return animate(el, [
      { translate: '0px 0px', scale: '1' }, { translate: '0px 6px', scale: '1.03 .97', offset: 0.4 }, { translate: '0px 0px', scale: '1' }
    ], { duration: 700, easing: 'ease-in-out' });
  }

  function markItem(target) {
    return {
      owner: target,
      dur: Infinity, closing: false, closeAt: 0,
      draw(g) {
        const out = this.closing ? clamp((this.t - this.closeAt) / 0.4, 0, 1) : 0;
        if (out >= 1) { this.dead = true; return; }
        const R = (global.GoghosCardShape && global.GoghosCardShape.bounds(target)) || rectOf(target), a = clamp(this.t / 0.3, 0, 1) * (1 - out), pulse = 0.55 + 0.35 * Math.sin(this.t * 5), br = 6 + 3 * Math.sin(this.t * 5);
        g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round'; g.shadowColor = C.red; g.shadowBlur = 16;
        const outline = () => global.GoghosCardShape ? global.GoghosCardShape.path(g, R, 3) : rrPath(g, R.x - 3, R.y - 3, R.w + 6, R.h + 6, 16);
        g.strokeStyle = C.red; g.globalAlpha = a * 0.22; g.lineWidth = 8; outline(); g.stroke();
        g.globalAlpha = a * 0.55; g.lineWidth = 1.5; g.strokeStyle = C.rose; outline(); g.stroke();
        g.shadowBlur = 0;
        brackets(g, R.x - br, R.y - br, R.w + br * 2, R.h + br * 2, Math.min(R.w, R.h) * 0.2, a * (0.7 + 0.3 * pulse), C.rose, 3.5);
        const sy = R.y + ((this.t * 0.5) % 1) * R.h; // linha de varredura
        const lg = g.createLinearGradient(R.x, 0, R.x + R.w, 0); lg.addColorStop(0, 'rgba(255,122,154,0)'); lg.addColorStop(0.5, 'rgba(255,122,154,.9)'); lg.addColorStop(1, 'rgba(255,122,154,0)');
        g.globalAlpha = a * 0.5; g.fillStyle = lg; g.fillRect(R.x, sy - 1, R.w, 2);
        const left = (global.GoghosCardShape ? global.GoghosCardShape.freeSide(target) : 0) < 0;   // mira no lado que a carta da frente não cobre
        reticle(g, R.x + R.w * (left ? 0.16 : 0.84), R.y + R.h * 0.15, Math.min(R.w, R.h) * 0.11, this.t * 0.8, a * (0.8 + 0.2 * Math.sin(this.t * 6)), C.rose);
      }
    };
  }

  /**
   * Caça-Clisma: DRAKTAR marca um oponente como caça.
   * @param draktar  carta do DRAKTAR
   * @param target   carta do oponente
   * @param o        { from: carta/posição de onde a mira salta (nova presa) }
   * @returns Promise<{ target, active, strike(o), transfer(novaCarta), remove() }>
   */
  async function hunt(draktar, target, o) {
    o = o || {};
    const A0 = rectOf(draktar);
    SFX[o.from ? 'transfer' : 'huntLock']();
    floatText(A0, o.from ? 'NOVA CAÇA' : 'CAÇA-CLISMA', { color: C.gold, glow: C.red, stroke: '#2a1030', size: 26, rise: 40, dy: -A0.h * 0.42, dur: 1400 });
    crouch(A0.el);
    const T0 = rectOf(target), start = o.from ? rectOf(o.from) : null, dur = start ? 0.7 : 0.9;
    const base = Math.min(T0.w, T0.h) * 0.45, big = Math.max(T0.w, T0.h) * 1.1;
    const c = start ? { x: (start.cx + T0.cx) / 2, y: Math.min(start.cy, T0.cy) - 120 } : null;
    await addItem({ // a mira se aproxima e trava
      owner: target,
      dur,
      draw(g) {
        const T = rectOf(target), k = clamp(this.t / dur, 0, 1), e = easeOut(k);
        let x = T.cx, y = T.cy, R;
        if (start) { const p = bez({ x: start.cx, y: start.cy }, c, { x: T.cx, y: T.cy }, e); x = p.x; y = p.y; R = base * (1 + 0.5 * (1 - e)); }
        else R = lerp(big, base, e);
        const sp = (1 - e) * 70;
        brackets(g, T.x - sp, T.y - sp, T.w + sp * 2, T.h + sp * 2, Math.min(T.w, T.h) * 0.22, 0.3 + 0.7 * k, C.rose, 3.5);
        reticle(g, x, y, R, this.t * 4 * (1 - k * 0.7), 0.4 + 0.6 * k, C.rose);
        reticle(g, x, y, R * 0.55, -this.t * 3, 0.3 + 0.5 * k, C.gold);
      }
    });
    const r = rectOf(target);
    ownerScope = target;   // o travamento da mira pertence à presa
    impactBurst(r, { col: C.rose, scale: 0.9 });
    ring(r.cx, r.cy, Math.max(r.w, r.h) * 0.4, C.gold, 0.6, 3);
    ownerScope = null;
    hitFlash(r.el, C.red, 380);
    shake(r.el, 5, 240);
    floatText(r, 'PRESA', { color: C.rose, glow: C.red, stroke: '#2a1030', size: 38, rise: 60, dy: -r.h * 0.1, dur: 1400 });
    const item = markItem(target); addItem(item);
    const handle = {
      target, active: true,
      remove() { if (!item.closing) { item.closing = true; item.closeAt = item.t; } handle.active = false; },
      strike(x) { return huntStrike(draktar, handle, x); },
      transfer(next) { const from = handle.target; handle.remove(); return hunt(draktar, next, { from }); }
    };
    await wait(700);
    return handle;
  }

  /**
   * Golpe na caça: a mira fecha, duas lâminas em cruz e dano alto.
   * @param o { damage = 240 }
   */
  async function huntStrike(draktar, mark, o) {
    o = o || {};
    const target = mark && mark.target ? mark.target : mark, dmg = o.damage == null ? 240 : o.damage;
    const a = rectOf(draktar), r = rectOf(target);
    SFX.huntStrike();
    const dx = r.cx - a.cx, dy = r.cy - a.cy, d = Math.hypot(dx, dy) || 1, L = Math.min(80, d * 0.25);
    if (a.el && !state.reduceMotion) {
      animate(a.el, [{ translate: '0px 0px' }, { translate: '0px 6px', offset: 0.15 }, { translate: (dx / d) * L + 'px ' + (dy / d) * L + 'px', offset: 0.45 },
        { translate: (dx / d) * L + 'px ' + (dy / d) * L + 'px', offset: 0.7 }, { translate: '0px 0px' }], { duration: 950, easing: 'ease-out' });
    }
    ghosts(draktar, 950);
    screenFlash('rgba(12,0,16,.5)', 1, 700); // escurece a tela para dar peso ao golpe
    await addItem({ // a mira fecha e as linhas de velocidade convergem
      dur: 0.5,
      draw(g) {
        const T = rectOf(target), k = this.t / 0.5, R = Math.min(T.w, T.h) * (0.62 - 0.27 * easeOut(k)), sp = (1 - easeOut(k)) * 50;
        brackets(g, T.x - sp, T.y - sp, T.w + sp * 2, T.h + sp * 2, Math.min(T.w, T.h) * 0.25, 1, C.red, 4);
        reticle(g, T.cx, T.cy, R, this.t * 8, 1, C.red); reticle(g, T.cx, T.cy, R * 0.5, -this.t * 6, 0.8, C.gold);
        g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = C.rose; g.globalAlpha = 0.6 * k; g.lineWidth = 2;
        for (let i = 0; i < 16; i++) { const ang = i * 0.3927, r0 = Math.max(T.w, T.h) * (1.3 - 0.7 * k), r1 = r0 + 60; g.beginPath(); g.moveTo(T.cx + Math.cos(ang) * r1, T.cy + Math.sin(ang) * r1); g.lineTo(T.cx + Math.cos(ang) * r0, T.cy + Math.sin(ang) * r0); g.stroke(); }
        g.restore();
      }
    });
    const R1 = rectOf(target);
    bladeCut(R1, -0.8, { big: true, col: C.rose });
    await wait(120);
    bladeCut(R1, -2.34, { big: true, col: C.gold });
    await wait(150);
    if(o.beforeImpact && !await o.beforeImpact())return;
    const dealt=o.onImpact ? o.onImpact(0) : dmg;
    const R2 = rectOf(target);
    shake(R2.el, 18, 460);
    hitFlash(R2.el, C.red, 380);
    if (R2.el && !state.reduceMotion) animate(R2.el, [{ scale: '1' }, { scale: '1.08', offset: 0.15 }, { scale: '1' }], { duration: 400, easing: 'ease-out' });
    screenFlash('rgba(255,59,92,.32)', 1, 320);
    impactBurst(R2, { col: C.red, scale: 1.8 });
    impactBurst(R2, { col: C.gold, scale: 1.1 });
    addItem(particleSystem(burst(R2.cx, R2.cy, 36, { min: 160, max: 560, drag: 0.92, gravity: 500, lifeMin: 0.5, lifeMax: 1.1, sizeMin: 5, sizeMax: 13,
      colors: [C.red, C.rose, C.gold, C.cream], shapes: ['shard', 'spark'], fadeFrom: 0.5 }), { dur: 1.3 }));
    floatText(R2, 'CAÇA', { color: C.gold, glow: C.red, stroke: '#2a1030', size: 26, rise: 50, dy: -R2.h * 0.3, dur: 1400 });
    if(dealt!=null)await floatText(R2, '-' + dealt, { color: '#fff', glow: C.red, stroke: '#2a1030', size: 72, rise: 90, dy: -R2.h * 0.06, dur: 1600 });
  }

  // ---------------------------------------------------------------------------
  // ATAQUE — "Duble Blade" (dois cortes), dano e derrota
  // ---------------------------------------------------------------------------
  /**
   * Duble Blade: investida e dois cortes cruzados.
   * @param o { damage?: dano de CADA corte (70), hits = 2 }
   */
  async function attack(from, to, o) {
    o = o || {};
    const hits = o.hits || 2, a = rectOf(from), r = rectOf(to);
    SFX.dash();
    const dx = r.cx - a.cx, dy = r.cy - a.cy, d = Math.hypot(dx, dy) || 1, L = Math.min(55, d * 0.2), tx = (dx / d) * L + 'px ' + (dy / d) * L + 'px';
    if (a.el && !state.reduceMotion) {
      animate(a.el, [{ translate: '0px 0px' }, { translate: '0px 5px', offset: 0.15 }, { translate: tx, offset: 0.4 }, { translate: tx, offset: 0.75 }, { translate: '0px 0px' }],
        { duration: 340 + hits * 220, easing: 'ease-out' });
    }
    ghosts(from, 340 + hits * 220);
    sandBurst(a.cx, a.y + a.h * 0.95, 8, { min: 40, max: 160 });
    await wait(180);
    for (let i = 0; i < hits; i++) {
      const R = rectOf(to);
      SFX.slash(i);
      bladeCut(R, i % 2 ? -2.34 : -0.8, { col: i % 2 ? C.gold : C.steel });
      await wait(110);
      if(o.beforeImpact && !await o.beforeImpact())return;
      const dealt=o.onImpact ? o.onImpact(i) : o.damage;
      if(o.onImpact && dealt==null)break;
      if(dealt===0){await wait(i < hits - 1 ? 190 : 0);continue;}
      SFX.slashHit(0.7);
      shake(R.el, 7, 240);
      hitFlash(R.el, C.gold, 240);
      sandBurst(R.cx, R.cy, 6, { min: 80, max: 220 });
      impactBurst(R, { col: i % 2 ? C.gold : C.steel, scale: 0.8 });
      if (dealt != null) floatText(R, '-' + dealt, { color: '#fff', glow: C.gold, stroke: '#2a1030', size: 46, rise: 70, dx: (i % 2 ? 26 : -26), dy: -R.h * 0.08 - i * 34, dur: 1200 });
      await wait(i < hits - 1 ? 190 : 0);
    }
    await wait(o.damage != null ? 1000 : 350);
  }

  /** Dano recebido por qualquer carta: cacos dourados, areia e número. */
  function damage(target, amount) {
    const r = rectOf(target), scale = clamp((amount || 100) / 220, 0.35, 1.5);
    SFX.hit(scale);
    shake(r.el, 4 + 8 * scale, 200 + 260 * scale);
    hitFlash(r.el, C.gold, 280);
    addItem(particleSystem(burst(r.cx, r.cy, Math.round(10 + 12 * scale), {
      min: 120, max: 120 + 320 * scale, drag: 0.93, gravity: 500, lifeMin: 0.5, lifeMax: 1.0, sizeMin: 5, sizeMax: 11,
      colors: [C.gold, C.peach, C.cream, C.rose], shapes: ['shard'], fadeFrom: 0.5
    }), { dur: 1.2 }));
    sandBurst(r.cx, r.cy, Math.round(8 + 8 * scale), { min: 80, max: 120 + 240 * scale });
    impactBurst(r, { col: C.gold, scale: 0.5 + 0.35 * scale });
    if (scale > 1) screenFlash('rgba(255,211,107,.22)', 0.5, 220);
    return floatText(r, '-' + (amount == null ? '' : amount), {
      color: '#fff', glow: C.gold, stroke: '#2a1030', size: 44 + 14 * scale, rise: 80, dy: -r.h * 0.1
    });
  }

  /**
   * Derrota: o DRAKTAR vira areia e o vento do deserto o leva, da esquerda para a direita.
   * @param o { hide = true }
   */
  async function death(target, o) {
    o = o || {};
    const r = rectOf(target), el = r.el, N = 14, jit = [], parts = [];
    for (let i = 0; i < N; i++) jit.push(rand(0, 0.25));
    let prog = 0, flashed = false;
    const edge = (i) => clamp(prog * 1.3 - jit[i], 0, 1); // quanto (0–1) da linha i já virou areia
    SFX.death();
    if (el && !state.reduceMotion) {
      animate(el, [
        { filter: 'brightness(1) saturate(1)' },
        { filter: 'brightness(1.15) saturate(.5) sepia(.5)', offset: 0.5 },
        { filter: 'brightness(1.2) saturate(.3) sepia(.7)' }
      ], { duration: 2200, easing: 'ease-out', fill: 'forwards' });
    }
    await addItem({
      dur: 3.2,
      update(dt) {
        const t = this.t;
        prog = easeInOut(clamp((t - 0.4) / 1.5, 0, 1));
        if (el && t >= 0.4) {
          if (prog >= 1) el.style.clipPath = 'inset(0 0 0 100%)';
          else {
            let poly = '100% 0%,100% 100%,';
            for (let i = N - 1; i >= 0; i--) poly += edge(i) * 100 + '% ' + (i / (N - 1)) * 100 + '%' + (i ? ',' : '');
            el.style.clipPath = 'polygon(' + poly + ')';
          }
        }
        if (prog > 0 && prog < 1 && parts.length < 300) {
          for (let k = 0, n = Math.ceil(dt * 130 * (0.4 + prog)); k < n; k++) {
            const i = (Math.random() * N) | 0;
            parts.push({ x: r.x + edge(i) * r.w + rand(-4, 4), y: r.y + (i / (N - 1)) * r.h + rand(-8, 8), vx: rand(120, 320), vy: rand(-90, 30),
              s: rand(1.5, 4.5), col: pick(SAND), glow: Math.random() < 0.3, age: 0, life: rand(0.8, 1.6) });
          }
        }
        if (t >= 1.8 && !flashed) { flashed = true; ring(r.cx, r.cy, r.w * 0.7, C.gold, 0.7, 5); screenFlash('rgba(255,225,160,.22)', 1, 600); }
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i]; p.age += dt; p.x += p.vx * dt; p.y += (p.vy + Math.sin(p.age * 9 + i) * 40) * dt; p.vy -= 20 * dt;
          if (p.age > p.life) parts.splice(i, 1);
        }
      },
      draw(g) {
        for (const p of parts) {
          g.globalAlpha = 1 - p.age / p.life; g.fillStyle = p.col;
          if (p.glow) { g.globalCompositeOperation = 'lighter'; g.fillStyle = C.gold; sparkPath(g, p.x, p.y, p.s * 2.2, p.age * 3); g.fill(); }
          else { g.globalCompositeOperation = 'source-over'; g.fillRect(p.x, p.y, p.s * 1.6, p.s); }
        }
        if (this.t >= 1.6) { // a mira do assassino se apaga
          const k = clamp((this.t - 1.6) / 1.4, 0, 1);
          reticle(g, r.cx, r.cy, r.w * 0.3 * (1 + k * 0.4), this.t * 2, Math.sin(Math.PI * k) * 0.8, C.rose);
        }
      },
      onEnd() {
        if (el) {
          el.style.clipPath = '';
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

  const DraktarFX = {
    version: '1.0.0',
    colors: C,

    // ataque (Duble Blade) e dano
    attack, damage,
    // passiva Caça-Clisma: marcar a presa (a marca devolvida tem strike() e transfer())
    hunt, strike: huntStrike,
    // derrota (e desfazer)
    death, restore,

    // sons soltos (DraktarFX.sfx.hit(), …)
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

  if (typeof module !== 'undefined' && module.exports) module.exports = DraktarFX;
  global.DraktarFX = DraktarFX;
})(typeof window !== 'undefined' ? window : globalThis);
