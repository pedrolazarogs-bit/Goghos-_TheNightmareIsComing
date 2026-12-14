/*!
 * Efeitos do STRIKER (JS puro, sem áudio externo)
 *   AWM ........ Efeitos.awm(cartaStriker, cartaAlvo, opções)                 ataque (250): luneta, travamento, tiro e tracer
 *   Na Mira .... Efeitos.naMira.ativar(cartaStriker)                           camuflagem óptica permanente (passiva)
 *                Efeitos.naMira(cartaStriker, cartaAtacante, { velAtacante, velStriker })
 *                                                                             alguém tenta atacá-lo: mais rápido = não consegue mirar; igual ou mais lento = percebe
 *
 *   Efeitos.naMira.ativar(striker);                                            ao entrar em campo
 *   const percebido = await Efeitos.naMira(striker, atacante, { velAtacante, velStriker });   // true: o atacante percebeu o Striker e o ataque segue
 *                                                                                            // false: mais rápido, não consegue mirar e o ataque não acontece
 *   await Efeitos.awm(striker, inimigo, { dano: 250, onImpacto: () => aplicarDano() });
 *
 * Na Mira (regra da ficha): o Striker não pode ser atacado por quem tem velocidade MAIOR que a dele; só é percebido por quem é mais lento ou igual.
 * naMira devolve Promise<boolean>: true = percebido (o ataque pode seguir), false = bloqueado. Dá para forçar com { forcar: 'bloquear' | 'revelar' }.
 *
 * Opções (awm): ponto {x,y} da boca do cano no Striker e mira {x,y} no alvo (frações 0–1) · dano (número mostrado) · onImpacto() · onFim()
 * Opções (naMira): velAtacante · velStriker (mostradas na tela) · forcar · duracao (ms que ele fica visível ao ser percebido, 1100)
 * Gerais: som (true) · volume (0.8). Requisito de naMira: o elemento do Striker contém um <img> com a arte (PNG/WebP transparente) e não tem overflow:hidden.
 * Efeitos.naMira.desativar(carta) remove a camuflagem; Efeitos.naMira.remover(carta) limpa tudo. O som só toca depois de um toque/clique do jogador.
 */
