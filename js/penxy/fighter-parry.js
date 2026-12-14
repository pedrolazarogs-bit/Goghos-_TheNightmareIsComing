/*!
 * Efeito de PARRY da classe FIGHTER (JS puro, sem áudio externo: tudo desenhado em canvas e sintetizado com Web Audio)
 *
 *   await Efeitos.parry(cartaFighter, cartaInimiga, opções);
 *   // a carta do Fighter DEFLETE o golpe da carta inimiga: anel de tempo, golpe vindo, arco de defesa, CLANG com faíscas,
 *   // quadros de impacto + hit-stop + câmera lenta, "PARRY!", golpe desviado, a inimiga cambaleia e o Fighter segura firme.
 *   // devolve { anulado: true, contra: false }
 *
 *   // com contra-ataque (riposte) logo depois do parry:
 *   await Efeitos.parry(daztirry, inimigo, { contra: 60, onContra: x => aplicarDano(x.dano) });   // contra: true mostra o corte sem número
 *
 *   // sem carta inimiga (golpe vindo de um lado da tela, ou de um ângulo em radianos):
 *   await Efeitos.parry(daztirry, { de: 'cima' });   // 'cima' | 'baixo' | 'esquerda' | 'direita' | ângulo   (padrão: vem do centro da tela)
 *
 * Opções
 *   cor          '120,200,255'  cor do Fighter em "r,g,b" (aço azulado). Dica: '255,40,70' deixa vermelho, como o Daztirry
 *   corAtaque    '255,70,90'    cor do golpe que vem de encontro (evite usar a mesma de "cor")
 *   titulo       true           faixa "PARRY!"            sub  'DEFLEXÃO PERFEITA'  (texto da faixa pequena)
 *   rotulo       'ANULADO'      texto que sobe depois do parry (false esconde)
 *   contra       false          true | número: o Fighter responde com um corte (o número aparece como dano)
 *   lado         1 | -1         para que lado o golpe é desviado (padrão: aleatório)
 *   onImpacto({anulado}) no instante exato do CLANG (aplique aqui a regra do jogo)    onContra({dano})    onFim()
 *   contato      false          começa na deflexão de um ataque já em curso
 *   rapido       false          encurta a deflexão para golpes em sequência ou simultâneos
 *   som true · volume 0.8 · calmo (segue prefers-reduced-motion: sem hit-stop, sem quadros piscando, sem tremor, menos partículas)
 *
 * Use com <script src="fighter-parry.js"></script> (ou cole no seu código). Compartilha o namespace `Efeitos` com os outros scripts.
 * As cartas usam as propriedades CSS translate/scale/rotate/filter durante o efeito e voltam ao normal no fim.
 * O som só toca depois de um toque/clique do jogador (regra dos navegadores).
 */
