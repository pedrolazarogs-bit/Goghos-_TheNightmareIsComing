/*!
 * Efeito do P.ULLYS v0.1.0 (JS puro, sem áudio externo) — Ataque Aéreo: mira trava no alvo, caças ultrassônicos cruzam a tela,
 * um míssil cai e a explosão atinge também as cartas ao redor
 *   Efeitos.ataqueAereo(cartaPullys, cartaAlvo, [cartasAoRedor], opções)
 *
 *   const res = await Efeitos.ataqueAereo(pullys, alvo, vizinhos, { onImpacto: (carta, dano, tipo) => causarDano(carta, dano) });
 *   // res = { dano, danoArea, atingidos }
 *
 * Opções: dano (300, no alvo principal) · danoArea (60, em cada carta ao redor) · onImpacto(carta, dano, tipo) no instante em que a explosão
 *         atinge cada carta (tipo = 'principal' ou 'area'; é a hora de tirar a vida) · onFim() · som (true) · volume (0.8)
 * Quem são as "cartas ao redor" (vizinhas do alvo) é o seu jogo que decide: passe a lista no 3º parâmetro (pode ser vazia).
 * O efeito só mostra; o dano real fica no seu jogo. Durante o efeito as cartas usam translate/scale/filter CSS.
 * O som só toca depois de um toque/clique do jogador.
 */
