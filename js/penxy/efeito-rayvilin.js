/*!
 * Efeitos da RAYVILIN (JS puro, sem áudio externo)
 *   Oxtail ........ Efeitos.oxtail(cartaRayvilin, cartaAlvo, opções)       ataque (130): chicote do rabo
 *   Estátua ....... Efeitos.estatua(cartaRayvilin, cartaAlvo, opções)      passiva: rola o dado; 1, 2 ou 3 petrifica o alvo
 *                   Efeitos.estatua.quebrar(cartaAlvo)                      um aliado quebra a maldição a tempo
 *                   Efeitos.estatua.executar(cartaRayvilin, cartaAlvo)      não quebrou a tempo: golpe inevitável que despedaça a estátua
 *
 *   const r = await Efeitos.estatua(rayvilin, inimigo);            // { dado: 2, petrificado: true }
 *   if (r.petrificado) {                                           // o alvo fica de pedra: sem agir
 *     await Efeitos.estatua.quebrar(inimigo);                      // …se um aliado conseguir quebrar antes do próximo turno
 *     // ou, no turno da Rayvilin:  await Efeitos.estatua.executar(rayvilin, inimigo);  // a carta é eliminada
 *   }
 *   Efeitos.estatua.rolar();    // { dado, petrificado } sorteado pela regra, se você quiser decidir antes
 *
 * Opções gerais: som (true) · volume (0.8) · ponto {x,y} de onde sai o efeito na carta da Rayvilin e mira {x,y} no alvo (frações 0–1)
 * oxtail: dano (número mostrado, ex.: 130) · onImpacto() · onFim()
 * estatua: dado (força um valor de 1 a 6; sem isso sorteia) · retorna Promise<{ dado, petrificado }>
 * executar: onImpacto() · restaurar (false: a carta fica oculta no fim, o jogo remove; true: reexibe, útil em testes)
 * Requisitos de estatua: o elemento do alvo contém um <img> com a arte da carta (PNG/WebP com fundo transparente) e não tem overflow:hidden.
 * Efeitos.estatua.remover(carta) limpa tudo (e reexibe a carta). O som só toca depois de um toque/clique do jogador.
 */
