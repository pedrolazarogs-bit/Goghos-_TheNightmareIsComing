/* GOGHOS · FX do MIKE · v0.1.0
   Efeitos de ataque (AK-47), habilidade (Retaguarda) e anulação de ataques de ASSASSIN.
   Precisa de fx_core.js + fx_core.css (carregar antes) e de fx_mike.css. */
(function (root) {
  'use strict';
  var Core = root.GoghosFx && root.GoghosFx.core;
  if (!Core) throw new Error('fx_mike.js precisa de fx_core.js carregado antes.');
  var VERSION = '0.1.0';
  var INK = Core.INK, CARD_POLY = Core.CARD_POLY, reduced = Core.reduced, stageOf = Core.stageOf, metrics = Core.metrics, unit = Core.unit,
    seeded = Core.seeded, Timeline = Core.Timeline, starPts = Core.starPts, pop = Core.pop, fade = Core.fade, sparkle = Core.sparkle,
    shards = Core.shards, numberText = Core.numberText, simple = Core.simple;

  Core.addDefs('mike',
    '<linearGradient id="gfx-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dba26a"/><stop offset="1" stop-color="#8c5430"/></linearGradient>' +
    '<linearGradient id="gfx-gun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8793a1"/><stop offset="1" stop-color="#3a414b"/></linearGradient>' +
    '<linearGradient id="gfx-brass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffec9a"/><stop offset="1" stop-color="#d9962f"/></linearGradient>');

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function norm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase(); }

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

  /* ───────────── desenhos do Mike ───────────── */
  var G = 'stroke-linejoin="round" stroke-linecap="round"';
  var SVG = {
    rifle: function () { /* AK-47, apontando para a direita; cano em (258,34), empunhadura em (100,40) */
      return '<svg viewBox="0 0 260 96" overflow="visible"><g ' + G + ' stroke="' + INK + '" stroke-width="5">' +
        '<path d="M4 36 L84 28 L84 56 L16 74 Q6 70 4 60 Z" fill="url(#gfx-wood)"/>' +
        '<path d="M80 22 L168 22 L172 44 L80 48 Z" fill="url(#gfx-gun)"/>' +
        '<path d="M166 24 L218 26 L218 44 L170 44 Z" fill="url(#gfx-wood)"/>' +
        '<rect x="214" y="30" width="38" height="8" rx="3" fill="url(#gfx-gun)"/>' +
        '<rect x="168" y="16" width="48" height="6" rx="3" fill="url(#gfx-gun)"/>' +
        '<path d="M246 24 L258 24 L258 44 L246 44 Z" fill="#2c3139"/>' +
        '<path d="M232 28 L238 12 L244 28 Z" fill="#2c3139"/>' +
        '<path d="M106 46 L128 46 L124 82 Q116 88 108 82 Z" fill="url(#gfx-wood)"/>' +
        '<path d="M134 46 L158 46 L174 90 Q162 96 152 90 Q142 70 134 46 Z" fill="url(#gfx-gun)"/>' +
        '<path d="M130 48 Q132 62 140 60" fill="none" stroke-width="4"/>' +
        '<path d="M88 27 L162 27" fill="none" stroke="#dfe6f0" stroke-width="3" opacity=".75"/></g></svg>';
    },
    casing: function () {
      return '<svg viewBox="0 0 30 14"><rect x="2" y="2" width="22" height="10" rx="4" fill="url(#gfx-brass)" stroke="' + INK + '" stroke-width="3"/>' +
        '<rect x="22" y="3.5" width="6" height="7" rx="2" fill="#c98a2e" stroke="' + INK + '" stroke-width="2.4"/></svg>';
    },
    tracer: function () {
      var l = function (w, c) { return '<line x1="3" y1="7" x2="97" y2="7" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" vector-effect="non-scaling-stroke"/>'; };
      return '<svg viewBox="0 0 100 14" preserveAspectRatio="none">' + l(11, INK) + l(7, '#ff8a3d') + l(3.4, '#fff6a8') + '</svg>';
    },
    crosshair: function (c) {
      var t = 'M0 -98 L0 -42 M0 98 L0 42 M-98 0 L-42 0 M98 0 L42 0';
      return '<svg viewBox="-100 -100 200 200" overflow="visible"><g fill="none" ' + G + '><circle r="66" stroke="' + INK + '" stroke-width="15"/><circle r="66" stroke="' + c + '" stroke-width="7"/>' +
        '<path d="' + t + '" stroke="' + INK + '" stroke-width="15"/><path d="' + t + '" stroke="' + c + '" stroke-width="7"/></g><circle r="8" fill="#fff" stroke="' + INK + '" stroke-width="4"/></svg>';
    },
    dagger: function () {
      return '<g stroke="' + INK + '" stroke-width="7" stroke-linejoin="round"><path d="M0 -64 L13 -16 L13 14 L-13 14 L-13 -16 Z" fill="#cfd6e2"/>' +
        '<path d="M-34 14 L34 14 L28 28 L-28 28 Z" fill="#59616b"/><rect x="-7" y="28" width="14" height="30" rx="4" fill="url(#gfx-wood)"/>' +
        '<circle cx="0" cy="64" r="8" fill="url(#gfx-brass)"/></g><path d="M0 -52 L0 6" stroke="#fff" stroke-width="4" opacity=".8"/>';
    },
    forbid: function (c, withDagger) { /* sinal de proibido; a barra "/" repete a da estrela da habilidade */
      return '<svg viewBox="-100 -100 200 200" overflow="visible">' + (withDagger ? '<g transform="rotate(35)">' + SVG.dagger() + '</g>' : '') +
        '<circle r="76" fill="none" stroke="' + INK + '" stroke-width="30"/><circle r="76" fill="none" stroke="' + c + '" stroke-width="17"/>' +
        '<line x1="-54" y1="54" x2="54" y2="-54" stroke="' + INK + '" stroke-width="30" stroke-linecap="round"/><line x1="-54" y1="54" x2="54" y2="-54" stroke="' + c + '" stroke-width="17" stroke-linecap="round"/></svg>';
    },
    emblem: function () { /* estrela da habilidade: carinha "x x" cortada por uma barra */
      return '<svg viewBox="0 0 100 100" overflow="visible"><polygon points="' + starPts(50, 53, 47, 24, 5, 0) + '" fill="url(#gfx-ring)" stroke="' + INK + '" stroke-width="6" stroke-linejoin="round"/>' +
        '<polygon points="' + starPts(50, 53, 33, 16, 5, 0) + '" fill="#453c4a"/>' +
        '<g stroke="#f4d98a" stroke-width="4.6" stroke-linecap="round" fill="none"><path d="M37 46 L45 54 M45 46 L37 54"/><path d="M55 46 L63 54 M63 46 L55 54"/><path d="M41 63 Q50 57 59 63"/></g>' +
        '<line x1="30" y1="73" x2="72" y2="35" stroke="' + INK + '" stroke-width="12" stroke-linecap="round"/><line x1="30" y1="73" x2="72" y2="35" stroke="#e8a07a" stroke-width="6.5" stroke-linecap="round"/></svg>';
    },
    puff: function () {
      var c = '<circle cx="-24" cy="8" r="22"/><circle cx="6" cy="-10" r="28"/><circle cx="32" cy="8" r="22"/>';
      return '<svg viewBox="-60 -48 120 96"><g fill="' + INK + '" stroke="' + INK + '" stroke-width="12">' + c + '</g><g fill="#fff">' + c + '</g></svg>';
    },
    slashes: function () { /* a tentativa de golpe do assassino */
      var p = 'M12 8 L70 100 M44 2 L102 92 M74 0 L124 70';
      return '<svg viewBox="0 0 136 110" overflow="visible"><g fill="none" stroke-linecap="round"><path d="' + p + '" stroke="' + INK + '" stroke-width="16"/><path d="' + p + '" stroke="#fff" stroke-width="8"/><path d="' + p + '" stroke="#ff4d6d" stroke-width="2.4"/></g></svg>';
    }
  };
  for (var k in Core.SVG) if (!SVG[k]) SVG[k] = Core.SVG[k];

  /* keyframes que repetem um pulso a cada tiro: repouso → pico → repouso */
  function burstKF(times, t0, dur, rest, peak) {
    var kf = [Object.assign({ offset: 0 }, rest)];
    times.forEach(function (t) {
      kf.push(Object.assign({ offset: (t - t0) / dur }, rest), Object.assign({ offset: (t + 16 - t0) / dur }, peak), Object.assign({ offset: (t + 48 - t0) / dur }, rest));
    });
    kf.push(Object.assign({ offset: 1 }, rest));
    return kf;
  }

  /* ═════════ ATAQUE · AK-47 ═════════ */
  function attack(o) {
    var src = o.source, tgt = o.target, stage = stageOf(src, o);
    if (reduced()) return simple(o, 'RATATATÁ!', '#f6d27a', o.onImpact);
    var S = metrics(stage, src), T = metrics(stage, tgt), U = unit(T), Uu = Math.max(.9, U), rnd = seeded(o.seed), tl = new Timeline(stage, o.speed);
    var dx = T.x - S.x, dy = T.y - S.y, dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist;
    var phi = Math.atan2(dy, dx), deg = phi * 180 / Math.PI, flip = dx < 0 ? -1 : 1;
    var rw = Math.max(140, Math.min(360, S.w * 1.4)), sc = rw / 260, rh = 96 * sc;
    var B = { x: S.x + ux * S.w * .52, y: S.y + uy * S.w * .52 + S.h * .17 };           /* empunhadura */
    var rot = function (a, b) { return { x: a * Math.cos(phi) - b * Math.sin(phi), y: a * Math.sin(phi) + b * Math.cos(phi) }; };
    var mo = rot(158 * sc, -6 * sc * flip), eo = rot(18 * sc, -16 * sc * flip);
    var M = { x: B.x + mo.x, y: B.y + mo.y }, E = { x: B.x + eo.x, y: B.y + eo.y };    /* boca do cano e janela de ejeção */
    var n = 9, tS = 320, gap = 58, travel = 120, times = [], i;
    for (i = 0; i < n; i++) times.push(tS + i * gap);
    var tHit = times[n - 1] + travel, burstDur = times[n - 1] - tS + 70, lean = ux >= 0 ? 3 : -3;
    var base = ux * 8 + 'px ' + uy * 8 + 'px', rec = ux * 1 + 'px ' + uy * 1 + 'px';

    /* 1. mira trava no alvo */
    var cs = Math.max(T.w * 1.4, 150), xh = tl.part(SVG.crosshair('#ff4d6d'), T.x, T.y, cs, cs, 'gfx-xhair');
    tl.add(xh, [{ opacity: 0, scale: '2.7', rotate: '150deg' }, { opacity: 1, scale: '1', rotate: '0deg' }], 0, 300, 'cubic-bezier(.2,.8,.2,1)');
    var impactTimes = times.map(function (t) { return t + travel; });
    tl.add(xh, burstKF(impactTimes, impactTimes[0] - 10, tHit - impactTimes[0] + 80, { scale: '1' }, { scale: '1.1' }), impactTimes[0] - 10, tHit - impactTimes[0] + 80, 'linear');
    tl.add(xh, [{ opacity: 1, scale: '1', rotate: '0deg' }, { opacity: 0, scale: '1.6', rotate: '45deg' }], tHit + 80, 320, 'ease-out');

    /* 2. Mike se inclina e o fuzil aparece */
    tl.add(src, [{ translate: '0 0', rotate: '0deg', filter: 'drop-shadow(0 0 0 rgba(255,228,94,0))' }, { translate: base, rotate: lean + 'deg', filter: 'drop-shadow(0 0 14px #ffe45e)' }], 0, 260, 'ease-out', true);
    tl.add(src, burstKF(times, tS, burstDur, { translate: base, rotate: lean + 'deg' }, { translate: rec, rotate: lean * .3 + 'deg' }), tS, burstDur, 'linear', true);
    tl.add(src, [{ translate: base, rotate: lean + 'deg', filter: 'drop-shadow(0 0 14px #ffe45e)' }, { translate: '0 0', rotate: '0deg', filter: 'drop-shadow(0 0 0 rgba(255,228,94,0))' }], tHit + 120, 380, 'cubic-bezier(.34,1.4,.64,1)', true);
    var rifle = tl.part(SVG.rifle(), B.x + (rw / 2 - 100 * sc), B.y + (rh / 2 - 40 * sc), rw, rh, 'gfx-rifle');
    rifle.style.transformOrigin = (100 / 260 * 100) + '% ' + (40 / 96 * 100) + '%'; rifle.style.rotate = deg + 'deg';
    rifle.firstChild.style.cssText = 'transform:scaleY(' + flip + ');transform-origin:50% ' + (40 / 96 * 100) + '%';
    tl.add(rifle, [{ opacity: 0, scale: '.4', translate: -ux * 28 + 'px ' + -uy * 28 + 'px' }, { opacity: 1, scale: '1.08', translate: '0 0', offset: .65 }, { opacity: 1, scale: '1', translate: '0 0' }], 40, 240, 'ease-out');
    var ra = 11 * Math.max(.8, U);
    tl.add(rifle, burstKF(times, tS, burstDur, { translate: '0 0' }, { translate: -Math.cos(phi) * ra + 'px ' + -Math.sin(phi) * ra + 'px' }), tS, burstDur, 'linear');
    tl.add(rifle, [{ opacity: 1 }, { opacity: 0 }], tHit + 120, 240, 'ease-in');

    /* 3. rajada: clarão, traçante, cápsula e impacto de cada tiro */
    var jt0 = times[0] + travel, jd = tHit - jt0 + 40, jkf = [{ offset: 0, translate: '0 0' }];
    times.forEach(function (t, j) {
      var mf = tl.part(SVG.burst('#ffe45e', '#fff', '#ff8a3d', rnd), M.x, M.y, rw * .5, rw * .5); mf.style.rotate = rnd() * 360 + 'deg';
      tl.add(mf, [{ opacity: 0, scale: '.3' }, { opacity: 1, scale: '1.1', offset: .35 }, { opacity: 0, scale: '.6' }], t, 110, 'ease-out');
      var q = { x: T.x + (rnd() - .5) * T.w * .8, y: T.y + (rnd() - .5) * T.h * .78 };
      var vx = q.x - M.x, vy = q.y - M.y, len = Math.hypot(vx, vy) || 1;
      var tr = tl.part(SVG.tracer(), (M.x + q.x) / 2, (M.y + q.y) / 2, len, 14 * Uu, 'gfx-tracer'); tr.style.rotate = Math.atan2(vy, vx) * 180 / Math.PI + 'deg';
      tl.add(tr, [{ opacity: 1, clipPath: 'inset(0 100% 0 0%)' }, { opacity: 1, clipPath: 'inset(0 38% 0 34%)', offset: .5 }, { opacity: 1, clipPath: 'inset(0 0% 0 100%)' }], t, travel, 'linear');
      var cv = rot(-.3, -flip), cd = (60 + rnd() * 50) * Uu, cp = tl.part(SVG.casing(), E.x, E.y, 26 * Uu, 12 * Uu);
      tl.add(cp, [{ opacity: 1, translate: '0 0', rotate: '0deg' }, { opacity: 1, translate: cv.x * cd + 'px ' + (cv.y * cd - 20 * Uu) + 'px', rotate: rnd() * 360 + 'deg', offset: .4 },
        { opacity: 0, translate: cv.x * cd * 1.3 + 'px ' + (cv.y * cd + 90 * Uu) + 'px', rotate: 540 + rnd() * 360 + 'deg' }], t + 10, 650, 'cubic-bezier(.2,.7,.4,1)');
      var isz = (64 + rnd() * 40) * U, ib = tl.part(SVG.burst('#fff', '#ffe45e', '#ff8a3d', rnd), q.x, q.y, isz, isz); ib.style.rotate = rnd() * 360 + 'deg';
      tl.add(ib, [{ opacity: 0, scale: '.2' }, { opacity: 1, scale: '1.1', offset: .4 }, { opacity: 0, scale: '.8' }], t + travel, 200, 'ease-out');
      if (j % 3 === 1) sparkle(tl, rnd, q.x + (rnd() - .5) * 40, q.y - 30 * U, 24 * U, t + travel + 20);
      if (j % 3 === 0) tl.shake(t + travel, 2.6);
      jkf.push({ offset: (t + travel - jt0) / jd, translate: (rnd() - .5) * 8 + 'px ' + (rnd() - .5) * 6 + 'px' });
    });
    jkf.push({ offset: 1, translate: '0 0' });
    tl.add(tgt, jkf, jt0, jd, 'linear', true);

    /* 4. nome do golpe */
    var call = tl.text('RATATATÁ!', T.x + T.w * .05, T.y - T.h * .64, 80 * U, 'gfx-call gfx-call-mike', 'AK-47');
    tl.add(call, [{ opacity: 0, scale: '.3', rotate: '-10deg' }, { opacity: 1, scale: '1.25', rotate: '-4deg', offset: .15 }, { scale: '1', rotate: '5deg', offset: .3 }, { rotate: '-5deg', offset: .45 },
      { rotate: '4deg', offset: .6 }, { rotate: '-3deg', offset: .78 }, { opacity: 1, scale: '1', rotate: '-5deg' }], tS + 90, 760, 'ease-out');
    fade(tl, call, tHit + 520, 380, 26 * U);

    /* 5. última bala: estouro no alvo */
    var b1 = tl.part(SVG.burst('#fff', '#ffe45e', '#ff4d6d', rnd), T.x, T.y - T.h * .04, 270 * U, 270 * U);
    tl.add(b1, [{ opacity: 0, scale: '.2', rotate: '-14deg' }, { opacity: 1, scale: '1.2', rotate: '2deg', offset: .35 }, { opacity: 1, scale: '1', rotate: '5deg', offset: .62 }, { opacity: 0, scale: '1.1', rotate: '8deg' }], tHit, 420, 'cubic-bezier(.2,.9,.3,1)');
    [0, 100].forEach(function (d, m) {
      var rg = tl.part(SVG.ring(m ? '#ff4d6d' : '#fff'), T.x, T.y, 230 * U, 230 * U);
      tl.add(rg, [{ opacity: 1, scale: '.2' }, { opacity: 0, scale: m ? '1.8' : '1.45' }], tHit + d, 500, 'cubic-bezier(.1,.7,.3,1)');
    });
    shards(tl, rnd, T.x, T.y, 8, U, tHit, .9);
    for (i = 0; i < 5; i++) sparkle(tl, rnd, T.x + (rnd() - .5) * T.w * 1.4, T.y + (rnd() - .5) * T.h, (24 + rnd() * 18) * U, tHit + 30 + i * 45);
    tl.shake(tHit, 6);
    tl.add(tgt, [{ translate: '0 0', rotate: '0deg', filter: 'brightness(1)' }, { translate: ux * 22 + 'px ' + uy * 22 + 'px', rotate: (ux >= 0 ? 4 : -4) + 'deg', filter: 'brightness(2.3) saturate(.35)', offset: .16 },
      { translate: ux * 10 + 'px ' + uy * 10 + 'px', rotate: '0deg', filter: 'brightness(1.25)', offset: .45 }, { translate: '0 0', rotate: '0deg', filter: 'brightness(1)' }], tHit, 500, 'cubic-bezier(.2,.8,.3,1)', true);
    if (o.onImpact) tl.call(tHit, o.onImpact);
    return tl.run();
  }

  /* ═════════ PASSIVA · RETAGUARDA (golpe de ASSASSIN recebido) ═════════ */
  function block(o) {
    var card = o.card, stage = stageOf(card, o), res = rule.resolve(o.damage, o.attackerClass);
    if (!res.nullified) { if (o.onImpact) o.onImpact(res); return Promise.resolve(res); }   /* não é ASSASSIN: sem efeito */
    if (reduced()) return simple({ target: card, stage: stage }, 'ANULADO!', '#f6d27a', function () { if (o.onImpact) o.onImpact(res); }).then(function () { return res; });
    var C = metrics(stage, card), U = unit(C), rnd = seeded(o.seed), tl = new Timeline(stage, o.speed), i;
    var ux = -1, uy = 0, F = null;
    if (o.from) { F = metrics(stage, o.from); var d = Math.hypot(F.x - C.x, F.y - C.y) || 1; ux = (F.x - C.x) / d; uy = (F.y - C.y) / d; }
    var hx = C.x + ux * C.w * .26, hy = C.y + uy * C.h * .1 - C.h * .04, tHit = 380;

    /* 1. a mira de Mike trava no assassino */
    if (F) {
      var xs = Math.max(F.w * 1.3, 130), xh = tl.part(SVG.crosshair('#ff4d6d'), F.x, F.y, xs, xs);
      tl.add(xh, [{ opacity: 0, scale: '2.5', rotate: '140deg' }, { opacity: 1, scale: '1', rotate: '0deg' }], 0, 240, 'ease-out');
      tl.add(xh, [{ opacity: 1, scale: '1', rotate: '0deg' }, { opacity: 0, scale: '1.5', rotate: '40deg' }], tHit, 340, 'ease-out');
    }
    /* 2. o golpe tenta acertar... */
    var sl = tl.part(SVG.slashes(), hx, hy, 150 * U, 122 * U);
    tl.add(sl, [{ opacity: 0, scale: '.5' }, { opacity: 1, scale: '1', offset: .6 }, { opacity: 1, scale: '1' }], 60, 120, 'ease-out');
    tl.add(sl, [{ opacity: 1, scale: '1' }, { opacity: 0, scale: '1.15' }], 190, 70, 'ease-in');
    /* 3. ...e o carimbo de PROIBIDO desce sobre ele */
    var fs = Math.max(C.w * 1.18, 120), st = tl.part(SVG.forbid('#ff4d6d', true), C.x, C.y, fs, fs, 'gfx-forbid');
    tl.add(st, [{ opacity: 0, scale: '2.7', rotate: '-26deg' }, { opacity: 1, scale: '.9', rotate: '-8deg', offset: .7 }, { opacity: 1, scale: '1', rotate: '-8deg' }], tHit - 220, 240, 'cubic-bezier(.5,0,.3,1)');
    tl.add(st, [{ opacity: 1, scale: '1' }, { opacity: 1, scale: '1', offset: .62 }, { opacity: 0, scale: '1.12' }], tHit + 20, 880, 'ease-in');
    /* 4. impacto do carimbo */
    ['#aaffff', '#fff'].forEach(function (c, m) {
      var rg = tl.part(SVG.ring(c), C.x, C.y, 250 * U, 250 * U);
      tl.add(rg, [{ opacity: 1, scale: '.2' }, { opacity: 0, scale: m ? '1.8' : '1.45' }], tHit + m * 90, 520, 'cubic-bezier(.1,.7,.3,1)');
    });
    for (i = 0; i < 6; i++) {
      var ang = Math.atan2(uy, ux) + (rnd() - .5) * 2.4, dd = (40 + rnd() * 70) * U, sz = (46 + rnd() * 26) * U, pf = tl.part(SVG.puff(), hx, hy, sz, sz * .8);
      tl.add(pf, [{ opacity: 0, translate: '0 0', scale: '.3' }, { opacity: 1, translate: Math.cos(ang) * dd * .5 + 'px ' + Math.sin(ang) * dd * .5 + 'px', scale: '1', offset: .35 },
        { opacity: 0, translate: Math.cos(ang) * dd + 'px ' + (Math.sin(ang) * dd - 20 * U) + 'px', scale: '1.5' }], tHit, 700, 'ease-out');
    }
    shards(tl, rnd, hx, hy, 8, U, tHit, .8, ['steel', 'prism']);
    for (i = 0; i < 5; i++) sparkle(tl, rnd, C.x + (rnd() - .5) * C.w * 1.3, C.y + (rnd() - .5) * C.h * .9, (26 + rnd() * 16) * U, tHit + 40 + i * 45, i % 2 ? '#aaffff' : '#fff');
    var sub = 'dano impedido' + (o.attackerClass ? ' · ' + esc(String(o.attackerClass).toUpperCase()) : '');
    var big = tl.text('ANULADO!', C.x, C.y - C.h * .64, 86 * U, 'gfx-call gfx-call-ice', sub);
    pop(tl, big, tHit + 10, 280, .3, 1.25, 8, -4);
    fade(tl, big, 1150, 340, 24 * U);
    numberText(tl, '−' + res.blocked, C.x - C.w * .4, C.y - C.h * .16, 46 * U, 'gfx-num-blocked', tHit + 90);
    numberText(tl, '0', C.x + C.w * .34, C.y - C.h * .02, 72 * U, 'gfx-num-ice', tHit + 160);
    /* o atacante é repelido; Mike nem se mexe, só brilha */
    if (F) tl.add(o.from, [{ translate: '0 0', rotate: '0deg', filter: 'brightness(1)' }, { translate: ux * 30 + 'px ' + uy * 30 + 'px', rotate: (ux >= 0 ? 6 : -6) + 'deg', filter: 'brightness(1.8)', offset: .2 },
      { translate: ux * 10 + 'px ' + uy * 10 + 'px', rotate: '0deg', filter: 'brightness(1.2)', offset: .55 }, { translate: '0 0', rotate: '0deg', filter: 'brightness(1)' }], tHit, 540, 'cubic-bezier(.2,.8,.3,1)', true);
    tl.add(card, [{ filter: 'drop-shadow(0 0 0 rgba(170,255,255,0))', scale: '1' }, { filter: 'drop-shadow(0 0 18px #aaffff) drop-shadow(0 0 5px #fff)', scale: '1.04', offset: .3 }, { filter: 'drop-shadow(0 0 0 rgba(170,255,255,0))', scale: '1' }], tHit, 640, 'ease-out', true);
    tl.shake(tHit, 3);
    tl.call(tHit, function () { if (o.onImpact) o.onImpact(res); });
    return tl.run().then(function () { return res; });
  }

  /* ═════════ HABILIDADE · RETAGUARDA (formação de guarda) ═════════ */
  function ability(o) {
    var card = o.card, stage = stageOf(card, o);
    if (reduced()) { aura(card, o.keepAura !== false); return simple({ target: card, stage: stage }, 'RETAGUARDA', '#f6d27a'); }
    var C = metrics(stage, card), U = unit(C), rnd = seeded(o.seed), tl = new Timeline(stage, o.speed), i;
    /* a mira varre a carta */
    var xs = Math.max(C.w * 1.7, 170), xh = tl.part(SVG.crosshair('#7fe6ff'), C.x, C.y, xs, xs);
    tl.add(xh, [{ opacity: 0, scale: '2.8', rotate: '180deg' }, { opacity: 1, scale: '1.04', rotate: '0deg' }], 0, 420, 'cubic-bezier(.2,.8,.2,1)');
    tl.add(xh, [{ opacity: 1, scale: '1.04', rotate: '0deg' }, { opacity: 0, scale: '1.5', rotate: '45deg' }], 520, 320, 'ease-out');
    var gr = tl.part('<svg viewBox="-100 -100 200 200" preserveAspectRatio="none"><circle r="86" fill="none" stroke="' + INK + '" stroke-width="12"/><circle r="86" fill="none" stroke="#aaffff" stroke-width="6"/></svg>', C.x, C.y + C.h * .46, C.w * 2.1, C.w * .6);
    tl.add(gr, [{ opacity: 1, scale: '.25' }, { opacity: 0, scale: '1.15' }], 200, 760, 'cubic-bezier(.1,.7,.3,1)');
    /* seis selos "sem assassinos" pousam em volta da carta */
    var R0 = Math.max(C.w, C.h) * 1.3, ts = Math.max(52, C.w * .36);
    for (i = 0; i < 6; i++) {
      var ang = (-90 + i * 60) * Math.PI / 180, ex = Math.cos(ang) * C.w * .62, ey = Math.sin(ang) * C.h * .56, sx = Math.cos(ang) * R0, sy = Math.sin(ang) * R0 * .9, at = 300 + i * 55;
      var tk = tl.part(SVG.forbid('#ff4d6d', true), C.x + ex, C.y + ey, ts, ts, 'gfx-token');
      tl.add(tk, [{ opacity: 0, translate: (sx - ex) + 'px ' + (sy - ey) + 'px', rotate: (rnd() * 120 - 60) + 'deg', scale: '.4' }, { opacity: 1, translate: '0 0', rotate: '0deg', scale: '1.25', offset: .72 }, { opacity: 1, translate: '0 0', rotate: '0deg', scale: '1' }], at, 380, 'cubic-bezier(.3,.7,.3,1)');
      tl.add(tk, [{ opacity: 1, filter: 'brightness(1)' }, { opacity: 1, filter: 'brightness(2.6)', offset: .35 }, { opacity: 0, filter: 'brightness(1.4)' }], 900, 420, 'ease-out');
      sparkle(tl, rnd, C.x + ex, C.y + ey, 30 * U, at + 330, '#aaffff');
    }
    /* brilho que atravessa a carta + pulso azul-gelo */
    var sh = document.createElement('div');
    sh.className = 'gfx gfx-sweep';
    var F0 = C.frame || C; sh.style.cssText = 'opacity:0;left:' + (F0.x - F0.w / 2) + 'px;top:' + (F0.y - F0.h / 2) + 'px;width:' + F0.w + 'px;height:' + F0.h + 'px;clip-path:' + CARD_POLY;
    tl.layer.appendChild(sh); tl.nodes.push(sh);
    tl.add(sh, [{ opacity: 0, backgroundPosition: '160% 0' }, { opacity: 1, offset: .12 }, { opacity: 1, offset: .85 }, { opacity: 0, backgroundPosition: '-60% 0' }], 700, 560, 'ease-in-out');
    tl.add(card, [{ scale: '1', filter: 'drop-shadow(0 0 0 rgba(170,255,255,0))' }, { scale: '1.05', filter: 'drop-shadow(0 0 18px #aaffff) drop-shadow(0 0 5px #fff)', offset: .4 }, { scale: '1', filter: 'drop-shadow(0 0 0 rgba(170,255,255,0))' }], 740, 600, 'ease-in-out', true);
    /* a estrela da habilidade surge, gira e vai para o canto como selo */
    var ew = Math.max(96, Math.min(220, C.w * .8)), cy0 = C.y - C.h * .02, em = tl.part(SVG.emblem(), C.x, cy0, ew, ew, 'gfx-emblem');
    tl.add(em, [{ opacity: 0, scale: '0', rotate: '-200deg' }, { opacity: 1, scale: '1.4', rotate: '8deg', offset: .55 }, { opacity: 1, scale: '1.15', rotate: '0deg' }], 760, 520, 'cubic-bezier(.2,.9,.3,1)');
    var bx = C.x + C.w * .44, by = C.y - C.h * .45, bs = Math.max(.2, (C.w * .3) / ew), mv = (bx - C.x) + 'px ' + (by - cy0) + 'px';
    tl.add(em, [{ opacity: 1, translate: '0 0', scale: '1.15' }, { opacity: 1, translate: mv, scale: String(bs), offset: .9 }, { opacity: 0, translate: mv, scale: String(bs) }], 1380, 380, 'cubic-bezier(.5,0,.3,1)');
    var ban = tl.text('RETAGUARDA', C.x, C.y - C.h * .64 - ew * .12, 52 * U, 'gfx-call gfx-call-ice', 'anula ataques de ASSASSIN');
    pop(tl, ban, 820, 300, .3, 1.18, -5, -3);
    fade(tl, ban, 1800, 380, 16 * U);
    tl.call(1440, function () { if (o.keepAura !== false) aura(card, true); });
    return tl.run();
  }

  /* ═════════ AURA PASSIVA ═════════ */
  var BADGE = SVG.forbid('#ff4d6d', true);
  function auraHTML() { return Core.auraHTML('gfx-aura-mike', BADGE); }
  function aura(card, on) { Core.aura(card, on, { cls: 'gfx-aura-mike', badge: BADGE }); }

  root.GoghosFx.register({ id: 'mike', name: 'Mike', version: VERSION, attackName: 'AK-47', passiveName: 'Retaguarda',
    attack: attack, ability: ability, block: block, aura: aura, auraHTML: auraHTML, rule: rule });
})(typeof window !== 'undefined' ? window : this);
