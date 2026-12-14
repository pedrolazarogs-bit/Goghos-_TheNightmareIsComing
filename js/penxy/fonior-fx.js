/*!
 * Efeitos do FONIOR (JS puro, sem áudio externo)
 *   Soul ........... Efeitos.soul(cartaFonior, cartaAlvo, opções)                ataque (200): três almas em espiral
 *   Alma Tomada .... Efeitos.almaTomada(cartaFonior, cartaEliminada, opções)     passiva: absorve a alma de quem foi eliminado (inimigo ou aliado)
 *
 *   await Efeitos.soul(fonior, inimigo, { dano: 200, onImpacto: () => aplicarDano() });
 *   // alguém foi eliminado (de qualquer lado): o jogo chama
 *   await Efeitos.almaTomada(fonior, cartaEliminada, { cura: 40, dano: 15 });    // +40 de vida (e de vida máxima), +15 de dano por alma
 *   Efeitos.almaTomada.contagem(fonior);      // quantas almas ele já tem
 *   Efeitos.almaTomada.definir(fonior, 3);    // define a contagem sem animação (ex.: ao carregar a partida)
 *   Efeitos.almaTomada.remover(fonior);       // zera e remove a aura
 *
 * Alma Tomada: a carta eliminada perde a cor e se desfaz enquanto a alma sobe, voa até o Fonior e é absorvida.
 * Cada alma coletada passa a orbitar o Fonior, a aura cresce e o emblema mostra o total. Os números "+40" e "+15" são só visuais:
 * o cálculo da vida e do dano é do seu jogo. Em cartaEliminada pode-se passar também um ponto { x, y } da tela (se a carta já saiu do DOM).
 *
 * Opções (soul): ponto {x,y} de onde saem as almas no Fonior e mira {x,y} no alvo (frações 0–1) · dano (número mostrado) · onImpacto() · onFim()
 * Opções (almaTomada): cura (40) · dano (15) · almas (define o total absoluto; sem isso soma 1) · consumir (true: a carta eliminada se desfaz e fica oculta)
 *   ponto {x,y} onde a alma entra no Fonior · onAbsorver() · onFim()
 * Gerais: som (true) · volume (0.8). Alma Tomada rasteriza tanto imagens quanto cartas SVG.
 * O som só toca depois de um toque/clique do jogador.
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

  function sobreposicao() {   // tela cheia por cima de tudo
    const W = global.innerWidth, H = global.innerHeight, cv = tela(0, 0), dpr = Math.min(global.devicePixelRatio || 1, 2);
    cv.width = W * dpr; cv.height = H * dpr;
    Object.assign(cv.style, { position: 'fixed', left: 0, top: 0, width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99999 });
    document.body.appendChild(cv);
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    return { cv: cv, g: g, W: W, H: H };
  }
  function texto(g, s, x, y, tam, fill, stroke) {
    g.save(); g.translate(x, y); g.font = '900 ' + tam + 'px "Arial Black",Impact,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = tam * 0.18; g.strokeStyle = stroke; g.strokeText(s, 0, 0); g.fillStyle = fill; g.fillText(s, 0, 0); g.restore();
  }
  // a alma: cabeça clara com carinha de olho fechado e cauda que afina (h = posições recentes, a mais nova primeiro)
  function alma(g, h, r, alfa) {
    const n = h.length - 1; if (n < 1) return;
    g.save(); g.shadowColor = '#3ff3ff'; g.shadowBlur = r * 1.4; g.fillStyle = '#fff1b0';
    for (let i = n; i >= 1; i--) { const u = i / n; g.globalAlpha = alfa * (1 - u) * 0.85; g.beginPath(); g.arc(h[i].x, h[i].y, Math.max(0.5, r * (1 - u * 0.9) * 0.85), 0, 6.3); g.fill(); }
    g.globalAlpha = alfa; g.fillStyle = '#fff7cf'; g.beginPath(); g.arc(h[0].x, h[0].y, r, 0, 6.3); g.fill();
    g.shadowBlur = 0; g.fillStyle = '#fff'; g.beginPath(); g.arc(h[0].x - r * 0.3, h[0].y - r * 0.3, r * 0.22, 0, 6.3); g.fill();
    const a = Math.atan2(h[0].y - h[1].y, h[0].x - h[1].x);
    g.translate(h[0].x, h[0].y); g.rotate(a); if (Math.cos(a) < 0) g.scale(1, -1);
    g.strokeStyle = '#3b3550'; g.lineWidth = Math.max(1, r * 0.14); g.lineCap = 'round'; g.beginPath(); g.arc(r * 0.25, -r * 0.2, r * 0.18, 3.4, 6.0); g.stroke();   // olho fechado
    g.fillStyle = '#3b3550'; g.beginPath(); g.arc(r * 0.45, r * 0.25, r * 0.09, 0, 6.3); g.fill();
    g.restore();
  }
  function brilho(g, x, y, r, a, c1) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,' + a + ')'); gr.addColorStop(0.4, c1 + (a * 0.6) + ')'); gr.addColorStop(1, 'rgba(0,200,255,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const ponto = (el, p) => { const r = caixaCarta(el); return { x: r.left + r.width * p.x, y: r.top + r.height * p.y, w: r.width, h: r.height, r: r }; };

  /* ---------------- SOUL: TRÊS ALMAS EM ESPIRAL ---------------- */
  Efeitos.soul = function (origem, alvo, op) {
    op = Object.assign({ som: true, volume: 0.8, ponto: { x: 0.62, y: 0.45 }, mira: { x: 0.5, y: 0.45 }, dano: 0 }, op);
    const CH = 320, FL = 380, GAP = 120, TI = [0, 1, 2].map(i => CH + i * GAP + FL), FIM = TI[2] + 700;
    return new Promise(function (resolve) {
      const O = ponto(origem, op.ponto), T = ponto(alvo, op.mira), dx = T.x - O.x, dy = T.y - O.y, dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist, px = -uy, py = ux;
      const esc = cl(Math.sqrt(O.w * O.h) / 260, 0.5, 1.6), S = sobreposicao(), g = S.g, W = S.W, H = S.H, f0 = alvo.style.filter;
      let t = 0, ult = performance.now(), ps = [], aneis = [], flash = 0, dreno = 0, tremor = 0, kb = 0, dmg = null;
      const almas = [-0.9, 0.9, 0].map((k, i) => ({ h: [], k: k, r: (i === 2 ? 15 : 12) * esc, ok: false }));
      if (op.som && audio(op.volume)) somSoul(CH, GAP, FL);

      const pos = function (a, u) { const c = { x: (O.x + T.x) / 2 + px * a.k * dist * 0.45, y: (O.y + T.y) / 2 + py * a.k * dist * 0.45 }, v = 1 - u; return { x: v * v * O.x + 2 * v * u * c.x + u * u * T.x, y: v * v * O.y + 2 * v * u * c.y + u * u * T.y }; };
      function acerto(i) {   // cada alma que chega
        const ult3 = i === 2;
        aneis.push({ r: 4 * esc, vr: (ult3 ? 560 : 340) * esc, a: 0.9 });
        for (let k = 0, n = ult3 ? 26 : 10; k < n; k++) { const a = rnd(0, 6.3), v = rnd(100, ult3 ? 520 : 320) * esc; ps.push({ x: T.x, y: T.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, g: 200, v: rnd(0.3, 0.7), m: 0.7, c: ['#7ffcff', '#fff7cf', '#ffffff'][k % 3] }); }
        flash = Math.max(flash, ult3 ? 1 : 0.5); tremor = Math.max(tremor, calmo ? 0 : (ult3 ? 9 : 4)); kb = Math.max(kb, (ult3 ? 12 : 5) * esc);
        if (ult3) {
          dreno = 1;
          try { const d = -8 * esc; origem.animate([{ translate: '0px 0px' }, { translate: ux * d + 'px ' + uy * d + 'px', offset: 0.25 }, { translate: '0px 0px' }], { duration: 260, easing: 'ease-out' }); } catch (e) { /* sem suporte */ }
          // arena (v1.0.0): onImpacto devolve o dano real; com 0 (esquiva, Parry, golpe anulado) não há número de dano
          let real = op.dano; if (op.onImpacto) { try { const r = op.onImpacto(); if (Number.isFinite(r)) real = r; } catch (x) { console.error(x); } }
          if (real > 0) dmg = { t0: t, txt: '-' + real };
        }
      }
      function quadro(agora) {
        const dt = Math.min(0.05, Math.max(0, (agora - ult) / 1000)); ult = agora; t += dt * 1000;
        g.clearRect(0, 0, W, H);
        if (t < CH + 240) {   // carga: vórtice escuro com luz ciano e luz sendo sugada
          const c = Math.min(1, t / CH), r = (22 + 34 * c) * esc * (t > CH ? Math.max(0, 1 - (t - CH) / 240) : 1);
          if (r > 1) {
            const gd = g.createRadialGradient(O.x, O.y, 0, O.x, O.y, r); gd.addColorStop(0, 'rgba(2,8,18,.85)'); gd.addColorStop(1, 'rgba(2,8,18,0)'); g.fillStyle = gd; g.fillRect(O.x - r, O.y - r, r * 2, r * 2);
            g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(63,243,255,' + 0.8 * c + ')'; g.lineWidth = 2 * esc; g.beginPath(); g.arc(O.x, O.y, r * (1.4 - 0.5 * c), 0, 6.3); g.stroke(); brilho(g, O.x, O.y, r * 0.8, 0.5 * c, 'rgba(63,243,255,'); g.restore();
          }
          if (t < CH) for (let i = 0, n = 1 + (c * 3 | 0); i < n; i++) { const a = rnd(0, 6.3), d = rnd(60, 100) * esc; ps.push({ x: O.x + Math.cos(a) * d, y: O.y + Math.sin(a) * d, vx: (-Math.cos(a) - Math.sin(a) * 0.8) * d / 0.2, vy: (-Math.sin(a) + Math.cos(a) * 0.8) * d / 0.2, g: 0, v: 0.2, m: 0.2, c: '#7ffcff' }); }
        }
        almas.forEach(function (a, i) {
          const u = (t - (CH + i * GAP)) / FL;
          if (u >= 0 && u <= 1) { a.h.unshift(pos(a, Math.pow(u, 1.7))); if (a.h.length > 16) a.h.pop(); alma(g, a.h, a.r * (0.7 + 0.3 * u), 1); }
          else if (u > 1) { if (!a.ok) { a.ok = true; acerto(i); } if (a.h.length > 1) { a.h.pop(); a.h.pop(); alma(g, a.h, a.r * 0.8, a.h.length / 16); } }
        });
        g.save(); g.globalCompositeOperation = 'lighter';
        flash = Math.max(0, flash - dt * 4); if (flash > 0) brilho(g, T.x, T.y, (50 + 80 * flash) * esc, flash, 'rgba(63,243,255,');
        aneis = aneis.filter(r => r.a > 0);
        for (const r of aneis) { r.r += r.vr * dt; r.a -= dt * 2.6; g.globalAlpha = Math.max(0, r.a); g.strokeStyle = '#7ffcff'; g.lineWidth = 3 * esc; g.beginPath(); g.arc(T.x, T.y, r.r, 0, 6.3); g.stroke(); }
        ps = ps.filter(p => p.v > 0); g.lineWidth = 2 * esc; g.lineCap = 'round';
        for (const p of ps) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.v -= dt; g.globalAlpha = Math.max(0, p.v / p.m); g.strokeStyle = p.c; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); g.stroke(); }
        g.restore(); g.globalAlpha = 1;
        if (dmg) { const u = (t - dmg.t0) / 900; if (u <= 1) { g.globalAlpha = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1; texto(g, dmg.txt, T.x, T.y - T.h * 0.2 - 40 * esc * u, 46 * esc * Math.max(0.3, pop(Math.min(1, u * 5))), '#e9ffff', '#0b4a63'); g.globalAlpha = 1; } }

        tremor = Math.max(0, tremor - dt * 30); kb *= Math.exp(-dt * 8); dreno = Math.max(0, dreno - dt * 1.6);   // o alvo é esvaziado: treme, brilha e perde a cor
        alvo.style.translate = (ux * kb + (calmo ? 0 : rnd(-tremor, tremor))) + 'px ' + (uy * kb + (calmo ? 0 : rnd(-tremor, tremor))) + 'px';
        alvo.style.filter = flash > 0.02 || dreno > 0.02 ? 'brightness(' + (1 + flash * 0.8 - dreno * 0.15) + ') saturate(' + (1 - dreno * 0.6) + ')' : f0;
        if (t < FIM) requestAnimationFrame(quadro);
        else { S.cv.remove(); alvo.style.translate = ''; alvo.style.filter = f0; if (op.onFim) { try { op.onFim(); } catch (x) { console.error(x); } } resolve(); }
      }
      requestAnimationFrame(quadro);
    });
  };

  /* ---------------- ALMA TOMADA: AURA DE ALMAS ORBITANDO ---------------- */
  const mapa = new Map(), instancias = new Set();
  const WB = 360;
  function emblema(E) {   // total de almas
    const b = document.createElement('div');
    b.innerHTML = '<svg viewBox="0 0 40 40" width="100%" height="100%"><circle cx="20" cy="20" r="18" fill="#0d1d2b" stroke="#3ff3ff" stroke-width="2.5"/><path d="M14 11c4-3 10 0 9 6-1 4-5 5-6 8-1 3 2 5 5 4-6 3-12-1-10-7 1-4 5-5 5-8 0-2-1-3-3-3z" fill="#fff1b0"/><text x="29" y="33" text-anchor="middle" font-size="13" font-weight="900" fill="#fff" stroke="#0b4a63" stroke-width="1.6" paint-order="stroke" font-family="Arial Black,Impact,sans-serif">0</text></svg>';
    Object.assign(b.style, { position: 'absolute', right: '-5%', top: '4%', width: '22%', aspectRatio: '1', zIndex: 4, pointerEvents: 'none', display: 'none' });
    E.alvo.appendChild(b); E.badge = b; E.num = b.querySelector('text');
  }
  function quadroF(E, t) {
    if (E.parou) return;
    const dt = Math.min(0.05, Math.max(0, (t - E.ult) / 1000));
    if (dt < 0.028) { requestAnimationFrame(tt => quadroF(E, tt)); return; }
    E.ult = t;
    if (E.n <= 0) { E.g.clearRect(0, 0, E.cv.width, E.cv.height); E.rodando = false; return; }
    const g = E.g, W = E.W, H = E.H, n = E.n, m = Math.min(n, 8), pu = Math.max(0, 1 - (t - E.pulso) / 500);
    g.clearRect(0, 0, E.cv.width, E.cv.height); g.globalCompositeOperation = 'lighter';
    g.globalAlpha = cl((0.22 + 0.07 * Math.min(n, 8)) * (0.85 + 0.15 * Math.sin(t / 300)) + pu * 0.5, 0, 1); g.drawImage(E.halo, 0, 0);   // aura cresce com as almas
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    for (let i = 0; i < m; i++) {   // almas orbitando em volta da carta
      const th0 = t * 0.0012 + i * 6.283 / m, h = [], novo = i === n - 1 && n <= 8 ? pop(Math.min(1, (t - E.pulso) / 400)) : 1;
      for (let k = 0; k < 10; k++) { const th = th0 - k * 0.07; h.push({ x: E.ox + W / 2 + Math.cos(th) * W * 0.66, y: E.oy + H * 0.5 + Math.sin(th) * H * 0.2 + Math.sin(t / 400 + i) * 4 }); }
      const frente = Math.sin(th0) > 0; alma(g, h, 0.04 * W * (frente ? 1 : 0.75) * Math.max(0.1, novo), frente ? 1 : 0.5);
    }
    if (Math.random() < 0.15 + 0.02 * m) { g.fillStyle = 'rgba(127,252,255,.8)'; g.beginPath(); g.arc(E.ox + rnd(0, W), E.oy + rnd(0.1, 0.9) * H, rnd(1, 2.5), 0, 6.3); g.fill(); }
    requestAnimationFrame(tt => quadroF(E, tt));
  }
  function iniciar(E) { if (E.rodando) return; E.rodando = true; requestAnimationFrame(tt => { E.ult = tt; quadroF(E, tt); }); }
  function preparar(alvo) {
    let E = mapa.get(alvo);
    if (E) return E.pronto;
    const face = alvo.querySelector('.original-card image');
    const img = face ? new Image() : alvo.querySelector('img');
    if (!img) return Promise.reject(new Error('Arte de Fonior ausente'));
    if (face) img.src = face.getAttribute('href');
    E = { alvo: alvo, n: 0, ps: [], ult: 0, pulso: -1e9, parou: false };
    mapa.set(alvo, E);
    instancias.add(E);
    E.pronto = new Promise(function (resolve,reject) {
      const montar = function (source) {
        if (E.parou) { resolve(E); return; }
        E.img = source;
        const W = WB, H = Math.round(WB * source.naturalHeight / source.naturalWidth), mg = Math.round(W * 0.25);
        Object.assign(E, { W: W, H: H, ox: mg, oy: mg });
        E.cv = tela(W + 2 * mg, H + 2 * mg); E.g = E.cv.getContext('2d');
        if (global.getComputedStyle(alvo).position === 'static') alvo.style.position = 'relative';
        Object.assign(E.cv.style, { position: 'absolute', left: -mg / W * 100 + '%', top: -mg / H * 100 + '%', width: E.cv.width / W * 100 + '%', height: E.cv.height / H * 100 + '%', pointerEvents: 'none', zIndex: 3 });
        alvo.appendChild(E.cv);
        const s = tela(W, H), gs = s.getContext('2d'); gs.drawImage(source, 0, 0, W, H); gs.globalCompositeOperation = 'source-in'; gs.fillStyle = 'rgb(63,243,255)'; gs.fillRect(0, 0, W, H);   // silhueta ciano
        const h = tela(E.cv.width, E.cv.height), gh = h.getContext('2d'); gh.shadowColor = 'rgb(63,243,255)'; gh.shadowBlur = 0.1 * W; gh.drawImage(s, mg, mg); gh.shadowBlur = 0; gh.globalCompositeOperation = 'destination-out'; gh.drawImage(s, mg, mg);
        E.halo = h; emblema(E);
        resolve(E);
      };
      img.decode().then(() => montar(img)).catch(reject);
    });
    return E.pronto;
  }
  function definir(E, n, animar) {
    E.n = Math.max(0, n | 0); E.num.textContent = E.n; E.badge.style.display = E.n ? '' : 'none';
    if (animar) { E.pulso = performance.now(); try { E.badge.animate([{ transform: 'scale(.3)' }, { transform: 'scale(1.3)', offset: 0.6 }, { transform: 'scale(1)' }], { duration: 340 }); } catch (e) { /* sem animação */ } }
    if (E.n) iniciar(E);
  }

  function absorver(fonior, E, morta, op) {
    const T1 = 450, T2 = 1000, FIM = T2 + 900, n = op.almas != null ? op.almas : E.n + 1;
    if (E.parou) return Promise.resolve(n);
    return new Promise(function (resolve) {
      const el = morta && morta.getBoundingClientRect ? morta : null, rm = el ? caixaCarta(el) : null;
      const S0 = rm ? { x: rm.left + rm.width / 2, y: rm.top + rm.height * 0.45 } : { x: morta.x, y: morta.y }, P = ponto(fonior, op.ponto);
      const esc = cl(Math.sqrt(P.w * P.h) / 260, 0.5, 1.6), S = sobreposicao(), g = S.g, W = S.W, H = S.H, f0 = el ? el.style.filter : '', o0 = el ? el.style.opacity : '', tr0 = el ? el.style.translate : '', ff0 = fonior.style.filter;
      E.cleanup = function () {
        S.cv.remove(); fonior.style.filter = ff0;
        if (el) { el.style.filter = f0; el.style.opacity = o0; el.style.translate = tr0; el.style.visibility = op.consumir ? 'hidden' : ''; }
      };
      const S1 = { x: S0.x, y: S0.y - 48 * esc }, ctrl = { x: (S1.x + P.x) / 2, y: Math.min(S1.y, P.y) - Math.hypot(P.x - S1.x, P.y - S1.y) * 0.35 };
      let t = 0, ult = performance.now(), h = [], ps = [], aneis = [], pops = [], absorvido = false, flash = 0;
      if (op.som && audio(op.volume)) somAlma(n, T1, T2);

      function quadro(agora) {
        const dt = Math.min(0.05, Math.max(0, (agora - ult) / 1000)); ult = agora; t += dt * 1000;
        g.clearRect(0, 0, W, H);
        if (el && op.consumir) {   // o corpo perde a cor, treme e se desfaz
          const a = Math.min(1, t / T1);
          el.style.filter = 'grayscale(' + a + ') brightness(' + (1 - 0.45 * a) + ')'; el.style.translate = calmo ? '' : rnd(-2, 2) * a + 'px ' + rnd(-2, 2) * a + 'px';
          if (t > T1) el.style.opacity = String(Math.max(0, 1 - (t - T1) / 400));
          if (t > T1 + 400) el.style.visibility = 'hidden';
        }
        if (t < T2) {   // a alma sai do corpo, sobe e voa até o Fonior
          let p, r;
          if (t < T1) { const u = ease(t / T1); p = { x: S0.x + Math.sin(t / 90) * 3 * esc, y: S0.y - 48 * esc * u }; r = 20 * esc * u; }
          else { const u = Math.pow((t - T1) / (T2 - T1), 1.6), v = 1 - u; p = { x: v * v * S1.x + 2 * v * u * ctrl.x + u * u * P.x, y: v * v * S1.y + 2 * v * u * ctrl.y + u * u * P.y }; r = (20 - 8 * u) * esc; }
          h.unshift(p); if (h.length > 18) h.pop();
          if (r > 0.5) alma(g, h, r, 1);
          if (Math.random() < 0.8) ps.push({ x: p.x + rnd(-6, 6) * esc, y: p.y + rnd(-6, 6) * esc, vx: rnd(-20, 20), vy: rnd(-40, -5), g: 0, v: rnd(0.3, 0.6), m: 0.6, c: '#7ffcff' });
        } else if (!absorvido) {   // absorvida: a carta do Fonior brilha, ganha força e mostra os bônus
          absorvido = true; flash = 1; h = [];
          aneis.push({ r: 6 * esc, vr: 380 * esc, a: 1 });
          for (let i = 0; i < 20; i++) { const a = rnd(0, 6.3), v = rnd(80, 300) * esc; ps.push({ x: P.x, y: P.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0, v: rnd(0.3, 0.7), m: 0.7, c: i % 2 ? '#7ffcff' : '#fff7cf' }); }
          if (op.cura != null) pops.push({ t0: t, x: P.r.left + P.w * 0.3, y: P.r.top + P.h * 0.12, txt: '+' + op.cura, c: '#8dffe0' });
          if (op.dano != null) pops.push({ t0: t + (op.cura != null ? 120 : 0), x: P.r.left + P.w * 0.7, y: P.r.top + P.h * 0.12, txt: '+' + op.dano, c: '#ffd34a' });
          try { fonior.animate([{ scale: '1' }, { scale: '1.08', offset: 0.3 }, { scale: '1' }], { duration: 380, easing: 'ease-out' }); } catch (e) { /* sem suporte */ }
          definir(E, n, true);
          if (op.onAbsorver) { try { op.onAbsorver(n); } catch (x) { console.error(x); } }
        }
        g.save(); g.globalCompositeOperation = 'lighter';
        flash = Math.max(0, flash - dt * 3); if (flash > 0) brilho(g, P.x, P.y, (60 + 90 * flash) * esc, flash, 'rgba(63,243,255,');
        aneis = aneis.filter(r => r.a > 0);
        for (const r of aneis) { r.r += r.vr * dt; r.a -= dt * 2.4; g.globalAlpha = Math.max(0, r.a); g.strokeStyle = '#7ffcff'; g.lineWidth = 3 * esc; g.beginPath(); g.arc(P.x, P.y, r.r, 0, 6.3); g.stroke(); }
        ps = ps.filter(p => p.v > 0); g.lineWidth = 2 * esc; g.lineCap = 'round';
        for (const p of ps) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.v -= dt; g.globalAlpha = Math.max(0, p.v / p.m); g.strokeStyle = p.c; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); g.stroke(); }
        g.restore(); g.globalAlpha = 1;
        for (const p of pops) { const u = (t - p.t0) / 1000; if (u < 0 || u > 1) continue; g.globalAlpha = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1; texto(g, p.txt, p.x, p.y - 36 * esc * u, 40 * esc * Math.max(0.3, pop(Math.min(1, u * 5))), p.c, '#0b3a4f'); g.globalAlpha = 1; }
        fonior.style.filter = flash > 0.02 ? 'brightness(' + (1 + flash * 0.6) + ') saturate(' + (1 + flash * 0.5) + ')' : ff0;

        if (t < FIM) requestAnimationFrame(quadro);
        else {
          E.cleanup(); E.cleanup = null;
          if (op.onFim) { try { op.onFim(); } catch (x) { console.error(x); } }
          resolve(n);
        }
      }
      requestAnimationFrame(quadro);
    });
  }
  Efeitos.almaTomada = function (fonior, morta, op) {
    op = Object.assign({ som: true, volume: 0.8, cura: 40, dano: 15, consumir: true, ponto: { x: 0.5, y: 0.4 }, almas: null }, op);
    return preparar(fonior).then(E => absorver(fonior, E, morta, op));
  };
  Efeitos.almaTomada.contagem = fonior => { const E = mapa.get(fonior); return E ? E.n : 0; };
  Efeitos.almaTomada.definir = (fonior, n) => preparar(fonior).then(E => definir(E, n, false));
  Efeitos.almaTomada.remover = function (fonior) { const E = mapa.get(fonior); if (!E) return; E.parou = true; E.cleanup?.(); E.cv?.remove(); E.badge?.remove(); mapa.delete(fonior); instancias.delete(E); };
  Efeitos.almaTomada.clear = function () { for (const E of instancias) { E.parou = true; E.cleanup?.(); E.cv?.remove(); E.badge?.remove(); } instancias.clear(); mapa.clear(); };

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
  function voz(t, f0, f1, dur, vol, atk) { tom(t, 'sine', f0, f1, dur, vol, atk); tom(t, 'sine', f0 * 1.012, f1 * 1.012, dur, vol * 0.8, atk); tom(t, 'triangle', f0 * 2, f1 * 2, dur, vol * 0.25, atk); }   // voz fantasmagórica: senoides levemente desafinadas
  function somSoul(CH, GAP, FL) {
    const t = ac.currentTime + 0.01;
    voz(t, 80, 170, CH / 1000, 0.18, 0.95); sopro(t, CH / 1000, 400, 2200, 4, 0.2, 0.9); sopro(t, CH / 1000, 3000, 7000, 3, 0.08, 0.9, 'highpass');   // vórtice sussurrando
    [0, 1, 2].forEach(function (i) {
      const a = t + (CH + i * GAP) / 1000, b = a + FL / 1000;
      voz(a, 520 + i * 90, 1000 + i * 120, FL / 1000, 0.13, 0.7); sopro(a, FL / 1000, 600, 2600, 2, 0.15, 0.6);   // alma voando
      tom(b, 'sine', 140 - i * 10, 45, 0.3, 0.45 + i * 0.1); sopro(b, 0.2, 2000, 300, 0.7, 0.3, 0.05, 'lowpass');  // impacto oco
      [1500, 2250, 3375].forEach(function (f, k) { tom(b, 'sine', f * (1 + i * 0.06), f * (1 + i * 0.06), 0.5 / (1 + k * 0.6), 0.1 / (1 + k)); });   // brilho cristalino
    });
  }
  function somAlma(n, T1, T2) {
    const t = ac.currentTime + 0.01, base = 220 * Math.pow(2, Math.min(n, 12) / 12), ta = t + T2 / 1000;
    voz(t, 300, 420, T1 / 1000, 0.14, 0.9); sopro(t, T1 / 1000, 800, 300, 3, 0.1, 0.5);                                         // a alma sendo arrancada
    voz(t + T1 / 1000, 420, base * 2, (T2 - T1) / 1000, 0.16, 0.8); sopro(t + T1 / 1000, (T2 - T1) / 1000, 500, 3000, 2, 0.15, 0.8);   // voando até o Fonior
    tom(ta, 'sine', 160, 60, 0.35, 0.6);                                                                                         // engole a alma
    [1, 1.5, 2, 3].forEach(function (m, i) { tom(ta + 0.02 * i, 'sine', base * m, base * m, 0.9, 0.14 / (1 + i * 0.3)); });       // acorde sobe a cada alma coletada
    sopro(ta, 0.4, 3000, 8000, 3, 0.1, 0.3, 'highpass');
  }
})(window);