(function (global) {
  'use strict';
  const Efeitos = global.Efeitos = global.Efeitos || {};
  const calmo = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = u => u * u * (3 - 2 * u);
  const pop = u => { const c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
  const tela = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  function sobreposicao() {   // tela cheia por cima de tudo
    const W = global.innerWidth, H = global.innerHeight, cv = tela(0, 0), dpr = Math.min(global.devicePixelRatio || 1, 2);
    cv.width = W * dpr; cv.height = H * dpr;
    Object.assign(cv.style, { position: 'fixed', left: 0, top: 0, width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99999 });
    document.body.appendChild(cv);
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    return { cv: cv, g: g, W: W, H: H };
  }
  function geo(origem, alvo, po, pm) {
    const ro = origem.getBoundingClientRect(), rt = alvo.getBoundingClientRect();
    const O = { x: ro.left + ro.width * po.x, y: ro.top + ro.height * po.y }, T = { x: rt.left + rt.width * pm.x, y: rt.top + rt.height * pm.y };
    const dx = T.x - O.x, dy = T.y - O.y, dist = Math.hypot(dx, dy) || 1;
    return { ro: ro, rt: rt, O: O, T: T, dx: dx, dy: dy, dist: dist, ux: dx / dist, uy: dy / dist, esc: cl(Math.sqrt(ro.width * ro.height) / 260, 0.5, 1.6) };
  }
  function texto(g, s, x, y, tam, fill, stroke) {
    g.save(); g.translate(x, y); g.font = '900 ' + tam + 'px "Arial Black",Impact,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = tam * 0.18; g.strokeStyle = stroke; g.strokeText(s, 0, 0); g.fillStyle = fill; g.fillText(s, 0, 0); g.restore();
  }

  /* ---------------- OXTAIL: CHICOTE DO RABO ---------------- */
  function desenharRabo(g, pts, w0, esc) {   // rabo de serpente roxo, afinando até a ponta, que termina em uma cabecinha de cobra
    const n = pts.length - 1, e = [], d = [], h = [];
    for (let i = 0; i <= n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)]; let tx = b.x - a.x, ty = b.y - a.y; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const w = w0 * (1 - 0.88 * i / n) / 2;
      e.push({ x: pts[i].x - ty * w, y: pts[i].y + tx * w }); d.push({ x: pts[i].x + ty * w, y: pts[i].y - tx * w }); h.push({ x: pts[i].x - ty * w * 0.45, y: pts[i].y + tx * w * 0.45 });
    }
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); e.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); for (let i = n; i >= 0; i--) g.lineTo(d[i].x, d[i].y); g.closePath();
    g.fillStyle = '#7a4dff'; g.strokeStyle = '#2a145e'; g.lineWidth = 4 * esc; g.fill(); g.stroke();
    g.beginPath(); h.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.strokeStyle = 'rgba(201,184,255,.85)'; g.lineWidth = Math.max(1.5, w0 * 0.14); g.stroke();   // brilho
    const p1 = pts[n], p0 = pts[n - 1], a = Math.atan2(p1.y - p0.y, p1.x - p0.x), r = w0 * 0.7;
    g.translate(p1.x, p1.y); g.rotate(a); if (Math.cos(a) < 0) g.scale(1, -1);
    g.fillStyle = '#7a4dff'; g.strokeStyle = '#2a145e'; g.lineWidth = 3.5 * esc; g.beginPath(); g.ellipse(r * 0.3, 0, r * 1.15, r * 0.8, 0, 0, 6.3); g.fill(); g.stroke();   // cabeça
    g.fillStyle = '#ffd34a'; g.beginPath(); g.arc(r * 0.45, -r * 0.18, r * 0.3, 0, 6.3); g.fill();                                                                               // olho
    g.fillStyle = '#1c1030'; g.fillRect(r * 0.43, -r * 0.4, r * 0.05, r * 0.45);
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(r * 1.0, r * 0.25); g.lineTo(r * 1.2, r * 0.7); g.lineTo(r * 0.85, r * 0.45); g.fill();                                          // presa
    g.restore();
  }

  function rabada(origem, alvo, op, fatal) {   // fatal: golpe inevitável da execução (não empurra a estátua)
    const TW = 260, TL = 90, TH = 40, TR = 160, TI = TW + TL, FIM = TI + TH + TR + 350;
    return new Promise(function (resolve) {
      const G = geo(origem, alvo, op.ponto, op.mira), O = G.O, T = G.T, esc = G.esc, ux = G.ux, uy = G.uy, px = -uy, py = ux;
      const S = sobreposicao(), g = S.g, W = S.W, H = S.H, f0 = alvo.style.filter;
      let t = 0, ult = performance.now(), ps = [], aneis = [], bateu = false, flash = 0, tremor = 0, kb = 0, tImp = 0, linhas = [], dmg = null;
      if (op.som && audio(op.volume)) somRabada(fatal);

      const pts = function (prog, amp, ph) {
        const n = 34, Hd = { x: O.x + (T.x - O.x) * prog, y: O.y + (T.y - O.y) * prog }, a = [];
        for (let i = 0; i <= n; i++) { const u = i / n, o = amp * Math.sin(u * 9 - ph) * Math.sin(Math.PI * u); a.push({ x: O.x + (Hd.x - O.x) * u + px * o, y: O.y + (Hd.y - O.y) * u + py * o }); }
        return a;
      };
      function impacto() {
        bateu = true; tImp = t; flash = 1; tremor = calmo ? 0 : (fatal ? 4 : 11); kb = fatal ? 0 : 14 * esc;
        aneis.push({ r: 6 * esc, vr: 700 * esc, a: 1 }, { r: 3 * esc, vr: 420 * esc, a: 0.8 });
        for (let i = 0; i < 12; i++) linhas.push({ a: i * 0.5236 + rnd(-0.2, 0.2), l: rnd(40, 90) * esc });
        for (let i = 0; i < 30; i++) { const a = rnd(0, 6.3), v = rnd(150, 650) * esc; ps.push({ x: T.x, y: T.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, g: 500, v: rnd(0.25, 0.6), m: 0.6, c: ['#d9c8ff', '#ff6fa8', '#ffffff'][i % 3] }); }
        if (op.dano) dmg = { t0: t, txt: '-' + op.dano };
        try { const d = -8 * esc; origem.animate([{ translate: '0px 0px' }, { translate: ux * d + 'px ' + uy * d + 'px', offset: 0.25 }, { translate: '0px 0px' }], { duration: 260, easing: 'ease-out' }); } catch (e) { /* sem suporte */ }
        if (op.onImpacto) { try { op.onImpacto(); } catch (x) { console.error(x); } }
      }

      function quadro(agora) {
        const dt = Math.min(0.05, Math.max(0, (agora - ult) / 1000)); ult = agora; t += dt * 1000;
        g.clearRect(0, 0, W, H);
        if (!bateu && t >= TI) impacto();
        let prog = null, amp = 0;
        if (t < TW) { prog = -0.25 * ease(t / TW); amp = 42 * esc; }                                                   // arma o golpe: rabo recolhido para trás
        else if (t < TI) { const u = (t - TW) / TL; prog = -0.25 + 1.25 * (1 - Math.pow(1 - u, 3)); amp = 34 * esc * (1 - u); }   // chicoteada
        else if (t < TI + TH) { prog = 1; amp = 0; }
        else if (t < TI + TH + TR) { const u = (t - TI - TH) / TR; prog = 1 - 1.1 * ease(u); amp = 26 * esc * u; }          // volta
        if (prog !== null) desenharRabo(g, pts(prog, amp, t / 55), (fatal ? 22 : 16) * esc, esc);

        g.globalCompositeOperation = 'lighter';
        flash = Math.max(0, flash - dt * 6);
        if (flash > 0) { const r = (fatal ? 150 : 110) * esc, gr = g.createRadialGradient(T.x, T.y, 0, T.x, T.y, r); gr.addColorStop(0, 'rgba(255,255,255,' + flash + ')'); gr.addColorStop(0.4, 'rgba(190,150,255,' + flash * 0.6 + ')'); gr.addColorStop(1, 'rgba(120,60,255,0)'); g.fillStyle = gr; g.fillRect(T.x - r, T.y - r, r * 2, r * 2); }
        if (bateu && t - tImp < 140) { g.strokeStyle = 'rgba(235,220,255,' + (1 - (t - tImp) / 140) + ')'; g.lineWidth = 2 * esc; for (const l of linhas) { g.beginPath(); g.moveTo(T.x + Math.cos(l.a) * 14 * esc, T.y + Math.sin(l.a) * 14 * esc); g.lineTo(T.x + Math.cos(l.a) * l.l, T.y + Math.sin(l.a) * l.l); g.stroke(); } }
        aneis = aneis.filter(r => r.a > 0);
        for (const r of aneis) { r.r += r.vr * dt; r.a -= dt * 3; g.globalAlpha = Math.max(0, r.a); g.strokeStyle = '#e4d6ff'; g.lineWidth = 3.5 * esc; g.beginPath(); g.arc(T.x, T.y, r.r, 0, 6.3); g.stroke(); }
        ps = ps.filter(p => p.v > 0); g.lineWidth = 2 * esc; g.lineCap = 'round';
        for (const p of ps) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.v -= dt; g.globalAlpha = Math.max(0, p.v / p.m); g.strokeStyle = p.c; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); g.stroke(); }
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        if (dmg) { const u = (t - dmg.t0) / 900; if (u <= 1) { g.globalAlpha = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1; texto(g, dmg.txt, T.x, T.y - G.rt.height * 0.2 - 40 * esc * u, 46 * esc * Math.max(0.3, pop(Math.min(1, u * 5))), '#fff', '#4b1a9e'); g.globalAlpha = 1; } }

        tremor = Math.max(0, tremor - dt * 30); kb *= Math.exp(-dt * 8);   // reação do alvo
        alvo.style.translate = (ux * kb + (calmo ? 0 : rnd(-tremor, tremor))) + 'px ' + (uy * kb + (calmo ? 0 : rnd(-tremor, tremor))) + 'px';
        alvo.style.filter = flash > 0.02 && !fatal ? 'brightness(' + (1 + flash * 0.9) + ')' : f0;
        if (t < FIM) requestAnimationFrame(quadro);
        else { S.cv.remove(); alvo.style.translate = ''; alvo.style.filter = f0; if (op.onFim) { try { op.onFim(); } catch (x) { console.error(x); } } resolve(); }
      }
      requestAnimationFrame(quadro);
    });
  }
  Efeitos.oxtail = function (origem, alvo, op) {
    return rabada(origem, alvo, Object.assign({ som: true, volume: 0.8, ponto: { x: 0.5, y: 0.62 }, mira: { x: 0.5, y: 0.45 } }, op), false);
  };

  /* ---------------- ESTÁTUA: PEDRA SOBRE A CARTA ---------------- */
  const mapa = new WeakMap();
  const WB = 360;

  function ruido(w, h, a, b) {
    const c = tela(Math.max(1, w), Math.max(1, h)), g = c.getContext('2d'), d = g.createImageData(c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = rnd(a, b); d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0); return c;
  }
  function rachar(p, a, n, s, out, prof) {   // rachadura com ramificações
    const l = [p];
    for (let j = 0; j < n; j++) {
      a += (Math.random() - 0.5) * 1.1; p = { x: p.x + Math.cos(a) * rnd(7, 17) * s, y: p.y + Math.sin(a) * rnd(7, 17) * s }; l.push(p);
      if (prof < 2 && j > 1 && Math.random() < 0.22) rachar(p, a + (Math.random() < 0.5 ? 1 : -1) * rnd(0.5, 1.2), Math.max(3, n - j - 2), s, out, prof + 1);
    }
    out.push(l);
  }
  // a carta inteira em pedra: tira a cor (sem ler pixels), tinge de cinza quente, manchas, granulado, rachaduras e bordas escuras
  function fazerPedra(E) {
    const W = E.W, H = E.H, c = tela(W, H), g = c.getContext('2d');
    g.drawImage(E.img, 0, 0, W, H);
    g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'multiply';
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#e9e4dc'); gr.addColorStop(1, '#b4aea5'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.globalAlpha = 0.7; g.drawImage(ruido(W / 8 | 0, H / 8 | 0, 150, 255), 0, 0, W, H);
    g.globalAlpha = 0.35; g.drawImage(ruido(W / 2 | 0, H / 2 | 0, 170, 255), 0, 0, W, H); g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over'; g.strokeStyle = 'rgba(40,36,34,.45)'; g.lineWidth = 1.3 * E.s; g.lineJoin = 'round';
    const fin = []; for (let i = 0; i < 6; i++) rachar({ x: rnd(0.1, 0.9) * W, y: rnd(0.1, 0.9) * H }, rnd(0, 6.3), 5 + (Math.random() * 5 | 0), E.s, fin, 1);
    for (const l of fin) { g.beginPath(); l.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.stroke(); }
    g.globalCompositeOperation = 'multiply';
    const gv = g.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.62); gv.addColorStop(0, '#ffffff'); gv.addColorStop(1, '#8d867f'); g.fillStyle = gv; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(E.img, 0, 0, W, H);
    E.pedra = c;
    const grande = []; for (let i = 0; i < 4; i++) rachar({ x: rnd(0.2, 0.8) * W, y: rnd(0.2, 0.75) * H }, rnd(0, 6.3), 9 + (Math.random() * 7 | 0), E.s, grande, 0);
    E.rach = grande;   // rachaduras que crescem na hora de quebrar a maldição
  }
  function emblema(E) {   // olho amaldiçoado sobre a carta petrificada
    const b = document.createElement('div');
    b.innerHTML = '<svg viewBox="0 0 40 40" width="100%" height="100%"><circle cx="20" cy="20" r="18" fill="#3b3a3f" stroke="#c9c3bb" stroke-width="2.5"/><path d="M5 20c5-8 10-11 15-11s10 3 15 11c-5 8-10 11-15 11S10 28 5 20z" fill="#ffd34a" stroke="#1c1030" stroke-width="1.5"/><rect x="19" y="12" width="2.4" height="16" rx="1.2" fill="#1c1030"/></svg>';
    Object.assign(b.style, { position: 'absolute', right: '-5%', top: '4%', width: '22%', aspectRatio: '1', zIndex: 4, pointerEvents: 'none', display: 'none' });
    E.alvo.appendChild(b); E.badge = b;
  }
  function pecas(E) {   // a carta de pedra vira 32 pedaços
    const W = E.W, H = E.H, c = { x: W * (0.5 + rnd(-0.08, 0.08)), y: H * (0.45 + rnd(-0.08, 0.08)) }, N = 16, per = [];
    for (let i = 0; i < N; i++) { const s = i / N * 4, side = Math.floor(s), f = s - side; per.push({ x: (side === 0 ? f * W : side === 1 ? W : side === 2 ? (1 - f) * W : 0) + rnd(-6, 6), y: (side === 0 ? 0 : side === 1 ? f * H : side === 2 ? H : (1 - f) * H) + rnd(-6, 6) }); }
    const out = [], mk = pts => { const m = { x: 0, y: 0 }; pts.forEach(p => { m.x += p.x / pts.length; m.y += p.y / pts.length; }); const d = Math.hypot(m.x - W / 2, m.y - H / 2) || 1, v = rnd(80, 240); return { pts: pts, c: m, vx: (m.x - W / 2) / d * v, vy: (m.y - H / 2) / d * v - 80, r: rnd(-3, 3), delay: rnd(0, 0.06) }; };
    for (let i = 0; i < N; i++) {
      const a = per[i], b = per[(i + 1) % N], a2 = { x: c.x + (a.x - c.x) * 0.55 + rnd(-8, 8), y: c.y + (a.y - c.y) * 0.55 + rnd(-8, 8) }, b2 = { x: c.x + (b.x - c.x) * 0.55 + rnd(-8, 8), y: c.y + (b.y - c.y) * 0.55 + rnd(-8, 8) };
      out.push(mk([c, a2, b2]), mk([a2, a, b, b2]));
    }
    return out;
  }
  function poeira(E, x, y, n, forte) {
    for (let i = 0; i < n; i++) E.ps.push({ x: E.ox + x + rnd(-8, 8), y: E.oy + y + rnd(-8, 8), vx: rnd(-40, 40) * (forte ? 2 : 1), vy: rnd(-60, 10) * (forte ? 1.5 : 1), g: forte ? 120 : 40, v: rnd(0.6, 1.2), m: 1.2, r: rnd(5, 12) * E.s * (forte ? 1.4 : 1), k: Math.random() < 0.3 ? 1 : 0 });
  }

  function varrer(E, p, dt) {   // a pedra avança pela carta a partir do lado da Rayvilin
    const W = E.W, H = E.H, d = E.dir, L = (Math.abs(d.x) * W + Math.abs(d.y) * H) / 2, C = { x: W / 2, y: H / 2 };
    const S0 = { x: C.x - d.x * L, y: C.y - d.y * L }, S1 = { x: C.x + d.x * L, y: C.y + d.y * L }, f = p * 1.12 - 0.06;
    const m = E.tmp.getContext('2d'); m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, W, H); m.drawImage(E.pedra, 0, 0);
    const a = cl(f - 0.07, 0, 1), b = Math.max(a, cl(f + 0.03, 0, 1)), gm = m.createLinearGradient(S0.x, S0.y, S1.x, S1.y);
    gm.addColorStop(0, 'rgba(0,0,0,1)'); gm.addColorStop(a, 'rgba(0,0,0,1)'); gm.addColorStop(b, 'rgba(0,0,0,0)'); gm.addColorStop(1, 'rgba(0,0,0,0)');
    m.globalCompositeOperation = 'destination-in'; m.fillStyle = gm; m.fillRect(0, 0, W, H);
    E.g.drawImage(E.tmp, E.ox, E.oy);
    const fp = { x: S0.x + (S1.x - S0.x) * cl(f, 0, 1), y: S0.y + (S1.y - S0.y) * cl(f, 0, 1) };   // linha de luz na frente da pedra
    E.g.save(); E.g.globalCompositeOperation = 'lighter'; E.g.translate(E.ox + fp.x, E.oy + fp.y); E.g.rotate(Math.atan2(d.y, d.x) + Math.PI / 2);
    const gl = E.g.createLinearGradient(0, -14 * E.s, 0, 14 * E.s); gl.addColorStop(0, 'rgba(255,210,120,0)'); gl.addColorStop(0.5, 'rgba(255,235,170,.8)'); gl.addColorStop(1, 'rgba(255,210,120,0)');
    E.g.fillStyle = gl; E.g.fillRect(-L * 1.6, -14 * E.s, L * 3.2, 28 * E.s); E.g.restore();
    for (let i = 0; i < 3; i++) poeira(E, fp.x + rnd(-0.3, 0.3) * (Math.abs(d.y) * W + Math.abs(d.x) * H), fp.y + rnd(-0.3, 0.3) * (Math.abs(d.x) * H + Math.abs(d.y) * W), 1, false);
  }
  function quebrarFrame(E, a, dt) {   // rachaduras brilhantes crescem e depois a pedra se despedaça
    const g = E.g, fatal = E.estado === 'executando', TCR = fatal ? 0 : 400;
    if (a < TCR) {
      const p = a / TCR; g.drawImage(E.pedra, E.ox, E.oy);
      g.save(); g.translate(E.ox, E.oy); g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round';
      for (const l of E.rach) {
        const k = Math.max(1, Math.round((l.length - 1) * p)); g.beginPath(); for (let i = 0; i <= k; i++) i ? g.lineTo(l[i].x, l[i].y) : g.moveTo(l[i].x, l[i].y);
        g.strokeStyle = 'rgba(255,225,150,.9)'; g.lineWidth = 3 * E.s; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 1.2 * E.s; g.stroke();
        if (Math.random() < 0.3) poeira(E, l[k].x, l[k].y, 1, false);
      }
      g.restore();
      E.alvo.style.translate = calmo ? '' : rnd(-2, 2) * p + 'px ' + rnd(-2, 2) * p + 'px';
      return;
    }
    if (!E.pecas) { E.pecas = pecas(E); E.badge.style.display = 'none'; if (fatal) E.visual.style.visibility = 'hidden'; poeira(E, E.W / 2, E.H / 2, 16, true); E.alvo.style.translate = ''; }
    const b = (a - TCR) / 1000;
    for (const p of E.pecas) {
      const u = Math.max(0, b - p.delay), x = p.vx * u, y = p.vy * u + 400 * u * u, al = 1 - cl((u - 0.45) / 0.55, 0, 1);
      if (al <= 0) continue;
      g.save(); g.globalAlpha = al; g.translate(E.ox + p.c.x + x, E.oy + p.c.y + y); g.rotate(p.r * u); g.translate(-p.c.x, -p.c.y);
      g.beginPath(); p.pts.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.closePath();
      g.strokeStyle = 'rgba(30,26,24,.6)'; g.lineWidth = 2.5; g.stroke(); g.clip(); g.drawImage(E.pedra, 0, 0); g.restore();
    }
    if (b >= 1.1) { E.estado = 'livre'; E.pecas = null; E.alvo.style.translate = ''; if (E.fim) { const f = E.fim; E.fim = null; f(); } }
  }
  function quadroE(E, t) {
    if (E.parou) return;
    const dt = Math.min(0.05, Math.max(0, (t - E.ult) / 1000));
    if (dt < 0.028) { requestAnimationFrame(tt => quadroE(E, tt)); return; }
    E.ult = t; const g = E.g, a = t - E.t0;
    g.clearRect(0, 0, E.cv.width, E.cv.height);
    if (E.estado === 'petrificando') {
      const p = ease(Math.min(1, a / 800));
      if (p >= 1) { E.estado = 'pedra'; E.badge.style.display = ''; try { E.badge.animate([{ transform: 'scale(.3)' }, { transform: 'scale(1.25)', offset: 0.6 }, { transform: 'scale(1)' }], { duration: 320 }); } catch (e) { /* sem animação */ } g.drawImage(E.pedra, E.ox, E.oy); }
      else varrer(E, p, dt);
    } else if (E.estado === 'pedra') g.drawImage(E.pedra, E.ox, E.oy);
    else if (E.estado === 'quebrando' || E.estado === 'executando') quebrarFrame(E, a, dt);
    E.ps = E.ps.filter(p => p.v > 0);   // poeira de pedra
    for (const p of E.ps) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.v -= dt; p.r += 10 * dt; g.fillStyle = p.k ? 'rgba(210,205,198,' + 0.7 * Math.max(0, p.v / p.m) + ')' : 'rgba(150,145,140,' + 0.4 * Math.max(0, p.v / p.m) + ')'; g.beginPath(); g.arc(p.x, p.y, p.k ? p.r * 0.35 : p.r, 0, 6.3); g.fill(); }
    if ((E.estado === 'pedra' || E.estado === 'livre') && !E.ps.length) E.rodando = false;   // pedra parada não gasta bateria
    else requestAnimationFrame(tt => quadroE(E, tt));
  }
  function iniciar(E) { if (E.rodando) return; E.rodando = true; requestAnimationFrame(tt => { E.ult = tt; quadroE(E, tt); }); }

  function preparar(alvo) {
    let E = mapa.get(alvo);
    if (E) return E.pronto;
    const img = alvo.querySelector('img');
    const cardSvg = !img && alvo.querySelector('svg.original-card');
    if (!img && !cardSvg) return Promise.reject(new Error('Efeitos.estatua: a carta precisa conter uma imagem ou um SVG .original-card'));
    const visual = img || cardSvg;
    E = { alvo: alvo, img: null, visual: visual, objectUrl: null, estado: 'livre', ps: [], ult: 0, t0: 0 };
    mapa.set(alvo, E);
    E.pronto = new Promise(function (resolve, reject) {
      const montar = function (source) {
        if (E.parou) { resolve(E); return; }
        E.img = source;
        const W = WB, H = Math.round(WB * source.naturalHeight / source.naturalWidth), m = Math.round(W * 0.2);
        Object.assign(E, { W: W, H: H, ox: m, oy: m, s: W / 460 });
        E.cv = tela(W + 2 * m, H + 2 * m); E.g = E.cv.getContext('2d'); E.tmp = tela(W, H);
        if (global.getComputedStyle(alvo).position === 'static') alvo.style.position = 'relative';
        Object.assign(E.cv.style, { position: 'absolute', left: -m / W * 100 + '%', top: -m / H * 100 + '%', width: E.cv.width / W * 100 + '%', height: E.cv.height / H * 100 + '%', pointerEvents: 'none', zIndex: 3 });
        alvo.appendChild(E.cv);
        fazerPedra(E); emblema(E);
        resolve(E);
      };
      if (img) {
        if (img.complete && img.naturalWidth) montar(img);
        else { img.addEventListener('load', () => montar(img), { once: true }); img.addEventListener('error', () => reject(new Error('Efeitos.estatua: não foi possível carregar a arte da carta')), { once: true }); }
        return;
      }
      const clone = cardSvg.cloneNode(true), view = clone.viewBox.baseVal;
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clone.setAttribute('width', String(view.width)); clone.setAttribute('height', String(view.height));
      // Recria o SVG numa imagem isolada para aplicar a pedra. Ao sair do DOM,
      // ele perde os estilos da folha de batalha e URLs relativos à rota atual.
      // Copia os estilos já resolvidos e ancora as artes na raiz do site.
      const originais = [cardSvg, ...cardSvg.querySelectorAll('*')];
      const copias = [clone, ...clone.querySelectorAll('*')];
      copias.forEach((node, i) => {
        const original = originais[i];
        if (original && i > 0) {
          const computed = global.getComputedStyle(original), declarations = [];
          for (let j = 0; j < computed.length; j++) {
            const property = computed[j];
            declarations.push(property + ':' + computed.getPropertyValue(property));
          }
          node.setAttribute('style', declarations.join(';'));
        }
      });
      clone.querySelectorAll('image').forEach(node => {
        const href = node.getAttribute('href') || node.getAttribute('xlink:href');
        if (href) {
          const absolute = new URL(href, global.location.origin + '/').href;
          node.setAttribute('href', absolute);
          node.removeAttribute('xlink:href');
        }
      });
      const source = new Image();
      E.objectUrl = URL.createObjectURL(new Blob([clone.outerHTML], { type: 'image/svg+xml;charset=utf-8' }));
      source.onload = () => { montar(source); URL.revokeObjectURL(E.objectUrl); E.objectUrl = null; };
      source.onerror = () => { URL.revokeObjectURL(E.objectUrl); E.objectUrl = null; reject(new Error('Efeitos.estatua: não foi possível rasterizar o SVG da carta')); };
      source.src = E.objectUrl;
    });
    return E.pronto;
  }
  function petrificar(E, dir) { E.estado = 'petrificando'; E.t0 = performance.now(); E.dir = dir; E.pecas = null; iniciar(E); return new Promise(r => setTimeout(r, 850)); }

  /* ---------------- MALDIÇÃO: O DADO E O OLHAR ---------------- */
  function dado(g, x, y, tam, n, fill, txt, rot) {
    g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = fill; g.strokeStyle = '#1c1030'; g.lineWidth = tam * 0.1; g.lineJoin = 'round';
    g.beginPath(); g.rect(-tam / 2, -tam / 2, tam, tam); g.fill(); g.stroke(); g.restore();
    texto(g, String(n), x, y + tam * 0.03, tam * 0.62, txt, fill === '#f2eeff' ? '#1c1030' : '#1c1030');
  }
  function maldicao(origem, alvo, E, op, dd, ok) {
    const TD = 600, TB = 420, TBD = 320, TH = TB + TBD, TF = TB + TBD * 0.55, FIMc = ok ? TH + 1050 : TH + 600;
    return new Promise(function (resolve) {
      const G = geo(origem, alvo, op.ponto, op.mira), O = G.O, T = G.T, esc = G.esc, ang = Math.atan2(G.dy, G.dx);
      const S = sobreposicao(), g = S.g, W = S.W, H = S.H, Dp = { x: T.x, y: Math.max(48 * esc, G.rt.top - 34 * esc) };
      let t = 0, ult = performance.now(), ps = [], hit = false, fiz = false, flash = 0, pet = null;
      if (op.som && audio(op.volume)) somMaldicao(ok, TD, TB, TBD, TH);

      function quadro(agora) {
        if (E.parou) { S.cv.remove(); resolve({ dado: dd, petrificado: false }); return; }
        const dt = Math.min(0.05, Math.max(0, (agora - ult) / 1000)); ult = agora; t += dt * 1000;
        g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
        const r = (6 + 16 * Math.min(1, t / TB)) * esc * (t > TH ? Math.max(0, 1 - (t - TH) / 200) : 1);   // energia se juntando no olho
        if (r > 0.5) {
          const gr = g.createRadialGradient(O.x, O.y, 0, O.x, O.y, r * 2); gr.addColorStop(0, 'rgba(255,245,180,1)'); gr.addColorStop(0.4, 'rgba(255,90,170,.55)'); gr.addColorStop(1, 'rgba(255,90,170,0)');
          g.fillStyle = gr; g.fillRect(O.x - r * 2, O.y - r * 2, r * 4, r * 4);
          g.strokeStyle = 'rgba(255,210,120,.8)'; g.lineWidth = 1.5 * esc; g.beginPath(); g.ellipse(O.x, O.y, r * 1.6, r * 0.6, t / 200, 0, 6.3); g.stroke(); g.beginPath(); g.ellipse(O.x, O.y, r * 1.6, r * 0.6, t / 200 + 1.57, 0, 6.3); g.stroke();
        }
        if (t >= TB) {   // o olhar: raio dourado e rosa com anéis hipnóticos correndo até o alvo
          const h = Math.min(ok ? 1 : 0.55, (t - TB) / TBD), al = ok ? (t < TH ? 1 : Math.max(0, 1 - (t - TH) / 150)) : (t < TF ? 1 : Math.max(0, 1 - (t - TF) / 220));
          if (al > 0) {
            const E2 = { x: O.x + (T.x - O.x) * h, y: O.y + (T.y - O.y) * h }, gl = g.createLinearGradient(O.x, O.y, T.x, T.y);
            gl.addColorStop(0, '#ffe58a'); gl.addColorStop(1, '#ff4f9a');
            g.save(); g.globalAlpha = al * 0.8; g.strokeStyle = gl; g.lineWidth = 3 * esc; g.shadowColor = '#ff8fc0'; g.shadowBlur = 14 * esc; g.beginPath(); g.moveTo(O.x, O.y); g.lineTo(E2.x, E2.y); g.stroke(); g.restore();
            for (let k = 0; k < 7; k++) { const s = (((t - TB) / 260) + k / 7) % 1, P = { x: O.x + (E2.x - O.x) * s, y: O.y + (E2.y - O.y) * s }; g.globalAlpha = al * (1 - s * 0.5); g.strokeStyle = k % 2 ? '#ffd34a' : '#ff6fa8'; g.lineWidth = 2 * esc; g.beginPath(); g.ellipse(P.x, P.y, 3 * esc, (8 + 12 * s) * esc, ang, 0, 6.3); g.stroke(); }
            g.globalAlpha = 1;
          }
        }
        if (!ok && !fiz && t >= TF) { fiz = true; const px = O.x + (T.x - O.x) * 0.55, py = O.y + (T.y - O.y) * 0.55; for (let i = 0; i < 18; i++) { const a = rnd(0, 6.3), v = rnd(60, 260) * esc; ps.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 300, v: rnd(0.3, 0.6), m: 0.6, c: i % 2 ? '#ffd34a' : '#ff6fa8' }); } }   // o olhar se desfaz no meio do caminho
        if (ok && !hit && t >= TH) { hit = true; flash = 1; pet = petrificar(E, { x: G.ux, y: G.uy }); }
        flash = Math.max(0, flash - dt * 4);
        if (flash > 0) { const rr = 120 * esc, gr = g.createRadialGradient(T.x, T.y, 0, T.x, T.y, rr); gr.addColorStop(0, 'rgba(255,245,200,' + flash + ')'); gr.addColorStop(1, 'rgba(255,120,180,0)'); g.fillStyle = gr; g.fillRect(T.x - rr, T.y - rr, rr * 2, rr * 2); }
        ps = ps.filter(p => p.v > 0); g.lineWidth = 2 * esc; g.lineCap = 'round';
        for (const p of ps) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.v -= dt; g.globalAlpha = Math.max(0, p.v / p.m); g.strokeStyle = p.c; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); g.stroke(); }
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';

        const tam = 56 * esc, fade = t > FIMc - 300 ? Math.max(0, (FIMc - t) / 300) : 1;   // o dado
        g.globalAlpha = fade;
        if (t < TD) dado(g, Dp.x + rnd(-3, 3), Dp.y + rnd(-3, 3), tam, ((t / 70 | 0) * 5 + 3) % 6 + 1, '#f2eeff', '#1c1030', Math.sin(t / 40) * 0.35);
        else {
          const u = Math.min(1, (t - TD) / 220), k = Math.max(0.2, pop(u));
          dado(g, Dp.x, Dp.y, tam * k, dd, ok ? '#b79cff' : '#ef3b4f', ok ? '#1c1030' : '#fff', 0);
          if (t > TD + 100) texto(g, ok ? 'PETRIFICADO' : 'RESISTIU', Dp.x, Dp.y + tam * 0.85, 18 * esc, '#fff', ok ? '#3a1f8a' : '#8a1226');
        }
        g.globalAlpha = 1;
        if (t < FIMc) requestAnimationFrame(quadro);
        else (pet || Promise.resolve()).then(function () { S.cv.remove(); resolve({ dado: dd, petrificado: ok }); });
      }
      requestAnimationFrame(quadro);
    });
  }

  Efeitos.estatua = function (origem, alvo, op) {
    op = Object.assign({ som: true, volume: 0.8, ponto: { x: 0.74, y: 0.33 }, mira: { x: 0.5, y: 0.4 }, dado: null }, op);
    const dd = op.dado ? cl(Math.round(op.dado), 1, 6) : 1 + Math.floor(Math.random() * 6);
    return preparar(alvo).then(E => maldicao(origem, alvo, E, op, dd, dd <= 3));
  };
  Efeitos.estatua.rolar = function () { const d = 1 + Math.floor(Math.random() * 6); return { dado: d, petrificado: d <= 3 }; };
  Efeitos.estatua.petrificado = alvo => { const E = mapa.get(alvo); return !!E && E.estado === 'pedra'; };
  Efeitos.estatua.quebrar = function (alvo, op) {   // um aliado quebra a maldição: rachaduras, pedra se despedaça e a carta volta
    op = Object.assign({ som: true, volume: 0.8 }, op);
    const E = mapa.get(alvo);
    if (!E || E.estado !== 'pedra') return Promise.resolve(false);
    E.estado = 'quebrando'; E.t0 = performance.now(); E.pecas = null;
    if (op.som && audio(op.volume)) somQuebrar(false);
    iniciar(E);
    return new Promise(r => { E.fim = () => r(true); });
  };
  Efeitos.estatua.executar = function (origem, alvo, op) {   // a maldição não foi desfeita: golpe inevitável despedaça a estátua
    op = Object.assign({ som: true, volume: 0.8, ponto: { x: 0.5, y: 0.62 }, mira: { x: 0.5, y: 0.45 }, restaurar: false }, op);
    const E = mapa.get(alvo);
    if (!E || E.estado !== 'pedra') return Promise.resolve(false);
    let fim; const quebra = new Promise(r => { fim = r; });
    const chicote = rabada(origem, alvo, Object.assign({}, op, { onImpacto: function () {
      if (E.parou) { fim(false); return; }
      E.estado = 'executando'; E.t0 = performance.now(); E.pecas = null; E.fim = () => fim(true);
      if (op.som && audio(op.volume)) somQuebrar(true);
      iniciar(E); if (op.onImpacto) op.onImpacto();
    } }), true);
    return Promise.all([chicote, quebra]).then(function () { if (op.restaurar && !E.parou) E.visual.style.visibility = ''; return true; });
  };
  Efeitos.estatua.remover = function (alvo) {
    const E = mapa.get(alvo); if (!E) return;
    E.parou = true;
    E.cv?.remove();
    E.badge?.remove();
    E.visual.style.visibility = '';
    alvo.style.translate = '';
    if (E.objectUrl) URL.revokeObjectURL(E.objectUrl);
    mapa.delete(alvo);
    E.fim?.();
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
    env(g, t, atk ? dur * atk : 0.01, dur, vol); o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur);
  }
  function pedras(t, dur, n, vol) { for (let k = 0; k < n; k++) sopro(t + rnd(0, dur), 0.03, rnd(500, 1800), rnd(250, 800), 2, vol * rnd(0.4, 1), 0.1); }   // pedra estalando
  function sibilo(t, dur, vol) { sopro(t, dur, 4500, 8000, 3, vol, 0.3); sopro(t + 0.05, dur * 0.8, 6000, 9000, 4, vol * 0.6, 0.4); }   // cobras sibilando
  function somRabada(fatal) {
    const t = ac.currentTime + 0.01, tc = t + 0.35;
    sopro(t, 0.26, 300, 700, 1, 0.15, 0.8);                                   // rabo sendo puxado para trás
    sopro(t + 0.26, 0.09, 1500, 8000, 2, 0.6, 0.5);                           // chicote cortando o ar
    sopro(tc, 0.03, 5000, 2500, 0.9, 0.9, 0.05, 'highpass');                  // estalo do chicote
    sopro(tc, 0.1, 3000, 800, 0.8, 0.6, 0.05); tom(tc, 'sine', 200, 60, 0.12, 0.5);
    sibilo(t + 0.05, 0.3, 0.12);
    if (fatal) { tom(tc, 'sine', 100, 28, 0.5, 0.9); sopro(tc, 0.3, 2500, 200, 0.7, 0.5, 0.05, 'lowpass'); }
  }
  function somMaldicao(ok, TD, TB, TBD, TH) {
    const t = ac.currentTime + 0.01;
    sibilo(t, 0.5, 0.25);
    for (let k = 0; k < TD / 70; k++) tom(t + k * 0.07, 'square', 900 + (k % 3) * 120, 900 + (k % 3) * 120, 0.02, 0.07);   // dado rolando
    tom(t, 'sine', 300, 1200, TB / 1000, 0.15, 0.95);                          // energia subindo
    sopro(t + TB / 1000, TBD / 1000, 3000, 6000, 3, 0.15, 0.4);               // olhar
    tom(t + TD / 1000, 'sine', ok ? 196 : 160, ok ? 196 : 110, ok ? 0.6 : 0.25, 0.3);   // resultado: nota grave (petrifica) ou buzina (resistiu)
    if (ok) { tom(t + TD / 1000, 'sine', 98, 98, 0.7, 0.25); somPedra(t + TH / 1000); }
    else { const f = t + (TB + TBD * 0.55) / 1000; tom(f, 'sine', 900, 200, 0.3, 0.2); sopro(f, 0.25, 4000, 1000, 1, 0.2); }
  }
  function somPedra(t) {   // pedra se formando: rangido, estalos e peso
    sopro(t, 0.9, 300, 70, 1.2, 0.6, 0.2); pedras(t, 0.8, 18, 0.5); tom(t, 'sine', 70, 35, 0.7, 0.8); sopro(t + 0.1, 0.5, 2000, 800, 0.8, 0.25, 0.3, 'highpass');
  }
  function somQuebrar(fatal) {
    const t = ac.currentTime + 0.01, o = fatal ? 0 : 0.4;
    if (!fatal) for (let k = 0; k < 14; k++) sopro(t + k * 0.028 + rnd(0, 0.02), 0.02, rnd(600, 2000), rnd(300, 900), 1.5, 0.25 + k * 0.03, 0.1);   // rachaduras crescendo
    tom(t + o, 'sine', 90, 30, 0.5, fatal ? 1 : 0.8); sopro(t + o, 0.4, 2500, 200, 0.7, 0.7, 0.05, 'lowpass');                                     // pedra explodindo
    pedras(t + o, 0.6, 26, 0.6);
    for (let k = 0; k < 8; k++) tom(t + o + 0.05 + rnd(0, 0.5), 'sine', rnd(1500, 3500), rnd(1500, 3500), 0.06, 0.07);                              // lascas caindo
    if (!fatal) { tom(t + o + 0.05, 'sine', 880, 880, 0.4, 0.12); tom(t + o + 0.15, 'sine', 1320, 1320, 0.5, 0.1); }                                // alívio: a maldição acabou
  }
})(window);
