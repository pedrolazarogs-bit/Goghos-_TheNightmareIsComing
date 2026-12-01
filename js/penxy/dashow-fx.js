/* Integrado à arena GOGHOS (v0.67.0): cancelamento e pausa da arena no motor de cena e posições pela moldura real da carta (GoghosCardShape). */
/*!
 * Efeitos do DASHOW ONLY (JS puro, sem áudio externo: tudo desenhado em canvas e sintetizado com Web Audio)
 *   Lazer Descharge ... Efeitos.lazerDescharge(cartaDashow, cartaAlvo, opções)   ataque "I Lazer Descharge" (150)
 *   Regeneração ....... Efeitos.regeneracao(cartaDashow, opções)               passiva: quem é trocado recupera +5 de vida por turno fora da batalha
 *   Troca ............. Efeitos.trocaDashow(cartaQueSai, cartaQueEntra, opções)   a "segunda versão" entra no lugar (a troca vem antes do ataque)
 *
 *   const res = await Efeitos.lazerDescharge(dashow, inimigo, { dano: 150, onImpacto: (x) => aplicarDano(x.dano) });   // res = { dano }
 *   O olho do Dashow carrega, o laser dispara e dura um pouco, o alvo leva a descarga elétrica (raios, tremor, piscadas) e fica chamuscado.
 *
 *   const r = await Efeitos.regeneracao(dashowNoBanco, { hp: 5, onCura: (x) => curar(x.hp) });   // r = { hp }
 *   Uma lua sobe sobre a carta, a estrela do peito acende, uma onda de luz sobe e aparece "+5". Para cada turno corrido fora da batalha.
 *   Use { titulo: false } nos turnos seguintes se não quiser a faixa de novo.
 *
 *   const t = await Efeitos.trocaDashow(dashow, segundaVersao, { onTroca: () => {} });   // as duas trocam de lugar em arcos de luar
 *   // No fim as duas cartas ficam visualmente TROCADAS. Troque-as no seu jogo e chame t.restaurar() (limpa o deslocamento) na mesma hora.
 *   // { manter: false } devolve cada uma ao lugar de origem no fim.
 *
 * Opções (lazerDescharge): dano (150, só o número exibido; o cálculo real é do seu jogo) · titulo (true: faixa "LAZER DESCHARGE") · onImpacto({dano}) · onFim()
 * Opções (regeneracao): hp (5) · titulo (true) · sub (texto da faixa pequena) · onCura({hp}) · onFim()
 * Opções (trocaDashow): titulo (true) · sub ('SEGUNDA VERSÃO') · manter (true) · onTroca() no clarão do meio · onFim()
 * Em todos: som (true) · volume (0.8) · calmo (segue prefers-reduced-motion: sem hit-stop, sem quadros piscando, sem tremor, menos partículas)
 *
 * Use com <script src="dashow-efeitos.js"></script> (ou cole no seu código). Compartilha o namespace `Efeitos` com os outros scripts.
 * O laser sai do olho do Dashow (posição na arte da carta) e mira o centro do alvo, em qualquer direção. A estrela da lua é a do peito da carta.
 * As cartas usam as propriedades CSS translate/scale/rotate/filter durante o efeito e voltam ao normal no fim.
 * O som só toca depois de um toque/clique do jogador (regra dos navegadores).
 */
