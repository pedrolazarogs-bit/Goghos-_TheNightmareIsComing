/* Integrado à arena GOGHOS (v0.72.0): cancelamento e pausa da arena, moldura real da carta e resultado vindo do jogo (op.eliminado). */
/*!
 * Efeitos do SHERIFF (classe Assassino) · JS puro, sem áudio externo: tudo desenhado em canvas e sintetizado com Web Audio
 *   Clima de duelo no Velho Oeste: tela em sépia, faixas de cinema, capim seco rolando, sino do meio-dia, assobio e violão.
 *
 *   I Magnum (ataque) ... o SHERIFF rola um D6 (dado 3D que quica até parar). 1, 2 ou 3: BANG, o alvo é eliminado na hora.
 *                         4, 5 ou 6: o tiro passa raspando e ricocheteia ("PING!").
 *     const r = await Efeitos.magnum(cartaSheriff, cartaAlvo, { dado: 2, onImpacto: x => { if (x.eliminou) eliminar(alvo); } });
 *     // r = { dado, eliminou, restaurar }   sem "dado", o efeito rola sozinho e devolve o número (melhor: o jogo rola e passa o valor)
 *
 *   Duelista (poder, quando ele é atacado) ... quem ataca rola o D6. 1, 2 ou 3: ACERTA (o efeito termina e o seu jogo segue com o ataque).
 *                         4, 5 ou 6: o velho saca primeiro ("SAQUE!", BANG) e elimina quem atacou na hora.
 *     const r = await Efeitos.duelista(cartaSheriff, cartaAtacante, { dado: 5 });
 *     // r = { dado, acertou, eliminou, restaurar }   if (r.acertou) await seuAtaqueNormal();
 *
 *   Só a eliminação (para outras regras): await Efeitos.eliminadoPeloSheriff(carta, { de: cartaSheriff });   // de: carta, {x,y} ou ângulo
 *
 *   A carta eliminada leva um tiro (buraco de bala), fica em sépia, recebe o carimbo "ELIMINADO" com a estrela de xerife e tomba.
 *   Ela termina escondida (visibility:hidden); r.restaurar() traz de volta. { manter: false } já devolve a carta no fim.
 *
 * Opções: dado (1 a 6) · titulo (true, ou um texto seu para a faixa) · carimbo ('ELIMINADO', ou false) · manter (true) · sepia (true)
 *   cano [x, y] (de onde sai o tiro, em fração da carta; padrão: a borda da carta virada para o alvo)
 *   onDado({dado, eliminou | acertou}) quando o dado para · onImpacto({dado, eliminou}) no tiro (aplique aqui a regra) · onFim()
 *   som (true) · volume (0.8) · calmo (segue prefers-reduced-motion: sem hit-stop, câmera lenta, quadros piscando e tremor)
 *
 * Use com <script src="sheriff-efeitos.js"></script> (ou cole no seu código). Compartilha o namespace `Efeitos` com os outros scripts.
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
      else if (p.f === 'fumaca') {   // fumaça macia
        const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, s * 1.3); gr.addColorStop(0, p.cor.replace('A', (al * 0.62).toFixed(3))); gr.addColorStop(0.55, p.cor.replace('A', (al * 0.4).toFixed(3))); gr.addColorStop(1, p.cor.replace('A', '0'));
        g.fillStyle = gr; g.fillRect(p.x - s * 1.3, p.y - s * 1.3, s * 2.6, s * 2.6);
      }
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
  const ESTRELA = [0.654, 0.225], OLHOS = [[0.569, 0.411], [0.823, 0.411]], PODER = [0.72, 0.628];   // pontos da arte da carta do SHERIFF (fração da largura/altura)
  const OURO = '255,205,90', SANGUE = '214,32,60';

  /* ---------------- DESENHO DO VELHO OESTE ---------------- */
  function barras(g, W, H, a) {   // faixas pretas de cinema (em cima e embaixo)
    if (a <= 0.01) return 0;
    const h = Math.min(H * 0.1, 64) * ease(clamp(a)); g.fillStyle = '#120a06';
    g.fillRect(-40, -40, W + 80, h + 40); g.fillRect(-40, H - h, W + 80, h + 40); return h;
  }
  function gerarRachaduras(x, y, R, n, seed) {   // rachaduras ramificadas: lista de linhas quebradas
    const r = sr(seed), L = [];
    function ramo(px, py, ang, len, prof) {
      const pts = [[px, py]], seg = Math.max(3, (len / 10) | 0); let a = ang, p = [px, py];
      for (let i = 0; i < seg; i++) {
        a += (r() - 0.5) * 0.8; const l = len / seg * (0.7 + r() * 0.6); p = [p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l]; pts.push(p);
        if (prof < 1 && r() < 0.3) ramo(p[0], p[1], a + (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.7), len * 0.45, prof + 1);
      }
      L.push(pts);
    }
    for (let i = 0; i < n; i++) ramo(x, y, i / n * PI2 + r() * 0.5, R * (0.5 + r() * 0.6), 0);
    return L;
  }
  function desenharRachaduras(g, L, u, esp, c1, c2) {
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {
      g.strokeStyle = pass ? c2 : c1; g.lineWidth = pass ? esp : esp * 2.4; g.beginPath();
      for (const pts of L) {
        const m = (pts.length - 1) * clamp(u), k = Math.floor(m); g.moveTo(pts[0][0], pts[0][1]);
        for (let j = 1; j <= k && j < pts.length; j++) g.lineTo(pts[j][0], pts[j][1]);
        if (k < pts.length - 1) { const f = m - k; g.lineTo(lerp(pts[k][0], pts[k + 1][0], f), lerp(pts[k][1], pts[k + 1][1], f)); }
      }
      g.stroke();
    }
    g.restore();
  }
  function criaCapim(seed) {   // um "tumbleweed" (capim seco rolando): curvas soltas que formam uma bola
    const R = sr(seed), C = [];
    for (let i = 0; i < 18; i++) C.push([R() * PI2, 0.15 + R() * 0.85, R() * PI2, 0.15 + R() * 0.85, R() * PI2, 0.8 + R() * 0.45]);
    return C;
  }
  function capim(g, x, y, r, rot, C, a) {
    if (a <= 0.01) return;
    g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = clamp(a); g.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      g.strokeStyle = pass ? '#d4a866' : '#5a3f22'; g.lineWidth = r * (pass ? 0.035 : 0.085); g.beginPath();
      for (const c of C) { g.moveTo(Math.cos(c[0]) * c[1] * r, Math.sin(c[0]) * c[1] * r); g.quadraticCurveTo(Math.cos(c[4]) * c[5] * r, Math.sin(c[4]) * c[5] * r, Math.cos(c[2]) * c[3] * r, Math.sin(c[2]) * c[3] * r); }
      g.stroke();
    }
    g.restore();
  }
  function mira(g, x, y, r, rot, cor, a) {   // mira do revólver
    if (a <= 0.01 || r < 2) return;
    g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = clamp(a); g.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      g.strokeStyle = pass ? cor : 'rgba(20,10,6,.55)'; g.lineWidth = Math.max(1.4, r * 0.04) * (pass ? 1 : 2.4);
      g.beginPath(); g.arc(0, 0, r, 0, PI2); g.stroke();
      g.beginPath(); g.arc(0, 0, r * 0.55, 0, PI2); g.stroke();
      g.beginPath();
      for (let i = 0; i < 4; i++) { const c = Math.cos(i * Math.PI / 2), s = Math.sin(i * Math.PI / 2); g.moveTo(c * r * 0.18, s * r * 0.18); g.lineTo(c * r * 1.28, s * r * 1.28); g.moveTo(c * r * 0.78 - s * r * 0.08, s * r * 0.78 + c * r * 0.08); g.lineTo(c * r * 0.78 + s * r * 0.08, s * r * 0.78 - c * r * 0.08); }
      g.stroke();
    }
    g.fillStyle = cor; g.beginPath(); g.arc(0, 0, Math.max(1.5, r * 0.05), 0, PI2); g.fill();
    g.restore();
  }
  function clarao(g, x, y, ang, r, a) {   // clarão do tiro saindo do cano
    if (a <= 0.01 || r < 1) return;
    g.save(); g.translate(x, y); g.rotate(ang); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a);
    let gr = g.createRadialGradient(0, 0, 0, 0, 0, r * 1.5); gr.addColorStop(0, 'rgba(255,255,235,1)'); gr.addColorStop(0.35, 'rgba(255,190,70,.8)'); gr.addColorStop(1, 'rgba(255,120,30,0)');
    g.fillStyle = gr; g.fillRect(-r * 1.5, -r * 1.5, r * 3, r * 3);
    gr = g.createLinearGradient(0, 0, r * 2.6, 0); gr.addColorStop(0, 'rgba(255,252,225,1)'); gr.addColorStop(0.5, 'rgba(255,175,45,.9)'); gr.addColorStop(1, 'rgba(255,90,20,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, -r * 0.38); g.quadraticCurveTo(r * 1.2, -r * 0.42, r * 2.6, 0); g.quadraticCurveTo(r * 1.2, r * 0.42, 0, r * 0.38); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,240,200,.95)';
    [[-0.75, 1.1], [0.75, 1.1], [-1.5, 0.75], [1.5, 0.75], [Math.PI, 0.5]].forEach(function (s) { const c = Math.cos(s[0]), d = Math.sin(s[0]), l = r * s[1], w = r * 0.09; g.beginPath(); g.moveTo(-d * w, c * w); g.lineTo(c * l, d * l); g.lineTo(d * w, -c * w); g.closePath(); g.fill(); });
    g.restore();
  }
  function carimboCanvas(txt, cor) {   // o carimbo "ELIMINADO" com estrela de xerife (desenhado uma vez, com falhas de tinta)
    const w = 470, h = 140, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.strokeStyle = cor; g.fillStyle = cor; g.lineJoin = 'round';
    const ret = (k) => { const r = 18; g.beginPath(); g.moveTo(k + r, k); g.lineTo(w - k - r, k); g.quadraticCurveTo(w - k, k, w - k, k + r); g.lineTo(w - k, h - k - r); g.quadraticCurveTo(w - k, h - k, w - k - r, h - k); g.lineTo(k + r, h - k); g.quadraticCurveTo(k, h - k, k, h - k - r); g.lineTo(k, k + r); g.quadraticCurveTo(k, k, k + r, k); g.closePath(); };
    g.lineWidth = 10; ret(8); g.stroke(); g.lineWidth = 3.5; ret(22); g.stroke();
    g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 15 : 36; i ? g.lineTo(76 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr) : g.moveTo(76 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr); } g.closePath(); g.fill();
    let fs = 66; g.font = '900 ' + fs + 'px "Arial Black",Impact,sans-serif'; while (g.measureText(txt).width > w - 160 && fs > 20) { fs -= 2; g.font = '900 ' + fs + 'px "Arial Black",Impact,sans-serif'; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, (w + 120) / 2, h / 2 + 3);
    g.globalCompositeOperation = 'destination-out'; const R = sr(4242);
    for (let i = 0; i < 300; i++) { g.globalAlpha = 0.4 + R() * 0.6; g.beginPath(); g.arc(R() * w, R() * h, 0.4 + R() * 2.6, 0, PI2); g.fill(); }
    g.globalAlpha = 0.7; g.lineWidth = 2; for (let i = 0; i < 6; i++) { const y = R() * h; g.beginPath(); g.moveTo(R() * w * 0.3, y); g.lineTo(w * (0.5 + R() * 0.5), y + (R() - 0.5) * 12); g.stroke(); }
    return c;
  }
  function furo(g, r, L, u, seed) {   // buraco de bala com bordas rasgadas e rachaduras (desenhado em coordenadas da carta)
    desenharRachaduras(g, L, u, Math.max(1, r * 0.09), 'rgba(30,14,8,.55)', 'rgba(255,235,200,.75)');
    const R = sr(seed); g.fillStyle = 'rgba(255,236,200,.85)'; g.beginPath();
    for (let i = 0; i < 14; i++) { const a = i / 14 * PI2, rr = r * (1.25 + R() * 0.35); i ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill();
    g.fillStyle = '#1a0d07'; g.beginPath();
    for (let i = 0; i < 12; i++) { const a = i / 12 * PI2, rr = r * (0.8 + R() * 0.35); i ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill();
    g.fillStyle = '#000'; g.beginPath(); g.arc(r * 0.08, r * 0.06, r * 0.5, 0, PI2); g.fill();
  }

  /* ---------------- O DADO (D6 em 3D) ---------------- */
  const M3 = {
    x: a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; },
    y: a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; },
    z: a => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; },
    eixo: (e, a) => { const x = e[0], y = e[1], z = e[2], c = Math.cos(a), s = Math.sin(a), k = 1 - c; return [c + x * x * k, x * y * k - z * s, x * z * k + y * s, y * x * k + z * s, c + y * y * k, y * z * k - x * s, z * x * k - y * s, z * y * k + x * s, c + z * z * k]; },
    mul: (A, B) => { const R = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) R[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]; return R; },
    ap: (A, v) => [A[0] * v[0] + A[1] * v[1] + A[2] * v[2], A[3] * v[0] + A[4] * v[1] + A[5] * v[2], A[6] * v[0] + A[7] * v[1] + A[8] * v[2]]
  };
  const FACES = [{ v: 1, n: [0, 0, 1], u: [1, 0, 0], w: [0, 1, 0] }, { v: 6, n: [0, 0, -1], u: [-1, 0, 0], w: [0, 1, 0] }, { v: 2, n: [0, 1, 0], u: [1, 0, 0], w: [0, 0, -1] },
    { v: 5, n: [0, -1, 0], u: [1, 0, 0], w: [0, 0, 1] }, { v: 3, n: [1, 0, 0], u: [0, 0, -1], w: [0, 1, 0] }, { v: 4, n: [-1, 0, 0], u: [0, 0, 1], w: [0, 1, 0] }];   // faces opostas somam 7
  const PIPS = { 1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
  const ALINHA = { 1: M3.y(0), 6: M3.y(Math.PI), 2: M3.x(Math.PI / 2), 5: M3.x(-Math.PI / 2), 3: M3.y(-Math.PI / 2), 4: M3.y(Math.PI / 2) };   // gira a face sorteada para a frente
  const INCLINA = M3.mul(M3.y(-0.42), M3.x(0.36));   // um pouco de lado, para ver o dado em 3D
  function dado3d(g, x, y, s, R, brilho, cor) {
    const h = s / 2, f = s * 4.5, pj = p => { const k = f / (f - p[2]); return [x + p[0] * k, y - p[1] * k]; };
    const ponto = (F, a, b, k) => [F.n[0] * k + F.u[0] * a + F.w[0] * b, F.n[1] * k + F.u[1] * a + F.w[1] * b, F.n[2] * k + F.u[2] * a + F.w[2] * b];
    if (brilho > 0.01) { g.save(); g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(x, y, s * 0.2, x, y, s * 1.5); gr.addColorStop(0, 'rgba(' + cor + ',' + (0.75 * brilho).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + cor + ',0)'); g.fillStyle = gr; g.fillRect(x - s * 1.5, y - s * 1.5, s * 3, s * 3); g.restore(); }
    const vis = []; for (const F of FACES) { const n = M3.ap(R, F.n); if (n[2] > 0.02) vis.push({ F: F, n: n }); }
    vis.sort((a, b) => a.n[2] - b.n[2]);
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    for (const o of vis) {
      const F = o.F, sh = 0.6 + 0.4 * Math.max(0, -0.45 * o.n[0] + 0.62 * o.n[1] + 0.64 * o.n[2]);
      const cs = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(q => pj(M3.ap(R, ponto(F, q[0] * h, q[1] * h, h))));
      g.beginPath(); cs.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath();
      g.fillStyle = 'rgb(' + Math.round(250 * sh) + ',' + Math.round(240 * sh) + ',' + Math.round(214 * sh) + ')'; g.fill();
      g.lineWidth = Math.max(1.5, s * 0.075); g.strokeStyle = '#2a2433'; g.stroke();
      const rp = h * (F.v === 1 ? 0.28 : 0.17);
      g.fillStyle = F.v === 1 ? '#d6203c' : '#2a2433';
      for (const pp of PIPS[F.v]) {
        g.beginPath();
        for (let i = 0; i < 12; i++) { const a = i / 12 * PI2, p = pj(M3.ap(R, ponto(F, pp[0] * h * 0.52 + Math.cos(a) * rp, pp[1] * h * 0.52 + Math.sin(a) * rp, h * 1.002))); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }
        g.closePath(); g.fill();
      }
    }
    g.restore();
  }
  function criaDado(S, Z, dS, valor, t0, dur, ev) {   // um D6 lançado de S que quica até parar em Z mostrando "valor"
    const sx = Math.random() < 0.5 ? -1 : 1, e0 = [rnd(-0.5, 0.5), 0.55 * sx, 1], el = Math.hypot(e0[0], e0[1], e0[2]), eixo = [e0[0] / el, e0[1] / el, e0[2] / el];
    const th0 = PI2 * 2.6 + rnd(0, PI2), segs = [0.46, 0.32, 0.22], alt = [1, 0.4, 0.15], H0 = dS * 2.3;
    let hop = 0, parou = false;
    const D = { t0: t0, tp: t0 + dur, x: S.x, y: S.y, valor: valor };
    D.desenhar = function (g, t, brilho, cor) {
      if (t < t0) return;
      const p = clamp((t - t0) / dur); let acc = 0, i = 0; while (i < 2 && p > acc + segs[i]) { acc += segs[i]; i++; }
      const q = clamp((p - acc) / segs[i]), x = lerp(S.x, Z.x, easeOut(p)), base = i === 0 ? lerp(S.y, Z.y, q) : Z.y, y = base - H0 * alt[i] * 4 * q * (1 - q);
      if (i > hop) { hop = i; if (ev) ev('quica', hop - 1, x, Z.y); }
      if (p >= 1 && !parou) { parou = true; if (ev) ev('para', 2, x, Z.y); }
      D.x = x; D.y = y;
      const tp = t - D.tp, ang = p < 1 ? th0 * Math.pow(1 - p, 2.3) : 0, bal = tp > 0 ? 0.2 * Math.sin(tp / 38) * Math.exp(-tp / 130) : 0;
      const R = M3.mul(INCLINA, M3.mul(M3.z(bal), M3.mul(M3.eixo(eixo, ang), ALINHA[valor])));
      const alto = clamp((Z.y - y) / H0), k = lerp(0.62, 1, easeOut(Math.min(1, p * 2.2))) * (tp > 0 ? 1 + 0.22 * Math.sin(Math.PI * clamp(tp / 260)) : 1);
      g.save(); g.fillStyle = 'rgba(30,16,8,' + (0.3 * (1 - 0.6 * alto) * Math.min(1, p * 3)).toFixed(3) + ')'; g.beginPath(); g.ellipse(x, Z.y + dS * 0.58, dS * 0.55 * (1 - 0.45 * alto), dS * 0.14 * (1 - 0.45 * alto), 0, 0, PI2); g.fill(); g.restore();   // sombra no chão
      dado3d(g, x, y, dS * k, R, brilho, cor);
    };
    return D;
  }

  /* ---------------- SOM (Web Audio, tudo sintetizado) ---------------- */
  function ventania(t, dur, vol) {   // vento do deserto com rajadas
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = bufRuido(); s.loop = true; f.type = 'bandpass'; f.Q.value = 2.2; f.frequency.setValueAtTime(600, t); g.gain.setValueAtTime(0.0001, t);
    for (let x = 0; x < dur; x += 0.2) { const u = x / dur, e = Math.sin(Math.PI * Math.min(1, u * 1.1)), raj = 0.55 + 0.45 * Math.random(); g.gain.linearRampToValueAtTime(Math.max(0.0001, vol * e * raj), t + x + 0.2); f.frequency.linearRampToValueAtTime(rnd(500, 1500), t + x + 0.2); }
    g.gain.linearRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  function sino(t, f0, vol) {   // o sino da torre: meio-dia
    [[0.5, 3.2, 0.5], [1, 2.6, 1], [1.19, 2.0, 0.55], [1.56, 1.6, 0.4], [2, 1.4, 0.35], [2.51, 1.0, 0.22], [3.01, 0.8, 0.16]].forEach(function (p) { tom(t, 'sine', f0 * p[0], f0 * p[0] * 0.998, p[1], vol * p[2]); });
    sopro(t, 0.05, 3000, 3000, 2, vol * 0.4, 0.1);
  }
  function twang(t, f, vol) {   // corda grave de violão de faroeste
    const o = ac.createOscillator(), o2 = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o2.type = 'triangle'; o.frequency.setValueAtTime(f * 1.015, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.12); o2.frequency.setValueAtTime(f * 2, t);
    lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(260, t + 1.1);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(bus); o.start(t); o2.start(t); o.stop(t + 1.65); o2.stop(t + 1.65);
  }
  function assobio(t, notas, vol) {   // assobio com vibrato e deslizes entre as notas (melodia própria)
    const o = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain(); let x = t;
    o.type = 'sine'; lfo.frequency.value = 5.6; lg.gain.value = 9; lfo.connect(lg); lg.connect(o.frequency);
    o.frequency.setValueAtTime(notas[0][0] * 0.94, x); g.gain.setValueAtTime(0.0001, x);
    notas.forEach(function (n, i) { o.frequency.exponentialRampToValueAtTime(n[0], x + Math.min(0.07, n[1] * 0.3)); g.gain.linearRampToValueAtTime(vol, x + 0.04); g.gain.setValueAtTime(vol, x + n[1] * 0.8); if (i === notas.length - 1) { o.frequency.exponentialRampToValueAtTime(n[0] * 0.97, x + n[1]); g.gain.exponentialRampToValueAtTime(0.0001, x + n[1] + 0.2); } x += n[1]; });
    o.connect(g); g.connect(bus); o.start(t); lfo.start(t); o.stop(x + 0.25); lfo.stop(x + 0.25);
  }
  const Som = {
    vento: function (t, dur) { ventania(t, dur, 0.32); },
    twang: function (t) { twang(t, 82.4, 0.3); twang(t + 0.03, 123.5, 0.1); },
    assobio: function (t) { assobio(t, [[659, 0.22], [880, 0.36], [784, 0.16], [659, 0.55]], 0.07); },
    sino: function (t) { sino(t, 196, 0.2); },
    brilho: function (t) { tom(t, 'sine', 3520, 3520, 0.28, 0.06); tom(t, 'sine', 5274, 5274, 0.16, 0.025); cristal(t + 0.01, 2637, 0.05, 0.6); },
    poder: function (t) { cristal(t, 1568, 0.08, 0.9); cristal(t + 0.08, 2093, 0.06, 0.9); tom(t, 'sine', 392, 784, 0.3, 0.06); },
    agita: function (t) { for (let k = 0; k < 4; k++) { sopro(t + k * 0.065, 0.03, 2600, 2400, 4, 0.22, 0.2); tom(t + k * 0.065, 'sine', 900 + rnd(-80, 80), 680, 0.035, 0.07); } },
    lanca: function (t) { sopro(t, 0.22, 600, 3600, 1.5, 0.2, 0.6); },
    quica: function (t, i) { const v = 0.55 / (1 + (i || 0) * 0.7); sopro(t, 0.05, 1500, 900, 5, v * 0.6, 0.05); tom(t, 'sine', 580, 390, 0.07, v * 0.5); tom(t, 'triangle', 1250, 950, 0.03, v * 0.2); },
    sucesso: function (t) { [110, 165, 220].forEach(function (f) { tom(t, 'sawtooth', f, f * 0.99, 0.9, 0.09, [2600, 300]); }); tom(t, 'sine', 55, 45, 0.6, 0.4); cristal(t + 0.02, 1318, 0.09, 0.9); },
    falha: function (t) { tom(t, 'triangle', 330, 165, 0.5, 0.17); tom(t + 0.05, 'triangle', 247, 123, 0.6, 0.11); },
    acertou: function (t) { tom(t, 'square', 392, 523, 0.12, 0.035, [2200, 900]); tom(t + 0.13, 'square', 523, 523, 0.2, 0.035, [2200, 900]); },
    engatilha: function (t) { sopro(t, 0.015, 6000, 6000, 1, 0.4, 0.2, 'highpass'); tom(t, 'square', 2600, 2600, 0.012, 0.07); sopro(t + 0.11, 0.02, 4500, 4500, 1, 0.45, 0.2, 'highpass'); tom(t + 0.11, 'square', 1900, 1900, 0.015, 0.08); tom(t + 0.11, 'sine', 220, 120, 0.05, 0.15); },
    saque: function (t) { sopro(t, 0.12, 700, 4500, 2, 0.35, 0.5); tom(t, 'sine', 300, 900, 0.08, 0.06); },
    silencio: function (t) { duck(t, 0.06, 0.1); },
    tiro: function (t) {   // BANG com eco de cânion
      sopro(t, 0.025, 8000, 8000, 0.5, 1.0, 0.1, 'highpass'); sopro(t, 0.18, 2200, 500, 0.8, 0.7, 0.02); tom(t, 'sine', 140, 38, 0.45, 0.9); tom(t, 'square', 90, 40, 0.12, 0.25, [1500, 200]);
      [0.28, 0.56, 0.86].forEach(function (d, i) { sopro(t + d, 0.3, 1800, 300, 0.8, 0.24 / (1 + i), 0.03, 'lowpass'); tom(t + d, 'sine', 110, 40, 0.3, 0.26 / (1 + i)); });
    },
    ricochete: function (t) { tom(t, 'sine', 3100, 900, 0.38, 0.12); tom(t, 'sine', 3300, 1000, 0.3, 0.04); sopro(t, 0.05, 5000, 5000, 3, 0.25, 0.1); },
    acerto: function (t) { tom(t, 'sine', 180, 60, 0.25, 0.5); sopro(t, 0.12, 3000, 600, 0.8, 0.4, 0.05); for (let k = 0; k < 4; k++) cristal(t + 0.01 + k * 0.025, 2200 + rnd(0, 2500), 0.05, 0.35); },
    carimbo: function (t) { tom(t, 'sine', 95, 45, 0.22, 0.6); sopro(t, 0.09, 1200, 300, 0.7, 0.4, 0.03, 'lowpass'); },
    queda: function (t) { sopro(t, 0.5, 900, 150, 0.7, 0.18, 0.4, 'lowpass'); tom(t + 0.5, 'sine', 90, 40, 0.2, 0.3); },
    capsula: function (t) { cristal(t, 4200, 0.04, 0.25); cristal(t + 0.12, 3900, 0.03, 0.22); cristal(t + 0.21, 4100, 0.02, 0.2); },
    faixa: function (t) { sopro(t, 0.28, 300, 3200, 1.2, 0.3, 0.6); tom(t + 0.22, 'square', 520, 520, 0.05, 0.05); }
  };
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
      const pos = im.tipo === 'pos'; g.fillStyle = pos ? '#fff' : '#0c0704'; g.fillRect(0, 0, W, H);
      linhasVel(g, im.fx, im.fy, W, H, 80, R * 0.04, pos ? '#0c0704' : '#fff', im.seed, 1.5);
      if (im.extra) im.extra(g, im.tipo);
    }
    g.restore();
  }
  function rodar(FIM, evs, desenhar, limpar, calmo, op) {   // op: opções da arena (signal, encerrar, pausado)
    op = op || {};   // linha do tempo + hit-stop + câmera lenta + quadros de impacto + tela em sépia
    return new Promise(function (resolve) {
      const W = global.innerWidth, H = global.innerHeight, dpr = Math.min(global.devicePixelRatio || 1, 2);
      const cv = document.createElement('canvas'); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99999 });
      document.body.appendChild(cv);
      const g = cv.getContext('2d'), P = { g: g, cv: cv, W: W, H: H, t: 0, r: 0, dt: 0, hs: 0, tremor: 0, sx: 0, sy: 0, imps: [], calmo: calmo, l0: 0, l1: 0, lf: 1, sepia: 0 };
      P.hit = function (ms) { if (!calmo) P.hs = Math.max(P.hs, ms); };
      P.lento = function (ms, f, atraso) { if (!calmo) { P.l0 = P.r + (atraso || 0); P.l1 = P.l0 + ms; P.lf = f; } };
      P.impacto = function (seq, fx, fy, extra) { let a = P.r; seq.forEach(function (s) { P.imps.push({ tipo: s[0], r0: a, r1: a + s[1], fx: fx, fy: fy, extra: extra, seed: (Math.random() * 1e6) | 0 }); a += s[1]; }); };
      let tela = null;   // P.sepia (0..1): a página fica com cara de filme de faroeste por baixo dos efeitos
      function pintaTela() {
        const v = clamp(P.sepia || 0);
        if (v > 0.01 && !tela) { tela = document.createElement('div'); Object.assign(tela.style, { position: 'fixed', left: '0', top: '0', width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99998 }); document.body.appendChild(tela); }
        if (!tela) return;
        const f = v > 0.01 ? 'sepia(' + (0.85 * v).toFixed(3) + ') saturate(' + (1 - 0.2 * v).toFixed(3) + ') contrast(' + (1 + 0.12 * v).toFixed(3) + ')' : 'none';
        if (f !== tela._f) { tela._f = f; tela.style.backdropFilter = f; tela.style.webkitBackdropFilter = f; }
      }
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
        try { pintaTela(); } catch (e) {}
        if (P.t < FIM) global.requestAnimationFrame(quadro);
        else { try { limpar(P); } catch (e) { console.error(e); } cv.remove(); if (tela) tela.remove(); resolve(); }
      }
      global.requestAnimationFrame(quadro);
    });
  }
  const filtroBase = el => { const f = global.getComputedStyle(el).filter; return !f || f === 'none' ? '' : f + ' '; };
  // Arena GOGHOS: caixa da moldura pintada da carta (sem a faixa de vida), no formato de getBoundingClientRect.
  function caixa(el) {
    const f = global.GoghosCardShape && global.GoghosCardShape.bounds(el);
    if (!f) return el.getBoundingClientRect();
    return { left: f.x, top: f.y, width: f.w, height: f.h, right: f.x + f.w, bottom: f.y + f.h, x: f.x, y: f.y };
  }
  function guarda(el) {   // guarda o estilo da carta para devolver no fim e a deixa por cima de tudo
    const s = { t: el.style.translate, s: el.style.scale, r: el.style.rotate, f: el.style.filter, z: el.style.zIndex, p: el.style.position, v: el.style.visibility };
    if (global.getComputedStyle(el).position === 'static') el.style.position = 'relative'; el.style.zIndex = 99997;
    return function (escondida) { el.style.translate = s.t; el.style.scale = s.s; el.style.rotate = s.r; el.style.filter = s.f; el.style.zIndex = s.z; el.style.position = s.p; el.style.visibility = escondida ? 'hidden' : s.v; };
  }
  const centro = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  const escDe = r => clamp(Math.sqrt(r.width * r.height) / 260, 0.5, 1.6);
  function pontoArte(r, f, dx, dy) { return { x: r.left + f[0] * r.width + (dx || 0), y: r.top + f[1] * r.height + (dy || 0) }; }
  function pops(g, lista, t) {   // onomatopeias e rótulos que pulam, sobem e somem
    for (let i = lista.length - 1; i >= 0; i--) {
      const p = lista[i], u = (t - p.t0) / p.life; if (u > 1) { lista.splice(i, 1); continue; } if (u < 0) continue;
      g.globalAlpha = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1; texto(g, p.txt, p.x, p.y - (p.rise || 0) * easeOut(u), p.tam * Math.max(0.3, pop(clamp(u * 6))), p.rot || 0, p.fill, p.stroke, p.sk); g.globalAlpha = 1;
    }
  }

  /* ---------------- ELIMINAÇÃO INSTANTÂNEA (bala, carimbo, a carta tomba) ---------------- */
  function eliminacao(carta, op, snd, calmo, L, LF, aneis) {
    const rc = caixa(carta), C0 = centro(rc), esc = escDe(rc), bf = filtroBase(carta), nP = calmo ? 0.5 : 1;
    const stamp = op.carimbo === false ? null : carimboCanvas(String(op.carimbo || 'ELIMINADO'), 'rgb(' + SANGUE + ')');
    const E = { t0: null, dur: 1450, rc: rc, C0: C0 };
    let dir = { x: 1, y: 0 }, hx = 0, hy = 0, rach = null, seed = 1, base = { x: 0, y: 0 }, lado = 1, fezCarimbo = false, fezQueda = false;
    E.iniciar = function (t, de, b) {   // de = de onde veio a bala (x,y); b = deslocamento atual da carta
      E.t0 = t; base = b || { x: 0, y: 0 };
      const dx = C0.x - de.x, dy = C0.y - de.y, l = Math.hypot(dx, dy) || 1; dir = { x: dx / l, y: dy / l }; lado = dir.x >= 0 ? 1 : -1;
      hx = -dir.x * rc.width * 0.06 + rnd(-0.06, 0.06) * rc.width; hy = -dir.y * rc.height * 0.04 - rc.height * 0.06 + rnd(-0.04, 0.04) * rc.height;
      seed = (Math.random() * 1e6) | 0; rach = gerarRachaduras(0, 0, rc.width * 0.3, 7, seed);
      const X = { x: C0.x + base.x + hx, y: C0.y + base.y + hy };
      anel(aneis, X.x, X.y, 700 * esc, '#fff', 6 * esc, 1); anel(aneis, X.x, X.y, 420 * esc, 'rgb(' + OURO + ')', 4 * esc, 0.9, 4);
      for (let i = 0; i < 26 * nP; i++) { const a = Math.atan2(-dir.y, -dir.x) + rnd(-1.1, 1.1), v = rnd(250, 900) * esc; pt(L, { f: 'caco', add: false, cor: Math.random() < 0.6 ? '#f5dfa8' : '#3a3342', x: X.x, y: X.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 100 * esc, ay: 1000 * esc, atr: 0.7, s: rnd(2.5, 6) * esc, fim: 0.6, rot: rnd(0, PI2), vr: rnd(-14, 14), life: rnd(500, 900) }); }
      for (let i = 0; i < 18 * nP; i++) { const a = rnd(0, PI2), v = rnd(400, 1200) * esc; pt(L, { f: 'risco', cor: i % 3 ? '#ffd35a' : '#fff', x: X.x, y: X.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 2.6, s: 2.2 * esc, life: rnd(200, 380), len: 0.035 }); }
      for (let i = 0; i < 6 * nP; i++) pt(LF, { f: 'fumaca', add: false, cor: 'rgba(90,70,55,A)', x: X.x, y: X.y, vx: rnd(-50, 50) * esc + dir.x * 40 * esc, vy: -rnd(30, 80) * esc, atr: 1.4, s: rnd(10, 18) * esc, fim: 2.2, life: rnd(700, 1100) });
    };
    E.ativo = t => E.t0 != null && t >= E.t0;
    E.desenhar = function (g, t) {   // controla a carta e desenha furo + carimbo presos nela
      if (!E.ativo(t)) return;
      const s = t - E.t0, kb = 30 * esc * (1 - Math.exp(-s / 30)) * Math.exp(-s / 380), fl = Math.exp(-s / 90) * (calmo ? 0.4 : 1), sp = ease(clamp(s / 220));
      const qd = ease(clamp((s - 760) / 560)), tx = base.x + dir.x * kb, ty = base.y + dir.y * kb + rc.height * 0.55 * qd * qd, rot = lado * (6 * Math.exp(-s / 260) * (1 - Math.exp(-s / 25)) + 16 * qd), al = 1 - ease(clamp((s - 900) / 420));
      if (!fezCarimbo && s >= 340 && stamp) { fezCarimbo = true; snd('carimbo'); anel(aneis, C0.x + tx, C0.y + ty, 360 * esc, 'rgb(' + SANGUE + ')', 4 * esc, 0.7, rc.width * 0.3); }
      if (!fezQueda && s >= 760) { fezQueda = true; snd('queda'); for (let i = 0; i < 9 * nP; i++) pt(LF, { f: 'fumaca', add: false, cor: 'rgba(150,115,80,A)', x: C0.x + tx + rnd(-0.45, 0.45) * rc.width, y: C0.y + rc.height * 0.5, vx: rnd(-90, 90) * esc, vy: -rnd(20, 70) * esc, atr: 1.6, s: rnd(12, 20) * esc, fim: 2.2, life: rnd(600, 1000) }); }
      carta.style.translate = tx.toFixed(1) + 'px ' + ty.toFixed(1) + 'px'; carta.style.rotate = rot.toFixed(2) + 'deg';
      carta.style.filter = bf + 'sepia(' + sp.toFixed(3) + ') saturate(' + (1 - 0.45 * sp).toFixed(3) + ') brightness(' + (0.85 + 0.15 * (1 - sp) + 1.5 * fl).toFixed(3) + ')' + (al < 0.99 ? ' opacity(' + al.toFixed(3) + ')' : '');
      if (al <= 0.01) return;
      g.save(); g.translate(C0.x + tx, C0.y + ty); g.rotate(rot * Math.PI / 180); g.globalAlpha = al;
      g.save(); g.translate(hx, hy); furo(g, Math.max(3, rc.width * 0.045), rach, ease(clamp(s / 200)), seed); g.restore();
      if (s < 1000) { const w = (t / 1000) % 1; g.save(); g.globalAlpha = al * 0.5 * (1 - s / 1000); g.strokeStyle = 'rgba(200,190,180,.9)'; g.lineWidth = 2 * esc; g.lineCap = 'round'; g.beginPath(); g.moveTo(hx, hy); g.bezierCurveTo(hx + 8 * esc, hy - 14 * esc, hx - 8 * esc, hy - 24 * esc, hx + Math.sin(w * PI2) * 5 * esc, hy - 36 * esc * (0.5 + s / 2000)); g.stroke(); g.restore(); }   // fumacinha do buraco
      if (stamp && s >= 230) {
        const u = clamp((s - 230) / 120), k = lerp(2.3, 1, easeOut(u)), sw = rc.width * 0.98, sh = sw * stamp.height / stamp.width;
        g.globalAlpha = al * 0.92 * clamp(u * 2); g.rotate(-0.21); g.drawImage(stamp, -sw * k / 2, rc.height * 0.06 - sh * k / 2, sw * k, sh * k);
      }
      g.restore();
    };
    return E;
  }

  /* ---------------- PEÇAS COMUNS DAS CENAS ---------------- */
  function cenario(W, H, ux) {   // clima de duelo: sépia, faixas de cinema, capim rolando e poeira no ar
    const C = criaCapim((Math.random() * 1e6) | 0), dirC = ux < 0 ? -1 : 1, poeira = [];
    for (let i = 0; i < 26; i++) poeira.push({ x: Math.random() * W, y: Math.random() * H, r: rnd(0.8, 2.2), v: rnd(20, 60), ph: rnd(0, PI2) });
    const fundo = function (g, t, a, dt) {   // a = força do clima (0..1)
      vinheta(g, W, H, W / 2, H * 0.42, Math.min(W, H) * 0.25, Math.hypot(W, H) * 0.62, '120,60,20', 0.32 * a);
      g.save(); g.globalCompositeOperation = 'lighter';
      for (const p of poeira) { p.x += (p.v * dirC) * dt; if (p.x > W + 5) p.x = -5; if (p.x < -5) p.x = W + 5; g.fillStyle = 'rgba(255,220,160,' + (0.35 * a * (0.6 + 0.4 * Math.sin(t / 300 + p.ph))).toFixed(3) + ')'; g.beginPath(); g.arc(p.x, p.y + Math.sin(t / 700 + p.ph) * 6, p.r, 0, PI2); g.fill(); }
      g.restore();
    };
    const frente = function (g, t, a) {   // faixas de cinema e o capim; devolve a altura das faixas
      const hb = barras(g, W, H, a);
      const u = t / 2600; if (u < 1 && a > 0.05) {   // o capim atravessa a tela pela parte de baixo
        const r = clamp(Math.min(W, H) * 0.05, 14, 34), x = dirC > 0 ? lerp(-r * 2, W + r * 2, u) : lerp(W + r * 2, -r * 2, u), y = H - hb - r - Math.abs(Math.sin(u * Math.PI * 5)) * r * 1.2;
        capim(g, x, y, r, dirC * t / 160, C, a);
      }
      return hb;
    };
    return { fundo: fundo, frente: frente };
  }
  function brilhoKira(g, x, y, r, rot, a) {   // "kira": brilho de estrela (no distintivo e nos olhos)
    if (a <= 0.01 || r <= 0.5) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a);
    const gr = g.createRadialGradient(x, y, 0, x, y, r * 1.6); gr.addColorStop(0, 'rgba(255,250,225,.9)'); gr.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = gr; g.fillRect(x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2);
    g.translate(x, y); g.rotate(rot); faisca(g, 0, 0, r, '#fff'); g.rotate(Math.PI / 4); faisca(g, 0, 0, r * 0.45, '#fff8dc');
    g.restore();
  }
  function lugarDoDado(A, B, dS, W, H) {   // onde o dado para: no meio das cartas, um pouco acima da linha de tiro
    const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, dx = B.x - A.x, dy = B.y - A.y, l = Math.hypot(dx, dy) || 1;
    let qx = -dy / l, qy = dx / l; if (qy > 0) { qx = -qx; qy = -qy; }   // de preferência para cima
    if (Math.abs(qy) < 0.3 && (W / 2 - mx) * qx < 0) { qx = -qx; qy = -qy; }   // cartas uma em cima da outra: o dado vai para o lado com mais tela
    const k = dS * 2.2;
    return { x: clamp(mx + qx * k, dS * 1.2, W - dS * 1.2), y: clamp(my + qy * k, dS * 1.6 + 60, H - dS * 2) };
  }
  function tiroLinha(g, M, E, s, esc) {   // o rastro da bala (dura um instante)
    if (s < 0 || s > 110) return;
    const u = s / 110, al = 1 - u;
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    const gr = g.createLinearGradient(M.x, M.y, E.x, E.y); gr.addColorStop(0, 'rgba(255,240,190,' + (0.2 * al).toFixed(3) + ')'); gr.addColorStop(0.85, 'rgba(255,215,120,' + al.toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,255,255,' + al.toFixed(3) + ')');
    g.strokeStyle = gr; g.lineWidth = 7 * esc * (1 - 0.5 * u); g.beginPath(); g.moveTo(M.x, M.y); g.lineTo(E.x, E.y); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,' + al.toFixed(3) + ')'; g.lineWidth = 2 * esc; g.stroke();
    g.restore();
  }
  function fumacaCano(LF, M, ux, uy, esc, n) {   // fumaça do revólver
    for (let i = 0; i < n; i++) pt(LF, { f: 'fumaca', add: false, cor: 'rgba(225,215,200,A)', x: M.x + ux * rnd(0, 20) * esc, y: M.y + uy * rnd(0, 20) * esc, vx: ux * rnd(40, 140) * esc + rnd(-20, 20), vy: uy * rnd(40, 140) * esc - rnd(30, 70) * esc, atr: 1.8, s: rnd(8, 15) * esc, fim: 2.6, life: rnd(800, 1400) });
  }

  /* ---------------- ATAQUE: MAGNUM ---------------- */
  function magnum(sheriff, alvo, op) {
    op = Object.assign({ som: true, volume: 0.8, titulo: true, manter: true, sepia: true }, op);
    if (!sheriff || !alvo) return Promise.resolve(null);
    const calmo = op.calmo != null ? !!op.calmo : calmoSistema, snd = sonoriza(op), nP = calmo ? 0.5 : 1;
    // Arena: op.eliminado diz se o tiro de fato eliminou (Retaguarda, imortalidade ou proteção podem impedir); sem ele, vale o dado.
    const valor = op.dado >= 1 && op.dado <= 6 ? Math.round(op.dado) : 1 + Math.floor(Math.random() * 6), elimina = valor <= 3 && op.eliminado !== false;
    const rs = caixa(sheriff), rt = caixa(alvo), W = global.innerWidth, H = global.innerHeight, S = centro(rs), T = centro(rt);
    const dx = T.x - S.x, dy = T.y - S.y, dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist, px = -uy, py = ux, angU = Math.atan2(uy, ux);
    const esc = escDe(rs), eb = clamp(esc, 0.8, 1.4), extS = Math.abs(ux) * rs.width / 2 + Math.abs(uy) * rs.height / 2, extT = Math.abs(ux) * rt.width / 2 + Math.abs(uy) * rt.height / 2;
    const M0 = op.cano ? pontoArte(rs, op.cano) : { x: S.x + ux * extS * 0.92, y: S.y + uy * extS * 0.92 + rs.height * 0.08 };   // de onde sai o tiro
    const dS = clamp(rs.width * 0.36, 36, 96), Z = lugarDoDado(S, T, dS, W, H), qy = py > 0 ? -1 : 1;
    const Emiss = { x: T.x + ux * extT * 1.6 + px * qy * rt.width * 0.62, y: T.y + uy * extT * 1.6 + py * qy * rt.width * 0.62 }, Rico = { x: T.x + px * qy * rt.width * 0.5, y: T.y + py * qy * rt.width * 0.5 };
    const T_SINO = 380, T_KIRA = 420, T_OLHOS = 560, T_PODER = 700, T_AGITA = 640, T_LANCA = 860, T_POUSA = T_LANCA + 820, T_MIRA = T_POUSA + 160, T_GAT = T_POUSA + 420, T_TIRO = T_POUSA + 700, FIM = T_TIRO + (elimina ? 1550 : 1050);
    const restS = guarda(sheriff), restA = guarda(alvo), bfS = filtroBase(sheriff), bfA = filtroBase(alvo);
    let L = [], LF = [], aneis = [], txt = [], banner = false, recuo = 0, tTiro = null, M = M0, flashS = 0;
    const clima = cenario(W, H, ux), elim = eliminacao(alvo, op, snd, calmo, L, LF, aneis);
    const dado = criaDado({ x: S.x + px * qy * rs.width * 0.1, y: S.y - rs.height * 0.12 }, Z, dS, valor, T_LANCA, T_POUSA - T_LANCA, function (nome, i, x, y) {
      snd('quica', i); for (let k = 0; k < 4 * nP; k++) pt(LF, { f: 'fumaca', add: false, cor: 'rgba(170,130,90,A)', x: x + rnd(-0.4, 0.4) * dS, y: y + dS * 0.5, vx: rnd(-50, 50) * esc, vy: -rnd(10, 40) * esc, atr: 2, s: rnd(5, 9) * esc, fim: 2, life: rnd(350, 600) });
    });
    const corRes = elimina ? SANGUE : '170,170,190';
    const extra = function (g, tipo) {   // quadro de impacto: o tiro
      const cc = tipo === 'pos' ? '#0c0704' : '#fff', E = elimina ? { x: T.x, y: T.y } : Emiss;
      g.strokeStyle = cc; g.lineCap = 'round'; g.lineWidth = 8 * esc; g.beginPath(); g.moveTo(M.x, M.y); g.lineTo(E.x, E.y); g.stroke();
      g.fillStyle = cc; estrelaImpacto(g, M.x, M.y, 70 * esc, 10, angU, 3); g.fill(); if (elimina) { estrelaImpacto(g, T.x, T.y, 110 * esc, 12, 0.2, 7); g.fill(); }
    };
    const ev = [
      { t: 0, fn: () => { snd('vento', FIM / 1000); snd('twang'); } },
      { t: 150, fn: () => { banner = true; if (op.titulo !== false) snd('faixa'); } },
      { t: 260, fn: () => snd('assobio') },
      { t: T_SINO, fn: () => snd('sino') },
      { t: T_KIRA, fn: () => snd('brilho') },
      { t: T_PODER, fn: () => { snd('poder'); const p = pontoArte(rs, PODER); anel(aneis, p.x, p.y, 260 * esc, 'rgb(' + OURO + ')', 4 * esc, 0.9, rs.width * 0.12); } },
      { t: T_AGITA, fn: () => snd('agita') },
      { t: T_LANCA, fn: () => snd('lanca') },
      { t: T_POUSA, fn: P => {
        snd(elimina ? 'sucesso' : 'falha'); anel(aneis, Z.x, Z.y, 380 * esc, 'rgb(' + corRes + ')', 5 * esc, 0.9, dS * 0.6);
        if (elimina) for (let i = 0; i < 12 * nP; i++) { const a = rnd(0, PI2), v = rnd(120, 420) * esc; pt(L, { f: 'faisca', cor: i % 2 ? '#fff' : 'rgb(' + OURO + ')', x: Z.x, y: Z.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 3, s: rnd(6, 14) * esc, fim: 0.2, life: rnd(300, 600) }); }
        txt.push({ t0: P.t, x: clamp(Z.x, 70 * esc, W - 70 * esc), y: Z.y + dS * 1.05, txt: elimina ? 'ELIMINA!' : 'FALHOU', tam: 30 * esc, rot: -0.05, fill: elimina ? '#ffe08a' : '#e6e2ee', stroke: elimina ? '#7a0f1f' : '#3a3342', life: T_TIRO - T_POUSA + 160, rise: 0 });
        txt.push({ t0: P.t + 60, x: Z.x + dS * 0.78, y: Z.y - dS * 0.72, txt: String(valor), tam: 34 * esc, rot: 0.1, fill: '#fff', stroke: 'rgb(' + corRes + ')', life: T_TIRO - T_POUSA + 100, rise: 0 });
        if (op.onDado) { try { op.onDado({ dado: valor, eliminou: elimina }); } catch (x) { console.error(x); } }
      } },
      { t: T_GAT, fn: () => snd('engatilha') },
      { t: T_TIRO - 70, fn: () => snd('silencio') },
      { t: T_TIRO, fn: P => {
        snd('tiro'); tTiro = P.t; recuo = 1; flashS = 1; P.tremor = elimina ? 12 : 7; fumacaCano(LF, M, ux, uy, esc, 10 * nP);
        txt.push({ t0: P.t, x: clamp(M.x + ux * 10 * esc, 60 * esc, W - 60 * esc), y: Math.max(40 * esc, M.y - rs.height * 0.32), txt: 'BANG!', tam: 64 * esc, rot: -0.14 * (ux >= 0 ? 1 : -1), fill: '#fff2cf', stroke: '#8a2a10', life: 620, rise: 0, sk: -0.15 });
        pt(L, { f: 'caco', add: false, cor: '#d9a441', x: M.x - ux * 14 * esc, y: M.y, vx: -ux * rnd(80, 160) * esc, vy: -rnd(260, 380) * esc, ay: 1200 * esc, atr: 0.3, s: 4 * esc, fim: 1, rot: 0, vr: 18, life: 650 });   // cápsula
        if (elimina) {
          P.hit(130); P.lento(420, 0.3, 130); P.impacto([['pos', 40], ['neg', 40], ['inv', 34]], T.x, T.y, extra);
          snd('acerto'); elim.iniciar(P.t, M, { x: 0, y: 0 });
          if (op.onImpacto) { try { op.onImpacto({ dado: valor, eliminou: true }); } catch (x) { console.error(x); } }
        } else {
          P.hit(60); P.impacto([['neg', 45]], Rico.x, Rico.y, extra); snd('ricochete');
          for (let i = 0; i < 12 * nP; i++) { const a = angU + rnd(-0.9, 0.9), v = rnd(300, 900) * esc; pt(L, { f: 'risco', cor: i % 2 ? '#fff' : '#ffd35a', x: Rico.x, y: Rico.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 3, s: 2 * esc, life: rnd(150, 300), len: 0.04 }); }
          for (let i = 0; i < 5 * nP; i++) pt(LF, { f: 'fumaca', add: false, cor: 'rgba(170,130,90,A)', x: Rico.x, y: Rico.y, vx: rnd(-60, 60) * esc, vy: -rnd(20, 60) * esc, atr: 2, s: rnd(8, 13) * esc, fim: 2, life: rnd(500, 800) });
          txt.push({ t0: P.t + 40, x: clamp(Rico.x + px * qy * 30 * esc, 50 * esc, W - 50 * esc), y: Rico.y - 30 * esc, txt: 'PING!', tam: 34 * esc, rot: 0.2, fill: '#fff', stroke: '#3a3342', life: 520, rise: 10 * esc, sk: 0.15 });
          if (op.onImpacto) { try { op.onImpacto({ dado: valor, eliminou: false }); } catch (x) { console.error(x); } }
        }
      } },
      { t: T_TIRO + 420, fn: () => snd('capsula') }
    ];

    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, fimA = 1 - ease(clamp((t - (FIM - 500)) / 500));
      const a = ease(clamp(t / 500)) * fimA; P.sepia = op.sepia === false ? 0 : a;
      recuo = Math.max(0, recuo - dt * 3.2); flashS = Math.max(0, flashS - dt * 5);
      // SHERIFF: brilho dourado, encara o alvo, coice do tiro
      const tens = ease(clamp((t - T_POUSA) / (T_TIRO - T_POUSA))), kick = 18 * esc * Math.pow(recuo, 1.5);
      const gl = (t < T_TIRO ? 0.25 + 0.45 * ease(clamp((t - 300) / 600)) : 0.7 * Math.exp(-(t - T_TIRO) / 700) + 0.15) * fimA;
      sheriff.style.translate = (-ux * kick).toFixed(1) + 'px ' + (-uy * kick).toFixed(1) + 'px';
      sheriff.style.rotate = (-(ux >= 0 ? 1 : -1) * 4 * Math.pow(recuo, 1.3)).toFixed(2) + 'deg';
      sheriff.style.scale = String(1 + 0.04 * tens * (t < T_TIRO ? 1 : Math.exp(-(t - T_TIRO) / 300)));
      sheriff.style.filter = bfS + 'drop-shadow(0 0 ' + (4 + 14 * gl).toFixed(1) + 'px rgba(' + OURO + ',' + (0.3 + 0.6 * gl).toFixed(2) + '))' + (flashS > 0.02 ? ' brightness(' + (1 + 0.6 * flashS * (calmo ? 0.4 : 1)).toFixed(2) + ')' : '');
      M = { x: M0.x - ux * kick, y: M0.y - uy * kick };
      // alvo: treme sob a mira (antes do tiro)
      if (!elim.ativo(t)) {
        const medo = (elimina ? 1 : 0.5) * ease(clamp((t - T_MIRA) / 400)) * (t < T_TIRO ? 1 : 0), sh = calmo ? 0 : medo * 1.4 * esc;
        alvo.style.translate = rnd(-sh, sh).toFixed(1) + 'px ' + rnd(-sh, sh).toFixed(1) + 'px';
        alvo.style.filter = medo > 0.02 ? bfA + 'drop-shadow(0 0 ' + (6 * medo).toFixed(1) + 'px rgba(' + SANGUE + ',' + (0.7 * medo).toFixed(2) + '))' : '';
      }

      clima.fundo(g, t, a, dt);
      escurecer(g, W, H, 0.3 * a, [{ x: S.x, y: S.y, rx: rs.width * 0.9, ry: rs.height * 0.85 }, { x: T.x, y: T.y, rx: rt.width * 0.9, ry: rt.height * 0.85 }, { x: Z.x, y: Z.y, rx: dS * 2.4, ry: dS * 2.2 }]);
      // distintivo e olhos brilhando, ícone do poder pulsando
      if (t >= T_KIRA && t < T_KIRA + 420) { const u = (t - T_KIRA) / 420, p = pontoArte(rs, ESTRELA, -ux * kick, -uy * kick); brilhoKira(g, p.x, p.y, 34 * esc * Math.sin(Math.PI * Math.min(1, u * 1.2)), u * 1.4, 1 - ease(clamp((u - 0.6) / 0.4))); }
      if (t >= T_OLHOS && t < T_OLHOS + 260) { const u = (t - T_OLHOS) / 260; OLHOS.forEach(function (o, k) { const p = pontoArte(rs, o, -ux * kick, -uy * kick); brilhoKira(g, p.x, p.y, 13 * esc * Math.sin(Math.PI * clamp(u * 1.3 - k * 0.15)), 0.3, 1); }); }
      if (t >= T_PODER && t < T_TIRO + 300) { const p = pontoArte(rs, PODER, -ux * kick, -uy * kick), pu = 0.5 + 0.5 * Math.sin((t - T_PODER) / 90), al = clamp((t - T_PODER) / 150) * (t < T_TIRO ? 1 : 1 - (t - T_TIRO) / 300); g.save(); g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, rs.width * 0.26); gr.addColorStop(0, 'rgba(' + OURO + ',' + (0.55 * al * (0.6 + 0.4 * pu)).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + OURO + ',0)'); g.fillStyle = gr; g.fillRect(p.x - rs.width * 0.3, p.y - rs.width * 0.3, rs.width * 0.6, rs.width * 0.6); g.restore(); }
      // o dado
      const br = t >= T_POUSA ? (t < T_TIRO ? 0.6 + 0.4 * Math.sin((t - T_POUSA) / 70) : Math.max(0, 1 - (t - T_TIRO) / 400)) : 0;
      const daA = 1 - ease(clamp((t - T_TIRO) / 220));
      if (daA > 0.01) { g.save(); g.globalAlpha = daA; dado.desenhar(g, t, br, corRes); g.restore(); }
      // mira
      if (t >= T_MIRA && t < T_TIRO + 200) {
        const u = clamp((t - T_MIRA) / (T_TIRO - T_MIRA)), r = lerp(rt.width * 0.95, rt.width * 0.3, easeOut(u)), deriva = elimina ? 0 : ease(clamp((u - 0.5) / 0.5));
        const mx = lerp(T.x, Rico.x, deriva), my = lerp(T.y, Rico.y, deriva) - rt.height * 0.04, al = clamp((t - T_MIRA) / 150) * (t < T_TIRO ? 1 : 1 - (t - T_TIRO) / 200);
        mira(g, mx + (calmo ? 0 : Math.sin(t / 70) * 2 * esc), my + (calmo ? 0 : Math.cos(t / 90) * 2 * esc), r, (1 - u) * 0.8, elimina ? 'rgb(255,70,80)' : 'rgb(220,215,230)', al);
      }
      passoPt(LF, dt); desenharPt(g, LF);
      elim.desenhar(g, t);
      // o tiro
      if (tTiro != null) {
        const s = t - tTiro;
        clarao(g, M.x, M.y, angU, 30 * esc * (1 - clamp(s / 120)), 1 - clamp(s / 140));
        tiroLinha(g, M, elimina ? { x: elim.C0.x, y: elim.C0.y } : Emiss, s, esc);
        if (s < 120) { g.globalAlpha = 0.45 * (1 - s / 120); linhasVel(g, M.x, M.y, W, H, 40, Math.min(W, H) * 0.06, '#fff', 21, 1); g.globalAlpha = 1; }
        if (dt > 0 && s < 1100 && Math.random() < 0.35) pt(LF, { f: 'fumaca', add: false, cor: 'rgba(225,215,200,A)', x: M.x, y: M.y, vx: rnd(-10, 10), vy: -rnd(30, 60) * esc, atr: 1, s: rnd(4, 7) * esc, fim: 2.4, life: rnd(600, 900) });
      }
      passoPt(L, dt); desenharPt(g, L); passoAneis(g, aneis, dt);
      const hb = clima.frente(g, t, a);
      pops(g, txt, t);
      if (op.titulo !== false && banner) {
        const u0 = t - 150, bw = clamp(dist * 0.9 + 200, 320, W * 0.92) * eb, bh = 56 * eb;
        faixa(g, clamp((S.x + T.x) / 2, bw / 2, W - bw / 2), Math.max(bh * 0.8 + hb, Math.min(rs.top, rt.top) - 26 * eb), Math.min(bw, W * 0.94), bh, typeof op.titulo === 'string' ? op.titulo : 'I MAGNUM', 'DUELISTA · ROLA O D6', u0 / 260, (u0 - (T_LANCA - 100)) / 240);
      }
    }
    function limpar() { restS(false); restA(elimina && op.manter !== false); if (op.onFim) { try { op.onFim(); } catch (x) { console.error(x); } } }
    return rodar(FIM, ev, desenhar, limpar, calmo, op).then(() => ({ dado: valor, eliminou: elimina, restaurar: function () { if (elimina) alvo.style.visibility = ''; } }));
  }

  /* ---------------- PODER (defesa): DUELISTA ---------------- */
  function duelista(sheriff, atacante, op) {
    op = Object.assign({ som: true, volume: 0.8, titulo: true, manter: true, sepia: true }, op);
    if (!sheriff || !atacante) return Promise.resolve(null);
    const calmo = op.calmo != null ? !!op.calmo : calmoSistema, snd = sonoriza(op), nP = calmo ? 0.5 : 1;
    const valor = op.dado >= 1 && op.dado <= 6 ? Math.round(op.dado) : 1 + Math.floor(Math.random() * 6), acertou = valor <= 3, morre = !acertou && op.eliminado !== false;
    const rs = caixa(sheriff), ra = caixa(atacante), W = global.innerWidth, H = global.innerHeight, S = centro(rs), A = centro(ra);
    const dx = A.x - S.x, dy = A.y - S.y, dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist, px = -uy, py = ux, angU = Math.atan2(uy, ux);   // u: do SHERIFF para quem ataca
    const esc = escDe(rs), eb = clamp(esc, 0.8, 1.4), extS = Math.abs(ux) * rs.width / 2 + Math.abs(uy) * rs.height / 2, extA = Math.abs(ux) * ra.width / 2 + Math.abs(uy) * ra.height / 2;
    const M0 = op.cano ? pontoArte(rs, op.cano) : { x: S.x + ux * extS * 0.92, y: S.y + uy * extS * 0.92 + rs.height * 0.08 };
    const dS = clamp(ra.width * 0.36, 36, 96), Z = lugarDoDado(A, S, dS, W, H), qy = py > 0 ? -1 : 1;
    const gap = dist - extA - extS, reach = clamp(gap * 0.6, 10 * esc, 110 * esc), rec = 22 * esc;
    const T_PODER = 160, T_SINO = 300, T_LANCA = 480, T_POUSA = T_LANCA + 780, T_AVANCA = T_POUSA + 140, T_SAQUE = T_POUSA + 380, T_TIRO = T_SAQUE + 90, FIM = acertou ? T_POUSA + 950 : T_TIRO + 1550;
    const restS = guarda(sheriff), restA = guarda(atacante), bfS = filtroBase(sheriff), bfA = filtroBase(atacante);
    let L = [], LF = [], aneis = [], txt = [], banner = false, recuo = 0, tTiro = null, M = M0, flashS = 0, encolhe = 0, oaAtual = 0;
    const clima = cenario(W, H, ux), elim = eliminacao(atacante, op, snd, calmo, L, LF, aneis);
    const dado = criaDado({ x: A.x, y: A.y - ra.height * 0.12 }, Z, dS, valor, T_LANCA, T_POUSA - T_LANCA, function (nome, i, x, y) {
      snd('quica', i); for (let k = 0; k < 4 * nP; k++) pt(LF, { f: 'fumaca', add: false, cor: 'rgba(170,130,90,A)', x: x + rnd(-0.4, 0.4) * dS, y: y + dS * 0.5, vx: rnd(-50, 50) * esc, vy: -rnd(10, 40) * esc, atr: 2, s: rnd(5, 9) * esc, fim: 2, life: rnd(350, 600) });
    });
    const corRes = acertou ? '120,200,255' : SANGUE;
    const offA = t => {   // quem ataca, ao longo de -u (em direção ao SHERIFF): prepara, e só avança se o dado falhar (e é parado no meio)
      if (t < T_AVANCA || acertou) return -rec * ease(clamp(t / 400));
      return lerp(-rec, reach * 0.55, Math.pow(clamp((t - T_AVANCA) / (T_TIRO - T_AVANCA)), 1.6));
    };
    const extra = function (g, tipo) {   // quadro de impacto: o saque mais rápido do Oeste
      const cc = tipo === 'pos' ? '#0c0704' : '#fff';
      g.strokeStyle = cc; g.lineCap = 'round'; g.lineWidth = 8 * esc; g.beginPath(); g.moveTo(M.x, M.y); g.lineTo(A.x, A.y); g.stroke();
      g.fillStyle = cc; estrelaImpacto(g, M.x, M.y, 70 * esc, 10, angU, 3); g.fill(); estrelaImpacto(g, A.x, A.y, 110 * esc, 12, 0.2, 7); g.fill();
    };
    const ev = [
      { t: 0, fn: () => { snd('vento', FIM / 1000); snd('twang'); } },
      { t: 120, fn: () => { banner = true; if (op.titulo !== false) snd('faixa'); } },
      { t: T_PODER, fn: () => { snd('poder'); const p = pontoArte(rs, PODER); anel(aneis, p.x, p.y, 260 * esc, 'rgb(' + OURO + ')', 4 * esc, 0.9, rs.width * 0.12); } },
      { t: T_SINO, fn: () => snd('sino') },
      { t: T_LANCA - 160, fn: () => snd('agita') },
      { t: T_LANCA, fn: () => snd('lanca') },
      { t: T_POUSA, fn: P => {
        snd(acertou ? 'acertou' : 'sucesso'); anel(aneis, Z.x, Z.y, 380 * esc, 'rgb(' + corRes + ')', 5 * esc, 0.9, dS * 0.6);
        txt.push({ t0: P.t, x: clamp(Z.x, 70 * esc, W - 70 * esc), y: Z.y + dS * 1.05, txt: acertou ? 'ACERTA' : 'FALHOU', tam: 30 * esc, rot: -0.05, fill: acertou ? '#dff2ff' : '#ffe08a', stroke: acertou ? '#1d4b78' : '#7a0f1f', life: acertou ? 900 : T_TIRO - T_POUSA + 140, rise: 0 });
        txt.push({ t0: P.t + 60, x: Z.x + dS * 0.78, y: Z.y - dS * 0.72, txt: String(valor), tam: 34 * esc, rot: 0.1, fill: '#fff', stroke: 'rgb(' + corRes + ')', life: acertou ? 900 : T_TIRO - T_POUSA + 80, rise: 0 });
        if (acertou) { encolhe = 1; }
        if (op.onDado) { try { op.onDado({ dado: valor, acertou: acertou }); } catch (x) { console.error(x); } }
      } }
    ];
    if (!acertou) ev.push(
      { t: T_AVANCA, fn: () => snd('lanca') },
      { t: T_SAQUE - 50, fn: () => snd('silencio') },
      { t: T_SAQUE, fn: P => { snd('saque'); flashS = 0.8; txt.push({ t0: P.t, x: clamp(S.x, 70 * esc, W - 70 * esc), y: Math.max(40 * esc, rs.top - 4 * esc), txt: 'SAQUE!', tam: 46 * esc, rot: -0.1, fill: '#ffe08a', stroke: '#7a2a10', life: 520, rise: 0, sk: -0.2 }); } },
      { t: T_TIRO, fn: P => {
        snd('tiro'); snd('acerto'); tTiro = P.t; recuo = 1; flashS = 1; P.tremor = 12; fumacaCano(LF, M, ux, uy, esc, 10 * nP);
        P.hit(140); P.lento(440, 0.3, 140); P.impacto([['neg', 45], ['pos', 35], ['inv', 30]], A.x, A.y, extra);
        txt.push({ t0: P.t, x: clamp(M.x + ux * 10 * esc, 60 * esc, W - 60 * esc), y: Math.max(40 * esc, M.y - rs.height * 0.32), txt: 'BANG!', tam: 64 * esc, rot: -0.14 * (ux >= 0 ? 1 : -1), fill: '#fff2cf', stroke: '#8a2a10', life: 620, rise: 0, sk: -0.15 });
        pt(L, { f: 'caco', add: false, cor: '#d9a441', x: M.x - ux * 14 * esc, y: M.y, vx: -ux * rnd(80, 160) * esc, vy: -rnd(260, 380) * esc, ay: 1200 * esc, atr: 0.3, s: 4 * esc, fim: 1, rot: 0, vr: 18, life: 650 });
        if (morre) elim.iniciar(P.t, M, { x: -ux * oaAtual, y: -uy * oaAtual });   // arena: quem é imortal leva o tiro e continua
        if (op.onImpacto) { try { op.onImpacto({ dado: valor, eliminou: morre }); } catch (x) { console.error(x); } }
      } },
      { t: T_TIRO + 420, fn: () => snd('capsula') }
    );

    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, fimA = 1 - ease(clamp((t - (FIM - 450)) / 450));
      const a = ease(clamp(t / 450)) * fimA; P.sepia = op.sepia === false ? 0 : a;
      recuo = Math.max(0, recuo - dt * 3.2); flashS = Math.max(0, flashS - dt * 5); encolhe = Math.max(0, encolhe - dt * 2.5);
      const kick = 18 * esc * Math.pow(recuo, 1.5), gl = (0.25 + 0.5 * ease(clamp((t - T_PODER) / 400))) * fimA;
      const sh = acertou && t >= T_POUSA && !calmo ? 3 * esc * encolhe : 0;   // o atacante acertou: o SHERIFF vai levar o golpe
      sheriff.style.translate = (-ux * kick + rnd(-sh, sh)).toFixed(1) + 'px ' + (-uy * kick + rnd(-sh, sh)).toFixed(1) + 'px';
      sheriff.style.rotate = (-(ux >= 0 ? 1 : -1) * 4 * Math.pow(recuo, 1.3)).toFixed(2) + 'deg';
      sheriff.style.filter = bfS + 'drop-shadow(0 0 ' + (4 + 14 * gl).toFixed(1) + 'px rgba(' + OURO + ',' + (0.3 + 0.6 * gl).toFixed(2) + '))' + (flashS > 0.02 ? ' brightness(' + (1 + 0.6 * flashS * (calmo ? 0.4 : 1)).toFixed(2) + ')' : '');
      M = { x: M0.x - ux * kick, y: M0.y - uy * kick };
      if (!elim.ativo(t)) {
        oaAtual = offA(t) * (acertou ? fimA : 1); const ga = 0.85 * ease(clamp(t / 400)) * fimA;
        atacante.style.translate = (-ux * oaAtual).toFixed(1) + 'px ' + (-uy * oaAtual).toFixed(1) + 'px';
        atacante.style.filter = ga > 0.02 ? bfA + 'drop-shadow(0 0 ' + (4 + 10 * ga).toFixed(1) + 'px rgba(255,70,90,' + (0.3 + 0.5 * ga).toFixed(2) + '))' : '';
      }

      clima.fundo(g, t, a, dt);
      escurecer(g, W, H, 0.3 * a, [{ x: S.x, y: S.y, rx: rs.width * 0.9, ry: rs.height * 0.85 }, { x: A.x - ux * oaAtual, y: A.y - uy * oaAtual, rx: ra.width * 0.9, ry: ra.height * 0.85 }, { x: Z.x, y: Z.y, rx: dS * 2.4, ry: dS * 2.2 }]);
      if (t >= T_PODER && t < FIM) { const p = pontoArte(rs, PODER, -ux * kick, -uy * kick), pu = 0.5 + 0.5 * Math.sin((t - T_PODER) / 90), al = clamp((t - T_PODER) / 150) * fimA; g.save(); g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, rs.width * 0.26); gr.addColorStop(0, 'rgba(' + OURO + ',' + (0.55 * al * (0.6 + 0.4 * pu)).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + OURO + ',0)'); g.fillStyle = gr; g.fillRect(p.x - rs.width * 0.3, p.y - rs.width * 0.3, rs.width * 0.6, rs.width * 0.6); g.restore(); }
      if (!acertou && t >= T_POUSA + 80 && t < T_POUSA + 380) { const u = (t - T_POUSA - 80) / 300; OLHOS.forEach(function (o, k) { const p = pontoArte(rs, o, -ux * kick, -uy * kick); brilhoKira(g, p.x, p.y, 14 * esc * Math.sin(Math.PI * clamp(u * 1.2 - k * 0.12)), 0.3, 1); }); }   // os olhos do velho brilham: é hora do saque
      const br = t >= T_POUSA ? Math.max(0, (0.6 + 0.4 * Math.sin((t - T_POUSA) / 70)) * (acertou ? 1 - clamp((t - T_POUSA) / 800) : t < T_TIRO ? 1 : 1 - (t - T_TIRO) / 400)) : 0;
      const daA = acertou ? 1 - ease(clamp((t - T_POUSA - 500) / 350)) : 1 - ease(clamp((t - T_TIRO) / 220));
      if (daA > 0.01) { g.save(); g.globalAlpha = daA; dado.desenhar(g, t, br, corRes); g.restore(); }
      passoPt(LF, dt); desenharPt(g, LF);
      elim.desenhar(g, t);
      if (tTiro != null) {
        const s = t - tTiro;
        clarao(g, M.x, M.y, angU, 30 * esc * (1 - clamp(s / 120)), 1 - clamp(s / 140));
        tiroLinha(g, M, { x: elim.C0.x - ux * oaAtual, y: elim.C0.y - uy * oaAtual }, s, esc);
        if (s < 120) { g.globalAlpha = 0.45 * (1 - s / 120); linhasVel(g, M.x, M.y, W, H, 40, Math.min(W, H) * 0.06, '#fff', 21, 1); g.globalAlpha = 1; }
        if (dt > 0 && s < 1100 && Math.random() < 0.35) pt(LF, { f: 'fumaca', add: false, cor: 'rgba(225,215,200,A)', x: M.x, y: M.y, vx: rnd(-10, 10), vy: -rnd(30, 60) * esc, atr: 1, s: rnd(4, 7) * esc, fim: 2.4, life: rnd(600, 900) });
      }
      passoPt(L, dt); desenharPt(g, L); passoAneis(g, aneis, dt);
      const hb = clima.frente(g, t, a);
      pops(g, txt, t);
      if (op.titulo !== false && banner) {
        const u0 = t - 120, bw = clamp(dist * 0.9 + 200, 320, W * 0.92) * eb, bh = 56 * eb;
        faixa(g, clamp((S.x + A.x) / 2, bw / 2, W - bw / 2), Math.max(bh * 0.8 + hb, Math.min(rs.top, ra.top) - 26 * eb), Math.min(bw, W * 0.94), bh, typeof op.titulo === 'string' ? op.titulo : 'DUELISTA', 'O ATACANTE ROLA O D6', u0 / 260, (u0 - (T_LANCA - 220)) / 240);
      }
    }
    function limpar() { restS(false); restA(morre && op.manter !== false); if (op.onFim) { try { op.onFim(); } catch (x) { console.error(x); } } }
    return rodar(FIM, ev, desenhar, limpar, calmo, op).then(() => ({ dado: valor, acertou: acertou, eliminou: morre, restaurar: function () { if (morre) atacante.style.visibility = ''; } }));
  }

  /* ---------------- SÓ A ELIMINAÇÃO (para usar em outras regras do jogo) ---------------- */
  function eliminadoPeloSheriff(carta, op) {
    op = Object.assign({ som: true, volume: 0.8, manter: true }, op);
    if (!carta) return Promise.resolve(null);
    const calmo = op.calmo != null ? !!op.calmo : calmoSistema, snd = sonoriza(op), W = global.innerWidth, H = global.innerHeight;
    const rc = caixa(carta), C = centro(rc), esc = escDe(rc);
    let de = op.de;
    if (de && typeof de.getBoundingClientRect === 'function') de = centro(de.getBoundingClientRect());
    else if (typeof de === 'number') de = { x: C.x - Math.cos(de) * rc.width * 2, y: C.y - Math.sin(de) * rc.width * 2 };
    else if (!de || de.x == null) de = { x: C.x < W / 2 ? W + 40 : -40, y: C.y - rc.height * 0.1 };
    const rest = guarda(carta);
    let L = [], LF = [], aneis = [], txt = [], tTiro = null;
    const elim = eliminacao(carta, op, snd, calmo, L, LF, aneis), FIM = 1650;
    const ev = [{ t: 0, fn: () => snd('engatilha') }, { t: 190, fn: () => snd('silencio') },
      { t: 250, fn: P => { snd('tiro'); snd('acerto'); tTiro = P.t; P.hit(110); P.impacto([['neg', 45], ['inv', 30]], C.x, C.y, null); P.tremor = 9; elim.iniciar(P.t, de, { x: 0, y: 0 }); txt.push({ t0: P.t, x: clamp(C.x, 60 * esc, W - 60 * esc), y: Math.max(40 * esc, rc.top - 10 * esc), txt: 'BANG!', tam: 56 * esc, rot: -0.12, fill: '#fff2cf', stroke: '#8a2a10', life: 600, rise: 0, sk: -0.15 }); if (op.onImpacto) { try { op.onImpacto({ eliminou: true }); } catch (x) { console.error(x); } } } }];
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt;
      if (t < 250) mira(g, C.x, C.y - rc.height * 0.04, lerp(rc.width * 0.9, rc.width * 0.3, easeOut(t / 250)), (1 - t / 250) * 0.8, 'rgb(255,70,80)', clamp(t / 80));
      passoPt(LF, dt); desenharPt(g, LF); elim.desenhar(g, t);
      if (tTiro != null) tiroLinha(g, de, C, t - tTiro, esc);
      passoPt(L, dt); desenharPt(g, L); passoAneis(g, aneis, dt); pops(g, txt, t);
    }
    function limpar() { rest(op.manter !== false); if (op.onFim) { try { op.onFim(); } catch (x) { console.error(x); } } }
    return rodar(FIM, ev, desenhar, limpar, calmo, op).then(() => ({ eliminou: true, restaurar: function () { carta.style.visibility = ''; } }));
  }

  Efeitos.magnum = magnum;
  Efeitos.duelista = duelista;
  Efeitos.eliminadoPeloSheriff = eliminadoPeloSheriff;
})(typeof window !== 'undefined' ? window : this);