(function (global) {
  'use strict';
  // Arena GOGHOS v1.8.1: mede a moldura pintada da carta (sem a faixa de vida), como os outros efeitos da arena.
  const caixaCarta = el => (global.GoghosCardShape && global.GoghosCardShape.rect(el)) || el.getBoundingClientRect();
  const Efeitos = global.Efeitos = global.Efeitos || {};
  const calmo = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const rnd = (a, b) => a + Math.random() * (b - a), cl = u => Math.max(0, Math.min(1, u)), ease = u => u * u * (3 - 2 * u);
  const pop = u => { const c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
  const FOGO = ['#fff6c9', '#ffd34a', '#ff7a3d', '#ff3b5c'];
  const ctr = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 }), escala = r => Math.max(0.5, Math.min(1.6, Math.sqrt(r.width * r.height) / 260));
  const salva = (el, ps) => { const o = {}; ps.forEach(p => { o[p] = el.style[p]; }); return () => ps.forEach(p => { el.style[p] = o[p]; }); };
  const baseFiltro = el => { const f = global.getComputedStyle(el).filter; return f && f !== 'none' ? ' ' + f : ''; };

  /* ---------------- DESENHO ---------------- */
  function texto(g, s, x, y, tam, rot, fill, stroke) {
    g.save(); g.translate(x, y); g.rotate(rot); g.font = '900 ' + tam + 'px "Arial Black",Impact,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = tam * 0.18; g.strokeStyle = stroke; g.strokeText(s, 0, 0); g.fillStyle = fill; g.fillText(s, 0, 0); g.restore();
  }
  function estrela(g, x, y, r, cor, al) {
    g.save(); g.globalAlpha = al; g.fillStyle = cor; g.shadowColor = cor; g.shadowBlur = 10; g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, d = i % 2 ? r * 0.22 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
    g.closePath(); g.fill(); g.restore();
  }
  function foco(g, x, y, W, H, r0, n, sd, cor, al, w) {   // linhas de velocidade de anime
    g.save(); g.fillStyle = cor; g.globalAlpha = al; const R = Math.hypot(W, H);
    for (let i = 0; i < n; i++) {
      const sn = Math.sin((i + 1) * 78.233 + sd * 12.9898) * 43758.5453, f = sn - Math.floor(sn), a = (i + f * 0.9) * 6.2832 / n, l = R * (0.45 + f * 0.55), q = w * (0.5 + f), r = r0 * (0.8 + f * 0.6);
      g.beginPath(); g.moveTo(x + Math.cos(a - q) * l, y + Math.sin(a - q) * l); g.lineTo(x + Math.cos(a + q) * l, y + Math.sin(a + q) * l); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.closePath(); g.fill();
    }
    g.restore();
  }
  function vinheta(g, W, H, x, y, al, cor) {
    const R = Math.hypot(W, H) * 0.55, gr = g.createRadialGradient(x, y, R * 0.38, x, y, R);
    gr.addColorStop(0, 'rgba(' + cor + ',0)'); gr.addColorStop(1, 'rgba(' + cor + ',' + al + ')'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  function mira(g, x, y, r, rot, al, cor) {   // mira de travamento
    g.save(); g.translate(x, y); g.globalAlpha = al; g.strokeStyle = cor; g.fillStyle = cor; g.shadowColor = cor; g.shadowBlur = 12; g.lineWidth = Math.max(2, r * 0.05);
    g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.stroke();
    g.save(); g.rotate(rot); g.setLineDash([r * 0.25, r * 0.18]); g.beginPath(); g.arc(0, 0, r * 1.18, 0, 6.3); g.stroke(); g.restore();
    g.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; g.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55); g.lineTo(Math.cos(a) * r * 1.35, Math.sin(a) * r * 1.35); } g.stroke();
    g.beginPath(); g.arc(0, 0, r * 0.1, 0, 6.3); g.fill(); g.restore();
  }
  function jato(g, x, y, s, al) {   // caça ultrassônico visto de cima, voando para a direita
    g.save(); g.translate(x, y); g.globalAlpha = al; g.shadowColor = '#b46bff'; g.shadowBlur = 12; g.fillStyle = '#1a1230'; g.strokeStyle = '#b46bff'; g.lineWidth = Math.max(1, s * 0.07); g.beginPath();
    [[1.3, 0], [0.2, 0.2], [-0.7, 0.95], [-0.5, 0.22], [-0.85, 0.12], [-0.85, -0.12], [-0.5, -0.22], [-0.7, -0.95], [0.2, -0.2]].forEach((p, i) => i ? g.lineTo(p[0] * s, p[1] * s) : g.moveTo(p[0] * s, p[1] * s));
    g.closePath(); g.fill(); g.stroke(); g.shadowBlur = 0; g.fillStyle = '#ffe9a8'; g.beginPath(); g.ellipse(0.45 * s, 0, 0.28 * s, 0.07 * s, 0, 0, 6.3); g.fill();
    g.shadowColor = '#ff9a3d'; g.shadowBlur = 14; g.fillStyle = '#ffd34a'; g.beginPath(); g.arc(-0.9 * s, 0, 0.13 * s, 0, 6.3); g.fill(); g.restore();
  }
  function missil(g, x, y, a, esc) {   // míssil com chama
    g.save(); g.translate(x, y); g.rotate(a); const L = 30 * esc, w = 5 * esc, fl = g.createLinearGradient(-L, 0, -L * 2.2, 0);
    fl.addColorStop(0, 'rgba(255,220,120,1)'); fl.addColorStop(1, 'rgba(255,80,40,0)'); g.fillStyle = fl; g.beginPath(); g.moveTo(-L, -w * 0.7); g.lineTo(-L * 2.2 - rnd(0, 6 * esc), 0); g.lineTo(-L, w * 0.7); g.closePath(); g.fill();
    g.fillStyle = '#e9e4f2'; g.strokeStyle = '#1a1230'; g.lineWidth = 1.5 * esc; g.beginPath(); g.moveTo(L, 0); g.lineTo(L * 0.5, -w); g.lineTo(-L, -w); g.lineTo(-L, w); g.lineTo(L * 0.5, w); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#b46bff'; [-1, 1].forEach(s => { g.beginPath(); g.moveTo(-L, s * w); g.lineTo(-L * 1.3, s * w * 2.2); g.lineTo(-L * 0.6, s * w); g.closePath(); g.fill(); }); g.restore();
  }
  function bola(g, x, y, R, u) {   // bola de fogo
    const r = R * (0.35 + 0.65 * ease(cl(u * 2.2))), a = 1 - cl((u - 0.25) / 0.75), gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,230,' + a + ')'); gr.addColorStop(0.3, 'rgba(255,220,90,' + a + ')'); gr.addColorStop(0.65, 'rgba(255,110,40,' + a * 0.85 + ')'); gr.addColorStop(1, 'rgba(180,40,120,0)');
    g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
  }

  /* ---------------- MOTOR ---------------- */
  function roda(FIM, passo, limpa, op) {
    return new Promise(function (resolve) {
      const W = global.innerWidth, H = global.innerHeight, dpr = Math.min(global.devicePixelRatio || 1, 2), cv = document.createElement('canvas');
      cv.width = W * dpr; cv.height = H * dpr;
      Object.assign(cv.style, { position: 'fixed', left: 0, top: 0, width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99999 });
      document.body.appendChild(cv);
      const g = cv.getContext('2d'); g.scale(dpr, dpr);
      let t = 0, last = performance.now();
      (function q(now) {
        if(op.signal?.aborted||op.encerrar?.()){cv.remove();limpa();resolve();return;}
        if(op.pausado?.()){last=now;requestAnimationFrame(q);return;}
        const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt * 1000; g.clearRect(0, 0, W, H); passo(g, t, dt, W, H);
        if (t < FIM) requestAnimationFrame(q); else { cv.remove(); limpa(); resolve(); }
      })(last);
    });
  }

  Efeitos.ataqueAereo = function (origem, alvo, vizinhos, op) {
    op = op || {};
    const dano = op.dano == null ? 300 : op.dano, area = op.danoArea == null ? 60 : op.danoArea, tLaunch = 700, tHit = 1000, FIM = tHit + 2300, VEL = 1.6;   // VEL: velocidade da onda de choque (px/ms)
    const ro = caixaCarta(origem), rt = caixaCarta(alvo), S = ctr(ro), T = ctr(rt), esc = escala(rt), Wd = global.innerWidth;
    const viz = Array.prototype.slice.call(vizinhos || []).map(function (el, i) { const r = caixaCarta(el), p = ctr(r), d = Math.hypot(p.x - T.x, p.y - T.y); return { el: el, i: i, r: r, p: p, d: d, base: baseFiltro(el), volta: salva(el, ['filter', 'translate', 'scale']), on: false, tArr: tHit + Math.max(40, (d - rt.width * 0.4) / VEL) }; });
    const topo = Math.min.apply(null, viz.map(v => v.r.top).concat([rt.top, ro.top])), jy = Math.max(24 * esc, topo - 70 * esc), JW = Wd + 160 * esc, frac = cl((T.x + 80 * esc) / JW), tJ0 = 760 - 700 * frac;   // os caças cruzam a vertical do alvo em t = 760
    const jx = (t, off) => -80 * esc + JW * cl((t - tJ0 - (off || 0)) / 700), J0 = { x: jx(tLaunch), y: jy };
    const base = baseFiltro(alvo), voltaA = salva(alvo, ['filter', 'translate', 'scale']), voltaO = salva(origem, ['translate', 'scale']), P = [], expl = [], tits = [];
    if (op.som !== false && audio(op.volume == null ? 0.8 : op.volume)) somAereo(tJ0, tLaunch, tHit, viz.map(v => v.tArr));
    const sp = (t, x, y, o) => P.push(Object.assign({ x: x, y: y, vx: 0, vy: 0, gr: 0, t0: t, life: 800, c: FOGO[Math.random() * 4 | 0], s: 6 * esc, k: 's', r: rnd(0, 6.3), vr: 0 }, o));
    const fumaca = (t, x, y, n, sz) => { for (let i = 0; i < n; i++) sp(t, x + rnd(-1, 1) * sz * 0.5, y + rnd(-1, 1) * sz * 0.3, { k: 'f', c: 'rgb(' + (45 + (Math.random() * 25 | 0)) + ',38,58)', vx: rnd(-30, 30) * esc, vy: -rnd(30, 120) * esc, life: rnd(1000, 1700), s: sz * rnd(0.3, 0.55) }); };
    const faiscas = (t, x, y, n, v) => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.3), s = rnd(0.3, 1) * v; sp(t, x, y, { vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * 0.2, gr: 600 * esc, life: rnd(500, 1000), s: rnd(4, 9) * esc, k: Math.random() < 0.35 ? 'd' : 's', c: Math.random() < 0.35 ? '#3a2a44' : FOGO[Math.random() * 4 | 0] }); } };
    let on = false, kb = 0, tremor = 0, cam = 0, ip = T, dmg = [];

    function impacto(el, valor, tipo) {
      try { const real = op.onImpacto?.(el, valor, tipo); return Number.isFinite(real) ? real : valor; }
      catch (e) { console.error(e); return valor; }
    }
    return roda(FIM, function (g, t, dt, W, H) {
      if (!on && t >= tHit) {
        on = true; ip = T; cam = 18; tremor = 16; kb = 26 * esc; expl.push({ x: T.x, y: T.y, R: Math.max(rt.width, rt.height) * 1.1, t0: t, life: 900 });
        faiscas(t, T.x, T.y, 46, 760 * esc); fumaca(t, T.x, T.y, 14, Math.max(rt.width, rt.height) * 0.9);
        dmg.push({ t0: t, x: T.x, y: T.y - rt.height * 0.1, s: '-' + impacto(alvo, dano, 'principal'), g: 1.3, sub: 'ATAQUE AÉREO' });
      }
      cam = Math.max(0, cam - dt * 28); tremor = Math.max(0, tremor - dt * 30); kb *= Math.exp(-dt * 6);
      const cx = calmo ? 0 : rnd(-cam, cam), cy = calmo ? 0 : rnd(-cam, cam), ub = t - tHit, up = t < tHit ? ease(cl(t / 500)) : 1 - ease(cl(ub / 500));
      origem.style.translate = cx + 'px ' + (-10 * esc * up + cy) + 'px'; origem.style.scale = String(1 + 0.05 * up);
      const sc = ub >= 0 && ub < 900 ? (ub < 80 ? 2.5 : 0.55 + 0.45 * ease(cl((ub - 80) / 900))) : 1;   // o alvo queima e escurece
      alvo.style.translate = (kb + cx + (calmo ? 0 : rnd(-tremor, tremor))) + 'px ' + (cy + (calmo ? 0 : rnd(-tremor, tremor))) + 'px'; alvo.style.filter = (ub >= 0 && ub < 900 ? 'brightness(' + sc + ') ' : '') + base.trim();

      vinheta(g, W, H, T.x, T.y, 0.5 * (t < 500 ? ease(cl(t / 500)) : 1) * cl((FIM - t) / 700), '30,6,60');
      if (t < tHit) for (let k = 0; k < 3; k++) {   // ondas de rádio: P.ULLYS comanda o ataque
        const ph = ((t / 700) + k / 3) % 1; g.save(); g.globalAlpha = 0.8 * (1 - ph) * cl(t / 200); g.strokeStyle = k % 2 ? '#ffe9a8' : '#b46bff'; g.lineWidth = 3 * esc; g.beginPath(); g.arc(S.x, ro.top - 6 * esc, ro.width * (0.2 + 0.5 * ph), -Math.PI * 0.85, -Math.PI * 0.15); g.stroke(); g.restore();
      }
      if (t < tHit + 150) {   // mira travando no alvo
        const u = ease(cl(t / 650)), r = rt.height * (1.5 - 0.88 * u), lock = t >= 650, al = cl(t / 150) * (t < tHit ? 1 : 1 - (t - tHit) / 150);
        mira(g, T.x, T.y, r * (lock ? 1 + 0.04 * Math.sin(t / 40) : 1), t / 400, al, lock ? '#ffd34a' : '#ff4d6d');
        if (lock && t < tHit) texto(g, 'ALVO TRAVADO', T.x, T.y - rt.height * 0.8, 12 * esc, 0, '#ffd34a', '#3a0a5a');
      }
      if (t >= tJ0 && t < tJ0 + 700 + 120) {   // formação de caças ultrassônicos cruzando a tela
        [[0, 0, 1], [60, -34, 0.8], [60, 34, 0.8]].forEach(function (f) {
          const x = jx(t, f[0] * 0.5), y = jy + f[1] * esc, s = 24 * esc * f[2], tl = g.createLinearGradient(x - 420 * esc, y, x, y);
          tl.addColorStop(0, 'rgba(255,255,255,0)'); tl.addColorStop(1, 'rgba(255,255,255,0.75)'); g.strokeStyle = tl; g.lineWidth = 3 * esc * f[2]; g.beginPath(); g.moveTo(Math.max(-80 * esc, x - 420 * esc), y); g.lineTo(x - 0.9 * s, y); g.stroke();
          jato(g, x, y, s, 1);
        });
        const tc = 760, uc = (t - tc) / 400;   // estrondo sônico: anel e halo de condensação no caça líder
        if (uc >= 0 && uc < 1) { const x = jx(t), g2 = g; g2.save(); g2.globalAlpha = 0.7 * (1 - uc); g2.strokeStyle = '#fff'; g2.lineWidth = 3 * esc; g2.beginPath(); g2.ellipse(x, jy, (30 + 170 * uc) * esc, (18 + 100 * uc) * esc, 0, 0, 6.3); g2.stroke(); g2.restore(); }
      }
      if (t >= tLaunch && t < tHit) {   // o míssil cai sobre o alvo deixando rastro de fumaça
        const u = (t - tLaunch) / (tHit - tLaunch), e = Math.pow(u, 1.5), x = J0.x + (T.x - J0.x) * e, y = J0.y + (T.y - J0.y) * e;
        sp(t, x, y, { k: 'f', c: 'rgb(215,208,230)', vx: rnd(-10, 10), vy: rnd(-10, 10), life: 500, s: rnd(3, 6) * esc }); missil(g, x, y, Math.atan2(T.y - J0.y, T.x - J0.x), esc);
      }
      if (ub >= 0 && ub < 700) {   // onda de choque roxa e branca
        const r = VEL * ub, al = 1 - ub / 700; g.save(); g.globalAlpha = al; g.strokeStyle = '#d9b3ff'; g.shadowColor = '#b46bff'; g.shadowBlur = 16; g.lineWidth = (10 * al + 2) * esc; g.beginPath(); g.arc(T.x, T.y, r, 0, 6.3); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 3 * esc; g.beginPath(); g.arc(T.x, T.y, r * 0.93, 0, 6.3); g.stroke(); g.restore();
      }
      viz.forEach(function (v) {   // explosões secundárias nas cartas ao redor (dano em área)
        if (!v.on && t >= v.tArr) {
          v.on = true; cam = Math.max(cam, 9); expl.push({ x: v.p.x, y: v.p.y, R: Math.max(v.r.width, v.r.height) * 0.65, t0: t, life: 700 }); faiscas(t, v.p.x, v.p.y, 20, 480 * esc); fumaca(t, v.p.x, v.p.y, 6, Math.max(v.r.width, v.r.height) * 0.6);
          dmg.push({ t0: t, x: v.p.x, y: v.p.y - v.r.height * 0.05, s: '-' + impacto(v.el, area, 'area'), g: 0.8 });
        }
        const ue = t - v.tArr;
        if (ue >= 0 && ue < 900) { const k = ue < 80 ? 2.2 : 0.6 + 0.4 * ease(cl((ue - 80) / 900)), tr = 10 * (1 - ue / 900) * esc; v.el.style.filter = 'brightness(' + k + ') ' + v.base.trim(); v.el.style.translate = (cx + (calmo ? 0 : rnd(-tr, tr))) + 'px ' + (cy + (calmo ? 0 : rnd(-tr, tr))) + 'px'; }
        else if (ue >= 900 && ue < 930) { v.el.style.filter = v.base.trim() || ''; v.el.style.translate = ''; }
      });
      for (let i = expl.length - 1; i >= 0; i--) { const e = expl[i], u = (t - e.t0) / e.life; if (u >= 1) { expl.splice(i, 1); continue; } bola(g, e.x, e.y, e.R, u); }
      for (let i = P.length - 1; i >= 0; i--) if (t - P[i].t0 >= P[i].life) P.splice(i, 1);
      for (const q of P) {
        const u = (t - q.t0) / q.life; q.vy += q.gr * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r += q.vr * dt;
        if (q.k === 'f') { g.globalAlpha = 0.6 * (1 - u); g.fillStyle = q.c; g.beginPath(); g.arc(q.x, q.y, q.s * (1 + 2.2 * u), 0, 6.3); g.fill(); g.globalAlpha = 1; }
        else if (q.k === 'd') { g.save(); g.translate(q.x, q.y); g.rotate(q.r + u * 8); g.globalAlpha = 1 - u * u; g.fillStyle = q.c; g.beginPath(); g.moveTo(-q.s, 0); g.lineTo(q.s, -q.s * 0.5); g.lineTo(q.s * 0.3, q.s * 0.6); g.closePath(); g.fill(); g.restore(); }
        else estrela(g, q.x, q.y, q.s, q.c, Math.min(1, u * 8) * (1 - u));
      }
      if (t >= 200 && t < 1400) { const u = (t - 200) / 1200, tam = Math.min(34 * esc, (W - 16) / 12); g.globalAlpha = u > 0.75 ? 1 - (u - 0.75) / 0.25 : 1; texto(g, 'ATAQUE AÉREO', W / 2, Math.max(30 * esc, topo - 32 * esc), tam * Math.max(0.3, pop(cl(u * 5))), 0, '#ffe9a8', '#4a14a8'); g.globalAlpha = 1; }
      dmg = dmg.filter(d => t - d.t0 < 1500);
      for (const d of dmg) {
        const u = (t - d.t0) / 1500, tam = Math.min(46 * esc * d.g, (W - 16) / (d.s.length * 0.75)), x = Math.max(tam * d.s.length * 0.375 + 8, Math.min(W - tam * d.s.length * 0.375 - 8, d.x)), y = d.y - 45 * esc * ease(cl(u * 2.5));
        g.globalAlpha = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1; texto(g, d.s, x, y, tam * Math.max(0.3, pop(cl(u * 5))), 0, '#fff6c9', '#5a14b8'); if (d.sub) texto(g, d.sub, x, y + tam * 0.8, 11 * esc, 0, '#ffe9a8', '#5a14b8'); g.globalAlpha = 1;
      }
      const ui = ub / 90;   // quadro de impacto: branco, depois preto com linhas de explosão
      if (ui >= 0 && ui < 1) {
        g.globalAlpha = 1;
        if (ui < 0.35) { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); }
        else { g.fillStyle = '#0a0412'; g.fillRect(0, 0, W, H); foco(g, ip.x, ip.y, W, H, 30 * esc, 60, 6, '#ffd34a', 1, 0.034); g.fillStyle = '#fff'; g.beginPath(); g.arc(ip.x, ip.y, 52 * esc, 0, 6.3); g.fill(); }
      }
    }, function () {
      voltaO(); voltaA(); viz.forEach(v => v.volta());
      try { if (op.onFim) op.onFim(); } catch (e) { console.error(e); }
    }, op).then(function () { return { dano: dano, danoArea: area, atingidos: 1 + viz.length }; });
  };

  /* ---------------- SOM (Web Audio, tudo sintetizado) ---------------- */
  let ac, bus;
  function audio(vol) {
    const C = global.AudioContext || global.webkitAudioContext;
    if (!C) return null;
    if (!ac) { ac = new C(); const comp = ac.createDynamicsCompressor(); bus = ac.createGain(); bus.connect(comp); comp.connect(ac.destination); }
    if (ac.state === 'suspended') ac.resume();
    bus.gain.value = vol;
    return ac;
  }
  function env(g, t, atk, dur, vol) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  function sopro(t, dur, f0, f1, q, vol, atk, tipo) {
    const n = Math.ceil(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = b; f.type = tipo || 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, Math.max(0.001, dur * (atk || 0.3)), dur, vol);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t); s.stop(t + dur);
  }
  function tom(t, tipo, f0, f1, dur, vol, atk) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, atk || 0.005, dur, vol); o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur);
  }
  function somAereo(tJ0, tLaunch, tHit, chegadas) {
    const t = ac.currentTime + 0.01, at = ms => t + ms / 1000;
    sopro(t, 0.15, 1800, 1800, 3, 0.1, 0.2); [0.1, 0.3, 0.45, 0.55, 0.62].forEach(s => tom(t + s, 'square', 1400, 1400, 0.05, 0.1)); tom(t + 0.65, 'square', 2000, 2000, 0.25, 0.12);   // rádio e bipes da mira travando
    const j = at(tJ0);                                                                                  // caças passando (efeito Doppler)
    sopro(j, 0.35, 300, 2800, 1, 0.5, 0.8); sopro(j + 0.35, 0.35, 2800, 300, 1, 0.5, 0.1); tom(j, 'sawtooth', 200, 500, 0.35, 0.07, 0.3); tom(j + 0.35, 'sawtooth', 500, 180, 0.35, 0.07, 0.05);
    const c = at(760); sopro(c, 0.15, 7000, 1500, 0.8, 0.7, 0.02, 'highpass'); tom(c, 'sine', 120, 40, 0.4, 0.6);   // estrondo sônico
    const l = at(tLaunch); tom(l, 'sine', 2600, 600, 0.3, 0.12); sopro(l, 0.3, 1800, 900, 1, 0.25, 0.3);          // míssil assobiando
    const h = at(tHit);                                                                                  // explosão principal
    tom(h, 'sine', 110, 25, 1.4, 1); sopro(h, 1.8, 2800, 70, 0.7, 1, 0.03, 'lowpass'); sopro(h, 0.2, 9000, 1500, 0.8, 0.8, 0.02, 'highpass'); for (let i = 0; i < 6; i++) sopro(h + 0.15 + rnd(0, 0.5), 0.06, 5000, 2000, 1, 0.3, 0.1, 'highpass');
    chegadas.forEach(ms => { const a = at(ms); tom(a, 'sine', 130, 35, 0.6, 0.6); sopro(a, 0.8, 2500, 100, 0.7, 0.6, 0.04, 'lowpass'); });   // explosões em área
  }
})(window);
