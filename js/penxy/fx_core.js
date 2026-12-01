/* GOGHOS · FX · NÚCLEO · v0.2.0
   Peças comuns a todos os efeitos de personagem: linha do tempo, desenhos com contorno preto,
   textos de impacto, aura e o registro GoghosFx. JS puro, sem dependências. Precisa de css/fx_core.css.
   Cada personagem fica em dois arquivos próprios (fx_<nome>.js + fx_<nome>.css) que usam este núcleo.
   Funciona sobre qualquer palco de 1600×900 escalado por transform (como o #battle-stage) e sobre
   qualquer elemento de carta: só lê posição e tamanho, nunca altera a estrutura da carta
   (a única exceção é aura(), que acrescenta dois <span> dentro dela). */
(function (root) {
  'use strict';
  var VERSION = '0.2.0';
  var INK = '#0a0a10';

  /* silhueta exata da carta (extraída da arte), em 0–100 de largura */
  var CARD_PATH = root.GoghosCardShape ? root.GoghosCardShape.svgPath(100, 167) : 'M49.8 0 L28.2 16.3 L12.5 17.7 L8.5 26.6 L0.1 35.5 L8 53.2 L8 103.4 L2.5 115.3 L5.6 121.2 L1.9 137.4 L15.5 138.9 L22.5 146.3 L31.9 147.8 L49.6 166.9 L50.3 166.9 L68.1 147.8 L77.4 146.3 L84.4 138.9 L98 137.4 L94.3 121.2 L97.4 115.3 L92 103.4 L92.7 93.1 L91.9 54.7 L92.8 50.2 L99.8 35.5 L91.4 26.6 L87.4 17.7 L71.7 16.3 Z';
  var CARD_POLY = (function () {
    var n = CARD_PATH.replace(/[MLZ]/g, ' ').trim().split(/\s+/).map(Number), out = [];
    for (var i = 0; i < n.length; i += 2) out.push((n[i]).toFixed(1) + '% ' + (n[i + 1] / 1.67).toFixed(1) + '%');
    return 'polygon(' + out.join(',') + ')';
  })();

  /* ───────────── utilidades ───────────── */
  function reduced() {
    return document.body.classList.contains('reduced') ||
      (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function stageOf(el, o) { return (o && o.stage) || el.closest('[data-fx-stage],#battle-stage') || document.body; }
  function scaleOf(stage) { var w = stage.offsetWidth || 1; return stage.getBoundingClientRect().width / w || 1; }
  function metrics(stage, el) {
    var k = scaleOf(stage), s = stage.getBoundingClientRect(), r = el.getBoundingClientRect();
    var m = { x: (r.left + r.width / 2 - s.left) / k, y: (r.top + r.height / 2 - s.top) / k, w: r.width / k, h: r.height / k, k: k };
    // Moldura pintada da carta (sem a faixa de vida): usada por brilhos recortados no formato da carta.
    var f = root.GoghosCardShape && root.GoghosCardShape.bounds(el);
    m.frame = f ? { x: (f.cx - s.left) / k, y: (f.cy - s.top) / k, w: f.w / k, h: f.h / k } : { x: m.x, y: m.y, w: m.w, h: m.h };
    return m;
  }
  /* Caixa da aura em px de layout: a moldura da carta mais a margem do viewBox -3…103 × -3…170. */
  function placeAura(card) {
    var span = card.querySelector(':scope > .gfx-aura'), shape = root.GoghosCardShape;
    if (!span || !shape) return;
    var b = shape.layoutBox(card);
    // Em porcentagem da carta: a aura acompanha a carta quando ela muda de tamanho na perspectiva.
    var W = card.offsetWidth || 1, H = card.offsetHeight || 1, pc = function (v, d) { return (v / d * 100).toFixed(3) + '%'; };
    span.style.cssText = 'left:' + pc(b.left - b.width * 0.03, W) + ';top:' + pc(b.top - b.height * 3 / 167, H) + ';width:' + pc(b.width * 1.06, W) + ';height:' + pc(b.height * 173 / 167, H);
  }
  function unit(m) { return Math.max(0.55, Math.min(1.9, m.h / 280)); }
  function seeded(seed) {
    var a = (seed || Date.now()) >>> 0;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function rad(d) { return d * Math.PI / 180; }

  /* gradientes compartilhados (criados uma vez); cada personagem soma os seus com addDefs() */
  var extraDefs = {};
  function ensureDefs() {
    var host = document.getElementById('gfx-defs');
    if (!host) {
      host = document.createElement('div');
      host.id = 'gfx-defs'; host.setAttribute('aria-hidden', 'true');
      host.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
      host.innerHTML = '<svg width="0" height="0"><defs>' +
        '<linearGradient id="gfx-holo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8ffcff"/><stop offset=".28" stop-color="#fff3b8"/><stop offset=".55" stop-color="#c9a2ff"/><stop offset=".8" stop-color="#ffb3d6"/><stop offset="1" stop-color="#9de9ff"/></linearGradient>' +
        '<linearGradient id="gfx-steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef2fb"/><stop offset=".5" stop-color="#b4c0da"/><stop offset="1" stop-color="#7587a8"/></linearGradient>' +
        '<linearGradient id="gfx-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset="1" stop-color="#e9a23b"/></linearGradient>' +
        '<linearGradient id="gfx-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f2c79a"/><stop offset="1" stop-color="#b87089"/></linearGradient>' +
        '</defs></svg>';
      document.body.appendChild(host);
    }
    var defs = host.querySelector('defs');
    for (var k in extraDefs) if (extraDefs[k] !== true) { defs.insertAdjacentHTML('beforeend', extraDefs[k]); extraDefs[k] = true; }
  }
  function addDefs(id, inner) { if (extraDefs[id] === undefined) extraDefs[id] = inner; if (document.body) ensureDefs(); }

  /* ───────────── linha do tempo (tudo agendado de uma vez; dá para pausar/buscar) ───────────── */
  var active = [];
  function Timeline(stage, speed) {
    ensureDefs();
    this.stage = stage; this.s = Math.max(0.05, speed || 1);
    this.layer = stage.querySelector(':scope > .gfx-layer');
    if (!this.layer) { this.layer = document.createElement('div'); this.layer.className = 'gfx-layer'; stage.appendChild(this.layer); }
    this.anims = []; this.nodes = []; this.restore = [];
    active.push(this);
  }
  Timeline.prototype.part = function (html, x, y, w, h, cls) {
    var d = document.createElement('div');
    d.className = 'gfx' + (cls ? ' ' + cls : '');
    d.style.cssText = 'opacity:0;left:' + (x - w / 2) + 'px;top:' + (y - h / 2) + 'px;width:' + w + 'px;height:' + h + 'px';
    d.innerHTML = html; this.layer.appendChild(d); this.nodes.push(d); return d;
  };
  Timeline.prototype.text = function (txt, x, y, size, cls, sub) {
    var d = document.createElement('div');
    d.className = 'gfx gfx-text ' + (cls || '');
    d.style.cssText = 'opacity:0;left:' + x + 'px;top:' + y + 'px;font-size:' + size + 'px';
    d.innerHTML = '<b>' + txt + '</b>' + (sub ? '<small>' + sub + '</small>' : '');
    this.layer.appendChild(d); this.nodes.push(d);
    /* mantém o texto dentro do palco (com folga para o "pulo" de escala da animação) */
    var W = this.stage.offsetWidth || 1600, H = this.stage.offsetHeight || 900, bw = 0, i;
    for (i = 0; i < d.children.length; i++) bw = Math.max(bw, d.children[i].offsetWidth);
    var half = bw * 1.3 / 2 + 10;
    d.style.left = Math.min(Math.max(x, half), Math.max(half, W - half)) + 'px';
    d.style.top = Math.min(Math.max(y, size * 1.1), Math.max(size * 1.1, H - size * 1.1)) + 'px';
    return d;
  };
  Timeline.prototype.add = function (el, kf, at, dur, ease, external) {
    var a = el.animate(kf, { delay: at / this.s, duration: Math.max(1, dur / this.s), easing: ease || 'linear', fill: 'forwards' });
    this.anims.push(a); if (external) this.restore.push(a); return a;
  };
  Timeline.prototype.call = function (at, fn) {
    var d = document.createElement('i'); this.layer.appendChild(d); this.nodes.push(d);
    var a = d.animate([{ opacity: 0 }, { opacity: 0 }], { delay: at / this.s, duration: 1, fill: 'forwards' });
    a.onfinish = fn; this.anims.push(a);
  };
  Timeline.prototype.shake = function (at, amp) {
    var s = this.stage, a = amp || 8;
    this.add(s, [{ translate: '0 0' }, { translate: -a + 'px ' + a * .6 + 'px' }, { translate: a * .9 + 'px ' + -a * .7 + 'px' },
      { translate: -a * .6 + 'px ' + -a * .3 + 'px' }, { translate: a * .4 + 'px ' + a * .3 + 'px' }, { translate: '0 0' }], at, 300, 'ease-out', true);
  };
  Timeline.prototype.stop = function () { this.anims.forEach(function (a) { try { a.cancel(); } catch (e) {} }); this.clean(); };
  Timeline.prototype.clean = function () {
    this.restore.forEach(function (a) { try { a.cancel(); } catch (e) {} });
    this.nodes.forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
    var i = active.indexOf(this); if (i >= 0) active.splice(i, 1);
  };
  Timeline.prototype.run = function () {
    var self = this;
    return Promise.all(this.anims.map(function (a) { return a.finished.catch(function () {}); })).then(function () { self.clean(); });
  };

  /* ───────────── desenhos (SVG com contorno preto, no estilo das cartas) ───────────── */
  function starPts(cx, cy, ro, ri, n, rot) {
    var p = []; for (var i = 0; i < n * 2; i++) { var r = i % 2 ? ri : ro, a = rad(rot + i * 180 / n); p.push((cx + Math.sin(a) * r).toFixed(1) + ',' + (cy - Math.cos(a) * r).toFixed(1)); }
    return p.join(' ');
  }
  var SVG = {
    spark: function (c) { return '<svg viewBox="-14 -14 28 28"><path d="M0-13 3.4-3.4 13 0 3.4 3.4 0 13-3.4 3.4-13 0-3.4-3.4Z" fill="' + c + '" stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round"/></svg>'; },
    burst: function (c1, c2, c3, rnd) {
      var p = [], i, n = 14;
      for (i = 0; i < n * 2; i++) { var r = i % 2 ? 50 + rnd() * 8 : 94 - rnd() * 14, a = rad(i * 180 / n); p.push((Math.sin(a) * r).toFixed(1) + ',' + (-Math.cos(a) * r).toFixed(1)); }
      return '<svg viewBox="-100 -100 200 200"><polygon points="' + p.join(' ') + '" fill="' + c1 + '" stroke="' + INK + '" stroke-width="9" stroke-linejoin="round"/>' +
        '<polygon points="' + p.join(' ') + '" fill="' + c2 + '" transform="scale(.6) rotate(8)"/><polygon points="' + starPts(0, 0, 34, 14, 7, 10) + '" fill="' + c3 + '"/></svg>';
    },
    ring: function (c) { return '<svg viewBox="-100 -100 200 200"><circle r="86" fill="none" stroke="' + INK + '" stroke-width="16"/><circle r="86" fill="none" stroke="' + c + '" stroke-width="8"/></svg>'; },
    shard: function (kind, v) {
      var pts = ['10,2 30,20 14,40 2,22', '4,4 32,14 18,38', '8,2 34,22 12,36 2,16'][v % 3];
      return '<svg viewBox="0 0 36 42"><polygon points="' + pts + '" fill="' + (kind === 'prism' ? 'url(#gfx-holo)' : 'url(#gfx-steel)') + '" stroke="' + INK + '" stroke-width="3.2" stroke-linejoin="round"/></svg>';
    },
  };

  /* ───────────── blocos reutilizáveis ───────────── */
  function pop(tl, el, at, dur, from, peak, rot0, rot1) {
    tl.add(el, [{ opacity: 0, scale: String(from), rotate: rot0 + 'deg' }, { opacity: 1, scale: String(peak), rotate: rot1 + 'deg', offset: .55 }, { opacity: 1, scale: '1', rotate: rot1 + 'deg' }], at, dur, 'cubic-bezier(.2,.9,.3,1)');
  }
  function fade(tl, el, at, dur, rise, extra) {
    tl.add(el, [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 ' + (-(rise || 0)) + 'px' }], at, dur, 'ease-in');
  }
  function sparkle(tl, rnd, x, y, size, at, color) {
    var cs = color || ['#fff', '#fff3b8', '#8ffcff', '#ffb3d6'][Math.floor(rnd() * 4)];
    var el = tl.part(SVG.spark(cs), x, y, size, size);
    tl.add(el, [{ opacity: 0, scale: '0', rotate: '-30deg' }, { opacity: 1, scale: '1.15', rotate: '10deg', offset: .4 }, { opacity: 0, scale: '0', rotate: '40deg' }], at, 520, 'ease-out');
    return el;
  }
  function shards(tl, rnd, x, y, n, U, at, spread, kinds) {
    for (var i = 0; i < n; i++) {
      var a = rnd() * 360, d = (110 + rnd() * 170) * U * (spread || 1), sz = (22 + rnd() * 20) * U;
      var dx = Math.sin(rad(a)) * d, dy = -Math.cos(rad(a)) * d * .8, kind = kinds ? kinds[i % kinds.length] : (i % 3 === 2 ? 'prism' : 'steel');
      var el = tl.part(SVG.shard(kind, i), x, y, sz, sz * 1.15);
      tl.add(el, [{ opacity: 1, translate: '0 0', rotate: '0deg', scale: '1' },
        { opacity: 1, translate: dx * .65 + 'px ' + (dy * .65 - 34 * U) + 'px', rotate: (rnd() * 360 - 180) + 'deg', scale: '1', offset: .45 },
        { opacity: 0, translate: dx + 'px ' + (dy + 70 * U) + 'px', rotate: (rnd() * 720 - 360) + 'deg', scale: '.5' }], at, 800 + rnd() * 250, 'cubic-bezier(.2,.7,.4,1)');
    }
  }
  function numberText(tl, txt, x, y, size, cls, at) {
    var el = tl.text(txt, x, y, size, 'gfx-num ' + cls);
    tl.add(el, [{ opacity: 0, translate: '0 18px', scale: '.4' }, { opacity: 1, translate: '0 -8px', scale: '1.25', offset: .25 }, { opacity: 1, translate: '0 -34px', scale: '1', offset: .65 }, { opacity: 0, translate: '0 -78px', scale: '1' }], at, 1000, 'ease-out');
    return el;
  }

  /* ───────────── aura passiva (contorno que acompanha a silhueta + selo no canto) ───────────── */
  function auraHTML(cls, badge) {
    return '<span class="gfx-aura ' + (cls || '') + '" aria-hidden="true"><svg viewBox="-3 -3 106 173" preserveAspectRatio="none"><path class="gfx-aura-glow" d="' + CARD_PATH + '"/><path class="gfx-aura-run" d="' + CARD_PATH + '" pathLength="100"/></svg></span>' +
      (badge ? '<span class="gfx-badge ' + (cls || '') + '" aria-hidden="true">' + badge + '</span>' : '');
  }
  function aura(card, on, opts) {
    ensureDefs(); opts = opts || {};
    var old = card.querySelectorAll(':scope > .gfx-aura, :scope > .gfx-badge');
    for (var i = 0; i < old.length; i++) old[i].remove();
    card.classList.toggle('gfx-has-aura', !!on);
    if (!on) return;
    if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
    card.insertAdjacentHTML('beforeend', auraHTML(opts.cls, opts.badge));
    placeAura(card);
  }

  /* ═════════ versão simples (movimento reduzido) ═════════ */
  function simple(o, label, color, cb) {
    var tgt = o.target, stage = stageOf(tgt, o), T = metrics(stage, tgt), U = unit(T), tl = new Timeline(stage, 1);
    var t = tl.text(label, T.x, T.y - T.h * .55, 60 * U, 'gfx-call gfx-call-' + (color === '#fd4966' ? 'red' : color === '#f6d27a' ? 'gold' : 'steel'));
    tl.add(t, [{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .75 }, { opacity: 0 }], 0, 900, 'linear');
    tl.add(tgt, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.6)', offset: .3 }, { filter: 'brightness(1)' }], 0, 240, 'ease-out', true);
    if (cb) tl.call(60, cb);
    return tl.run();
  }

  /* ───────────── ataque genérico do alvo (só para a demo/testes) ───────────── */
  function lunge(o) {
    var src = o.source, tgt = o.target, stage = stageOf(src, o), S = metrics(stage, src), T = metrics(stage, tgt), U = unit(T), tl = new Timeline(stage, o.speed), rnd = seeded(o.seed);
    var dx = T.x - S.x, dy = T.y - S.y, d = Math.hypot(dx, dy) || 1, go = Math.max(0, d - (S.w + T.w) * .5 * .9), ux = dx / d, uy = dy / d;
    tl.add(src, [{ translate: '0 0' }, { translate: -ux * 14 + 'px ' + -uy * 14 + 'px', offset: .25 }, { translate: ux * go + 'px ' + uy * go + 'px', offset: .62 }, { translate: '0 0' }], 0, 640, 'cubic-bezier(.4,0,.2,1)', true);
    if (o.burst !== false) {
      var hx = T.x - ux * T.w * .3, hy = T.y - uy * T.h * .2, b = tl.part(SVG.burst('#fff', '#ffd1e0', '#ff6f9c', rnd), hx, hy, 190 * U, 190 * U);
      tl.add(b, [{ opacity: 0, scale: '.2' }, { opacity: 1, scale: '1.1', offset: .4 }, { opacity: 0, scale: '1' }], 330, 300, 'ease-out');
    }
    if (o.onImpact) tl.call(330, o.onImpact);
    return tl.run();
  }

  /* ───────────── registro (um FX por personagem) ───────────── */
  var G = root.GoghosFx = root.GoghosFx || {};
  G.effects = G.effects || {};
  G.register = G.register || function (fx) { this.effects[fx.id] = fx; return fx; };
  G.forName = G.forName || function (n) { n = String(n || '').trim().toLowerCase(); for (var k in this.effects) if (this.effects[k].name.toLowerCase() === n || k === n) return this.effects[k]; return null; };
  G.forCard = G.forCard || function (c) { return c ? this.forName(c.name || c.character || c.id) : null; };
  G.stopAll = function () { active.slice().forEach(function (t) { t.stop(); }); };
  G.lunge = lunge;
  G.core = { placeAura: placeAura, version: VERSION, INK: INK, CARD_PATH: CARD_PATH, CARD_POLY: CARD_POLY, reduced: reduced, stageOf: stageOf, scaleOf: scaleOf, metrics: metrics, unit: unit,
    seeded: seeded, rad: rad, ensureDefs: ensureDefs, addDefs: addDefs, Timeline: Timeline, starPts: starPts, SVG: SVG, pop: pop, fade: fade, sparkle: sparkle,
    shards: shards, numberText: numberText, simple: simple, lunge: lunge, aura: aura, auraHTML: auraHTML };
})(typeof window !== 'undefined' ? window : this);
