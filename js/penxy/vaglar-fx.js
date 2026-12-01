/*!
 * VaglarFX v1.0 — efeitos visuais e sonoros do VAGLAR (GOGHOS: The Nightmare Is Coming)
 * Sem dependências. Animação em <canvas> + Web Animations API, sons sintetizados com WebAudio
 * (nenhum arquivo de áudio ou imagem externo é necessário).
 *
 * Uso rápido:
 *   <script src="vaglar-fx.js"> (tag script comum; ou cole este arquivo inteiro dentro de uma tag script)
 *   document.addEventListener('pointerdown', () => VaglarFX.unlock(), { once: true });
 *
 *   const marca = await VaglarFX.curse(cartaVaglar, cartaOponente);  // Escrita Mortal: anota o oponente
 *   await marca.execute();                                           // no turno dele: o oponente morre
 *   await VaglarFX.warn(cartaVaglar);                                // foi atacado 1 vez: o livro desperta
 *   await VaglarFX.backfire(cartaVaglar);                            // atacado 2 vezes seguidas: o livro o elimina
 *   await VaglarFX.damage(cartaVaglar, 120);  await VaglarFX.death(cartaVaglar);
 *
 * Todos os métodos aceitam um Element, um seletor CSS ou {x, y, w, h} (coordenadas da viewport)
 * e retornam uma Promise que resolve quando a animação termina.
 */
