/* Integrado à arena GOGHOS (v0.67.0): cancelamento e pausa da arena no motor de cena e posições pela moldura real da carta (GoghosCardShape). */
/*!
 * ESQUIVA padrão da classe ASSASSINO, exclusiva do tributo deles (JS puro, sem áudio externo: tudo desenhado em canvas e sintetizado com Web Audio)
 *
 *   await Efeitos.esquiva(cartaAssassino, cartaInimiga, opções);
 *   // o golpe vem, o olho do assassino brilha e o tempo quase para; ele some numa sombra e deixa uma imagem para trás,
 *   // o golpe atravessa a imagem, que se parte ao meio e vira fumaça ("ERROU"); ele reaparece de lado e volta para o lugar.
 *   // devolve { esquivou: true, lado }
 *
 *   // sem carta inimiga (golpe vindo de um lado da tela, ou de um ângulo em radianos):
 *   await Efeitos.esquiva(assassino, { de: 'direita' });   // 'cima' | 'baixo' | 'esquerda' | 'direita' | ângulo   (padrão: vem do centro da tela)
 *
 * Opções
 *   cor          '170,110,255'  cor do assassino em "r,g,b" (violeta de sombra); a fumaça usa a mesma cor, quase preta
 *   corAtaque    '255,70,90'    cor do golpe que vem
 *   titulo       true           faixa "ESQUIVA!" (ou um texto seu)      sub  'TRIBUTO DO ASSASSINO'  (texto da faixa pequena)
 *   rotulo       'ERROU'        texto que sobe onde ele estava (false esconde)
 *   lado         1 | -1         para que lado ele esquiva (padrão: o lado com mais espaço na tela)
 *   olho         [0.5, 0.33]    onde fica o olho na arte da carta (fração da largura/altura), para o brilho
 *   onEsquiva({esquivou}) no instante em que o golpe atravessa a imagem (aplique aqui a regra do jogo; onImpacto também funciona)   onFim()
 *   som true · volume 0.8 · calmo (segue prefers-reduced-motion: sem hit-stop, sem câmera lenta, sem quadros piscando, sem tremor, esquiva mais curta)
 *
 * Use com <script src="assassino-esquiva.js"></script> (ou cole no seu código). Compartilha o namespace `Efeitos` com os outros scripts.
 * As cartas usam as propriedades CSS translate/scale/rotate/filter durante o efeito e voltam ao normal no fim (a carta sempre termina no lugar).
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
  const rgbDe = s => { const v = String(s).split(',').map(Number); return v.length === 3 && v.every(isFinite) ? v : [170, 110, 255]; };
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
  function lamina(g, x0, y0, x1, y1, w, cor, a) {   // golpe em forma de cometa: fino na cauda, grosso na ponta, núcleo branco
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, nx = -uy, ny = ux;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a;
    const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(' + cor + ',0)'); gr.addColorStop(0.7, 'rgba(' + cor + ',.85)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + dx * 0.82 + nx * w / 2, y0 + dy * 0.82 + ny * w / 2); g.lineTo(x1 + ux * w * 0.5, y1 + uy * w * 0.5); g.lineTo(x0 + dx * 0.82 - nx * w / 2, y0 + dy * 0.82 - ny * w / 2); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = Math.max(1.5, w * 0.16); g.lineCap = 'round'; g.beginPath(); g.moveTo(x0 + dx * 0.35, y0 + dy * 0.35); g.lineTo(x1, y1); g.stroke();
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
      else if (p.f === 'fumaca') {   // fumaça macia (borda some aos poucos)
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
  const Som = {
    alerta: function (t) { sopro(t, 0.6, 220, 1100, 2, 0.1, 0.8); tom(t, 'sine', 72, 60, 0.6, 0.16); },   // respiração contida
    golpe: function (t) { sopro(t, 0.26, 500, 5200, 1.6, 0.38, 0.85); tom(t, 'sawtooth', 110, 640, 0.24, 0.14, [500, 3500]); sopro(t + 0.08, 0.2, 2500, 7000, 3, 0.2, 0.8); },
    olho: function (t) {   // "kira" + o tempo desacelerando
      tom(t, 'sine', 3520, 3520, 0.3, 0.07); tom(t, 'sine', 5274, 5274, 0.18, 0.03); cristal(t + 0.01, 2637, 0.05, 0.6);
      sopro(t, 0.45, 3000, 300, 0.8, 0.18, 0.15, 'lowpass'); tom(t, 'sine', 200, 70, 0.45, 0.18);
    },
    silencio: function (t) { duck(t, 0.06, 0.15); },
    some: function (t) { sopro(t, 0.11, 2200, 9500, 1.4, 0.6, 0.25, 'highpass'); sopro(t, 0.16, 900, 4000, 2, 0.26, 0.3); tom(t, 'sine', 900, 2600, 0.08, 0.05); },   // SHUN
    passa: function (t) {   // o golpe corta o ar e a imagem se desfaz
      sopro(t, 0.32, 6500, 700, 1, 0.55, 0.04); tom(t, 'sine', 150, 48, 0.3, 0.5); sopro(t, 0.2, 2500, 200, 0.7, 0.3, 0.05, 'lowpass');
      for (let k = 0; k < 5; k++) cristal(t + 0.02 + k * 0.03, 1800 + rnd(0, 2600), 0.045, 0.5);
      sopro(t + 0.05, 0.6, 1400, 300, 0.7, 0.12, 0.3, 'lowpass');
    },
    faixa: function (t) { sopro(t, 0.28, 300, 3200, 1.2, 0.3, 0.6); tom(t + 0.22, 'square', 520, 520, 0.05, 0.05); },
    errou: function (t) { tom(t, 'square', 523, 523, 0.08, 0.035, [2200, 900]); tom(t + 0.1, 'square', 392, 392, 0.16, 0.035, [2200, 600]); },
    volta: function (t) { sopro(t, 0.11, 1500, 7500, 1.5, 0.45, 0.35, 'highpass'); },
    pouso: function (t) { sopro(t, 0.25, 900, 180, 0.8, 0.3, 0.08, 'lowpass'); tom(t, 'sine', 120, 60, 0.15, 0.32); },
    brilho: function (t) {   // "shing" da lâmina
      const f0 = 2350;
      [1, 2.76, 5.4].forEach(function (m, i) { tom(t, 'sine', f0 * m, f0 * m, 0.7 / (1 + i * 0.6), 0.07 / (1 + i * 0.6)); tom(t, 'sine', f0 * m * 1.008, f0 * m * 1.008, 0.6 / (1 + i * 0.6), 0.04 / (1 + i * 0.6)); });
      sopro(t, 0.18, 5000, 9000, 3, 0.1, 0.2);
    }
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
      const pos = im.tipo === 'pos'; g.fillStyle = pos ? '#fff' : '#05070c'; g.fillRect(0, 0, W, H);
      linhasVel(g, im.fx, im.fy, W, H, 80, R * 0.04, pos ? '#05070c' : '#fff', im.seed, 1.5);
      if (im.extra) im.extra(g, im.tipo);
    }
    g.restore();
  }
  function rodar(FIM, evs, desenhar, limpar, calmo, op, inicio = 0, ritmo = 1) {   // op: opções da arena (signal, encerrar, pausado); inicio/ritmo: modo contato
    op = op || {};   // linha do tempo + hit-stop + câmera lenta + quadros de impacto
    return new Promise(function (resolve) {
      const W = global.innerWidth, H = global.innerHeight, dpr = Math.min(global.devicePixelRatio || 1, 2);
      const cv = document.createElement('canvas'); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99999 });
      document.body.appendChild(cv);
      const g = cv.getContext('2d'), P = { g: g, cv: cv, W: W, H: H, t: inicio, r: 0, dt: 0, hs: 0, tremor: 0, sx: 0, sy: 0, imps: [], calmo: calmo, l0: 0, l1: 0, lf: 1 };
      P.hit = function (ms) { if (!calmo) P.hs = Math.max(P.hs, ms); };
      P.lento = function (ms, f, atraso) { if (!calmo) { P.l0 = P.r + (atraso || 0); P.l1 = P.l0 + ms; P.lf = f; } };   // câmera lenta que volta ao normal suavemente
      P.impacto = function (seq, fx, fy, extra) { let a = P.r; seq.forEach(function (s) { P.imps.push({ tipo: s[0], r0: a, r1: a + s[1], fx: fx, fy: fy, extra: extra, seed: (Math.random() * 1e6) | 0 }); a += s[1]; }); };
      evs.sort(function (a, b) { return a.t - b.t; });
      let pi = 0, ult = performance.now(), mb = 'normal', parado = false;
      const parar = function () { if (parado) return; parado = true; try { limpar(P); } catch (e) { console.error(e); } cv.remove(); resolve(); };
      if (op.controle) op.controle.parar = parar;   // arena: outro golpe na mesma carta encerra esta esquiva na hora, já limpa
      while (pi < evs.length && evs[pi].t < inicio) pi++;   // contato: o golpe já chegou, a leitura do golpe fica para trás
      function quadro(agora) {
        if (parado) return;
        if (op.signal?.aborted || op.encerrar?.()) { parar(); return; }   // arena: ação cancelada ou efeitos desligados
        if (op.pausado?.()) { ult = agora; global.requestAnimationFrame(quadro); return; }   // arena: pausa, janela aberta ou aba oculta
        const real = Math.min(0.05, Math.max(0, (agora - ult) / 1000)); ult = agora; P.r += real * 1000;
        let dt = real; if (P.hs > 0) { P.hs -= real * 1000; dt = 0; } else if (P.r >= P.l0 && P.r < P.l1) dt = real * lerp(P.lf, 1, ease((P.r - P.l0) / (P.l1 - P.l0)));
        P.dt = dt * ritmo; P.t += P.dt * 1000;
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
        else parar();
      }
      if (inicio) quadro(ult);   // contato: some já no primeiro quadro, sem esperar o próximo
      else global.requestAnimationFrame(quadro);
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

  /* ---------------- ESQUIVA ---------------- */
  function meiaCarta(w, h, ux, uy, s) {   // clip-path com a metade da carta de um lado da linha do golpe (a linha passa pelo centro)
    const cx = w / 2, cy = h / 2, nx = -uy, ny = ux, pts = [[0, 0], [w, 0], [w, h], [0, h]], out = [];
    const lado = p => ((p[0] - cx) * nx + (p[1] - cy) * ny) * s;
    for (let i = 0; i < 4; i++) {
      const a = pts[i], b = pts[(i + 1) % 4], da = lado(a), db = lado(b);
      if (da >= 0) out.push(a);
      if ((da >= 0) !== (db >= 0)) { const k = da / (da - db); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); }
    }
    return 'polygon(' + out.map(p => p[0].toFixed(1) + 'px ' + p[1].toFixed(1) + 'px').join(',') + ')';
  }
  function brilhoOlho(g, x, y, r, rot, a) {   // "kira": o olho do assassino brilha quando ele lê o golpe
    if (a <= 0.01 || r <= 0.5) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a);
    const gr = g.createRadialGradient(x, y, 0, x, y, r * 1.6); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2);
    const lg = g.createLinearGradient(x - r * 4, y, x + r * 4, y); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,.95)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = lg; g.fillRect(x - r * 4, y - Math.max(0.8, r * 0.05), r * 8, Math.max(1.6, r * 0.1));   // risco de lente
    g.translate(x, y); g.rotate(rot); faisca(g, 0, 0, r, '#fff'); g.rotate(Math.PI / 4); faisca(g, 0, 0, r * 0.45, '#fff');
    g.restore();
  }

  function esquiva(def, atq, op) {
    if (atq && typeof atq.getBoundingClientRect !== 'function') { op = Object.assign({}, atq, op); atq = null; }
    op = Object.assign({ som: true, volume: 0.8, titulo: true, sub: 'TRIBUTO DO ASSASSINO', rotulo: 'ERROU', cor: '170,110,255', corAtaque: '255,70,90', olho: [0.5, 0.33] }, op);
    if (!def) return Promise.resolve(null);
    const calmo = op.calmo != null ? !!op.calmo : calmoSistema, snd = sonoriza(op), nP = calmo ? 0.5 : 1, aoEsquivar = op.onEsquiva || op.onImpacto;
    // contato: o ataque do personagem já está chegando (arena) — só o sumiço, a imagem cortada e a volta; rapido: golpes em sequência
    const contato = !!op.contato, rapido = contato && !!op.rapido, mexeA = !!atq && !contato;
    const C = rgbDe(op.cor), EN = rgbDe(op.corAtaque), cAc = C.map(Math.round).join(','), cEn = EN.map(Math.round).join(','), cCl = clarear(C, 0.6).map(Math.round).join(','), hexEn = rgbS(EN, 1);
    const cSom = C.map(v => Math.round(v * 0.16)).join(','), fumo = 'rgba(' + cSom + ',A)';   // sombra: a cor do assassino quase preta
    const rd = def.getBoundingClientRect(), W = global.innerWidth, H = global.innerHeight, D = { x: rd.left + rd.width / 2, y: rd.top + rd.height / 2 };
    let ra, A;
    if (atq) { ra = atq.getBoundingClientRect(); A = { x: ra.left + ra.width / 2, y: ra.top + ra.height / 2 }; }
    else {   // sem carta inimiga: o golpe vem de um lado
      const de = op.de; let ang;
      if (typeof de === 'number') ang = de; else if (de === 'esquerda') ang = Math.PI; else if (de === 'direita') ang = 0; else if (de === 'cima') ang = -Math.PI / 2; else if (de === 'baixo') ang = Math.PI / 2;
      else { const cx = W / 2 - D.x, cy = H / 2 - D.y; ang = Math.hypot(cx, cy) < 40 ? -Math.PI / 2 : Math.atan2(cy, cx); }
      const dd = Math.max(rd.width, rd.height) * 1.5; A = { x: D.x + Math.cos(ang) * dd, y: D.y + Math.sin(ang) * dd }; ra = { left: A.x - rd.width / 2, top: A.y - rd.height / 2, width: rd.width, height: rd.height };
    }
    const dx = D.x - A.x, dy = D.y - A.y, dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist, px = -uy, py = ux;   // u: de quem ataca para o assassino
    const esc = clamp(Math.sqrt(rd.width * rd.height) / 260, 0.5, 1.6), eb = clamp(esc, 0.8, 1.4);
    const extD = Math.abs(ux) * rd.width / 2 + Math.abs(uy) * rd.height / 2, extA = Math.abs(ux) * ra.width / 2 + Math.abs(uy) * ra.height / 2;

    // para onde ele some: de lado (perpendicular ao golpe) e um pouco para trás, no lado com mais espaço na tela
    const alcance = function (v) {   // quanto a carta anda nessa direção sem sair mais de 15% da tela
      const fx = rd.width * 0.15, fy = rd.height * 0.15; let m = 1e9;
      if (v.x > 0.01) m = Math.min(m, (W - (rd.left + rd.width) + fx) / v.x); if (v.x < -0.01) m = Math.min(m, (rd.left + fx) / -v.x);
      if (v.y > 0.01) m = Math.min(m, (H - (rd.top + rd.height) + fy) / v.y); if (v.y < -0.01) m = Math.min(m, (rd.top + fy) / -v.y);
      return Math.max(0, m);
    };
    const quer = Math.max(rd.width, rd.height * 0.6) * (calmo ? 0.6 : 1);
    let lado = 1, V = null, nota = -1;   // testa os dois lados, recuando mais ou menos, e fica com o que cabe melhor na tela (recuar um pouco tem preferência)
    [1, -1].forEach(function (s) {
      if ((op.lado === 1 || op.lado === -1) && s !== op.lado) return;
      [0.57, 0.3, 0].forEach(function (tras) {
        const vx = px * s * 0.82 + ux * tras, vy = py * s * 0.82 + uy * tras, l = Math.hypot(vx, vy) || 1, v = { x: vx / l, y: vy / l }, al = alcance(v), n = Math.min(al, quer) * (1 + 0.12 * tras) + 0.02 * Math.min(al, quer * 3);   // no empate, vai para onde sobra mais espaço
        if (n > nota + 0.5) { nota = n; lado = s; V = v; }
      });
    });
    const dEsq = Math.max(quer * 0.5, Math.min(quer, alcance(V)));
    const N = { x: D.x + V.x * dEsq, y: D.y + V.y * dEsq };   // onde ele reaparece enquanto o golpe passa

    const T_GOLPE = 360, T_OLHO = 430, T_SOME = 540, T_CHEGA = 620, T_IMP = 650, T_VOLTA = T_IMP + 400, T_PRONTO = T_VOLTA + 110, T_BRILHO = T_PRONTO + 130, FIM = T_PRONTO + (rapido ? 420 : 900), T_INI = contato ? T_SOME - 20 : 0;
    const gap = dist - extA - extD * 0.6, reach = clamp(gap * 0.7, 10 * esc, 120 * esc), rec = 22 * esc;
    const forma = (tau, a, b) => tau < 0 ? 0 : (1 - Math.exp(-tau / a)) * Math.exp(-tau / b);   // sobe rápido e decai
    const offA = t => {   // carta inimiga ao longo de u: recua, avança, passa do ponto (acertou o vazio) e volta
      if (t < T_GOLPE) return -rec * ease(clamp(t / T_GOLPE));
      if (t < T_IMP) return lerp(-rec, reach, Math.pow((t - T_GOLPE) / (T_IMP - T_GOLPE), 2.2));
      return (reach + 34 * esc * forma(t - T_IMP, 60, 280)) * (1 - ease(clamp((t - T_IMP - 300) / 520)));
    };
    const offD = t => {   // 0 = no lugar, 1 = no ponto da esquiva
      if (t < T_SOME) return 0;
      if (t < T_CHEGA) return easeOut((t - T_SOME) / (T_CHEGA - T_SOME));
      if (t < T_VOLTA) return 1 + 0.03 * Math.sin((t - T_CHEGA) / 60);
      if (t < T_PRONTO) return 1 - Math.pow((t - T_VOLTA) / (T_PRONTO - T_VOLTA), 2);
      return -0.07 * forma(t - T_PRONTO, 25, 160);   // derrapa um tiquinho ao voltar
    };
    const sombra = t => t < T_SOME - 10 ? 0 : t < T_SOME + 30 ? ease((t - T_SOME + 10) / 40) : t < T_IMP ? 1 : t < T_IMP + 220 ? 1 - ease((t - T_IMP) / 220) : t < T_VOLTA - 30 ? 0 : t < T_VOLTA ? 0.8 * ease((t - T_VOLTA + 30) / 30) : t < T_PRONTO ? 0.8 : 0.8 * (1 - ease(clamp((t - T_PRONTO) / 160)));

    const bfD = filtroBase(def), fD0 = def.style.filter, posD0 = def.style.position, zD0 = def.style.zIndex;
    const estD = (prop, v) => def.style.setProperty(prop, v);   // por setProperty: a arena protege a carta defendida do tremor de dano do golpe
    const bfA = atq ? filtroBase(atq) : '', fA0 = atq ? atq.style.filter : '', posA0 = atq ? atq.style.position : '', zA0 = atq ? atq.style.zIndex : '';
    if (global.getComputedStyle(def).position === 'static') def.style.position = 'relative'; def.style.zIndex = 99997;
    if (mexeA) { if (global.getComputedStyle(atq).position === 'static') atq.style.position = 'relative'; atq.style.zIndex = 99997; }
    const fFant = bfD + 'saturate(.45) brightness(1.15) drop-shadow(0 0 10px rgba(' + cAc + ',.9))', fRastro = 'brightness(.12) saturate(0) drop-shadow(0 0 6px rgba(' + cAc + ',.95))';

    let L = [], LF = [], aneis = [], pops = [], rastros = [], fantA = [], metades = [], fantasma = null, gTa = -999, gTd = -999, flash = 0, banner = false, tImp = null, cur = { x: D.x, y: D.y };
    const Gx = (op.olho[0] - 0.5) * rd.width, Gy = (op.olho[1] - 0.5) * rd.height;   // o olho, em relação ao centro da carta

    const puff = function (x, y, n, v, s) { for (let i = 0; i < n * nP; i++) { const a = rnd(0, PI2), vv = rnd(0.3, 1) * v * esc; pt(LF, { f: 'fumaca', add: false, cor: fumo, x: x + rnd(-0.3, 0.3) * rd.width, y: y + rnd(-0.35, 0.35) * rd.height, vx: Math.cos(a) * vv, vy: Math.sin(a) * vv - 30 * esc, atr: 2.2, s: rnd(0.6, 1) * s * esc, fim: 2.2, life: rnd(500, 900) }); } };
    const extra = function (g, tipo) {   // quadro de impacto: o golpe corta o vazio; só o brilho do olho mostra onde ele está
      const cc = tipo === 'pos' ? '#05070c' : '#fff', L0 = Math.max(rd.width, rd.height) * 1.3;
      g.strokeStyle = cc; g.lineCap = 'round'; g.lineWidth = 10 * esc; g.beginPath(); g.moveTo(D.x - ux * L0, D.y - uy * L0); g.lineTo(D.x + ux * L0, D.y + uy * L0); g.stroke();
      g.lineWidth = 2.5 * esc; g.beginPath(); g.moveTo(D.x - ux * L0 * 1.6 + px * 16 * esc, D.y - uy * L0 * 1.6 + py * 16 * esc); g.lineTo(D.x + ux * L0 * 1.6 + px * 16 * esc, D.y + uy * L0 * 1.6 + py * 16 * esc); g.stroke();
      g.fillStyle = cc; faisca(g, N.x + Gx, N.y + Gy, 34 * esc, cc); faisca(g, N.x + Gx, N.y + Gy, 70 * esc * 0.18, cc);
    };
    const ev = [
      { t: 0, fn: () => snd('alerta') },
      { t: T_GOLPE, fn: () => { snd('golpe'); for (let i = 0; i < 10 * nP; i++) pt(L, { f: 'risco', cor: i % 2 ? '#fff' : hexEn, x: A.x + ux * extA * 0.4, y: A.y + uy * extA * 0.4, vx: rnd(-1, 1) * 380 * esc, vy: rnd(-1, 1) * 380 * esc, s: 2.2, life: 240, len: 0.06 }); } },
      { t: T_OLHO, fn: P => { snd('olho'); P.lento(280, 0.2); } },   // ele lê o golpe: o tempo quase para
      { t: T_SOME - 25, fn: () => snd('silencio') },
      { t: T_SOME, fn: P => {
        snd('some'); fantasma = clonar(def, rd, fFant); if (fantasma) fantasma.style.opacity = '0.85';
        puff(D.x, D.y, 12, 160, 30); anel(aneis, D.x, D.y, 420 * esc, 'rgb(' + cCl + ')', 3 * esc, 0.7, rd.width * 0.3);
        for (let i = 0; i < 14 * nP; i++) { const o = rnd(-0.5, 0.5); pt(L, { f: 'risco', cor: i % 3 ? 'rgb(' + cCl + ')' : '#fff', x: D.x - px * o * rd.width + V.x * rnd(0, dEsq), y: D.y - py * o * rd.width + V.y * rnd(0, dEsq), vx: V.x * rnd(700, 1300) * esc, vy: V.y * rnd(700, 1300) * esc, atr: 3, s: rnd(1.4, 2.8) * esc, life: rnd(180, 320), len: 0.05 }); }
        pops.push({ t0: P.t, x: clamp(N.x, 60 * esc, W - 60 * esc), y: clamp(N.y - rd.height * 0.5 - 6 * esc, 30 * esc, H - 30 * esc), txt: 'SHUN!', tam: 40 * esc, rot: -0.15 * lado, fill: '#fff', stroke: rgbS(C, 0.3), life: 460, rise: 0, sk: -0.2 * lado });
      } },
      { t: T_CHEGA, fn: () => puff(N.x, N.y, 7, 90, 22) },
      { t: T_IMP, fn: P => {
        snd('passa'); if (!rapido) { P.hit(70); P.lento(440, 0.35, 70); P.impacto([['neg', 50], ['inv', 26]], D.x, D.y, extra); } P.tremor = rapido ? 3 : 6; tImp = P.t;
        if (fantasma) {   // o golpe atravessa a imagem que ficou: ela se parte ao meio e vira fumaça
          metades = [1, -1].map(function (s) { const el = clonar(def, rd, fFant); if (el) { const cp = meiaCarta(rd.width, rd.height, ux, uy, s); el.style.clipPath = cp; el.style.webkitClipPath = cp; el.style.opacity = '0.85'; } return el ? { el: el, s: s } : null; }).filter(Boolean);
          fantasma.remove(); fantasma = null;
        }
        const L0 = Math.max(rd.width, rd.height) * 0.6;
        for (let i = 0; i < 18 * nP; i++) { const k = rnd(-1, 1), s = Math.random() < 0.5 ? 1 : -1, v = rnd(60, 220) * esc; pt(LF, { f: 'fumaca', add: false, cor: fumo, x: D.x + ux * k * L0, y: D.y + uy * k * L0, vx: px * s * v + ux * 120 * esc, vy: py * s * v + uy * 120 * esc - 20 * esc, atr: 2, s: rnd(14, 24) * esc, fim: 2, life: rnd(500, 900) }); }
        for (let i = 0; i < 22 * nP; i++) { const k = rnd(-1, 1), v = rnd(500, 1300) * esc; pt(L, { f: 'risco', cor: i % 3 ? 'rgb(' + cCl + ')' : '#fff', x: D.x + ux * k * L0, y: D.y + uy * k * L0, vx: ux * v + rnd(-60, 60), vy: uy * v + rnd(-60, 60), atr: 2.6, s: rnd(1.4, 2.8) * esc, life: rnd(220, 420), len: 0.05 }); }
        if (aoEsquivar) { try { aoEsquivar({ esquivou: true }); } catch (x) { console.error(x); } }
      } },
      { t: T_IMP + 90, fn: () => { banner = true; if (op.titulo !== false) snd('faixa'); } },
      { t: T_IMP + 230, fn: P => { if (op.rotulo) { snd('errou'); pops.push({ t0: P.t, x: clamp(D.x, 60 * esc, W - 60 * esc), y: D.y - rd.height * 0.12, txt: String(op.rotulo), tam: 34 * esc, rot: 0, fill: '#fff', stroke: rgbS(C, 0.38), life: 820, rise: 26 * esc }); } } },
      { t: T_VOLTA, fn: () => snd('volta') },
      { t: T_PRONTO, fn: P => { snd('pouso'); P.tremor = Math.max(P.tremor, 3); flash = 0.6; puff(D.x, D.y + rd.height * 0.4, 9, 140, 20); anel(aneis, D.x, D.y, 300 * esc, 'rgb(' + cCl + ')', 3 * esc, 0.6, rd.width * 0.3); } },
      { t: T_BRILHO, fn: () => snd('brilho') }
    ];

    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, tau = t - T_IMP;
      // — posições —
      const oa = mexeA ? offA(t) : 0, k = offD(t), Ap = { x: A.x + ux * oa, y: A.y + uy * oa };
      const jt = (t > 250 && t < T_SOME && !calmo) ? 0.3 + 1.2 * ease(clamp((t - 250) / 300)) : 0, jx = rnd(-jt, jt) * esc, jy = rnd(-jt, jt) * esc;
      cur = { x: D.x + V.x * dEsq * k + jx, y: D.y + V.y * dEsq * k + jy };
      flash = Math.max(0, flash - dt * 4);
      const sh = sombra(t), fl = calmo ? 0.35 : 1, fim = 1 - ease(clamp((t - (FIM - 450)) / 450));
      const gl = (t < T_SOME ? 0.6 * ease(clamp((t - 200) / 340)) : Math.max(0.2, Math.exp(-Math.max(0, t - T_PRONTO) / 600))) * fim;
      const vis = t >= T_SOME && t < T_CHEGA ? lerp(0.45, 1, (t - T_SOME) / (T_CHEGA - T_SOME)) : t >= T_VOLTA && t < T_PRONTO ? 0.6 : 1;
      estD('translate', (cur.x - D.x) + 'px ' + (cur.y - D.y) + 'px');
      estD('scale', String(1 - 0.05 * sh + (t < T_SOME ? 0.03 * ease(clamp((t - 250) / 290)) : 0)));
      estD('rotate', (lado * (-6 * forma(t - T_CHEGA, 20, 200) + 4 * forma(t - T_PRONTO, 25, 220))).toFixed(2) + 'deg');
      const ff = (sh > 0.01 ? 'brightness(' + lerp(1, 0.13, sh).toFixed(3) + ') saturate(' + (1 - sh).toFixed(3) + ') ' : '') + (vis < 0.99 ? 'opacity(' + vis.toFixed(3) + ') ' : '') + (flash > 0.02 ? 'brightness(' + (1 + flash * fl).toFixed(2) + ') ' : '');
      estD('filter', (gl > 0.02 || ff) ? bfD + ff + 'drop-shadow(0 0 ' + (5 + 12 * Math.max(gl, sh)).toFixed(1) + 'px rgba(' + cAc + ',' + (0.3 + 0.6 * Math.max(gl, sh)).toFixed(2) + '))' : fD0);
      if (mexeA) {   // o inimigo ataca com tudo e golpeia o vazio
        const ga = (t < T_IMP ? ease(clamp((t - 200) / 400)) * 0.9 : Math.exp(-tau / 220) * 0.9);
        atq.style.translate = (ux * oa) + 'px ' + (uy * oa) + 'px';
        atq.style.rotate = (lado * 8 * forma(tau, 70, 420)).toFixed(2) + 'deg';
        atq.style.filter = ga > 0.02 ? bfA + 'drop-shadow(0 0 ' + (4 + 12 * ga).toFixed(1) + 'px rgba(' + cEn + ',' + (0.3 + 0.6 * ga).toFixed(2) + '))' : fA0;
      }

      // — penumbra com holofotes —
      const esq = ease(clamp(t / 380)) * (t < T_IMP ? 1 : 1 - ease(clamp((tau - 200) / 800))) * 0.58 * (contato ? ease(clamp((t - T_INI) / 110)) : 1);
      const buracos = [{ x: cur.x, y: cur.y, rx: rd.width * 0.85, ry: rd.height * 0.8 }];
      if (atq) buracos.push({ x: Ap.x, y: Ap.y, rx: ra.width * 0.85, ry: ra.height * 0.8 });
      if (t >= T_SOME && t < T_IMP + 500) buracos.push({ x: D.x, y: D.y, rx: rd.width * 0.8, ry: rd.height * 0.75 });
      if (!rapido) {
        escurecer(g, W, H, esq, buracos);
        vinheta(g, W, H, (A.x + D.x) / 2, (A.y + D.y) / 2, Math.max(dist, 200) * 0.7, Math.hypot(W, H) * 0.62, cAc, 0.3 * (t < T_IMP ? ease(clamp(t / 380)) : 1 - ease(clamp(tau / 700))) * (contato ? ease(clamp((t - T_INI) / 110)) : 1));
      } else P.cv.style.opacity = String(clamp((FIM - t) / 160));

      // — o golpe vindo (e passando direto) —
      if (!contato && t >= T_GOLPE && t < T_IMP + 170) {   // no contato, o golpe é o do próprio personagem
        const x0 = A.x + ux * extA * 0.2, y0 = A.y + uy * extA * 0.2, Dd = Math.hypot(D.x - x0, D.y - y0), s = (t - T_GOLPE) / (T_IMP - T_GOLPE);
        const kk = s < 1 ? s * s : 1 + 2 * (s - 1), hx = x0 + ux * Dd * kk, hy = y0 + uy * Dd * kk, L0 = Math.min(Math.hypot(hx - x0, hy - y0) + 70 * esc, 340 * esc);
        const al = s < 1 ? 0.35 + 0.65 * s : 1 - clamp(tau / 170);
        lamina(g, hx - ux * L0, hy - uy * L0, hx, hy, 46 * esc * (0.6 + 0.4 * Math.min(1, s)), cEn, al);
        if (s < 1) { g.globalAlpha = 0.3 + 0.3 * s; linhasVel(g, D.x, D.y, W, H, 24, Math.min(W, H) * 0.12, 'rgba(255,255,255,.8)', ((t / 45) | 0) + 3, 1); linhasVel(g, D.x, D.y, W, H, 16, Math.min(W, H) * 0.14, 'rgba(' + cEn + ',.7)', ((t / 45) | 0) + 91, 1.2); g.globalAlpha = 1; }
        if (dt > 0 && s < 1) for (let i = 0; i < 3 * nP; i++) pt(L, { f: 'risco', cor: i % 2 ? '#fff' : hexEn, x: hx - ux * rnd(0, 80) * esc + px * rnd(-40, 40) * esc, y: hy - uy * rnd(0, 80) * esc + py * rnd(-40, 40) * esc, vx: -ux * 450, vy: -uy * 450, s: 2 * esc, life: 190, len: 0.15 });
      }
      // — o olho brilha: ele leu o golpe —
      if (t >= T_OLHO && t < T_OLHO + 320) {
        const u = (t - T_OLHO) / 320;
        brilhoOlho(g, cur.x + Gx, cur.y + Gy, 30 * esc * Math.sin(Math.PI * Math.min(1, u * 1.25)), u * 1.2, 1 - ease(clamp((u - 0.6) / 0.4)));
      }
      // — rastro de sombra do sumiço e da volta —
      const emDash = (t >= T_SOME && t < T_CHEGA + 20) || (t >= T_VOLTA && t < T_PRONTO + 20);
      if (emDash && t - gTd > 18) { gTd = t; const el = clonar(def, rd, fRastro); if (el) rastros.push({ el: el, t0: t, x: cur.x - D.x, y: cur.y - D.y }); }
      for (let i = rastros.length - 1; i >= 0; i--) { const f = rastros[i], u = (t - f.t0) / 240; if (u >= 1) { f.el.remove(); rastros.splice(i, 1); } else { f.el.style.translate = f.x + 'px ' + f.y + 'px'; f.el.style.opacity = (0.55 * (1 - u)).toFixed(2); } }
      [[T_SOME, D, N], [T_VOLTA, N, D]].forEach(function (q) {   // mancha de sombra no caminho
        const u = (t - q[0]) / 230; if (u < 0 || u >= 1) return;
        const a = q[1], b = q[2], wd = Math.min(rd.width, rd.height) * 0.42 * (1 - u * 0.5), gr = g.createLinearGradient(a.x, a.y, b.x, b.y);
        gr.addColorStop(0, 'rgba(' + cSom + ',0)'); gr.addColorStop(0.75, 'rgba(' + cSom + ',' + (0.55 * (1 - u)).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + cAc + ',' + (0.4 * (1 - u)).toFixed(3) + ')');
        g.save(); g.fillStyle = gr; g.beginPath(); const nx = -(b.y - a.y), ny = b.x - a.x, nl = Math.hypot(nx, ny) || 1;
        g.moveTo(a.x, a.y); g.lineTo(b.x + nx / nl * wd, b.y + ny / nl * wd); g.lineTo(b.x - nx / nl * wd, b.y - ny / nl * wd); g.closePath(); g.fill(); g.restore();
      });
      // — a imagem que ficou para trás (tremeluz) e as metades cortadas —
      if (fantasma) { fantasma.style.opacity = (0.72 + 0.14 * Math.sin(t / 23)).toFixed(2); }
      for (let i = metades.length - 1; i >= 0; i--) {
        const m = metades[i], u = (t - T_IMP) / 560;
        if (u >= 1) { m.el.remove(); metades.splice(i, 1); continue; }
        const e = easeOut(clamp(u)), off = m.s * 26 * esc * e, push = 16 * esc * e;
        m.el.style.translate = (px * off + ux * push).toFixed(1) + 'px ' + (py * off + uy * push).toFixed(1) + 'px';
        m.el.style.rotate = (m.s * 5 * e).toFixed(2) + 'deg';
        m.el.style.opacity = (0.85 * (1 - ease(clamp(u)))).toFixed(3);
        m.el.style.filter = fFant + ' blur(' + (3.5 * u).toFixed(2) + 'px)';
      }
      if (tImp != null && tau < 300) {   // o rasgo do golpe no meio da imagem
        const u = clamp(tau / 300), L0 = Math.max(rd.width, rd.height) * 0.75 * (0.6 + 0.4 * easeOut(clamp(tau / 80)));
        g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.globalAlpha = 1 - ease(u);
        g.strokeStyle = 'rgba(' + cAc + ',.85)'; g.lineWidth = 12 * esc * (1 - 0.6 * u); g.beginPath(); g.moveTo(D.x - ux * L0, D.y - uy * L0); g.lineTo(D.x + ux * L0, D.y + uy * L0); g.stroke();
        g.strokeStyle = '#fff'; g.lineWidth = 3 * esc * (1 - 0.6 * u); g.stroke(); g.restore();
      }
      passoPt(LF, dt); desenharPt(g, LF);
      // — o brilho da lâmina quando ele volta, pronto —
      if (t >= T_BRILHO && t < T_BRILHO + 420) {
        const u = (t - T_BRILHO) / 420, bx = cur.x + rd.width * 0.36, by = cur.y - rd.height * 0.4;
        g.save(); g.beginPath(); g.rect(cur.x - rd.width / 2, cur.y - rd.height / 2, rd.width, rd.height); g.clip(); g.globalCompositeOperation = 'lighter';
        const sx = lerp(-rd.width * 0.9, rd.width * 0.9, ease(clamp(u * 1.6))), lg = g.createLinearGradient(cur.x + sx - rd.width * 0.18, cur.y - rd.height * 0.3, cur.x + sx + rd.width * 0.18, cur.y + rd.height * 0.3);
        lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(' + cCl + ',' + (0.45 * (1 - clamp(u * 1.6))).toFixed(3) + ')'); lg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = lg; g.fillRect(cur.x - rd.width, cur.y - rd.height, rd.width * 2, rd.height * 2); g.restore();
        g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - ease(clamp((u - 0.4) / 0.6)); faisca(g, bx, by, 26 * esc * pop(clamp(u * 4)), '#fff'); faisca(g, bx, by, 12 * esc * pop(clamp(u * 4)), 'rgb(' + cCl + ')'); g.restore();
      }
      // — fantasmas do inimigo no avanço —
      if (mexeA && t >= T_GOLPE && t < T_IMP + 20 && t - gTa > 26) { gTa = t; const el = clonar(atq, ra, 'sepia(1) saturate(5) hue-rotate(-35deg) brightness(.95)'); if (el) fantA.push({ el: el, t0: t, x: ux * oa, y: uy * oa }); }
      for (let i = fantA.length - 1; i >= 0; i--) { const f = fantA[i], u = (t - f.t0) / 260; if (u >= 1) { f.el.remove(); fantA.splice(i, 1); } else { f.el.style.translate = f.x + 'px ' + f.y + 'px'; f.el.style.opacity = (0.45 * (1 - u)).toFixed(2); } }

      passoPt(L, dt); desenharPt(g, L);
      passoAneis(g, aneis, dt);
      for (let i = pops.length - 1; i >= 0; i--) {   // onomatopeias e rótulo
        const p = pops[i], u = (t - p.t0) / p.life; if (u > 1) { pops.splice(i, 1); continue; } if (u < 0) continue;
        g.globalAlpha = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1; texto(g, p.txt, p.x, p.y - p.rise * easeOut(u), p.tam * Math.max(0.3, pop(clamp(u * 6))), p.rot, p.fill, p.stroke, p.sk); g.globalAlpha = 1;
      }
      if (op.titulo !== false && banner) {   // "ESQUIVA!"
        const u0 = t - (T_IMP + 90), bw = clamp(dist * 0.9 + 200, 320, W * 0.92) * eb, bh = 58 * eb;
        faixa(g, clamp((A.x + D.x) / 2, bw / 2, W - bw / 2), Math.max(bh * 0.8, Math.min(ra.top, rd.top) - 28 * eb), Math.min(bw, W * 0.94), bh, typeof op.titulo === 'string' ? op.titulo : 'ESQUIVA!', op.sub || '', u0 / 260, (u0 - (rapido ? 420 : 950)) / 240);
      }
    }
    function limpar() {
      rastros.concat(fantA, metades).forEach(f => f.el.remove()); if (fantasma) fantasma.remove();
      estD('translate', ''); estD('scale', ''); estD('rotate', ''); estD('filter', fD0); def.style.zIndex = zD0; def.style.position = posD0;
      if (mexeA) { atq.style.translate = ''; atq.style.rotate = ''; atq.style.filter = fA0; atq.style.zIndex = zA0; atq.style.position = posA0; }
      if (op.onFim) { try { op.onFim(); } catch (x) { console.error(x); } }
    }
    return rodar(FIM, ev, desenhar, limpar, calmo, op, T_INI, rapido ? 1.65 : 1).then(() => ({ esquivou: true, lado: lado }));
  }
  Efeitos.esquiva = esquiva;
  Efeitos.esquiva.somNoImpacto = op => sonoriza(op)('some');
})(typeof window !== 'undefined' ? window : this);