(function (global) {
  'use strict';
  // Arena GOGHOS v1.8.1: mede a moldura pintada da carta (sem a faixa de vida), como os outros efeitos da arena.
  const caixaCarta = el => (global.GoghosCardShape && global.GoghosCardShape.rect(el)) || el.getBoundingClientRect();
  const Efeitos = global.Efeitos = global.Efeitos || {};
  const calmo = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = u => u * u * (3 - 2 * u);
  const pop = u => { const c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
  const tela = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const MONO = '"Courier New",Courier,monospace';

  function sobreposicao() {   // tela cheia por cima de tudo
    const W = global.innerWidth, H = global.innerHeight, cv = tela(0, 0), dpr = Math.min(global.devicePixelRatio || 1, 2);
    cv.width = W * dpr; cv.height = H * dpr;
    Object.assign(cv.style, { position: 'fixed', left: 0, top: 0, width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99999 });
    document.body.appendChild(cv);
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    return { cv: cv, g: g, W: W, H: H };
  }
  const ponto = (el, p) => { const r = caixaCarta(el); return { x: r.left + r.width * p.x, y: r.top + r.height * p.y, w: r.width, h: r.height, r: r }; };
  function texto(g, s, x, y, tam, fill, stroke) {
    g.save(); g.translate(x, y); g.font = '900 ' + tam + 'px "Arial Black",Impact,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = tam * 0.18; g.strokeStyle = stroke; g.strokeText(s, 0, 0); g.fillStyle = fill; g.fillText(s, 0, 0); g.restore();
  }
  function mono(g, s, x, y, tam, cor, alfa, align) {
    g.save(); g.globalAlpha = alfa == null ? 1 : alfa; g.font = '700 ' + tam + 'px ' + MONO; g.textAlign = align || 'left'; g.textBaseline = 'middle'; g.fillStyle = cor; g.fillText(s, x, y); g.restore();
  }

  /* ---------------- LUNETA DO AWM ---------------- */
  function luneta(g, W, H, cx, cy, R, esc, o) {
    const gr = g.createRadialGradient(cx, cy, R * 0.96, cx, cy, R * 1.04);   // tudo fora da luneta escurece, com um tom roxo
    gr.addColorStop(0, 'rgba(12,0,36,0)'); gr.addColorStop(1, 'rgba(12,0,36,' + 0.9 * o.dim + ')'); g.fillStyle = gr; g.fillRect(-20, -20, W + 40, H + 40);
    g.save(); g.globalAlpha = o.dim;
    const x = cx + o.dx, y = cy + o.dy, cor = '#fff7e0';
    for (const p of (o.ab ? [[-o.ab, '#4df0ff'], [o.ab, '#ff4d6a'], [0, cor]] : [[0, cor]])) { g.strokeStyle = p[1]; g.lineWidth = 3 * esc; g.beginPath(); g.arc(cx + p[0], cy, R, 0, 6.3); g.stroke(); }   // aro (com aberração cromática no tiro)
    g.strokeStyle = 'rgba(170,90,255,.8)'; g.lineWidth = 1.5 * esc; g.beginPath(); g.arc(cx, cy, R * 0.975, 0, 6.3); g.stroke();
    g.strokeStyle = 'rgba(255,247,224,.7)'; g.lineWidth = 1.2 * esc;
    for (let i = 0; i < 48; i++) { const a = i * Math.PI / 24, l = (i % 12 === 0 ? 14 : i % 6 === 0 ? 9 : 5) * esc; g.beginPath(); g.moveTo(cx + Math.cos(a) * R * 0.975, cy + Math.sin(a) * R * 0.975); g.lineTo(cx + Math.cos(a) * (R * 0.975 - l), cy + Math.sin(a) * (R * 0.975 - l)); g.stroke(); }   // escala
    g.strokeStyle = cor; g.fillStyle = cor;
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (v) {   // retículo: traço grosso perto do aro, fino no centro, com pontos de medida
      g.lineWidth = 5 * esc; g.beginPath(); g.moveTo(x + v[0] * R * 0.97, y + v[1] * R * 0.97); g.lineTo(x + v[0] * R * 0.62, y + v[1] * R * 0.62); g.stroke();
      g.lineWidth = 1.2 * esc; g.beginPath(); g.moveTo(x + v[0] * R * 0.62, y + v[1] * R * 0.62); g.lineTo(x + v[0] * R * 0.07, y + v[1] * R * 0.07); g.stroke();
      for (let k = 1; k <= 3; k++) { g.beginPath(); g.arc(x + v[0] * R * 0.154 * k, y + v[1] * R * 0.154 * k, 2 * esc, 0, 6.3); g.fill(); }
    });
    g.fillStyle = '#ff3b4f'; g.beginPath(); g.arc(x, y, 2.4 * esc, 0, 6.3); g.fill();
    if (o.trava > 0) {   // colchetes de travamento fecham sobre o alvo
      const s = R * (0.55 - 0.4 * ease(o.trava)), L = s * 0.4; g.strokeStyle = o.lock ? '#ff3b4f' : cor; g.lineWidth = (o.lock ? 3.5 : 2.2) * esc;
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) { g.beginPath(); g.moveTo(cx + sx * s, cy + sy * (s - L)); g.lineTo(cx + sx * s, cy + sy * s); g.lineTo(cx + sx * (s - L), cy + sy * s); g.stroke(); }
    }
    const fs = Math.max(10, 11 * esc);
    mono(g, 'AWM  .338 LAPUA', cx - R * 0.8, cy + R * 0.78, fs, 'rgba(255,247,224,.85)'); mono(g, 'ALC 412 M · VENTO 3.2', cx + R * 0.8, cy + R * 0.78, fs, 'rgba(255,247,224,.85)', 1, 'right');
    if (o.lock && o.piscar) mono(g, 'TRAVADO', cx, cy - R * 0.78, fs * 1.3, '#ff3b4f', 1, 'center');
    g.restore();
  }
  function marcaAlvo(g, x, y, r, a) {   // símbolo do Striker: coração dentro da mira
    g.save(); g.globalAlpha = a; g.translate(x, y);
    g.fillStyle = '#ee4b63'; g.strokeStyle = '#fff'; g.lineWidth = r * 0.16; g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.fill(); g.stroke();
    g.fillStyle = '#2a2535'; g.beginPath(); g.moveTo(0, r * 0.45); g.bezierCurveTo(-r * 0.75, -r * 0.05, -r * 0.45, -r * 0.55, 0, -r * 0.2); g.bezierCurveTo(r * 0.45, -r * 0.55, r * 0.75, -r * 0.05, 0, r * 0.45); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = r * 0.14; g.lineCap = 'round';
    for (let i = 0; i < 4; i++) { const a2 = i * Math.PI / 2; g.beginPath(); g.moveTo(Math.cos(a2) * r * 1.15, Math.sin(a2) * r * 1.15); g.lineTo(Math.cos(a2) * r * 1.5, Math.sin(a2) * r * 1.5); g.stroke(); }
    g.restore();
  }

  /* ---------------- AWM: O TIRO ---------------- */
  Efeitos.awm = function (origem, alvo, op) {
    op = Object.assign({ som: true, volume: 0.8, ponto: { x: 0.88, y: 0.6 }, mira: { x: 0.5, y: 0.42 }, dano: 0 }, op);
    const TS = 450, TL = 1000, TF = 1250, TV = 70, TI = TF + TV, FIM = TI + 750;   // entra na luneta · trava · dispara · bala voa · impacto · fim
    return new Promise(function (resolve) {
      const M = ponto(origem, op.ponto), T = ponto(alvo, op.mira), dx = T.x - M.x, dy = T.y - M.y, dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist, ang = Math.atan2(dy, dx);
      const esc = cl(Math.sqrt(T.w * T.h) / 260, 0.5, 1.6), SO = sobreposicao(), g = SO.g, W = SO.W, H = SO.H, f0 = alvo.style.filter;
      const R1 = cl(Math.max(T.w, T.h) * 0.62, 90, Math.min(W, H) * 0.42), R0 = Math.hypot(W, H) * 0.7;
      let t = 0, ult = performance.now(), ps = [], aneis = [], sonicos = [], flash = 0, tremor = 0, kb = 0, atirou = false, bateu = false, rachas = null, marca = null, dmg = null, tM = -1e9;
      if (op.som && audio(op.volume)) somAwm(TS, TL, TF, TV);

      function disparo() {
        atirou = true; tM = t;
        for (let k = 0; k < 5; k++) sonicos.push({ s: (k + 1) / 6, t0: t + k * 8 });
        ps.push({ k: 'c', x: M.x, y: M.y, vx: -ux * 120 * esc + rnd(-30, 30), vy: -rnd(160, 260) * esc, g: 700, v: 1.2, m: 1.2, a: 0, va: rnd(-14, 14) });   // cartucho ejetado
        for (let k = 0; k < 5; k++) ps.push({ k: 'f', x: M.x + ux * 10 * esc, y: M.y + uy * 10 * esc, vx: ux * rnd(20, 90) + rnd(-20, 20), vy: -rnd(10, 50), g: 0, v: 1.2, m: 1.2, r: rnd(8, 14) * esc });   // fumaça do cano
        try { const d = -14 * esc; origem.animate([{ translate: '0px 0px', rotate: '0deg' }, { translate: ux * d + 'px ' + uy * d + 'px', rotate: '-2deg', offset: 0.18 }, { translate: '0px 0px', rotate: '0deg' }], { duration: 380, easing: 'ease-out' }); } catch (e) { /* sem suporte */ }
      }
      function impacto() {
        bateu = true; flash = 1; tremor = calmo ? 0 : 13; kb = 16 * esc;
        aneis.push({ r: 6 * esc, vr: 720 * esc, a: 1 }, { r: 3 * esc, vr: 420 * esc, a: 0.8 });
        for (let i = 0; i < 28; i++) { const a = rnd(0, 6.3), v = rnd(150, 620) * esc; ps.push({ k: 's', x: T.x, y: T.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 420, v: rnd(0.25, 0.6), m: 0.6, c: ['#ffffff', '#c89bff', '#ff8fa3'][i % 3] }); }
        rachas = { t0: t, rad: [], web: [[], []] };   // trincas de vidro irradiando do furo
        for (let i = 0; i < 16; i++) {
          const a = i * 6.283 / 16 + rnd(-0.15, 0.15), L = rnd(36, 115) * esc, p1 = { x: T.x + Math.cos(a) * L * 0.5 + rnd(-4, 4), y: T.y + Math.sin(a) * L * 0.5 + rnd(-4, 4) }, p2 = { x: T.x + Math.cos(a) * L + rnd(-6, 6), y: T.y + Math.sin(a) * L + rnd(-6, 6) };
          rachas.rad.push([{ x: T.x, y: T.y }, p1, p2]); rachas.web[0].push(p1); if (i % 2 === 0) rachas.web[1].push(p2);
          if (Math.random() < 0.35) { const b = a + rnd(-0.6, 0.6); rachas.rad.push([p1, { x: p1.x + Math.cos(b) * L * 0.4, y: p1.y + Math.sin(b) * L * 0.4 }]); }
        }
        marca = { t0: t };
        const dano = op.onImpacto ? op.onImpacto() : op.dano;
        if (dano > 0) dmg = { t0: t, txt: '-' + dano };
      }

      function quadro(agora) {
        if (op.signal?.aborted || op.encerrar?.()) { SO.cv.remove(); alvo.style.translate = ''; alvo.style.filter = f0; resolve(); return; }
        if (op.pausado?.()) { ult = agora; requestAnimationFrame(quadro); return; }
        const dt = Math.min(0.05, Math.max(0, (agora - ult) / 1000)); ult = agora; t += dt * 1000;
        g.clearRect(0, 0, W, H);
        if (!atirou && t >= TF) disparo();
        if (!bateu && t >= TI) impacto();

        const entra = ease(Math.min(1, t / TS)), sai = t > TI + 150 ? cl((t - TI - 150) / 450, 0, 1) : 0, dim = entra * (1 - sai);
        if (dim > 0.01) {   // a luneta: entra com zoom, balança, trava e some depois do tiro
          const R = R0 + (R1 - R0) * entra + sai * R0 * 0.5, sw = 1 - cl(t / TL, 0, 1);
          let dx2 = Math.sin(t / 330) * 14 * esc * sw, dy2 = Math.cos(t / 250) * 10 * esc * sw;
          if (t >= TF) dy2 = -22 * esc * Math.exp(-(t - TF) / 110);   // coice joga a mira para cima
          luneta(g, W, H, T.x, T.y, R, esc, { dim: dim, dx: dx2, dy: dy2, trava: cl((t - TS - 100) / (TL - TS - 100), 0, 1), lock: t >= TL, piscar: Math.floor(t / 160) % 2 === 0, ab: t >= TF && t < TF + 140 ? 3 : 0 });
        }

        g.save(); g.globalCompositeOperation = 'lighter';
        const u = Math.min(1, (t - TF) / TV);
        if (atirou) {   // tracer: linha brilhante que corta o ar, com anéis de choque supersônico
          const head = { x: M.x + dx * u, y: M.y + dy * u }, tail = { x: M.x + dx * Math.max(0, u - 0.55), y: M.y + dy * Math.max(0, u - 0.55) }, al = u < 1 ? 1 : Math.max(0, 1 - (t - TI) / 160);
          if (al > 0) { const gl = g.createLinearGradient(tail.x, tail.y, head.x, head.y); gl.addColorStop(0, 'rgba(170,90,255,0)'); gl.addColorStop(1, 'rgba(255,255,255,' + al + ')'); g.strokeStyle = gl; g.lineWidth = 3.5 * esc; g.shadowColor = '#b46cff'; g.shadowBlur = 14 * esc; g.beginPath(); g.moveTo(tail.x, tail.y); g.lineTo(head.x, head.y); g.stroke(); g.shadowBlur = 0; }
        }
        for (const s of sonicos) { const k = (t - s.t0) / 240; if (k < 0 || k > 1) continue; g.globalAlpha = 0.6 * (1 - k); g.strokeStyle = '#d9b8ff'; g.lineWidth = 1.5 * esc; g.beginPath(); g.ellipse(M.x + dx * s.s, M.y + dy * s.s, 3 * esc, (6 + 22 * k) * esc, ang, 0, 6.3); g.stroke(); }
        g.globalAlpha = 1;
        const km = (t - tM) / 110;   // clarão da boca do cano
        if (km >= 0 && km <= 1) { g.globalAlpha = 1 - km; for (let i = 0; i < 6; i++) { const a = ang + (i - 2.5) * 0.35, l = (i % 2 ? 40 : 70) * esc * (1 - km * 0.4); g.strokeStyle = i % 2 ? '#c89bff' : '#fff6c9'; g.lineWidth = 3 * esc; g.beginPath(); g.moveTo(M.x, M.y); g.lineTo(M.x + Math.cos(a) * l, M.y + Math.sin(a) * l); g.stroke(); } const gm = g.createRadialGradient(M.x, M.y, 0, M.x, M.y, 36 * esc); gm.addColorStop(0, 'rgba(255,255,255,1)'); gm.addColorStop(1, 'rgba(180,100,255,0)'); g.fillStyle = gm; g.fillRect(M.x - 36 * esc, M.y - 36 * esc, 72 * esc, 72 * esc); g.globalAlpha = 1; }
        flash = Math.max(0, flash - dt * 4);
        if (flash > 0) { const r = 130 * esc, gf = g.createRadialGradient(T.x, T.y, 0, T.x, T.y, r); gf.addColorStop(0, 'rgba(255,255,255,' + flash + ')'); gf.addColorStop(0.4, 'rgba(255,90,120,' + flash * 0.5 + ')'); gf.addColorStop(1, 'rgba(150,60,255,0)'); g.fillStyle = gf; g.fillRect(T.x - r, T.y - r, r * 2, r * 2); }
        aneis = aneis.filter(r => r.a > 0);
        for (const r of aneis) { r.r += r.vr * dt; r.a -= dt * 3; g.globalAlpha = Math.max(0, r.a); g.strokeStyle = '#fff'; g.lineWidth = 3 * esc; g.beginPath(); g.arc(T.x, T.y, r.r, 0, 6.3); g.stroke(); }
        g.restore(); g.globalAlpha = 1;

        if (rachas) {   // vidro trincado em volta do furo
          const k = (t - rachas.t0) / 800, grow = Math.min(1, (t - rachas.t0) / 90), al = k < 0.55 ? 1 : Math.max(0, 1 - (k - 0.55) / 0.45);
          if (al > 0) {
            g.save(); g.globalAlpha = al; g.strokeStyle = '#fff'; g.lineWidth = 1.6 * esc; g.shadowColor = '#b46cff'; g.shadowBlur = 8 * esc; g.lineJoin = 'round';
            for (const l of rachas.rad) { g.beginPath(); g.moveTo(l[0].x, l[0].y); for (let i = 1; i < l.length; i++) g.lineTo(l[0].x + (l[i].x - l[0].x) * grow, l[0].y + (l[i].y - l[0].y) * grow); g.stroke(); }
            g.lineWidth = 1.1 * esc; for (const w of rachas.web) { g.beginPath(); w.forEach((p, i) => i ? g.lineTo(T.x + (p.x - T.x) * grow, T.y + (p.y - T.y) * grow) : g.moveTo(T.x + (p.x - T.x) * grow, T.y + (p.y - T.y) * grow)); g.closePath(); g.stroke(); }
            g.restore();
          }
        }
        if (marca) { const k = (t - marca.t0) / 800; if (k <= 1) marcaAlvo(g, T.x, T.y, 24 * esc * Math.max(0.1, pop(Math.min(1, k * 5))), k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1); }
        ps = ps.filter(p => p.v > 0);
        for (const p of ps) {
          p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.v -= dt;
          if (p.k === 's') { g.globalAlpha = Math.max(0, p.v / p.m); g.strokeStyle = p.c; g.lineWidth = 2 * esc; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); g.stroke(); }
          else if (p.k === 'c') { p.a += p.va * dt; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.globalAlpha = Math.min(1, p.v * 2); g.fillStyle = '#e6c45a'; g.fillRect(-5 * esc, -2 * esc, 10 * esc, 4 * esc); g.restore(); }
          else { p.r += 10 * dt; g.globalAlpha = 0.28 * Math.max(0, p.v / p.m); g.fillStyle = '#cfc6e6'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.3); g.fill(); }
        }
        g.globalAlpha = 1;
        if (dmg) { const k = (t - dmg.t0) / 900; if (k <= 1) { g.globalAlpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1; texto(g, dmg.txt, T.x, T.y - T.h * 0.22 - 44 * esc * k, 50 * esc * Math.max(0.3, pop(Math.min(1, k * 5))), '#fff', '#4a14a6'); g.globalAlpha = 1; } }

        tremor = Math.max(0, tremor - dt * 30); kb *= Math.exp(-dt * 8);   // reação do alvo
        alvo.style.translate = (ux * kb + (calmo ? 0 : rnd(-tremor, tremor))) + 'px ' + (uy * kb + (calmo ? 0 : rnd(-tremor, tremor))) + 'px';
        alvo.style.filter = flash > 0.02 ? 'brightness(' + (1 + flash * 1.1) + ')' : f0;
        if (t < FIM) requestAnimationFrame(quadro);
        else { SO.cv.remove(); alvo.style.translate = ''; alvo.style.filter = f0; if (op.onFim) { try { op.onFim(); } catch (x) { console.error(x); } } resolve(); }
      }
      requestAnimationFrame(quadro);
    });
  };

  /* ---------------- NA MIRA: CAMUFLAGEM ÓPTICA ---------------- */
  const mapa = new WeakMap();
  const WB = 360, OPAC = '0.42';

  function quadroC(E, t) {
    if (E.parou) return;
    const dt = Math.min(0.05, Math.max(0, (t - E.ult) / 1000));
    if (dt < 0.028) { requestAnimationFrame(tt => quadroC(E, tt)); return; }
    E.ult = t;
    if (E.revelAte && t > E.revelAte) { E.revelAte = 0; E.art.style.transition = 'opacity .6s ease'; E.art.style.opacity = E.cloak ? OPAC : ''; }   // volta a se camuflar
    const g = E.g, W = E.W, H = E.H, gl = t < E.glitchAte;
    g.clearRect(0, 0, E.cv.width, E.cv.height);
    if (!E.cloak && !E.revelAte && !gl) { E.rodando = false; return; }
    const pu = Math.max(0, 1 - (t - E.pulso) / 600), sy = E.img.naturalHeight / H, sw = E.img.naturalWidth;
    if (E.cloak && !E.revelAte) {   // faixas de luz que varrem a carta e halo de contorno
      const m = E.tmp.getContext('2d'), k = (t / 2200) % 1, gx = -W + k * W * 2.4, gr = m.createLinearGradient(gx, 0, gx + W * 0.5, H * 0.4);
      m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, W, H);
      gr.addColorStop(0, 'rgba(190,150,255,0)'); gr.addColorStop(0.5, 'rgba(225,205,255,.65)'); gr.addColorStop(1, 'rgba(190,150,255,0)');
      m.fillStyle = gr; m.fillRect(0, 0, W, H); m.globalCompositeOperation = 'destination-in'; m.drawImage(E.img, 0, 0, W, H);
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.9; g.drawImage(E.tmp, E.ox, E.oy);
      g.globalAlpha = cl(0.4 + 0.15 * Math.sin(t / 350) + pu * 0.5, 0, 1); g.drawImage(E.halo, 0, 0); g.globalCompositeOperation = 'source-over';
    }
    const n = E.revelAte ? (gl ? 9 : 0) : E.cloak ? 3 + (pu * 6 | 0) + (gl ? 6 : 0) : (gl ? 9 : 0);
    for (let i = 0; i < n; i++) {   // fatias deslocadas: a luz se dobrando em volta dele
      const y = rnd(0, H - 24), h = rnd(5, 22), off = rnd(-8, 8) * (1 + pu * 1.5 + (gl ? 1.2 : 0));
      g.globalAlpha = 0.55; g.drawImage(E.img, 0, y * sy, sw, h * sy, E.ox + off, E.oy + y, W, h);
      if (gl) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.35; g.fillStyle = i % 2 ? '#ff4d6a' : '#4df0ff'; g.fillRect(E.ox + off, E.oy + y, W, 2); g.globalCompositeOperation = 'source-over'; }
    }
    g.globalAlpha = 1;
    requestAnimationFrame(tt => quadroC(E, tt));
  }
  function iniciar(E) { if (E.rodando) return; E.rodando = true; requestAnimationFrame(tt => { E.ult = tt; quadroC(E, tt); }); }
  function preparar(alvo) {
    let E = mapa.get(alvo);
    if (E) return E.pronto;
    const art = alvo.querySelector('.original-card > image') || alvo.querySelector('img');
    if (!art) return Promise.resolve(null);
    const svg = art.namespaceURI === 'http://www.w3.org/2000/svg';
    const img = svg ? new Image() : art;
    if (svg) img.src = art.getAttribute('href');

    E = { alvo: alvo, img: img, art: art, cloak: false, revelAte: 0, glitchAte: 0, pulso: -1e9, ult: 0 };
    mapa.set(alvo, E);
    E.pronto = new Promise(function (resolve) {
      const montar = function () {
        if (E.parou || !img.naturalWidth) { resolve(null); return; }
        const W = WB, H = Math.round(WB * img.naturalHeight / img.naturalWidth), mg = Math.round(W * 0.2);
        Object.assign(E, { W: W, H: H, ox: mg, oy: mg });
        E.cv = tela(W + 2 * mg, H + 2 * mg); E.g = E.cv.getContext('2d'); E.tmp = tela(W, H);
        if (global.getComputedStyle(alvo).position === 'static') alvo.style.position = 'relative';
        Object.assign(E.cv.style, { position: 'absolute', left: -mg / W * 100 + '%', top: -mg / H * 100 + '%', width: E.cv.width / W * 100 + '%', height: E.cv.height / H * 100 + '%', pointerEvents: 'none', zIndex: 3 });
        if (svg) {
          const layer = document.createElementNS(art.namespaceURI, 'foreignObject');
          const width = Number(art.getAttribute('width')), height = Number(art.getAttribute('height'));
          layer.setAttribute('x', -mg / W * width);
          layer.setAttribute('y', -mg / H * height);
          layer.setAttribute('width', E.cv.width / W * width);
          layer.setAttribute('height', E.cv.height / H * height);
          Object.assign(E.cv.style, {position:'static', width:'100%', height:'100%', display:'block'});
          layer.style.overflow = 'visible';
          layer.style.pointerEvents = 'none';
          layer.appendChild(E.cv);
          art.after(layer);
          E.layer = layer;
        } else alvo.appendChild(E.cv);
        const s = tela(W, H), gs = s.getContext('2d'); gs.drawImage(img, 0, 0, W, H); gs.globalCompositeOperation = 'source-in'; gs.fillStyle = 'rgb(200,160,255)'; gs.fillRect(0, 0, W, H);
        const h = tela(E.cv.width, E.cv.height), gh = h.getContext('2d'); gh.shadowColor = 'rgb(190,140,255)'; gh.shadowBlur = 0.05 * W; gh.drawImage(s, mg, mg); gh.shadowBlur = 0; gh.globalCompositeOperation = 'destination-out'; gh.drawImage(s, mg, mg);
        E.halo = h; resolve(E);
      };
      if (img.complete) montar();
      else {
        img.addEventListener('load', montar, {once:true});
        img.addEventListener('error', () => resolve(null), {once:true});
      }
    });
    return E.pronto;
  }
  function camuflar(E) { if (!E || E.parou) return; E.cloak = true; E.art.style.transition = 'opacity .6s ease'; if (!E.revelAte) E.art.style.opacity = OPAC; iniciar(E); }

  // o atacante tenta mirar no Striker: o retículo viaja até ele, tenta travar e ou escorrega (mais rápido) ou trava (igual/mais lento)
  function sequencia(striker, atacante, E, bloq, op) {
    const TT = 420, TC = 320, TLK = TT + TC, FIM = bloq ? 1800 : 1600;
    return new Promise(function (resolve) {
      const A = ponto(atacante, { x: 0.5, y: 0.45 }), S = ponto(striker, { x: 0.5, y: 0.42 }), esc = cl(Math.sqrt(S.w * S.h) / 260, 0.5, 1.6);
      const SO = sobreposicao(), g = SO.g, W = SO.W, H = SO.H;
      if (!E.cloak) camuflar(E);
      let t = 0, ult = performance.now(), aneis = [], ps = [], slips = [0, 1, 2].map(() => ({ a: rnd(0, 6.3), fez: false })), flash = 0, revelou = false, tremeu = false;
      if (op.som && audio(op.volume)) somMira(bloq, TT, TLK);

      function quadro(agora) {
        if (op.signal?.aborted || op.encerrar?.()) { SO.cv.remove(); resolve(!bloq); return; }
        if (op.pausado?.()) { ult = agora; requestAnimationFrame(quadro); return; }
        const dt = Math.min(0.05, Math.max(0, (agora - ult) / 1000)); ult = agora; t += dt * 1000;
        g.clearRect(0, 0, W, H);
        const fade = t > FIM - 400 ? Math.max(0, (FIM - t) / 400) : 1;
        let rx, ry, rr, cor, al = 1, travado = false;
        if (t < TT) { const u = ease(t / TT); rx = A.x + (S.x - A.x) * u + Math.sin(t / 60) * 3 * esc; ry = A.y + (S.y - A.y) * u + Math.cos(t / 70) * 3 * esc; rr = 38 * esc; cor = '#e6d7ff';
          g.save(); g.strokeStyle = 'rgba(190,150,255,.4)'; g.lineWidth = 1.5 * esc; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(rx, ry); g.stroke(); g.restore(); }
        else if (t < TLK) { const u = (t - TT) / TC; rx = S.x + Math.sin(t / 50) * 2 * esc; ry = S.y; rr = (38 - 18 * ease(u)) * esc; cor = '#fff7e0'; }
        else if (bloq) {   // escorrega três vezes: não consegue fixar a mira
          const k = Math.min(2, Math.floor((t - TLK) / 170)), f = ((t - TLK) % 170) / 170, o = slips[k], j = Math.sin(f * Math.PI) * 38 * esc;
          rx = S.x + Math.cos(o.a) * j; ry = S.y + Math.sin(o.a) * j; rr = (20 + 6 * Math.sin(f * Math.PI)) * esc; cor = '#ff6b81'; al = Math.random() < 0.85 ? 1 : 0.35;
          if (t - TLK < 520 && !o.fez) { o.fez = true; aneis.push({ r: 8 * esc, vr: 260 * esc, a: 0.8 }); E.pulso = performance.now(); for (let i = 0; i < 8; i++) { const a = rnd(0, 6.3), v = rnd(60, 200) * esc; ps.push({ x: S.x, y: S.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, v: 0.4, m: 0.4, c: i % 2 ? '#c89bff' : '#4df0ff' }); } }
          if (!tremeu) { tremeu = true; try { atacante.animate([{ translate: '0 0' }, { translate: '-7px 0', offset: 0.2 }, { translate: '7px 0', offset: 0.45 }, { translate: '-4px 0', offset: 0.7 }, { translate: '0 0' }], { duration: 520 }); } catch (e) { /* sem suporte */ } }   // balança a cabeça: "não vejo nada"
        } else {   // trava
          rx = S.x; ry = S.y; rr = 17 * esc; cor = '#ff3b4f'; travado = true;
          if (!revelou) { revelou = true; flash = 1; const agoraP = performance.now(); E.revelAte = agoraP + op.duracao; E.glitchAte = agoraP + 500; E.art.style.transition = 'opacity .12s'; E.art.style.opacity = '1'; aneis.push({ r: 8 * esc, vr: 520 * esc, a: 1 }, { r: 4 * esc, vr: 320 * esc, a: 0.8 }); for (let i = 0; i < 14; i++) { const a = rnd(0, 6.3), v = rnd(80, 300) * esc; ps.push({ x: S.x, y: S.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, v: 0.5, m: 0.5, c: i % 2 ? '#ff6b81' : '#fff' }); } }
        }
        g.save(); g.globalCompositeOperation = 'lighter';
        hud(g, rx, ry, rr, esc, cor, al * fade, t / 8);
        if (travado) { g.strokeStyle = '#ff3b4f'; g.globalAlpha = fade; g.lineWidth = 3 * esc; const s = rr * 1.9, L = s * 0.4; for (const sx of [-1, 1]) for (const sy of [-1, 1]) { g.beginPath(); g.moveTo(rx + sx * s, ry + sy * (s - L)); g.lineTo(rx + sx * s, ry + sy * s); g.lineTo(rx + sx * (s - L), ry + sy * s); g.stroke(); } }
        flash = Math.max(0, flash - dt * 4); if (flash > 0) { const r = 110 * esc, gf = g.createRadialGradient(S.x, S.y, 0, S.x, S.y, r); gf.addColorStop(0, 'rgba(255,120,140,' + flash * 0.8 + ')'); gf.addColorStop(1, 'rgba(255,60,90,0)'); g.fillStyle = gf; g.fillRect(S.x - r, S.y - r, r * 2, r * 2); }
        aneis = aneis.filter(r => r.a > 0);
        for (const r of aneis) { r.r += r.vr * dt; r.a -= dt * 2; g.globalAlpha = Math.max(0, r.a) * fade; g.strokeStyle = bloq ? '#c89bff' : '#ff6b81'; g.lineWidth = 2.5 * esc; g.beginPath(); g.arc(S.x, S.y, r.r, 0, 6.3); g.stroke(); }
        ps = ps.filter(p => p.v > 0); g.lineWidth = 2 * esc; g.lineCap = 'round';
        for (const p of ps) { p.x += p.vx * dt; p.y += p.vy * dt; p.v -= dt; g.globalAlpha = Math.max(0, p.v / p.m); g.strokeStyle = p.c; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); g.stroke(); }
        g.restore(); g.globalAlpha = 1;
        if (t >= TLK + 80) {   // aviso estilo HUD sobre o Striker
          const u = Math.min(1, (t - TLK - 80) / 200) * fade, ty = S.y - S.h * 0.62;
          g.globalAlpha = u; texto(g, bloq ? 'SEM ALVO' : 'PERCEBIDO', S.x, ty, 20 * esc, '#fff', bloq ? '#6b1f8f' : '#a3122a'); g.globalAlpha = 1;
          if (op.velAtacante != null && op.velStriker != null) mono(g, 'VEL ' + op.velAtacante + (op.velAtacante > op.velStriker ? ' > ' : ' ≤ ') + op.velStriker, S.x, ty + 20 * esc, 12 * esc, 'rgba(255,255,255,.92)', u, 'center');
        }
        if (t < FIM) requestAnimationFrame(quadro);
        else { SO.cv.remove(); resolve(!bloq); }
      }
      requestAnimationFrame(quadro);
    });
  }
  function hud(g, x, y, r, esc, cor, a, giro) {   // retículo do atacante: aro, anel tracejado girando e ticks
    g.save(); g.globalAlpha = a; g.strokeStyle = cor; g.lineWidth = 2 * esc;
    g.beginPath(); g.arc(x, y, r, 0, 6.3); g.stroke();
    g.setLineDash([r * 0.5, r * 0.35]); g.lineDashOffset = giro; g.lineWidth = 1.5 * esc; g.beginPath(); g.arc(x, y, r * 1.35, 0, 6.3); g.stroke(); g.setLineDash([]); g.lineWidth = 2 * esc;
    for (let i = 0; i < 4; i++) { const a2 = i * Math.PI / 2; g.beginPath(); g.moveTo(x + Math.cos(a2) * r * 0.55, y + Math.sin(a2) * r * 0.55); g.lineTo(x + Math.cos(a2) * r * 1.6, y + Math.sin(a2) * r * 1.6); g.stroke(); }
    g.fillStyle = cor; g.beginPath(); g.arc(x, y, 2.2 * esc, 0, 6.3); g.fill(); g.restore();
  }

  Efeitos.naMira = function (striker, atacante, op) {
    op = Object.assign({ som: true, volume: 0.8, velAtacante: null, velStriker: null, forcar: null, duracao: 1100 }, op);
    const bloq = op.forcar ? op.forcar === 'bloquear' : (op.velAtacante != null && op.velStriker != null ? !Efeitos.naMira.podeAtacar(op.velAtacante, op.velStriker) : false);
    return preparar(striker).then(E => E && !E.parou && !op.signal?.aborted ? sequencia(striker, atacante, E, bloq, op) : !bloq);
  };
  Efeitos.naMira.podeAtacar = (velAtacante, velStriker) => velAtacante <= velStriker;   // regra da ficha: mais rápido que o Striker não consegue atacá-lo
  Efeitos.naMira.ativar = carta => preparar(carta).then(camuflar);
  Efeitos.naMira.desativar = function (carta) { const E = mapa.get(carta); if (!E) return; E.cloak = false; E.art.style.transition = 'opacity .6s ease'; E.art.style.opacity = ''; };
  Efeitos.naMira.remover = function (carta) { const E = mapa.get(carta); if (!E) return; E.parou = true; (E.layer || E.cv)?.remove(); E.art.style.opacity = ''; E.art.style.transition = ''; mapa.delete(carta); };

  /* ---------------- SOM (Web Audio, tudo sintetizado, com eco de campo aberto) ---------------- */
  let ac, bus;
  function audio(vol) {
    const C = global.AudioContext || global.webkitAudioContext;
    if (!C) return null;
    if (!ac) {
      ac = new C(); const comp = ac.createDynamicsCompressor(), conv = ac.createConvolver(), wet = ac.createGain(), n = Math.floor(ac.sampleRate * 1.6), ir = ac.createBuffer(2, n, ac.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
      conv.buffer = ir; wet.gain.value = 0.28; bus = ac.createGain();
      bus.connect(comp); bus.connect(conv); conv.connect(wet); wet.connect(comp); comp.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
    bus.gain.value = vol;
    return ac;
  }
  function env(g, t, atk, dur, vol) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  function sopro(t, dur, f0, f1, q, vol, atk, tipo) {   // ruído filtrado com varredura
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
    env(g, t, atk ? dur * atk : 0.005, dur, vol); o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur);
  }
  function bipe(t, f, dur, vol) { tom(t, 'sine', f, f, dur, vol); }
  function somAwm(TS, TL, TF, TV) {
    const t = ac.currentTime + 0.01, ts = t + TF / 1000, ti = ts + TV / 1000;
    sopro(t, TS / 1000, 1200, 2600, 8, 0.07, 0.6); bipe(t + TS / 1000, 2400, 0.05, 0.08);                                     // luneta ajustando o zoom
    sopro(t + 0.2, 0.5, 300, 140, 0.6, 0.1, 0.4, 'lowpass'); sopro(t + 0.7, 0.45, 140, 300, 0.6, 0.1, 0.5, 'lowpass');          // respiração: inspira e prende
    [TL - 260, TL - 130].forEach(d => bipe(t + d / 1000, 1500, 0.06, 0.1)); bipe(t + TL / 1000, 2100, 0.25, 0.1);                  // bipes de travamento e tom do alvo travado
    for (let k = 0; k < 4; k++) { const b = t + (TS + k * 240) / 1000; tom(b, 'sine', 62, 40, 0.1, 0.22); tom(b + 0.14, 'sine', 55, 36, 0.1, 0.16); }   // coração acelerado
    sopro(ts, 0.03, 3000, 9000, 0.9, 1.0, 0.05, 'highpass'); sopro(ts, 0.14, 1800, 350, 0.8, 0.9, 0.05);                      // estampido
    tom(ts, 'sine', 95, 26, 0.7, 1.0); sopro(ts, 0.5, 2400, 120, 0.6, 0.6, 0.05, 'lowpass');
    sopro(ts + 0.01, TV / 1000 + 0.04, 4200, 1500, 4, 0.3, 0.3); tom(ts + 0.01, 'sine', 3200, 1600, TV / 1000 + 0.04, 0.05);   // bala zunindo
    tom(ti, 'sine', 150, 48, 0.25, 0.7); sopro(ti, 0.2, 2500, 400, 0.8, 0.5, 0.05, 'lowpass');                                 // impacto
    for (let k = 0; k < 12; k++) sopro(ti + rnd(0, 0.35), 0.02, rnd(2500, 7000), rnd(1500, 4000), 2, rnd(0.15, 0.4), 0.1);        // vidro trincando
    tom(ts + 0.32, 'sine', 3300, 3300, 0.07, 0.07); tom(ts + 0.42, 'sine', 2900, 2900, 0.05, 0.05);                              // cartucho caindo
    sopro(ts + 0.55, 0.03, 1900, 1400, 3, 0.25, 0.1); tom(ts + 0.55, 'square', 220, 110, 0.05, 0.08);                          // ferrolho: clic…
    sopro(ts + 0.68, 0.03, 2600, 1800, 3, 0.25, 0.1); tom(ts + 0.68, 'square', 260, 120, 0.05, 0.08);                          // …e clac
  }
  function somMira(bloq, TT, TLK) {
    const t = ac.currentTime + 0.01;
    for (let k = 0; k < 3; k++) bipe(t + (TT * 0.3 + k * 0.1 * TT) / 1000, 1000 + k * 250, 0.04, 0.07);     // varredura: bipes subindo
    sopro(t, TT / 1000, 2000, 5000, 3, 0.07, 0.6);                                                           // brilho do retículo
    if (bloq) {   // não consegue travar: dois tons graves descendo e a luz se dobrando
      [0, 0.17, 0.34].forEach(d => { tom(t + TLK / 1000 + d, 'sawtooth', 240, 170, 0.14, 0.12); });
      sopro(t + TLK / 1000, 0.6, 2000, 6000, 2, 0.12, 0.3); tom(t + TLK / 1000 + 0.05, 'sine', 700, 180, 0.4, 0.08);
    } else {      // trava: tom firme, estática de revelação e confirmação
      bipe(t + TLK / 1000, 1800, 0.12, 0.12); bipe(t + TLK / 1000 + 0.14, 1800, 0.12, 0.12); bipe(t + TLK / 1000 + 0.3, 2400, 0.3, 0.1);
      for (let k = 0; k < 8; k++) sopro(t + TLK / 1000 + rnd(0, 0.4), 0.02, rnd(2500, 6000), rnd(1500, 3500), 1, rnd(0.2, 0.4), 0.1, 'highpass');
    }
  }
})(window);