(function (global) {
  'use strict';
  const Efeitos = global.Efeitos = global.Efeitos || {};
  const calmoSistema = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const PI2 = Math.PI * 2;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, u) => a + (b - a) * u;
  const ease = u => u * u * (3 - 2 * u);
  const easeOut = u => 1 - Math.pow(1 - u, 3);
  const pop = u => { const c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
  const sr = seed => { let s = (seed | 0) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; }; };
  const rgbDe = s => { const v = String(s).split(',').map(Number); return v.length === 3 && v.every(isFinite) ? v : [120, 200, 255]; };
  const rgbS = (c, f, a) => (a == null ? 'rgb(' : 'rgba(') + c.map(v => Math.round(clamp(v * f, 0, 255))).join(',') + (a == null ? ')' : ',' + a + ')');
  const clarear = (c, k) => c.map(v => v + (255 - v) * k);   // mistura com branco

  /* ---------------- DESENHO ---------------- */
  function texto(g, s, x, y, tam, rot, fill, stroke, sk) {
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.transform(1, 0, sk || 0, 1, 0, 0);
    g.font = '900 ' + tam + 'px "Arial Black",Impact,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.miterLimit = 2;
    g.lineWidth = tam * 0.2; g.strokeStyle = stroke; g.strokeText(s, 0, 0); g.fillStyle = fill; g.fillText(s, 0, 0); g.restore();
  }
  function faisca(g, x, y, r, cor) {   // brilho de 4 pontas
    const k = r * 0.14; g.save(); g.fillStyle = cor; g.beginPath(); g.moveTo(x, y - r);
    g.quadraticCurveTo(x + k, y - k, x + r, y); g.quadraticCurveTo(x + k, y + k, x, y + r); g.quadraticCurveTo(x - k, y + k, x - r, y); g.quadraticCurveTo(x - k, y - k, x, y - r);
    g.fill(); g.restore();
  }
  function linhasVel(g, fx, fy, W, H, n, r0, cor, seed, esp) {   // linhas de velocidade de mangá convergindo para (fx,fy)
    const R = sr(seed), rmax = Math.hypot(W, H) * 1.1; g.fillStyle = cor;
    for (let i = 0; i < n; i++) {
      const a = R() * PI2, w = (0.004 + R() * 0.012) * (esp || 1), ri = r0 * (0.8 + R() * 0.9);
      g.beginPath(); g.moveTo(fx + Math.cos(a) * ri, fy + Math.sin(a) * ri); g.lineTo(fx + Math.cos(a - w) * rmax, fy + Math.sin(a - w) * rmax); g.lineTo(fx + Math.cos(a + w) * rmax, fy + Math.sin(a + w) * rmax); g.closePath(); g.fill();
    }
  }
  function estrelaImpacto(g, x, y, R, n, rot, seed) {   // estrela dentada de impacto (só monta o caminho)
    const r = sr(seed); g.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, rr = i % 2 ? R * 0.34 : R * (0.75 + r() * 0.5); i ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath();
  }
  function escurecer(g, W, H, a, buracos) {   // escurece a tela deixando "holofotes" sobre as cartas
    if (a <= 0.01) return;
    g.save(); g.globalAlpha = a; g.fillStyle = '#06080f'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1;
    for (const b of buracos) {
      g.save(); g.translate(b.x, b.y); g.scale(b.rx, b.ry);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.72, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore();
    }
    g.restore();
  }
  function vinheta(g, W, H, cx, cy, rin, rout, cor, a) {   // bordas coloridas ("cor" = 'r,g,b')
    if (a <= 0.01) return;
    const gr = g.createRadialGradient(cx, cy, rin, cx, cy, rout); gr.addColorStop(0, 'rgba(' + cor + ',0)'); gr.addColorStop(1, 'rgba(' + cor + ',' + a.toFixed(3) + ')');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  function faixa(g, cx, cy, w, h, titulo, sub, u, sai) {   // faixa de título estilo anime (creme + roxo, como os rótulos das cartas)
    const e = easeOut(clamp(u)), o = ease(clamp(sai || 0));
    if (e <= 0.01 || o >= 0.99) return;
    g.save(); g.translate(cx + (1 - e) * w * 1.1 - o * w * 1.1, cy); g.rotate(-0.07); g.lineJoin = 'round';
    const seta = () => { g.beginPath(); g.moveTo(-w / 2, -h / 2); g.lineTo(w / 2 - h * 0.45, -h / 2); g.lineTo(w / 2, 0); g.lineTo(w / 2 - h * 0.45, h / 2); g.lineTo(-w / 2, h / 2); g.closePath(); };
    g.save(); g.translate(h * 0.1, h * 0.12); seta(); g.fillStyle = '#3a3342'; g.fill(); g.restore();
    seta(); g.fillStyle = '#f5dfa8'; g.fill(); g.lineWidth = h * 0.09; g.strokeStyle = '#e8b894'; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = h * (sub ? 0.5 : 0.6); g.font = '900 ' + fs + 'px "Arial Black",Impact,sans-serif';
    const mw = w - h * 1.1; while (g.measureText(titulo).width > mw && fs > 8) { fs *= 0.94; g.font = '900 ' + fs + 'px "Arial Black",Impact,sans-serif'; }
    g.fillStyle = '#3a3342'; g.fillText(titulo, -h * 0.12, sub ? -h * 0.1 : 0);
    if (sub) { g.font = '800 ' + (h * 0.22) + 'px "Arial Black",Impact,sans-serif'; g.fillStyle = '#7b5a86'; g.fillText(sub, -h * 0.12, h * 0.27); }
    g.restore();
  }
  function crescente(g, cx, cy, base, th, R, off, a, cor) {   // arco de defesa em meia-lua (a barriga aponta para "base")
    if (a <= 0.01) return;
    const ri = Math.sqrt(R * R + 2 * R * off * Math.cos(th) + off * off), da = Math.atan2(R * Math.sin(th), R * Math.cos(th) + off), icx = cx - Math.cos(base) * off, icy = cy - Math.sin(base) * off;
    const gr = g.createLinearGradient(cx + Math.cos(base) * (ri - off), cy + Math.sin(base) * (ri - off), cx + Math.cos(base) * R, cy + Math.sin(base) * R);
    gr.addColorStop(0, 'rgba(' + cor + ',.75)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.fillStyle = gr;
    g.beginPath(); g.arc(cx, cy, R, base - th, base + th); g.arc(icx, icy, ri, base + da, base - da, true); g.closePath(); g.fill(); g.restore();
  }
  /* ---------------- PARTÍCULAS ---------------- */
  function pt(L, o) { L.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, atr: 0, life: 600, age: 0, s: 6, fim: 0, rot: 0, vr: 0, cor: '#fff', f: 'ponto', add: true, a: 1, len: 0.05 }, o)); }
  function passoPt(L, dt) {
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i]; p.age += dt * 1000;
      if (p.age >= p.life) { L.splice(i, 1); continue; }
      p.vx += p.ax * dt; p.vy += p.ay * dt; const d = Math.exp(-p.atr * dt); p.vx *= d; p.vy *= d;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    }
  }
  function desenharPt(g, L) {
    for (const p of L) {
      const u = p.age / p.life, s = Math.max(0.1, p.s * lerp(1, p.fim, u)), al = clamp(p.a * (1 - u));
      g.globalCompositeOperation = p.add ? 'lighter' : 'source-over';
      if (p.f === 'risco') { g.globalAlpha = al; g.strokeStyle = p.cor; g.lineWidth = s; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * p.len, p.y - p.vy * p.len); g.stroke(); g.globalAlpha = 1; }
      else if (p.f === 'caco') {
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = al; g.fillStyle = p.cor; g.strokeStyle = 'rgba(10,6,20,.9)'; g.lineWidth = Math.max(1, s * 0.2); g.lineJoin = 'round';
        g.beginPath(); g.moveTo(0, -s * 1.3); g.lineTo(s * 0.6, 0); g.lineTo(0, s * 0.8); g.lineTo(-s * 0.6, 0); g.closePath(); g.fill(); if (p.add === false) g.stroke(); g.restore();
      }
      else if (p.f === 'faisca') { g.globalAlpha = al; faisca(g, p.x, p.y, s, p.cor); g.globalAlpha = 1; }
      else if (p.f === 'mais') { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = al; g.strokeStyle = p.cor; g.lineCap = 'round'; g.lineWidth = Math.max(1.5, s * 0.38); g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.moveTo(0, -s); g.lineTo(0, s); g.stroke(); g.restore(); g.globalAlpha = 1; }
      else if (p.f === 'lua') { crescente(g, p.x, p.y, p.rot, 1.2, s, s * 0.55, al, '247,227,161'); }
      else if (p.f === 'fumaca') { g.globalAlpha = 1; g.fillStyle = p.cor.replace('A', (al * 0.55).toFixed(3)); g.beginPath(); g.arc(p.x, p.y, s, 0, PI2); g.fill(); }
      else { g.globalAlpha = al; g.fillStyle = p.cor; g.beginPath(); g.arc(p.x, p.y, s, 0, PI2); g.fill(); g.globalAlpha = 1; }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  function anel(A, x, y, vr, cor, lw, a, r0) { A.push({ x: x, y: y, r: r0 || 8, vr: vr, cor: cor, lw: lw, a: a == null ? 1 : a }); }
  function passoAneis(g, A, dt) {
    for (let i = A.length - 1; i >= 0; i--) {
      const r = A[i]; r.r += r.vr * dt; r.a -= dt * 2.4; if (r.a <= 0) { A.splice(i, 1); continue; }
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(r.a); g.strokeStyle = r.cor; g.lineWidth = r.lw * Math.max(0.3, r.a); g.beginPath(); g.arc(r.x, r.y, r.r, 0, PI2); g.stroke();
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }

  /* ---------------- SOM (Web Audio, tudo sintetizado) ---------------- */
  let ac, bus, volAtual = 0.8, ruido;
  function audio(vol) {
    const C = global.AudioContext || global.webkitAudioContext;
    if (!C) return null;
    if (!ac) {
      ac = new C(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.2;
      const mestre = ac.createGain(), lim = ac.createWaveShaper(), cl = new Float32Array(2048); mestre.gain.value = 0.85; for (let i = 0; i < 2048; i++) cl[i] = Math.tanh(1.5 * (i / 1023.5 - 1)); lim.curve = cl;   // limitador suave: nunca estoura
      bus = ac.createGain(); bus.connect(comp); comp.connect(mestre); mestre.connect(lim); lim.connect(ac.destination);
      const n = Math.floor(ac.sampleRate * 1.4), ir = ac.createBuffer(2, n, ac.sampleRate);   // eco curto (câmara)
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
      const cv = ac.createConvolver(); cv.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.2; bus.connect(cv); cv.connect(wet); wet.connect(comp);
    }
    if (ac.state === 'suspended') { try { const p = ac.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
    volAtual = vol == null ? 0.8 : vol; bus.gain.value = volAtual;
    return ac;
  }
  function env(g, t, atk, dur, vol) { atk = Math.max(0.001, Math.min(atk, dur * 0.9)); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  function bufRuido() { if (!ruido) { const n = (ac.sampleRate * 2) | 0; ruido = ac.createBuffer(1, n, ac.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; } return ruido; }
  function sopro(t, dur, f0, f1, q, vol, atk, tipo) {   // ruído filtrado com varredura
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = bufRuido(); s.loop = true; f.type = tipo || 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, dur * (atk == null ? 0.3 : atk), dur, vol);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  function tom(t, tipo, f0, f1, dur, vol, lp) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, 0.005, dur, vol); o.connect(g);
    if (lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(lp[0], t); f.frequency.exponentialRampToValueAtTime(lp[1], t + dur); g.connect(f); f.connect(bus); } else g.connect(bus);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function cristal(t, f, vol, dur) { dur = dur || 1.1; [1, 2.756, 5.404].forEach(function (m, i) { if (f * m < 15000) tom(t, 'sine', f * m, f * m, dur / (1 + i * 0.8), vol / (1 + i * 0.7)); }); }
  function fogo(t, dur, vol, freq) {   // crepitar (faíscas)
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = bufRuido(); s.loop = true; f.type = 'bandpass'; f.frequency.value = freq || 2200; f.Q.value = 0.6; g.gain.setValueAtTime(0.0001, t);
    for (let x = 0; x < dur; x += 0.028) g.gain.setValueAtTime(Math.max(0.0001, Math.pow(Math.random(), 2.2) * vol * (1 - x / dur * 0.7)), t + x);
    g.gain.setValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  function duck(t, dur, resto) {   // "silêncio" antes do choque: abaixa tudo por um instante
    bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(volAtual, t); bus.gain.linearRampToValueAtTime(volAtual * resto, t + 0.015);
    bus.gain.setValueAtTime(volAtual * resto, t + dur); bus.gain.linearRampToValueAtTime(volAtual, t + dur + 0.03);
  }
  const Som = {};
  function sonoriza(op) {   // devolve a função que toca um som (ou nada, se o som estiver desligado)
    const ligado = op.som !== false && !!audio(op.volume);
    return function (nome, a, b) { if (!ligado) return; try { Som[nome](ac.currentTime + 0.01, a, b); } catch (e) { console.error(e); } };
  }

  /* ---------------- MOTOR DE CENA ---------------- */
  function quadroImpacto(P, im) {   // quadros de impacto: tela toda em preto/branco ou invertida, com linhas de mangá
    const g = P.g, W = P.W, H = P.H, R = Math.hypot(W, H);
    g.save();
    if (im.tipo === 'inv') { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); linhasVel(g, im.fx, im.fy, W, H, 54, R * 0.05, '#000', im.seed, 1.3); }
    else {
      const pos = im.tipo === 'pos'; g.fillStyle = pos ? '#fff' : '#05070c'; g.fillRect(0, 0, W, H);
      linhasVel(g, im.fx, im.fy, W, H, 80, R * 0.04, pos ? '#05070c' : '#fff', im.seed, 1.5);
      if (im.extra) im.extra(g, im.tipo);
    }
    g.restore();
  }
  function rodar(FIM, evs, desenhar, limpar, calmo, op) {   // op: opções da arena (signal, encerrar, pausado)
    op = op || {};   // linha do tempo + hit-stop + câmera lenta + quadros de impacto
    return new Promise(function (resolve) {
      const W = global.innerWidth, H = global.innerHeight, dpr = Math.min(global.devicePixelRatio || 1, 2);
      const cv = document.createElement('canvas'); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99999 });
      document.body.appendChild(cv);
      const g = cv.getContext('2d'), P = { g: g, cv: cv, W: W, H: H, t: 0, r: 0, dt: 0, hs: 0, tremor: 0, sx: 0, sy: 0, imps: [], calmo: calmo, l0: 0, l1: 0, lf: 1 };
      P.hit = function (ms) { if (!calmo) P.hs = Math.max(P.hs, ms); };
      P.lento = function (ms, f, atraso) { if (!calmo) { P.l0 = P.r + (atraso || 0); P.l1 = P.l0 + ms; P.lf = f; } };   // câmera lenta que volta ao normal suavemente
      P.impacto = function (seq, fx, fy, extra) { let a = P.r; seq.forEach(function (s) { P.imps.push({ tipo: s[0], r0: a, r1: a + s[1], fx: fx, fy: fy, extra: extra, seed: (Math.random() * 1e6) | 0 }); a += s[1]; }); };
      evs.sort(function (a, b) { return a.t - b.t; });
      let pi = 0, ult = performance.now(), mb = 'normal';
      function quadro(agora) {
        if (op.signal?.aborted || op.encerrar?.()) { try { limpar(P); } catch (e) { console.error(e); } cv.remove(); resolve(); return; }   // arena: ação cancelada ou efeitos desligados
        if (op.pausado?.()) { ult = agora; global.requestAnimationFrame(quadro); return; }   // arena: pausa, janela aberta ou aba oculta
        const real = Math.min(0.05, Math.max(0, (agora - ult) / 1000)); ult = agora; P.r += real * 1000;
        let dt = real; if (P.hs > 0) { P.hs -= real * 1000; dt = 0; } else if (P.r >= P.l0 && P.r < P.l1) dt = real * lerp(P.lf, 1, ease((P.r - P.l0) / (P.l1 - P.l0)));
        P.dt = dt; P.t += dt * 1000;
        try { while (pi < evs.length && P.t >= evs[pi].t) evs[pi++].fn(P); } catch (e) { console.error(e); }
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
        P.tremor = Math.max(0, P.tremor - real * 36); P.sx = calmo ? 0 : rnd(-P.tremor, P.tremor); P.sy = calmo ? 0 : rnd(-P.tremor, P.tremor);
        const im = calmo ? null : P.imps.find(function (i) { return P.r >= i.r0 && P.r < i.r1; }); let m = 'normal';
        try {
          if (im) { m = im.tipo === 'inv' ? 'difference' : 'normal'; quadroImpacto(P, im); }
          else { g.save(); g.translate(P.sx, P.sy); desenhar(P); g.restore(); }
        } catch (e) { console.error(e); }
        if (m !== mb) { cv.style.mixBlendMode = m; mb = m; }
        if (P.t < FIM) global.requestAnimationFrame(quadro);
        else { try { limpar(P); } catch (e) { console.error(e); } cv.remove(); resolve(); }
      }
      global.requestAnimationFrame(quadro);
    });
  }
  function clonar(el, r, filtro) {   // cópia da carta para os rastros (imagens-fantasma)
    try {
      const c = el.cloneNode(true); c.removeAttribute('id'); c.querySelectorAll('[id]').forEach(function (n) { n.removeAttribute('id'); });
      Object.assign(c.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: '0', pointerEvents: 'none', zIndex: 99996, filter: filtro, opacity: '0', translate: 'none', scale: 'none', rotate: 'none', transition: 'none' });
      document.body.appendChild(c); return c;
    } catch (e) { return null; }
  }
  const filtroBase = el => { const f = global.getComputedStyle(el).filter; return !f || f === 'none' ? '' : f + ' '; };

  /* ---------------- DASHOW ONLY: DESENHO ---------------- */
  const OLHO = [0.505, 0.352], ESTRELA = [0.715, 0.612];   // onde ficam o olho e a estrela da lua na arte da carta (fração da largura/altura)
  const VIOLETA = '122,40,255', LILAS = '190,140,255', CIANO = '90,220,255', MAGENTA = '255,70,200', LUA = '247,227,161', MENTA = '#7dffb3';
  const centro = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  // Arena GOGHOS: caixa da moldura pintada da carta (sem a faixa de vida), no formato de getBoundingClientRect.
  function caixa(el) {
    const f = global.GoghosCardShape && global.GoghosCardShape.bounds(el);
    if (!f) return el.getBoundingClientRect();
    return { left: f.x, top: f.y, width: f.w, height: f.h, right: f.x + f.w, bottom: f.y + f.h, x: f.x, y: f.y };
  }
  function hexCarta(g, cx, cy, w, h, k) {   // contorno hexagonal da carta (para recortar o brilho de cura)
    if (global.GoghosCardShape) {   // arena: contorno real da moldura; w × h é a caixa da moldura
      const P0 = global.GoghosCardShape.POLY, kk = k || 1;
      if (!false) g.beginPath();
      P0.forEach(function (p, i) { const x = cx + (p[0] - 0.5) * w * kk, y = cy + (p[1] - 0.5) * h * kk; i ? g.lineTo(x, y) : g.moveTo(x, y); });
      g.closePath(); return;
    }
    const hx = w * 0.485 * k, hy = h * 0.5 * k;
    g.beginPath(); g.moveTo(cx, cy - hy); g.lineTo(cx + hx, cy - hy * 0.8); g.lineTo(cx + hx, cy + hy * 0.8); g.lineTo(cx, cy + hy); g.lineTo(cx - hx, cy + hy * 0.8); g.lineTo(cx - hx, cy - hy * 0.8); g.closePath();
  }
  function raioPts(x0, y0, x1, y1, R, jit) {   // linha quebrada de raio
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, n = Math.max(4, Math.round(l / 20)), P = [[x0, y0]];
    for (let i = 1; i < n; i++) { const u = i / n, o = (R() - 0.5) * 2 * jit * (0.25 + Math.sin(Math.PI * u)); P.push([x0 + dx * u + nx * o, y0 + dy * u + ny * o]); }
    P.push([x1, y1]); return P;
  }
  function descarga(g, x0, y0, x1, y1, R, w, jit, cor, a) {   // raio com brilho, núcleo branco e ramos
    const P = raioPts(x0, y0, x1, y1, R, jit), ramos = [], ang0 = Math.atan2(y1 - y0, x1 - x0), tot = Math.hypot(x1 - x0, y1 - y0);
    for (let i = 2; i < P.length - 1; i++) if (R() < 0.32) { const q = P[i], ang = ang0 + (R() < 0.5 ? -1 : 1) * (0.4 + R() * 0.7), l = tot * (0.12 + R() * 0.2); ramos.push(raioPts(q[0], q[1], q[0] + Math.cos(ang) * l, q[1] + Math.sin(ang) * l, R, jit * 0.5)); }
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round'; g.globalAlpha = clamp(a);
    [[P, 1]].concat(ramos.map(r => [r, 0.55])).forEach(function (it) {
      const pts = it[0], k = it[1];
      g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]));
      g.strokeStyle = 'rgba(' + cor + ',.45)'; g.lineWidth = w * 4 * k; g.stroke(); g.strokeStyle = 'rgba(' + cor + ',.9)'; g.lineWidth = w * 1.8 * k; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, w * 0.7 * k); g.stroke();
    });
    g.restore();
  }
  function olhoBrilho(g, x, y, r, a) {   // brilho do olho carregando: núcleo branco, halo violeta, reflexo de lente horizontal e estrela de 4 pontas
    if (a <= 0.01) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a);
    const gr = g.createRadialGradient(x, y, 0, x, y, r * 2.4); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(210,170,255,.85)'); gr.addColorStop(0.55, 'rgba(' + VIOLETA + ',.35)'); gr.addColorStop(1, 'rgba(' + VIOLETA + ',0)');
    g.fillStyle = gr; g.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
    g.save(); g.translate(x, y); g.scale(1, 0.07); const g2 = g.createRadialGradient(0, 0, 0, 0, 0, r * 7); g2.addColorStop(0, 'rgba(255,255,255,.9)'); g2.addColorStop(1, 'rgba(' + LILAS + ',0)'); g.fillStyle = g2; g.fillRect(-r * 7, -r * 7, r * 14, r * 14); g.restore();
    faisca(g, x, y, r * 1.5, '#fff'); g.restore();
  }
  function feixe(g, ex, ey, hx, hy, w, t) {   // o laser: brilho violeta, miolo claro, núcleo branco, franjas ciano/magenta, faíscas correndo e hélice elétrica
    const dx = hx - ex, dy = hy - ey, L = Math.hypot(dx, dy); if (L < 2 || w < 0.5) return;
    const ux = dx / L, uy = dy / L, nx = -uy, ny = ux, n = 36, larg = s => w * (1 + 0.1 * Math.sin(s * L * 0.045 - t * 0.05));
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    [[2.8, 'rgba(' + VIOLETA + ',.3)'], [1.7, 'rgba(140,70,255,.75)'], [0.7, 'rgba(215,180,255,.85)'], [0.26, '#ffffff']].forEach(function (c) {
      g.fillStyle = c[1]; g.beginPath();
      for (let i = 0; i <= n; i++) { const s = i / n, ww = larg(s) * c[0] / 2; i ? g.lineTo(ex + dx * s + nx * ww, ey + dy * s + ny * ww) : g.moveTo(ex + nx * ww, ey + ny * ww); }
      for (let i = n; i >= 0; i--) { const s = i / n, ww = larg(s) * c[0] / 2; g.lineTo(ex + dx * s - nx * ww, ey + dy * s - ny * ww); }
      g.closePath(); g.fill();
    });
    [[CIANO, 1], [MAGENTA, -1]].forEach(function (c) {   // franjas de cor nas bordas (aberração cromática de anime)
      g.strokeStyle = 'rgba(' + c[0] + ',.7)'; g.lineWidth = Math.max(1, w * 0.1); g.beginPath(); g.moveTo(ex + nx * w * 0.62 * c[1], ey + ny * w * 0.62 * c[1]); g.lineTo(hx + nx * w * 0.62 * c[1], hy + ny * w * 0.62 * c[1]); g.stroke();
    });
    g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = Math.max(1.5, w * 0.2); g.setLineDash([L * 0.07, L * 0.16]); g.lineDashOffset = -t * 1.1; g.beginPath(); g.moveTo(ex, ey); g.lineTo(hx, hy); g.stroke(); g.setLineDash([]);   // energia correndo
    for (let h = 0; h < 2; h++) {   // hélice elétrica
      g.strokeStyle = 'rgba(' + (h ? CIANO : '255,255,255') + ',.75)'; g.lineWidth = Math.max(1, w * 0.07); g.beginPath();
      for (let i = 0; i <= n; i++) { const s = i / n, o = Math.sin(s * L * 0.05 - t * 0.03 + h * Math.PI) * w * 0.95; i ? g.lineTo(ex + dx * s + nx * o, ey + dy * s + ny * o) : g.moveTo(ex + nx * o, ey + ny * o); }
      g.stroke();
    }
    g.restore();
  }
  function desenharPops(g, pops, t) {   // onomatopeias, números e rótulos
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i], u = (t - p.t0) / p.life; if (u > 1) { pops.splice(i, 1); continue; } if (u < 0) continue;
      const j = p.jit ? p.jit * (1 - u) : 0; g.globalAlpha = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1;
      texto(g, p.txt, p.x + rnd(-j, j), p.y - p.rise * easeOut(u) + rnd(-j, j), p.tam * Math.max(0.3, pop(clamp(u * 6))), p.rot, p.fill, p.stroke, p.sk); g.globalAlpha = 1;
    }
  }
  function curvaDist(k) { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = (3 + k) * x * 20 * (Math.PI / 180) / (Math.PI + k * Math.abs(x)); } return c; }
  function onda(t, dur, f0, f1, vol, tipo, lp0, lp1) {   // cresce até quase o fim (carga e tensão)
    const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    f.type = 'lowpass'; f.frequency.setValueAtTime(lp0, t); f.frequency.exponentialRampToValueAtTime(lp1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + dur * 0.92); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.02);
  }
  function estrondo(t, f0, dur, vol) { tom(t, 'sine', f0, 28, dur, vol); sopro(t, dur * 0.6, 3000, 150, 0.7, vol * 0.6, 0.05, 'lowpass'); }
  function zumbido(t, dur, vol) {   // zumbido do feixe: serras desafinadas distorcidas com tremolo
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), o3 = ac.createOscillator(), ws = ac.createWaveShaper(), lp = ac.createBiquadFilter(), tr = ac.createGain(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
    o1.type = 'sawtooth'; o2.type = 'sawtooth'; o3.type = 'square';
    o1.frequency.setValueAtTime(110, t); o1.frequency.exponentialRampToValueAtTime(96, t + dur); o2.frequency.setValueAtTime(112.5, t); o2.frequency.exponentialRampToValueAtTime(98, t + dur); o3.frequency.setValueAtTime(220, t); o3.frequency.exponentialRampToValueAtTime(190, t + dur);
    ws.curve = curvaDist(25); lp.type = 'lowpass'; lp.Q.value = 3; lp.frequency.setValueAtTime(1800, t); lp.frequency.exponentialRampToValueAtTime(3200, t + dur * 0.3); lp.frequency.exponentialRampToValueAtTime(900, t + dur);
    tr.gain.value = 0.7; lfo.frequency.value = 26; lg.gain.value = 0.3; lfo.connect(lg); lg.connect(tr.gain);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.03); g.gain.setValueAtTime(vol, t + Math.max(0.05, dur - 0.14)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o1.connect(ws); o2.connect(ws); o3.connect(ws); ws.connect(lp); lp.connect(tr); tr.connect(g); g.connect(bus);
    [o1, o2, o3, lfo].forEach(function (o) { o.start(t); o.stop(t + dur + 0.05); });
  }
  Object.assign(Som, {
    faixa: function (t) { sopro(t, 0.28, 300, 3200, 1.2, 0.3, 0.6); tom(t + 0.22, 'square', 520, 520, 0.05, 0.05); },
    silencio: function (t) { duck(t, 0.08, 0.12); },
    dano: function (t) { tom(t, 'triangle', 330, 150, 0.5, 0.3); sopro(t, 0.35, 1800, 300, 0.8, 0.2, 0.1); },
    // — Lazer Descharge —
    cargaL: function (t, dur) {   // sirene que sobe, zumbido grave, chiado e estalos que aceleram
      onda(t, dur, 90, 2600, 0.2, 'sawtooth', 300, 6000); onda(t, dur, 55, 180, 0.22, 'triangle', 200, 500); sopro(t, dur, 800, 9000, 1.2, 0.18, 0.9);
      for (let k = 0; k < 16; k++) { const u = Math.pow(k / 16, 0.6); tom(t + dur * u, 'square', 2600 + 1400 * u, 2600 + 1400 * u, 0.025, 0.03 + 0.05 * u); }
      fogo(t + dur * 0.3, dur * 0.7, 0.18, 5500);
    },
    dispara: function (t, dur) {
      sopro(t, 0.03, 6500, 6500, 0.5, 0.8, 0.3, 'highpass'); tom(t, 'sawtooth', 3400, 150, 0.28, 0.3, [9000, 400]); tom(t, 'sine', 90, 34, 0.5, 0.8); sopro(t, 0.35, 5000, 800, 0.9, 0.5, 0.05);
      zumbido(t + 0.04, dur, 0.28); fogo(t + 0.05, dur, 0.16, 4200);
    },
    impactoL: function (t) {
      sopro(t, 0.03, 6000, 6000, 0.5, 0.85, 0.3, 'highpass'); estrondo(t, 120, 0.9, 0.95); sopro(t, 0.5, 3000, 200, 0.7, 0.5, 0.05);
      for (let k = 0; k < 7; k++) tom(t + k * 0.045 + rnd(0, 0.03), 'sawtooth', rnd(1800, 3500), rnd(150, 400), 0.1, 0.12, [6000, 500]);
      fogo(t, 1.0, 0.3, 3800);
    },
    fimFeixe: function (t) { tom(t, 'sawtooth', 900, 60, 0.45, 0.18, [3000, 200]); sopro(t, 0.4, 4000, 300, 1, 0.25, 0.05); },
    // — Regeneração e Troca —
    luaSobe: function (t) { onda(t, 0.9, 260, 780, 0.1, 'sine', 800, 4000); sopro(t, 0.9, 3000, 9000, 1.5, 0.07, 0.8); cristal(t + 0.45, 1568, 0.07, 1.4); },
    estrelaLua: function (t) { cristal(t, 1318, 0.12, 1.2); cristal(t + 0.06, 1976, 0.08, 1.0); },
    cura: function (t) { [784, 988, 1175, 1568, 1976].forEach(function (f, i) { cristal(t + i * 0.09, f, 0.13, 1.2); }); tom(t, 'sine', 196, 196, 0.9, 0.12); sopro(t, 0.6, 2000, 9000, 2, 0.1, 0.6); },
    brilho: function (t) { cristal(t, 2400 + rnd(0, 1500), 0.04, 0.5); },
    troca: function (t) { sopro(t, 0.55, 300, 4500, 1.6, 0.3, 0.5); tom(t, 'triangle', 400, 1200, 0.5, 0.08, [1500, 5000]); },
    clarao: function (t) { for (let k = 0; k < 5; k++) cristal(t + k * 0.03, 1500 + rnd(0, 3000), 0.1, 0.6); tom(t, 'sine', 180, 60, 0.4, 0.5); sopro(t, 0.2, 5000, 1200, 1, 0.2, 0.1); },
    pouso: function (t) { tom(t, 'sine', 120, 50, 0.2, 0.5); sopro(t, 0.12, 900, 200, 0.7, 0.25, 0.1, 'lowpass'); cristal(t + 0.02, 1760, 0.06, 0.6); }
  });

  /* ---------------- ATAQUE: LAZER DESCHARGE ---------------- */
  function lazerDescharge(origem, alvo, op) {
    op = Object.assign({ som: true, volume: 0.8, titulo: true }, op);
    if (!origem || !alvo) return Promise.resolve(null);
    const calmo = op.calmo != null ? !!op.calmo : calmoSistema, dano = op.dano != null ? op.dano : 150, snd = sonoriza(op), nP = calmo ? 0.5 : 1;
    const ro = caixa(origem), rt = caixa(alvo), W = global.innerWidth, H = global.innerHeight, S = centro(ro), T = centro(rt);
    const dx = T.x - S.x, dy = T.y - S.y, dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist;
    const esc = clamp(Math.sqrt(rt.width * rt.height) / 260, 0.5, 1.6), eb = clamp(esc, 0.8, 1.4), extT = Math.abs(ux) * rt.width / 2 + Math.abs(uy) * rt.height / 2;
    const E0 = { x: ro.left + OLHO[0] * ro.width, y: ro.top + OLHO[1] * ro.height }, I = { x: T.x - ux * extT * 0.2, y: T.y - uy * extT * 0.2 };   // olho e ponto de impacto
    const T_SIL = 1100, T_FIRE = 1190, T_IMP = T_FIRE + 100, T_END = T_FIRE + 760, T_DMG = T_IMP + 170, FIM = T_END + 950;
    const bfO = filtroBase(origem), bfA = filtroBase(alvo), pos0 = origem.style.position, z0 = origem.style.zIndex, fO0 = origem.style.filter, fA0 = alvo.style.filter;
    if (global.getComputedStyle(origem).position === 'static') origem.style.position = 'relative'; origem.style.zIndex = 99997;
    let L = [], aneis = [], pops = [], arcos = [], kb = 0, flash = 0, flashT = 0, tImp = null, gArT = 0, gHold = 0, Ecur = { x: E0.x, y: E0.y }, fumaca = false;

    const extra = function (g, tipo) {   // o que aparece dentro dos quadros de impacto
      const pos = tipo === 'pos', cc = pos ? '#08030f' : '#fff';
      g.fillStyle = pos ? 'rgb(' + VIOLETA + ')' : '#fff'; estrelaImpacto(g, I.x, I.y, 120 * esc, 14, 0.2, 5); g.fill();
      g.strokeStyle = cc; g.lineCap = 'round'; g.lineWidth = 46 * esc; g.beginPath(); g.moveTo(Ecur.x, Ecur.y); g.lineTo(I.x, I.y); g.stroke();
      g.lineWidth = 8 * esc; g.beginPath(); g.moveTo(Ecur.x - (I.x - Ecur.x) * 0.3, Ecur.y - (I.y - Ecur.y) * 0.3); g.lineTo(I.x + (I.x - Ecur.x) * 0.3, I.y + (I.y - Ecur.y) * 0.3); g.stroke();
    };
    const ev = [
      { t: 0, fn: () => snd('cargaL', (T_SIL - 60) / 1000) },
      { t: 200, fn: () => { if (op.titulo !== false) snd('faixa'); } },
      { t: T_SIL, fn: () => snd('silencio') },
      { t: T_FIRE, fn: P => {
        snd('dispara', (T_END - T_FIRE + 150) / 1000); kb = 22 * esc; flash = 1; P.tremor = 8;
        anel(aneis, Ecur.x, Ecur.y, 620 * esc, '#fff', 5 * esc, 0.9); anel(aneis, Ecur.x, Ecur.y, 380 * esc, 'rgb(' + LILAS + ')', 4 * esc, 0.9, 4);
        for (let i = 0; i < 22 * nP; i++) { const a = rnd(0, PI2), v = rnd(200, 800) * esc; pt(L, { f: 'risco', cor: i % 2 ? '#fff' : 'rgb(' + LILAS + ')', x: Ecur.x, y: Ecur.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 2.4, s: 2.4 * esc, life: rnd(200, 400), len: 0.05 }); }
      } },
      { t: T_IMP, fn: P => {
        snd('impactoL'); P.hit(140); P.impacto([['pos', 40], ['neg', 40], ['inv', 45]], I.x, I.y, extra); P.tremor = 16; flashT = 1; tImp = P.t;
        anel(aneis, I.x, I.y, 1000 * esc, '#fff', 8 * esc, 1); anel(aneis, I.x, I.y, 620 * esc, 'rgb(' + LILAS + ')', 6 * esc, 0.9, 4); anel(aneis, I.x, I.y, 380 * esc, 'rgb(' + CIANO + ')', 4 * esc, 0.8, 4);
        for (let i = 0; i < 9; i++) { const a = rnd(0, PI2), l = rnd(0.3, 0.8) * Math.max(rt.width, rt.height); arcos.push({ x0: I.x, y0: I.y, x1: I.x + Math.cos(a) * l, y1: I.y + Math.sin(a) * l, seed: (Math.random() * 1e6) | 0, t0: P.t, life: 160, w: 2.2 * esc, jit: 18 * esc, cor: i % 3 ? VIOLETA : CIANO }); }
        for (let i = 0; i < 50 * nP; i++) { const a = rnd(0, PI2), v = rnd(300, 1300) * esc; pt(L, { f: 'risco', cor: i % 3 ? '#fff' : 'rgb(' + LILAS + ')', x: I.x, y: I.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 2.2, s: 2.6 * esc, life: rnd(260, 520), len: 0.04 }); }
        for (let i = 0; i < 10 * nP; i++) pt(L, { f: 'faisca', cor: i % 2 ? '#fff' : 'rgb(' + CIANO + ')', x: I.x + rnd(-40, 40) * esc, y: I.y + rnd(-40, 40) * esc, vx: rnd(-120, 120), vy: rnd(-120, 120), atr: 2.5, s: rnd(8, 20) * esc, fim: 0.2, life: rnd(300, 600) });
        pops.push({ t0: P.t, x: I.x - uy * 70 * esc, y: I.y + ux * 70 * esc - 30 * esc, txt: 'ZZZAP!', tam: 60 * esc, rot: -0.12, fill: '#f1e6ff', stroke: '#3b0aa8', life: 700, rise: 0, sk: -0.15, jit: calmo ? 0 : 5 });
      } },
      { t: T_DMG, fn: P => {
        snd('dano'); pops.push({ t0: P.t, x: T.x, y: T.y - rt.height * 0.2, txt: '-' + dano, tam: 58 * esc, rot: 0, fill: '#fff', stroke: '#4a12c4', life: 1300, rise: 46 * esc });
        if (op.onImpacto) { try { op.onImpacto({ dano: dano }); } catch (x) { console.error(x); } }
      } },
      { t: T_END, fn: P => {
        snd('fimFeixe'); fumaca = true; anel(aneis, I.x, I.y, 520 * esc, 'rgb(' + LILAS + ')', 5 * esc, 0.8, 6);
        for (let i = 0; i < 12; i++) pt(L, { f: 'fumaca', add: false, cor: 'rgba(40,12,80,A)', x: I.x + rnd(-24, 24) * esc, y: I.y + rnd(-18, 18) * esc, vx: rnd(-40, 40) * esc, vy: -rnd(40, 110) * esc, atr: 1.2, s: rnd(10, 22) * esc, fim: 2, life: rnd(700, 1200) });
      } }
    ];

    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, tau = t - T_IMP, hold = t >= T_IMP && t < T_END, ch = ease(clamp((t - 150) / (T_SIL - 150))), fim = 1 - ease(clamp((t - T_END) / 240));
      kb *= Math.exp(-dt * 8); flash = Math.max(0, flash - dt * 4); flashT = Math.max(0, flashT - dt * 3.5);
      // quem atira: junta força, treme, recua com o disparo
      const jo = (t < T_FIRE ? (ch > 0.1 ? 0.6 + 2 * ch : 0) : hold ? 1.4 : 0) * (calmo ? 0 : 1), jx = rnd(-jo, jo) * esc, jy = rnd(-jo, jo) * esc;
      const ox = -ux * kb + jx, oy = -uy * kb + jy, sc = 1 + 0.05 * ch * (t < T_FIRE ? 1 : 1 - ease(clamp((t - T_FIRE) / 300))), gl = ch * (t < T_END ? 1 : 1 - ease(clamp((t - T_END) / 500)));
      origem.style.translate = ox + 'px ' + oy + 'px'; origem.style.scale = String(sc);
      origem.style.filter = gl > 0.02 ? bfO + 'drop-shadow(0 0 ' + (4 + 16 * gl).toFixed(1) + 'px rgba(' + VIOLETA + ',' + (0.35 + 0.55 * gl).toFixed(2) + '))' : fO0;
      const E = { x: S.x + (E0.x - S.x) * sc + ox, y: S.y + (E0.y - S.y) * sc + oy }; Ecur = E;
      // quem apanha: empurrado, treme, pisca em energia
      const push = t < T_IMP ? 0 : t < T_END ? 26 * esc * (1 - Math.exp(-tau / 60)) : 26 * esc * Math.exp(-(t - T_END) / 260), js = (hold && !calmo) ? 3.2 * esc : 0, tx = ux * push + rnd(-js, js), ty = uy * push + rnd(-js, js);
      alvo.style.translate = tx + 'px ' + ty + 'px'; alvo.style.rotate = ((hold && !calmo) ? rnd(-2.5, 2.5) : 0).toFixed(2) + 'deg';
      let fa = fA0;
      if (t >= T_IMP && t < T_END + 150) {
        if (calmo) fa = bfA + 'drop-shadow(0 0 12px rgba(' + VIOLETA + ',.9)) brightness(1.2)';
        else { const r = sr(((t / 45) | 0) + 7)(); fa = r < 0.3 && t < T_IMP + 260 ? bfA + 'invert(1) hue-rotate(200deg)' : r < 0.6 ? bfA + 'brightness(1.6) saturate(.5)' : bfA + 'drop-shadow(0 0 12px rgba(' + VIOLETA + ',.9)) brightness(1.15)'; }
      } else if (flashT > 0.02) fa = bfA + 'brightness(' + (1 + flashT * 0.8).toFixed(2) + ')';
      alvo.style.filter = fa;

      // penumbra com holofotes e borda violeta
      const esq = ease(clamp(t / 500)) * (t < T_END ? 1 : 1 - ease(clamp((t - T_END) / 700))) * 0.72;
      escurecer(g, W, H, esq, [{ x: S.x + ox, y: S.y + oy, rx: ro.width * 0.85, ry: ro.height * 0.8 }, { x: T.x + tx, y: T.y + ty, rx: rt.width * 0.85, ry: rt.height * 0.8 }]);
      vinheta(g, W, H, (S.x + T.x) / 2, (S.y + T.y) / 2, Math.max(dist, 200) * 0.7, Math.hypot(W, H) * 0.62, VIOLETA, (0.15 + 0.3 * ch) * (t < T_END ? ease(clamp(t / 500)) : 1 - ease(clamp((t - T_END) / 700))));

      // carga: anéis que fecham no olho, energia entrando e faíscas no rosto
      if (t > 150 && t < T_FIRE) {
        g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgb(' + LILAS + ')'; g.lineWidth = 2 * esc;
        for (let k = 0; k < 3; k++) { const ph = (((t - 150 + k * 330) % 990) + 990) % 990 / 990; g.globalAlpha = (0.1 + 0.7 * ph) * ch; g.beginPath(); g.arc(E.x, E.y, lerp(170 * esc, 10 * esc, Math.pow(ph, 1.6)), 0, PI2); g.stroke(); }
        g.restore();
      }
      if (dt > 0 && t > 100 && t < T_SIL + 60) {
        let n = (1 + 3 * ch) * nP; n = Math.floor(n) + (Math.random() < n - Math.floor(n) ? 1 : 0);
        for (let i = 0; i < n; i++) { const a = rnd(0, PI2), d = rnd(70, 200) * esc, life = rnd(260, 420); pt(L, { f: 'risco', cor: i % 2 ? '#fff' : 'rgb(' + LILAS + ')', x: E.x + Math.cos(a) * d, y: E.y + Math.sin(a) * d, vx: -Math.cos(a) * d / (life / 1000), vy: -Math.sin(a) * d / (life / 1000), s: 2 * esc, life: life, len: 0.07 }); }
      }
      if (dt > 0 && t > 200 && t < T_FIRE && t - gArT > lerp(110, 35, ch)) { gArT = t; const a = rnd(0, PI2), l = rnd(40, 110) * esc * (1 + ch); arcos.push({ x0: E.x, y0: E.y, x1: E.x + Math.cos(a) * l, y1: E.y + Math.sin(a) * l, seed: (Math.random() * 1e6) | 0, t0: t, life: 90, w: 1.1 * esc, jit: 8 * esc, cor: CIANO }); }
      if (dt > 0 && hold && t - gHold > 50) {   // descarga contínua no alvo enquanto o feixe dura
        gHold = t; for (let i = 0; i < 4 * nP; i++) { const a = rnd(0, PI2), l = rnd(0.25, 0.8) * Math.max(rt.width, rt.height) * 0.55; arcos.push({ x0: I.x, y0: I.y, x1: I.x + Math.cos(a) * l, y1: I.y + Math.sin(a) * l, seed: (Math.random() * 1e6) | 0, t0: t, life: 120, w: 1.7 * esc, jit: 14 * esc, cor: i % 2 ? VIOLETA : CIANO }); }
      }
      olhoBrilho(g, E.x, E.y, (7 * (0.4 + 1.4 * ch) + (t >= T_FIRE ? 10 * (1 + 0.3 * Math.sin(t * 0.08)) : 0)) * esc, t < T_FIRE ? ch * 1.2 : fim);

      // marca de queimado no alvo
      if (t > T_IMP) { const al = 0.45 * (1 - ease(clamp((t - T_END) / 900))); if (al > 0.01) { g.save(); g.beginPath(); g.rect(rt.left + tx, rt.top + ty, rt.width, rt.height); g.clip(); const gr = g.createRadialGradient(I.x + tx, I.y + ty, 0, I.x + tx, I.y + ty, 80 * esc); gr.addColorStop(0, 'rgba(10,0,20,' + al.toFixed(3) + ')'); gr.addColorStop(1, 'rgba(10,0,20,0)'); g.fillStyle = gr; g.fillRect(rt.left + tx, rt.top + ty, rt.width, rt.height); g.restore(); } }

      // o feixe
      if (t >= T_FIRE && t < T_END + 240) {
        const prog = easeOut(clamp((t - T_FIRE) / (T_IMP - T_FIRE))), H1 = { x: E.x + (I.x - E.x) * prog, y: E.y + (I.y - E.y) * prog };
        const wB = 48 * esc * easeOut(clamp((t - T_FIRE) / 80)) * fim * (1 + 0.07 * Math.sin(t * 0.06));
        feixe(g, E.x, E.y, H1.x, H1.y, wB, t);
        if (hold) { g.globalAlpha = 0.28 * fim; linhasVel(g, I.x, I.y, W, H, 36, Math.min(W, H) * 0.12, 'rgba(235,215,255,.9)', ((t / 55) | 0) + 11, 1); g.globalAlpha = 1;
          const R1 = (110 + 12 * Math.sin(t * 0.07)) * esc * fim, gr = g.createRadialGradient(I.x, I.y, 0, I.x, I.y, R1); gr.addColorStop(0, 'rgba(255,255,255,.8)'); gr.addColorStop(0.4, 'rgba(' + LILAS + ',.6)'); gr.addColorStop(1, 'rgba(' + VIOLETA + ',0)');
          g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(I.x - R1, I.y - R1, R1 * 2, R1 * 2); g.rotate(0); faisca(g, I.x, I.y, R1 * 0.9, '#fff'); g.restore();
          if (dt > 0) for (let i = 0; i < 3 * nP; i++) { const a = rnd(0, PI2), v = rnd(300, 1100) * esc; pt(L, { f: 'risco', cor: i % 2 ? '#fff' : 'rgb(' + LILAS + ')', x: I.x, y: I.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 2.2, s: 2.2 * esc, life: rnd(200, 400), len: 0.04 }); }
        }
      }
      for (let i = arcos.length - 1; i >= 0; i--) { const a = arcos[i], age = t - a.t0; if (age > a.life || age < 0) { if (age > a.life) arcos.splice(i, 1); continue; } descarga(g, a.x0, a.y0, a.x1, a.y1, sr(a.seed + ((age / 38) | 0)), a.w, a.jit, a.cor, 1 - age / a.life); }
      if (flash > 0.02) { g.save(); g.globalCompositeOperation = 'lighter'; const al = flash * 0.35 * (calmo ? 0.5 : 1), gr = g.createRadialGradient(E.x, E.y, 0, E.x, E.y, 260 * esc); gr.addColorStop(0, 'rgba(255,255,255,' + al.toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + VIOLETA + ',0)'); g.fillStyle = gr; g.fillRect(E.x - 260 * esc, E.y - 260 * esc, 520 * esc, 520 * esc); g.restore(); }
      passoPt(L, dt); desenharPt(g, L); passoAneis(g, aneis, dt); desenharPops(g, pops, t);
      if (op.titulo !== false && t > 200 && t < 1150) {   // nome do ataque
        const bw = clamp(dist * 0.9 + 200, 320, W * 0.92) * eb, bh = 58 * eb;
        faixa(g, clamp((S.x + T.x) / 2, bw / 2, W - bw / 2), Math.max(bh * 0.8, Math.min(ro.top, rt.top) - 28 * eb), Math.min(bw, W * 0.94), bh, 'LAZER DESCHARGE', 'DESCARGA DE LASER', (t - 200) / 260, (t - 900) / 240);
      }
    }
    function limpar() {
      origem.style.translate = ''; origem.style.scale = ''; origem.style.filter = fO0; origem.style.zIndex = z0; origem.style.position = pos0;
      alvo.style.translate = ''; alvo.style.rotate = ''; alvo.style.filter = fA0;
      if (op.onFim) { try { op.onFim(); } catch (x) { console.error(x); } }
    }
    return rodar(FIM, ev, desenhar, limpar, calmo, op).then(() => ({ dano: dano }));
  }
  Efeitos.lazerDescharge = lazerDescharge;

  /* ---------------- HABILIDADE: REGENERAÇÃO ---------------- */
  function regeneracao(carta, op) {
    op = Object.assign({ som: true, volume: 0.8, titulo: true, hp: 5 }, op);
    if (!carta) return Promise.resolve(null);
    const calmo = op.calmo != null ? !!op.calmo : calmoSistema, hp = op.hp, snd = sonoriza(op), nP = calmo ? 0.5 : 1;
    const rc = caixa(carta), W = global.innerWidth, H = global.innerHeight, C = centro(rc), w = rc.width, h = rc.height, esc = clamp(Math.sqrt(w * h) / 260, 0.5, 1.6), eb = clamp(esc, 0.8, 1.4);
    const S = { x: rc.left + ESTRELA[0] * w, y: rc.top + ESTRELA[1] * h }, Rm = w * 0.42, M0 = { x: C.x, y: Math.max(Rm * 1.15 + 6, rc.top - h * 0.1) };
    const T_EST = 200, T_CURA = 1050, T_FIM_LUA = 1900, FIM = 2700;
    const bf = filtroBase(carta), f0 = carta.style.filter;
    let L = [], aneis = [], pops = [], flash = 0, gAn = 0, gBr = 0;
    const cores = ['#7dffb3', '#f7e3a1', '#cdb8ff', '#f7e3a1'];
    const ev = [
      { t: 0, fn: () => snd('luaSobe') },
      { t: T_EST, fn: P => { snd('estrelaLua'); anel(aneis, S.x, S.y, 260 * esc, 'rgb(' + LUA + ')', 4 * esc, 0.9, 6); for (let i = 0; i < 8 * nP; i++) pt(L, { f: 'faisca', cor: '#fff', x: S.x + rnd(-30, 30) * esc, y: S.y + rnd(-30, 30) * esc, vx: rnd(-60, 60), vy: -rnd(20, 90), atr: 1.5, s: rnd(6, 14) * esc, fim: 0.2, life: rnd(500, 900) }); } },
      { t: T_CURA, fn: P => {
        snd('cura'); flash = 1; anel(aneis, S.x, S.y, 560 * esc, '#fff', 6 * esc, 0.9, 6); anel(aneis, S.x, S.y, 380 * esc, MENTA, 5 * esc, 0.9, 6);
        for (let i = 0; i < 40 * nP; i++) { const a = rnd(0, PI2), v = rnd(100, 520) * esc; pt(L, { f: i % 3 ? 'faisca' : 'mais', cor: cores[i % 4], x: S.x, y: S.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60 * esc, atr: 2, s: rnd(5, 13) * esc, fim: 0.2, life: rnd(600, 1200) }); }
        pops.push({ t0: P.t, x: S.x, y: S.y - h * 0.1, txt: '+' + hp, tam: 66 * esc, rot: 0, fill: '#e6fff0', stroke: '#1d6a47', life: 1400, rise: 72 * esc });
        if (op.onCura) { try { op.onCura({ hp: hp }); } catch (x) { console.error(x); } }
      } }
    ];
    for (let i = 0; i < 9; i++) ev.push({ t: 450 + i * 150 + rnd(0, 80), fn: () => snd('brilho') });

    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt;
      flash = Math.max(0, flash - dt * 3);
      const aM = ease(clamp(t / 600)) * (1 - ease(clamp((t - T_FIM_LUA) / 700))), aE = ease(clamp((t - T_EST) / 400)) * (1 - ease(clamp((t - T_FIM_LUA) / 600))), fimG = 1 - ease(clamp((t - (FIM - 600)) / 600));
      const gl = Math.min(1, aM * 1.2) * fimG, respira = 1 + (calmo ? 0 : 0.018 * Math.sin(t / 220));
      carta.style.scale = String(respira); carta.style.filter = (gl > 0.02 || flash > 0.02) ? bf + 'drop-shadow(0 0 ' + (4 + 14 * gl).toFixed(1) + 'px rgba(' + LUA + ',' + (0.3 + 0.5 * gl).toFixed(2) + '))' + (flash > 0.02 ? ' brightness(' + (1 + flash * 0.35).toFixed(2) + ')' : '') : f0;
      escurecer(g, W, H, 0.42 * aM, [{ x: C.x, y: C.y, rx: w * 0.9, ry: h * 0.8 }]);
      vinheta(g, W, H, C.x, C.y, Math.max(w, h) * 0.8, Math.hypot(W, H) * 0.6, '110,90,200', 0.22 * aM);
      // a lua sobe sobre a carta e derrama luz
      const M = { x: M0.x, y: M0.y - 14 * easeOut(clamp(t / 700)) + (calmo ? 0 : 4 * Math.sin(t / 400)) };
      if (aM > 0.01) {
        g.save(); g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 4; i++) {   // feixes de luar
          const fx = C.x + (i - 1.5) * w * 0.3, a = aM * 0.16 * (0.7 + 0.3 * Math.sin(t / 300 + i * 1.7)), gr = g.createLinearGradient(M.x, M.y, fx, rc.bottom);
          gr.addColorStop(0, 'rgba(' + LUA + ',' + a.toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + LUA + ',0)'); g.fillStyle = gr;
          g.beginPath(); g.moveTo(M.x - Rm * 0.18, M.y + Rm * 0.2); g.lineTo(M.x + Rm * 0.18, M.y + Rm * 0.2); g.lineTo(fx + w * 0.17, rc.bottom + h * 0.05); g.lineTo(fx - w * 0.17, rc.bottom + h * 0.05); g.closePath(); g.fill();
        }
        const hg = g.createRadialGradient(M.x, M.y, 0, M.x, M.y, Rm * 2.3); hg.addColorStop(0, 'rgba(' + LUA + ',' + (0.5 * aM).toFixed(3) + ')'); hg.addColorStop(0.5, 'rgba(205,184,255,' + (0.2 * aM).toFixed(3) + ')'); hg.addColorStop(1, 'rgba(205,184,255,0)'); g.fillStyle = hg; g.fillRect(M.x - Rm * 2.3, M.y - Rm * 2.3, Rm * 4.6, Rm * 4.6);
        g.restore();
        crescente(g, M.x, M.y, 0.35, 1.3, Rm, Rm * 0.42, aM, LUA);
      }
      // a estrela da lua acende
      if (aE > 0.01) {
        olhoBrilho(g, S.x, S.y, w * 0.07 * (0.8 + 0.2 * Math.sin(t / 160)), aE * 0.8);
        if (dt > 0 && t - gAn > 480) { gAn = t; anel(aneis, S.x, S.y, 200 * esc, 'rgb(' + LUA + ')', 3 * esc, 0.6, w * 0.08); }
      }
      // onda de cura que sobe pela carta
      const u = clamp((t - 500) / 800);
      if (u > 0 && u < 1) {
        const y = rc.bottom - u * (h + h * 0.22) + h * 0.05, bh = h * 0.22, gr = g.createLinearGradient(0, y - bh, 0, y + bh);
        gr.addColorStop(0, 'rgba(125,255,179,0)'); gr.addColorStop(0.5, 'rgba(160,255,200,' + (0.55 * Math.sin(Math.PI * u)).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(125,255,179,0)');
        g.save(); g.globalCompositeOperation = 'lighter'; hexCarta(g, C.x, C.y, w, h, 1); g.clip(); g.fillStyle = gr; g.fillRect(rc.left - 4, y - bh, w + 8, bh * 2); g.restore();
      }
      // partículas de cura: pontos, brilhos, cruzes e luas pequenas subindo
      if (dt > 0 && t > 500 && t < 1750) {
        let n = 26 * dt * nP; n = Math.floor(n) + (Math.random() < n - Math.floor(n) ? 1 : 0);
        for (let i = 0; i < n; i++) {
          const q = Math.random(), f = q < 0.32 ? 'mais' : q < 0.7 ? 'ponto' : q < 0.88 ? 'faisca' : 'lua', cor = cores[(Math.random() * 4) | 0];
          pt(L, { f: f, cor: cor, x: rc.left + rnd(0.08, 0.92) * w, y: rc.top + rnd(0.55, 1.0) * h, vx: rnd(-14, 14) * esc, vy: -rnd(40, 120) * esc, ay: -10, atr: 0.3, s: (f === 'lua' ? rnd(5, 9) : f === 'ponto' ? rnd(1.5, 3) : rnd(4, 9)) * esc, fim: 0.3, rot: rnd(0, PI2), vr: rnd(-2, 2), life: rnd(900, 1700) });
        }
      }
      passoPt(L, dt); desenharPt(g, L); passoAneis(g, aneis, dt); desenharPops(g, pops, t);
      if (op.titulo !== false && t > 150 && t < 1500) {   // nome da habilidade
        const bw = clamp(w * 1.7, 320, W * 0.92) * eb / 1.0, bh = 58 * eb;
        faixa(g, clamp(C.x, bw / 2, W - bw / 2), Math.max(bh * 0.8, rc.top - 28 * eb), Math.min(bw, W * 0.94), bh, 'REGENERAÇÃO', op.sub != null ? op.sub : '+' + hp + ' DE VIDA', (t - 150) / 260, (t - 1250) / 240);
      }
    }
    function limpar() { carta.style.scale = ''; carta.style.filter = f0; if (op.onFim) { try { op.onFim(); } catch (x) { console.error(x); } } }
    return rodar(FIM, ev, desenhar, limpar, calmo, op).then(() => ({ hp: hp }));
  }
  Efeitos.regeneracao = regeneracao;

  /* ---------------- TROCA: SEGUNDA VERSÃO ---------------- */
  function trocaDashow(a, b, op) {   // a sai, b entra: as duas cartas trocam de lugar em arcos de luar
    op = Object.assign({ som: true, volume: 0.8, titulo: true, manter: true }, op);
    if (!a || !b) return Promise.resolve(null);
    const calmo = op.calmo != null ? !!op.calmo : calmoSistema, snd = sonoriza(op), nP = calmo ? 0.5 : 1;
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(), W = global.innerWidth, A = centro(ra), B = centro(rb), dx = B.x - A.x, dy = B.y - A.y, dist = Math.hypot(dx, dy) || 1, nx = -dy / dist, ny = dx / dist;
    const esc = clamp(Math.sqrt(ra.width * ra.height) / 260, 0.5, 1.6), eb = clamp(esc, 0.8, 1.4), arco = Math.max(clamp(dist * 0.45, 50 * esc, 170 * esc), Math.min(ra.width, rb.width) * 0.5);
    const T0 = 250, T1 = 1000, TM = (T0 + T1) / 2, FIM = T1 + 900, Mx = (A.x + B.x) / 2, My = (A.y + B.y) / 2;
    const bfa = filtroBase(a), bfb = filtroBase(b), fa0 = a.style.filter, fb0 = b.style.filter, pa0 = a.style.position, pb0 = b.style.position, za0 = a.style.zIndex, zb0 = b.style.zIndex;
    if (global.getComputedStyle(a).position === 'static') a.style.position = 'relative'; if (global.getComputedStyle(b).position === 'static') b.style.position = 'relative'; a.style.zIndex = 99997; b.style.zIndex = 99997;
    let L = [], aneis = [], fant = [], pops = [], rastroA = [], rastroB = [], gT = -999, flash = 0, meio = false, banner = false;
    const pa = u => ({ x: dx * u + nx * arco * Math.sin(Math.PI * u), y: dy * u + ny * arco * Math.sin(Math.PI * u) }), pb = u => ({ x: -dx * u - nx * arco * Math.sin(Math.PI * u), y: -dy * u - ny * arco * Math.sin(Math.PI * u) });
    const ev = [
      { t: 0, fn: () => snd('luaSobe') },
      { t: T0, fn: () => snd('troca') },
      { t: TM, fn: P => {
        snd('clarao'); flash = 1; P.tremor = calmo ? 0 : 6; anel(aneis, Mx, My, 700 * esc, '#fff', 6 * esc, 1); anel(aneis, Mx, My, 420 * esc, 'rgb(' + LUA + ')', 5 * esc, 0.9, 4);
        for (let i = 0; i < 36 * nP; i++) { const an = rnd(0, PI2), v = rnd(200, 900) * esc; pt(L, { f: i % 2 ? 'risco' : 'faisca', cor: i % 3 ? '#fff' : 'rgb(' + LUA + ')', x: Mx, y: My, vx: Math.cos(an) * v, vy: Math.sin(an) * v, atr: 2.2, s: i % 2 ? 2.4 * esc : rnd(8, 16) * esc, fim: 0.2, life: rnd(300, 700), len: 0.04 }); }
        if (op.onTroca) { try { op.onTroca(); } catch (x) { console.error(x); } }
      } },
      { t: T1, fn: () => { snd('pouso'); banner = true; if (op.titulo !== false) snd('faixa'); [[A, rb], [B, ra]].forEach(function (c) { anel(aneis, c[0].x, c[0].y, 360 * esc, 'rgb(' + LUA + ')', 4 * esc, 0.8, 8); for (let i = 0; i < 12 * nP; i++) pt(L, { f: i % 2 ? 'faisca' : 'ponto', cor: i % 2 ? '#fff' : 'rgb(' + LILAS + ')', x: c[0].x + rnd(-0.4, 0.4) * c[1].width, y: c[0].y + rnd(0.2, 0.5) * c[1].height, vx: rnd(-60, 60), vy: -rnd(30, 120), atr: 1.2, s: i % 2 ? rnd(5, 10) * esc : rnd(1.5, 3) * esc, fim: 0.2, life: rnd(500, 900) }); }); } }
    ];
    function rastro(g, lst, cor) {   // faixa de luar que acompanha a carta
      for (let i = 1; i < lst.length; i++) { const k = i / lst.length; g.strokeStyle = 'rgba(' + cor + ',' + (0.55 * k).toFixed(3) + ')'; g.lineWidth = (2 + 16 * k) * esc; g.lineCap = 'round'; g.beginPath(); g.moveTo(lst[i - 1].x, lst[i - 1].y); g.lineTo(lst[i].x, lst[i].y); g.stroke(); }
    }
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, u = ease(clamp((t - T0) / (T1 - T0))), s = Math.sin(Math.PI * u), pA = pa(u), pB = pb(u);
      flash = Math.max(0, flash - dt * 3.5);
      const gl = s * 0.9 + 0.2 * ease(clamp(t / 250)) * (1 - ease(clamp((t - T1) / 500)));
      [[a, bfa, fa0, pA, 1], [b, bfb, fb0, pB, -1]].forEach(function (c) {
        c[0].style.translate = c[3].x + 'px ' + c[3].y + 'px'; c[0].style.scale = String(1 + 0.12 * s); c[0].style.rotate = (c[4] * 7 * Math.sin(2 * Math.PI * u) * (calmo ? 0.4 : 1)).toFixed(2) + 'deg';
        c[0].style.filter = gl > 0.02 ? c[1] + 'drop-shadow(0 0 ' + (4 + 14 * gl).toFixed(1) + 'px rgba(' + LILAS + ',' + (0.35 + 0.5 * gl).toFixed(2) + '))' : c[2];
      });
      escurecer(g, W, global.innerHeight, 0.4 * ease(clamp(t / 300)) * (1 - ease(clamp((t - T1) / 600))), [{ x: A.x + pA.x, y: A.y + pA.y, rx: ra.width * 0.85, ry: ra.height * 0.8 }, { x: B.x + pB.x, y: B.y + pB.y, rx: rb.width * 0.85, ry: rb.height * 0.8 }]);
      if (t >= T0 && t < T1 + 150 && dt > 0) { rastroA.push({ x: A.x + pA.x, y: A.y + pA.y }); rastroB.push({ x: B.x + pB.x, y: B.y + pB.y }); if (rastroA.length > 16) { rastroA.shift(); rastroB.shift(); } }
      else if (rastroA.length && dt > 0) { rastroA.shift(); rastroB.shift(); }
      g.save(); g.globalCompositeOperation = 'lighter'; rastro(g, rastroA, LUA); rastro(g, rastroB, LILAS); g.restore();
      if (t >= T0 && t < T1 && t - gT > 45) { gT = t; [[a, ra, pA, 'sepia(1) saturate(2) hue-rotate(10deg) brightness(1.2)'], [b, rb, pB, 'brightness(1.4) saturate(.4) drop-shadow(0 0 8px rgba(' + LILAS + ',.9))']].forEach(function (c) { const el = clonar(c[0], c[1], c[3]); if (el) fant.push({ el: el, t0: t, x: c[2].x, y: c[2].y }); }); }
      for (let i = fant.length - 1; i >= 0; i--) { const f = fant[i], q = (t - f.t0) / 280; if (q >= 1) { f.el.remove(); fant.splice(i, 1); } else { f.el.style.translate = f.x + 'px ' + f.y + 'px'; f.el.style.opacity = (0.4 * (1 - q)).toFixed(2); } }
      if (flash > 0.02) { g.save(); g.globalCompositeOperation = 'lighter'; const al = flash * 0.55 * (calmo ? 0.5 : 1), gr = g.createRadialGradient(Mx, My, 0, Mx, My, 360 * esc); gr.addColorStop(0, 'rgba(255,255,255,' + al.toFixed(3) + ')'); gr.addColorStop(0.4, 'rgba(' + LUA + ',' + (al * 0.5).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + LILAS + ',0)'); g.fillStyle = gr; g.fillRect(Mx - 360 * esc, My - 360 * esc, 720 * esc, 720 * esc); faisca(g, Mx, My, 150 * esc * flash, 'rgba(255,255,255,' + Math.min(1, flash * 1.3).toFixed(2) + ')'); g.restore(); }
      passoPt(L, dt); desenharPt(g, L); passoAneis(g, aneis, dt); desenharPops(g, pops, t);
      if (op.titulo !== false && banner) {
        const u0 = t - T1, bw = clamp(dist * 0.8 + 240, 320, W * 0.92) * eb, bh = 58 * eb;
        faixa(g, clamp(Mx, bw / 2, W - bw / 2), Math.max(bh * 0.8, Math.min(ra.top, rb.top) - 28 * eb), Math.min(bw, W * 0.94), bh, 'TROCA', op.sub != null ? op.sub : 'SEGUNDA VERSÃO', u0 / 260, (u0 - 600) / 240);
      }
    }
    function limpar() {
      fant.forEach(f => f.el.remove());
      [[a, fa0, pa0, za0], [b, fb0, pb0, zb0]].forEach(function (c) { c[0].style.scale = ''; c[0].style.rotate = ''; c[0].style.filter = c[1]; c[0].style.zIndex = c[3]; c[0].style.position = c[2]; });
      if (op.manter) { a.style.translate = dx + 'px ' + dy + 'px'; b.style.translate = -dx + 'px ' + -dy + 'px'; } else { a.style.translate = ''; b.style.translate = ''; }
      if (op.onFim) { try { op.onFim(); } catch (x) { console.error(x); } }
    }
    return rodar(FIM, ev, desenhar, limpar, calmo, op).then(() => ({ restaurar: function () { a.style.translate = ''; b.style.translate = ''; } }));
  }
  Efeitos.trocaDashow = trocaDashow;
})(typeof window !== 'undefined' ? window : this);