(function (global) {
  'use strict';

  // ---------------------------------------------------------------------------
  // Paleta (tirada da arte do VAGLAR)
  // ---------------------------------------------------------------------------
  const C = {
    navy: '#4a5278',
    ice: '#aee8ff',
    blue: '#7da2ff',
    violet: '#8b5cf0',
    glow: '#b18cff',
    lav: '#e3d4ff',
    ink: '#0b0814',
    red: '#ff3b5c',
    flame: '#ff8a3c',
    gold: '#f7e3a8',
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
  // Sombrios e arcanos: sinos graves, folhas de papel, pena riscando, sussurros e batimentos.
  // ---------------------------------------------------------------------------
  function pages(c, n, t0, span, gain) { // folhas de papel virando
    for (let i = 0; i < n; i++) {
      noise(c, { type: 'highpass', f0: 2500, f1: 6500, q: 0.7, dur: rand(0.05, 0.11), gain: gain * rand(0.6, 1), attack: 0.004, t: t0 + (i / n) * span + rand(0, 0.03), wet: 0.2 });
    }
  }
  function whisper(c, t0, dur, gain) { // sussurro ritmado
    noise(c, { type: 'bandpass', f0: 1900, f1: 1100, q: 5, dur, gain, attack: dur * 0.4, t: t0, wet: 0.8 });
    noise(c, { type: 'bandpass', f0: 2600, f1: 1500, q: 7, dur: dur * 0.8, gain: gain * 0.6, attack: dur * 0.3, t: t0 + 0.08, wet: 0.8 });
  }
  function scratch(c, n, t0, span, gain) { // pena riscando o papel
    for (let i = 0; i < n; i++) {
      noise(c, { type: 'bandpass', f0: rand(4200, 6200), f1: rand(3000, 5000), q: 2.5, dur: rand(0.04, 0.09), gain: gain * rand(0.6, 1), attack: 0.004, t: t0 + (i / n) * span + rand(0, 0.02) });
    }
  }
  function toll(c, f, o) { // badalada grave
    o = o || {};
    A.bell(c, f, { t: o.t || 0, gain: o.gain || 0.5, dur: o.dur || 2.4, wet: 0.9 });
    tone(c, { type: 'sine', f0: f * 0.5, f1: f * 0.49, dur: (o.dur || 2.4) * 0.6, gain: (o.gain || 0.5) * 0.7, attack: 0.006, t: o.t || 0, wet: 0.5 });
  }
  function thump(c, t0, gain, f) { // batida grave
    tone(c, { type: 'sine', f0: f || 90, f1: 38, dur: 0.28, gain, attack: 0.003, t: t0 });
    noise(c, { type: 'lowpass', f0: 400, f1: 120, q: 1, dur: 0.12, gain: gain * 0.8, attack: 0.002, t: t0 });
  }

  const SFX = {
    // O livro se abre: folhas, sopro grave e sussurro
    bookOpen() {
      const c = audio(); if (!c) return;
      pages(c, 7, 0, 0.45, 0.55);
      tone(c, { type: 'triangle', f0: 98, f1: 130, dur: 0.8, gain: 0.22, attack: 0.25, wet: 0.6 });
      whisper(c, 0.15, 0.7, 0.5);
    },

    // A pena escreve o nome da vítima e as runas partem do livro
    curseCast() {
      const c = audio(); if (!c) return;
      scratch(c, 9, 0, 0.5, 1.2);
      noise(c, { type: 'bandpass', f0: 500, f1: 3000, q: 1.5, dur: 0.6, gain: 1.2, attack: 0.15, wet: 0.5 });
      tone(c, { type: 'sawtooth', f0: 180, f1: 420, dur: 0.6, gain: 0.07, attack: 0.2, lp: 900, wet: 0.5 });
      whisper(c, 0.05, 0.6, 0.6);
    },

    // O selo se fecha sobre o alvo: "MARCADO"
    mark() {
      const c = audio(); if (!c) return;
      toll(c, 220, { gain: 0.42, dur: 2 });
      A.bell(c, 880, { t: 0.05, gain: 0.16, dur: 1.4 });
      thump(c, 0, 0.55, 110);
      noise(c, { type: 'bandpass', f0: 3500, f1: 1800, q: 2, dur: 0.18, gain: 0.8, attack: 0.002 });
    },

    // Execução: duas badaladas, o corte de tinta e o colapso
    execute() {
      const c = audio(); if (!c) return;
      toll(c, 147, { gain: 0.6, dur: 2.8 });
      toll(c, 110, { t: 0.55, gain: 0.5, dur: 2.8 });
      whisper(c, 0.1, 0.9, 0.5);
      noise(c, { type: 'bandpass', f0: 5500, f1: 700, q: 1.4, dur: 0.25, gain: 1.4, attack: 0.003, t: 1.0 }); // corte
      noise(c, { type: 'bandpass', f0: 2500, f1: 200, q: 1, dur: 0.9, gain: 1, attack: 0.05, t: 1.35, wet: 0.5 }); // colapso
      tone(c, { type: 'sine', f0: 160, f1: 38, dur: 0.9, gain: 0.7, attack: 0.01, t: 1.35 });
      thump(c, 2.3, 0.6, 80);
    },

    // O livro desperta: batimentos e sussurros
    warn() {
      const c = audio(); if (!c) return;
      for (let i = 0; i < 3; i++) { thump(c, i * 0.8, 0.6, 75); thump(c, i * 0.8 + 0.2, 0.42, 65); }
      pages(c, 8, 0.05, 1.8, 0.4);
      whisper(c, 0.1, 1.2, 0.45);
      whisper(c, 1.0, 1.2, 0.4);
      tone(c, { type: 'triangle', f0: 82, f1: 110, dur: 2.4, gain: 0.18, attack: 1.0, wet: 0.6 });
      A.bell(c, 349, { t: 1.6, gain: 0.12, dur: 1.4 });
    },

    // Tentáculos de tinta, o sopro que puxa e o livro que se fecha de uma vez
    backfire() {
      const c = audio(); if (!c) return;
      whisper(c, 0, 1, 0.55);
      noise(c, { type: 'bandpass', f0: 300, f1: 2800, q: 1.2, dur: 1.1, gain: 1.1, attack: 0.9, wet: 0.4 }); // sopro que puxa
      tone(c, { type: 'sawtooth', f0: 90, f1: 300, dur: 1.1, gain: 0.08, attack: 0.9, lp: 700, wet: 0.4 });
      toll(c, 123, { t: 0.2, gain: 0.45, dur: 2.4 });
      // batida seca do livro
      noise(c, { type: 'bandpass', f0: 2200, f1: 600, q: 0.8, dur: 0.12, gain: 1.8, attack: 0.001, t: 1.2 });
      tone(c, { type: 'sine', f0: 140, f1: 36, dur: 0.5, gain: 0.9, attack: 0.002, t: 1.2 });
      toll(c, 98, { t: 1.25, gain: 0.55, dur: 3 });
      pages(c, 5, 1.2, 0.2, 0.5);
    },

    // Livro se fechando (som solto)
    slam() {
      const c = audio(); if (!c) return;
      noise(c, { type: 'bandpass', f0: 2200, f1: 600, q: 0.8, dur: 0.12, gain: 1.8, attack: 0.001 });
      tone(c, { type: 'sine', f0: 140, f1: 36, dur: 0.5, gain: 0.9, attack: 0.002 });
      pages(c, 4, 0, 0.12, 0.5);
    },

    // Dano recebido: estilhaço arcano + pancada
    hit(scale = 1) {
      const c = audio(); if (!c) return;
      const s = clamp(scale, 0.3, 1.5);
      noise(c, { type: 'bandpass', f0: 3800, f1: 1500, q: 1, dur: 0.1, gain: 1.6 * s, attack: 0.001 });
      tone(c, { type: 'sine', f0: 700, f1: 260, dur: 0.16, gain: 0.45 * s, attack: 0.002 });
      tone(c, { type: 'sine', f0: 170, f1: 70, dur: 0.22, gain: 0.85 * s, attack: 0.002 });
      A.bell(c, 659, { t: 0.02, gain: 0.14 * s, dur: 0.9 });
      whisper(c, 0.03, 0.3, 0.25 * s);
    },

    // Derrota: o livro se fecha sobre o dono, o dreno e o silêncio
    death() {
      const c = audio(); if (!c) return;
      for (let i = 0; i < 6; i++) A.bell(c, [523, 466, 415, 349, 311, 262][i], { t: i * 0.3, gain: 0.22, dur: 1.6 });
      tone(c, { type: 'triangle', f0: 220, f1: 55, dur: 2.6, gain: 0.2, attack: 0.3, wet: 0.7 });
      whisper(c, 0.2, 1.6, 0.45);
      noise(c, { type: 'bandpass', f0: 3000, f1: 300, q: 1, dur: 1.8, gain: 0.7, attack: 0.3, wet: 0.6 });
      pages(c, 6, 0.1, 1.2, 0.4);
      thump(c, 2.0, 0.7, 70);
      toll(c, 98, { t: 2.05, gain: 0.45, dur: 3 });
    }
  };

  // ---------------------------------------------------------------------------
  // Motor visual: um único <canvas> fixo cobrindo a tela + camada DOM para textos
  // ---------------------------------------------------------------------------
  function ensureLayers() {
    if (state.canvas) return;
    const cv = document.createElement('canvas');
    cv.setAttribute('data-vaglar-fx', 'canvas');
    cv.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:' + state.zIndex;
    document.body.appendChild(cv);
    const dom = document.createElement('div');
    dom.setAttribute('data-vaglar-fx', 'dom');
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
    if (typeof t === 'string') { const q = document.querySelector(t); if (!q) console.warn('VaglarFX: elemento não encontrado:', t); t = q; }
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
        color: pick(o.colors || [C.glow, C.violet, C.cream]), shape,
        poly: shape === 'chip' ? chipPoly() : null, edge: o.edge,
        add: o.add, grow: o.grow, shrink: o.shrink, alpha: o.alpha, fadeFrom: o.fadeFrom, floor: o.floor, bounce: o.bounce,
        rot: rand(0, 6.28), spin: rand(-8, 8), delay: o.delay || 0
      });
    }
    return list;
  }

  // ---------------------------------------------------------------------------
  // Desenhos reutilizados: runas, selo arcano, tinta, brilho do livro
  // ---------------------------------------------------------------------------
  const ANCH = { book: { x: 0.6, y: 0.5 } }; // onde o livro aparece na arte do VAGLAR (0–1 da carta)
  const INK = ['#0b0814', '#1a1030', '#2a1850'];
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

  /** Runa aleatória: traço vertical com ramos (pontos de -1 a 1). */
  function makeRune() {
    const pts = [[rand(-0.2, 0.2), -1], [rand(-0.3, 0.3), -0.2]];
    const n = 1 + ((Math.random() * 2) | 0);
    for (let i = 0; i < n; i++) pts.push([rand(-0.8, 0.8), rand(-0.2, 0.9)]);
    pts.push([rand(-0.3, 0.3), 1]);
    const branch = [[0, rand(-0.6, 0.2)], [pick([-1, 1]) * rand(0.5, 0.9), rand(-0.9, -0.3)]];
    return { main: pts, branch };
  }
  const RUNES = []; for (let i = 0; i < 12; i++) RUNES.push(makeRune());

  function drawRune(g, x, y, s, rot, rune) {
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
    g.beginPath(); rune.main.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    rune.branch.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.lineWidth = 0.22; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
    g.restore();
  }

  function crescent(g, x, y, r) { // lua crescente
    g.save();
    g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.clip();
    g.beginPath(); g.rect(x - r * 2, y - r * 2, r * 4, r * 4); g.arc(x + r * 0.42, y - r * 0.08, r * 0.82, 0, 6.2832);
    g.fill('evenodd');
    g.restore();
  }

  /** Selo arcano: anéis, runas em órbita e lua crescente. prog (0–1) = quanto já foi desenhado. */
  function sigil(g, x, y, R, t, alpha, col, prog) {
    if (alpha <= 0 || R < 2) return;
    g.save();
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha;
    g.strokeStyle = col; g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 12;
    g.lineWidth = Math.max(1.5, R * 0.04);
    g.beginPath(); g.arc(x, y, R, -1.5708, -1.5708 + 6.2832 * prog); g.stroke();
    if (prog > 0.3) {
      g.save(); g.lineWidth = Math.max(1, R * 0.025); g.setLineDash([R * 0.14, R * 0.08]); g.lineDashOffset = -t * R * 0.3;
      g.globalAlpha = alpha * clamp((prog - 0.3) / 0.4, 0, 1) * 0.9;
      g.beginPath(); g.arc(x, y, R * 0.72, 0, 6.2832); g.stroke(); g.restore();
    }
    const n = RUNES.length;
    for (let i = 0; i < n; i++) {
      if (i / n > prog) break;
      const a = t * 0.5 + (i / n) * 6.2832;
      g.lineWidth = 1; drawRune(g, x + Math.cos(a) * R * 0.86, y + Math.sin(a) * R * 0.86, R * 0.1, a + 1.5708, RUNES[i]);
    }
    if (prog > 0.5) { g.globalAlpha = alpha * clamp((prog - 0.5) / 0.4, 0, 1); crescent(g, x, y, R * 0.3); }
    g.restore();
  }

  /** Respingo de tinta (escura, sem brilho) com poucas faíscas violeta. */
  function inkBurst(x, y, n, o) {
    o = o || {};
    addItem(particleSystem(burst(x, y, n, {
      min: o.min || 80, max: o.max || 360, drag: 0.92, gravity: 700, lifeMin: 0.5, lifeMax: 1.1, sizeMin: 3, sizeMax: 10,
      colors: INK, shapes: ['dot'], add: false, shrink: false, fadeFrom: 0.6
    }), { dur: 1.3 }));
    addItem(particleSystem(burst(x, y, Math.round(n * 0.5), {
      min: 60, max: 300, drag: 0.93, lifeMin: 0.4, lifeMax: 0.9, sizeMin: 3, sizeMax: 7,
      colors: [C.glow, C.ice, C.lav], shapes: ['spark', 'dot']
    }), { dur: 1.1 }));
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

  /** Clarão suave de impacto: realça a carta sem apagar a arte. */
  function hitFlash(el, color, ms) {
    return animate(el, [
      { filter: 'brightness(1)' },
      { filter: 'brightness(1.4) saturate(1.2) drop-shadow(0 0 12px ' + color + ')', offset: 0.18 },
      { filter: 'brightness(1)' }
    ], { duration: ms || 280, easing: 'ease-out' });
  }

  /**
   * Brilho do livro: halo pulsante + folhas que viram. Dura `dur` segundos.
   * intensity 1 = normal, 2 = ameaçador (aviso). color = cor do halo.
   */
  function bookGlow(from, dur, intensity, col) {
    col = col || C.glow; intensity = intensity || 1;
    return addItem({
      dur,
      draw(g) {
        const r = rectOf(from), P = pt(r, ANCH.book), k = this.t / dur;
        const a = Math.sin(Math.PI * clamp(k, 0, 1)) * clamp(intensity, 0, 1.6);
        const R = r.w * (0.22 + 0.04 * Math.sin(this.t * 9)) * (0.8 + 0.3 * intensity);
        g.globalCompositeOperation = 'lighter';
        const gr = g.createRadialGradient(P.x, P.y, 0, P.x, P.y, R * 2);
        gr.addColorStop(0, col); gr.addColorStop(0.35, 'rgba(139,92,240,.35)'); gr.addColorStop(1, 'rgba(139,92,240,0)');
        g.globalAlpha = clamp(a * 0.75, 0, 1); g.fillStyle = gr; g.fillRect(P.x - R * 2, P.y - R * 2, R * 4, R * 4);
        // folhas virando acima do livro
        g.globalAlpha = clamp(a, 0, 1) * 0.8; g.strokeStyle = C.lav; g.lineWidth = 2; g.lineCap = 'round';
        for (let i = 0; i < 5; i++) {
          const ph = this.t * (3 + intensity * 2) + i * 1.3, ang = -1.2 + Math.sin(ph) * 1.0;
          g.beginPath(); g.moveTo(P.x, P.y - R * 0.2);
          g.lineTo(P.x + Math.cos(ang) * R * 0.9, P.y - R * 0.2 + Math.sin(ang) * R * 0.9); g.stroke();
        }
        // runas subindo
        for (let i = 0; i < 4; i++) {
          const u = ((this.t * 0.7 + i * 0.25) % 1);
          g.globalAlpha = clamp(a, 0, 1) * (1 - u) * 0.9;
          drawRune(g, P.x + Math.sin(i * 2 + this.t * 2) * R * 0.6, P.y - u * R * 1.6, R * 0.12, 0, RUNES[(i * 3) % 12]);
        }
      }
    });
  }

  // ---------------------------------------------------------------------------
  // PASSIVA — "Escrita Mortal": marcar o oponente
  // O livro se abre, a pena escreve e uma corrente de runas voa até o alvo, onde
  // um selo se forma. A marca fica na carta (pulsando) até execute() ou remove().
  // ---------------------------------------------------------------------------
  function lean(el, ms) {
    if (!el || state.reduceMotion) return Promise.resolve();
    return animate(el, [
      { translate: '0px 0px', rotate: '0deg' },
      { translate: '0px -8px', rotate: '-2.5deg', offset: 0.35 },
      { translate: '0px -8px', rotate: '-2.5deg', offset: 0.75 },
      { translate: '0px 0px', rotate: '0deg' }
    ], { duration: ms || 1300, easing: 'ease-in-out' });
  }

  /** Corrente de runas do livro até o alvo (resolve quando a "cabeça" chega; a cauda termina sozinha). */
  function runeStream(a, r) {
    const p0 = pt(a, ANCH.book), tgt = { x: r.cx, y: r.cy };
    const dist = Math.hypot(tgt.x - p0.x, tgt.y - p0.y) || 1, T = clamp(dist / 850, 0.5, 0.9);
    const c = { x: (p0.x + tgt.x) / 2 + (p0.y < tgt.y ? 1 : -1) * dist * 0.15, y: Math.min(p0.y, tgt.y) - Math.max(70, dist * 0.28) };
    const parts = []; let head = p0;
    SFX.curseCast();
    addItem({
      dur: T + 0.7,
      update(dt) {
        if (this.t < T) {
          head = bez(p0, c, tgt, Math.pow(clamp(this.t / T, 0, 1), 1.4));
          for (let i = 0, n = Math.ceil(dt * 70); i < n; i++) {
            parts.push({ x: head.x + rand(-7, 7), y: head.y + rand(-7, 7), vx: rand(-25, 25), vy: rand(-45, 10), age: 0, life: rand(0.4, 0.8),
              s: rand(7, 13), rune: pick(RUNES), rot: rand(-0.6, 0.6), col: pick([C.glow, C.lav, C.ice, C.blue]), dot: Math.random() < 0.4 });
          }
        }
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i]; p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.age > p.life) parts.splice(i, 1);
        }
      },
      draw(g) {
        g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
        for (const p of parts) {
          const k = p.age / p.life; g.globalAlpha = (1 - k) * 0.95; g.strokeStyle = p.col; g.fillStyle = p.col;
          if (p.dot) { g.beginPath(); g.arc(p.x, p.y, 2.2 * (1 - k) + 0.6, 0, 6.2832); g.fill(); }
          else drawRune(g, p.x, p.y, p.s * (1 - k * 0.3), p.rot, p.rune);
        }
        if (this.t < T) { // cabeça: gota de tinta com aura violeta
          const gr = g.createRadialGradient(head.x, head.y, 0, head.x, head.y, 26);
          gr.addColorStop(0, 'rgba(227,212,255,.95)'); gr.addColorStop(0.4, 'rgba(139,92,240,.55)'); gr.addColorStop(1, 'rgba(139,92,240,0)');
          g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(head.x - 26, head.y - 26, 52, 52);
        }
      }
    });
    return wait(T * 1000);
  }

  /** Marca persistente na carta: contorno de tinta pulsando + selo girando no canto. */
  function markItem(target) {
    return {
      owner: target,
      dur: Infinity, closing: false, closeAt: 0,
      draw(g) {
        const out = this.closing ? clamp((this.t - this.closeAt) / 0.4, 0, 1) : 0;
        if (out >= 1) { this.dead = true; return; }
        const R = (global.GoghosCardShape && global.GoghosCardShape.bounds(target)) || rectOf(target), a = clamp(this.t / 0.4, 0, 1) * (1 - out);
        const pulse = 0.6 + 0.3 * Math.sin(this.t * 3.2);
        const outline = pad => global.GoghosCardShape ? global.GoghosCardShape.path(g, R, pad) : rrPath(g, R.x - pad, R.y - pad, R.w + pad * 2, R.h + pad * 2, 15);
        g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round';
        g.strokeStyle = C.violet; g.shadowColor = C.glow; g.shadowBlur = 16;
        g.globalAlpha = a * 0.3; g.lineWidth = 10; outline(4); g.stroke();
        g.globalAlpha = a * pulse; g.lineWidth = 3; g.strokeStyle = C.lav; outline(3); g.stroke();
        g.shadowBlur = 0;
        const left = (global.GoghosCardShape ? global.GoghosCardShape.freeSide(target) : 0) < 0;   // selo no lado que a carta da frente não cobre
        sigil(g, R.x + R.w * (left ? 0.16 : 0.84), R.y + R.h * 0.15, Math.min(R.w, R.h) * 0.13, this.t, a * (0.75 + 0.2 * Math.sin(this.t * 4)), C.lav, 1);
      }
    };
  }

  /**
   * Escrita Mortal: Vaglar marca um oponente.
   * @param vaglar  carta do VAGLAR
   * @param target  carta do oponente
   * @param o       { persist = true (deixa a marca visível até execute/remove) }
   * @returns Promise<{ active, target, execute(), remove() }>
   */
  async function curse(vaglar, target, o) {
    o = o || {};
    const A0 = rectOf(vaglar);
    SFX.bookOpen();
    floatText(A0, 'ESCRITA MORTAL', { color: C.lav, glow: C.violet, stroke: '#1a0f3a', size: 26, rise: 40, dy: -A0.h * 0.42, dur: 1400 });
    lean(A0.el, 1300);
    bookGlow(vaglar, 1.3, 1);
    await wait(750);
    await runeStream(rectOf(vaglar), rectOf(target));

    // chegada: o selo se forma no alvo (pertence à carta marcada)
    const r = rectOf(target);
    ownerScope = target;
    SFX.mark();
    ring(r.cx, r.cy, Math.max(r.w, r.h) * 0.6, C.violet, 0.5, 6);
    ring(r.cx, r.cy, Math.max(r.w, r.h) * 0.4, C.lav, 0.65, 3);
    hitFlash(r.el, C.violet, 380);
    shake(r.el, 5, 260);
    inkBurst(r.cx, r.cy, 16, { min: 60, max: 240 });
    addItem({
      dur: 1.5,
      draw(g) {
        const rr = rectOf(target), k = this.t / this.dur;
        sigil(g, rr.cx, rr.cy, Math.min(rr.w, rr.h) * (0.42 + 0.1 * (1 - easeOut(clamp(k * 2, 0, 1)))), this.t * 1.5, 1 - clamp((k - 0.55) / 0.45, 0, 1), C.glow, easeOut(clamp(k / 0.45, 0, 1)));
      }
    });
    ownerScope = null;
    floatText(r, 'MARCADO', { color: C.lav, glow: C.violet, stroke: '#1a0f3a', size: 36, rise: 60, dy: -r.h * 0.1, dur: 1500 });

    const item = o.persist === false ? null : markItem(target);
    if (item) addItem(item);
    const handle = {
      target, active: !!item,
      remove() { if (item && !item.closing) { item.closing = true; item.closeAt = item.t; } handle.active = false; },
      execute(x) { return execute(handle, x); }
    };
    await wait(900);
    return handle;
  }

  // ---------------------------------------------------------------------------
  // Execução, retorno do livro, dano e derrota
  // ---------------------------------------------------------------------------
  /**
   * A carta é engolida: um círculo (clip-path) encolhe até um ponto, escurecendo, com tinta pingando da borda.
   * o = { cx, cy (px dentro da carta; padrão: centro), dur = 1, hide = true, edge = cor da borda }
   */
  function killItem(r, o) {
    o = o || {};
    const el = r.el, cx = o.cx == null ? r.w / 2 : o.cx, cy = o.cy == null ? r.h / 2 : o.cy, dur = o.dur || 1;
    const maxR = Math.hypot(Math.max(cx, r.w - cx), Math.max(cy, r.h - cy)) + 4;
    const drops = []; let rad = maxR;
    if (el && !state.reduceMotion) {
      animate(el, [{ filter: 'brightness(1) saturate(1)' }, { filter: 'brightness(.35) saturate(.4) drop-shadow(0 0 14px ' + C.violet + ')' }],
        { duration: dur * 1000, easing: 'ease-in', fill: 'forwards' });
    }
    return addItem({
      dur: dur + 0.8,
      update(dt) {
        const k = easeInOut(clamp(this.t / dur, 0, 1));
        rad = maxR * (1 - k);
        if (el) el.style.clipPath = this.t >= dur ? 'circle(0px at ' + cx + 'px ' + cy + 'px)' : 'circle(' + rad + 'px at ' + cx + 'px ' + cy + 'px)';
        if (this.t < dur && rad > 4) {
          for (let i = 0, n = Math.ceil(dt * 90); i < n; i++) {
            const a = rand(0, 6.2832);
            drops.push({ x: r.x + cx + Math.cos(a) * rad, y: r.y + cy + Math.sin(a) * rad, vx: Math.cos(a) * rand(-30, 60), vy: rand(10, 90), age: 0, life: rand(0.4, 0.9),
              s: rand(2, 6), col: pick(INK), rune: Math.random() < 0.3 ? pick(RUNES) : null });
          }
        }
        for (let i = drops.length - 1; i >= 0; i--) {
          const p = drops[i]; p.age += dt; p.vy += 600 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.age > p.life) drops.splice(i, 1);
        }
      },
      draw(g) {
        g.lineCap = 'round';
        for (const p of drops) {
          const k = p.age / p.life;
          if (p.rune) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - k; g.strokeStyle = C.glow; drawRune(g, p.x, p.y, 7, 0, p.rune); }
          else { g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1 - k * 0.5; g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, p.s * (1 - k * 0.4), 0, 6.2832); g.fill(); }
        }
        if (this.t < dur && rad > 2) { // borda luminosa do círculo
          g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.9; g.strokeStyle = o.edge || C.glow; g.lineWidth = 3; g.shadowColor = C.violet; g.shadowBlur = 14;
          g.beginPath(); g.arc(r.x + cx, r.y + cy, rad, 0, 6.2832); g.stroke();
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
  }

  /** Corte de tinta atravessando a carta na diagonal. */
  function inkStrike(r, dur) {
    const x0 = r.x - r.w * 0.1, y0 = r.y + r.h * 0.05, x1 = r.x + r.w * 1.1, y1 = r.y + r.h * 0.95;
    return addItem({
      dur: dur + 0.35,
      draw(g) {
        const k = easeOut(clamp(this.t / dur, 0, 1)), a = 1 - clamp((this.t - dur) / 0.35, 0, 1);
        const x = lerp(x0, x1, k), y = lerp(y0, y1, k);
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = a; g.lineCap = 'round';
        g.strokeStyle = INK[0]; g.lineWidth = Math.max(8, r.w * 0.07); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x, y); g.stroke();
        g.globalCompositeOperation = 'lighter'; g.strokeStyle = C.glow; g.lineWidth = 2; g.shadowColor = C.violet; g.shadowBlur = 12;
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x, y); g.stroke();
      }
    });
  }

  /**
   * Execução: o oponente marcado morre na hora.
   * @param markOrTarget  marca devolvida por curse() ou a carta do alvo
   * @param o             { hide = true }
   */
  async function execute(markOrTarget, o) {
    o = o || {};
    const target = markOrTarget && markOrTarget.target ? markOrTarget.target : markOrTarget;
    if (markOrTarget && typeof markOrTarget.remove === 'function' && markOrTarget.target) markOrTarget.remove();
    const r = rectOf(target);
    SFX.execute();
    screenFlash('rgba(8,4,18,.55)', 1, 1100);
    floatText(r, 'ESCRITA MORTAL', { color: C.lav, glow: C.violet, stroke: '#1a0f3a', size: 28, rise: 40, dy: -r.h * 0.52, dur: 1500 });
    addItem({
      dur: 1.3,
      draw(g) {
        const rr = rectOf(target), k = this.t / this.dur, big = Math.max(rr.w, rr.h) * 0.62;
        sigil(g, rr.cx, rr.cy, big * (0.9 + 0.1 * easeOut(clamp(k * 2, 0, 1))), this.t * 2, clamp(k / 0.15, 0, 1) * (1 - clamp((k - 0.8) / 0.2, 0, 1)), C.glow, easeOut(clamp(k / 0.5, 0, 1)));
      }
    });
    await wait(1000);
    shake(r.el, 8, 300);
    await inkStrike(rectOf(target), 0.25);
    const rr = rectOf(target);
    inkBurst(rr.cx, rr.cy, 22, { min: 100, max: 420 });
    ring(rr.cx, rr.cy, Math.max(rr.w, rr.h) * 0.7, C.violet, 0.5, 7);
    floatText(rr, 'EXECUTADO', { color: '#fff', glow: C.red, stroke: '#2a0a2e', size: 40, rise: 70, dy: -rr.h * 0.1, dur: 1500 });
    await killItem(rr, { dur: 1, hide: o.hide });
    await wait(250);
  }

  /** O livro avisa: Vaglar foi atacado uma vez e a próxima pode ser a última. */
  async function warn(vaglar) {
    const r = rectOf(vaglar);
    SFX.warn();
    bookGlow(vaglar, 2.2, 1.5, C.glow);
    floatText(r, 'O LIVRO DESPERTA', { color: C.lav, glow: C.red, stroke: '#1a0f3a', size: 26, rise: 40, dy: -r.h * 0.42, dur: 1700 });
    if (r.el && !state.reduceMotion) {
      animate(r.el, [
        { translate: '0px 0px', filter: 'brightness(1)' },
        { translate: '2px 0px', filter: 'brightness(1.2) drop-shadow(0 0 12px ' + C.violet + ')', offset: 0.1 },
        { translate: '-2px 0px', offset: 0.2 }, { translate: '2px 0px', offset: 0.3 }, { translate: '0px 0px', filter: 'brightness(1)', offset: 0.4 },
        { translate: '0px 0px', filter: 'brightness(1)', offset: 0.5 },
        { translate: '2px 0px', filter: 'brightness(1.2) drop-shadow(0 0 12px ' + C.violet + ')', offset: 0.6 },
        { translate: '-2px 0px', offset: 0.7 }, { translate: '0px 0px', filter: 'brightness(1)' }
      ], { duration: 1800, easing: 'linear' });
    }
    for (let i = 0; i < 3; i++) setTimeout(() => ring(pt(rectOf(vaglar), ANCH.book).x, pt(rectOf(vaglar), ANCH.book).y, r.w * 0.5, C.violet, 0.6, 4), i * 800);
    await wait(2200);
  }

  /** O livro vira contra o dono: tentáculos de tinta puxam o VAGLAR para dentro das páginas. */
  async function backfire(vaglar, o) {
    o = o || {};
    const r = rectOf(vaglar), P = pt(r, ANCH.book);
    SFX.backfire();
    floatText(r, 'O LIVRO COBRA', { color: '#fff', glow: C.red, stroke: '#2a0a2e', size: 28, rise: 40, dy: -r.h * 0.42, dur: 1500 });
    bookGlow(vaglar, 1.3, 1.6, C.glow);
    const tent = [];
    for (let i = 0; i < 6; i++) tent.push({ a: (i / 6) * 6.2832 + rand(-0.3, 0.3), len: rand(0.5, 0.8), ph: rand(0, 6.28) });
    await addItem({
      dur: 1.2,
      draw(g) {
        const rr = rectOf(vaglar), p = pt(rr, ANCH.book), k = easeOut(clamp(this.t / 0.8, 0, 1)), a = 1 - clamp((this.t - 0.9) / 0.3, 0, 1);
        g.globalCompositeOperation = 'source-over'; g.lineCap = 'round'; g.globalAlpha = a;
        for (const t of tent) { // tentáculos saem do livro e abraçam a carta
          const L = Math.max(rr.w, rr.h) * t.len * k, ex = p.x + Math.cos(t.a) * L, ey = p.y + Math.sin(t.a) * L;
          const cxp = (p.x + ex) / 2 + Math.cos(t.a + 1.57) * 30 * Math.sin(this.t * 6 + t.ph), cyp = (p.y + ey) / 2 + Math.sin(t.a + 1.57) * 30 * Math.sin(this.t * 6 + t.ph);
          g.strokeStyle = INK[0]; g.lineWidth = 12 * (1 - k * 0.4); g.beginPath(); g.moveTo(p.x, p.y); g.quadraticCurveTo(cxp, cyp, ex, ey); g.stroke();
          g.globalCompositeOperation = 'lighter'; g.strokeStyle = C.violet; g.lineWidth = 2; g.beginPath(); g.moveTo(p.x, p.y); g.quadraticCurveTo(cxp, cyp, ex, ey); g.stroke();
          g.globalCompositeOperation = 'source-over';
        }
      }
    });
    // o livro engole o VAGLAR e se fecha
    const rr = rectOf(vaglar);
    await killItem(rr, { cx: rr.w * ANCH.book.x, cy: rr.h * ANCH.book.y, dur: 0.9, hide: o.hide });
    SFX.slam();
    screenFlash('rgba(8,4,18,.5)', 1, 500);
    ring(P.x, P.y, r.w * 0.7, C.violet, 0.6, 8);
    inkBurst(P.x, P.y, 24, { min: 100, max: 380 });
    await wait(600);
  }

  /** Dano recebido por qualquer carta: estilhaços arcanos, respingos de tinta e número. */
  function damage(target, amount) {
    const r = rectOf(target), scale = clamp((amount || 100) / 220, 0.35, 1.5);
    SFX.hit(scale);
    shake(r.el, 4 + 8 * scale, 200 + 260 * scale);
    hitFlash(r.el, C.violet, 280);
    addItem(particleSystem(burst(r.cx, r.cy, Math.round(10 + 12 * scale), {
      min: 120, max: 120 + 320 * scale, drag: 0.93, gravity: 500, lifeMin: 0.5, lifeMax: 1.0, sizeMin: 5, sizeMax: 11,
      colors: [C.ice, C.blue, C.lav, C.violet], shapes: ['shard'], fadeFrom: 0.5
    }), { dur: 1.2 }));
    inkBurst(r.cx, r.cy, Math.round(8 + 8 * scale), { min: 80, max: 120 + 260 * scale });
    ring(r.cx, r.cy, Math.max(r.w, r.h) * (0.35 + 0.2 * scale), C.violet, 0.4, 6);
    if (scale > 1) screenFlash('rgba(139,92,240,.25)', 0.5, 220);
    return floatText(r, '-' + (amount == null ? '' : amount), {
      color: '#fff', glow: C.violet, stroke: '#1a0f3a', size: 44 + 14 * scale, rise: 80, dy: -r.h * 0.1
    });
  }

  /**
   * Derrota (por dano): a carta derrete em tinta de cima para baixo, o livro se apaga.
   * @param o { hide = true }
   */
  async function death(target, o) {
    o = o || {};
    const r = rectOf(target), el = r.el, N = 14, jit = [], parts = [];
    for (let i = 0; i < N; i++) jit.push(rand(0, 0.25));
    let prog = 0, flashed = false;
    const edge = (i) => clamp(prog * 1.3 - jit[i], 0, 1); // altura (0–1) já dissolvida na coluna i

    SFX.death();
    if (el && !state.reduceMotion) {
      animate(el, [
        { filter: 'brightness(1) saturate(1)' },
        { filter: 'brightness(.6) saturate(.3) drop-shadow(0 0 14px ' + C.violet + ')', offset: 0.5 },
        { filter: 'brightness(.35) saturate(.2) drop-shadow(0 0 16px ' + C.violet + ')' }
      ], { duration: 2400, easing: 'ease-out', fill: 'forwards' });
    }
    await addItem({
      dur: 3.1,
      update(dt) {
        const t = this.t;
        prog = easeInOut(clamp((t - 0.5) / 1.5, 0, 1));
        if (el && t >= 0.5) {
          if (prog >= 1) el.style.clipPath = 'inset(100% 0 0 0)';
          else {
            let poly = '0% 100%,100% 100%,';
            for (let i = N - 1; i >= 0; i--) poly += (i / (N - 1)) * 100 + '% ' + edge(i) * 100 + '%' + (i ? ',' : '');
            el.style.clipPath = 'polygon(' + poly + ')';
          }
        }
        if (prog > 0 && prog < 1 && parts.length < 220) {
          for (let k = 0, n = Math.ceil(dt * 90 * (0.4 + prog)); k < n; k++) {
            const i = (Math.random() * N) | 0, rune = Math.random() < 0.3;
            parts.push({ x: r.x + (i / (N - 1)) * r.w + rand(-5, 5), y: r.y + edge(i) * r.h, vx: rand(-15, 15), vy: rune ? rand(-110, -40) : rand(20, 120),
              s: rand(3, 8), col: pick(INK), rune: rune ? pick(RUNES) : null, age: 0, life: rand(0.7, 1.4) });
          }
        }
        if (t >= 1.8 && !flashed) { flashed = true; screenFlash('rgba(8,4,18,.45)', 1, 700); ring(r.cx, r.cy, r.w * 0.8, C.violet, 0.7, 6); }
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i]; p.age += dt; if (!p.rune) p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.age > p.life) parts.splice(i, 1);
        }
      },
      draw(g) {
        g.lineCap = 'round';
        for (const p of parts) {
          const k = p.age / p.life;
          if (p.rune) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = (1 - k) * 0.9; g.strokeStyle = C.glow; drawRune(g, p.x, p.y, 7, 0, p.rune); }
          else { g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1 - k * 0.6; g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, p.s, 0, 6.2832); g.fill(); }
        }
        if (this.t >= 1.6) { // o selo do livro surge e se apaga
          const k = clamp((this.t - 1.6) / 1.4, 0, 1);
          sigil(g, r.cx, r.cy, r.w * 0.5, this.t, Math.sin(Math.PI * k) * 0.9, C.glow, 1);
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

  /** Desfaz execução/derrota (mostra a carta de novo). */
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

  const VaglarFX = {
    version: '1.0.0',
    colors: C,

    // Escrita Mortal: marcar, executar, avisar, e o livro cobrando do próprio VAGLAR
    curse, execute, warn, backfire,
    // dano e derrota
    damage, death, restore,

    // sons soltos (VaglarFX.sfx.hit(), …)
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

  if (typeof module !== 'undefined' && module.exports) module.exports = VaglarFX;
  global.VaglarFX = VaglarFX;
})(typeof window !== 'undefined' ? window : globalThis);
