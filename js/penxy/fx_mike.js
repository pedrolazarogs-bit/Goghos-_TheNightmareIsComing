/* Integrado à arena GOGHOS (v0.80.0): pontos da arte medidos na moldura pintada da carta (GoghosCardShape); som pelo GoghosFx.sound da arena. */
/* GOGHOS · FX do MIKE · v0.4.0
   Efeitos de ataque (AK-47), habilidade (Retaguarda) e anulação de ataques de ASSASSIN.
   Precisa de fx_core.js + fx_core.css (carregar antes) e de fx_mike.css.

   Novo na v0.4.0: tudo é desenhado num canvas dentro do palco (motor de cena próprio deste arquivo), com
   hit-stop, câmera lenta, quadros de impacto em preto e branco, tremor do palco e som sintetizado mais rico.
   A API não mudou: GoghosFx.forName('Mike').attack / block / ability / aura / auraHTML / rule,
   com as mesmas opções (stage, speed, seed, onImpact, keepAura) e funciona com GoghosFx.stopAll().
   Opcional no ataque: damage (ex.: 270) mostra o dano de cada bala (o total continua sendo seu, no onImpact). */
(function (root) {
  'use strict';
  var Core = root.GoghosFx && root.GoghosFx.core;
  if (!Core) throw new Error('fx_mike.js precisa de fx_core.js carregado antes.');
  var VERSION = '0.4.0';
  var INK = Core.INK, CARD_POLY = Core.CARD_POLY, reduced = Core.reduced, stageOf = Core.stageOf, metrics = Core.metrics, unit = Core.unit,
    seeded = Core.seeded, Timeline = Core.Timeline, starPts = Core.starPts, simple = Core.simple;
  var PI2 = Math.PI * 2, FONTE = "'German Beauty','Arial Black',Impact,sans-serif";
  var GELO = '#aaffff', AZUL = '#5b8ff0', OURO = '#f2d28a', VERMELHO = '#ff4d6d', LARANJA = '#ff8a3d', AMARELO = '#ffe45e', OLIVA = '#7a9480';
  /* pontos da arte da carta do Mike (fração da caixa da carta): olhos, fivela do chapéu e a estrela da habilidade */
  var ARTE = { olhos: [[0.515, 0.342], [0.625, 0.349]], fivela: [0.452, 0.258], estrela: [0.707, 0.612] };
  try { if (document.fonts) document.fonts.load("40px 'German Beauty'"); } catch (e) { /* sem a API de fontes */ }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function norm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase(); }
  function clamp(v, a, b) { return Math.max(a == null ? 0 : a, Math.min(b == null ? 1 : b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { t = clamp(t); return t * t * (3 - 2 * t); }
  function easeOut(t) { t = clamp(t); return 1 - Math.pow(1 - t, 3); }
  function pop(t) { t = clamp(t); var c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  function forma(tau, a, b) { return tau < 0 ? 0 : (1 - Math.exp(-tau / a)) * Math.exp(-tau / b); }   /* sobe rápido e decai */
  function filtroBase(el) { var f = root.getComputedStyle(el).filter; return !f || f === 'none' ? '' : f + ' '; }

  /* ───────────── regra: Retaguarda anula ataques de ASSASSIN ───────────── */
  var rule = {
    nullifiedClass: 'assassin',
    nullifies: function (cls) { var c = norm(cls); return c === 'assassin' || c === 'assassino'; },
    /* attackerClass omitido = você já decidiu que anula (o efeito toca) */
    resolve: function (damage, cls) {
      var d = Math.max(0, Math.round(+damage || 0)), n = cls == null ? true : rule.nullifies(cls);
      return { damage: d, blocked: n ? d : 0, taken: n ? 0 : d, nullified: n };
    }
  };

  /* ═════════ SOM (Web Audio, tudo sintetizado; respeita GoghosFx.sound.enabled e .volume) ═════════ */
  var A = { ctx: null, bus: null, wet: null, nb: null, lista: null };
  function montarAudio(c) {   /* compressor + limitador suave + eco curto de campo aberto */
    var comp = c.createDynamicsCompressor(), lim = c.createWaveShaper(), cur = new Float32Array(1024), i;
    for (i = 0; i < 1024; i++) { var x = i / 511.5 - 1; cur[i] = 0.9 * Math.tanh(1.6 * x) / Math.tanh(1.6); }
    lim.curve = cur; comp.threshold.value = -18; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
    A.ctx = c; A.bus = c.createGain(); A.bus.connect(comp); comp.connect(lim); lim.connect(c.destination);
    var rev = c.createConvolver(), n = Math.floor(c.sampleRate * 1.1), ir = c.createBuffer(2, n, c.sampleRate);
    for (var ch = 0; ch < 2; ch++) { var d = ir.getChannelData(ch); for (var j = 0; j < n; j++) d[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / n, 3.2); }
    rev.buffer = ir; A.wet = c.createGain(); A.wet.gain.value = 0.22; A.wet.connect(rev); rev.connect(comp);
    A.nb = c.createBuffer(1, c.sampleRate, c.sampleRate); var nd = A.nb.getChannelData(0); for (var q = 0; q < nd.length; q++) nd[q] = Math.random() * 2 - 1;
  }
  function audio() {
    var s = root.GoghosFx.sound;
    if (!s || !s.enabled) return null;
    if (!A.ctx) { var AX = root.AudioContext || root.webkitAudioContext; if (!AX) return null; montarAudio(new AX()); }
    if (A.ctx.state === 'suspended' && A.ctx.resume && !A.ctx.startRendering) A.ctx.resume();
    A.bus.gain.value = s.volume == null ? 0.8 : s.volume;
    return A.ctx;
  }
  (function () {   /* GoghosFx.sound.useContext(ctx) também leva os sons do Mike para esse contexto */
    var s = root.GoghosFx.sound; if (!s || !s.useContext || s.useContext._mike) return;
    var orig = s.useContext; s.useContext = function (c) { orig(c); montarAudio(c); }; s.useContext._mike = true;
  })();
  ['pointerdown', 'keydown'].forEach(function (ev) { document.addEventListener(ev, function () { if (A.ctx && A.ctx.state === 'suspended' && A.ctx.resume) A.ctx.resume(); }, { passive: true }); });
  function env(g, t, a, d, v) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function sai(g, eco) { g.connect(A.bus); if (eco) g.connect(A.wet); }
  function tom(t, tipo, f0, f1, a, d, v, eco) {
    var c = A.ctx, o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + a + d);
    env(g, t, a, d, v); o.connect(g); sai(g, eco); o.start(t); o.stop(t + a + d + 0.05); if (A.lista) A.lista.push(o);
  }
  function ruido(t, tipo, f0, f1, q, a, d, v, eco) {
    var c = A.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = A.nb; s.loop = true; f.type = tipo; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + a + d);
    env(g, t, a, d, v); s.connect(f); f.connect(g); sai(g, eco); s.start(t, Math.random() * 0.5); s.stop(t + a + d + 0.05); if (A.lista) A.lista.push(s);
  }
  var SOM = {
    trava: function (t) { [1400, 1900, 2500].forEach(function (f, i) { tom(t + i * 0.085, 'square', f, f, 0.002, i === 2 ? 0.12 : 0.06, 0.07); }); ruido(t, 'bandpass', 600, 1900, 3, 0.15, 0.12, 0.07); },   /* bipes da mira + servo */
    laser: function (t) { tom(t, 'sine', 3200, 3000, 0.01, 0.4, 0.028); },
    engatilha: function (t) {   /* "chk-chk" do ferrolho */
      ruido(t, 'highpass', 3500, 3500, 0.7, 0.001, 0.03, 0.4); tom(t, 'square', 1100, 700, 0.001, 0.03, 0.08);
      ruido(t + 0.12, 'highpass', 2800, 2800, 0.7, 0.001, 0.04, 0.45); tom(t + 0.12, 'square', 800, 500, 0.001, 0.04, 0.09); tom(t + 0.12, 'sine', 300, 150, 0.002, 0.06, 0.15);
    },
    tiro: function (t, i) {   /* estalo + corpo + baque grave + mecânica, com eco */
      var r = 1 + (((i || 0) * 37) % 7 - 3) * 0.025;
      ruido(t, 'highpass', 5000, 5000, 0.7, 0.001, 0.02, 0.55); ruido(t, 'bandpass', 2000 * r, 600, 0.9, 0.001, 0.09, 0.5, true);
      tom(t, 'sine', 170 * r, 46, 0.002, 0.12, 0.45, true); tom(t, 'square', 950 * r, 600, 0.001, 0.02, 0.07); tom(t + 0.004, 'sine', 3400, 1300, 0.004, 0.06, 0.03);
    },
    acerto: function (t) { tom(t, 'sine', 210, 70, 0.002, 0.08, 0.3); ruido(t, 'bandpass', 3000, 900, 1, 0.001, 0.05, 0.28); },
    capsula: function (t, v) { var f = 3200 + Math.random() * 1800; v = v == null ? 1 : v; tom(t, 'sine', f, f, 0.001, 0.09, 0.12 * v); tom(t, 'sine', f * 1.5, f * 1.5, 0.001, 0.06, 0.07 * v); },
    final: function (t) {   /* a última bala: estouro + metal */
      tom(t, 'sine', 140, 34, 0.004, 0.55, 0.85, true); ruido(t, 'lowpass', 1200, 140, 0.8, 0.004, 0.35, 0.75, true); ruido(t, 'highpass', 2500, 2500, 0.7, 0.001, 0.05, 0.45);
      [1, 2.76, 5.4].forEach(function (k, n) { tom(t, 'sine', 640 * k, 640 * k * 0.99, 0.002, 0.5 / (n + 1), 0.15 / (n + 1), true); });
    },
    fumaca: function (t) { ruido(t, 'lowpass', 900, 250, 0.7, 0.05, 0.5, 0.12); },
    faixa: function (t) { ruido(t, 'bandpass', 300, 2600, 1.1, 0.12, 0.12, 0.22); tom(t + 0.2, 'square', 520, 520, 0.002, 0.05, 0.05); },
    rasgo: function (t) { ruido(t, 'bandpass', 1800, 6000, 1.3, 0.05, 0.14, 0.42); },
    barreira: function (t) { [1318, 1760, 2637].forEach(function (f, n) { tom(t + n * 0.015, 'sine', f, f * 1.01, 0.003, 0.6, 0.09, true); }); ruido(t, 'highpass', 5000, 7000, 1, 0.01, 0.25, 0.12, true); tom(t, 'sawtooth', 110, 110, 0.02, 0.3, 0.035); },
    carimbo: function (t) { tom(t, 'sine', 120, 40, 0.003, 0.4, 0.75, true); ruido(t, 'lowpass', 900, 150, 0.8, 0.003, 0.25, 0.55); [1, 2.76, 5.4].forEach(function (k, n) { tom(t, 'sine', 300 * k, 300 * k * 0.99, 0.002, 0.45 / (n + 1), 0.17 / (n + 1)); }); },
    negado: function (t) { tom(t, 'square', 233, 233, 0.002, 0.12, 0.085); tom(t + 0.14, 'square', 175, 175, 0.002, 0.22, 0.085); },
    quebraAdaga: function (t) { for (var n = 0; n < 5; n++) { var f = 2200 + Math.random() * 2600; tom(t + n * 0.03, 'sine', f, f * 0.98, 0.001, 0.12, 0.075, true); } ruido(t, 'highpass', 3000, 3000, 0.8, 0.001, 0.06, 0.32); },
    sino: function (t, f) { [1, 2, 3.01].forEach(function (k, n) { tom(t, 'sine', f * k, f * k, 0.004, 0.9 / (n + 1), 0.15 / (n + 1), true); }); },
    radar: function (t) { tom(t, 'sine', 1180, 1180, 0.003, 0.5, 0.11, true); tom(t, 'sine', 2360, 2360, 0.003, 0.25, 0.03, true); },
    varre: function (t, d) { d = d || 0.6; ruido(t, 'bandpass', 400, 2200, 2, d * 0.6, d * 0.4, 0.12); },
    pousa: function (t, i) { var f = 1400 + (i || 0) * 160; tom(t, 'sine', 160, 60, 0.002, 0.12, 0.28); tom(t, 'square', f, f, 0.001, 0.05, 0.055); tom(t, 'sine', f * 2, f * 2, 0.001, 0.1, 0.045, true); },
    perimetro: function (t) { tom(t, 'sawtooth', 220, 440, 0.25, 0.35, 0.045); tom(t, 'sine', 880, 880, 0.2, 0.5, 0.055, true); },
    selo: function (t) { tom(t, 'sine', 2400, 2400, 0.001, 0.15, 0.09); tom(t, 'sine', 3600, 3600, 0.001, 0.1, 0.045); }
  };

  /* ═════════ MOTOR DE CENA: canvas dentro do palco, eventos, hit-stop, câmera lenta, quadros de impacto, tremor ═════════ */
  function Cena(o, el) {
    var stage = stageOf(el, o), tl = new Timeline(stage, o.speed), fixo = stage === document.body;
    var W = fixo ? root.innerWidth : (stage.offsetWidth || 1600), H = fixo ? root.innerHeight : (stage.offsetHeight || 900), k = fixo ? 1 : Core.scaleOf(stage);
    var dpr = Math.min(root.devicePixelRatio || 1, 2), es = Math.max(0.25, Math.min(k * dpr, 4096 / W, 4096 / H));
    var cv = document.createElement('canvas'); cv.className = 'gfx gfx-mike-cena';
    cv.width = Math.max(1, Math.round(W * es)); cv.height = Math.max(1, Math.round(H * es));
    cv.style.cssText = 'left:0;top:0;width:' + W + 'px;height:' + H + 'px;opacity:1' + (fixo ? ';position:fixed' : '');
    tl.layer.appendChild(cv); tl.nodes.push(cv);
    this.o = o; this.stage = stage; this.tl = tl; this.s = tl.s; this.cv = cv; this.g = cv.getContext('2d'); this.es = es; this.W = W; this.H = H; this.k = k; this.fixo = fixo;
    var base = seeded(o.seed); this.rnd = function (a, b) { var r = base(); return a == null ? r : b == null ? r * a : a + (b - a) * r; };   /* rnd() 0–1 · rnd(a, b) entre a e b */
    this.t = 0; this.dt = 0; this.r = 0; this.hs = 0; this.l0 = 0; this.l1 = 0; this.lf = 1; this.tremor = 0;
    this.imps = []; this.anims = []; this.sc = []; this.estilos = []; this.taxa = tl.s; this.parado = false;
  }
  Cena.prototype.M = function (el) {   /* posição e tamanho da carta no palco */
    if (!this.fixo) { var m = metrics(this.stage, el); return m.frame ? { x: m.frame.x, y: m.frame.y, w: m.frame.w, h: m.frame.h, k: m.k } : m; }   // arena: moldura pintada da carta
    var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, k: 1 };
  };
  Cena.prototype.ponto = function (C, f) { return { x: C.x + (f[0] - 0.5) * C.w, y: C.y + (f[1] - 0.5) * C.h }; };
  Cena.prototype.guarda = function (el, props) { var s = {}; props.forEach(function (p) { s[p] = el.style[p]; }); this.estilos.push([el, s]); };
  Cena.prototype.anim = function (el, kf, ms, easing) {   /* animação de carta que acompanha hit-stop e câmera lenta */
    if (!el || !el.animate) return null;
    var a = el.animate(kf, { duration: Math.max(1, ms), easing: easing || 'linear', fill: 'none' });
    try { if (this.taxa <= 0) a.pause(); else a.playbackRate = this.taxa; } catch (e) { /* sem suporte */ }
    this.anims.push(a); return a;
  };
  Cena.prototype.hit = function (ms) { this.hs = Math.max(this.hs, ms); };
  Cena.prototype.lento = function (ms, f, atraso) { this.l0 = this.r + (atraso || 0); this.l1 = this.l0 + ms; this.lf = f; };
  Cena.prototype.impacto = function (seq, fx, fy, extra) { var a = this.r, self = this; seq.forEach(function (q) { self.imps.push({ tipo: q[0], r0: a, r1: a + q[1], fx: fx, fy: fy, extra: extra, seed: (self.rnd() * 1e6) | 0 }); a += q[1]; }); };
  Cena.prototype.som = function (nome, a, b) { if (this.parado || !audio()) return; A.lista = this.sc; try { SOM[nome](A.ctx.currentTime + 0.012, a, b); } catch (e) { console.error(e); } A.lista = null; };
  Cena.prototype.rodar = function (FIM, evs, desenhar, resultado) {
    var self = this, tl = this.tl, g = this.g, stage = this.stage, st0 = stage.style.translate, sf0 = stage.style.filter;
    evs.sort(function (a, b) { return a.t - b.t; }); this.desenho = desenhar;
    return new Promise(function (resolve) {
      var pi = 0, ult = performance.now(), raf = 0, acabou = false, neg = false;
      function devolve() { self.estilos.forEach(function (q) { for (var p in q[1]) q[0].style[p] = q[1][p]; }); if (!self.fixo) { stage.style.translate = st0; stage.style.filter = sf0; } }
      function fim(cancelado) {
        if (acabou) return; acabou = true; self.parado = true; cancelAnimationFrame(raf);
        if (cancelado) { self.anims.forEach(function (a) { try { a.cancel(); } catch (e) {} }); self.sc.forEach(function (n) { try { n.stop(); } catch (e) {} }); }
        devolve(); resolve(typeof resultado === 'function' ? resultado() : resultado);
      }
      tl.stop = function () { fim(true); Timeline.prototype.stop.call(tl); };   /* GoghosFx.stopAll() cancela a cena e devolve as cartas */
      function quadro(agora) {
        if (acabou) return;
        var real = Math.min(0.05, Math.max(0, (agora - ult) / 1000)); ult = agora;
        var ef = real * 1000 * self.s, dt = ef, congelado = false; self.r += ef;
        if (self.hs > 0) { self.hs -= ef; dt = 0; congelado = true; }
        else if (self.r >= self.l0 && self.r < self.l1) dt = ef * lerp(self.lf, 1, ease((self.r - self.l0) / (self.l1 - self.l0)));
        self.dt = dt / 1000; self.t += dt;
        var nt = congelado ? 0 : self.s * (ef > 0 ? dt / ef : 1);   /* as animações das cartas acompanham o tempo da cena */
        if (Math.abs(nt - self.taxa) > 0.01) {
          self.taxa = nt;
          self.anims.forEach(function (a) { try { if (a.playState === 'finished') return; if (nt <= 0) a.pause(); else { a.playbackRate = nt; if (a.playState === 'paused') a.play(); } } catch (e) {} });
        }
        try { while (pi < evs.length && self.t >= evs[pi].t) evs[pi++].fn(self); } catch (e) { console.error(e); }
        g.setTransform(self.es, 0, 0, self.es, 0, 0); g.clearRect(0, 0, self.W, self.H);
        self.tremor = Math.max(0, self.tremor - real * 32);
        if (!self.fixo) stage.style.translate = self.tremor > 0.05 && !congelado ? ((Math.random() * 2 - 1) * self.tremor * self.k).toFixed(1) + 'px ' + ((Math.random() * 2 - 1) * self.tremor * self.k).toFixed(1) + 'px' : st0;
        var im = null, i; for (i = 0; i < self.imps.length; i++) if (self.r >= self.imps[i].r0 && self.r < self.imps[i].r1) { im = self.imps[i]; break; }
        var inv = !!(im && im.tipo === 'inv' && !self.fixo);   /* quadro negativo: o palco inteiro invertido, em tons de cinza */
        if (inv !== neg) { stage.style.filter = inv ? (sf0 ? sf0 + ' ' : '') + 'invert(1) grayscale(1) contrast(1.6)' : sf0; neg = inv; }
        try { if (im) quadroImpacto(self, im, inv); else desenhar(self); } catch (e) { console.error(e); }
        if (self.t >= FIM) { fim(false); tl.clean(); } else raf = requestAnimationFrame(quadro);
      }
      raf = requestAnimationFrame(quadro);
    });
  };
  function quadroImpacto(P, im, inv) {   /* quadros de impacto: chapado em preto e branco com linhas de mangá, ou o palco invertido */
    var g = P.g, W = P.W, H = P.H, R = Math.hypot(W, H);
    g.save();
    if (inv) { P.desenho(P); g.globalAlpha = 1; linhas(g, im.fx, im.fy, W, H, 54, R * 0.05, INK, im.seed, 1.3); }   /* depois de invertido, o preto vira branco */
    else { var pos = im.tipo !== 'neg'; g.fillStyle = pos ? '#fff' : INK; g.fillRect(0, 0, W, H); linhas(g, im.fx, im.fy, W, H, 80, R * 0.04, pos ? INK : '#fff', im.seed, 1.5); if (im.extra) im.extra(g, pos ? INK : '#fff'); }
    g.restore();
  }

  /* ═════════ DESENHOS (contorno preto, no estilo das cartas) ═════════ */
  function linhas(g, cx, cy, W, H, n, r0, cor, seed, esp) {   /* linhas de velocidade convergindo num ponto */
    var r = seeded(seed), R = Math.hypot(W, H); g.fillStyle = cor;
    for (var i = 0; i < n; i++) { var a = r() * PI2, w = (0.004 + r() * 0.012) * esp, ri = r0 * (0.8 + r() * 0.9); g.beginPath(); g.moveTo(cx + Math.cos(a - w) * R, cy + Math.sin(a - w) * R); g.lineTo(cx + Math.cos(a) * ri, cy + Math.sin(a) * ri); g.lineTo(cx + Math.cos(a + w) * R, cy + Math.sin(a + w) * R); g.closePath(); g.fill(); }
  }
  /* transparência "de grupo": desenha num rascunho e aplica o alfa de uma vez (sem ver as camadas de contorno por baixo) */
  var RASC = null;
  function isolado(g, a, cx, cy, hw, hh, fn) {
    if (a <= 0.01) return;
    if (a >= 0.99) { g.save(); fn(g); g.restore(); return; }
    var m = g.getTransform(), k = Math.hypot(m.a, m.b) || 1, w = Math.ceil(hw * 2 * k), h = Math.ceil(hh * 2 * k);
    if (w < 1 || h < 1) return;
    if (w > 3000 || h > 3000) { g.save(); g.globalAlpha = a; fn(g); g.restore(); return; }
    if (!RASC) RASC = document.createElement('canvas');
    if (RASC.width < w || RASC.height < h) { RASC.width = Math.max(RASC.width, w); RASC.height = Math.max(RASC.height, h); }
    var r = RASC.getContext('2d'); r.setTransform(1, 0, 0, 1, 0, 0); r.globalAlpha = 1; r.globalCompositeOperation = 'source-over'; r.clearRect(0, 0, w + 2, h + 2);
    r.setTransform(k, 0, 0, k, -(cx - hw) * k, -(cy - hh) * k); r.save(); fn(r); r.restore();
    g.save(); g.globalAlpha = a; g.drawImage(RASC, 0, 0, w, h, cx - hw, cy - hh, w / k, h / k); g.restore();
  }
  function texto(g, s, x, y, tam, cor, destaque, rot) {   /* igual ao .gfx-text: contorno preto e uma "sombra" colorida embaixo */
    if (tam < 2) return;
    var a = g.globalAlpha;
    if (a < 0.99) {
      var hw = medir(g, s, tam) / 2 + tam * 0.5, hh = tam * 0.9, sr = Math.abs(Math.sin(rot || 0)), cr = Math.abs(Math.cos(rot || 0)), bw = hw * cr + hh * sr, bh = hw * sr + hh * cr;
      g.save(); g.globalAlpha = 1; isolado(g, a, x, y, bw, bh, function (c) { texto0(c, s, x, y, tam, cor, destaque, rot); }); g.restore(); return;
    }
    texto0(g, s, x, y, tam, cor, destaque, rot);
  }
  function texto0(g, s, x, y, tam, cor, destaque, rot) {
    var o = tam * 0.07; g.save(); g.translate(x, y); if (rot) g.rotate(rot);
    g.font = tam + 'px ' + FONTE; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = o * 2.4; g.strokeStyle = INK;
    g.strokeText(s, 0, o * 2.6); g.fillStyle = INK; g.fillText(s, 0, o * 2.6);
    g.strokeText(s, 0, o * 1.6); g.fillStyle = destaque || INK; g.fillText(s, 0, o * 1.6);
    g.strokeText(s, 0, 0); g.fillStyle = cor; g.fillText(s, 0, 0);
    g.restore();
  }
  function medir(g, s, tam) { g.save(); g.font = tam + 'px ' + FONTE; var w = g.measureText(s).width; g.restore(); return w; }
  function dentro(P, x, meia) { return clamp(x, meia + 6, P.W - meia - 6); }
  function estrelaP(g, x, y, ro, ri, n, rot) { g.beginPath(); for (var i = 0; i < n * 2; i++) { var r = i % 2 ? ri : ro, a = rot + i * Math.PI / n; g.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r); } g.closePath(); }
  function tinta(g, w) { g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = w; g.strokeStyle = INK; g.stroke(); }
  function estouro(g, x, y, r, c1, c2, c3, rot, seed) {   /* estouro de quadrinho (como o SVG.burst do núcleo) */
    if (r < 2) return;
    var ga = g.globalAlpha; if (ga < 0.99) { g.save(); g.globalAlpha = 1; isolado(g, ga, x, y, r * 1.05, r * 1.05, function (c) { estouro(c, x, y, r, c1, c2, c3, rot, seed); }); g.restore(); return; }
    var s = seeded(seed || 7), n = 14, pts = [], i;
    for (i = 0; i < n * 2; i++) pts.push(i % 2 ? 0.5 + s() * 0.08 : 0.94 - s() * 0.14);
    g.save(); g.translate(x, y); g.rotate(rot || 0);
    var forma2 = function (k, rr) { g.beginPath(); for (var j = 0; j < n * 2; j++) { var a = j * Math.PI / n + rr; g.lineTo(Math.sin(a) * pts[j] * r * k, -Math.cos(a) * pts[j] * r * k); } g.closePath(); };
    forma2(1, 0); g.fillStyle = c1; g.fill(); tinta(g, r * 0.09);
    forma2(0.6, 0.14); g.fillStyle = c2; g.fill();
    estrelaP(g, 0, 0, r * 0.34, r * 0.14, 7, 0.17); g.fillStyle = c3; g.fill();
    g.restore();
  }
  function faisca(g, x, y, r, cor, rot) {   /* estrelinha de 4 pontas com contorno */
    if (r < 1) return;
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.beginPath();
    g.moveTo(0, -r); g.lineTo(r * 0.26, -r * 0.26); g.lineTo(r, 0); g.lineTo(r * 0.26, r * 0.26); g.lineTo(0, r); g.lineTo(-r * 0.26, r * 0.26); g.lineTo(-r, 0); g.lineTo(-r * 0.26, -r * 0.26); g.closePath();
    g.fillStyle = cor; g.fill(); tinta(g, Math.max(1.2, r * 0.17)); g.restore();
  }
  function anelT(g, x, y, r, cor, w) { g.beginPath(); g.arc(x, y, Math.max(1, r), 0, PI2); g.lineWidth = w * 2.1; g.strokeStyle = INK; g.stroke(); g.lineWidth = w; g.strokeStyle = cor; g.stroke(); }
  function nuvem(g, x, y, r, cor) {   /* fumacinha de quadrinho (três bolas com contorno) */
    if (r < 1) return;
    var B = [[-0.4, 0.15, 0.62], [0.1, -0.2, 0.78], [0.55, 0.15, 0.6]];
    g.beginPath(); B.forEach(function (b) { g.moveTo(x + b[0] * r + b[2] * r, y + b[1] * r); g.arc(x + b[0] * r, y + b[1] * r, b[2] * r, 0, PI2); });
    g.lineWidth = r * 0.22; g.strokeStyle = INK; g.stroke(); g.fillStyle = cor || '#fff'; g.fill();
  }
  function escurecer(g, W, H, a, buracos) {   /* penumbra com holofotes nas cartas */
    if (a <= 0.01) return;
    g.save(); g.fillStyle = 'rgba(8,8,18,' + a.toFixed(3) + ')'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'destination-out';
    buracos.forEach(function (b) { var r = Math.max(b.rx, b.ry), gr = g.createRadialGradient(0, 0, r * 0.55, 0, 0, r); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(b.x, b.y); g.scale(b.rx / r, b.ry / r); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, PI2); g.fill(); g.restore(); });
    g.restore();
  }
  function kira(g, x, y, r, a, rot) {   /* brilho nos olhos */
    if (a <= 0.01 || r < 1) return;
    g.save(); g.globalAlpha = clamp(a); g.globalCompositeOperation = 'lighter';
    var gr = g.createRadialGradient(x, y, 0, x, y, r * 1.8); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(170,255,255,0)'); g.fillStyle = gr; g.fillRect(x - r * 1.8, y - r * 1.8, r * 3.6, r * 3.6);
    g.globalCompositeOperation = 'source-over'; faisca(g, x, y, r, '#fff', rot || 0); g.restore();
  }
  function mira(g, x, y, r, rot, cor, a) {   /* retícula com anel, quatro traços, cantos e ponto central */
    if (a <= 0.01 || r < 2) return;
    if (a < 0.99) return isolado(g, a, x, y, r * 1.3, r * 1.3, function (c) { mira(c, x, y, r, rot, cor, 1); });
    var w = Math.max(2, r * 0.07);
    g.save(); g.translate(x, y); g.globalAlpha = clamp(a); g.lineCap = 'round'; g.lineJoin = 'round';
    for (var pass = 0; pass < 2; pass++) {
      g.strokeStyle = pass ? cor : INK; g.lineWidth = pass ? w : w * 2.2;
      g.save(); g.rotate(rot); g.beginPath(); g.arc(0, 0, r * 0.66, 0, PI2);
      [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(function (d) { g.moveTo(d[0] * r * 0.42, d[1] * r * 0.42); g.lineTo(d[0] * r * 0.98, d[1] * r * 0.98); }); g.stroke(); g.restore();
      g.beginPath(); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (d) { var c = r * 1.12, l = r * 0.3; g.moveTo(d[0] * c, d[1] * (c - l)); g.lineTo(d[0] * c, d[1] * c); g.lineTo(d[0] * (c - l), d[1] * c); }); g.stroke();
    }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, r * 0.08, 0, PI2); g.fill(); g.lineWidth = w * 0.8; g.strokeStyle = INK; g.stroke();
    g.restore();
  }
  function placa(g, P, cx, cy, w, h, titulo, sub, u, sair, gelo) {   /* placa militar com faixas de perigo (nome do golpe) */
    var e = easeOut(u), o = ease(sair || 0); if (e <= 0.01 || o >= 0.99) return;
    var px = dentro(P, cx, w / 2) - (1 - e) * w * 0.5 + o * w * 0.3, a = clamp(e * 1.6) * (1 - o);
    isolado(g, a, px, cy, w / 2 + h * 0.4, h * 0.95, function (c) { placa0(c, px, cy, w, h, titulo, sub, gelo); });
  }
  function placa0(g, px, cy, w, h, titulo, sub, gelo) {
    g.save(); g.translate(px, cy); g.rotate(-0.035);
    var forma2 = function () { g.beginPath(); g.moveTo(-w / 2 + h * 0.32, -h / 2); g.lineTo(w / 2, -h / 2); g.lineTo(w / 2 - h * 0.32, h / 2); g.lineTo(-w / 2, h / 2); g.closePath(); };
    g.save(); g.translate(h * 0.08, h * 0.12); forma2(); g.fillStyle = 'rgba(10,10,16,.4)'; g.fill(); g.restore();
    forma2(); var gr = g.createLinearGradient(0, -h / 2, 0, h / 2); gr.addColorStop(0, gelo ? '#d8ffff' : '#8fa894'); gr.addColorStop(1, gelo ? AZUL : '#4d5f50'); g.fillStyle = gr; g.fill();
    g.save(); forma2(); g.clip(); g.fillStyle = INK;   /* faixas de perigo nas pontas */
    for (var s = -1; s <= 1; s += 2) { var x0 = s < 0 ? -w / 2 : w / 2 - h * 0.95; g.save(); g.beginPath(); g.rect(x0, -h / 2, h * 0.95, h); g.clip(); g.fillStyle = OURO; g.fillRect(x0, -h / 2, h * 0.95, h); g.fillStyle = INK; for (var k = -3; k < 6; k++) { g.beginPath(); g.moveTo(x0 + k * h * 0.32, h / 2); g.lineTo(x0 + k * h * 0.32 + h * 0.16, h / 2); g.lineTo(x0 + k * h * 0.32 + h * 0.16 + h, -h / 2); g.lineTo(x0 + k * h * 0.32 + h, -h / 2); g.closePath(); g.fill(); } g.restore(); }
    g.restore();
    forma2(); tinta(g, h * 0.08);
    texto(g, titulo, 0, sub ? -h * 0.1 : 0, h * (sub ? 0.5 : 0.58), '#fff7c8', gelo ? AZUL : LARANJA);
    if (sub) texto(g, sub, 0, h * 0.31, h * 0.24, gelo ? '#fff' : GELO, gelo ? AZUL : AZUL);
    g.restore();
  }
  /* o AK-47 em coordenadas próprias (como o SVG da v0.3: viewBox 260×96, empunhadura em (100,40), cano em (258,34)) */
  var FUZIL = {
    coronha: new Path2D('M4 36 L84 28 L84 56 L16 74 Q6 70 4 60 Z'), caixa: new Path2D('M80 22 L168 22 L172 44 L80 48 Z'), guarda: new Path2D('M166 24 L218 26 L218 44 L170 44 Z'),
    cano: new Path2D('M214 31 L252 31 Q254 34 252 37 L214 37 Z'), gas: new Path2D('M168 16 L216 16 Q219 19 216 22 L168 22 Z'), freio: new Path2D('M246 26 L260 26 L260 42 L246 42 Z'),
    massa: new Path2D('M232 27 L238 11 L244 27 Z'), alca: new Path2D('M146 22 L152 15 L160 15 L162 22 Z'), punho: new Path2D('M106 46 L128 46 L124 82 Q116 88 108 82 Z'),
    pente: new Path2D('M134 46 L158 46 L176 88 Q164 98 152 92 Q142 70 134 46 Z'), gatilho: new Path2D('M130 48 Q132 62 140 60')
  };
  function fuzil(g) {
    var gr = function (a, b) { var l = g.createLinearGradient(0, a, 0, b); return l; };
    var mad = gr(20, 80); mad.addColorStop(0, '#e2ab72'); mad.addColorStop(1, '#8c5430');
    var met = gr(14, 50); met.addColorStop(0, '#9aa6b4'); met.addColorStop(1, '#3a414b');
    var pen = gr(46, 96); pen.addColorStop(0, '#d87a3a'); pen.addColorStop(1, '#8a3c18');
    g.lineJoin = 'round'; g.lineCap = 'round';
    var parte = function (p, f) { g.fillStyle = f; g.fill(p); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(p); };
    parte(FUZIL.gas, met); parte(FUZIL.cano, met); parte(FUZIL.freio, '#2c3139'); parte(FUZIL.massa, '#2c3139');
    parte(FUZIL.coronha, mad); parte(FUZIL.pente, pen); parte(FUZIL.punho, mad); parte(FUZIL.caixa, met); parte(FUZIL.alca, '#2c3139'); parte(FUZIL.guarda, mad);
    g.lineWidth = 4; g.strokeStyle = INK; g.stroke(FUZIL.gatilho);
    g.lineWidth = 1.6; g.strokeStyle = 'rgba(90,50,24,.55)'; g.beginPath(); g.moveTo(14, 44); g.lineTo(76, 38); g.moveTo(18, 56); g.lineTo(78, 47); g.moveTo(174, 31); g.lineTo(214, 32); g.moveTo(140, 56); g.lineTo(158, 86); g.stroke();   /* veios da madeira e do pente */
    g.lineWidth = 3; g.strokeStyle = 'rgba(223,230,240,.75)'; g.beginPath(); g.moveTo(88, 27); g.lineTo(162, 27); g.moveTo(170, 18.5); g.lineTo(212, 18.5); g.stroke();   /* brilho do metal */
    g.fillStyle = INK; [[96, 36], [150, 38]].forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 2.2, 0, PI2); g.fill(); });
  }
  function capsula(g, x, y, s, rot, a) { g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.rotate(rot); var l = g.createLinearGradient(0, -s * 0.25, 0, s * 0.25); l.addColorStop(0, '#ffec9a'); l.addColorStop(1, '#d9962f'); g.beginPath(); g.rect(-s * 0.5, -s * 0.2, s * 0.78, s * 0.4); g.fillStyle = l; g.fill(); tinta(g, Math.max(1, s * 0.1)); g.beginPath(); g.rect(s * 0.28, -s * 0.15, s * 0.2, s * 0.3); g.fillStyle = '#c98a2e'; g.fill(); tinta(g, Math.max(1, s * 0.08)); g.restore(); }
  function furo(g, x, y, r, seed, a) {   /* buraco de bala na carta */
    if (a <= 0.01) return;
    if (a < 0.99) return isolado(g, a, x, y, r * 3.2, r * 3.2, function (c) { furo(c, x, y, r, seed, 1); });
    var s = seeded(seed), i; g.save(); g.translate(x, y);
    g.strokeStyle = INK; g.lineWidth = Math.max(1, r * 0.22); g.lineCap = 'round'; g.beginPath();
    for (i = 0; i < 4; i++) { var an = s() * PI2, l = r * (1.6 + s() * 1.4); g.moveTo(Math.cos(an) * r, Math.sin(an) * r); g.lineTo(Math.cos(an + 0.2) * l * 0.6, Math.sin(an + 0.2) * l * 0.6); g.lineTo(Math.cos(an - 0.1) * l, Math.sin(an - 0.1) * l); } g.stroke();
    g.beginPath(); for (i = 0; i < 12; i++) { var b = i / 12 * PI2, rr = r * (1.35 + s() * 0.35); g.lineTo(Math.cos(b) * rr, Math.sin(b) * rr); } g.closePath(); g.fillStyle = '#fff3d6'; g.fill(); tinta(g, Math.max(1, r * 0.16));
    g.beginPath(); for (i = 0; i < 10; i++) { var c = i / 10 * PI2, r2 = r * (0.8 + s() * 0.3); g.lineTo(Math.cos(c) * r2, Math.sin(c) * r2); } g.closePath(); g.fillStyle = '#1a1018'; g.fill();
    g.restore();
  }
  var ADAGA = { lamina: new Path2D('M0 -64 L13 -16 L13 14 L-13 14 L-13 -16 Z'), guarda: new Path2D('M-34 14 L34 14 L28 28 L-28 28 Z'), cabo: new Path2D('M-7 28 L7 28 L7 58 L-7 58 Z') };
  function adaga(g, x, y, s, rot, a) {   /* a adaga do assassino (ponta para cima em coordenadas próprias) */
    if (a <= 0.01) return;
    if (a < 0.99) return isolado(g, a, x, y, s * 0.62, s * 0.62, function (c) { adaga(c, x, y, s, rot, 1); });
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(s / 130, s / 130); g.lineJoin = 'round';
    var p = function (path, f) { g.fillStyle = f; g.fill(path); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(path); };
    p(ADAGA.lamina, '#cfd6e2'); p(ADAGA.guarda, '#59616b'); p(ADAGA.cabo, '#a8743e');
    g.beginPath(); g.arc(0, 64, 8, 0, PI2); g.fillStyle = OURO; g.fill(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.moveTo(0, -52); g.lineTo(0, 6); g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,.85)'; g.stroke();
    g.restore();
  }
  function proibido(g, x, y, r, rot, a, comAdaga) {   /* círculo cortado (a barra "/" repete a da estrela da habilidade) */
    if (a <= 0.01 || r < 2) return;
    if (a < 0.99) return isolado(g, a, x, y, r * 1.3, r * 1.3, function (c) { proibido(c, x, y, r, rot, 1, comAdaga); });
    g.save(); g.translate(x, y); g.rotate(rot || 0);
    if (comAdaga) adaga(g, 0, 0, r * 1.3, 0.61, 1);
    var k = r / 76; g.lineCap = 'round';
    g.beginPath(); g.arc(0, 0, r, 0, PI2); g.lineWidth = 30 * k; g.strokeStyle = INK; g.stroke(); g.lineWidth = 17 * k; g.strokeStyle = VERMELHO; g.stroke();
    g.beginPath(); g.moveTo(-54 * k, 54 * k); g.lineTo(54 * k, -54 * k); g.lineWidth = 30 * k; g.strokeStyle = INK; g.stroke(); g.lineWidth = 17 * k; g.strokeStyle = VERMELHO; g.stroke();
    g.restore();
  }
  function emblema(g, x, y, s, rot, a) {   /* a estrela da habilidade: carinha "x x" cortada por uma barra */
    if (a <= 0.01 || s < 2) return;
    if (a < 0.99) return isolado(g, a, x, y, s * 0.62, s * 0.62, function (c) { emblema(c, x, y, s, rot, 1); });
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(s / 100, s / 100); g.translate(-50, -53);
    var l = g.createLinearGradient(0, 0, 100, 100); l.addColorStop(0, '#f2c79a'); l.addColorStop(1, '#b87089');
    estrelaP(g, 50, 53, 47, 24, 5, 0); g.fillStyle = l; g.fill(); tinta(g, 6);
    estrelaP(g, 50, 53, 33, 16, 5, 0); g.fillStyle = '#453c4a'; g.fill();
    g.strokeStyle = '#f4d98a'; g.lineWidth = 4.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(37, 46); g.lineTo(45, 54); g.moveTo(45, 46); g.lineTo(37, 54); g.moveTo(55, 46); g.lineTo(63, 54); g.moveTo(63, 46); g.lineTo(55, 54); g.moveTo(41, 63); g.quadraticCurveTo(50, 57, 59, 63); g.stroke();
    g.beginPath(); g.moveTo(30, 73); g.lineTo(72, 35); g.lineWidth = 12; g.strokeStyle = INK; g.stroke(); g.lineWidth = 6.5; g.strokeStyle = '#e8a07a'; g.stroke();
    g.restore();
  }
  function hexagono(g, x, y, r) { g.beginPath(); for (var i = 0; i < 6; i++) { var a = Math.PI / 6 + i * Math.PI / 3; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); }
  function favo(r) { var q = r * 0.34, C = [[0, 0]]; for (var i = 0; i < 6; i++) C.push([Math.cos(i * Math.PI / 3 + Math.PI / 6) * q * 1.76, Math.sin(i * Math.PI / 3 + Math.PI / 6) * q * 1.76]); return { q: q, C: C }; }
  function barreira(g, x, y, r, ang, abre, a, t, flash, rachas) {   /* escudo em favo de hexágonos azul-gelo, de frente para quem ataca */
    if (a <= 0.01 || abre <= 0.01) return;
    if (a < 0.99) return isolado(g, a, x, y, r * 1.25, r * 1.25, function (c) { barreira(c, x, y, r, ang, abre, 1, t, flash, rachas); });
    var F = favo(r), q = F.q;
    g.save(); g.translate(x, y); g.rotate(ang); g.scale(0.58, 1);
    var gl = g.createRadialGradient(0, 0, 0, 0, 0, r * 1.15); gl.addColorStop(0, 'rgba(170,255,255,' + (0.35 * abre).toFixed(3) + ')'); gl.addColorStop(1, 'rgba(91,143,240,0)');
    g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = gl; g.beginPath(); g.arc(0, 0, r * 1.15, 0, PI2); g.fill(); g.restore();
    F.C.forEach(function (c, k) {
      var e = pop(clamp((abre - k * 0.07) / 0.45)); if (e <= 0.01) return;
      var rr = q * 0.97 * e, fl = 0.8 + 0.2 * Math.sin(t / 55 + k * 1.7), lz = g.createLinearGradient(c[0], c[1] - rr, c[0], c[1] + rr);
      lz.addColorStop(0, 'rgba(232,255,255,' + (0.75 * fl).toFixed(3) + ')'); lz.addColorStop(1, 'rgba(91,143,240,' + (0.55 * fl).toFixed(3) + ')');
      hexagono(g, c[0], c[1], rr); g.fillStyle = lz; g.fill();
      if (flash > 0.01) { g.fillStyle = 'rgba(255,255,255,' + clamp(flash).toFixed(3) + ')'; g.fill(); }
      g.lineJoin = 'round'; g.lineWidth = q * 0.2; g.strokeStyle = INK; g.stroke(); g.lineWidth = q * 0.08; g.strokeStyle = '#fff'; g.stroke();
      g.beginPath(); g.moveTo(c[0] - rr * 0.45, c[1] - rr * 0.5); g.lineTo(c[0] + rr * 0.05, c[1] - rr * 0.72); g.lineWidth = q * 0.07; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineCap = 'round'; g.stroke();   /* reflexo */
    });
    if (rachas > 0.01) {   /* rachaduras no hexágono do meio, onde a adaga bateu */
      var sR = seeded(77); g.lineCap = 'round'; g.lineJoin = 'round';
      for (var p = 0; p < 2; p++) { g.beginPath(); for (var k = 0; k < 6; k++) { var an = k / 6 * PI2 + sR() * 0.5, l = q * 0.95 * clamp(rachas * 1.4 - k * 0.05); g.moveTo(0, 0); g.lineTo(Math.cos(an + 0.25) * l * 0.5, Math.sin(an + 0.25) * l * 0.5); g.lineTo(Math.cos(an) * l, Math.sin(an) * l); } g.lineWidth = p ? q * 0.05 : q * 0.13; g.strokeStyle = p ? '#fff' : INK; g.stroke(); }
    }
    g.restore();
  }
  function barreiraChapada(g, x, y, r, ang, cor) {   /* silhueta do escudo nos quadros de impacto */
    var F = favo(r); g.save(); g.translate(x, y); g.rotate(ang); g.scale(0.58, 1); g.fillStyle = cor;
    F.C.forEach(function (c) { hexagono(g, c[0], c[1], F.q * 0.9); g.fill(); }); g.restore();
  }

  /* partículas simples: risco (traço de luz), caco (lasca com contorno), faisca, fumaca (nuvem com contorno) */
  function pt(L, p) { p.age = 0; L.push(p); }
  function passoPt(L, dt) {
    for (var i = L.length - 1; i >= 0; i--) {
      var p = L[i]; p.age += dt * 1000; if (p.age >= p.life) { L.splice(i, 1); continue; }
      var k = Math.exp(-(p.atr || 0) * dt); p.vx *= k; p.vy *= k; p.vy += (p.ay || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.vr) p.rot += p.vr * dt;
    }
  }
  function desenharPt(g, L) {
    for (var i = 0; i < L.length; i++) {
      var p = L[i], u = p.age / p.life, al = u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4;
      if (p.f === 'risco') { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = al; g.strokeStyle = p.cor; g.lineWidth = p.s; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * (p.len || 0.03), p.y - p.vy * (p.len || 0.03)); g.stroke(); g.restore(); }
      else if (p.f === 'caco') { g.save(); g.globalAlpha = al; g.translate(p.x, p.y); g.rotate(p.rot); g.beginPath(); g.moveTo(0, -p.s); g.lineTo(p.s * 0.8, p.s * 0.2); g.lineTo(-p.s * 0.2, p.s * 0.9); g.lineTo(-p.s * 0.7, -p.s * 0.1); g.closePath(); g.fillStyle = p.cor; g.fill(); tinta(g, Math.max(1, p.s * 0.28)); g.restore(); }
      else if (p.f === 'faisca') { g.save(); g.globalAlpha = al; faisca(g, p.x, p.y, p.s * (1 - 0.5 * u), p.cor, p.rot || 0); g.restore(); }
      else if (p.f === 'fumaca') { g.save(); g.globalAlpha = al * (p.a == null ? 1 : p.a); nuvem(g, p.x, p.y, p.s * (1 + (p.cresce || 0.8) * u), p.cor); g.restore(); }
    }
  }
  function aneis(g, A2, t) { for (var i = A2.length - 1; i >= 0; i--) { var a = A2[i], u = (t - a.t0) / a.dur; if (u >= 1) { A2.splice(i, 1); continue; } if (u < 0) continue; g.globalAlpha = 1 - u; anelT(g, a.x, a.y, lerp(a.r0, a.r1, easeOut(u)), a.cor, a.w * (1 - 0.6 * u)); g.globalAlpha = 1; } }

  /* ═════════ ATAQUE · AK-47 ═════════ */
  function attack(o) {
    var src = o.source, tgt = o.target;
    if (reduced()) return simple(o, 'RATATATÁ!', '#f6d27a', o.onImpact);
    var P = new Cena(o, src), S = P.M(src), T = P.M(tgt), U = unit(T), Uu = Math.max(0.9, U), rnd = P.rnd, W = P.W, H = P.H, g0 = P.g;
    var dx = T.x - S.x, dy = T.y - S.y, dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist, phi = Math.atan2(dy, dx), flip = dx < 0 ? -1 : 1;
    var rw = clamp(S.w * 1.4, 140, 360), sc = rw / 260;
    var B = { x: S.x + ux * S.w * 0.52, y: S.y + uy * S.w * 0.52 + S.h * 0.17 };   /* empunhadura */
    var rotv = function (a, b) { return { x: a * Math.cos(phi) - b * Math.sin(phi), y: a * Math.sin(phi) + b * Math.cos(phi) }; };
    var N = 9, tS = 320, gap = 58, voo = 70, tiros = [], i;
    for (i = 0; i < N; i++) tiros.push(tS + i * gap);
    var tHit = tiros[N - 1] + voo, FIM = tHit + 1050, piso = S.y + S.h * 0.5 + 6 * Uu;
    var dano = o.damage != null ? Math.max(0, Math.round(+o.damage)) : null, parte = dano != null ? Math.floor(dano / N) : 0;
    var Q = tiros.map(function (t, j) { return j === N - 1 ? { x: 0, y: -T.h * 0.04 } : { x: (rnd() - 0.5) * T.w * 0.62, y: (rnd() - 0.5) * T.h * 0.6 }; });   /* onde cada bala acerta (relativo ao centro do alvo) */
    var L = [], LF = [], AN = [], furos = [], caps = [], chips = [], disparos = [], acertos = [], banner = false, tFinal = null, nHits = 0, tCont = -999;
    var bfS = filtroBase(src), bfT = filtroBase(tgt), lean = ux >= 0 ? 3 : -3, Mt = null;
    P.guarda(src, ['translate', 'rotate', 'filter']); P.guarda(tgt, ['translate', 'rotate', 'filter']);
    var palavra = 'RATATATÁ!', tamP = 70 * U, wP = medir(g0, palavra, tamP), xP = dentro(P, T.x + T.w * 0.05, wP / 2 + tamP * 0.3), yP = Math.max(tamP * 0.9, T.y - T.h * 0.64), letras = [], acc = 0;
    for (i = 0; i < palavra.length; i++) { var wl = medir(g0, palavra[i], tamP); letras.push({ c: palavra[i], x: xP - wP / 2 + acc + wl / 2, rot: (rnd() - 0.5) * 0.4, dy: (rnd() - 0.5) * tamP * 0.18 }); acc += wl; }
    var arma = function (t) {   /* pose do fuzil: presença, recuo e subida do cano */
      var pres = easeOut(clamp((t - 40) / 240)) * (1 - ease(clamp((t - tHit - 160) / 260))), rc = 0;
      disparos.forEach(function (d) { rc += forma(t - d.t, 6, 38); });
      rc = Math.min(1.4, rc);
      var off = -28 * (1 - pres) - 11 * Math.max(0.8, U) * rc;
      return { pres: pres, rc: rc, x: B.x + ux * off, y: B.y + uy * off, ang: phi - flip * 0.07 * rc, esc: lerp(0.4, 1, pop(clamp((t - 40) / 240))) };
    };
    var boca = function (a) { var v = rotv(158 * sc * a.esc, -6 * sc * flip * a.esc); return { x: a.x + v.x, y: a.y + v.y }; };
    var ejecao = function (a) { var v = rotv(18 * sc * a.esc, -16 * sc * flip * a.esc); return { x: a.x + v.x, y: a.y + v.y }; };
    var extra = function (g, cor) {   /* quadro de impacto: a última bala */
      var m = Mt || B; g.strokeStyle = cor; g.lineCap = 'round'; g.lineWidth = 9 * U; g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(T.x, T.y); g.stroke();
      g.fillStyle = cor; estrelaP(g, T.x, T.y, 120 * U, 52 * U, 12, 0.2); g.fill(); estrelaP(g, m.x, m.y, 50 * U, 20 * U, 8, phi); g.fill();
    };
    var ev = [
      { t: 0, fn: function () { P.som('trava'); } },
      { t: 40, fn: function () { P.som('engatilha'); } },
      { t: 60, fn: function () { banner = true; P.som('faixa'); } },
      { t: 120, fn: function () { P.som('laser'); } }
    ];
    tiros.forEach(function (tf, j) {
      ev.push({ t: tf, fn: function (P2) {
        var a = arma(P2.t), m = boca(a), e = ejecao(a); disparos.push({ t: P2.t, m: m, q: Q[j], rot: rnd() * PI2, v: j % 3 }); P2.som('tiro', j);
        pt(LF, { f: 'fumaca', cor: '#fff', x: m.x, y: m.y, vx: ux * rnd(40, 90) * Uu, vy: uy * rnd(40, 90) * Uu - 30 * Uu, atr: 2, s: rnd(5, 8) * Uu, cresce: 1.6, life: rnd(420, 620), a: 0.85 });
        var vc = rotv(-0.35, -flip), vl = Math.hypot(vc.x, vc.y) || 1, sp = rnd(220, 340) * Uu;
        caps.push({ x: e.x, y: e.y, vx: vc.x / vl * sp, vy: vc.y / vl * sp - 140 * Uu, rot: rnd() * PI2, vr: rnd(-18, 18), q: 0 });
      } });
      ev.push({ t: tf + voo, fn: function (P2) {
        var q = Q[j], ultima = j === N - 1, hx = T.x + q.x, hy = T.y + q.y; nHits = j + 1; tCont = P2.t; acertos.push({ t: P2.t, j: j });
        P2.som('acerto'); furos.push({ x: q.x, y: q.y, seed: (rnd() * 1e6) | 0, t0: P2.t, r: rnd(5, 7.5) * U });
        for (var k = 0; k < (ultima ? 0 : 5); k++) { var an = rnd() * PI2, v = rnd(160, 420) * U; pt(L, { f: k % 2 ? 'risco' : 'faisca', cor: k % 2 ? '#fff6a8' : (k % 4 ? AMARELO : '#fff'), x: hx, y: hy, vx: Math.cos(an) * v, vy: Math.sin(an) * v, atr: 3, s: k % 2 ? 2.4 * U : rnd(7, 11) * U, rot: rnd() * PI2, life: rnd(180, 320), len: 0.03 }); }
        pt(LF, { f: 'fumaca', cor: '#f4f0ea', x: hx, y: hy, vx: -ux * 40 * U, vy: -50 * U, atr: 2, s: rnd(5, 8) * U, cresce: 1.2, life: 420, a: 0.9 });
        if (dano != null) chips.push({ t0: P2.t, x: hx, y: hy - 16 * U, dx: (j % 2 ? 1 : -1) * rnd(18, 40) * U, ult: ultima, txt: '−' + (ultima ? dano - parte * (N - 1) : parte) });
        if (j % 3 === 0 && !ultima) P2.tremor = Math.max(P2.tremor, 2.6);
        if (ultima) {
          tFinal = P2.t; Mt = disparos[N - 1].m; P2.som('final'); P2.hit(110); P2.lento(420, 0.3, 110); P2.impacto([['pos', 40], ['neg', 40], ['inv', 34]], T.x, T.y, extra); P2.tremor = 10;
          AN.push({ t0: P2.t, x: T.x, y: T.y, r0: 20 * U, r1: 160 * U, cor: '#fff', w: 7 * U, dur: 500 }, { t0: P2.t + 100, x: T.x, y: T.y, r0: 20 * U, r1: 205 * U, cor: VERMELHO, w: 6 * U, dur: 500 });
          for (k = 0; k < 12; k++) { var a2 = rnd() * PI2, v2 = rnd(260, 620) * U; pt(L, { f: 'caco', cor: k % 3 === 2 ? '#c9a2ff' : (k % 2 ? '#e8edf7' : OURO), x: T.x, y: T.y, vx: Math.cos(a2) * v2, vy: Math.sin(a2) * v2 - 160 * U, ay: 1300 * U, atr: 0.6, s: rnd(6, 11) * U, rot: rnd() * PI2, vr: rnd(-12, 12), life: rnd(650, 950) }); }
          for (k = 0; k < 6; k++) pt(L, { f: 'faisca', cor: k % 2 ? GELO : '#fff', x: T.x + (rnd() - 0.5) * T.w * 1.3, y: T.y + (rnd() - 0.5) * T.h, vx: 0, vy: -20 * U, s: rnd(12, 20) * U, rot: rnd(), life: 520 });
          if (o.onImpact) { try { o.onImpact(); } catch (x) { console.error(x); } }
        }
      } });
    });
    ev.push({ t: tHit + 380, fn: function (P2) { P2.som('fumaca'); var a = arma(P2.t), m = boca(a); for (var k = 0; k < 3; k++) pt(LF, { f: 'fumaca', cor: '#fff', x: m.x, y: m.y, vx: rnd(-14, 14) * Uu, vy: -rnd(40, 70) * Uu, atr: 0.8, s: rnd(6, 9) * Uu, cresce: 1.8, life: rnd(700, 950), a: 0.8 }); } });

    function desenhar(P2) {
      var g = P2.g, t = P2.t, dt = P2.dt, fimA = 1 - ease(clamp((t - (FIM - 420)) / 420)), a = arma(t);
      /* Mike: inclina, brilha e recua a cada tiro */
      var ap = ease(clamp(t / 260)) * (1 - ease(clamp((t - tHit - 140) / 380)));
      src.style.translate = (ux * 8 * ap - ux * 3 * a.rc).toFixed(1) + 'px ' + (uy * 8 * ap - uy * 3 * a.rc).toFixed(1) + 'px';
      src.style.rotate = (lean * ap * (1 - 0.6 * Math.min(1, a.rc))).toFixed(2) + 'deg';
      src.style.filter = bfS + 'drop-shadow(0 0 ' + (14 * ap).toFixed(1) + 'px rgba(255,228,94,' + (0.9 * ap).toFixed(2) + '))';
      /* alvo: treme a cada bala e é jogado para trás na última */
      var tx = 0, ty = 0, fl = 0, rotA = 0;
      acertos.forEach(function (h) { var f = forma(t - h.t, 10, 70) * (h.j === N - 1 ? 0 : 1); tx += ux * 6 * f; ty += uy * 6 * f; fl = Math.max(fl, Math.exp(-(t - h.t) / 60) * 0.45); });
      if (tFinal != null) { var kb = forma(t - tFinal, 30, 260); tx += ux * 22 * U * kb; ty += uy * 22 * U * kb; rotA = (ux >= 0 ? 4 : -4) * kb; fl = Math.max(fl, Math.exp(-(t - tFinal) / 120) * 1.3); }
      tgt.style.translate = tx.toFixed(1) + 'px ' + ty.toFixed(1) + 'px'; tgt.style.rotate = rotA.toFixed(2) + 'deg';
      tgt.style.filter = fl > 0.02 ? bfT + 'brightness(' + (1 + fl).toFixed(2) + ') saturate(' + (1 - 0.45 * Math.min(1, fl)).toFixed(2) + ')' : '';
      /* penumbra com holofotes */
      escurecer(g, W, H, 0.4 * ease(clamp(t / 300)) * fimA, [{ x: S.x, y: S.y, rx: S.w * 0.95, ry: S.h * 0.85 }, { x: T.x, y: T.y, rx: T.w * 0.95, ry: T.h * 0.85 }]);
      var Tc = { x: T.x + tx, y: T.y + ty };
      /* olhos do Mike brilham */
      if (t > 60 && t < 380) ARTE.olhos.forEach(function (f, k) { var p = P2.ponto(S, f); kira(g, p.x + ux * 8 * ap, p.y + uy * 8 * ap, 11 * Math.max(0.8, U) * Math.sin(Math.PI * clamp((t - 60 - k * 40) / 260)), 1, 0.3); });
      /* laser da mira */
      if (t >= 120 && t < tHit + 60) {
        var m0 = boca(a), al = clamp((t - 120) / 80) * (t < tHit ? 1 : 1 - (t - tHit) / 60), jx = Math.sin(t / 37) * 3 * U, jy = Math.cos(t / 29) * 3 * U;
        g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.globalAlpha = al * 0.35; g.strokeStyle = VERMELHO; g.lineWidth = 6 * U; g.beginPath(); g.moveTo(m0.x, m0.y); g.lineTo(Tc.x + jx, Tc.y + jy); g.stroke();
        g.globalAlpha = al; g.lineWidth = 1.6 * U; g.strokeStyle = '#ff9aa8'; g.stroke();
        var gr = g.createRadialGradient(Tc.x + jx, Tc.y + jy, 0, Tc.x + jx, Tc.y + jy, 12 * U); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,77,109,.9)'); gr.addColorStop(1, 'rgba(255,77,109,0)'); g.fillStyle = gr; g.fillRect(Tc.x + jx - 12 * U, Tc.y + jy - 12 * U, 24 * U, 24 * U); g.restore();
      }
      /* a mira trava no alvo */
      var cs = Math.max(T.w * 0.7, 75);
      if (t < tHit + 420) {
        var pulso = 0; acertos.forEach(function (h) { pulso += forma(t - h.t, 8, 50); });
        var fe = t < tHit + 80 ? 1 : 1 - (t - tHit - 80) / 340, rr = cs * lerp(2.7, 1, easeOut(t / 300)) * (1 + 0.1 * Math.min(1, pulso)) * (t < tHit + 80 ? 1 : 1 + 0.6 * (1 - fe)), rot = lerp(2.6, 0, easeOut(t / 300)) + (t > tHit + 80 ? (1 - fe) * 0.8 : 0);
        mira(g, Tc.x, Tc.y, rr, rot, VERMELHO, clamp(t / 120) * fe);
        if (t > 260 && t < tHit + 80) texto(g, 'TRAVADO', Tc.x, Tc.y + cs * 1.35, 20 * Math.max(0.85, U), '#fff', VERMELHO);
      }
      /* fumaça atrás do resto */
      passoPt(LF, dt); desenharPt(g, LF);
      /* furos de bala (presos na carta do alvo) */
      furos.forEach(function (f) { furo(g, Tc.x + f.x, Tc.y + f.y, f.r, f.seed, (1 - ease(clamp((t - tHit - 520) / 360))) * clamp((t - f.t0) / 40)); });
      /* traçantes */
      disparos.forEach(function (d) {
        var u = (t - d.t) / voo; if (u < 0 || u > 1.15) return;
        var qx = T.x + d.q.x + tx, qy = T.y + d.q.y + ty, vx = qx - d.m.x, vy = qy - d.m.y, len = Math.hypot(vx, vy) || 1, h = Math.min(1, u), cab = { x: d.m.x + vx * h, y: d.m.y + vy * h }, cl = Math.min(len * h, 110 * Uu), cau = { x: cab.x - vx / len * cl, y: cab.y - vy / len * cl };
        var al2 = u > 1 ? 1 - (u - 1) / 0.15 : 1; g.save(); g.globalAlpha = al2; g.lineCap = 'round';
        [[7 * Uu, INK], [4.4 * Uu, LARANJA], [1.8 * Uu, '#fff6a8']].forEach(function (s) { g.lineWidth = s[0]; g.strokeStyle = s[1]; g.beginPath(); g.moveTo(cau.x, cau.y); g.lineTo(cab.x, cab.y); g.stroke(); });
        g.restore();
      });
      /* o fuzil */
      if (a.pres > 0.01) {
        isolado(g, clamp(a.pres * 1.3), a.x, a.y, rw * 0.72, rw * 0.72, function (c) { c.translate(a.x, a.y); c.rotate(a.ang); c.scale(sc * a.esc, sc * a.esc * flip); c.translate(-100, -40); fuzil(c); });
      }
      /* clarões no cano */
      disparos.forEach(function (d) {
        var s = t - d.t; if (s < 0 || s > 55) return; var u = s / 55, m = boca(a);
        g.save(); g.translate(m.x, m.y); g.rotate(phi); g.scale(1.5, 1); estouro(g, rw * 0.11, 0, rw * 0.2 * (u < 0.35 ? lerp(0.3, 1.1, u / 0.35) : lerp(1.1, 0.6, (u - 0.35) / 0.65)), AMARELO, '#fff', LARANJA, d.rot, 11 + d.v); g.restore();
      });
      /* cápsulas que pulam do fuzil e quicam no chão */
      caps.forEach(function (c) {
        if (dt > 0) { c.vy += 1400 * Uu * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt; if (c.y > piso && c.vy > 0) { c.y = piso; c.vy *= -0.38; c.vx *= 0.55; c.vr *= 0.6; if (c.q < 2) { P2.som('capsula', c.q ? 0.5 : 1); c.q++; } } }
        capsula(g, c.x, c.y, 26 * Uu * 0.5, c.rot, 1 - ease(clamp((t - tHit - 600) / 300)));
      });
      /* estouro final */
      if (tFinal != null) { var sf = t - tFinal; if (sf < 420) { var u3 = sf / 420; g.save(); g.globalAlpha = u3 < 0.62 ? 1 : 1 - (u3 - 0.62) / 0.38; estouro(g, Tc.x, Tc.y - T.h * 0.04, 135 * U * (u3 < 0.35 ? lerp(0.2, 1.2, u3 / 0.35) : lerp(1.2, 1, (u3 - 0.35) / 0.65)), '#fff', AMARELO, VERMELHO, -0.24 + u3 * 0.4, 33); g.restore(); } if (sf < 140) { g.globalAlpha = 0.5 * (1 - sf / 140); linhas(g, Tc.x, Tc.y, W, H, 46, Math.min(W, H) * 0.08, '#fff', 13, 1.1); g.globalAlpha = 1; } }
      passoPt(L, dt); desenharPt(g, L); aneis(g, AN, t);
      /* dano de cada bala (se o jogo passou damage) */
      chips.forEach(function (c) { var u = (t - c.t0) / (c.ult ? 900 : 480); if (u < 0 || u > 1) return; g.globalAlpha = u > 0.55 ? 1 - (u - 0.55) / 0.45 : 1; texto(g, c.txt, c.x + c.dx * easeOut(u), c.y - 44 * U * easeOut(u), (c.ult ? 30 : 19) * U * Math.max(0.4, pop(clamp(u * 5))), '#ff7088', '#9a1030', c.dx * 0.004); g.globalAlpha = 1; });
      /* contador de acertos */
      if (nHits > 0 && t < FIM - 150) {
        var cx = dentro(P2, Tc.x + T.w * 0.5, 40 * U), cy = Tc.y - T.h * 0.28, pc = pop(clamp((t - tCont) / 160)), fin = tFinal != null, alc = 1 - ease(clamp((t - tHit - 700) / 300));
        g.globalAlpha = alc; texto(g, '×' + nHits, cx, cy, (fin ? 54 : 42) * U * pc, fin ? '#fff3c8' : '#fff', fin ? '#e9a23b' : VERMELHO, -0.08); texto(g, 'ACERTOS', cx, cy + 30 * U, 15 * U, '#fff', fin ? '#e9a23b' : VERMELHO, -0.08); g.globalAlpha = 1;
      }
      /* RATATATÁ!, uma letra por tiro */
      if (t < tHit + 900) {
        var saiP = ease(clamp((t - tHit - 520) / 380));
        g.globalAlpha = 1 - saiP;
        letras.forEach(function (l, k) {
          var tk = tiros[Math.min(k, N - 1)]; if (t < tk) return; var u = clamp((t - tk) / 160), tre = t < tHit + 100 ? Math.sin(t / 23 + k) * 3 * U : 0;
          texto(g, l.c, l.x, yP + l.dy + tre - 26 * U * saiP, tamP * Math.max(0.3, pop(u)), '#fff7c8', LARANJA, l.rot + (t < tHit ? Math.sin(t / 41 + k) * 0.06 : 0));
        });
        g.globalAlpha = 1;
      }
      /* placa com o nome do golpe */
      if (banner) { var bh = 56 * Math.max(0.85, Math.min(1.3, Us())), bw = bh * 5.2; placa(g, P2, S.x, Math.max(bh * 0.75, S.y - S.h / 2 - bh * 0.8), bw, bh, 'AK-47', 'RAJADA · ' + N + ' TIROS', (t - 60) / 260, (t - (tHit - 40)) / 240, false); }
    }
    function Us() { return unit(S); }
    return P.rodar(FIM, ev, desenhar);
  }

  /* ═════════ PASSIVA · RETAGUARDA (golpe de ASSASSIN recebido) ═════════ */
  function block(o) {
    var card = o.card, res = rule.resolve(o.damage, o.attackerClass);
    if (!res.nullified) { if (o.onImpact) o.onImpact(res); return Promise.resolve(res); }   /* não é ASSASSIN: sem efeito */
    if (reduced()) return simple({ target: card, stage: stageOf(card, o) }, 'ANULADO!', '#f6d27a', function () { if (o.onImpact) o.onImpact(res); }).then(function () { return res; });
    var P = new Cena(o, card), C = P.M(card), U = unit(C), rnd = P.rnd, W = P.W, H = P.H, F = o.from ? P.M(o.from) : null;
    var ux = -1, uy = 0; if (F) { var d0 = Math.hypot(F.x - C.x, F.y - C.y) || 1; ux = (F.x - C.x) / d0; uy = (F.y - C.y) / d0; }   /* u: do Mike para quem ataca */
    var ang = Math.atan2(uy, ux), Bx = C.x + ux * C.w * 0.66, By = C.y + uy * C.h * 0.12 - C.h * 0.04, rB = C.h * 0.4;
    var tHit = 380, FIM = 1600, bfC = filtroBase(card), D0 = F ? { x: lerp(F.x, Bx, 0.15), y: lerp(F.y, By, 0.15) - C.h * 0.05 } : { x: Bx + ux * C.w * 1.6, y: By - C.h * 0.1 };
    var L = [], LF = [], AN = [], pedacos = [], tImp = null, sub = 'dano impedido' + (o.attackerClass ? ' · ' + String(o.attackerClass).toUpperCase() : '');
    P.guarda(card, ['filter', 'scale']);
    var posAdaga = function (t) { var u = clamp((t - 110) / (tHit - 110)), k = u * u; return { x: lerp(D0.x, Bx, k), y: lerp(D0.y, By, k) - Math.sin(Math.PI * u) * C.h * 0.12, u: u }; };
    var rotAdaga = Math.atan2(By - D0.y, Bx - D0.x) + Math.PI / 2;   /* a ponta aponta para o Mike */
    var extra = function (g, cor) { barreiraChapada(g, Bx, By, rB, ang, cor); g.fillStyle = cor; estrelaP(g, Bx + ux * rB * 0.3, By, rB * 0.9, rB * 0.3, 9, 0.2); g.fill(); };
    var ev = [
      { t: 0, fn: function () { P.som('trava'); } },
      { t: 110, fn: function () { P.som('rasgo'); } },
      { t: tHit - 170, fn: function () { P.som('barreira'); } },
      { t: tHit + 130, fn: function (P2) { P2.som('carimbo'); P2.tremor = Math.max(P2.tremor, 4); AN.push({ t0: P2.t, x: C.x, y: C.y, r0: C.w * 0.4, r1: C.w * 0.95, cor: VERMELHO, w: 6 * U, dur: 420 }); } },
      { t: tHit, fn: function (P2) {
        tImp = P2.t; P2.som('quebraAdaga'); P2.som('acerto'); P2.hit(90); P2.impacto([['pos', 36], ['neg', 40]], Bx, By, extra); P2.tremor = 6;
        AN.push({ t0: P2.t, x: Bx, y: By, r0: 10 * U, r1: 140 * U, cor: GELO, w: 7 * U, dur: 520 }, { t0: P2.t + 60, x: Bx, y: By, r0: 10 * U, r1: 190 * U, cor: '#fff', w: 5 * U, dur: 560 });
        var R0 = Math.atan2(By - D0.y, Bx - D0.x);
        [[0, -40, 13, -16, -13, -16], [13, -16, 13, 14, -13, 14, -13, -16], [-34, 14, 34, 14, 28, 28, -28, 28], [-7, 28, 7, 28, 7, 58, -7, 58]].forEach(function (poly, k) {   /* a adaga se parte */
          var a2 = R0 + Math.PI + (rnd() - 0.5) * 1.8, v = rnd(200, 460) * U; pedacos.push({ poly: poly, x: Bx, y: By, vx: Math.cos(a2) * v, vy: Math.sin(a2) * v - 120 * U, rot: rotAdaga, vr: rnd(-14, 14), k: k });
        });
        for (var k = 0; k < 10; k++) { var a3 = ang + (rnd() - 0.5) * 2.6, v3 = rnd(220, 560) * U; pt(L, { f: k % 2 ? 'risco' : 'faisca', cor: k % 2 ? '#e8ffff' : (k % 4 ? GELO : '#fff'), x: Bx, y: By, vx: Math.cos(a3) * v3, vy: Math.sin(a3) * v3, atr: 3, s: k % 2 ? 2.4 * U : rnd(8, 13) * U, rot: rnd(), life: rnd(240, 420), len: 0.03 }); }
        for (k = 0; k < 6; k++) { var a4 = ang + (rnd() - 0.5) * 2.4, d4 = rnd(40, 110) * U; pt(LF, { f: 'fumaca', cor: '#fff', x: Bx, y: By, vx: Math.cos(a4) * d4 * 1.6, vy: Math.sin(a4) * d4 * 1.6 - 20 * U, atr: 3, s: rnd(9, 14) * U, cresce: 1, life: 700 }); }
        if (o.from) P2.anim(o.from, [{ translate: '0 0', rotate: '0deg', filter: 'brightness(1)' }, { translate: ux * 30 + 'px ' + uy * 30 + 'px', rotate: (ux >= 0 ? 6 : -6) + 'deg', filter: 'brightness(1.8)', offset: 0.2 }, { translate: ux * 10 + 'px ' + uy * 10 + 'px', rotate: '0deg', filter: 'brightness(1.2)', offset: 0.55 }, { translate: '0 0', rotate: '0deg', filter: 'brightness(1)' }], 540, 'cubic-bezier(.2,.8,.3,1)');
        if (o.onImpact) { try { o.onImpact(res); } catch (x) { console.error(x); } }
      } },
      { t: tHit + 170, fn: function () { P.som('negado'); } },
      { t: tHit + 180, fn: function () { P.som('sino', 660); } }
    ];

    function desenhar(P2) {
      var g = P2.g, t = P2.t, dt = P2.dt, fimA = 1 - ease(clamp((t - (FIM - 400)) / 400)), s = tImp == null ? -1 : t - tImp;
      var gl = s >= 0 ? forma(s, 40, 380) : 0.25 * ease(clamp(t / 300));
      card.style.filter = bfC + 'drop-shadow(0 0 ' + (4 + 16 * gl).toFixed(1) + 'px rgba(170,255,255,' + (0.4 + 0.6 * gl).toFixed(2) + '))' + (s >= 0 && s < 200 ? ' brightness(' + (1 + 0.5 * (1 - s / 200)).toFixed(2) + ')' : '');
      card.style.scale = String(1 + 0.04 * (s >= 0 ? forma(s, 40, 300) : 0));
      escurecer(g, W, H, 0.3 * ease(clamp(t / 240)) * fimA, [{ x: C.x, y: C.y, rx: C.w * 0.95, ry: C.h * 0.85 }].concat(F ? [{ x: F.x, y: F.y, rx: F.w * 0.9, ry: F.h * 0.8 }] : []));
      /* a mira do Mike trava em quem ataca */
      if (F && t < tHit + 340) { var xs = Math.max(F.w * 0.65, 65), fe = t < tHit ? 1 : 1 - (t - tHit) / 340; mira(g, F.x, F.y, xs * lerp(2.5, 1, easeOut(t / 240)) * (t < tHit ? 1 : 1 + 0.5 * (1 - fe)), lerp(2.4, 0, easeOut(t / 240)) + (t > tHit ? (1 - fe) * 0.7 : 0), VERMELHO, clamp(t / 100) * fe); if (t > 180 && t < tHit) texto(g, 'TRAVADO', F.x, F.y + xs * 1.35, 20 * Math.max(0.85, U), '#fff', VERMELHO); }
      if (t > 20 && t < 320) ARTE.olhos.forEach(function (f, k) { var p = P2.ponto(C, f); kira(g, p.x, p.y, 11 * Math.max(0.8, U) * Math.sin(Math.PI * clamp((t - 20 - k * 40) / 260)), 1, 0.3); });
      /* o golpe do assassino vindo: adaga com rastro e um rasgo vermelho */
      if (s < 0 && t >= 110) {
        var pa = posAdaga(t), sz = C.h * 0.36;
        for (var k = 3; k >= 1; k--) { var pb = posAdaga(t - k * 22); adaga(g, pb.x, pb.y, sz, rotAdaga, 0.18 * (4 - k)); }
        g.save(); g.lineCap = 'round'; var pr = posAdaga(t - 90); [[16 * U, INK], [8 * U, '#fff'], [2.6 * U, VERMELHO]].forEach(function (q) { g.lineWidth = q[0]; g.strokeStyle = q[1]; g.beginPath(); g.moveTo(pr.x, pr.y); g.quadraticCurveTo((pr.x + pa.x) / 2 + uy * 30 * U, (pr.y + pa.y) / 2 - ux * 30 * U, pa.x, pa.y); g.stroke(); }); g.restore();
        adaga(g, pa.x, pa.y, sz, rotAdaga, 1);
      }
      /* a barreira de gelo surge no último instante */
      var abre = clamp((t - (tHit - 170)) / 190), alB = (1 - ease(clamp((t - tHit - 560) / 280))) * fimA, dz = s >= 0 ? forma(s, 15, 160) : 0, bump = s >= 0 ? forma(s, 10, 110) : 0;
      barreira(g, Bx - ux * 10 * U * bump, By - uy * 10 * U * bump, rB * (1 + 0.08 * bump), ang, abre, alB, t, dz, s >= 0 ? clamp(s / 120) : 0);
      passoPt(LF, dt); desenharPt(g, LF);
      /* a adaga se despedaça */
      pedacos.forEach(function (p) {
        if (dt > 0) { p.vy += 1300 * U * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; }
        var al = 1 - ease(clamp((s - 420) / 300)), kk = C.h * 0.36 / 130; if (al <= 0.01) return;
        g.save(); g.globalAlpha = al; g.translate(p.x, p.y); g.rotate(p.rot); g.scale(kk, kk); g.beginPath(); for (var j = 0; j < p.poly.length; j += 2) g.lineTo(p.poly[j], p.poly[j + 1]); g.closePath();
        g.fillStyle = p.k < 2 ? '#cfd6e2' : (p.k === 2 ? '#59616b' : '#a8743e'); g.fill(); g.lineWidth = 7; g.lineJoin = 'round'; g.strokeStyle = INK; g.stroke(); g.restore();
      });
      /* o carimbo de PROIBIDO desce sobre o Mike */
      if (t >= tHit + 20) {   /* desce depois que o escudo segura o golpe */
        var u = clamp((t - (tHit + 20)) / 160), fs = Math.max(C.w * 0.5, 56), kS = u < 0.7 ? lerp(2.4, 0.9, ease(u / 0.7)) : lerp(0.9, 1, (u - 0.7) / 0.3), aS = clamp(u * 2.5) * (1 - ease(clamp((t - tHit - 700) / 300)));
        proibido(g, C.x, C.y + C.h * 0.04, fs * kS, lerp(-0.5, -0.14, ease(u)), aS, true);
      }
      passoPt(L, dt); desenharPt(g, L); aneis(g, AN, t);
      /* ANULADO! e os números */
      if (s >= 0) {
        var tb = 86 * U, cx = dentro(P2, C.x, medir(g, 'ANULADO!', tb) / 2), cy = Math.max(tb, C.y - C.h * 0.64), sA = s - 110, up = pop(clamp(sA / 260)), sa = ease(clamp((t - 1200) / 340));
        if (sA >= 0) { g.globalAlpha = 1 - sa; texto(g, 'ANULADO!', cx, cy - 24 * U * sa, tb * Math.max(0.3, up), '#fff', AZUL, lerp(0.14, -0.07, clamp(sA / 260))); texto(g, sub, cx, cy + tb * 0.62 - 24 * U * sa, tb * 0.3 * Math.max(0.3, pop(clamp((sA - 60) / 260))), GELO, AZUL); g.globalAlpha = 1; }
        var n1 = o.damage != null ? (s - 90) / 1000 : -1; if (n1 > 0 && n1 < 1) {   /* o dano bloqueado, riscado */
          var x1 = dentro(P2, Bx + ux * rB * 0.55, 60 * U), y1 = By - rB * 0.3 - (n1 < 0.25 ? lerp(-12, 6, n1 / 0.25) : lerp(6, 44, (n1 - 0.25) / 0.75)) * U, a1 = n1 < 0.7 ? 1 : 1 - (n1 - 0.7) / 0.3, z1 = 46 * U * (n1 < 0.25 ? lerp(0.4, 1.25, n1 / 0.25) : 1), tx1 = '−' + res.blocked, w1 = medir(g, tx1, z1);
          g.globalAlpha = a1; texto(g, tx1, x1, y1, z1, '#dfe7f7', '#7587a8'); var rk = clamp((n1 - 0.15) / 0.15);
          if (rk > 0) { g.lineCap = 'round'; g.beginPath(); g.moveTo(x1 - w1 * 0.55, y1 + z1 * 0.08); g.lineTo(x1 - w1 * 0.55 + w1 * 1.1 * rk, y1 - z1 * 0.12); g.lineWidth = z1 * 0.16; g.strokeStyle = INK; g.stroke(); g.lineWidth = z1 * 0.08; g.strokeStyle = VERMELHO; g.stroke(); }
          g.globalAlpha = 1;
        }
        var n2 = o.damage != null ? (s - 220) / 1000 : -1; if (n2 > 0 && n2 < 1) { g.globalAlpha = n2 < 0.7 ? 1 : 1 - (n2 - 0.7) / 0.3; texto(g, '0', dentro(P2, C.x - ux * C.w * 0.62, 40 * U), C.y - C.h * 0.12 - (n2 < 0.25 ? lerp(-18, 8, n2 / 0.25) : lerp(8, 78, (n2 - 0.25) / 0.75)) * U, 72 * U * (n2 < 0.25 ? lerp(0.4, 1.25, n2 / 0.25) : 1), '#e8ffff', AZUL); g.globalAlpha = 1; }
      }
    }
    return P.rodar(FIM, ev, desenhar, res);
  }

  /* ═════════ HABILIDADE · RETAGUARDA (radar e perímetro de guarda) ═════════ */
  function ability(o) {
    var card = o.card;
    if (reduced()) { aura(card, o.keepAura !== false); return simple({ target: card, stage: stageOf(card, o) }, 'RETAGUARDA', '#f6d27a'); }
    var P = new Cena(o, card), C = P.M(card), U = unit(C), rnd = P.rnd, W = P.W, H = P.H, i;
    var FIM = 2250, T_EMB = 760, T_VAI = 1380, T_AURA = 1440, R = Math.max(C.w, C.h) * 0.72, R0 = Math.max(C.w, C.h) * 0.98, ts = Math.max(42, C.w * 0.3);
    var fichas = [], AN = [], L = [], bfC = filtroBase(card);
    for (i = 0; i < 6; i++) { var a = (-90 + i * 60) * Math.PI / 180; fichas.push({ a: a, ex: Math.cos(a) * C.w * 0.62, ey: Math.sin(a) * C.h * 0.56, sx: Math.cos(a) * R0, sy: Math.sin(a) * R0 * 0.9, at: 300 + i * 55, giro: (rnd() - 0.5) * 2 }); }
    var bx = C.x + C.w * 0.44, by = C.y - C.h * 0.45, cy0 = C.y - C.h * 0.02, ew = clamp(C.w * 0.8, 96, 220);
    P.guarda(card, ['filter', 'scale']);
    var ev = [
      { t: 0, fn: function () { P.som('radar'); P.som('varre', 0.9); } },
      { t: 500, fn: function () { P.som('radar'); } },
      { t: 700, fn: function (P2) {   /* brilho holográfico que cruza a carta (usa o .gfx-sweep do núcleo) */
        if (P2.fixo) return; var sh = document.createElement('div'); sh.className = 'gfx gfx-sweep';
        sh.style.cssText = 'opacity:0;left:' + (C.x - C.w / 2) + 'px;top:' + (C.y - C.h / 2) + 'px;width:' + C.w + 'px;height:' + C.h + 'px;clip-path:' + CARD_POLY;
        P2.tl.layer.insertBefore(sh, P2.cv); P2.tl.nodes.push(sh);
        P2.anim(sh, [{ opacity: 0, backgroundPosition: '160% 0' }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.85 }, { opacity: 0, backgroundPosition: '-60% 0' }], 560, 'ease-in-out');
      } },
      { t: T_EMB, fn: function () { P.som('perimetro'); P.som('sino', 740); } },
      { t: 820, fn: function () { P.som('sino', 1110); } },
      { t: T_VAI, fn: function () { P.som('varre', 0.3); } },
      { t: T_VAI + 60, fn: function () { P.som('selo'); } },
      { t: T_AURA, fn: function () { if (o.keepAura !== false) aura(card, true); } }
    ];
    fichas.forEach(function (f, j) { ev.push({ t: f.at + 300, fn: function (P2) { P2.som('pousa', j); AN.push({ t0: P2.t, x: C.x + f.ex, y: C.y + f.ey, r0: 6 * U, r1: 46 * U, cor: GELO, w: 4 * U, dur: 360 }); pt(L, { f: 'faisca', cor: GELO, x: C.x + f.ex, y: C.y + f.ey - ts * 0.4, vx: 0, vy: -30 * U, s: 13 * U, rot: rnd(), life: 420 }); } }); });

    function desenhar(P2) {
      var g = P2.g, t = P2.t, dt = P2.dt, fimA = 1 - ease(clamp((t - (FIM - 400)) / 400));
      var pul = forma(t - 740, 120, 380);
      card.style.filter = bfC + 'drop-shadow(0 0 ' + (4 + 18 * pul).toFixed(1) + 'px rgba(170,255,255,' + (0.3 + 0.7 * pul).toFixed(2) + ')) drop-shadow(0 0 ' + (5 * pul).toFixed(1) + 'px #fff)';
      card.style.scale = String(1 + 0.05 * pul);
      escurecer(g, W, H, 0.42 * ease(clamp(t / 300)) * fimA, [{ x: C.x, y: C.y, rx: C.w * 1.1, ry: C.h * 0.92 }]);
      /* radar azul-gelo varrendo em volta do Mike */
      var aR = clamp(t / 200) * (1 - ease(clamp((t - 900) / 300)));
      if (aR > 0.01) {
        var sw = t / 700 * PI2 - Math.PI / 2;
        g.save(); g.globalAlpha = aR; g.translate(C.x, C.y);
        for (var k = 1; k <= 3; k++) { g.beginPath(); g.arc(0, 0, R * k / 3, 0, PI2); g.lineWidth = (k === 3 ? 6 : 4) * U; g.strokeStyle = 'rgba(10,10,16,.75)'; g.stroke(); g.lineWidth = (k === 3 ? 2.8 : 1.8) * U; g.strokeStyle = GELO; g.stroke(); }
        g.save(); g.lineWidth = 2 * U; g.strokeStyle = 'rgba(232,255,255,.85)'; for (k = 0; k < 24; k++) { var tk = k / 24 * PI2, l0 = R * (k % 6 ? 0.94 : 0.86); g.beginPath(); g.moveTo(Math.cos(tk) * l0, Math.sin(tk) * l0); g.lineTo(Math.cos(tk) * R, Math.sin(tk) * R); g.stroke(); } g.restore();   /* marcas de graus */
        g.beginPath(); g.moveTo(-R, 0); g.lineTo(R, 0); g.moveTo(0, -R); g.lineTo(0, R); g.lineWidth = 1 * U; g.strokeStyle = 'rgba(170,255,255,.6)'; g.stroke();
        for (k = 0; k < 20; k++) { var a0 = sw - k * 0.065; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, a0 - 0.068, a0); g.closePath(); g.fillStyle = 'rgba(110,225,255,' + (0.4 * Math.pow(1 - k / 20, 1.6)).toFixed(3) + ')'; g.fill(); }
        g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(sw) * R, Math.sin(sw) * R); g.lineCap = 'round'; g.lineWidth = 6 * U; g.strokeStyle = INK; g.stroke(); g.lineWidth = 3 * U; g.strokeStyle = '#fff'; g.stroke();
        g.restore();
        fichas.forEach(function (f) {   /* pontos vermelhos onde a guarda vai se posicionar, acesos quando o radar passa */
          var tb = (((f.a + Math.PI / 2) % PI2 + PI2) % PI2) / PI2 * 700, bl = Math.max(forma(t - tb, 20, 260), forma(t - tb - 700, 20, 260));
          if (bl > 0.02) { g.save(); g.globalAlpha = aR * clamp(bl * 1.5); g.beginPath(); g.arc(C.x + f.ex, C.y + f.ey, 5 * U, 0, PI2); g.fillStyle = VERMELHO; g.fill(); tinta(g, 2 * U); g.restore(); }
        });
      }
      /* onda no chão */
      var ug = (t - 200) / 760; if (ug > 0 && ug < 1) { g.save(); g.globalAlpha = 1 - ug; g.translate(C.x, C.y + C.h * 0.46); g.scale(1, 0.29); anelT(g, 0, 0, C.w * 1.05 * lerp(0.25, 1.15, easeOut(ug)), GELO, 6 * U); g.restore(); }
      /* perímetro: linhas de laser ligando os selos */
      var lig = clamp((t - T_EMB) / 300), apaga = 1 - ease(clamp((t - 1250) / 200));
      if (lig > 0 && apaga > 0.01) {
        g.save(); g.lineCap = 'round'; g.globalAlpha = apaga;
        for (k = 0; k < 6; k++) {
          var p1 = fichas[k], p2 = fichas[(k + 1) % 6], f2 = clamp(lig * 6 - k); if (f2 <= 0) continue;
          var x1 = C.x + p1.ex, y1 = C.y + p1.ey, x2 = lerp(x1, C.x + p2.ex, f2), y2 = lerp(y1, C.y + p2.ey, f2);
          g.lineWidth = 10 * U; g.strokeStyle = INK; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.lineWidth = 5 * U; g.strokeStyle = GELO; g.stroke(); g.lineWidth = 1.8 * U; g.strokeStyle = '#fff'; g.stroke();
          g.save(); g.globalCompositeOperation = 'lighter'; g.lineWidth = 9 * U; g.strokeStyle = 'rgba(170,255,255,' + (0.25 + 0.2 * Math.sin(t / 50)).toFixed(3) + ')'; g.stroke(); g.restore();
        }
        g.restore();
      }
      /* seis selos "sem assassinos" voam até o perímetro */
      fichas.forEach(function (f) {
        var u = clamp((t - f.at) / 380); if (u <= 0) return;
        var e = u < 0.72 ? ease(u / 0.72) : 1, kE = u < 0.72 ? lerp(0.4, 1.25, ease(u / 0.72)) : lerp(1.25, 1, (u - 0.72) / 0.28);
        var some = ease(clamp((t - 1250) / 190)), x = C.x + lerp(f.sx, f.ex, e) * (1 - some * 0.35), y = C.y + lerp(f.sy, f.ey, e) * (1 - some * 0.35), al = clamp(u * 3) * (1 - some);
        var brilho = forma(t - 900, 40, 200);
        proibido(g, x, y, ts * 0.5 * kE * (1 - 0.4 * some), f.giro * (1 - e), al, true);
        if (brilho > 0.05) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = al * brilho; var gr = g.createRadialGradient(x, y, 0, x, y, ts * 0.8); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(170,255,255,0)'); g.fillStyle = gr; g.fillRect(x - ts, y - ts, ts * 2, ts * 2); g.restore(); }
      });
      /* a estrela da habilidade surge, gira e vai para o canto como selo */
      if (t >= T_EMB) {
        var ue = clamp((t - T_EMB) / 520), kEm = ue < 0.55 ? lerp(0, 1.4, ease(ue / 0.55)) : lerp(1.4, 1.15, (ue - 0.55) / 0.45), rE = ue < 0.55 ? lerp(-3.5, 0.14, ease(ue / 0.55)) : lerp(0.14, 0, (ue - 0.55) / 0.45);
        var uv = clamp((t - T_VAI) / 380), mv = ease(clamp(uv / 0.9)), bs = Math.max(0.2, (C.w * 0.3) / ew), aE = clamp(ue * 3) * (1 - clamp((uv - 0.9) / 0.1));
        emblema(g, lerp(C.x, bx, mv), lerp(cy0, by, mv), ew * kEm * lerp(1, bs / 1.15, mv), rE, aE);
      }
      passoPt(L, dt); desenharPt(g, L); aneis(g, AN, t);
      /* placa RETAGUARDA */
      var bh = 54 * Math.max(0.85, Math.min(1.3, U)), bw = bh * 6.4; placa(g, P2, C.x, Math.max(bh * 0.75, C.y - C.h * 0.64 - ew * 0.12), bw, bh, 'RETAGUARDA', 'anula ataques de ASSASSIN', (t - 820) / 260, (t - 1800) / 260, true);
    }
    return P.rodar(FIM, ev, desenhar);
  }

  /* ═════════ AURA PASSIVA (contorno azul-gelo + selo no canto; HTML/CSS para ficar na carta) ═════════ */
  var I = 'stroke-linejoin="round" stroke-linecap="round"';
  var SELO = '<svg viewBox="-100 -100 200 200" overflow="visible"><g transform="rotate(35)"><g stroke="' + INK + '" stroke-width="7" ' + I + '><path d="M0 -64 L13 -16 L13 14 L-13 14 L-13 -16 Z" fill="#cfd6e2"/>' +
    '<path d="M-34 14 L34 14 L28 28 L-28 28 Z" fill="#59616b"/><rect x="-7" y="28" width="14" height="30" rx="4" fill="#a8743e"/><circle cx="0" cy="64" r="8" fill="' + OURO + '"/></g><path d="M0 -52 L0 6" stroke="#fff" stroke-width="4" opacity=".8"/></g>' +
    '<circle r="76" fill="none" stroke="' + INK + '" stroke-width="30"/><circle r="76" fill="none" stroke="' + VERMELHO + '" stroke-width="17"/>' +
    '<line x1="-54" y1="54" x2="54" y2="-54" stroke="' + INK + '" stroke-width="30" stroke-linecap="round"/><line x1="-54" y1="54" x2="54" y2="-54" stroke="' + VERMELHO + '" stroke-width="17" stroke-linecap="round"/></svg>';
  function auraHTML() { return Core.auraHTML('gfx-aura-mike', SELO); }
  function aura(card, on) { Core.aura(card, on, { cls: 'gfx-aura-mike', badge: SELO }); }

  root.GoghosFx.register({ id: 'mike', name: 'Mike', version: VERSION, attackName: 'AK-47', passiveName: 'Retaguarda',
    attack: attack, ability: ability, block: block, aura: aura, auraHTML: auraHTML, rule: rule });
})(typeof window !== 'undefined' ? window : this);