(function (global) {
  'use strict';
  // Arena GOGHOS v1.8.1: mede a moldura pintada da carta (sem a faixa de vida), como os outros efeitos da arena.
  const caixaCarta = el => (global.GoghosCardShape && global.GoghosCardShape.rect(el)) || el.getBoundingClientRect();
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
  function lamina(g, x0, y0, x1, y1, w, cor, a) {   // golpe em forma de cometa: fino na cauda, grosso na ponta, núcleo branco
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, nx = -uy, ny = ux;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a;
    const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(' + cor + ',0)'); gr.addColorStop(0.7, 'rgba(' + cor + ',.85)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + dx * 0.82 + nx * w / 2, y0 + dy * 0.82 + ny * w / 2); g.lineTo(x1 + ux * w * 0.5, y1 + uy * w * 0.5); g.lineTo(x0 + dx * 0.82 - nx * w / 2, y0 + dy * 0.82 - ny * w / 2); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = Math.max(1.5, w * 0.16); g.lineCap = 'round'; g.beginPath(); g.moveTo(x0 + dx * 0.35, y0 + dy * 0.35); g.lineTo(x1, y1); g.stroke();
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
  function corte(g, cx, cy, ang, len, w, cor, a, prog) {   // corte do contra-ataque: lente fina que vai sendo revelada
    if (a <= 0.01 || prog <= 0.01) return;
    const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux, n = 28, P = clamp(prog);
    function lente(k) {   // k = espessura relativa
      g.beginPath();
      for (let i = 0; i <= n; i++) { const s = i / n * P, pos = (s - 0.5) * len, wd = w * k * Math.pow(Math.sin(Math.PI * Math.min(1, s * 0.96 + 0.02)), 0.8) / 2, x = cx + ux * pos + nx * wd, y = cy + uy * pos + ny * wd; i ? g.lineTo(x, y) : g.moveTo(x, y); }
      for (let i = n; i >= 0; i--) { const s = i / n * P, pos = (s - 0.5) * len, wd = w * k * Math.pow(Math.sin(Math.PI * Math.min(1, s * 0.96 + 0.02)), 0.8) / 2; g.lineTo(cx + ux * pos - nx * wd, cy + uy * pos - ny * wd); }
      g.closePath(); g.fill();
    }
    g.save(); g.globalCompositeOperation = 'lighter';
    g.globalAlpha = a * 0.55; g.fillStyle = 'rgb(' + cor + ')'; lente(1);
    g.globalAlpha = a; g.fillStyle = '#fff'; lente(0.34);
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
    alerta: function (t) {   // tique-taque que acelera: o jogador "sente" o tempo do parry
      [0.05, 0.2, 0.32, 0.42].forEach(function (d, i) { tom(t + d, 'sine', 1900 + i * 380, 1900 + i * 380, 0.05, 0.1); });
      sopro(t, 0.55, 300, 2400, 2, 0.1, 0.9);
    },
    golpe: function (t) { sopro(t, 0.26, 500, 5200, 1.6, 0.38, 0.85); tom(t, 'sawtooth', 110, 640, 0.24, 0.14, [500, 3500]); sopro(t + 0.08, 0.2, 2500, 7000, 3, 0.2, 0.8); },
    corta: function (t) { sopro(t, 0.14, 1800, 7500, 3, 0.3, 0.4); tom(t, 'triangle', 800, 2200, 0.12, 0.1); },
    silencio: function (t) { duck(t, 0.08, 0.12); },
    clangor: function (t) {   // aço contra aço: transiente, sino inarmônico com batimento, raspão e pancada grave
      const f0 = 980 + rnd(0, 160);
      sopro(t, 0.03, 7000, 7000, 0.5, 0.9, 0.2, 'highpass'); sopro(t, 0.09, 3800, 2800, 4, 0.55, 0.05);
      [1, 2.76, 5.4, 8.93, 13.3].forEach(function (m, i) { if (f0 * m < 15000) { tom(t, 'sine', f0 * m, f0 * m, 1.5 / (1 + i * 0.55), 0.24 / (1 + i * 0.5)); tom(t, 'sine', f0 * m * 1.011, f0 * m * 1.011, 1.2 / (1 + i * 0.55), 0.15 / (1 + i * 0.5)); } });
      sopro(t + 0.02, 0.3, 2600, 9000, 5, 0.3, 0.2);
      tom(t, 'sine', 190, 55, 0.32, 0.75); tom(t, 'triangle', 460, 300, 0.1, 0.28, [2500, 600]);
      for (let k = 0; k < 8; k++) cristal(t + 0.03 + k * 0.03 + rnd(0, 0.02), 3000 + rnd(0, 3500), 0.06, 0.4);
      fogo(t + 0.04, 0.6, 0.16, 7500);
    },
    faixa: function (t) { sopro(t, 0.28, 300, 3200, 1.2, 0.3, 0.6); tom(t + 0.22, 'square', 520, 520, 0.05, 0.05); },
    desliza: function (t) { sopro(t, 0.38, 1800, 260, 0.8, 0.22, 0.3, 'lowpass'); fogo(t, 0.3, 0.08, 3000); },
    anula: function (t) { cristal(t, 1568, 0.12, 0.9); cristal(t + 0.07, 2093, 0.1, 0.9); },
    pronto: function (t) { cristal(t, 1760, 0.1, 0.8); cristal(t + 0.09, 2349, 0.09, 0.8); tom(t, 'sine', 880, 1320, 0.2, 0.08); },
    avanco: function (t) { sopro(t, 0.12, 700, 6500, 2, 0.38, 0.5); tom(t, 'sawtooth', 160, 900, 0.1, 0.1, [600, 4000]); },
    contra: function (t) {
      sopro(t, 0.03, 7000, 7000, 0.5, 0.85, 0.3, 'highpass'); sopro(t, 0.22, 5000, 1200, 1.2, 0.5, 0.05); tom(t, 'sine', 160, 45, 0.3, 0.7); tom(t, 'sawtooth', 900, 200, 0.14, 0.2, [4000, 500]);
      for (let k = 0; k < 6; k++) cristal(t + 0.02 + k * 0.025, 2000 + rnd(0, 3500), 0.09, 0.4);
    },
    dano: function (t) { tom(t, 'triangle', 330, 150, 0.5, 0.3); sopro(t, 0.35, 1800, 300, 0.8, 0.2, 0.1); }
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
  function rodar(FIM, evs, desenhar, limpar, calmo, op, inicio = 0, ritmo = 1) {   // linha do tempo + hit-stop + câmera lenta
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
      let pi = 0, ult = performance.now(), mb = 'normal';
      while (pi < evs.length && evs[pi].t < inicio) pi++;
      function quadro(agora) {
        if(op.signal?.aborted||op.encerrar?.()){limpar(P);cv.remove();resolve();return;}
        if(op.pausado?.()){ult=agora;global.requestAnimationFrame(quadro);return;}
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
        else { try { limpar(P); } catch (e) { console.error(e); } cv.remove(); resolve(); }
      }
      if (inicio) quadro(ult);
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

  /* ---------------- PARRY ---------------- */
  function parry(def, atq, op) {
    if (atq && typeof atq.getBoundingClientRect !== 'function') { op = Object.assign({}, atq, op); atq = null; }
    op = Object.assign({ som: true, volume: 0.8, titulo: true, sub: 'DEFLEXÃO PERFEITA', rotulo: 'ANULADO', cor: '120,200,255', corAtaque: '255,70,90', contra: false }, op);
    if (!def) return Promise.resolve(null);
    const calmo = op.calmo != null ? !!op.calmo : calmoSistema, snd = sonoriza(op), nP = calmo ? 0.5 : 1;
    const C = rgbDe(op.cor), EN = rgbDe(op.corAtaque), cAc = C.map(Math.round).join(','), cEn = EN.map(Math.round).join(','), cCl = clarear(C, 0.6).map(Math.round).join(','), hexEn = rgbS(EN, 1), ouro = '#ffd35a';
    const contato = !!op.contato, rapido = contato && !!op.rapido;
    const contra = !contato && !!op.contra, dCont = typeof op.contra === 'number' ? op.contra : null;
    const rd = caixaCarta(def), W = global.innerWidth, H = global.innerHeight, D = { x: rd.left + rd.width / 2, y: rd.top + rd.height / 2 };
    let ra, A;
    if (atq) { ra = caixaCarta(atq); A = { x: ra.left + ra.width / 2, y: ra.top + ra.height / 2 }; }
    else {   // sem carta inimiga: o golpe vem de um lado
      const de = op.de; let ang;
      if (typeof de === 'number') ang = de; else if (de === 'esquerda') ang = Math.PI; else if (de === 'direita') ang = 0; else if (de === 'cima') ang = -Math.PI / 2; else if (de === 'baixo') ang = Math.PI / 2;
      else { const cx = W / 2 - D.x, cy = H / 2 - D.y; ang = Math.hypot(cx, cy) < 40 ? -Math.PI / 2 : Math.atan2(cy, cx); }
      const dd = Math.max(rd.width, rd.height) * 1.5; A = { x: D.x + Math.cos(ang) * dd, y: D.y + Math.sin(ang) * dd }; ra = { left: A.x - rd.width / 2, top: A.y - rd.height / 2, width: rd.width, height: rd.height };
    }
    const dx = D.x - A.x, dy = D.y - A.y, dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist, px = -uy, py = ux, angU = Math.atan2(uy, ux);   // u: de quem ataca para quem defende
    const esc = clamp(Math.sqrt(rd.width * rd.height) / 260, 0.5, 1.6), eb = clamp(esc, 0.8, 1.4);
    const extD = Math.abs(ux) * rd.width / 2 + Math.abs(uy) * rd.height / 2, extA = Math.abs(ux) * ra.width / 2 + Math.abs(uy) * ra.height / 2;
    const K = { x: D.x - ux * extD * 0.6, y: D.y - uy * extD * 0.6 };   // onde as armas se encontram
    const lado = op.lado === -1 || op.lado === 1 ? op.lado : (Math.random() < 0.5 ? -1 : 1);
    const gap = dist - extA - extD * 0.6, reach = clamp(gap * 0.7, 10 * esc, 120 * esc), rec = 22 * esc, knock = 58 * esc;
    const rx = -ux * 0.35 + px * lado, ry = -uy * 0.35 + py * lado, rl = Math.hypot(rx, ry) || 1, R = { x: rx / rl, y: ry / rl };   // direção em que o golpe é desviado
    const T_GOLPE = 380, T_SW = 490, T_SIL = 535, T_IMP = 605, T_C0 = T_IMP + 560, T_C1 = T_IMP + 700, T_CI = T_C1 + 90;
    const FIM = contra ? T_CI + 1000 : T_IMP + (rapido ? 850 : 1350);
    const dashC = clamp(dist - extA - extD + 46 * esc, 30 * esc, 220 * esc), angS = angU + lado * 0.8 + Math.PI, Q = { x: A.x, y: A.y };

    const offA = t => {   // carta inimiga ao longo de u: recua, avança, é rebatida e volta
      if (t < T_GOLPE) return -rec * ease(clamp(t / T_GOLPE));
      if (t < T_IMP) return lerp(-rec, reach, Math.pow((t - T_GOLPE) / (T_IMP - T_GOLPE), 2.2));
      let o = lerp(reach, -knock, easeOut(clamp((t - T_IMP) / 150)));
      if (contra && t >= T_CI) o = lerp(-knock, -knock - 70 * esc, easeOut(clamp((t - T_CI) / 160)));
      return o * (1 - ease(clamp((t - (contra ? T_CI + 450 : T_IMP + 650)) / 500)));
    };
    const offDash = t => t < T_C1 ? 0 : t < T_CI ? -dashC * Math.pow((t - T_C1) / (T_CI - T_C1), 2) : -dashC * (1 - ease(clamp((t - T_CI - 80) / 450)));
    const forma = (tau, a, b) => tau < 0 ? 0 : (1 - Math.exp(-tau / a)) * Math.exp(-tau / b);   // sobe rápido e decai

    const bfD = filtroBase(def), fD0 = def.style.filter, posD0 = def.style.position, zD0 = def.style.zIndex;
    const bfA = atq ? filtroBase(atq) : '', fA0 = atq ? atq.style.filter : '', posA0 = atq ? atq.style.position : '', zA0 = atq ? atq.style.zIndex : '';
    if (!contato) {
      if (global.getComputedStyle(def).position === 'static') def.style.position = 'relative'; def.style.zIndex = 99997;
      if (atq) { if (global.getComputedStyle(atq).position === 'static') atq.style.position = 'relative'; atq.style.zIndex = 99997; }
    }

    let L = [], aneis = [], pops = [], fantD = [], fantA = [], gTa = -999, gTd = -999, flash = 0, flashA = 0, brilho = 0, tImp = null, cut = null, pronto = null, banner = false;
    let recuo;

    const extra = function (g, tipo) {   // o que aparece dentro dos quadros de impacto
      const pos = tipo === 'pos', cc = pos ? '#05070c' : '#fff', ce = pos ? rgbS(C, 0.85) : '#fff';
      g.fillStyle = ce; estrelaImpacto(g, K.x, K.y, 125 * esc, 14, 0.2, 9); g.fill();
      g.strokeStyle = cc; g.lineCap = 'round'; g.lineWidth = 9 * esc; g.beginPath(); g.moveTo(K.x - ux * 260 * esc, K.y - uy * 260 * esc); g.lineTo(K.x + ux * 260 * esc, K.y + uy * 260 * esc); g.stroke();
      const a2 = angU + lado * 1.1; g.lineWidth = 6 * esc; g.beginPath(); g.moveTo(K.x - Math.cos(a2) * 230 * esc, K.y - Math.sin(a2) * 230 * esc); g.lineTo(K.x + Math.cos(a2) * 230 * esc, K.y + Math.sin(a2) * 230 * esc); g.stroke();
    };
    const extraC = function (g, tipo) {
      const pos = tipo === 'pos', cc = pos ? '#05070c' : '#fff'; g.fillStyle = pos ? rgbS(C, 0.85) : '#fff'; estrelaImpacto(g, Q.x, Q.y, 100 * esc, 12, 0.5, 4); g.fill();
      g.strokeStyle = cc; g.lineCap = 'round'; g.lineWidth = 12 * esc; g.beginPath(); g.moveTo(Q.x - Math.cos(angS) * 230 * esc, Q.y - Math.sin(angS) * 230 * esc); g.lineTo(Q.x + Math.cos(angS) * 230 * esc, Q.y + Math.sin(angS) * 230 * esc); g.stroke();
    };
    const ev = [
      { t: 0, fn: () => snd('alerta') },
      { t: T_GOLPE, fn: () => { snd('golpe'); for (let i = 0; i < 10 * nP; i++) pt(L, { f: 'risco', cor: i % 2 ? '#fff' : hexEn, x: A.x + ux * extA * 0.4, y: A.y + uy * extA * 0.4, vx: rnd(-1, 1) * 380 * esc, vy: rnd(-1, 1) * 380 * esc, s: 2.2, life: 240, len: 0.06 }); } },
      { t: T_SW, fn: () => snd('corta') },
      { t: T_SIL, fn: () => snd('silencio') },
      { t: T_IMP, fn: P => {
        snd('clangor');
        if (!rapido) { P.hit(150); P.lento(460, 0.25, 150); P.impacto([['pos', 38], ['neg', 38], ['inv', 34]], K.x, K.y, extra); }
        if (contato && !calmo) {
          const passo = (rapido ? 14 : 30) * esc;
          recuo = (global.Element?.prototype.animate || def.animate)?.call(def, [{ translate: '0px 0px' }, {   // direto no protótipo: a arena bloqueia as animações de dano na carta defendida
            translate: (ux * passo) + 'px ' + (uy * passo) + 'px', offset: 0.18
          }, { translate: '0px 0px' }], { duration: rapido ? 160 : 300, easing: 'ease-out', composite: 'add' });
        }
        P.tremor = 14; flash = 1; brilho = 1; tImp = P.t;
        anel(aneis, K.x, K.y, 1000 * esc, '#fff', 8 * esc, 1); anel(aneis, K.x, K.y, 620 * esc, 'rgb(' + cCl + ')', 6 * esc, 0.9, 4); anel(aneis, K.x, K.y, 380 * esc, ouro, 4 * esc, 0.8, 4);
        const faiscas = ['#fff', '#ffe08a', 'rgb(' + cCl + ')'];
        for (let i = 0; i < 70 * nP; i++) {   // chuva de faíscas ao longo da linha do choque (para os dois lados)
          const sd = Math.random() < 0.62 ? lado : -lado, a = Math.atan2(py * sd, px * sd) + rnd(-0.55, 0.55) + (Math.random() < 0.2 ? Math.PI : 0), v = rnd(350, 1500) * esc;
          pt(L, { f: 'risco', cor: faiscas[i % 3], x: K.x, y: K.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 700 * esc, atr: 2.4, s: rnd(1.6, 3.2) * esc, life: rnd(300, 700), len: 0.04 });
        }
        for (let i = 0; i < 14 * nP; i++) { const a = rnd(0, PI2), v = rnd(60, 420) * esc; pt(L, { f: 'faisca', cor: i % 2 ? '#fff' : ouro, x: K.x + rnd(-50, 50) * esc, y: K.y + rnd(-50, 50) * esc, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 3, s: rnd(8, 22) * esc, fim: 0.2, life: rnd(300, 620) }); }
        for (let i = 0; i < 16 * nP; i++) { const a = rnd(0, PI2), v = rnd(200, 800) * esc; pt(L, { f: 'caco', add: false, cor: hexEn, x: K.x, y: K.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 100 * esc, ay: 900 * esc, atr: 0.7, s: rnd(3, 8) * esc, fim: 0.6, rot: rnd(0, PI2), vr: rnd(-12, 12), life: rnd(500, 1000) }); }   // o golpe se estilhaça
        for (let i = 0; i < 3; i++) pt(L, { f: 'risco', cor: i ? hexEn : '#fff', x: K.x, y: K.y, vx: R.x * rnd(1100, 1700) * esc, vy: R.y * rnd(1100, 1700) * esc, atr: 3.2, s: (6 - i * 1.5) * esc, life: 300, len: 0.1 });   // o golpe desviado
        for (let i = 0; i < 20 * nP; i++) pt(L, { f: 'ponto', cor: ouro, x: K.x + rnd(-30, 30) * esc, y: K.y + rnd(-30, 30) * esc, vx: rnd(-120, 120) * esc, vy: -rnd(40, 200) * esc, ay: -40, atr: 0.8, s: rnd(1.2, 2.6) * esc, fim: 0.2, life: rnd(700, 1400) });
        pops.push({ t0: P.t, x: K.x - px * lado * 95 * esc, y: K.y - py * lado * 95 * esc - 40 * esc, txt: 'KIIIN!', tam: 72 * esc, rot: -0.2 * lado, fill: '#ffffff', stroke: rgbS(C, 0.32), life: 420, rise: 0, sk: -0.15 * lado });
        if (op.onImpacto) { try { op.onImpacto({ anulado: true }); } catch (x) { console.error(x); } }
      } },
      { t: T_IMP + 70, fn: () => { banner = true; if (op.titulo !== false) snd('faixa'); } },
      { t: T_IMP + 260, fn: () => snd('desliza') },
      { t: T_IMP + 360, fn: P => { if (op.rotulo) { snd('anula'); pops.push({ t0: P.t, x: D.x, y: D.y - rd.height * 0.2, txt: String(op.rotulo), tam: 36 * esc, rot: 0, fill: '#fff', stroke: rgbS(C, 0.4), life: 760, rise: 26 * esc }); } } }
    ];
    if (contra) ev.push(
      { t: T_C0, fn: P => { snd('pronto'); pronto = P.t; flash = 0.55; anel(aneis, D.x, D.y, 380 * esc, '#fff', 6 * esc, 0.9, rd.width * 0.25); anel(aneis, D.x, D.y, 260 * esc, 'rgb(' + cCl + ')', 4 * esc, 0.8, rd.width * 0.25); } },
      { t: T_C1, fn: () => snd('avanco') },
      { t: T_CI, fn: P => {
        snd('contra'); P.hit(110); P.impacto([['pos', 28], ['inv', 30]], Q.x, Q.y, extraC); P.tremor = 12; flashA = 1; cut = P.t;
        anel(aneis, Q.x, Q.y, 800 * esc, '#fff', 7 * esc, 1); anel(aneis, Q.x, Q.y, 480 * esc, 'rgb(' + cCl + ')', 5 * esc, 0.9, 4);
        const ca = Math.cos(angS), sa = Math.sin(angS);
        for (let i = 0; i < 46 * nP; i++) { const s = Math.random() < 0.5 ? 1 : -1, a = Math.atan2(sa * s, ca * s) + rnd(-0.4, 0.4), v = rnd(300, 1300) * esc; pt(L, { f: 'risco', cor: i % 3 ? '#fff' : 'rgb(' + cCl + ')', x: Q.x + ca * rnd(-120, 120) * esc, y: Q.y + sa * rnd(-120, 120) * esc, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 2.4, s: rnd(1.6, 3.2) * esc, life: rnd(260, 520), len: 0.04 }); }
        for (let i = 0; i < 8 * nP; i++) pt(L, { f: 'faisca', cor: i % 2 ? '#fff' : ouro, x: Q.x + rnd(-90, 90) * esc, y: Q.y + rnd(-90, 90) * esc, vx: rnd(-90, 90), vy: rnd(-90, 90), atr: 3, s: rnd(8, 18) * esc, fim: 0.2, life: rnd(300, 560) });
        pops.push({ t0: P.t, x: Q.x - px * lado * 70 * esc, y: Q.y - py * lado * 70 * esc, txt: 'ZAN!', tam: 62 * esc, rot: 0.16 * lado, fill: '#fff2cf', stroke: rgbS(C, 0.35), life: 440, rise: 0, sk: 0.15 * lado });
        if (dCont != null) { snd('dano'); pops.push({ t0: P.t + 120, x: Q.x, y: Q.y - ra.height * 0.2, txt: '-' + dCont, tam: 58 * esc, rot: 0, fill: '#fff', stroke: '#c0152f', life: 1300, rise: 46 * esc }); }
        if (op.onContra) { try { op.onContra({ dano: dCont }); } catch (x) { console.error(x); } }
      } }
    );

    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, tau = t - T_IMP;
      // — posições das cartas —
      const oa = atq && !contato ? offA(t) : 0, kbd = 40 * esc * forma(tau, 35, 420), dd = kbd + (contra ? offDash(t) : 0);
      const jt = (t > 250 && t < T_IMP && !calmo) ? 0.4 + 1.6 * ease(clamp((t - 250) / 350)) : 0, jx = rnd(-jt, jt) * esc, jy = rnd(-jt, jt) * esc;
      const Dp = { x: D.x + ux * dd, y: D.y + uy * dd }, Ap = { x: A.x + ux * oa, y: A.y + uy * oa };
      flash = Math.max(0, flash - dt * 4.5); flashA = Math.max(0, flashA - dt * 4.5); brilho = Math.max(0, brilho - dt * 1.6);
      const fl = calmo ? 0.35 : 1;
      // Fighter: aperta o corpo, segura o golpe e brilha na cor da classe
      const tens = ease(clamp((t - 250) / 355)), fim = 1 - ease(clamp((t - (FIM - 500)) / 500));
      let gl = t < T_IMP ? 0.6 * ease(clamp((t - 200) / 400)) : Math.max(0.25, Math.exp(-tau / 700));
      if (pronto != null && t >= pronto && t < T_CI) gl = 0.7 + 0.3 * Math.sin((t - pronto) / 45);
      gl *= fim;
      if (!contato) {
        def.style.translate = (ux * dd + jx) + 'px ' + (uy * dd + jy) + 'px';
        def.style.rotate = (lado * 4 * forma(tau, 30, 350)).toFixed(2) + 'deg';
        def.style.scale = String(1 + (t < T_IMP ? 0.05 * tens : 0.05 * Math.exp(-tau / 320)));
        def.style.filter = (gl > 0.02 || flash > 0.02) ? bfD + 'drop-shadow(0 0 ' + (4 + 16 * gl).toFixed(1) + 'px rgba(' + cAc + ',' + (0.3 + 0.6 * gl).toFixed(2) + '))' + (flash > 0.02 ? ' brightness(' + (1 + flash * 1.2 * fl).toFixed(2) + ')' : '') : fD0;
      }
      // inimigo: junta força, ataca, é rebatido
      if (atq && !contato) {
        const ga = (t < T_IMP ? ease(clamp((t - 200) / 400)) * 0.9 : Math.exp(-tau / 200) * 0.9) * (1 - clamp(flashA));
        atq.style.translate = (ux * oa) + 'px ' + (uy * oa) + 'px';
        atq.style.rotate = (-lado * 9 * forma(tau, 40, 500) + (cut != null ? lado * 7 * forma(t - T_CI, 30, 350) : 0)).toFixed(2) + 'deg';
        atq.style.filter = (ga > 0.02 || flashA > 0.02) ? bfA + (ga > 0.02 ? 'drop-shadow(0 0 ' + (4 + 12 * ga).toFixed(1) + 'px rgba(' + cEn + ',' + (0.3 + 0.6 * ga).toFixed(2) + '))' : '') + (flashA > 0.02 ? ' brightness(' + (1 + flashA * 1.5 * fl).toFixed(2) + ') saturate(' + (1 + flashA).toFixed(2) + ')' : '') : fA0;
      }

      // — penumbra com holofotes e borda da cor da classe —
      const esq = ease(clamp(t / 420)) * (t < T_IMP ? 1 : 1 - ease(clamp((tau - 120) / 800))) * 0.55;
      const buracos = [{ x: Dp.x, y: Dp.y, rx: rd.width * 0.85, ry: rd.height * 0.8 }]; if (atq) buracos.push({ x: Ap.x, y: Ap.y, rx: ra.width * 0.85, ry: ra.height * 0.8 });
      if (!rapido) {
        escurecer(g, W, H, esq, buracos);
        vinheta(g, W, H, (A.x + D.x) / 2, (A.y + D.y) / 2, Math.max(dist, 200) * 0.7, Math.hypot(W, H) * 0.62, cAc, (0.12 + 0.2 * tens) * (t < T_IMP ? ease(clamp(t / 420)) : 1 - ease(clamp(tau / 700))));
      } else P.cv.style.opacity = String(clamp((FIM - t) / 160));

      // — anel de tempo: fecha exatamente no instante do parry —
      if (t < T_IMP + 70) {
        const u = clamp(t / (T_IMP - 20)), r = lerp(170 * esc, 7 * esc, Math.pow(u, 1.7)), al = (0.25 + 0.7 * u) * (t < T_IMP ? 1 : 1 - clamp(tau / 70));
        g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = al; g.strokeStyle = 'rgb(' + cCl + ')'; g.lineWidth = (2 + 2 * u) * esc; g.setLineDash([r * 0.5, r * 0.28]); g.lineDashOffset = -t * 0.06 * r; g.beginPath(); g.arc(K.x, K.y, r, 0, PI2); g.stroke(); g.restore();
      }
      // — o golpe vindo —
      if (t >= T_GOLPE && t < T_IMP) {
        const s = clamp((t - T_GOLPE) / (T_IMP - T_GOLPE)), k = Math.pow(s, 2), x0 = A.x + ux * extA * 0.2, y0 = A.y + uy * extA * 0.2, hx = lerp(x0, K.x, k), hy = lerp(y0, K.y, k), L0 = Math.min(Math.hypot(hx - x0, hy - y0) + 70 * esc, 340 * esc);
        lamina(g, hx - ux * L0, hy - uy * L0, hx, hy, 46 * esc * (0.6 + 0.4 * s), cEn, 0.35 + 0.65 * s);
        g.globalAlpha = 0.35 + 0.35 * s; linhasVel(g, K.x, K.y, W, H, 26, Math.min(W, H) * 0.12, 'rgba(255,255,255,.8)', ((t / 45) | 0) + 3, 1); linhasVel(g, K.x, K.y, W, H, 18, Math.min(W, H) * 0.14, 'rgba(' + cEn + ',.7)', ((t / 45) | 0) + 91, 1.2); g.globalAlpha = 1;
        if (dt > 0) for (let i = 0; i < 3 * nP; i++) pt(L, { f: 'risco', cor: i % 2 ? '#fff' : hexEn, x: hx - ux * rnd(0, 80) * esc + px * rnd(-40, 40) * esc, y: hy - uy * rnd(0, 80) * esc + py * rnd(-40, 40) * esc, vx: -ux * 450, vy: -uy * 450, s: 2 * esc, life: 190, len: 0.15 });
      }
      // — o arco de defesa varre o caminho do golpe —
      if (t >= T_SW && t < T_IMP + 280) {
        const s = clamp((t - T_SW) / (T_IMP - T_SW + 20)), al = clamp((t - T_SW) / 40) * (1 - ease(clamp(tau / 260))), ang0 = angU + Math.PI + lado * (0.95 - 1.9 * ease(s)), R0 = 92 * esc * (0.8 + 0.3 * easeOut(s));
        for (let i = 3; i >= 0; i--) crescente(g, K.x + ux * R0 * 0.15, K.y + uy * R0 * 0.15, ang0 - lado * i * 0.28, 1.05, R0, R0 * 0.52, al * (i ? 0.2 / i : 1), cCl);
      }
      // — fantasmas (rastros) —
      if (atq && !contato && t >= T_GOLPE && t < T_IMP + 20 && t - gTa > 26) { gTa = t; const el = clonar(atq, ra, 'sepia(1) saturate(5) hue-rotate(-35deg) brightness(.95)'); if (el) fantA.push({ el: el, t0: t, x: ux * oa, y: uy * oa }); }
      if (t >= T_IMP && t < T_IMP + 180 && t - gTd > 30) { gTd = t; const el = clonar(def, rd, 'brightness(1.6) saturate(.3) drop-shadow(0 0 10px rgba(' + cAc + ',.9))'); if (el) fantD.push({ el: el, t0: t, x: ux * dd, y: uy * dd }); }
      if (contra && t >= T_C1 && t < T_CI + 20 && t - gTd > 22) { gTd = t; const el = clonar(def, rd, 'brightness(1.5) saturate(.3) drop-shadow(0 0 10px rgba(' + cAc + ',.9))'); if (el) fantD.push({ el: el, t0: t, x: ux * dd, y: uy * dd }); }
      [fantA, fantD].forEach(function (lst) { for (let i = lst.length - 1; i >= 0; i--) { const f = lst[i], u = (t - f.t0) / 260; if (u >= 1) { f.el.remove(); lst.splice(i, 1); } else { f.el.style.translate = f.x + 'px ' + f.y + 'px'; f.el.style.opacity = (0.5 * (1 - u)).toFixed(2); } } });

      // — o choque —
      if (tImp != null) {
        const s = t - tImp;
        if (s < 200) {   // X das lâminas
          const a2 = angU + lado * 1.1, al = 1 - clamp(s / 180), len = 200 * esc * (0.7 + 0.5 * easeOut(clamp(s / 90)));
          g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.globalAlpha = al;
          [[angU, 7], [a2, 5]].forEach(function (l) { g.strokeStyle = 'rgba(' + cAc + ',.8)'; g.lineWidth = l[1] * 2.4 * esc; g.beginPath(); g.moveTo(K.x - Math.cos(l[0]) * len, K.y - Math.sin(l[0]) * len); g.lineTo(K.x + Math.cos(l[0]) * len, K.y + Math.sin(l[0]) * len); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = l[1] * 0.8 * esc; g.stroke(); });
          g.restore();
        }
        if (s < 260) {   // estrela dentada + brilho de 4 pontas
          const R1 = 140 * esc * easeOut(clamp(s / 100)), al = 1 - ease(clamp((s - 30) / 220)), gr = g.createRadialGradient(K.x, K.y, 0, K.x, K.y, Math.max(1, R1));
          gr.addColorStop(0, 'rgba(255,255,255,' + al.toFixed(3) + ')'); gr.addColorStop(0.55, 'rgba(' + cCl + ',' + (al * 0.8).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + cAc + ',0)');
          g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; estrelaImpacto(g, K.x, K.y, R1, 10, 0.25, 12); g.fill(); g.globalAlpha = al; faisca(g, K.x, K.y, R1 * 1.1, '#fff'); g.restore();
        }
        if (s < 150) { g.globalAlpha = 0.55 * (1 - s / 150); linhasVel(g, K.x, K.y, W, H, 50, Math.min(W, H) * 0.08, '#fff', 17, 1.1); g.globalAlpha = 1; }
        if (flash > 0.02 || brilho > 0.02) { g.save(); g.globalCompositeOperation = 'lighter'; const al = (flash * 0.5 + brilho * 0.15) * fl, gr = g.createRadialGradient(K.x, K.y, 0, K.x, K.y, 420 * esc); gr.addColorStop(0, 'rgba(255,255,255,' + al.toFixed(3) + ')'); gr.addColorStop(0.4, 'rgba(' + cAc + ',' + (al * 0.5).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + cAc + ',0)'); g.fillStyle = gr; g.fillRect(K.x - 420 * esc, K.y - 420 * esc, 840 * esc, 840 * esc); g.restore(); }
      }
      // — corte do contra-ataque —
      if (cut != null) {
        const s = t - cut, prog = easeOut(clamp(s / 70)), al = 1 - ease(clamp((s - 90) / 300)), wd = 58 * esc * (1 - 0.5 * clamp(s / 380));
        corte(g, Q.x, Q.y, angS, 440 * esc, wd, cAc, al, prog);
        if (s < 200) { const a = 1 - s / 200; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; faisca(g, Q.x, Q.y, 120 * esc * easeOut(clamp(s / 100)), '#fff'); g.restore(); }
      }
      passoPt(L, dt); desenharPt(g, L);
      passoAneis(g, aneis, dt);
      for (let i = pops.length - 1; i >= 0; i--) {   // onomatopeias, rótulo e dano
        const p = pops[i], u = (t - p.t0) / p.life; if (u > 1) { pops.splice(i, 1); continue; } if (u < 0) continue;
        g.globalAlpha = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1; texto(g, p.txt, p.x, p.y - p.rise * easeOut(u), p.tam * Math.max(0.3, pop(clamp(u * 6))), p.rot, p.fill, p.stroke, p.sk); g.globalAlpha = 1;
      }
      if (op.titulo !== false && banner) {   // "PARRY!"
        const u0 = t - (T_IMP + 70), bw = clamp(dist * 0.9 + 200, 320, W * 0.92) * eb, bh = 58 * eb;
        faixa(g, clamp((A.x + D.x) / 2, bw / 2, W - bw / 2), Math.max(bh * 0.8, Math.min(ra.top, rd.top) - 28 * eb), Math.min(bw, W * 0.94), bh, 'PARRY!', op.sub || '', u0 / 260, (u0 - (rapido ? 420 : 900)) / 240);
      }
    }
    function limpar() {
      fantA.concat(fantD).forEach(f => f.el.remove());
      if (contato) recuo?.cancel();
      else {
        def.style.translate = ''; def.style.scale = ''; def.style.rotate = ''; def.style.filter = fD0; def.style.zIndex = zD0; def.style.position = posD0;
        if (atq) { atq.style.translate = ''; atq.style.rotate = ''; atq.style.filter = fA0; atq.style.zIndex = zA0; atq.style.position = posA0; }
      }
      if (op.onFim) { try { op.onFim(); } catch (x) { console.error(x); } }
    }
    return rodar(FIM, ev, desenhar, limpar, calmo, op, contato ? T_IMP : 0, rapido ? 1.65 : 1).then(() => ({ anulado: true, contra: contra }));
  }
  Efeitos.parry = parry;
})(typeof window !== 'undefined' ? window : this);
