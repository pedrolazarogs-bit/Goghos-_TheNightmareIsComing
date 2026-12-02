/* Integrado à arena GOGHOS (v0.80.0): cancelamento e pausa da arena e mira na moldura pintada da carta. */
/*!
 * Efeito da ELYSH v0.1.0 (JS puro, sem áudio externo) — DEF ou ATK?: ela escolhe entre atirar (Lazer Gun) ou curar, no tom rosa, ciano e lilás
 *   Efeitos.elysh(cartaElysh, cartaAlvo, opções)
 *
 *   await Efeitos.elysh(elysh, inimigo, { modo: 'atk',  onImpacto: (modo, valor) => causarDano(inimigo, valor) });   // tiro de Lazer Gun
 *   await Efeitos.elysh(elysh, alvo,    { modo: 'cura', onImpacto: (modo, valor) => curar(alvo, valor) });          // cura
 *   // res = { modo, valor }
 *
 * Opções: modo ('atk' ou 'cura') · valor (90: o ataque básico dela serve de dano e de cura) · escolha (true: antes da ação mostra a pergunta
 *         "DEF OU ATK?" e a seleção; use false para ir direto à ação) · onImpacto(modo, valor) no instante em que o tiro/cura chega ao alvo
 *         onFim() · som (true) · volume (0.8)
 * O efeito só mostra; dano e cura reais ficam no seu jogo. Durante o efeito as cartas usam translate/scale/rotate/filter CSS.
 * O som só toca depois de um toque/clique do jogador.
 */
