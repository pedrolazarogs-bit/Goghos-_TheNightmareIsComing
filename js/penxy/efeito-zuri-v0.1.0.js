/*!
 * Efeitos da ZURI v0.1.0 (JS puro, sem áudio externo) — luz divina dourada, auréola, penas e a espada negra com olho dourado
 *
 *   Efeitos.espadaPrimordial(cartaZuri, cartaAlvo, opções)      ataque "Primordial Sword" (90 de dano)
 *     const res = await Efeitos.espadaPrimordial(zuri, inimigo, { dano: 90, onImpacto: (x) => aplicarDano(x.dano) });   // res = { dano }
 *
 *   Efeitos.curaVitalicia(cartaZuri, [aliado1, aliado2, ...], opções)   cura TOTAL (100%) em área, uma única vez por rodada
 *     const res = await Efeitos.curaVitalicia(zuri, aliados, { valores: [120, 300], onCura: (i, carta, valor) => curarTotalmente(i) });   // res = { curados }
 *
 * Opções (espadaPrimordial): dano (90) · onImpacto({dano}) no instante do golpe · onFim() · som (true) · volume (0.8)
 * Opções (curaVitalicia): valores (lista com quanto cada aliado recupera, na mesma ordem; mostrado como "+N". Sem ela aparece "100%")
 *   onCura(i, carta, valor) no instante em que a onda de luz alcança cada aliado (é a hora de encher a vida dele) · onFim() · som · volume
 * Os efeitos só mostram; o dano/cura reais e a regra de "uso único" ficam no seu jogo.
 * Durante os efeitos as cartas usam translate/scale/rotate/filter CSS. O som só toca depois de um toque/clique do jogador.
 */
