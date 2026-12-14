/*!
 * Efeito padrão de CURA v0.1.0 (JS puro, sem áudio externo) — luz verde, brilhos subindo e "+N" flutuando
 *   Efeitos.cura(cartaAlvo, opções)
 *
 *   const res = await Efeitos.cura(carta, { valor: 120, onImpacto: (x) => aplicarCura(x.valor) });   // res = { valor }
 *   // cura vinda de outra carta (um orbe voa da carta de origem até o alvo):
 *   await Efeitos.cura(alvo, { valor: 80, origem: cartaCuradora, onImpacto: (x) => aplicarCura(x.valor) });
 *
 * Opções: valor (quanto curou, mostrado como "+N"; padrão 100) · origem (elemento da carta que cura; opcional)
 *         intensidade (0.8 a 2; padrão cresce com o valor: 0 = leve, 400+ = máxima) · onImpacto({valor}) no instante da cura
 *         onFim() · som (true) · volume (0.8)
 * O efeito só mostra; some a cura à vida no seu jogo (use o valor realmente curado, sem passar da vida máxima).
 * Durante o efeito a carta alvo usa scale/filter CSS. O som só toca depois de um toque/clique do jogador.
 */
(function (global) {
  'use strict';
  const Efeitos = global.Efeitos = global.Efeitos || {};
  const calmo = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const rnd = (a, b) => a + Math.random() * (b - a), cl = u => Math.max(0, Math.min(1, u)), ease = u => u * u * (3 - 2 * u);
  const pop = u => { const c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
  const CORES = ['#eafff0', '#7dffa6', '#fff3b0', '#b8ffd6'];
  // Arena GOGHOS v1.8.1: mede a moldura pintada (sem a faixa de vida); as luzes ficam dentro da silhueta da carta
  // e atrás das cartas da frente (GoghosCardShape).
  const FORMA = () => global.GoghosCardShape || null;
  const caixa = el => (FORMA() ? FORMA().rect(el) : null) || el.getBoundingClientRect();

  /* ---------------- DESENHO ---------------- */
  function texto(g, s, x, y, tam, rot, fill, stroke) {
    g.save(); g.translate(x, y); g.rotate(rot); g.font = '900 ' + tam + 'px "Arial Black",Impact,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = tam * 0.18; g.strokeStyle = stroke; g.strokeText(s, 0, 0); g.fillStyle = fill; g.fillText(s, 0, 0); g.restore();
  }
  function estrela(g, x, y, r, cor, al) {   // brilho de 4 pontas
    g.save(); g.globalAlpha = al; g.fillStyle = cor; g.shadowColor = cor; g.shadowBlur = 10; g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, d = i % 2 ? r * 0.22 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
    g.closePath(); g.fill(); g.restore();
  }
  function mais(g, x, y, s, rot, cor, al) {   // sinal de "+"
    g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = al; g.fillStyle = cor; g.shadowColor = '#7dffa6'; g.shadowBlur = 8;
    g.fillRect(-s * 0.18, -s * 0.5, s * 0.36, s); g.fillRect(-s * 0.5, -s * 0.18, s, s * 0.36); g.restore();
  }

  /* ---------------- MOTOR ---------------- */
  function executar(alvo, op) {
    op = op || {};
    const valor = Math.max(0, Math.round(op.valor == null ? 100 : op.valor)), origem = op.origem || null;
    const F = op.intensidade || Math.max(0.8, Math.min(2, 0.8 + valor / 400 * 1.2));   // cura pequena = brilho leve; grande = explosão de luz
    const tBurst = origem ? 600 : 320, FIM = tBurst + 1600 + (F > 1.5 ? 300 : 0);

    return new Promise(function (resolve) {
      const rt = caixa(alvo), ro = origem ? caixa(origem) : null, W = global.innerWidth, H = global.innerHeight;
      const T = { x: rt.left + rt.width / 2, y: rt.top + rt.height / 2 }, S = ro ? { x: ro.left + ro.width / 2, y: ro.top + ro.height / 2 } : null;
      const esc = Math.max(0.5, Math.min(1.6, Math.sqrt(rt.width * rt.height) / 260));
      const cv = document.createElement('canvas'), dpr = Math.min(global.devicePixelRatio || 1, 2);
      cv.width = W * dpr; cv.height = H * dpr;
      Object.assign(cv.style, { position: 'fixed', left: 0, top: 0, width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99999 });
      document.body.appendChild(cv);
      const g = cv.getContext('2d'); g.scale(dpr, dpr);

      const f0 = alvo.style.filter, sc0 = alvo.style.scale, osc0 = origem ? origem.style.scale : '', cs = global.getComputedStyle(alvo).filter, base = cs && cs !== 'none' ? ' ' + cs : '';
      if (op.som !== false && audio(op.volume == null ? 0.8 : op.volume)) somCura(tBurst, F, !!origem);

      let t = 0, last = performance.now(), parts = [], txt = null, on = false;
      const sp = (x, y, o) => parts.push(Object.assign({ x: x, y: y, vx: 0, vy: -rnd(40, 160) * esc, gr: -30, t0: t, life: rnd(900, 1500), c: CORES[Math.random() * 4 | 0], s: rnd(5, 11) * esc, k: 's', r: rnd(-0.5, 0.5), vr: rnd(-1.5, 1.5), ph: rnd(0, 6.3) }, o || {}));
      const dentro = () => [rt.left + rnd(0.1, 0.9) * rt.width, T.y + rnd(-0.1, 0.55) * rt.height];
      const burst = () => {
        const n = Math.round(24 + 20 * F);
        for (let i = 0; i < n; i++) { const p = dentro(); sp(p[0], p[1], { k: i % 4 === 0 ? '+' : i % 3 === 0 ? 'o' : 's', vy: -rnd(70, 260) * esc * (0.7 + 0.3 * F), s: rnd(6, 12) * esc }); }
        for (let i = 0; i < 12; i++) { const a = rnd(0, 6.3), v = rnd(60, 200) * esc * F; sp(T.x, T.y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40 * esc, gr: 0, life: rnd(500, 800), s: rnd(4, 8) * esc }); }
        txt = { t0: t };
        try { if (op.onImpacto) op.onImpacto({ valor: valor }); } catch (e) { console.error(e); }
      };

      function limpar() {
        cv.remove(); alvo.style.filter = f0; alvo.style.scale = sc0; if (origem) origem.style.scale = osc0;
      }

      function quadro(now) {
        if (op.signal?.aborted || op.encerrar?.()) { limpar(); resolve({ valor: valor }); return; }
        if (op.pausado?.()) { last = now; requestAnimationFrame(quadro); return; }
        const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt * 1000;
        if (!on && t >= tBurst) { on = true; burst(); }
        g.clearRect(0, 0, W, H);
        const ub = t - tBurst, pulse = ub < 0 ? 0 : cl(ub / 180) * Math.exp(-Math.max(0, ub - 180) / 600), pre = cl(t / tBurst);

        if (origem && !calmo) origem.style.scale = String(1 + 0.07 * Math.sin(Math.PI * cl(t / 300)));   // a carta curadora "conjura"
        if (!origem && t < tBurst && !calmo) for (let i = 0; i < 3; i++) {   // brilhos correm para a carta
          const a = rnd(0, 6.3), R = rt.height * 0.75, c = Math.cos(a), s = Math.sin(a);
          sp(T.x + c * R, T.y + s * R, { vx: -c * R / 0.38, vy: -s * R / 0.38, gr: 0, life: 380, s: rnd(4, 8) * esc });
        }
        if (origem && t >= 80 && t < tBurst) {   // orbe de cura voando em arco
          const u = ease((t - 80) / (tBurst - 80)), cx = (S.x + T.x) / 2, cy = Math.min(S.y, T.y) - 90 * esc, x = (1 - u) * (1 - u) * S.x + 2 * (1 - u) * u * cx + u * u * T.x, y = (1 - u) * (1 - u) * S.y + 2 * (1 - u) * u * cy + u * u * T.y;
          const gr = g.createRadialGradient(x, y, 0, x, y, 26 * esc); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(140,255,180,0.85)'); gr.addColorStop(1, 'rgba(60,220,130,0)');
          g.fillStyle = gr; g.fillRect(x - 30 * esc, y - 30 * esc, 60 * esc, 60 * esc);
          sp(x + rnd(-6, 6), y + rnd(-6, 6), { vx: rnd(-30, 30), vy: rnd(-30, 30), gr: 0, life: 500, s: rnd(3, 7) * esc });
        }
        if (ub >= 0 && ub < 900 && !calmo) { const p = dentro(); sp(p[0], p[1], { k: Math.random() < 0.25 ? '+' : 's', s: rnd(5, 10) * esc }); sp(dentro()[0], dentro()[1]); }

        g.save(); g.globalCompositeOperation = 'lighter';
        if (FORMA()) FORMA().behind(g, alvo);   // perspectiva: não pinta sobre as cartas da frente
        const gl = g.createRadialGradient(T.x, T.y, 0, T.x, T.y, rt.height * (0.55 + 0.4 * pulse)), ga = (origem ? 0 : 0.25 * pre) + 0.55 * pulse;
        gl.addColorStop(0, 'rgba(120,255,170,' + ga + ')'); gl.addColorStop(1, 'rgba(60,220,130,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
        if (ub >= 0 && ub < 1400) {
          const y0 = T.y + rt.height * 0.5;
          g.save(); if (FORMA()) FORMA().clip(g, alvo, 2);   // as colunas sobem dentro da silhueta da carta
          for (let i = 0; i < 9; i++) {   // colunas de luz subindo
            const bx = rt.left + rt.width * (i + 0.5) / 9, w = rt.width / 9 * (0.4 + 0.5 * Math.abs(Math.sin(i * 3.1))), h = rt.height * (1 + 0.4 * Math.abs(Math.sin(i * 5.7))) * ease(cl(ub / 450)), al = 0.55 * (1 - cl((ub - 300) / 900));
            const bg = g.createLinearGradient(0, y0, 0, y0 - h); bg.addColorStop(0, 'rgba(200,255,220,' + al + ')'); bg.addColorStop(1, 'rgba(200,255,220,0)'); g.fillStyle = bg; g.fillRect(bx - w / 2, y0 - h, w, h);
          }
          g.restore();
          const us = cl(ub / 700);   // faixa de luz varrendo a carta de baixo para cima
          if (us < 1) { const by = y0 - rt.height * ease(us), bh = rt.height * 0.16, bg = g.createLinearGradient(0, by - bh, 0, by + bh); bg.addColorStop(0, 'rgba(160,255,200,0)'); bg.addColorStop(0.5, 'rgba(230,255,240,' + 0.8 * (1 - us) + ')'); bg.addColorStop(1, 'rgba(160,255,200,0)'); g.save(); if (!(FORMA() && FORMA().clip(g, alvo, 2))) { g.beginPath(); g.rect(rt.left - 4, rt.top - 4, rt.width + 8, rt.height + 8); g.clip(); } g.fillStyle = bg; g.fillRect(rt.left, by - bh, rt.width, bh * 2); g.restore(); }
          for (let k = 0; k < 2; k++) {   // anéis de luz no chão
            const u = cl((ub - k * 160) / 700); if (u <= 0 || u >= 1) continue;
            g.strokeStyle = 'rgba(170,255,205,' + (1 - u) + ')'; g.lineWidth = 3 * esc; g.beginPath(); g.ellipse(T.x, T.y + rt.height * 0.48, rt.width * (0.3 + 1.1 * ease(u)), rt.width * (0.3 + 1.1 * ease(u)) * 0.28, 0, 0, 6.3); g.stroke();
          }
        }
        g.restore();

        alvo.style.filter = 'brightness(' + (1 + 0.3 * pulse * F / 1.4) + ') saturate(' + (1 + 0.3 * pulse) + ')' + base;
        if (!calmo) alvo.style.scale = String(1 + 0.06 * F * pulse);

        parts = parts.filter(q => t - q.t0 < q.life);
        for (const q of parts) {
          const u = (t - q.t0) / q.life, al = Math.min(1, u * 6) * (1 - u); q.vy += q.gr * dt; q.x += (q.vx + Math.sin(t * 0.006 + q.ph) * 14 * esc) * dt; q.y += q.vy * dt; q.r += q.vr * dt;
          if (q.k === '+') mais(g, q.x, q.y, q.s * 1.4, q.r, q.c, al);
          else if (q.k === 'o') { g.globalAlpha = al; g.fillStyle = q.c; g.beginPath(); g.arc(q.x, q.y, q.s * 0.45, 0, 6.3); g.fill(); g.globalAlpha = 1; }
          else estrela(g, q.x, q.y, q.s, q.c, al);
        }
        if (txt && valor > 0) {
          const u = (t - txt.t0) / 1500;
          if (u <= 1) {
            const s = '+' + valor, tam = Math.min(46 * esc * (0.9 + 0.45 * F), (W - 16) / (s.length * 0.75)), x = Math.max(tam * s.length * 0.375 + 8, Math.min(W - tam * s.length * 0.375 - 8, T.x));
            g.globalAlpha = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1; texto(g, s, x, T.y - rt.height * 0.05 - 60 * esc * ease(cl(u * 1.2)), tam * Math.max(0.3, pop(cl(u * 4))), 0, '#f2fff6', '#0d6b3d'); g.globalAlpha = 1;
          }
        }

        if (t < FIM) requestAnimationFrame(quadro);
        else {
          limpar();
          try { if (op.onFim) op.onFim(); } catch (e) { console.error(e); }
          resolve({ valor: valor });
        }
      }
      requestAnimationFrame(quadro);
    });
  }
  Efeitos.cura = (alvo, op) => executar(alvo, op);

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
  function tom(t, tipo, f0, f1, dur, vol) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, 0.005, dur, vol); o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur);
  }
  const nota = (t, f, dur, vol) => { tom(t, 'sine', f, f, dur, vol); tom(t, 'triangle', f * 2, f * 2, dur * 0.6, vol * 0.25); };
  function somCura(tBurst, F, orig) {
    const t = ac.currentTime + 0.01, b = t + tBurst / 1000;
    if (orig) { sopro(t + 0.08, 0.5, 500, 2800, 2, 0.22, 0.6); nota(t, 1568, 0.4, 0.12); }   // conjuração e orbe voando
    else sopro(t, tBurst / 1000, 700, 3200, 3, 0.18, 0.9);                                    // energia se juntando
    [1046.5, 1318.5, 1568, 2093, 2637].slice(0, F > 1.4 ? 5 : 4).forEach((f, i) => nota(b + 0.07 * i, f, 1 + 0.1 * i, 0.2 - 0.02 * i));   // arpejo cintilante
    sopro(b, 0.9, 6000, 9000, 2, 0.1, 0.4, 'highpass'); tom(b, 'sine', 261.6, 261.6, 1.2, 0.12); tom(b, 'sine', 392, 392, 1.2, 0.08);   // brilho e acorde suave
  }
})(window);
