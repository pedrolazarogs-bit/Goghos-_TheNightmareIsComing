/*!
 * Efeito da ELETRIC v0.1.0 (JS puro, sem áudio externo) — 3000W: um trovão em área que eletrocuta todos os oponentes de uma vez
 *   Efeitos.trovao3000W(cartaEletric, [inimigo1, inimigo2, ...], opções)
 *
 *   const res = await Efeitos.trovao3000W(eletric, inimigos, { dano: 200, onImpacto: (i, carta, dano) => causarDano(i, dano) });
 *   // res = { atingidos, dano }
 *
 * Opções: dano (200, por inimigo; mostrado como "-N") · onImpacto(i, carta, dano) no instante em que o raio acerta cada inimigo (é a hora de tirar a vida dele)
 *         onFim() · som (true) · volume (0.8)
 * O efeito só mostra; o dano real fica no seu jogo. Funciona com 1 ou mais inimigos (o raio abre um ramo para cada um).
 * Durante o efeito as cartas usam translate/scale/filter CSS. O som só toca depois de um toque/clique do jogador.
 */
(function (global) {
  'use strict';
  // Arena GOGHOS v1.8.1: mede a moldura pintada da carta (sem a faixa de vida), como os outros efeitos da arena.
  const caixaCarta = el => (global.GoghosCardShape && global.GoghosCardShape.rect(el)) || el.getBoundingClientRect();
  const Efeitos = global.Efeitos = global.Efeitos || {};
  const calmo = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const rnd = (a, b) => a + Math.random() * (b - a), cl = u => Math.max(0, Math.min(1, u)), ease = u => u * u * (3 - 2 * u);
  const pop = u => { const c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
  const CIA = ['#ffffff', '#8ff3ff', '#2ad4ff', '#fff35c'];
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
  function raioPts(a, b, niv) {   // linha quebrada de a até b (deslocamento do ponto médio): o desenho de um raio
    let pts = [a, b];
    for (let k = 0; k < niv; k++) {
      const np = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1], dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy) || 1, o = rnd(-0.22, 0.22) * L; np.push({ x: (p.x + q.x) / 2 - dy / L * o, y: (p.y + q.y) / 2 + dx / L * o }, q); }
      pts = np;
    }
    return pts;
  }
  function traco(g, pts, w, al, branco) {   // brilho ciano, miolo claro e núcleo branco
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; g.globalAlpha = al; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y));
    if (!branco) { g.strokeStyle = 'rgba(40,200,255,0.35)'; g.lineWidth = w * 5; g.shadowColor = '#2ad4ff'; g.shadowBlur = 24; g.stroke(); g.shadowBlur = 0; g.strokeStyle = '#8ff3ff'; g.lineWidth = w * 2; g.stroke(); }
    g.strokeStyle = '#fff'; g.lineWidth = w; g.stroke(); g.restore();
  }
  function geo(b, t) {   // geometria do raio, refeita a cada ~45ms para tremeluzir
    if (t - b.ct > 45) {
      b.ct = t; b.m = raioPts(b.a, b.b, 5); b.f = [];
      const L = Math.hypot(b.b.x - b.a.x, b.b.y - b.a.y), n = 2 + (Math.random() * 2 | 0);
      for (let i = 0; i < n; i++) { const p = b.m[1 + (Math.random() * (b.m.length - 2) | 0)], a = rnd(0, 6.3), l = L * rnd(0.12, 0.3); b.f.push(raioPts(p, { x: p.x + Math.cos(a) * l, y: p.y + Math.sin(a) * l }, 3)); }
    }
    return b;
  }
  const naBorda = r => { const k = Math.random() * 4 | 0, u = Math.random(); return k === 0 ? { x: r.left + u * r.width, y: r.top } : k === 1 ? { x: r.left + u * r.width, y: r.bottom } : k === 2 ? { x: r.left, y: r.top + u * r.height } : { x: r.right, y: r.top + u * r.height }; };

  /* ---------------- MOTOR ---------------- */
  function roda(FIM, passo, limpa) {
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

  Efeitos.trovao3000W = function (origem, alvos, op) {
    op = op || {};
    const dano = op.dano == null ? 200 : op.dano, tRel = 750, FIM = tRel + 1800, ro = caixaCarta(origem), S = ctr(ro), esc = escala(ro);
    const itens = Array.prototype.slice.call(alvos || []).map(function (el, i) { const r = caixaCarta(el); return { el: el, i: i, r: r, p: ctr(r), base: baseFiltro(el), volta: salva(el, ['filter', 'translate', 'scale']), on: false, tHit: 0 }; });
    itens.slice().sort((a, b) => a.p.x - b.p.x).forEach((it, k) => { it.tHit = tRel + 60 + 45 * k; });   // o raio acerta da esquerda para a direita, quase junto
    const topo = Math.min.apply(null, itens.map(it => it.r.top).concat([ro.top])), hub = { x: itens.reduce((s, it) => s + it.p.x, 0) / (itens.length || 1) || S.x, y: Math.max(20 * esc, topo - 30 * esc) };
    const volta = salva(origem, ['translate', 'scale']), P = [], arcos = [];
    const bolts = [{ a: S, b: hub, w: 7 * esc, ct: -1e9 }].concat(itens.map(it => ({ a: hub, b: it.p, w: 5 * esc, ct: -1e9 })));
    if (op.som !== false && audio(op.volume == null ? 0.8 : op.volume)) somTrovao(tRel, itens.map(it => it.tHit));
    const faiscas = (t, x, y, n, v) => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.3), s = rnd(0.3, 1) * v; P.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t0: t, life: rnd(350, 800), c: CIA[Math.random() * 4 | 0], s: rnd(4, 9) * esc, r: rnd(0, 6.3) }); } };
    let fts = [0, 110, 230], fl = 0, cam = 0, relOn = false, ultArco = 0;

    return roda(FIM, function (g, t, dt, W, H) {
      const pre = cl(t / tRel), ub = t - tRel;
      if (!relOn && t >= tRel) { relOn = true; cam = 14; faiscas(t, S.x, S.y, 26, 500 * esc); }
      while (fts.length && ub >= fts[0]) { fts.shift(); fl = 1; }   // clarões do trovão
      cam = Math.max(0, cam - dt * 30); const cx = calmo ? 0 : rnd(-cam, cam), cy = calmo ? 0 : rnd(-cam, cam), tr = (calmo ? 0 : 1 + 3 * pre) * esc * (t < tRel ? 1 : 0);
      const up = t < tRel ? ease(pre) : 1 - ease(cl(ub / 400));
      origem.style.translate = (cx + rnd(-tr, tr)) + 'px ' + (cy + rnd(-tr, tr)) + 'px'; origem.style.scale = String(1 + 0.07 * up);

      vinheta(g, W, H, S.x, (S.y + hub.y) / 2, 0.55 * (t < tRel ? ease(pre) : 1) * cl((FIM - t) / 600), '4,12,38');
      g.save(); g.globalCompositeOperation = 'lighter'; const gl = g.createRadialGradient(S.x, S.y, 0, S.x, S.y, ro.height * (0.5 + 0.8 * up)); gl.addColorStop(0, 'rgba(80,220,255,' + (0.1 + 0.4 * up) * cl((FIM - t) / 600) + ')'); gl.addColorStop(1, 'rgba(40,120,255,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H); g.restore();
      if (t < tRel + 300 && t - ultArco > 55) { ultArco = t; for (let i = 0; i < 2 + Math.round(2 * pre); i++) { const p = naBorda(ro), a = Math.atan2(p.y - S.y, p.x - S.x) + rnd(-0.6, 0.6), l = rnd(30, 80 + 40 * pre) * esc; arcos.push({ a: p, b: { x: p.x + Math.cos(a) * l, y: p.y + Math.sin(a) * l }, w: 1.8 * esc, t0: t, ct: -1e9 }); } }   // a eletricidade estática crepitando na carta
      for (let i = arcos.length - 1; i >= 0; i--) { const b = arcos[i]; if (t - b.t0 > 110) { arcos.splice(i, 1); continue; } const m = raioPts(b.a, b.b, 3); traco(g, m, b.w, 0.95); }
      if (t < tRel && !calmo) for (let i = 0; i < 2; i++) { const a = rnd(0, 6.3), R = ro.height * 0.9; P.push({ x: S.x + Math.cos(a) * R, y: S.y + Math.sin(a) * R, vx: -Math.cos(a) * R / 0.4, vy: -Math.sin(a) * R / 0.4, t0: t, life: 400, c: CIA[Math.random() * 4 | 0], s: rnd(4, 7) * esc, r: 0 }); }
      if (t < tRel + 250) { const w = Math.round(3000 * ease(pre) / 10) * 10; g.globalAlpha = cl(1 - (t - tRel) / 250); texto(g, w + 'W', S.x, ro.top - 16 * esc, 24 * esc, 0, '#fff35c', '#0a3fbf'); g.globalAlpha = 1; }   // medidor de potência subindo até 3000W

      if (ub >= 0 && ub < 700) {   // o trovão: da ELETRIC até o topo e daí um ramo para cada inimigo
        const al = ub > 450 ? 1 - (ub - 450) / 250 : 1;
        bolts.forEach(b => { const o = geo(b, t); traco(g, o.m, o.w || b.w, al * rnd(0.7, 1)); o.f.forEach(f => traco(g, f, b.w * 0.45, al * 0.8)); });
      }
      for (const it of itens) {
        if (!it.on && t >= it.tHit) {
          it.on = true;
          it.damage = dano;
          try {
            const resolved = op.onImpacto?.(it.i, it.el, dano);
            if (Number.isFinite(resolved)) it.damage = resolved;
          } catch (e) { console.error(e); }
          if (it.damage > 0) faiscas(t, it.p.x, it.p.y, 24, 520 * esc);
        }
        if (!it.damage) continue;
        const ue = t - it.tHit;
        if (ue >= 0 && ue < 800) {   // eletrocutado: pisca em negativo (raio-X), treme e faíscas correm pela carta
          const e = 1 - ue / 800, est = Math.floor(ue / 55) % 3;
          it.el.style.filter = (est === 0 ? 'invert(1) hue-rotate(180deg)' : est === 1 ? 'brightness(2.2) saturate(0.4)' : 'none') + it.base;
          it.el.style.translate = (cx + (calmo ? 0 : rnd(-1, 1) * 9 * e * esc)) + 'px ' + (cy + (calmo ? 0 : rnd(-1, 1) * 9 * e * esc)) + 'px';
          for (let k = 0; k < 3; k++) { const p = naBorda(it.r), q = { x: it.r.left + rnd(0.1, 0.9) * it.r.width, y: it.r.top + rnd(0.1, 0.9) * it.r.height }; traco(g, raioPts(p, q, 3), 1.6 * esc, 0.9 * e + 0.1); }
          if (!calmo) faiscas(t, it.p.x + rnd(-0.4, 0.4) * it.r.width, it.p.y + rnd(-0.4, 0.4) * it.r.height, 1, 260 * esc);
        } else if (ue >= 800 && ue < 830) { it.el.style.filter = it.base.trim() || ''; it.el.style.translate = ''; }
        if (ue >= 0 && ue < 1400) {
          const u = ue / 1400, s = '-' + it.damage, tam = Math.min(46 * esc, (W - 16) / (s.length * 0.75)), x = Math.max(tam * s.length * 0.375 + 8, Math.min(W - tam * s.length * 0.375 - 8, it.p.x));
          g.globalAlpha = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1; texto(g, s, x, it.p.y - it.r.height * 0.05 - 45 * esc * ease(cl(u * 2.5)), tam * Math.max(0.3, pop(cl(u * 5))), 0, '#fff35c', '#0a3fbf'); g.globalAlpha = 1;
        }
      }
      for (let i = P.length - 1; i >= 0; i--) if (t - P[i].t0 >= P[i].life) P.splice(i, 1);
      for (const q of P) { const u = (t - q.t0) / q.life; q.x += q.vx * dt; q.y += q.vy * dt; estrela(g, q.x, q.y, q.s, q.c, Math.min(1, u * 6) * (1 - u)); }
      if (ub >= 0 && ub < 1300) { const u = ub / 1300, tam = Math.min(54 * esc, (W - 16) / 4), sh = calmo ? 0 : (1 - u) * 4 * esc; g.globalAlpha = u > 0.75 ? 1 - (u - 0.75) / 0.25 : 1; texto(g, '3000W', W / 2 + rnd(-sh, sh), Math.max(30 * esc, hub.y - 24 * esc) + rnd(-sh, sh), tam * Math.max(0.3, pop(cl(u * 5))), -0.06, '#fff35c', '#0a3fbf'); g.globalAlpha = 1; }
      if (fl > 0) { g.fillStyle = 'rgba(220,250,255,' + Math.min(1, fl) * 0.6 + ')'; g.fillRect(0, 0, W, H); fl = Math.max(0, fl - dt * 7); }
      const ui = ub / 90;   // quadro de impacto: branco e depois azul-marinho com o trovão todo em branco
      if (ui >= 0 && ui < 1) {
        g.globalAlpha = 1;
        if (ui < 0.35) { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); }
        else { g.fillStyle = '#050a1c'; g.fillRect(0, 0, W, H); foco(g, hub.x, hub.y, W, H, 30 * esc, 56, 4, '#8ff3ff', 1, 0.03); bolts.forEach(b => { const o = geo(b, t); traco(g, o.m, b.w * 1.3, 1, true); o.f.forEach(f => traco(g, f, b.w * 0.6, 1, true)); }); }
      }
    }, function () {
      volta(); itens.forEach(it => it.volta());
      try { if (op.onFim) op.onFim(); } catch (e) { console.error(e); }
    }).then(function () { return { atingidos: itens.length, dano: dano }; });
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
  function somTrovao(tRel, acertos) {
    const t = ac.currentTime + 0.01, at = ms => t + ms / 1000, d = tRel / 1000;
    tom(t, 'sawtooth', 60, 240, d, 0.14, d * 0.9); tom(t, 'sine', 300, 3000, d, 0.12, d * 0.9);   // zumbido de carga subindo
    for (let i = 0; i < 9; i++) sopro(t + rnd(0.05, d), 0.05, 6000, 3000, 1, 0.25, 0.1, 'highpass');   // estalos de eletricidade estática
    const r = at(tRel);                                                                                  // o trovão
    sopro(r, 0.18, 9000, 2000, 0.8, 0.8, 0.02, 'highpass'); sopro(r, 1.2, 2500, 80, 0.7, 0.9, 0.04, 'lowpass'); tom(r, 'sine', 90, 30, 0.9, 0.8); tom(r, 'sawtooth', 3000, 200, 0.25, 0.3);
    sopro(r + 0.11, 0.1, 8000, 3000, 1, 0.5, 0.02, 'highpass'); sopro(r + 0.23, 0.1, 8000, 3000, 1, 0.4, 0.02, 'highpass');
    acertos.forEach(ms => { const a = at(ms); sopro(a, 0.5, 3000, 1500, 2, 0.22, 0.05); tom(a, 'sawtooth', 110, 100, 0.5, 0.1); for (let k = 0; k < 3; k++) sopro(a + 0.08 * k, 0.04, 7000, 3500, 1, 0.3, 0.1, 'highpass'); });   // cada inimigo sendo fritado
  }
})(window);