(function (global) {
  'use strict';
  // Arena GOGHOS v1.8.1: mede a moldura pintada da carta (sem a faixa de vida), como os outros efeitos da arena.
  const caixaCarta = el => (global.GoghosCardShape && global.GoghosCardShape.rect(el)) || el.getBoundingClientRect();
  const Efeitos = global.Efeitos = global.Efeitos || {};
  const calmo = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const rnd = (a, b) => a + Math.random() * (b - a), cl = u => Math.max(0, Math.min(1, u)), ease = u => u * u * (3 - 2 * u);
  const pop = u => { const c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
  const DOU = ['#fff6d6', '#ffd86b', '#ffe9a8', '#ffb3d1'], PEN = ['#ffffff', '#fff6d6', '#ffe9a8'];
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
  function pena(g, x, y, s, rot, cor, al) {   // pena de anjo
    g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = al; g.fillStyle = cor; g.strokeStyle = 'rgba(255,200,90,0.9)'; g.lineWidth = Math.max(1, s * 0.08);
    g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * 0.6, -s * 0.2, 0, s); g.quadraticCurveTo(-s * 0.6, -s * 0.2, 0, -s); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(0, -s); g.lineTo(0, s * 1.15); g.stroke(); g.restore();
  }
  function cruz(g, x, y, s, al) {   // a cruz do escudo da ZURI
    g.save(); g.globalAlpha = al; g.fillStyle = '#ffe9a8'; g.shadowColor = '#ffd86b'; g.shadowBlur = 24; g.fillRect(x - s * 0.13, y - s * 0.5, s * 0.26, s); g.fillRect(x - s * 0.5, y - s * 0.13, s, s * 0.26); g.restore();
  }
  function aureola(g, x, y, rx, esc, al) {
    g.save(); g.globalAlpha = al; g.strokeStyle = '#ffe28a'; g.shadowColor = '#ffd86b'; g.shadowBlur = 16; g.lineWidth = 4.5 * esc; g.beginPath(); g.ellipse(x, y, rx, rx * 0.3, 0, 0, 6.3); g.stroke(); g.restore();
  }
  function espada(g, x, ty, esc, al, brilho) {   // espada primordial: lâmina negra com miolo claro, cruz dourada, guarda e olho dourado no punho (ponta em x,ty)
    const L = 380 * esc, w = 34 * esc, gy = ty - L;
    g.save(); g.globalAlpha = al; g.shadowColor = '#ffd86b'; g.shadowBlur = brilho; g.fillStyle = '#120d18'; g.strokeStyle = '#ffd86b'; g.lineWidth = 3 * esc;
    g.beginPath(); g.moveTo(x, ty); g.lineTo(x + w, ty - L * 0.78); g.lineTo(x + w * 0.5, gy); g.lineTo(x - w * 0.5, gy); g.lineTo(x - w, ty - L * 0.78); g.closePath(); g.fill(); g.stroke();
    g.shadowBlur = 0; g.fillStyle = '#c9def5'; g.beginPath(); g.moveTo(x, ty - L * 0.1); g.lineTo(x + w * 0.28, ty - L * 0.7); g.lineTo(x - w * 0.28, ty - L * 0.7); g.closePath(); g.fill();
    g.fillStyle = '#ffd86b'; g.fillRect(x - 4 * esc, ty - L * 0.6, 8 * esc, 26 * esc); g.fillRect(x - 11 * esc, ty - L * 0.6 + 7 * esc, 22 * esc, 8 * esc);
    g.fillStyle = '#120d18'; g.fillRect(x - w * 1.5, gy - 12 * esc, w * 3, 14 * esc); g.strokeRect(x - w * 1.5, gy - 12 * esc, w * 3, 14 * esc);
    g.fillRect(x - 8 * esc, gy - 100 * esc, 16 * esc, 90 * esc); g.strokeRect(x - 8 * esc, gy - 100 * esc, 16 * esc, 90 * esc);
    g.shadowBlur = brilho * 0.6; g.fillStyle = '#ffd86b'; g.beginPath(); g.ellipse(x, gy - 118 * esc, 14 * esc, 22 * esc, 0, 0, 6.3); g.fill();
    g.shadowBlur = 0; g.fillStyle = '#120d18'; g.beginPath(); g.ellipse(x, gy - 118 * esc, 3.5 * esc, 16 * esc, 0, 0, 6.3); g.fill(); g.restore();
  }
  function foco(g, x, y, W, H, r0, n, sd, cor, al, w) {   // raios de luz / linhas de velocidade: grossos fora, finos no centro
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
  function racha(x, y, L, n) {
    const out = [];
    for (let i = 0; i < n; i++) {
      let a = (i + rnd(-0.3, 0.3)) * 6.2832 / n, px = x, py = y; const pts = [[px, py]], len = L * rnd(0.5, 1), st = L * 0.09;
      for (let d = 0; d < len; d += st) { a += rnd(-0.5, 0.5); px += Math.cos(a) * st; py += Math.sin(a) * st; pts.push([px, py]); }
      out.push(pts);
    }
    return out;
  }
  function raiosLuz(g, x, y, len, w, al) {   // cruz de luz: 4 feixes (vertical, horizontal e diagonais menores)
    g.save(); g.globalCompositeOperation = 'lighter'; g.translate(x, y); g.globalAlpha = al;
    for (let k = 0; k < 4; k++) {
      const L = len * (k % 2 ? 0.55 : 1), gr = g.createLinearGradient(-L, 0, L, 0); gr.addColorStop(0, 'rgba(255,230,150,0)'); gr.addColorStop(0.5, 'rgba(255,255,240,1)'); gr.addColorStop(1, 'rgba(255,230,150,0)');
      g.save(); g.rotate(k * Math.PI / 4); g.fillStyle = gr; g.fillRect(-L, -w / (k % 2 ? 2 : 1) / 2, L * 2, w / (k % 2 ? 2 : 1)); g.restore();
    }
    g.restore();
  }

  /* ---------------- MOTOR ---------------- */
  function sp(P, t, esc, x, y, o) { P.push(Object.assign({ x: x, y: y, vx: 0, vy: -rnd(40, 160) * esc, gr: 0, t0: t, life: rnd(900, 1500), c: DOU[Math.random() * 4 | 0], s: rnd(5, 10) * esc, k: 's', r: rnd(-0.5, 0.5), vr: rnd(-1.5, 1.5), ph: rnd(0, 6.3) }, o || {})); }
  function desenhaP(g, P, t, dt, esc) {
    for (let i = P.length - 1; i >= 0; i--) if (t - P[i].t0 >= P[i].life) P.splice(i, 1);
    for (const q of P) {
      const u = (t - q.t0) / q.life, al = Math.min(1, u * 6) * (1 - u); q.vy += q.gr * dt; q.x += (q.vx + (q.k === 'p' ? Math.sin(t * 0.004 + q.ph) * 30 * esc : 0)) * dt; q.y += q.vy * dt; q.r += q.vr * dt;
      if (q.k === 'p') pena(g, q.x, q.y, q.s, q.r + Math.sin(t * 0.004 + q.ph) * 0.6, q.c, al); else estrela(g, q.x, q.y, q.s, q.c, al);
    }
  }
  function roda(FIM, passo, limpa) {   // cria a tela, chama passo() a cada quadro e limpa() no fim
    return new Promise(function (resolve) {
      const W = global.innerWidth, H = global.innerHeight, dpr = Math.min(global.devicePixelRatio || 1, 2), cv = document.createElement('canvas');
      cv.width = W * dpr; cv.height = H * dpr;
      Object.assign(cv.style, { position: 'fixed', left: 0, top: 0, width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99999 });
      document.body.appendChild(cv);
      const g = cv.getContext('2d'); g.scale(dpr, dpr);
      let t = 0, last = performance.now();
      (function q(now) {
        const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt * 1000; g.clearRect(0, 0, W, H); passo(g, t, dt, W, H);
        if (t < FIM) requestAnimationFrame(q); else { cv.remove(); limpa(); resolve(); }
      })(last);
    });
  }

  /* ===== ESPADA PRIMORDIAL: a espada negra cai do céu e crava no alvo, estourando em uma cruz de luz ===== */
  Efeitos.espadaPrimordial = function (origem, alvo, op) {
    op = op || {};
    const dano = op.dano == null ? 90 : op.dano, tPlunge = 520, tHit = 620, FIM = tHit + 1800;
    const ro = caixaCarta(origem), rt = caixaCarta(alvo), S = ctr(ro), T = ctr(rt), esc = escala(rt);
    const dx = T.x - S.x, dy = T.y - S.y, dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist;
    const volta = salva(origem, ['translate', 'scale']), voltaA = salva(alvo, ['translate', 'scale', 'rotate']), P = [];
    if (op.som !== false && audio(op.volume == null ? 0.8 : op.volume)) somEspada(tPlunge, tHit);
    let on = false, kb = 0, tremor = 0, cam = 0, fl = 0, cracks = [], crT = 0, dmg = null, ip = T;
    return roda(FIM, function (g, t, dt, W, H) {
      if (!on && t >= tHit) {
        on = true; ip = T; kb = 20 * esc; tremor = 14; cam = 10; fl = 1; dmg = { t0: t }; cracks = racha(T.x, T.y, Math.min(W, H) * 0.35, 9); crT = t;
        for (let i = 0; i < 36; i++) { const a = rnd(0, 6.3), v = rnd(120, 520) * esc; sp(P, t, esc, T.x, T.y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, gr: 500 * esc, life: rnd(600, 1100), s: rnd(5, 10) * esc }); }
        for (let i = 0; i < 12; i++) sp(P, t, esc, T.x + rnd(-0.4, 0.4) * rt.width, T.y, { k: 'p', c: PEN[i % 3], vx: rnd(-90, 90) * esc, vy: -rnd(100, 260) * esc, gr: 140 * esc, life: rnd(1200, 1800), s: rnd(8, 14) * esc, vr: rnd(-2, 2) });
        try { if (op.onImpacto) { const r = op.onImpacto({ dano: dano }); if (Number.isFinite(r)) dmg.valor = r; } } catch (e) { console.error(e); }   // arena: dano real (0 = esquiva ou Parry, sem número)
      }
      const up = t < tHit ? ease(cl(t / tPlunge)) : 1 - ease(cl((t - tHit) / 500)), ub = t - tHit;
      cam = Math.max(0, cam - dt * 30); tremor = Math.max(0, tremor - dt * 30); kb *= Math.exp(-dt * 7);
      const cx = calmo ? 0 : rnd(-cam, cam), cy = calmo ? 0 : rnd(-cam, cam), sq = ub >= 0 && ub < 160 ? 1 - 0.06 * Math.sin(Math.PI * ub / 160) : 1;
      origem.style.translate = cx + 'px ' + (-14 * esc * up + cy) + 'px'; origem.style.scale = String(1 + 0.06 * up);
      alvo.style.translate = (ux * kb + cx + (calmo ? 0 : rnd(-tremor, tremor))) + 'px ' + (uy * kb + cy + (calmo ? 0 : rnd(-tremor, tremor))) + 'px'; alvo.style.scale = String(sq); alvo.style.rotate = (kb * 0.1 * (ux >= 0 ? 1 : -1)) + 'deg';

      vinheta(g, W, H, T.x, T.y, 0.55 * (t < tPlunge ? ease(cl(t / tPlunge)) : 1) * cl((FIM - t) / 500), '30,10,40');
      aureola(g, S.x, ro.top - 8 * esc - 14 * esc * up, ro.width * 0.34, esc, cl(t / 250) * cl(1 - ub / 400));   // auréola da ZURI
      if (t < tPlunge && !calmo) for (let i = 0; i < 2; i++) { const a = rnd(0, 6.3), R = rt.height * 0.8; sp(P, t, esc, T.x + Math.cos(a) * R, T.y - 260 * esc + Math.sin(a) * R, { vx: -Math.cos(a) * R / 0.4, vy: -Math.sin(a) * R / 0.4, life: 400, s: rnd(4, 8) * esc }); }
      if (t >= 120 && t < tHit + 1100) {   // a espada
        const hov = T.y - 260 * esc, u = cl((t - tPlunge) / (tHit - tPlunge)), ty = (t < tPlunge ? hov + Math.sin(t / 90) * 3 * esc : hov + (T.y + 6 * esc - hov) * u * u * u);
        const al = cl((t - 120) / 300) * (1 - cl((t - tHit - 700) / 400));
        if (t >= tPlunge && t < tHit) { g.save(); g.strokeStyle = '#fff'; g.globalAlpha = 0.6 * u; g.lineWidth = 2 * esc; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(T.x + i * 12 * esc, ty - 380 * esc); g.lineTo(T.x + i * 12 * esc, ty - 380 * esc - 160 * esc * (1 - Math.abs(i) / 4)); g.stroke(); } g.restore(); }
        espada(g, T.x, ty, esc, al, 18 * esc + 20 * esc * u);
        if (t >= tHit + 700 && !calmo) { sp(P, t, esc, T.x + rnd(-1, 1) * 30 * esc, T.y - rnd(0, 380) * esc, { vy: -rnd(40, 140) * esc }); }
      }
      if (ub >= 0 && ub < 700) raiosLuz(g, T.x, T.y, (260 + 340 * cl(ub / 700)) * esc, (22 * (1 - cl(ub / 700)) + 3) * esc, 1 - cl(ub / 700));
      if (cracks.length) {
        const u = (t - crT) / 1500, pr = Math.min(1, (t - crT) / 100);
        if (u < 1) { g.save(); g.globalAlpha = u > 0.6 ? 1 - (u - 0.6) / 0.4 : 1; g.lineCap = 'round'; g.lineJoin = 'round';
          for (const w of [[7, '#1a0a14'], [2.5, '#ffe9a8']]) { g.lineWidth = w[0] * esc; g.strokeStyle = w[1]; for (const c of cracks) { g.beginPath(); c.forEach((pt, i) => { if (i <= pr * (c.length - 1)) i ? g.lineTo(pt[0], pt[1]) : g.moveTo(pt[0], pt[1]); }); g.stroke(); } }
          g.restore(); }
      }
      desenhaP(g, P, t, dt, esc);
      if (dmg) {
        const u = (t - dmg.t0) / 1500;
        if (u <= 1) {
          const v = dmg.valor != null ? dmg.valor : dano, s = '-' + v, tam = Math.min(52 * esc, (W - 16) / (s.length * 0.75)), x = Math.max(tam * s.length * 0.375 + 8, Math.min(W - tam * s.length * 0.375 - 8, T.x)), y = T.y - rt.height * 0.1 - 40 * esc * ease(cl(u * 3));
          g.globalAlpha = u > 0.75 ? 1 - (u - 0.75) / 0.25 : 1; if (v > 0) texto(g, s, x, y, tam * Math.max(0.3, pop(cl(u * 5))), 0, '#fff6d6', '#3a1f5a'); texto(g, 'ESPADA PRIMORDIAL', x, y + tam * 0.8, 11 * esc, 0, '#ffe9a8', '#3a1f5a'); g.globalAlpha = 1;
        }
      }
      if (fl > 0) { g.fillStyle = 'rgba(255,248,220,' + Math.min(1, fl) * 0.55 + ')'; g.fillRect(0, 0, W, H); fl = Math.max(0, fl - dt * 6); }
      const ui = (t - tHit) / 90;   // quadro de impacto: branco, depois preto com a cruz de luz
      if (ui >= 0 && ui < 1) {
        g.globalAlpha = 1;
        if (ui < 0.35) { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); }
        else { g.fillStyle = '#0a0412'; g.fillRect(0, 0, W, H); foco(g, ip.x, ip.y, W, H, 26 * esc, 56, 3, '#ffe9a8', 1, 0.03); raiosLuz(g, ip.x, ip.y, 420 * esc, 30 * esc, 1); }
      }
    }, function () {
      volta(); voltaA();
      try { if (op.onFim) op.onFim(); } catch (e) { console.error(e); }
    }).then(function () { return { dano: dano }; });
  };

  /* ===== CURA VITALÍCIA: auréola e raios divinos; uma onda de luz alcança cada aliado, que recebe uma coluna de luz e penas ===== */
  Efeitos.curaVitalicia = function (origem, aliados, op) {
    op = op || {};
    const tBurst = 800, DUR = 1000, FIM = tBurst + DUR + 1800, ro = caixaCarta(origem), Z = ctr(ro), esc = escala(ro), P = [];
    const itens = Array.prototype.slice.call(aliados || []).map(function (el, i) {
      const r = caixaCarta(el), p = ctr(r);
      return { el: el, i: i, r: r, p: p, d: Math.hypot(p.x - Z.x, p.y - Z.y), valor: op.valores ? op.valores[i] : null, base: baseFiltro(el), volta: salva(el, ['filter', 'scale']), on: false, tArr: 0 };
    });
    const Rmax = Math.max(60 * esc, Math.max.apply(null, itens.map(it => it.d).concat([0]))) + 40 * esc;
    itens.forEach(it => { it.tArr = tBurst + DUR * (1 - Math.sqrt(1 - Math.min(it.d / Rmax, 0.98))); });
    const volta = salva(origem, ['translate', 'scale']), topo = Math.min.apply(null, itens.map(it => it.r.top).concat([ro.top]));
    if (op.som !== false && audio(op.volume == null ? 0.8 : op.volume)) somCuraV(tBurst, itens.map(it => it.tArr));
    let on = false, fl = 0, banner = null;
    return roda(FIM, function (g, t, dt, W, H) {
      const pre = cl(t / tBurst), ub = t - tBurst;
      if (!on && t >= tBurst) {
        on = true; fl = 1; banner = { t0: t };
        for (let i = 0; i < 34; i++) { const a = rnd(0, 6.3), v = rnd(100, 420) * esc; sp(P, t, esc, Z.x, Z.y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(700, 1200), s: rnd(5, 10) * esc }); }
      }
      const up = t < tBurst ? ease(pre) : 1 - ease(cl((ub - 900) / 600));
      origem.style.translate = '0px ' + (-16 * esc * up) + 'px'; origem.style.scale = String(1 + 0.08 * up);
      vinheta(g, W, H, Z.x, Z.y, 0.5 * (t < tBurst ? ease(pre) : 1) * cl((FIM - t) / 600), '45,12,50');
      const hy = ro.top - 10 * esc - 16 * esc * up;
      foco(g, Z.x, hy, W, H, ro.height * 0.4, 40, Math.floor(t / 90), '#ffe9a8', (0.06 + 0.2 * pre) * (t < tBurst ? 1 : cl(1 - ub / 1600)), 0.018);   // raios divinos
      aureola(g, Z.x, hy, ro.width * (0.25 + 0.15 * up), esc, cl(t / 300) * cl((FIM - t) / 500));
      g.save(); g.globalCompositeOperation = 'lighter'; const gl = g.createRadialGradient(Z.x, Z.y, 0, Z.x, Z.y, ro.height * (0.6 + 0.4 * up)); gl.addColorStop(0, 'rgba(255,225,150,' + (0.15 + 0.35 * pre) * cl((FIM - t) / 600) + ')'); gl.addColorStop(1, 'rgba(255,170,200,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H); g.restore();
      if (t < tBurst && !calmo) for (let i = 0; i < 3; i++) { const a = rnd(0, 6.3), R = ro.height * 1.0; sp(P, t, esc, Z.x + Math.cos(a) * R, Z.y + Math.sin(a) * R, { vx: -Math.cos(a) * R / 0.4, vy: -Math.sin(a) * R / 0.4, life: 400, s: rnd(4, 8) * esc }); }
      if (ub >= 0 && ub < 900) cruz(g, Z.x, Z.y, ro.width * (0.8 + 1.6 * ease(cl(ub / 500))), 0.6 * (1 - cl(ub / 900)));   // cruz sagrada se abrindo atrás da ZURI
      if (ub >= 0 && ub < DUR + 300) {   // onda de luz dourada e rosa
        const u = cl(ub / DUR), r = Rmax * (1 - (1 - u) * (1 - u));
        g.save(); g.globalAlpha = 1 - u * 0.8; g.strokeStyle = '#ffe28a'; g.shadowColor = '#ffd86b'; g.shadowBlur = 18; g.lineWidth = (7 * (1 - u) + 2) * esc; g.beginPath(); g.arc(Z.x, Z.y, r, 0, 6.3); g.stroke();
        g.strokeStyle = '#ffb3d1'; g.shadowColor = '#ffb3d1'; g.lineWidth = 3 * esc; g.globalAlpha = 0.7 * (1 - u); g.beginPath(); g.arc(Z.x, Z.y, r * 0.82, 0, 6.3); g.stroke(); g.restore();
      }
      for (const it of itens) {
        if (!it.on && t >= it.tArr) {
          it.on = true;
          for (let k = 0; k < 14; k++) sp(P, t, esc, it.r.left + rnd(0, 1) * it.r.width, it.r.top - rnd(0, 120) * esc, { k: 'p', c: PEN[k % 3], vy: rnd(30, 90) * esc, vx: rnd(-20, 20), gr: 0, life: rnd(1500, 2200), s: rnd(7, 13) * esc, vr: rnd(-1.5, 1.5) });
          for (let k = 0; k < 18; k++) sp(P, t, esc, it.r.left + rnd(0.1, 0.9) * it.r.width, it.p.y + rnd(-0.1, 0.5) * it.r.height, { vy: -rnd(60, 200) * esc, s: rnd(5, 10) * esc });
          try { if (op.onCura) op.onCura(it.i, it.el, it.valor); } catch (e) { console.error(e); }
        }
        const ua = t - it.tArr;
        if (ua >= 0 && ua < 1800) {
          const pulse = cl(ua / 160) * Math.exp(-Math.max(0, ua - 160) / 500), e = ua < 150 ? ua / 150 : cl(1 - (ua - 150) / 750), hgt = it.r.bottom * ease(cl(ua / 200));
          g.save(); g.globalCompositeOperation = 'lighter';   // coluna de luz descendo do céu
          const pg = g.createLinearGradient(0, 0, 0, it.r.bottom); pg.addColorStop(0, 'rgba(255,240,190,0)'); pg.addColorStop(0.6, 'rgba(255,236,170,' + 0.55 * e + ')'); pg.addColorStop(1, 'rgba(255,200,170,' + 0.25 * e + ')');
          g.fillStyle = pg; g.fillRect(it.p.x - it.r.width * 0.45, 0, it.r.width * 0.9, hgt); g.restore();
          aureola(g, it.p.x, it.r.top - 6 * esc, it.r.width * 0.3, esc * 0.8, cl(ua / 200) * (1 - cl((ua - 700) / 500)));   // bênção: uma auréola sobre o aliado
          it.el.style.filter = 'brightness(' + (1 + 0.35 * pulse) + ') saturate(' + (1 + 0.2 * pulse) + ')' + it.base; if (!calmo) it.el.style.scale = String(1 + 0.05 * pulse);
          const s = it.valor > 0 ? '+' + Math.round(it.valor) : '100%', tam = Math.min(40 * esc, (W - 16) / (s.length * 0.75)), uu = ua / 1700, x = Math.max(tam * s.length * 0.375 + 8, Math.min(W - tam * s.length * 0.375 - 8, it.p.x)), y = it.p.y - it.r.height * 0.05 - 50 * esc * ease(cl(ua / 1200));
          g.globalAlpha = uu > 0.7 ? 1 - (uu - 0.7) / 0.3 : 1; texto(g, s, x, y, tam * Math.max(0.3, pop(cl(ua / 250))), 0, '#fff6d6', '#8a2a5a'); texto(g, 'VIDA CHEIA', x, y + tam * 0.75, 10 * esc, 0, '#ffe9a8', '#8a2a5a'); g.globalAlpha = 1;
        }
      }
      desenhaP(g, P, t, dt, esc);
      if (banner) {
        const u = (t - banner.t0) / 1700;
        if (u <= 1) { const tam = Math.min(34 * esc, (W - 16) / 12); g.globalAlpha = u > 0.75 ? 1 - (u - 0.75) / 0.25 : 1; texto(g, 'CURA VITALÍCIA', W / 2, Math.max(30 * esc, topo - 30 * esc), tam * Math.max(0.3, pop(cl(u * 4))), 0, '#fff6d6', '#8a2a5a'); g.globalAlpha = 1; }
      }
      if (fl > 0) { g.fillStyle = 'rgba(255,248,220,' + Math.min(1, fl) * 0.6 + ')'; g.fillRect(0, 0, W, H); fl = Math.max(0, fl - dt * 5); }
    }, function () {
      volta(); itens.forEach(it => it.volta());
      try { if (op.onFim) op.onFim(); } catch (e) { console.error(e); }
    }).then(function () { return { curados: itens.length }; });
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
  const sino = (t, f, dur, vol) => { tom(t, 'sine', f, f, dur, vol); tom(t, 'triangle', f * 2, f * 2, dur * 0.6, vol * 0.25); };
  function somEspada(tPlunge, tHit) {
    const t = ac.currentTime + 0.01, at = ms => t + ms / 1000;
    [261.6, 329.6, 392, 523.3].forEach(f => { tom(t, 'sine', f, f, 0.6, 0.1, 0.45); tom(t, 'triangle', f * 2, f * 2, 0.6, 0.04, 0.45); });   // coro suave subindo
    sopro(t, tPlunge / 1000, 1500, 6000, 4, 0.2, 0.9);                                                                                             // brilho se juntando
    sopro(at(tPlunge), (tHit - tPlunge) / 1000, 400, 3500, 1, 0.5, 0.7);                                                                             // a espada cortando o ar
    const d = at(tHit);                                                                                                                              // cravada
    tom(d, 'sine', 150, 28, 0.6, 0.9); tom(d, 'triangle', 1800, 900, 0.3, 0.3); sopro(d, 0.3, 3500, 150, 0.7, 0.6, 0.05, 'lowpass'); sopro(d, 0.8, 9000, 3000, 1.5, 0.15, 0.05, 'highpass');
    sino(d + 0.04, 880, 1.4, 0.2); sino(d + 0.12, 1318.5, 1.2, 0.14);
  }
  function somCuraV(tBurst, chegadas) {
    const t = ac.currentTime + 0.01, b = t + tBurst / 1000;
    [261.6, 329.6, 392, 493.9, 523.3].forEach((f, i) => { tom(t, 'sine', f, f, tBurst / 1000 + 1.8, 0.09, 0.9 + 0.05 * i); tom(t, 'triangle', f * 2, f * 2, tBurst / 1000 + 1.8, 0.035, 1.1); });   // coro divino em crescendo
    sopro(t, tBurst / 1000, 800, 5000, 3, 0.18, 0.9);
    tom(b, 'sine', 110, 55, 2, 0.5); sopro(b, 1.2, 6000, 9000, 2, 0.12, 0.3, 'highpass'); sino(b, 1046.5, 1.6, 0.18);   // o gongo da ressurreição
    chegadas.forEach((ms, i) => { const a = t + ms / 1000; sino(a, 1318.5 + 110 * (i % 3), 1.2, 0.16); sopro(a, 0.5, 5000, 8000, 2, 0.06, 0.3, 'highpass'); });   // um sino para cada aliado curado
  }
})(window);
