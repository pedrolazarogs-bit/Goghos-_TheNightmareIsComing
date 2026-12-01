/* GOGHOS · FX do CAVALEIRO · v0.1.0
   Efeitos de ataque (Scalibur), habilidade (Impenetrável) e bloqueio de 70%.
   JS puro, sem dependências. Precisa de css/fx_cavaleiro.css.
   Funciona sobre qualquer palco de 1600×900 escalado por transform (como o #battle-stage)
   e sobre qualquer elemento de carta: só lê posição e tamanho, nunca altera a estrutura da carta
   (a única exceção é aura(), que acrescenta dois <span> dentro dela). */
(function (root) {
  'use strict';
  var VERSION = '0.1.0';
  var INK = '#0a0a10';
  var RULE = { blockRate: 0.7 };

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
    return { x: (r.left + r.width / 2 - s.left) / k, y: (r.top + r.height / 2 - s.top) / k, w: r.width / k, h: r.height / k, k: k };
  }
  function unit(m) { return Math.max(0.55, Math.min(1.9, m.h / 280)); }
  function seeded(seed) {
    var a = (seed || Date.now()) >>> 0;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function rad(d) { return d * Math.PI / 180; }

  /* gradientes compartilhados (criados uma vez) */
  function ensureDefs() {
    if (document.getElementById('gfx-defs')) return;
    var d = document.createElement('div');
    d.id = 'gfx-defs'; d.setAttribute('aria-hidden', 'true');
    d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    d.innerHTML = '<svg width="0" height="0"><defs>' +
      '<linearGradient id="gfx-holo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8ffcff"/><stop offset=".28" stop-color="#fff3b8"/><stop offset=".55" stop-color="#c9a2ff"/><stop offset=".8" stop-color="#ffb3d6"/><stop offset="1" stop-color="#9de9ff"/></linearGradient>' +
      '<linearGradient id="gfx-steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef2fb"/><stop offset=".5" stop-color="#b4c0da"/><stop offset="1" stop-color="#7587a8"/></linearGradient>' +
      '<linearGradient id="gfx-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset="1" stop-color="#e9a23b"/></linearGradient>' +
      '<linearGradient id="gfx-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f2c79a"/><stop offset="1" stop-color="#b87089"/></linearGradient>' +
      '<clipPath id="gfx-shield-clip"><path d="M100 8 L184 41 C184 120 158 188 100 232 C42 188 16 120 16 41 Z"/></clipPath>' +
      '</defs></svg>';
    document.body.appendChild(d);
  }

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
    this.layer.appendChild(d); this.nodes.push(d); return d;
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
    blade: function () {
      return '<svg viewBox="0 0 120 400" overflow="visible" class="gfx-blade-svg"><g stroke-linejoin="round" stroke-linecap="round">' +
        '<polygon points="30,338 30,70 76,14 90,42 90,338" fill="#202027" stroke="' + INK + '" stroke-width="10"/>' +
        '<polygon points="30,338 30,70 46,58 46,338" fill="#eceef4"/>' +
        '<polyline points="90,46 90,336" fill="none" stroke="#7587a8" stroke-width="4"/>' +
        '<rect class="gfx-redline" x="62" y="62" width="5" height="268" rx="2.5" fill="#fd4966"/>' +
        '<path d="M12 336 Q60 324 108 336 L102 358 Q60 348 18 358Z" fill="url(#gfx-steel)" stroke="' + INK + '" stroke-width="7"/>' +
        '<polygon points="60,333 69,346 60,359 51,346" fill="url(#gfx-holo)" stroke="' + INK + '" stroke-width="3"/>' +
        '<rect x="52" y="358" width="16" height="28" rx="4" fill="#2b2b36" stroke="' + INK + '" stroke-width="6"/>' +
        '<circle cx="60" cy="394" r="11" fill="url(#gfx-gold)" stroke="' + INK + '" stroke-width="6"/>' +
        '<path d="M60 62 L64 52 L68 62 L64 72Z" fill="#fff"/></g></svg>';
    },
    shard: function (kind, v) {
      var pts = ['10,2 30,20 14,40 2,22', '4,4 32,14 18,38', '8,2 34,22 12,36 2,16'][v % 3];
      return '<svg viewBox="0 0 36 42"><polygon points="' + pts + '" fill="' + (kind === 'prism' ? 'url(#gfx-holo)' : 'url(#gfx-steel)') + '" stroke="' + INK + '" stroke-width="3.2" stroke-linejoin="round"/></svg>';
    },
    plate: function () {
      return '<svg viewBox="0 0 60 44"><polygon points="5,38 14,6 46,6 55,38" fill="url(#gfx-steel)" stroke="' + INK + '" stroke-width="5" stroke-linejoin="round"/>' +
        '<polyline points="17,13 43,13" stroke="#fff" stroke-width="3.2" stroke-linecap="round" opacity=".9"/><polygon points="30,22 36,29 30,36 24,29" fill="url(#gfx-holo)" stroke="' + INK + '" stroke-width="2.4"/></svg>';
    },
    shield: function () {
      var S = 'M100 8 L184 41 C184 120 158 188 100 232 C42 188 16 120 16 41 Z';
      return '<svg viewBox="0 0 200 240" overflow="visible"><path d="' + S + '" fill="url(#gfx-steel)" fill-opacity=".4" stroke="' + INK + '" stroke-width="13" stroke-linejoin="round"/>' +
        '<g transform="translate(14 17) scale(.86)"><path d="' + S + '" fill="none" stroke="url(#gfx-gold)" stroke-width="8" stroke-linejoin="round"/></g>' +
        '<g clip-path="url(#gfx-shield-clip)"><path d="' + S + '" fill="url(#gfx-holo)" opacity=".28"/><rect class="gfx-sheen" x="-90" y="-20" width="46" height="300" fill="#fff" opacity="0" transform="rotate(18 100 120)"/></g>' +
        '<path d="M100 78 L136 93 C136 130 123 154 100 172 C77 154 64 130 64 93 Z" fill="#453c4a" fill-opacity=".82" stroke="url(#gfx-gold)" stroke-width="7" stroke-linejoin="round"/>' +
        '<path class="gfx-crack" d="M120 80 L109 100 L123 107 L106 130" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>' +
        '<polygon points="26,52 40,60 30,78 20,66" fill="url(#gfx-holo)" stroke="' + INK + '" stroke-width="4"/><polygon points="174,52 160,60 170,78 180,66" fill="url(#gfx-holo)" stroke="' + INK + '" stroke-width="4"/>' +
        '<polygon points="50,164 62,170 56,190 44,182" fill="url(#gfx-holo)" stroke="' + INK + '" stroke-width="4"/><polygon points="150,164 138,170 144,190 156,182" fill="url(#gfx-holo)" stroke="' + INK + '" stroke-width="4"/></svg>';
    },
    emblem: function () { /* estrela com escudo, igual ao ícone da habilidade */
      return '<svg viewBox="0 0 100 100" overflow="visible"><polygon points="' + starPts(50, 53, 47, 24, 5, 0) + '" fill="url(#gfx-ring)" stroke="' + INK + '" stroke-width="6" stroke-linejoin="round"/>' +
        '<polygon points="' + starPts(50, 53, 33, 16, 5, 0) + '" fill="#453c4a" stroke-linejoin="round"/>' +
        '<path d="M50 38 L64 44 C64 58 58 67 50 73 C42 67 36 58 36 44 Z" fill="none" stroke="url(#gfx-gold)" stroke-width="4.4" stroke-linejoin="round"/>' +
        '<path d="M57 40 L52 49 L58 52 L51 62" fill="none" stroke="#fff3c8" stroke-width="2.2" stroke-linecap="round"/></svg>';
    },
    crack: function () {
      var d = 'M170 6 L150 22 L162 30 L128 44 L136 52 L90 62 L38 60 M170 6 L192 20 L180 30 L214 42 L206 52 L256 64 L306 58';
      return '<svg viewBox="0 0 344 72"><path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="' + d + '" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="' + d + '" fill="none" stroke="#fd4966" stroke-width="1.6" stroke-linecap="round" opacity=".8"/></svg>';
    },
    clang: function () { /* riscos de impacto */
      var l = '', i; for (i = 0; i < 7; i++) { var a = -75 + i * 25, r1 = 44, r2 = 74 + (i % 2) * 14; l += '<line x1="' + Math.sin(rad(a)) * r1 + '" y1="' + -Math.cos(rad(a)) * r1 + '" x2="' + Math.sin(rad(a)) * r2 + '" y2="' + -Math.cos(rad(a)) * r2 + '"/>'; }
      return '<svg viewBox="-90 -90 180 100"><g stroke="' + INK + '" stroke-width="9" stroke-linecap="round">' + l + '</g><g stroke="#fff" stroke-width="4" stroke-linecap="round">' + l + '</g></svg>';
    }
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

  /* ───────────── regra: Impenetrável bloqueia 70% ───────────── */
  var rule = {
    blockRate: RULE.blockRate,
    resolve: function (damage) {
      var d = Math.max(0, Math.round(+damage || 0)), blocked = Math.round(d * RULE.blockRate);
      return { damage: d, blocked: blocked, taken: d - blocked };
    }
  };

  /* ═════════ ATAQUE · SCALIBUR ═════════ */
  function attack(o) {
    var src = o.source, tgt = o.target, stage = stageOf(src, o);
    if (reduced()) return simple(o, 'SCALIBUR!', '#fd4966', o.onImpact);
    var S = metrics(stage, src), T = metrics(stage, tgt), U = unit(T), rnd = seeded(o.seed), tl = new Timeline(stage, o.speed);
    var dx = T.x - S.x, dy = T.y - S.y, dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist;
    var dash = Math.max(0, dist - ((S.w + T.w) * .5 * .95 + 34 * U));
    var P = { x: S.x + ux * dash + S.w * .3, y: S.y + uy * dash - S.h * .3 };                 /* mão da espada */
    var vx = T.x - P.x, vy = T.y - P.y, L = Math.max(Math.hypot(vx, vy) * 1.1, 260 * U);
    var th = Math.atan2(vx, -vy) * 180 / Math.PI, a0 = th - 118, a1 = th + 6;
    var H = L / .895, Wb = H * .3;
    var tDash = 90, tArrive = 420, tWind = 400, tSwing = 540, tHit = 690;
    var prevZ = src.style.zIndex; src.style.zIndex = 60;

    /* 1. Investida pesada do Cavaleiro */
    tl.add(src, [{ translate: '0 0', scale: '1 1', filter: 'drop-shadow(0 0 0 rgba(253,73,102,0))' },
      { translate: -ux * 16 + 'px ' + -uy * 16 + 'px', scale: '.95 1.06', filter: 'drop-shadow(0 0 14px #fd4966) drop-shadow(0 0 3px #fff)', offset: 1 }], 0, tDash, 'ease-out', true);
    tl.add(src, [{ translate: -ux * 16 + 'px ' + -uy * 16 + 'px', scale: '.95 1.06' }, { translate: ux * dash + 'px ' + uy * dash + 'px', scale: '1.1 .94', offset: .82 }, { translate: ux * dash + 'px ' + uy * dash + 'px', scale: '1 1' }],
      tDash, tArrive - tDash, 'cubic-bezier(.55,0,.9,.45)', true);
    tl.add(src, [{ translate: ux * dash + 'px ' + uy * dash + 'px', filter: 'drop-shadow(0 0 14px #fd4966) drop-shadow(0 0 3px #fff)' }, { translate: ux * dash + 'px ' + uy * dash + 'px', filter: 'drop-shadow(0 0 0 rgba(253,73,102,0))' }], tArrive, tHit - tArrive + 120, 'linear', true);
    tl.add(src, [{ translate: ux * dash + 'px ' + uy * dash + 'px', scale: '1 1' }, { translate: '0 0', scale: '1 1' }], tHit + 260, 420, 'cubic-bezier(.34,1.4,.64,1)', true);
    /* faíscas vermelhas convergindo (carga) */
    for (var i = 0; i < 6; i++) {
      var a = rnd() * 360, r = 130 * U, sp = tl.part(SVG.spark(i % 2 ? '#fd4966' : '#fff'), S.x + Math.sin(rad(a)) * r, S.y - Math.cos(rad(a)) * r * .8, 24 * U, 24 * U);
      tl.add(sp, [{ opacity: 0, translate: '0 0', scale: '.4' }, { opacity: 1, scale: '1', offset: .3 }, { opacity: 0, translate: -Math.sin(rad(a)) * r * .85 + 'px ' + Math.cos(rad(a)) * r * .7 + 'px', scale: '.3' }], 20 + i * 40, 300, 'ease-in');
    }
    /* trilha de poeira da investida */
    var tr = tl.part('<svg viewBox="0 0 200 40"><ellipse cx="100" cy="20" rx="96" ry="14" fill="#fff" stroke="' + INK + '" stroke-width="5"/></svg>', S.x, S.y + S.h * .42, 150 * U, 30 * U);
    tl.add(tr, [{ opacity: 0, scale: '.3 .3' }, { opacity: .9, scale: '1 1', offset: .3 }, { opacity: 0, scale: '1.5 1.1' }], tDash + 30, 380, 'ease-out');

    /* 2. Scalibur: lâmina + rastro */
    var wedge = document.createElement('div');
    wedge.className = 'gfx gfx-wedge';
    wedge.style.cssText = 'opacity:0;left:' + (P.x - L) + 'px;top:' + (P.y - L) + 'px;width:' + 2 * L + 'px;height:' + 2 * L + 'px;transform-origin:50% 50%';
    tl.layer.appendChild(wedge); tl.nodes.push(wedge);
    var blade = tl.part(SVG.blade(), P.x, P.y - H * .93 + H / 2, Wb, H, 'gfx-blade');
    blade.style.transformOrigin = '50% 93%';
    var rot = function (deg) { return deg + 'deg'; };
    tl.add(blade, [{ opacity: 0, scale: '.5', rotate: rot(a0) }, { opacity: 1, scale: '1.06', rotate: rot(a0), offset: .6 }, { opacity: 1, scale: '1', rotate: rot(a0) }], 300, 150, 'ease-out');
    tl.add(blade, [{ rotate: rot(a0) }, { rotate: rot(a0 - 14) }], tWind, tSwing - tWind, 'ease-out');
    tl.add(blade, [{ rotate: rot(a0 - 14) }, { rotate: rot(a1) }], tSwing, tHit - tSwing, 'cubic-bezier(.55,0,.95,.5)');
    tl.add(blade, [{ rotate: rot(a1), opacity: 1 }, { rotate: rot(a1 - 3), opacity: 1, offset: .25 }, { rotate: rot(a1 - 3), opacity: 1, offset: .55 }, { rotate: rot(a1 - 3), opacity: 0 }], tHit, 620, 'ease-out');
    tl.add(blade.firstChild, [{ filter: 'drop-shadow(0 0 0 rgba(253,73,102,0))' }, { filter: 'drop-shadow(0 0 10px #fd4966)', offset: .5 }, { filter: 'drop-shadow(0 0 22px #fd4966)' }], 420, tHit - 420, 'ease-in');
    tl.add(wedge, [{ opacity: 0, rotate: rot(a0 - 14) }, { opacity: 0, rotate: rot(a0 - 14) }], 0, tSwing, 'linear');
    tl.add(wedge, [{ opacity: 1, rotate: rot(a0 - 14) }, { opacity: 1, rotate: rot(a1) }], tSwing, tHit - tSwing, 'cubic-bezier(.55,0,.95,.5)');
    tl.add(wedge, [{ opacity: 1, rotate: rot(a1) }, { opacity: 0, rotate: rot(a1) }], tHit, 320, 'ease-out');

    /* 3. Impacto */
    var cx = T.x, cy = T.y;
    var b1 = tl.part(SVG.burst('#fff', '#aab6cf', '#fd4966', rnd), cx, cy - T.h * .04, 300 * U, 300 * U);
    tl.add(b1, [{ opacity: 0, scale: '.2', rotate: '-14deg' }, { opacity: 1, scale: '1.22', rotate: '2deg', offset: .35 }, { opacity: 1, scale: '1', rotate: '5deg', offset: .62 }, { opacity: 0, scale: '1.12', rotate: '8deg' }], tHit, 440, 'cubic-bezier(.2,.9,.3,1)');
    [0, 110].forEach(function (d, n) {
      var rg = tl.part(SVG.ring(n ? '#fd4966' : '#fff'), cx, cy, 240 * U, 240 * U);
      tl.add(rg, [{ opacity: 1, scale: '.2' }, { opacity: 0, scale: n ? '1.9' : '1.5' }], tHit + d, 520, 'cubic-bezier(.1,.7,.3,1)');
    });
    var fl = tl.part('<svg viewBox="-100 -100 200 200" preserveAspectRatio="none"><circle r="86" fill="none" stroke="' + INK + '" stroke-width="12"/><circle r="86" fill="none" stroke="#fff" stroke-width="6"/></svg>', cx, cy + T.h * .42, 480 * U, 130 * U);
    tl.add(fl, [{ opacity: 1, scale: '.15' }, { opacity: 0, scale: '1' }], tHit, 560, 'cubic-bezier(.1,.7,.3,1)');
    var ck = tl.part(SVG.crack(), cx, cy + T.h * .44, 360 * U, 76 * U);
    tl.add(ck, [{ clipPath: 'inset(0 50% 0 50%)', opacity: 1 }, { clipPath: 'inset(0 0% 0 0%)', opacity: 1, offset: .22 }, { clipPath: 'inset(0 0% 0 0%)', opacity: 1, offset: .75 }, { clipPath: 'inset(0 0% 0 0%)', opacity: 0 }], tHit, 1050, 'ease-out');
    shards(tl, rnd, cx, cy, 12, U, tHit);
    for (i = 0; i < 6; i++) sparkle(tl, rnd, cx + (rnd() - .5) * T.w * 1.5, cy + (rnd() - .5) * T.h * 1.1, (26 + rnd() * 20) * U, tHit + 30 + i * 45);
    var call = tl.text('SCALIBUR!', cx + T.w * .12, cy - T.h * .66, 84 * U, 'gfx-call gfx-call-red');
    pop(tl, call, tHit + 20, 260, .25, 1.28, -14, -6);
    fade(tl, call, tHit + 760, 380, 30 * U);
    tl.shake(tHit, 9);
    /* 4. Reação do alvo */
    tl.add(tgt, [{ translate: '0 0', rotate: '0deg', filter: 'brightness(1)' },
      { translate: ux * 28 + 'px ' + uy * 28 + 'px', rotate: (ux >= 0 ? 5 : -5) + 'deg', filter: 'brightness(2.5) saturate(.3)', offset: .16 },
      { translate: ux * 14 + 'px ' + uy * 14 + 'px', rotate: (ux >= 0 ? -2 : 2) + 'deg', filter: 'brightness(1.3)', offset: .45 },
      { translate: '0 0', rotate: '0deg', filter: 'brightness(1)' }], tHit, 520, 'cubic-bezier(.2,.8,.3,1)', true);
    if (o.onImpact) tl.call(tHit, o.onImpact);
    return tl.run().then(function () { src.style.zIndex = prevZ; });
  }

  /* ═════════ PASSIVA · IMPENETRÁVEL (golpe recebido) ═════════ */
  function block(o) {
    var card = o.card, stage = stageOf(card, o);
    var res = o.resolved || rule.resolve(o.damage);
    if (reduced()) return simple({ target: card, stage: stage }, '70%', '#aab6cf', function () { if (o.onImpact) o.onImpact(res); }).then(function () { return res; });
    var C = metrics(stage, card), U = unit(C), rnd = seeded(o.seed), tl = new Timeline(stage, o.speed);
    var ux = -1, uy = 0;
    if (o.from) { var F = metrics(stage, o.from), d = Math.hypot(F.x - C.x, F.y - C.y) || 1; ux = (F.x - C.x) / d; uy = (F.y - C.y) / d; }
    var sx = C.x + ux * C.w * .2, sy = C.y + uy * C.h * .1 - C.h * .02, sw = C.w * 1.24, sh = sw * 1.2;
    var tHit = 170;
    /* escudo celestial se forma na frente da carta */
    var sh1 = tl.part(SVG.shield(), sx, sy, sw, sh, 'gfx-shield');
    var tilt = Math.max(-12, Math.min(12, ux * 12));
    tl.add(sh1, [{ opacity: 0, scale: '.4', rotate: (tilt - 18) + 'deg' }, { opacity: 1, scale: '1.12', rotate: tilt + 'deg', offset: .6 }, { opacity: 1, scale: '1', rotate: tilt + 'deg' }], 0, 240, 'cubic-bezier(.2,.9,.3,1)');
    tl.add(sh1, [{ filter: 'brightness(1)' }, { filter: 'brightness(2.2) saturate(.6)', offset: .2 }, { filter: 'brightness(1.1)', offset: .6 }, { filter: 'brightness(1)' }], tHit, 420, 'ease-out');
    tl.add(sh1, [{ translate: '0 0' }, { translate: -ux * 8 + 'px ' + -uy * 8 + 'px', offset: .2 }, { translate: '0 0' }], tHit, 260, 'ease-out');
    var crack = sh1.querySelector('.gfx-crack');
    tl.add(crack, [{ strokeDashoffset: 100, opacity: 1 }, { strokeDashoffset: 0, opacity: 1, offset: .3 }, { strokeDashoffset: 0, opacity: 1, offset: .7 }, { strokeDashoffset: 0, opacity: 0 }], tHit, 620, 'ease-out');
    var sheen = sh1.querySelector('.gfx-sheen');
    tl.add(sheen, [{ opacity: .8, translate: '0 0' }, { opacity: .8, translate: '300px 0' }], tHit + 330, 440, 'ease-in-out');
    tl.add(sh1, [{ opacity: 1, scale: '1' }, { opacity: 0, scale: '1.1' }], 980, 300, 'ease-in');
    /* ponto de contato: onda, riscos e faíscas rebatidas */
    var hx = sx + ux * sw * .34, hy = sy + uy * sh * .18;
    var rg = tl.part(SVG.ring('#f6d27a'), hx, hy, 190 * U, 190 * U);
    tl.add(rg, [{ opacity: 1, scale: '.2' }, { opacity: 0, scale: '1.35' }], tHit, 480, 'cubic-bezier(.1,.7,.3,1)');
    var cl = tl.part(SVG.clang(), hx, hy, 190 * U, 105 * U);
    cl.style.rotate = (Math.atan2(uy, ux) * 180 / Math.PI + 90) + 'deg';
    tl.add(cl, [{ opacity: 0, scale: '.4' }, { opacity: 1, scale: '1.1', offset: .3 }, { opacity: 0, scale: '1.25' }], tHit, 360, 'ease-out');
    for (var i = 0; i < 9; i++) {
      var ang = Math.atan2(uy, ux) + (rnd() - .5) * 2.2, dist = (120 + rnd() * 150) * U, sz = (22 + rnd() * 18) * U;
      var sp = tl.part(i % 3 ? SVG.spark(i % 2 ? '#fff3b8' : '#fff') : SVG.shard('steel', i), hx, hy, sz, sz);
      tl.add(sp, [{ opacity: 1, translate: '0 0', scale: '.6', rotate: '0deg' }, { opacity: 1, translate: Math.cos(ang) * dist * .7 + 'px ' + (Math.sin(ang) * dist * .7 - 26 * U) + 'px', scale: '1.1', rotate: rnd() * 200 + 'deg', offset: .5 }, { opacity: 0, translate: Math.cos(ang) * dist + 'px ' + (Math.sin(ang) * dist + 40 * U) + 'px', scale: '.5', rotate: rnd() * 400 + 'deg' }], tHit, 620 + rnd() * 200, 'cubic-bezier(.2,.7,.4,1)');
    }
    /* 70% */
    var big = tl.text('70%', C.x, C.y - C.h * .64, 92 * U, 'gfx-call gfx-call-steel', 'BLOQUEADO!');
    pop(tl, big, tHit + 10, 280, .3, 1.25, 8, -4);
    fade(tl, big, 900, 340, 24 * U);
    if (o.damage != null || o.resolved) {
      numberText(tl, '−' + res.blocked, C.x - C.w * .42, C.y - C.h * .18, 46 * U, 'gfx-num-blocked', tHit + 90);
      numberText(tl, '−' + res.taken, C.x + C.w * .36, C.y - C.h * .02, 62 * U, 'gfx-num-taken', tHit + 160);
    }
    /* o Cavaleiro mal se mexe */
    tl.add(card, [{ translate: '0 0', filter: 'brightness(1)' }, { translate: -ux * 7 + 'px ' + -uy * 7 + 'px', filter: 'drop-shadow(0 0 14px #aab6cf) brightness(1.25)', offset: .2 }, { translate: '0 0', filter: 'brightness(1)' }], tHit, 400, 'cubic-bezier(.2,.8,.3,1)', true);
    tl.shake(tHit, 3);
    tl.call(tHit, function () { if (o.onImpact) o.onImpact(res); });
    return tl.run().then(function () { return res; });
  }

  /* ═════════ HABILIDADE · IMPENETRÁVEL (armadura celestial) ═════════ */
  function ability(o) {
    var card = o.card, stage = stageOf(card, o);
    if (reduced()) { aura(card, o.keepAura !== false); return simple({ target: card, stage: stage }, 'IMPENETRÁVEL', '#f6d27a'); }
    var C = metrics(stage, card), U = unit(C), rnd = seeded(o.seed), tl = new Timeline(stage, o.speed);
    /* anel de luz no chão */
    var gr = tl.part('<svg viewBox="-100 -100 200 200" preserveAspectRatio="none"><circle r="86" fill="none" stroke="' + INK + '" stroke-width="12"/><circle r="86" fill="none" stroke="#f6d27a" stroke-width="6"/></svg>', C.x, C.y + C.h * .46, C.w * 2.1, C.w * .6);
    tl.add(gr, [{ opacity: 1, scale: '.25' }, { opacity: 0, scale: '1.15' }], 0, 760, 'cubic-bezier(.1,.7,.3,1)');
    /* 8 placas de armadura voam e se encaixam no contorno da carta */
    var R0 = Math.max(C.w, C.h) * .95, pw = Math.max(46, C.w * .3), ph = pw * .73;
    for (var i = 0; i < 8; i++) {
      var ang = rad(i * 45 - 90), ex = Math.cos(ang) * C.w * .53, ey = Math.sin(ang) * C.h * .5, sx = Math.cos(ang) * R0, sy = Math.sin(ang) * R0 * .85;
      var pl = tl.part(SVG.plate(), C.x + ex, C.y + ey, pw, ph, 'gfx-plate'), at = 80 + i * 38, tang = i * 45 + (i % 4 === 0 ? 0 : 0);
      tl.add(pl, [{ opacity: 0, translate: (sx - ex) + 'px ' + (sy - ey) + 'px', rotate: (tang + 160) + 'deg', scale: '.5' },
        { opacity: 1, translate: '0 0', rotate: tang + 'deg', scale: '1.15', offset: .8 }, { opacity: 1, translate: '0 0', rotate: tang + 'deg', scale: '1' }], at, 400, 'cubic-bezier(.3,.7,.3,1)');
      tl.add(pl, [{ filter: 'brightness(1)', opacity: 1 }, { filter: 'brightness(3)', opacity: 1, offset: .35 }, { filter: 'brightness(3)', opacity: 0 }], 760, 360, 'ease-out');
      sparkle(tl, rnd, C.x + ex, C.y + ey, 30 * U, at + 330, '#fff');
    }
    /* brilho que atravessa a carta */
    var sh = document.createElement('div');
    sh.className = 'gfx gfx-sweep';
    sh.style.cssText = 'opacity:0;left:' + (C.x - C.w / 2) + 'px;top:' + (C.y - C.h / 2) + 'px;width:' + C.w + 'px;height:' + C.h + 'px;clip-path:' + CARD_POLY;
    tl.layer.appendChild(sh); tl.nodes.push(sh);
    tl.add(sh, [{ opacity: 0, backgroundPosition: '160% 0' }, { opacity: 1, offset: .12 }, { opacity: 1, offset: .85 }, { opacity: 0, backgroundPosition: '-60% 0' }], 640, 560, 'ease-in-out');
    /* a carta pulsa em dourado */
    tl.add(card, [{ scale: '1', filter: 'drop-shadow(0 0 0 rgba(246,210,122,0))' }, { scale: '1.05', filter: 'drop-shadow(0 0 18px #f6d27a) drop-shadow(0 0 5px #fff)', offset: .4 }, { scale: '1', filter: 'drop-shadow(0 0 0 rgba(246,210,122,0))' }], 680, 600, 'ease-in-out', true);
    /* estrela com escudo surge, gira e vai para o canto */
    var ew = Math.max(96, Math.min(220, C.w * .8)), em = tl.part(SVG.emblem(), C.x, C.y - C.h * .02, ew, ew, 'gfx-emblem');
    tl.add(em, [{ opacity: 0, scale: '0', rotate: '-200deg' }, { opacity: 1, scale: '1.4', rotate: '8deg', offset: .55 }, { opacity: 1, scale: '1.15', rotate: '0deg' }], 700, 520, 'cubic-bezier(.2,.9,.3,1)');
    var bx = C.x + C.w * .44, by = C.y - C.h * .45, bs = Math.max(.2, (C.w * .3) / ew);
    tl.add(em, [{ opacity: 1, translate: '0 0', scale: '1.15' }, { opacity: 1, translate: (bx - C.x) + 'px ' + (by - (C.y - C.h * .02)) + 'px', scale: String(bs), offset: .9 }, { opacity: 0, translate: (bx - C.x) + 'px ' + (by - (C.y - C.h * .02)) + 'px', scale: String(bs) }], 1320, 380, 'cubic-bezier(.5,0,.3,1)');
    /* coroa de brilhos girando em volta da estrela */
    var halo = tl.part('', C.x, C.y - C.h * .02, ew * 1.7, ew * 1.7, 'gfx-halo');
    for (i = 0; i < 6; i++) { var hs = document.createElement('div'); hs.className = 'gfx-halo-spark'; hs.innerHTML = SVG.spark(i % 2 ? '#fff3b8' : '#8ffcff'); hs.style.cssText = 'left:50%;top:0;width:' + 26 * U + 'px;height:' + 26 * U + 'px;margin-left:' + -13 * U + 'px;transform-origin:50% ' + ew * .85 + 'px;rotate:' + i * 60 + 'deg'; halo.appendChild(hs); }
    tl.add(halo, [{ opacity: 0, rotate: '-120deg', scale: '.6' }, { opacity: 1, rotate: '0deg', scale: '1', offset: .3 }, { opacity: 1, rotate: '140deg', scale: '1.05', offset: .8 }, { opacity: 0, rotate: '200deg', scale: '.9' }], 760, 900, 'ease-in-out');
    /* faixa com o nome */
    var ban = tl.text('IMPENETRÁVEL', C.x, C.y - C.h * .64 - ew * .12, 52 * U, 'gfx-call gfx-call-gold', 'bloqueia 70% de qualquer ataque');
    pop(tl, ban, 760, 300, .3, 1.18, -5, -3);
    fade(tl, ban, 1750, 380, 16 * U);
    tl.call(1380, function () { if (o.keepAura !== false) aura(card, true); });
    return tl.run();
  }

  /* ═════════ AURA PASSIVA ═════════ */
  function auraHTML() {
    return '<span class="gfx-aura" aria-hidden="true"><svg viewBox="-3 -3 106 173" preserveAspectRatio="none"><path class="gfx-aura-glow" d="' + CARD_PATH + '"/><path class="gfx-aura-run" d="' + CARD_PATH + '" pathLength="100"/></svg></span>' +
      '<span class="gfx-badge" aria-hidden="true"><svg viewBox="0 0 200 240" overflow="visible"><path d="M100 8 L184 41 C184 120 158 188 100 232 C42 188 16 120 16 41 Z" fill="url(#gfx-steel)" stroke="' + INK + '" stroke-width="16" stroke-linejoin="round"/><path d="M100 30 L164 55 C164 118 144 168 100 202 C56 168 36 118 36 55 Z" fill="none" stroke="url(#gfx-gold)" stroke-width="10"/></svg><b>70%</b></span>';
  }
  function aura(card, on) {
    ensureDefs();
    var old = card.querySelectorAll(':scope > .gfx-aura, :scope > .gfx-badge');
    for (var i = 0; i < old.length; i++) old[i].remove();
    card.classList.toggle('gfx-has-aura', !!on);
    if (!on) return;
    if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
    card.insertAdjacentHTML('beforeend', auraHTML());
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
  var G = root.GoghosFx = root.GoghosFx || {
    effects: {},
    register: function (fx) { this.effects[fx.id] = fx; return fx; },
    forName: function (n) { n = String(n || '').trim().toLowerCase(); for (var k in this.effects) if (this.effects[k].name.toLowerCase() === n || k === n) return this.effects[k]; return null; },
    forCard: function (c) { return c ? this.forName(c.name || c.character || c.id) : null; },
    stopAll: function () { active.slice().forEach(function (t) { t.stop(); }); }
  };
  G.lunge = G.lunge || lunge;
  G.register({ id: 'cavaleiro', name: 'Cavaleiro', version: VERSION, attackName: 'Scalibur', passiveName: 'Impenetrável',
    attack: attack, ability: ability, block: block, aura: aura, auraHTML: auraHTML, rule: rule });
})(typeof window !== 'undefined' ? window : this);