(function (global) {
  'use strict';
  const Efeitos = global.Efeitos = global.Efeitos || {};
  const calmo = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const rnd = (a, b) => a + Math.random() * (b - a), cl = u => Math.max(0, Math.min(1, u)), ease = u => u * u * (3 - 2 * u);
  const pop = u => { const c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
  const PAS = ['#ff9ecb', '#8ff3ff', '#c79cff', '#f4ff5c', '#ffffff'];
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
  function mais(g, x, y, s, rot, cor, al) {
    g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = al; g.fillStyle = cor; g.shadowColor = cor; g.shadowBlur = 8; g.fillRect(-s * 0.18, -s * 0.5, s * 0.36, s); g.fillRect(-s * 0.5, -s * 0.18, s, s * 0.36); g.restore();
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
  function emblema(g, x, y, r, tipo, al, brilho) {   // os dois botões da escolha: ATK (raio de laser) e DEF (a cruz do escudo)
    const c = tipo === 'atk' ? '#ff9ecb' : '#8ff3ff', gr = g.createLinearGradient(x, y - r, x, y + r);
    g.save(); g.globalAlpha = al; g.shadowColor = c; g.shadowBlur = brilho; gr.addColorStop(0, c); gr.addColorStop(1, '#c79cff');
    g.fillStyle = gr; g.strokeStyle = '#fff'; g.lineWidth = r * 0.14; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); g.stroke(); g.shadowBlur = 0;
    g.fillStyle = '#fff'; g.lineWidth = r * 0.22; g.lineCap = 'round'; g.beginPath();
    if (tipo === 'atk') { g.moveTo(x - r * 0.5, y + r * 0.35); g.lineTo(x + r * 0.4, y - r * 0.3); g.stroke(); g.beginPath(); g.arc(x + r * 0.5, y - r * 0.4, r * 0.2, 0, 6.3); g.fill(); }
    else { g.moveTo(x, y - r * 0.5); g.lineTo(x, y + r * 0.5); g.moveTo(x - r * 0.5, y); g.lineTo(x + r * 0.5, y); g.stroke(); }
    g.restore();
  }
  function feixe(g, a, b, w, al) {   // laser: brilho rosa, miolo ciano e núcleo branco
    g.save(); g.lineCap = 'round'; g.globalAlpha = al; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y);
    g.strokeStyle = 'rgba(255,158,203,0.35)'; g.lineWidth = w * 4; g.shadowColor = '#ff9ecb'; g.shadowBlur = 24; g.stroke();
    g.shadowBlur = 0; g.strokeStyle = '#8ff3ff'; g.lineWidth = w * 1.8; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = w * 0.7; g.stroke(); g.restore();
  }
  function orbe(g, x, y, r) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,158,203,0.9)'); gr.addColorStop(1, 'rgba(143,243,255,0)');
    g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
  }

  // Arena GOGHOS: caixa da moldura pintada da carta (sem a faixa de vida).
  function caixa(el) {
    const f = global.GoghosCardShape && global.GoghosCardShape.bounds(el);
    if (!f) return el.getBoundingClientRect();
    return { left: f.x, top: f.y, width: f.w, height: f.h, right: f.x + f.w, bottom: f.y + f.h };
  }
  /* ---------------- MOTOR ---------------- */
  function roda(FIM, passo, limpa, op) {   // arena: op.signal/encerrar cancelam, op.pausado congela
    op = op || {};
    return new Promise(function (resolve) {
      const W = global.innerWidth, H = global.innerHeight, dpr = Math.min(global.devicePixelRatio || 1, 2), cv = document.createElement('canvas');
      cv.width = W * dpr; cv.height = H * dpr;
      Object.assign(cv.style, { position: 'fixed', left: 0, top: 0, width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99999 });
      document.body.appendChild(cv);
      const g = cv.getContext('2d'); g.scale(dpr, dpr);
      let t = 0, last = performance.now();
      (function q(now) {
        if (op.signal?.aborted || op.encerrar?.()) { cv.remove(); try { limpa(); } catch (e) { console.error(e); } resolve(); return; }
        if (op.pausado?.()) { last = now; requestAnimationFrame(q); return; }
        const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt * 1000; g.clearRect(0, 0, W, H); passo(g, t, dt, W, H);
        if (t < FIM) requestAnimationFrame(q); else { cv.remove(); limpa(); resolve(); }
      })(last);
    });
  }

  Efeitos.elysh = function (origem, alvo, op) {
    op = op || {};
    const modo = op.modo === 'cura' ? 'cura' : 'atk', atk = modo === 'atk', valor = op.valor == null ? 90 : op.valor, escolha = op.escolha !== false;
    const T0 = escolha ? 900 : 0, tChoose = 650, tFire = T0 + 380, tCast = T0 + 350, tHit = atk ? tFire + 60 : tCast + 500, FIM = tHit + (atk ? 1700 : 1900);
    const ro = caixa(origem), rt = caixa(alvo), S = ctr(ro), T = ctr(rt), esc = escala(rt);
    const dx = T.x - S.x, dy = T.y - S.y, dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist, M = { x: S.x + ux * ro.width * 0.5, y: S.y + uy * ro.height * 0.5 }, mc = { x: (S.x + T.x) / 2, y: Math.min(S.y, T.y) - 80 * esc };
    const base = baseFiltro(alvo), voltaA = salva(alvo, ['filter', 'translate', 'scale', 'rotate']), voltaO = salva(origem, ['translate', 'scale']), P = [];
    if (op.som !== false && audio(op.volume == null ? 0.8 : op.volume)) somElysh(atk, escolha, T0, tChoose, tFire, tCast, tHit);
    const sp = (t, x, y, o) => P.push(Object.assign({ x: x, y: y, vx: 0, vy: 0, gr: 0, t0: t, life: 800, c: PAS[Math.random() * 5 | 0], s: rnd(4, 9) * esc, k: 's', r: rnd(0, 6.3), vr: rnd(-2, 2) }, o));
    const rajada = (t, x, y, n, v) => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.3), s = rnd(0.3, 1) * v; sp(t, x, y, { vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(500, 1000), k: Math.random() < 0.25 ? '+' : 's' }); } };
    let on = false, kb = 0, tremor = 0, cam = 0, fl = 0, dmg = null;

    return roda(FIM, function (g, t, dt, W, H) {
      const ub = t - tHit, ta = t - T0, pulse = ub < 0 ? 0 : cl(ub / 160) * Math.exp(-Math.max(0, ub - 160) / 600);
      if (!on && t >= tHit) {
        on = true; dmg = { t0: t }; fl = atk ? 0.9 : 0.6;
        if (atk) { cam = 12; tremor = 12; kb = 18 * esc; rajada(t, T.x, T.y, 34, 520 * esc); } else { for (let i = 0; i < 30; i++) { const p = [rt.left + rnd(0.1, 0.9) * rt.width, T.y + rnd(-0.1, 0.55) * rt.height]; sp(t, p[0], p[1], { vy: -rnd(70, 240) * esc, gr: -20, k: i % 4 === 0 ? '+' : 's', life: rnd(900, 1500), s: rnd(5, 11) * esc }); } }
        try { if (op.onImpacto) op.onImpacto(modo, valor); } catch (e) { console.error(e); }
      }
      cam = Math.max(0, cam - dt * 30); tremor = Math.max(0, tremor - dt * 30); kb *= Math.exp(-dt * 7);
      const cx = calmo ? 0 : rnd(-cam, cam), cy = calmo ? 0 : rnd(-cam, cam);
      const hop = escolha && t < T0 ? ease(cl(t / 300)) : (escolha ? 1 - ease(cl((t - T0) / 300)) : 0), rec = atk && t >= tFire ? -12 * esc * (1 - ease(cl((t - tFire) / 320))) : 0;
      origem.style.translate = (ux * rec + cx) + 'px ' + (-8 * esc * hop + uy * rec + cy) + 'px'; origem.style.scale = String(1 + 0.05 * hop + (!atk && ta >= 0 && ta < 700 ? 0.05 * Math.sin(Math.PI * cl(ta / 700)) : 0));
      alvo.style.translate = (ux * kb + cx + (calmo ? 0 : rnd(-tremor, tremor))) + 'px ' + (uy * kb + cy + (calmo ? 0 : rnd(-tremor, tremor))) + 'px';
      alvo.style.rotate = (atk ? kb * 0.12 * (ux >= 0 ? 1 : -1) : 0) + 'deg'; alvo.style.scale = String(1 + (atk ? 0 : 0.05 * pulse));
      alvo.style.filter = (atk ? (ub >= 0 && ub < 120 ? 'brightness(2)' : '') : (pulse > 0 ? 'brightness(' + (1 + 0.3 * pulse) + ') saturate(' + (1 + 0.2 * pulse) + ')' : '')) + base;

      vinheta(g, W, H, (S.x + T.x) / 2, (S.y + T.y) / 2, (atk ? 0.45 : 0.35) * (ta < 0 ? 0 : ease(cl(ta / 400))) * cl((FIM - t) / 600), atk ? '10,22,60' : '40,20,70');
      if (escolha && t < T0 + 200) {   // "DEF OU ATK?": os dois botões, uma seleção que desacelera e para na escolha
        const al = cl(t / 150) * (t < T0 ? 1 : 1 - (t - T0) / 200), sel = t < tChoose ? Math.floor(Math.pow(t / 60, 0.85)) % 2 : (atk ? 0 : 1), fim = t >= tChoose, ux0 = S.x, y0 = Math.max(46 * esc, ro.top - 24 * esc - 10 * esc * hop), r = 17 * esc;
        [['atk', -30 * esc], ['def', 30 * esc]].forEach(function (b, i) {
          const on1 = sel === i, k = fim ? (on1 ? 1.35 : 0.7) : (on1 ? 1.15 : 1), x = ux0 + b[1] * (fim && on1 ? 1.2 : 1), y = y0 + Math.sin(t / 150 + i * 2) * 2 * esc;
          emblema(g, x, y, r * k, b[0] === 'atk' ? 'atk' : 'def', al * (fim && !on1 ? 0.4 : 1), on1 ? 22 : 6); texto(g, b[0] === 'atk' ? 'ATK' : 'DEF', x, y + r * k + 9 * esc, 9 * esc, 0, '#fff', '#8a3fb8');
        });
        g.globalAlpha = al; texto(g, fim ? (atk ? 'ATK!' : 'DEF!') : 'DEF OU ATK?', ux0, y0 - 34 * esc, Math.min(24 * esc, (W - 16) / 8) * Math.max(0.3, pop(cl(t / 180))), -0.04, '#fff', '#c0398f'); g.globalAlpha = 1;
      }
      if (atk) {
        if (ta >= 0 && t < tFire) { const u = ta / 380; foco(g, M.x, M.y, W, H, 20 * esc, 30, Math.floor(t / 50), '#8ff3ff', 0.08 + 0.25 * u, 0.02); orbe(g, M.x, M.y, (8 + 26 * u) * esc); if (!calmo) { const a = rnd(0, 6.3), R = 60 * esc; sp(t, M.x + Math.cos(a) * R, M.y + Math.sin(a) * R, { vx: -Math.cos(a) * R / 0.25, vy: -Math.sin(a) * R / 0.25, life: 250, s: rnd(3, 6) * esc }); } }
        const uf = t - tFire;
        if (uf >= 0 && uf < 520) {   // o laser, em três pulsos
          const len = ease(cl(uf / 60)), E = { x: M.x + (T.x - M.x) * len, y: M.y + (T.y - M.y) * len }, w = (3 + 4 * Math.abs(Math.sin(uf / 520 * Math.PI * 3))) * esc * (uf > 380 ? 1 - (uf - 380) / 140 : 1);
          feixe(g, M, E, w, rnd(0.85, 1)); orbe(g, M.x, M.y, 26 * esc * (1 - uf / 520 * 0.6)); if (uf > 40) orbe(g, T.x, T.y, (20 + 14 * Math.abs(Math.sin(uf / 520 * Math.PI * 3))) * esc);
          if (!calmo && uf > 60) sp(t, T.x + rnd(-1, 1) * 20 * esc, T.y + rnd(-1, 1) * 20 * esc, { vx: rnd(-200, 200) * esc, vy: rnd(-200, 200) * esc, life: 400 });
        }
        if (ub >= 0 && ub < 600) { const u = ub / 600; estrela(g, T.x, T.y, (50 + 110 * ease(u)) * esc, '#fff', 1 - u); g.save(); g.globalAlpha = 1 - u; g.strokeStyle = '#ff9ecb'; g.shadowColor = '#ff9ecb'; g.shadowBlur = 14; g.lineWidth = (6 * (1 - u) + 2) * esc; g.beginPath(); g.arc(T.x, T.y, (20 + 160 * u) * esc, 0, 6.3); g.stroke(); g.strokeStyle = '#8ff3ff'; g.beginPath(); g.arc(T.x, T.y, (10 + 110 * u) * esc, 0, 6.3); g.stroke(); g.restore(); }
      } else {
        if (ta >= 0 && t < tCast) { const u = ta / 350; orbe(g, S.x, S.y, (10 + 30 * u) * esc); if (!calmo) for (let i = 0; i < 2; i++) { const a = rnd(0, 6.3), R = ro.height * 0.8; sp(t, S.x + Math.cos(a) * R, S.y + Math.sin(a) * R, { vx: -Math.cos(a) * R / 0.3, vy: -Math.sin(a) * R / 0.3, life: 300, s: rnd(3, 7) * esc }); } }
        if (t >= tCast && t < tHit) {   // cometa de poeira de estrelas voando em arco até o alvo
          const u = ease((t - tCast) / 500), x = (1 - u) * (1 - u) * S.x + 2 * (1 - u) * u * mc.x + u * u * T.x, y = (1 - u) * (1 - u) * S.y + 2 * (1 - u) * u * mc.y + u * u * T.y;
          orbe(g, x, y, 24 * esc); for (let i = 0; i < 2; i++) sp(t, x + rnd(-8, 8) * esc, y + rnd(-8, 8) * esc, { vx: rnd(-30, 30), vy: rnd(-30, 30), life: 600, k: Math.random() < 0.3 ? '+' : 's' });
        }
        if (ub >= 0 && ub < 1300) {   // galáxia em espiral girando em volta da carta curada
          const R = Math.max(rt.width, rt.height) * 0.9 * ease(cl(ub / 500)), al = 1 - cl((ub - 500) / 800);
          for (let k = 0; k < 3; k++) for (let i = 0; i < 24; i++) { const a = k * 2.09 + i * 0.28 + t / 500, r = i / 24 * R; g.globalAlpha = al * (0.4 + 0.6 * i / 24); g.fillStyle = PAS[(i + k) % 5]; g.beginPath(); g.arc(T.x + Math.cos(a) * r, T.y + Math.sin(a) * r * 0.8, (1.2 + i / 24 * 2.5) * esc, 0, 6.3); g.fill(); }
          g.globalAlpha = 1; g.save(); g.globalAlpha = 0.9 * (1 - ub / 1300); g.strokeStyle = '#c79cff'; g.shadowColor = '#c79cff'; g.shadowBlur = 14; g.lineWidth = 4 * esc; g.beginPath(); g.arc(T.x, T.y, R * 0.9, 0, 6.3); g.stroke(); g.restore();
        }
      }
      for (let i = P.length - 1; i >= 0; i--) if (t - P[i].t0 >= P[i].life) P.splice(i, 1);
      for (const q of P) { const u = (t - q.t0) / q.life; q.vy += q.gr * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r += q.vr * dt; const al = Math.min(1, u * 8) * (1 - u); if (q.k === '+') mais(g, q.x, q.y, q.s * 1.3, q.r, q.c, al); else estrela(g, q.x, q.y, q.s, q.c, al); }
      if (dmg && op.numero !== false) {   // arena: numero:false quando o golpe não tira vida
        const u = (t - dmg.t0) / 1500;
        if (u <= 1) {
          const s = (atk ? '-' : '+') + valor, tam = Math.min(50 * esc, (W - 16) / (s.length * 0.75)), x = Math.max(tam * s.length * 0.375 + 8, Math.min(W - tam * s.length * 0.375 - 8, T.x)), y = T.y - rt.height * 0.08 - 50 * esc * ease(cl(u * 2.5));
          g.globalAlpha = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1; texto(g, s, x, y, tam * Math.max(0.3, pop(cl(u * 5))), 0, '#fff', atk ? '#c0398f' : '#2a8fb8'); texto(g, atk ? 'LAZER GUN' : 'DEF', x, y + tam * 0.8, 11 * esc, 0, '#fff6c9', atk ? '#c0398f' : '#2a8fb8'); g.globalAlpha = 1;
        }
      }
      if (fl > 0) { g.fillStyle = 'rgba(255,240,250,' + Math.min(1, fl) * 0.5 + ')'; g.fillRect(0, 0, W, H); fl = Math.max(0, fl - dt * 6); }
      const ui = ub / 80;   // quadro de impacto (só no ataque): branco e depois azul-noite com o laser em branco
      if (atk && ui >= 0 && ui < 1) {
        g.globalAlpha = 1;
        if (ui < 0.35) { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); }
        else { g.fillStyle = '#08102a'; g.fillRect(0, 0, W, H); foco(g, T.x, T.y, W, H, 26 * esc, 56, 8, '#ff9ecb', 1, 0.03); feixe(g, M, T, 6 * esc, 1); g.fillStyle = '#fff'; g.beginPath(); g.arc(T.x, T.y, 40 * esc, 0, 6.3); g.fill(); }
      }
    }, function () {
      voltaO(); voltaA();
      try { if (op.onFim) op.onFim(); } catch (e) { console.error(e); }
    }, op).then(function () { return { modo: modo, valor: valor }; });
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
  function somElysh(atk, escolha, T0, tChoose, tFire, tCast, tHit) {
    const t = ac.currentTime + 0.01, at = ms => t + ms / 1000;
    if (escolha) { for (let k = 0; k < 9; k++) tom(at(650 * Math.pow(k / 9, 0.6)), 'square', 1200, 1200, 0.03, 0.07); sino(at(tChoose), 1318.5, 0.6, 0.18); sino(at(tChoose + 60), 1568, 0.6, 0.14); }   // roleta de escolha e confirmação
    if (atk) {
      const c = at(T0); tom(c, 'sine', 400, 2400, 0.38, 0.12, 0.3); sopro(c, 0.38, 1500, 6000, 3, 0.15, 0.8);                               // laser carregando
      const f = at(tFire); [0, 0.12, 0.24].forEach((d, i) => { tom(f + d, 'sawtooth', 2600, 300, 0.25, 0.28); tom(f + d, 'square', 1800, 400, 0.18, 0.1); sopro(f + d, 0.12, 9000, 3000, 1, 0.3, 0.1, 'highpass'); });   // pew pew pew
      const h = at(tHit); tom(h, 'sine', 120, 35, 0.5, 0.6); sopro(h, 0.4, 3000, 200, 0.7, 0.5, 0.05, 'lowpass'); sino(h + 0.02, 2093, 0.9, 0.2);
    } else {
      const c = at(T0); sopro(c, 0.35, 800, 5000, 2, 0.15, 0.8); tom(c, 'sine', 523, 1046, 0.35, 0.1, 0.3);                                   // brilho se juntando
      const l = at(tCast); tom(l, 'sine', 1568, 2093, 0.5, 0.1, 0.3); sopro(l, 0.5, 1500, 4000, 2, 0.15, 0.5);                               // cometa voando
      const h = at(tHit); [1046.5, 1174.7, 1568, 1760, 2093].forEach((f, i) => sino(h + 0.07 * i, f, 1.1, 0.17 - 0.01 * i)); sopro(h, 0.8, 6000, 9000, 2, 0.1, 0.4, 'highpass'); tom(h, 'sine', 392, 392, 1.2, 0.08, 0.2);
    }
  }
})(window);
