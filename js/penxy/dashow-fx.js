/* Integrado à arena GOGHOS (v0.72.0): cancelamento e pausa da arena, moldura real da carta (GoghosCardShape) e aura de troca atrás das cartas da frente. */
/*!
 * Efeitos do DASHOW ONLY e do WOHS (JS puro, sem áudio externo: tudo desenhado em canvas e sintetizado com Web Audio)
 *   Lazer Descharge ... Efeitos.lazerDescharge(cartaDashow, cartaAlvo, opções)   ataque "I Lazer Descharge" (150)
 *   Regeneração ....... Efeitos.regeneracao(cartaDashow, opções)               passiva: quem é trocado recupera +5 de vida por turno fora da batalha
 *   Troca ............. Efeitos.trocaDashow(cartaQueSai, cartaQueEntra, opções)   a "segunda versão" entra no lugar (a troca vem antes do ataque)
 *   Heart Attack ...... Efeitos.heartAttack(cartaWohs, cartaAlvo, opções)         ataque do WOHS "I Heart Attack" (130)
 *   Troca disponível .. Efeitos.trocaDisponivel(cartaEmCampo, { onClique })       aura clicável enquanto a troca pode ser usada; devolve { parar() }
 *
 * INTERAÇÃO COM O JOGADOR: tocar/clicar na tela durante um efeito acelera ele 3x (callbacks continuam na ordem). { pular: false } desliga.
 *   Efeitos.acelerar(3) faz o mesmo pelo seu código (ex.: botão "pular").
 *
 * QUEM É QUEM: marque as cartas com data-personagem="dashow" e data-personagem="wohs". A Regeneração e a Troca escolhem o visual sozinhas.
 *   Sem a marca: a Regeneração usa o DASHOW (ou passe { personagem: 'wohs' }) e a Troca considera que entra o WOHS (ou passe { entra: 'dashow' }).
 *   No Heart Attack a alma é recortada do <img> da carta do WOHS (ou de { arte: imagem }); sem imagem, é desenhada pelo próprio script.
 *
 *   const h = await Efeitos.heartAttack(wohs, inimigo, { dano: 130, fatal: vidaRestante <= 0, onImpacto: (x) => aplicarDano(x.dano) });
 *   O coração do alvo bate, a alma do WOHS sai da carta, arranca o coração preso pelas veias, morde (CHOMP), o monitor zera
 *   e, se o alvo sobreviveu, volta a bater fraco. A alma volta e o WOHS engole (GULP). Com { fatal: true } o monitor fica reto.
 *
 *   const aura = Efeitos.trocaDisponivel(dashowEmCampo, { onClique: () => Efeitos.trocaDashow(dashowEmCampo, wohsNoBanco) });
 *   aura.parar();   // quando a troca deixar de estar disponível (ex.: depois do ataque)
 *
 *   const res = await Efeitos.lazerDescharge(dashow, inimigo, { dano: 150, onImpacto: (x) => aplicarDano(x.dano) });   // res = { dano }
 *   O olho do Dashow carrega, o laser dispara e dura um pouco, o alvo leva a descarga elétrica (raios, tremor, piscadas) e fica chamuscado.
 *
 *   const r = await Efeitos.regeneracao(dashowNoBanco, { hp: 5, onCura: (x) => curar(x.hp) });   // r = { hp }
 *   Uma lua sobe sobre a carta, a estrela do peito acende, uma onda de luz sobe e aparece "+5". Para cada turno corrido fora da batalha.
 *   No WOHS, o monitor cardíaco atravessa a carta e volta a bater. Com { parceiro: cartaEmCampo } a energia sai do parceiro em arco até o banco.
 *   Use { titulo: false } nos turnos seguintes se não quiser a faixa de novo.
 *
 *   const t = await Efeitos.trocaDashow(dashow, segundaVersao, { onTroca: () => {} });   // as duas se prendem por um laço, se puxam e trocam de lugar
 *   // Quem entra pousa com a assinatura dele: o WOHS espirra nanquim e o fantasma espia ("BOO!"); o DASHOW acende o olho e solta faíscas ("ZZT!").
 *   // No fim as duas cartas ficam visualmente TROCADAS. Troque-as no seu jogo e chame t.restaurar() (limpa o deslocamento) na mesma hora.
 *   // { manter: false } devolve cada uma ao lugar de origem no fim.
 *
 * Opções (lazerDescharge): dano (150, só o número exibido; o cálculo real é do seu jogo) · titulo (true: faixa "LAZER DESCHARGE") · onImpacto({dano}) · onFim()
 * Opções (regeneracao): hp (5) · titulo (true) · sub (texto da faixa pequena) · parceiro (carta em campo: manda a energia até o banco) · onCura({hp}) · onFim()
 * Opções (trocaDashow): titulo (true) · entra ('wohs' | 'dashow') · sub ('ENTRA: ...') · manter (true) · onTroca() no clarão do meio · onFim()
 * Opções (heartAttack): dano (130) · fatal (false) · titulo (true) · arte · onImpacto({dano}) · onFim()
 * Opções (trocaDisponivel): onClique(evento) · texto ('TROCA') · entra · pararAoClicar (true) · som · calmo
 * Em todos: som (true) · volume (0.8) · pular (true) · calmo (segue prefers-reduced-motion: sem hit-stop, sem quadros piscando, sem tremor, menos partículas)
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
      else if (p.f === 'alma') { almaMini(g, p.x, p.y, s, p.rot, al); g.globalAlpha = 1; }
      else if (p.f === 'coracao') { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = al; caminhoCoracao(g, s); g.fillStyle = p.cor; g.fill(); g.lineWidth = Math.max(1, s * 0.22); g.strokeStyle = TINTA; g.stroke(); g.restore(); g.globalAlpha = 1; }
      else if (p.f === 'tinta') {   // gota de nanquim: estica na direção em que voa
        const v = Math.hypot(p.vx, p.vy), k = 1 + Math.min(1.6, v / 380);
        g.save(); g.translate(p.x, p.y); g.rotate(Math.atan2(p.vy, p.vx)); g.globalAlpha = Math.min(1, al * 1.6); g.fillStyle = p.cor;
        g.beginPath(); g.ellipse(0, 0, s * k, s / Math.sqrt(k), 0, 0, PI2); g.fill();
        g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(s * k * 0.35, -s * 0.3 / Math.sqrt(k), s * 0.22, 0, PI2); g.fill(); g.restore();
      }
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
  const rodando = new Set();
  function acelerar(P, f) {   // toque/clique: o efeito corre mais rápido e o som abaixa um pouco
    if (P.vel >= f) return; P.vel = f;
    if (ac && bus) { try { bus.gain.cancelScheduledValues(ac.currentTime); bus.gain.setTargetAtTime(volAtual * 0.55, ac.currentTime, 0.04); } catch (e) {} }
  }
  Efeitos.acelerar = function (f) { rodando.forEach(P => acelerar(P, f || 3)); };   // para um botão "pular" do seu jogo
  function rodar(FIM, evs, desenhar, limpar, calmo, op) {   // op: opções do efeito (pular, signal, encerrar, pausado)
    op = op || {}; const pular = op.pular;   // linha do tempo + hit-stop + câmera lenta + quadros de impacto
    return new Promise(function (resolve) {
      const W = global.innerWidth, H = global.innerHeight, dpr = Math.min(global.devicePixelRatio || 1, 2);
      const cv = document.createElement('canvas'); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99999 });
      document.body.appendChild(cv);
      const g = cv.getContext('2d'), P = { g: g, cv: cv, W: W, H: H, t: 0, r: 0, dt: 0, hs: 0, tremor: 0, sx: 0, sy: 0, imps: [], calmo: calmo, l0: 0, l1: 0, lf: 1, vel: 1 };
      rodando.add(P);
      const toque = function () { acelerar(P, 3); };
      if (pular !== false) global.addEventListener('pointerdown', toque, true);
      P.hit = function (ms) { if (!calmo) P.hs = Math.max(P.hs, ms); };
      P.lento = function (ms, f, atraso) { if (!calmo) { P.l0 = P.r + (atraso || 0); P.l1 = P.l0 + ms; P.lf = f; } };   // câmera lenta que volta ao normal suavemente
      P.impacto = function (seq, fx, fy, extra) { let a = P.r; seq.forEach(function (s) { P.imps.push({ tipo: s[0], r0: a, r1: a + s[1], fx: fx, fy: fy, extra: extra, seed: (Math.random() * 1e6) | 0 }); a += s[1]; }); };
      evs.sort(function (a, b) { return a.t - b.t; });
      let pi = 0, ult = performance.now(), mb = 'normal';
      function quadro(agora) {
        if (op.signal?.aborted || op.encerrar?.()) {   // arena: ação cancelada ou efeitos desligados
          try { limpar(P); } catch (e) { console.error(e); }
          cv.remove(); rodando.delete(P); global.removeEventListener('pointerdown', toque, true); resolve(); return;
        }
        if (op.pausado?.()) { ult = agora; global.requestAnimationFrame(quadro); return; }   // arena: pausa, janela aberta ou aba oculta
        const real = Math.min(0.05, Math.max(0, (agora - ult) / 1000)) * P.vel; ult = agora; P.r += real * 1000;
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
        else {
          try { limpar(P); } catch (e) { console.error(e); }
          cv.remove(); rodando.delete(P); global.removeEventListener('pointerdown', toque, true);
          if (P.vel > 1 && ac && bus && ![...rodando].some(q => q.vel > 1)) { try { bus.gain.setTargetAtTime(volAtual, ac.currentTime, 0.08); } catch (e) {} }
          resolve();
        }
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
  function hexCarta(g, cx, cy, w, h, k) {   // contorno da carta (para recortar o brilho de cura); arena: formato real da moldura
    if (global.GoghosCardShape) { const kk = k || 1; g.beginPath(); global.GoghosCardShape.POLY.forEach(function (p, i) { const x = cx + (p[0] - 0.5) * w * kk, y = cy + (p[1] - 0.5) * h * kk; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); return; }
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
  function olhoBrilho(g, x, y, r, a, halo, lente) {   // brilho do olho carregando: núcleo branco, halo, reflexo de lente horizontal e estrela de 4 pontas
    if (a <= 0.01) return;
    const meio = halo ? 'rgba(' + lente + ',.85)' : 'rgba(210,170,255,.85)'; halo = halo || VIOLETA; lente = lente || LILAS;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a);
    const gr = g.createRadialGradient(x, y, 0, x, y, r * 2.4); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, meio); gr.addColorStop(0.55, 'rgba(' + halo + ',.35)'); gr.addColorStop(1, 'rgba(' + halo + ',0)');
    g.fillStyle = gr; g.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
    g.save(); g.translate(x, y); g.scale(1, 0.07); const g2 = g.createRadialGradient(0, 0, 0, 0, 0, r * 7); g2.addColorStop(0, 'rgba(255,255,255,.9)'); g2.addColorStop(1, 'rgba(' + lente + ',0)'); g.fillStyle = g2; g.fillRect(-r * 7, -r * 7, r * 14, r * 14); g.restore();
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
      if (dt > 0 && t >= T_END && t < T_END + 750 && t - gHold > 90 + (t - T_END) * 0.25) {   // eletricidade que sobra correndo pela carta
        gHold = t; const x0 = rt.left + rnd(0.15, 0.85) * rt.width + tx, y0 = rt.top + rnd(0.15, 0.85) * rt.height + ty, an = rnd(0, PI2), l = rnd(20, 55) * esc;
        arcos.push({ x0: x0, y0: y0, x1: x0 + Math.cos(an) * l, y1: y0 + Math.sin(an) * l, seed: (Math.random() * 1e6) | 0, t0: t, life: 100, w: 1.2 * esc, jit: 8 * esc, cor: Math.random() < 0.5 ? VIOLETA : CIANO });
      }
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

  /* ---------------- WOHS: DADOS DA ARTE ---------------- */
  // Frações medidas na carta SEM as margens transparentes. O PNG original (1536x2048, com margens) também funciona: é ajustado sozinho.
  const W_OLHO = [0.655, 0.224], W_BOCA = [0.787, 0.337], W_ESTRELA = [0.713, 0.619];
  const CREME = '249,223,160', ROSA = '227,165,146', SANGUE = '255,0,85', TINTA = '#120c18';
  const MARGEM = { x: 159 / 1536, y: 14 / 2048, w: 1218 / 1536, h: 2034 / 2048 };
  // contorno da cabeça e do foguinho de cima, em pixels do PNG original (viram frações da carta)
  const fr = lista => lista.map(p => [(550 + p[0] / 2 - 159) / 1218, (250 + p[1] / 2 - 14) / 2034]);
  const P_ALMA = fr([[478, 214], [522, 202], [566, 224], [612, 264], [650, 250], [720, 218], [830, 184], [965, 164], [1055, 232], [1190, 280], [1315, 318], [1268, 392], [1372, 515], [1388, 690], [1372, 880], [1340, 1000], [1270, 1080], [1185, 1150], [1150, 1215], [1165, 1330], [1195, 1440], [1090, 1465], [960, 1525], [850, 1548], [740, 1555], [630, 1535], [520, 1500], [420, 1445], [330, 1380], [255, 1290], [190, 1190], [150, 1100], [145, 990], [160, 890], [192, 790], [238, 680], [295, 570], [350, 488], [372, 440], [368, 362], [420, 322], [476, 280]]);
  const P_FOGO = fr([[84, 232], [108, 188], [180, 152], [268, 146], [308, 176], [302, 214], [240, 250], [240, 300], [176, 354], [96, 362], [80, 345], [140, 300], [136, 285], [90, 262]]);
  function areaCarta(el, quemE) {   // retângulo do desenho da carta (descarta as margens transparentes do PNG original do WOHS)
    if (global.GoghosCardShape && el.closest && el.closest('[data-battle-card]')) return caixa(el);   // arena: moldura da carta
    const r = el.getBoundingClientRect(), m = quemE === 'wohs' && r.width / r.height > 0.68;
    const left = r.left + (m ? MARGEM.x * r.width : 0), top = r.top + (m ? MARGEM.y * r.height : 0), width = r.width * (m ? MARGEM.w : 1), height = r.height * (m ? MARGEM.h : 1);
    return { left: left, top: top, width: width, height: height, right: left + width, bottom: top + height };
  }
  function arteDe(el, forcada) {   // a imagem da carta (para a alma sair de dentro da própria arte)
    const i = forcada || (/^(IMG|CANVAS)$/.test(el.tagName) ? el : el.querySelector('img,canvas'));
    return i && i.complete !== false && (i.naturalWidth || i.width) > 0 ? i : null;
  }
  function recortar(arte, poli, larg, seed) {   // recorta um pedaço da arte e contorna com traço de rascunho
    const iw = arte.naturalWidth || arte.width, ih = arte.naturalHeight || arte.height, m = iw / ih > 0.68;
    const px = poli.map(p => [(m ? MARGEM.x + p[0] * MARGEM.w : p[0]) * iw, (m ? MARGEM.y + p[1] * MARGEM.h : p[1]) * ih]);
    const xs = px.map(p => p[0]), ys = px.map(p => p[1]), x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys), sw = Math.max.apply(null, xs) - x0, sh = Math.max.apply(null, ys) - y0;
    const k = larg / sw, pad = Math.ceil(larg * 0.08), alt = sh * k, cv = document.createElement('canvas');
    cv.width = Math.ceil(larg + pad * 2); cv.height = Math.ceil(alt + pad * 2);
    const g = cv.getContext('2d'), R = sr(seed), L = px.map(p => [pad + (p[0] - x0) * k, pad + (p[1] - y0) * k]);
    const caminho = j => { g.beginPath(); L.forEach((p, i) => { const x = p[0] + (R() - 0.5) * j, y = p[1] + (R() - 0.5) * j; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); };
    g.lineJoin = 'round';
    g.save(); g.shadowColor = 'rgba(' + CREME + ',.95)'; g.shadowBlur = pad * 0.8; caminho(0); g.lineWidth = pad * 0.5; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.fill(); g.restore();
    g.save(); caminho(0); g.clip(); g.drawImage(arte, x0, y0, sw, sh, pad, pad, larg, alt); g.restore();
    g.strokeStyle = TINTA; [[0.014, 0], [0.006, 0.03], [0.004, 0.05]].forEach(c => { g.lineWidth = Math.max(1, larg * c[0]); caminho(larg * c[1]); g.stroke(); });
    return { cv: cv, larg: larg, alt: alt, pad: pad, bx: x0 / iw, by: y0 / ih };
  }
  function almaDesenho(larg, seed) {   // reserva: alma desenhada à mão, para quando a carta não tem <img> (ex.: imagem em CSS)
    const pad = Math.ceil(larg * 0.08), cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil(larg + pad * 2);
    const g = cv.getContext('2d'), R = sr(seed), c = pad + larg / 2, r = larg * 0.46;
    const bola = (x, y, rx, ry, fill, n) => { for (let q = 0; q < n; q++) { g.beginPath(); for (let i = 0; i <= 26; i++) { const a = i / 26 * PI2, k = 1 + (R() - 0.5) * 0.06; i ? g.lineTo(x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k) : g.moveTo(x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k); } if (!q && fill) { g.fillStyle = fill; g.fill(); } g.strokeStyle = TINTA; g.lineWidth = Math.max(1, larg * (q ? 0.005 : 0.014)); g.stroke(); } };
    bola(c, c, r, r, '#fff', 3); bola(c + r * 0.1, c - r * 0.45, r * 0.16, r * 0.16, TINTA, 2); bola(c + r * 0.55, c + r * 0.05, r * 0.3, r * 0.38, TINTA, 3);
    return { cv: cv, larg: larg, alt: larg, pad: pad, bx: 0, by: 0, reserva: true };
  }
  function carimbar(g, s, ax, ay, x, y, larg, sx, rot, a, est) {   // desenha o recorte com o ponto (ax,ay) do recorte em (x,y); est = [ângulo, força]: estica (+) ou achata (-) nessa direção
    if (a <= 0.01 || larg < 1) return;
    const k = larg / s.larg;
    g.save(); g.globalAlpha = clamp(a); g.translate(x, y);
    if (est && Math.abs(est[1]) > 0.004) { g.rotate(est[0]); g.scale(1 + est[1], 1 - est[1] * 0.55); g.rotate(-est[0]); }
    g.rotate(rot); g.scale(sx, 1);
    g.drawImage(s.cv, -(s.pad + ax * s.larg) * k, -(s.pad + ay * s.alt) * k, s.cv.width * k, s.cv.height * k); g.restore();
  }
  function almaMini(g, x, y, r, rot, a) {   // foguinho-alma (partícula)
    g.save(); g.translate(x, y); g.rotate(Math.sin(rot) * 0.5); g.globalAlpha = clamp(a); g.fillStyle = '#fff'; g.strokeStyle = TINTA; g.lineWidth = Math.max(1, r * 0.24); g.lineJoin = 'round';
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI); g.quadraticCurveTo(-r, -r * 0.9, r * 0.15, -r * 2.2); g.quadraticCurveTo(-r * 0.05, -r * 1.1, r, 0); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = TINTA; g.beginPath(); g.arc(r * 0.25, -r * 0.05, r * 0.26, 0, PI2); g.fill(); g.restore();
  }
  function solOlho(g, x, y, R, a) {   // símbolo da estrela do WOHS: arco sobre um ponto
    if (a <= 0.01) return;
    crescente(g, x, y + R * 0.25, -Math.PI / 2, 1.35, R, R * 0.55, a, CREME);
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a); const gr = g.createRadialGradient(x, y + R * 0.22, 0, x, y + R * 0.22, R * 0.3); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgb(' + CREME + ')'); g.fillStyle = gr; g.beginPath(); g.arc(x, y + R * 0.22, R * 0.3, 0, PI2); g.fill(); g.restore();
  }
  const VISUAL = {   // identidade de cada versão (usada na Regeneração e na Troca)
    dashow: { nome: 'DASHOW ONLY', estrela: ESTRELA, luz: LUA, halo: '205,184,255', vinheta: '110,90,200', cura: ['#7dffb3', '#f7e3a1', '#cdb8ff', '#f7e3a1'], forma: 'lua', rastro: LILAS,
      fantasma: 'brightness(1.4) saturate(.4) drop-shadow(0 0 8px rgba(' + LILAS + ',.9))', emblema: (g, x, y, R, a) => crescente(g, x, y, 0.35, 1.3, R, R * 0.42, a, LUA) },
    wohs: { nome: 'WOHS', estrela: W_ESTRELA, luz: CREME, halo: ROSA, vinheta: '170,70,100', cura: ['#7dffb3', '#f9dfa0', '#ffffff', '#e3a592'], forma: 'alma', rastro: CREME, lente: CREME, olho: ROSA,
      fantasma: 'grayscale(1) brightness(1.35) drop-shadow(0 0 8px rgba(' + CREME + ',.9))', emblema: solOlho }
  };
  const versao = v => String(v || '').toLowerCase() === 'wohs' ? 'wohs' : 'dashow';

  /* ---------------- WOHS: DESENHO DO ATAQUE ---------------- */
  function caminhoCoracao(g, s) {   // coração centrado em (0,0), meia-largura s
    g.beginPath(); g.moveTo(0, s * 0.92); g.bezierCurveTo(-s * 1.4, s * 0.05, -s * 1.08, -s * 1.08, 0, -s * 0.4); g.bezierCurveTo(s * 1.08, -s * 1.08, s * 1.4, s * 0.05, 0, s * 0.92); g.closePath();
  }
  function coracao(g, x, y, s, a, seed, trinca, lado, abre) {   // coração rabiscado; lado -1/1 desenha só uma metade (partido)
    if (a <= 0.01 || s < 1) return;
    const R = sr(seed), fenda = [[0, -s * 1.2], [0, -s * 0.4], [-s * 0.2, -s * 0.15], [s * 0.14, s * 0.1], [-s * 0.14, s * 0.4], [s * 0.1, s * 0.62], [0, s * 0.92], [0, s * 1.3]];
    g.save(); g.globalAlpha = clamp(a); g.translate(x + (lado || 0) * (abre || 0), y + (abre || 0) * (abre || 0) / (s * 3 + 1)); g.rotate((lado || 0) * (abre || 0) / (s * 2.6)); g.lineJoin = 'round'; g.lineCap = 'round';
    if (lado) { g.beginPath(); fenda.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.lineTo(lado * s * 1.7, s * 1.3); g.lineTo(lado * s * 1.7, -s * 1.2); g.closePath(); g.clip(); }
    g.save(); g.shadowColor = 'rgba(' + SANGUE + ',.9)'; g.shadowBlur = s * 0.5; caminhoCoracao(g, s); const gr = g.createLinearGradient(-s * 0.6, -s * 0.7, s * 0.5, s * 0.8); gr.addColorStop(0, 'rgb(' + SANGUE + ')'); gr.addColorStop(1, '#8c1252'); g.fillStyle = gr; g.fill(); g.restore();
    g.save(); caminhoCoracao(g, s); g.clip(); g.strokeStyle = 'rgba(18,12,24,.7)'; g.lineWidth = Math.max(1, s * 0.025);
    for (let i = 0; i < 17; i++) { const bx = s * (-0.1 + i * 0.075) + (R() - 0.5) * s * 0.08; g.beginPath(); g.moveTo(bx + s * 0.5, s * (0.05 + R() * 0.2) - i * s * 0.03); g.lineTo(bx - s * 0.12, s * (0.75 + R() * 0.3) - i * s * 0.03); g.stroke(); }
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-s * 0.48, -s * 0.38, s * 0.2, s * 0.11, -0.7, 0, PI2); g.fill(); g.restore();
    g.strokeStyle = TINTA; [[0.1, 0], [0.04, 0.06], [0.025, 0.09]].forEach(c => { g.save(); g.translate((R() - 0.5) * s * c[1], (R() - 0.5) * s * c[1]); g.rotate((R() - 0.5) * c[1] * 1.4); g.lineWidth = Math.max(1, s * c[0]); caminhoCoracao(g, s); g.stroke(); g.restore(); });
    const n = Math.floor(clamp(trinca || 0) * 6);
    if (n > 0 || lado) { const ate = lado ? fenda.length - 1 : n + 1; g.beginPath(); for (let i = 1; i <= Math.min(ate, 6); i++) i > 1 ? g.lineTo(fenda[i][0], fenda[i][1]) : g.moveTo(fenda[i][0], fenda[i][1]); g.strokeStyle = TINTA; g.lineWidth = s * 0.15; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, s * 0.055); g.stroke(); }
    g.restore();
  }
  function cordao(g, x0, y0, x1, y1, w, t, a) {   // cordão de ectoplasma rabiscado que liga a alma à carta
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy); if (L < 4 || w < 0.5 || a <= 0.01) return;
    const nx = -dy / L, ny = dx / L, n = 26, R = sr(((t / 80) | 0) + 3);
    const ponto = (s, lado) => { const o = Math.sin(s * 11 - t * 0.02) * w * 0.55 * Math.sin(Math.PI * s), ww = w * (0.25 + 0.75 * s) * lado * 0.5 * (1 + 0.18 * Math.sin(s * 23 + t * 0.015)); return [x0 + dx * s + nx * (o + ww), y0 + dy * s + ny * (o + ww)]; };
    g.save(); g.globalAlpha = clamp(a); g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); for (let i = 0; i <= n; i++) { const p = ponto(i / n, 1); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } for (let i = n; i >= 0; i--) { const p = ponto(i / n, -1); g.lineTo(p[0], p[1]); } g.closePath(); g.fillStyle = 'rgba(255,255,255,.92)'; g.fill();
    [1, -1].forEach(lado => { for (let q = 0; q < 2; q++) { g.beginPath(); for (let i = 0; i <= n; i++) { const p = ponto(i / n, lado), j = q ? w * 0.3 : w * 0.08, x = p[0] + (R() - 0.5) * j, y = p[1] + (R() - 0.5) * j; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.strokeStyle = TINTA; g.lineWidth = Math.max(1, w * (q ? 0.04 : 0.12)); g.stroke(); } });
    g.strokeStyle = TINTA; g.lineWidth = Math.max(1, w * 0.04);   // hachura de rascunho por dentro
    for (let i = 1; i < n - 1; i++) { const p = ponto(i / n, 0.95), q = ponto((i + 1.5) / n, 0.15 + R() * 0.35); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); }
    g.restore();
  }
  function aroRabisco(g, x, y, r, seed, cor, lw, a) {   // anel desenhado à mão (a versão do WOHS dos anéis de carga)
    if (a <= 0.01) return;
    const R = sr(seed); g.save(); g.globalAlpha = clamp(a); g.strokeStyle = cor; g.lineWidth = lw; g.lineCap = 'round';
    for (let q = 0; q < 2; q++) { const a0 = R() * PI2; g.beginPath(); for (let i = 0; i <= 30; i++) { const an = a0 + i / 30 * PI2 * 0.92, rr = r * (1 + (R() - 0.5) * 0.14); i ? g.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr) : g.moveTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); } g.stroke(); }
    g.restore();
  }
  function pqrst(q) {   // um batimento do eletrocardiograma (q de 0 a 1; negativo = para cima)
    if (q < 0 || q > 1) return 0;
    if (q < 0.15) return -0.15 * Math.sin(q / 0.15 * Math.PI);
    if (q < 0.3) return 0;
    if (q < 0.36) return 0.15 * (q - 0.3) / 0.06;
    if (q < 0.42) return lerp(0.15, -1, (q - 0.36) / 0.06);
    if (q < 0.5) return lerp(-1, 0.45, (q - 0.42) / 0.08);
    if (q < 0.56) return lerp(0.45, 0, (q - 0.5) / 0.06);
    if (q < 0.6) return 0;
    if (q < 0.85) return -0.25 * Math.sin((q - 0.6) / 0.25 * Math.PI);
    return 0;
  }
  function tracoECG(g, x0, cy, tw, amp, prog, picos, wq, lw) {   // a linha do monitor (picos: [[posição 0-1, força]]); devolve a ponta
    const f = s => picos.reduce((v, p) => v + p[1] * pqrst((s - p[0]) / wq + 0.42), 0), fimS = clamp(prog), n = Math.max(8, Math.ceil(tw * fimS / 2.5));
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath();
    for (let i = 0; i <= n; i++) { const s = fimS * i / n, px = x0 + s * tw, py = cy + f(s) * amp; i ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(' + SANGUE + ',.35)'; g.lineWidth = lw * 2.4; g.stroke();
    g.globalCompositeOperation = 'source-over'; g.strokeStyle = TINTA; g.lineWidth = lw * 1.5; g.stroke(); g.strokeStyle = 'rgb(' + SANGUE + ')'; g.lineWidth = lw; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, lw * 0.36); g.stroke();
    const hx = x0 + fimS * tw, hy = cy + f(fimS) * amp; g.fillStyle = '#fff'; g.shadowColor = 'rgb(' + SANGUE + ')'; g.shadowBlur = lw * 4; g.beginPath(); g.arc(hx, hy, lw * 1.1, 0, PI2); g.fill();
    g.restore();
    return picos.reduce((v, p) => { const d = fimS - p[0]; return d >= 0 && d < 0.08 ? Math.max(v, (1 - d / 0.08) * Math.min(1, p[1])) : v; }, 0);   // quanto o último pico acabou de passar
  }
  function painelECG(g, x, y, w, h, prog, picos, a) {   // monitor cardíaco em painel, com coração que pulsa a cada batida
    if (a <= 0.01 || prog <= 0) return;
    const r = h * 0.2, caixa = () => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    g.save(); g.globalAlpha = clamp(a);
    g.save(); g.translate(h * 0.08, h * 0.1); caixa(); g.fillStyle = 'rgba(0,0,0,.5)'; g.fill(); g.restore();
    caixa(); g.fillStyle = 'rgba(16,6,18,.92)'; g.fill(); g.lineWidth = Math.max(2, h * 0.07); g.strokeStyle = TINTA; g.stroke(); g.lineWidth = Math.max(1, h * 0.025); g.strokeStyle = 'rgba(' + SANGUE + ',.6)'; g.stroke();
    g.save(); caixa(); g.clip();
    const passo = h / 4; g.strokeStyle = 'rgba(' + SANGUE + ',.14)'; g.lineWidth = 1; g.beginPath();
    for (let gx = x + passo; gx < x + w; gx += passo) { g.moveTo(gx, y); g.lineTo(gx, y + h); }
    for (let gy = y + passo; gy < y + h; gy += passo) { g.moveTo(x, gy); g.lineTo(x + w, gy); }
    g.stroke();
    const bate = tracoECG(g, x + h * 0.66, y + h * 0.6, w - h * 0.86, h * 0.34, prog, picos, clamp(h * 1.5 / w, 0.07, 0.22), Math.max(1.5, h * 0.05));
    g.restore();
    g.save(); g.translate(x + h * 0.33, y + h * 0.5); caminhoCoracao(g, h * 0.17 * (1 + 0.45 * bate)); g.fillStyle = bate > 0.05 ? 'rgb(' + SANGUE + ')' : '#5a1030'; g.fill(); g.lineWidth = Math.max(1, h * 0.04); g.strokeStyle = '#fff'; g.stroke(); g.restore();
    g.restore();
  }
  function veias(g, x0, y0, x1, y1, s, t, a, solta) {   // veias que prendem o coração ao peito do alvo; solta (0-1) = arrebentadas, recolhendo
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy); if (L < 2 || a <= 0.01) return;
    const nx = -dy / L, ny = dx / L;
    g.save(); g.globalAlpha = clamp(a); g.lineCap = 'round'; g.lineJoin = 'round';
    for (let k = 0; k < 3; k++) {
      const off = (k - 1) * s * 0.38, ate = solta ? (1 - easeOut(solta)) * 0.5 : 1, w = s * (0.17 - 0.035 * Math.abs(k - 1)) * (solta ? 1 - solta * 0.5 : clamp(1.5 - L / (s * 2.6), 0.4, 1)), pts = [];
      for (let i = 0; i <= 16; i++) { const u = ate * i / 16, wob = Math.sin(u * 9 + t * 0.03 + k * 2) * s * 0.12 * Math.sin(Math.PI * u) + (solta ? Math.sin(u * 16 + t * 0.07 + k) * s * 0.25 * u : 0), o = off * Math.sin(Math.PI * Math.min(1, u * 1.08)) + wob; pts.push([x0 + dx * u + nx * o, y0 + dy * u + ny * o]); }
      const tr = () => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); };
      tr(); g.strokeStyle = TINTA; g.lineWidth = w + s * 0.08; g.stroke(); g.strokeStyle = k === 1 ? '#a0145a' : 'rgb(' + SANGUE + ')'; g.lineWidth = w; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = Math.max(1, w * 0.22); g.stroke();
    }
    g.restore();
  }
  function dentes(g, x, y, R, u, a) {   // mordida: duas fileiras de dentes que fecham sobre o coração
    if (a <= 0.01) return;
    const abre = R * 1.15 * (1 - easeOut(clamp(u))) + R * 0.02, n = 5, w = R * 2.4, d = w / n;
    g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.lineJoin = 'round';
    [-1, 1].forEach(s => {
      const base = s * (abre + R * 0.15), ponta = s * (abre - R * 0.32), sh = s > 0 ? d / 2 : 0;
      g.beginPath(); g.moveTo(-w / 2 + sh, s * (abre + R * 0.6)); g.lineTo(-w / 2 + sh, base);
      for (let i = 0; i < n; i++) { const xx = -w / 2 + sh + i * d; g.lineTo(xx + d / 2, ponta); g.lineTo(xx + d, base); }
      g.lineTo(w / 2 + sh, s * (abre + R * 0.6)); g.closePath();
      g.fillStyle = '#fff'; g.fill(); g.strokeStyle = TINTA; g.lineWidth = Math.max(1.5, R * 0.07); g.stroke();
    });
    g.restore();
  }
  function contornoPossuido(g, cx, cy, w, h, seed, a, esc) {   // a carta "possuída": contorno de rascunho fervendo, com fiapos saindo
    if (a <= 0.01) return;
    const R = sr(seed), hx = w * 0.52, hy = h * 0.53, V = [[0, -hy], [hx, -hy * 0.78], [hx, hy * 0.78], [0, hy], [-hx, hy * 0.78], [-hx, -hy * 0.78]], pts = [];
    V.forEach((p, i) => { const q = V[(i + 1) % 6]; for (let k = 0; k < 7; k++) { const u = k / 7, j = (R() - 0.5) * 9 * esc; pts.push([cx + lerp(p[0], q[0], u) + j, cy + lerp(p[1], q[1], u) + (R() - 0.5) * 9 * esc]); } });
    g.save(); g.globalAlpha = clamp(a); g.lineJoin = 'round'; g.lineCap = 'round';
    const tr = () => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };
    tr(); g.strokeStyle = TINTA; g.lineWidth = 6 * esc; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 2 * esc; g.stroke();
    for (let i = 0; i < 9; i++) {   // fiapos de tinta
      const p = pts[(R() * pts.length) | 0], ang = Math.atan2(p[1] - cy, p[0] - cx) + (R() - 0.5) * 0.8, l = (14 + R() * 26) * esc * a;
      g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[0] + Math.cos(ang + 0.6) * l * 0.6, p[1] + Math.sin(ang + 0.6) * l * 0.6, p[0] + Math.cos(ang) * l, p[1] + Math.sin(ang) * l);
      g.strokeStyle = TINTA; g.lineWidth = 3.5 * esc; g.stroke();
    }
    g.restore();
  }

  /* ---------------- WOHS: SOM ---------------- */
  function lamento(t, dur, f0, f1, vol) {   // grito de assombração: duas vozes com vibrato
    [1, 1.495].forEach(function (m, i) {
      const o = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain(), f = ac.createBiquadFilter(), g = ac.createGain();
      o.type = i ? 'triangle' : 'sawtooth'; o.frequency.setValueAtTime(f0 * m, t); o.frequency.exponentialRampToValueAtTime(f1 * m, t + dur);
      lfo.frequency.value = 11 + i * 3; lg.gain.value = f0 * 0.06; lfo.connect(lg); lg.connect(o.frequency);
      f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(1500, t); f.frequency.exponentialRampToValueAtTime(700, t + dur);
      env(g, t, 0.04, dur, vol / (1 + i)); o.connect(f); f.connect(g); g.connect(bus); [o, lfo].forEach(function (n) { n.start(t); n.stop(t + dur + 0.05); });
    });
  }
  Object.assign(Som, {
    batida: function (t, v) { v = v == null ? 1 : v; [[0, 82, 1], [0.13, 66, 0.7]].forEach(function (b) { tom(t + b[0], 'sine', b[1], 32, 0.2, 0.75 * v * b[2]); tom(t + b[0], 'triangle', b[1] * 2.4, 70, 0.08, 0.22 * v * b[2]); sopro(t + b[0], 0.07, 500, 120, 0.7, 0.2 * v * b[2], 0.1, 'lowpass'); }); },
    puxa: function (t, dur) { sopro(t, dur, 250, 4200, 3, 0.2, 0.92); onda(t, dur, 130, 520, 0.09, 'sawtooth', 300, 1800); onda(t, dur, 46, 70, 0.2, 'sine', 200, 300); },
    grito: function (t) { lamento(t, 0.75, 880, 330, 0.28); sopro(t, 0.4, 5200, 700, 0.8, 0.45, 0.08); tom(t, 'sine', 110, 38, 0.4, 0.6); },
    aperta: function (t, dur) { for (let k = 0; k < 11; k++) { const u = Math.pow(k / 11, 0.75); tom(t + dur * u, 'square', 190 + 520 * u, 120 + 400 * u, 0.035, 0.05 + 0.08 * u, [2500, 600]); } onda(t, dur, 180, 740, 0.13, 'sawtooth', 400, 3000); },
    parte: function (t) { sopro(t, 0.04, 6000, 6000, 0.5, 0.85, 0.3, 'highpass'); estrondo(t, 130, 0.8, 0.9); for (let k = 0; k < 8; k++) tom(t + k * 0.028 + rnd(0, 0.02), 'triangle', rnd(900, 3400), rnd(200, 600), 0.09, 0.14); fogo(t, 0.5, 0.25, 3000); },
    volta: function (t) { sopro(t, 0.4, 3800, 300, 1.4, 0.24, 0.35); lamento(t, 0.38, 330, 620, 0.08); },
    bip: function (t, v) { tom(t, 'sine', 988, 988, 0.09, 0.05 + 0.07 * (v == null ? 1 : Math.min(1, v))); },
    linhaReta: function (t, dur) {   // o "biiiip" do monitor parado
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = 988;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.085, t + 0.012); g.gain.setValueAtTime(0.085, t + Math.max(0.02, dur - 0.05)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.02);
    },
    chomp: function (t) {   // mandíbula fechando e o "crec"
      sopro(t, 0.09, 900, 5200, 1.3, 0.22, 0.85);
      tom(t + 0.09, 'square', 280, 60, 0.08, 0.3, [3200, 300]); tom(t + 0.09, 'sine', 140, 40, 0.18, 0.55);
      for (let k = 0; k < 5; k++) sopro(t + 0.095 + k * 0.026, 0.025, rnd(1800, 4500), rnd(500, 900), 2, 0.32, 0.1);
    },
    tinta: function (t) { sopro(t, 0.25, 900, 200, 0.8, 0.35, 0.05, 'lowpass'); for (let k = 0; k < 6; k++) tom(t + 0.05 + k * 0.035 + rnd(0, 0.02), 'sine', rnd(500, 900), rnd(120, 200), 0.06, 0.12); },
    gulp: function (t) { tom(t, 'sine', 420, 140, 0.12, 0.38); tom(t + 0.13, 'sine', 160, 400, 0.15, 0.32); sopro(t + 0.1, 0.12, 400, 150, 1, 0.15, 0.2, 'lowpass'); },
    boo: function (t) { lamento(t, 0.45, 280, 720, 0.16); lamento(t + 0.4, 0.4, 720, 240, 0.12); sopro(t, 0.3, 300, 2500, 1.5, 0.15, 0.6); },
    zzt: function (t) { fogo(t, 0.45, 0.3, 4500); tom(t, 'sawtooth', 2400, 300, 0.25, 0.15, [8000, 900]); tom(t + 0.12, 'sawtooth', 1800, 200, 0.2, 0.1, [8000, 900]); tom(t, 'sine', 90, 40, 0.3, 0.4); },
    laco: function (t) { cristal(t, 1046, 0.08, 0.9); cristal(t + 0.08, 1568, 0.07, 0.9); sopro(t, 0.35, 600, 3000, 2, 0.1, 0.7); }
  });

  /* ---------------- ATAQUE: I HEART ATTACK (WOHS) ---------------- */
  function heartAttack(origem, alvo, op) {
    op = Object.assign({ som: true, volume: 0.8, titulo: true, fatal: false }, op);
    if (!origem || !alvo) return Promise.resolve(null);
    const calmo = op.calmo != null ? !!op.calmo : calmoSistema, dano = op.dano != null ? op.dano : 130, snd = sonoriza(op), nP = calmo ? 0.5 : 1;
    const ro = areaCarta(origem, 'wohs'), rt = caixa(alvo), W = global.innerWidth, H = global.innerHeight, S = centro(ro), T = centro(rt);
    const dx = T.x - S.x, dy = T.y - S.y, dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist, lado = dx < -4 ? -1 : 1, angV = Math.atan2(dy, dx);
    const esc = clamp(Math.sqrt(rt.width * rt.height) / 260, 0.5, 1.6), eb = clamp(esc, 0.8, 1.4), Rc = rt.width * 0.27;
    const naCarta = f => ({ x: ro.left + f[0] * ro.width, y: ro.top + f[1] * ro.height }), B0 = naCarta(W_BOCA), E0 = naCarta(W_OLHO), ES = naCarta(W_ESTRELA), I = { x: T.x, y: T.y - rt.height * 0.06 };
    const xs = P_ALMA.map(p => p[0]), ys = P_ALMA.map(p => p[1]), ax0 = Math.min.apply(null, xs), aw = Math.max.apply(null, xs) - ax0, ay0 = Math.min.apply(null, ys), ah = Math.max.apply(null, ys) - ay0;
    const L0 = aw * ro.width, L1 = Math.min(Math.max(rt.width * 1.15, L0 * 1.15), W * 0.62, H * 0.75);   // tamanho da alma na carta e no ataque
    const arte = arteDe(origem, op.arte), res = Math.min(900, Math.round(L1 * Math.min(global.devicePixelRatio || 1, 2)));
    const almas = [], fogos = [];
    for (let i = 0; i < 3; i++) {
      let s = null, f = null;
      if (arte) { try { s = recortar(arte, P_ALMA, res, 11 + i * 7); f = recortar(arte, P_FOGO, Math.round(res * 0.3), 31 + i); } catch (e) { console.error(e); } }
      almas.push(s || almaDesenho(res, 11 + i * 7)); if (f) fogos.push(f);
    }
    const bx = almas[0].reserva ? 0.77 : (W_BOCA[0] - ax0) / aw, by = almas[0].reserva ? 0.52 : (W_BOCA[1] - ay0) / ah;
    // linha do tempo (ms)
    const BATIDAS = [150, 620, 980, 1230], T_SIL = 1380, T_FIRE = 1470, T_AGARRA = 1720, T_MORDE = 2060, T_IMP = 2240, T_DMG = T_IMP + 170, T_VOLTA = 2760, T_DENTRO = 3180, T_END = 3300;
    const ECG0 = T_DMG + 60, ECG_DUR = 1050, PICOS = op.fatal ? [[0.13, 1], [0.33, 0.95]] : [[0.13, 1], [0.33, 0.95], [0.86, 0.42]], T_REC = ECG0 + 0.86 * ECG_DUR, FIM = ECG0 + ECG_DUR + 700;
    const pulso = t => BATIDAS.reduce((s, b) => s + Math.exp(-Math.pow((t - b - 20) / 65, 2)) + 0.65 * Math.exp(-Math.pow((t - b - 150) / 65, 2)), 0);
    // onde o fantasma morde e até onde ele arranca o coração
    const chega = { x: I.x - lado * Rc * 0.1, y: I.y + Rc * 0.12 }, puxao = Math.min(150 * esc, Math.max(0, dist - rt.width * 0.5 - ro.width * 0.5) * 0.55 + Rc * 0.6, dist * 0.32), HF = { x: chega.x - ux * puxao, y: chega.y - uy * puxao };
    const ew = Math.min(Math.max(rt.width * 1.5, 230 * esc), W * 0.9), eh = 62 * esc, ex = clamp(T.x - ew / 2, 8, W - ew - 8), ey = Math.min(rt.bottom + 10 * esc, H - eh - 8);   // painel do monitor
    const bfO = filtroBase(origem), bfA = filtroBase(alvo), pos0 = origem.style.position, z0 = origem.style.zIndex, fO0 = origem.style.filter, fA0 = alvo.style.filter;
    if (global.getComputedStyle(origem).position === 'static') origem.style.position = 'relative'; origem.style.zIndex = 99997;
    let L = [], aneis = [], pops = [], flash = 0, kb = 0, gSuga = 0, gulpT = null, rastro = [], gRastro = -999;

    const extra = function (g, tipo) {   // quadros de impacto: mordida e coração partindo em silhueta
      const pos = tipo === 'pos';
      g.fillStyle = pos ? 'rgb(' + SANGUE + ')' : '#fff'; estrelaImpacto(g, HF.x, HF.y, Rc * 2.6, 13, 0.4, 9); g.fill();
      g.save(); g.translate(HF.x, HF.y); g.fillStyle = pos ? TINTA : '#05070c'; caminhoCoracao(g, Rc * 1.25); g.fill();
      g.strokeStyle = pos ? '#fff' : '#fff'; g.lineWidth = Rc * 0.2; g.lineJoin = 'miter'; g.beginPath(); [[0, -1.5], [-0.28, -0.6], [0.2, -0.1], [-0.2, 0.4], [0.14, 0.85], [0, 1.6]].forEach((p, i) => i ? g.lineTo(p[0] * Rc, p[1] * Rc) : g.moveTo(p[0] * Rc, p[1] * Rc)); g.stroke(); g.restore();
      g.save(); g.fillStyle = pos ? TINTA : '#fff'; [-1, 1].forEach(s => { g.beginPath(); for (let i = 0; i <= 5; i++) { const x = HF.x - Rc * 1.3 + i * Rc * 0.52 + (s > 0 ? Rc * 0.26 : 0); g.moveTo(x, HF.y + s * Rc * 1.7); g.lineTo(x + Rc * 0.26, HF.y + s * Rc * 0.95); g.lineTo(x + Rc * 0.52, HF.y + s * Rc * 1.7); } g.fill(); }); g.restore();
    };
    const ev = [
      { t: 0, fn: () => snd('puxa', (T_SIL - 40) / 1000) },
      { t: 200, fn: () => { if (op.titulo !== false) snd('faixa'); } },
      { t: T_SIL, fn: () => snd('silencio') },
      { t: T_FIRE, fn: P => {   // a alma rasga a carta e sai voando
        snd('grito'); snd('tinta'); flash = 1; kb = 18 * esc; P.tremor = 8;
        anel(aneis, B0.x, B0.y, 560 * esc, '#fff', 5 * esc, 0.9); anel(aneis, B0.x, B0.y, 320 * esc, 'rgb(' + CREME + ')', 4 * esc, 0.9, 4);
        for (let i = 0; i < 26 * nP; i++) { const a = angV + rnd(-1.4, 1.4), v = rnd(220, 700) * esc; pt(L, { f: 'tinta', add: false, cor: TINTA, x: B0.x, y: B0.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120 * esc, ay: 1400 * esc, atr: 1.2, s: rnd(3, 8) * esc, fim: 0.5, life: rnd(450, 800) }); }
        for (let i = 0; i < 12 * nP; i++) { const a = rnd(0, PI2), v = rnd(150, 600) * esc; pt(L, { f: i % 3 ? 'risco' : 'alma', add: false, cor: '#fff', x: B0.x, y: B0.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 2.4, s: i % 3 ? 2.6 * esc : rnd(5, 9) * esc, fim: 0.4, rot: a, vr: 4, life: rnd(300, 600), len: 0.05 }); }
      } },
      { t: T_AGARRA, fn: P => {   // abocanha o coração
        snd('aperta', (T_MORDE - T_AGARRA) / 1000); P.hit(70); P.tremor = 9; anel(aneis, I.x, I.y, 420 * esc, 'rgb(' + SANGUE + ')', 5 * esc, 0.9, 8);
        for (let i = 0; i < 8 * nP; i++) { const a = rnd(0, PI2), v = rnd(120, 380) * esc; pt(L, { f: 'tinta', add: false, cor: i % 2 ? TINTA : 'rgb(' + SANGUE + ')', x: I.x, y: I.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 100 * esc, ay: 1200 * esc, atr: 1.5, s: rnd(2.5, 5) * esc, fim: 0.5, life: rnd(350, 600) }); }
      } },
      { t: T_AGARRA + 60, fn: () => snd('batida', 0.5) }, { t: T_AGARRA + 200, fn: () => snd('batida', 0.65) }, { t: T_AGARRA + 320, fn: () => snd('batida', 0.8) },
      { t: T_MORDE, fn: () => snd('chomp') },
      { t: T_IMP, fn: P => {   // CHOMP: o coração estoura
        snd('parte'); P.hit(150); P.lento(320, 0.3, 150); P.impacto([['pos', 40], ['neg', 40], ['inv', 45]], HF.x, HF.y, extra); P.tremor = 16;
        anel(aneis, HF.x, HF.y, 950 * esc, '#fff', 8 * esc, 1); anel(aneis, HF.x, HF.y, 580 * esc, 'rgb(' + SANGUE + ')', 6 * esc, 0.9, 4); anel(aneis, HF.x, HF.y, 340 * esc, 'rgb(' + CREME + ')', 4 * esc, 0.8, 4);
        for (let i = 0; i < 24 * nP; i++) { const a = rnd(0, PI2), v = rnd(150, 800) * esc; pt(L, { f: 'caco', add: false, cor: i % 3 ? 'rgb(' + SANGUE + ')' : '#8c1252', x: HF.x, y: HF.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 150 * esc, ay: 900 * esc, atr: 1.2, s: rnd(5, 13) * esc, fim: 0.4, rot: a, vr: rnd(-9, 9), life: rnd(600, 1100) }); }
        for (let i = 0; i < 22 * nP; i++) { const a = rnd(0, PI2), v = rnd(250, 900) * esc; pt(L, { f: 'tinta', add: false, cor: i % 3 ? 'rgb(' + SANGUE + ')' : TINTA, x: HF.x, y: HF.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 200 * esc, ay: 1500 * esc, atr: 1, s: rnd(3, 7) * esc, fim: 0.6, life: rnd(500, 900) }); }
        for (let i = 0; i < 30 * nP; i++) { const a = rnd(0, PI2), v = rnd(300, 1200) * esc; pt(L, { f: 'risco', cor: i % 3 ? '#fff' : 'rgb(' + CREME + ')', x: HF.x, y: HF.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 2.4, s: 2.4 * esc, life: rnd(240, 480), len: 0.04 }); }
        pops.push({ t0: P.t, x: HF.x + lado * Rc * 0.4, y: HF.y - Rc * 2.1, txt: 'CHOMP!', tam: 60 * esc, rot: -0.12 * lado, fill: '#fff', stroke: TINTA, life: 760, rise: 0, sk: -0.15 * lado, jit: calmo ? 0 : 5 });
      } },
      { t: T_DMG, fn: P => {
        snd('dano'); pops.push({ t0: P.t, x: T.x, y: Math.max(40 * esc, rt.top - 6 * esc), txt: '-' + dano, tam: 62 * esc, rot: 0, fill: '#fff', stroke: '#a0145a', life: 1400, rise: 40 * esc });
        if (op.onImpacto) { try { op.onImpacto({ dano: dano }); } catch (x) { console.error(x); } }
      } },
      { t: T_VOLTA, fn: () => snd('volta') },
      { t: T_DENTRO, fn: P => {   // engole e arrota um coraçãozinho
        snd('gulp'); gulpT = P.t; anel(aneis, B0.x, B0.y, 300 * esc, 'rgb(' + CREME + ')', 4 * esc, 0.8, 8);
        pops.push({ t0: P.t, x: B0.x, y: B0.y - ro.height * 0.24, txt: 'GULP!', tam: 40 * esc, rot: 0.1 * lado, fill: '#fff', stroke: TINTA, life: 750, rise: 20 * esc, sk: 0.1 });
        for (let i = 0; i < 5 * nP; i++) pt(L, { f: 'coracao', add: false, cor: i % 2 ? 'rgb(' + SANGUE + ')' : '#ff7aa8', x: B0.x + rnd(-14, 14) * esc, y: B0.y, vx: rnd(-60, 60) * esc, vy: -rnd(70, 150) * esc, atr: 1.4, s: rnd(4, 7) * esc, fim: 0.4, rot: rnd(-0.4, 0.4), vr: rnd(-2, 2), life: rnd(650, 1000) });
        for (let i = 0; i < 6 * nP; i++) pt(L, { f: 'alma', add: false, x: B0.x + rnd(-30, 30) * esc, y: B0.y + rnd(-20, 20) * esc, vx: rnd(-70, 70), vy: -rnd(40, 130), atr: 1.4, s: rnd(4, 7) * esc, fim: 0.3, rot: rnd(0, PI2), vr: 3, life: rnd(500, 800) });
      } }
    ];
    BATIDAS.forEach(function (b, k) {
      ev.push({ t: b, fn: P => {
        snd('batida', 0.55 + k * 0.15); if (!calmo) P.tremor = Math.max(P.tremor, 2 + k * 1.5);
        anel(aneis, I.x, I.y, (220 + k * 60) * esc, 'rgb(' + SANGUE + ')', 3 * esc, 0.7, Rc);
        pops.push({ t0: P.t, x: I.x + (k % 2 ? 1 : -1) * rt.width * 0.38, y: I.y - rt.height * (0.18 + 0.05 * k), txt: 'TUM', tam: (28 + k * 7) * esc, rot: (k % 2 ? 1 : -1) * 0.16, fill: '#fff', stroke: '#a0145a', life: 420, rise: 14 * esc, sk: -0.1 });
      } });
    });
    PICOS.forEach(p => ev.push({ t: ECG0 + p[0] * ECG_DUR, fn: () => snd('bip', p[1]) }));   // monitor: dois bipes, a linha reta e (se não morreu) um bipe fraco
    ev.push({ t: ECG0 + 0.4 * ECG_DUR, fn: () => snd('linhaReta', op.fatal ? 1.3 : (0.82 - 0.4) * ECG_DUR / 1000) });
    if (!op.fatal) ev.push({ t: T_REC, fn: P => { snd('batida', 0.3); pops.push({ t0: P.t, x: ex + ew * 0.86, y: ey - 4 * esc, txt: 'tum...', tam: 20 * esc, rot: -0.1, fill: '#fff', stroke: '#a0145a', life: 700, rise: 12 * esc }); } });

    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, ch = ease(clamp((t - 150) / (T_SIL - 150))), pu = pulso(t), boil = (t / 85) | 0;
      const sai = 1 - ease(clamp((t - T_END) / 700));
      kb *= Math.exp(-dt * 8); flash = Math.max(0, flash - dt * 4);
      const agarra = t >= T_AGARRA && t < T_IMP ? clamp((t - T_AGARRA) / (T_IMP - T_AGARRA)) : 0, depois = t >= T_IMP ? t - T_IMP : -1;
      const pux = t < T_AGARRA ? 0 : t < T_IMP ? puxao * ease(clamp((t - T_AGARRA - 60) / (T_MORDE - T_AGARRA - 60))) : puxao;
      const HH = { x: chega.x - ux * pux, y: chega.y - uy * pux };   // o coração preso na boca do fantasma

      // WOHS: pulsa com o coração, treme, recua no grito, fica apagado com a alma fora e quica ao engolir
      const gulp = gulpT === null ? 0 : Math.exp(-(t - gulpT) / 210) * Math.sin((t - gulpT) / 40);
      const jo = (t < T_FIRE && ch > 0.1 ? 0.5 + 2 * ch : 0) * (calmo ? 0 : 1), ox = -ux * kb + rnd(-jo, jo) * esc, oy = -uy * kb + rnd(-jo, jo) * esc;
      origem.style.translate = ox + 'px ' + oy + 'px'; origem.style.scale = String(1 + (calmo ? 0.015 : 0.045) * pu + 0.03 * ch * (t < T_FIRE ? 1 : 0) + (calmo ? 0.02 : 0.07) * gulp);
      const fora = ease(clamp((t - T_FIRE) / 120)) * (1 - ease(clamp((t - T_DENTRO + 80) / 160))), gl = Math.max(ch * (1 - ease(clamp((t - T_FIRE) / 300))), t > T_DENTRO ? 1 - ease(clamp((t - T_DENTRO) / 600)) : 0);
      origem.style.filter = (gl > 0.02 || fora > 0.02) ? bfO + 'brightness(' + (1 - 0.42 * fora).toFixed(2) + ') grayscale(' + (0.8 * fora).toFixed(2) + ') drop-shadow(0 0 ' + (4 + 16 * gl).toFixed(1) + 'px rgba(' + CREME + ',' + (0.3 + 0.6 * gl).toFixed(2) + '))' : fO0;
      // alvo: sente as batidas, é puxado pelo próprio coração, perde a cor e só volta quando o coração volta a bater
      const cinza = t < T_AGARRA ? 0 : t < T_IMP ? 0.85 * agarra : op.fatal ? 1 - ease(clamp((t - (FIM - 450)) / 450)) : 1 - ease(clamp((t - T_REC) / 500));
      const push = depois < 0 ? -pux * 0.25 : 24 * esc * (1 - Math.exp(-depois / 60)) * Math.exp(-Math.max(0, depois - 400) / 260), js = calmo ? 0 : (agarra * 4 + (depois >= 0 && depois < 300 ? 4 : 0)) * esc;
      const tx = ux * push + rnd(-js, js), ty = uy * push + rnd(-js, js), recup = !op.fatal && t >= T_REC ? Math.exp(-(t - T_REC) / 160) * Math.sin((t - T_REC) / 30) : 0;
      alvo.style.translate = tx + 'px ' + ty + 'px'; alvo.style.scale = String(1 + (t < T_FIRE ? (calmo ? 0.01 : 0.03) * pu : -0.05 * agarra) + 0.03 * recup); alvo.style.rotate = ((calmo ? 0 : agarra * rnd(-2.2, 2.2)) + (depois >= 0 ? 4 * lado * cinza * clamp(depois / 100) : 0)).toFixed(2) + 'deg';
      alvo.style.filter = cinza > 0.02 ? bfA + 'grayscale(' + cinza.toFixed(2) + ') brightness(' + (1 - 0.25 * cinza).toFixed(2) + ')' : fA0;

      // penumbra com holofotes e borda vermelha que pulsa
      escurecer(g, W, H, ease(clamp(t / 500)) * sai * 0.74, [{ x: S.x + ox, y: S.y + oy, rx: ro.width * 0.85, ry: ro.height * 0.8 }, { x: T.x + tx, y: T.y + ty, rx: rt.width * 0.85, ry: rt.height * 0.8 }]);
      vinheta(g, W, H, (S.x + T.x) / 2, (S.y + T.y) / 2, Math.max(dist, 200) * 0.65, Math.hypot(W, H) * 0.6, SANGUE, clamp((0.1 + 0.28 * pu + 0.25 * agarra) * ease(clamp(t / 400)) * sai));

      // carga: a carta fica "possuída", anéis rabiscados fecham na boca, foguinhos são sugados e o olho acende
      const pos = ch * (t < T_FIRE ? 1 : 1 - clamp((t - T_FIRE) / 260));
      if (pos > 0.02) contornoPossuido(g, S.x + ox, S.y + oy, ro.width, ro.height, boil + 1, pos, esc);
      if (t > 150 && t < T_FIRE) {
        for (let k = 0; k < 3; k++) { const ph = (((t - 150 + k * 300) % 900) + 900) % 900 / 900, r = lerp(150 * esc, 8 * esc, Math.pow(ph, 1.5)); aroRabisco(g, B0.x + ox, B0.y + oy, r, boil * 3 + k, '#fff', 3.5 * esc, (0.15 + 0.7 * ph) * ch); }
        for (let k = 0; k < 5; k++) { const ph = clamp(((t - 150 - k * 150) / 820)); if (ph <= 0 || ph >= 1) continue; const a = k * 2.2 + ph * 4.5, d = (1 - ease(ph)) * 190 * esc, x = B0.x + Math.cos(a) * d, y = B0.y + Math.sin(a) * d, tam = 62 * esc * (1 - ph * 0.75);
          if (fogos.length) carimbar(g, fogos[(boil + k) % fogos.length], 0.5, 0.5, x, y, tam, 1, a * 0.6, Math.min(1, ph * 4)); else almaMini(g, x, y, tam * 0.25, a, Math.min(1, ph * 4)); }
        if (dt > 0 && t - gSuga > 40) { gSuga = t; const a = rnd(0, PI2), d = rnd(70, 180) * esc, life = rnd(240, 380); pt(L, { f: 'risco', cor: '#fff', x: B0.x + Math.cos(a) * d, y: B0.y + Math.sin(a) * d, vx: -Math.cos(a) * d / (life / 1000), vy: -Math.sin(a) * d / (life / 1000), s: 2 * esc, life: life, len: 0.07 }); }
        olhoBrilho(g, E0.x + ox, E0.y + oy, (5 + 9 * ch + 3 * pu) * esc, ch, ROSA, CREME);
      }
      if (gulpT !== null) olhoBrilho(g, ES.x + ox, ES.y + oy, ro.width * 0.08, (1 - clamp((t - gulpT) / 700)) * 0.9, ROSA, CREME);   // a estrela acende de satisfação

      // a alma: sai da arte, voa esticando, achata ao chegar, arranca o coração, morde e volta
      let al = null;
      if (t >= T_FIRE && t < T_AGARRA) {
        const u = easeOut(clamp((t - T_FIRE) / (T_AGARRA - T_FIRE))), arco = Math.sin(Math.PI * u) * Math.min(90 * esc, dist * 0.28);
        al = { x: lerp(B0.x, chega.x, u), y: lerp(B0.y, chega.y, u) - arco, u: u, est: [angV, (calmo ? 0.1 : 0.3) * Math.sin(Math.PI * Math.min(1, u * 1.3))], voo: true };
      } else if (t >= T_AGARRA && t < T_VOLTA) {
        const q = t - T_AGARRA, sq = calmo ? 0 : -0.2 * Math.exp(-q / 90) * Math.cos(q / 35);
        al = { x: t < T_IMP ? HH.x : HF.x, y: t < T_IMP ? HH.y : HF.y, u: 1, est: [angV, sq] };
      } else if (t >= T_VOLTA && t < T_DENTRO) {
        const u = 1 - ease(clamp((t - T_VOLTA) / (T_DENTRO - T_VOLTA))), arco = Math.sin(Math.PI * u) * Math.min(70 * esc, dist * 0.22);
        al = { x: lerp(B0.x, HF.x, u), y: lerp(B0.y, HF.y, u) - arco, u: u, est: [angV, (calmo ? 0.08 : 0.24) * Math.sin(Math.PI * u)], voo: true };
      }
      if (al) {
        const morde = agarra > 0 ? (calmo ? 0 : Math.sin(t * 0.05) * 0.05 * agarra) : 0, estouro = depois >= 0 && depois < 260 ? 0.14 * Math.sin(Math.PI * depois / 260) : 0;
        al.larg = lerp(L0, L1, al.u) * (1 + morde + estouro); al.vira = lerp(1, lado, ease(clamp(al.u * 2.2))); al.vira = Math.abs(al.vira) < 0.08 ? 0.08 * (al.vira < 0 ? -1 : 1) : al.vira;
        al.rot = lado * 0.16 * Math.sin(Math.PI * clamp(al.u)) + (agarra > 0 && !calmo ? rnd(-0.03, 0.03) : 0);
        al.a = t >= T_VOLTA ? clamp(al.u * 5) : 1;
        if (al.voo && dt > 0 && t - gRastro > 30 && !calmo) { gRastro = t; rastro.push(Object.assign({ t0: t }, al)); }
      }
      for (let i = rastro.length - 1; i >= 0; i--) { const r = rastro[i], q = (t - r.t0) / 190; if (q >= 1) { rastro.splice(i, 1); continue; } carimbar(g, almas[(i + 1) % 3], bx, by, r.x, r.y, r.larg, r.vira, r.rot, 0.28 * (1 - q) * r.a, r.est); }
      if (al) {
        const j = agarra * 4 * esc * (calmo ? 0 : 1);
        cordao(g, B0.x + ox, B0.y + oy, al.x, al.y, 30 * esc * Math.min(1, al.u * 2.5), t, al.a * (t < T_IMP ? 1 : 0.75));
        if (al.voo && al.u > 0.05 && al.u < 0.95) { g.globalAlpha = 0.5 * Math.sin(Math.PI * al.u); linhasVel(g, al.x, al.y, W, H, 18, L1 * 0.5, 'rgba(255,255,255,.8)', boil + 2, 0.8); g.globalAlpha = 1; }
        carimbar(g, almas[boil % 3], bx, by, al.x + rnd(-j, j), al.y + rnd(-j, j), al.larg, al.vira, al.rot, al.a, al.est);
      }

      // veias: o coração sai do peito preso por elas e elas arrebentam na mordida
      if (agarra > 0) veias(g, I.x + tx, I.y + ty, HH.x, HH.y, Rc, t, 1);
      if (depois >= 0 && depois < 260) veias(g, I.x + tx, I.y + ty, HF.x, HF.y, Rc, t, 1 - clamp(depois / 260), depois / 260);
      // o coração
      if (t >= BATIDAS[0] && t < T_IMP) {
        const ap = pop(clamp((t - BATIDAS[0]) / 260)), s = Rc * ap * (1 + 0.24 * pu - 0.25 * agarra), j = agarra * 6 * esc * (calmo ? 0 : 1);
        const cx = t < T_AGARRA ? I.x + tx : HH.x, cy = t < T_AGARRA ? I.y + ty : HH.y;
        coracao(g, cx + rnd(-j, j), cy + rnd(-j, j), s, 0.97, boil + 5, agarra);
      } else if (depois >= 0 && depois < 950) {
        const q = depois / 950, tt = depois / 1000, s = Rc * 0.85, a = 1 - ease(clamp((q - 0.5) / 0.5));
        [-1, 1].forEach(l => coracao(g, HF.x + l * 240 * esc * tt, HF.y - 300 * esc * tt + 0.5 * 1500 * esc * tt * tt, s, a, 5, 1, l, Rc * 0.3 * easeOut(clamp(q * 3))));
      }
      if (t >= T_MORDE && t < T_IMP + 50) dentes(g, HH.x, HH.y, Rc * 1.2, Math.pow(clamp((t - T_MORDE) / (T_IMP - T_MORDE)), 2.2), Math.min(1, (t - T_MORDE) / 60) * (1 - clamp((t - T_IMP) / 50)));
      if (depois >= 0 && depois < 420) { g.globalAlpha = 0.3 * (1 - depois / 420); linhasVel(g, HF.x, HF.y, W, H, 36, Math.min(W, H) * 0.14, '#fff', ((t / 55) | 0) + 4, 1); g.globalAlpha = 1; }

      // monitor cardíaco do alvo
      if (t >= ECG0) {
        const q = t - ECG0, ap = pop(clamp(q / 220)), a = 1 - ease(clamp((q - ECG_DUR - 350) / 320));
        g.save(); g.translate(ex + ew / 2, ey + eh / 2); g.scale(ap, ap); g.translate(-(ex + ew / 2), -(ey + eh / 2));
        painelECG(g, ex, ey, ew, eh, q / ECG_DUR, PICOS, a); g.restore();
      }
      if (flash > 0.02) { g.save(); g.globalCompositeOperation = 'lighter'; const fa = flash * 0.38 * (calmo ? 0.5 : 1), gr = g.createRadialGradient(B0.x, B0.y, 0, B0.x, B0.y, 240 * esc); gr.addColorStop(0, 'rgba(255,255,255,' + fa.toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + CREME + ',0)'); g.fillStyle = gr; g.fillRect(B0.x - 240 * esc, B0.y - 240 * esc, 480 * esc, 480 * esc); g.restore(); }
      passoPt(L, dt); desenharPt(g, L); passoAneis(g, aneis, dt); desenharPops(g, pops, t);
      if (op.titulo !== false && t > 200 && t < 1420) {   // nome do ataque
        const bw = clamp(dist * 0.9 + 200, 320, W * 0.92) * eb, bh = 58 * eb;
        faixa(g, clamp((S.x + T.x) / 2, bw / 2, W - bw / 2), Math.max(bh * 0.8, Math.min(ro.top, rt.top) - 28 * eb), Math.min(bw, W * 0.94), bh, 'I HEART ATTACK', 'ATAQUE CARDÍACO', (t - 200) / 260, (t - 1170) / 240);
      }
    }
    function limpar() {
      origem.style.translate = ''; origem.style.scale = ''; origem.style.filter = fO0; origem.style.zIndex = z0; origem.style.position = pos0;
      alvo.style.translate = ''; alvo.style.scale = ''; alvo.style.rotate = ''; alvo.style.filter = fA0;
      if (op.onFim) { try { op.onFim(); } catch (x) { console.error(x); } }
    }
    return rodar(FIM, ev, desenhar, limpar, calmo, op).then(() => ({ dano: dano }));
  }
  Efeitos.heartAttack = heartAttack;

  /* ---------------- HABILIDADE: REGENERAÇÃO ---------------- */
  function regeneracao(carta, op) {
    op = Object.assign({ som: true, volume: 0.8, titulo: true, hp: 5 }, op);
    if (!carta) return Promise.resolve(null);
    const calmo = op.calmo != null ? !!op.calmo : calmoSistema, hp = op.hp, snd = sonoriza(op), nP = calmo ? 0.5 : 1;
    const eu = versao(op.personagem || (carta.dataset && carta.dataset.personagem)), V = VISUAL[eu];
    const rc = areaCarta(carta, eu), W = global.innerWidth, H = global.innerHeight, C = centro(rc), w = rc.width, h = rc.height, esc = clamp(Math.sqrt(w * h) / 260, 0.5, 1.6), eb = clamp(esc, 0.8, 1.4);
    const S = { x: rc.left + V.estrela[0] * w, y: rc.top + V.estrela[1] * h }, Rm = w * 0.42, M0 = { x: C.x, y: Math.max(Rm * 1.15 + 6, rc.top - h * 0.1) };
    const T_EST = 200, T_CURA = 1050, T_FIM_LUA = 1900, FIM = 2700;
    const bf = filtroBase(carta), f0 = carta.style.filter;
    // parceiro (opcional): a carta que está em campo manda energia para quem descansa no banco
    const par = op.parceiro || null, pv = par ? versao((par.dataset && par.dataset.personagem) || (eu === 'wohs' ? 'dashow' : 'wohs')) : null, VP = par ? VISUAL[pv] : null;
    const rp = par ? areaCarta(par, pv) : null, SP = par ? { x: rp.left + VP.estrela[0] * rp.width, y: rp.top + VP.estrela[1] * rp.height } : null, fP0 = par ? par.style.filter : '', bfP = par ? filtroBase(par) : '';
    const ctl = par ? { x: (SP.x + S.x) / 2, y: Math.min(SP.y, S.y) - Math.max(60 * esc, Math.hypot(S.x - SP.x, S.y - SP.y) * 0.3) } : null;
    const naCurva = u => ({ x: (1 - u) * (1 - u) * SP.x + 2 * (1 - u) * u * ctl.x + u * u * S.x, y: (1 - u) * (1 - u) * SP.y + 2 * (1 - u) * u * ctl.y + u * u * S.y });
    const viajantes = [];
    // WOHS: o monitor volta a bater na carta (picos cada vez mais fortes)
    const ECG_W = [[0.4, 0.45], [0.64, 0.75], [0.88, 1.1]], E0r = 430, EDr = 600;
    let L = [], aneis = [], pops = [], flash = 0, gAn = 0, gBr = 0;
    const cores = V.cura;
    const ev = [
      { t: 0, fn: () => snd('luaSobe') },
      { t: T_EST, fn: P => { snd('estrelaLua'); anel(aneis, S.x, S.y, 260 * esc, 'rgb(' + V.luz + ')', 4 * esc, 0.9, 6); for (let i = 0; i < 8 * nP; i++) pt(L, { f: 'faisca', cor: '#fff', x: S.x + rnd(-30, 30) * esc, y: S.y + rnd(-30, 30) * esc, vx: rnd(-60, 60), vy: -rnd(20, 90), atr: 1.5, s: rnd(6, 14) * esc, fim: 0.2, life: rnd(500, 900) }); } },
      { t: T_CURA, fn: P => {
        snd('cura'); if (eu === 'wohs') snd('batida', 0.5); flash = 1; anel(aneis, S.x, S.y, 560 * esc, '#fff', 6 * esc, 0.9, 6); anel(aneis, S.x, S.y, 380 * esc, MENTA, 5 * esc, 0.9, 6);
        for (let i = 0; i < 40 * nP; i++) { const a = rnd(0, PI2), v = rnd(100, 520) * esc; pt(L, { f: i % 3 ? 'faisca' : 'mais', cor: cores[i % 4], x: S.x, y: S.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60 * esc, atr: 2, s: rnd(5, 13) * esc, fim: 0.2, life: rnd(600, 1200) }); }
        pops.push({ t0: P.t, x: S.x, y: S.y - h * 0.1, txt: '+' + hp, tam: 66 * esc, rot: 0, fill: '#e6fff0', stroke: '#1d6a47', life: 1400, rise: 72 * esc });
        if (op.onCura) { try { op.onCura({ hp: hp }); } catch (x) { console.error(x); } }
      } }
    ];
    for (let i = 0; i < 9; i++) ev.push({ t: 450 + i * 150 + rnd(0, 80), fn: () => snd('brilho') });
    if (eu === 'wohs') ECG_W.forEach(p => ev.push({ t: E0r + p[0] * EDr, fn: () => snd('bip', p[1] * 0.8) }));
    if (par) { ev.push({ t: 120, fn: () => snd('laco') }); ev.push({ t: T_CURA, fn: () => anel(aneis, SP.x, SP.y, 300 * esc, 'rgb(' + VP.luz + ')', 4 * esc, 0.8, 8) }); }

    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt;
      flash = Math.max(0, flash - dt * 3);
      const aM = ease(clamp(t / 600)) * (1 - ease(clamp((t - T_FIM_LUA) / 700))), aE = ease(clamp((t - T_EST) / 400)) * (1 - ease(clamp((t - T_FIM_LUA) / 600))), fimG = 1 - ease(clamp((t - (FIM - 600)) / 600));
      const gl = Math.min(1, aM * 1.2) * fimG, respira = 1 + (calmo ? 0 : 0.018 * Math.sin(t / 220));
      carta.style.scale = String(respira); carta.style.filter = (gl > 0.02 || flash > 0.02) ? bf + 'drop-shadow(0 0 ' + (4 + 14 * gl).toFixed(1) + 'px rgba(' + V.luz + ',' + (0.3 + 0.5 * gl).toFixed(2) + '))' + (flash > 0.02 ? ' brightness(' + (1 + flash * 0.35).toFixed(2) + ')' : '') : f0;
      const buracos = [{ x: C.x, y: C.y, rx: w * 0.9, ry: h * 0.8 }]; if (par) buracos.push({ x: rp.left + rp.width / 2, y: rp.top + rp.height / 2, rx: rp.width * 0.85, ry: rp.height * 0.8 });
      escurecer(g, W, H, 0.42 * aM, buracos);
      if (par) {   // o parceiro em campo brilha e manda a energia em arco até a estrela de quem está no banco
        const aP = ease(clamp((t - 120) / 300)) * (1 - ease(clamp((t - T_CURA) / 500)));
        par.style.filter = aP > 0.02 ? bfP + 'drop-shadow(0 0 ' + (4 + 12 * aP).toFixed(1) + 'px rgba(' + VP.luz + ',' + (0.3 + 0.5 * aP).toFixed(2) + '))' : fP0;
        if (aP > 0.01) {
          g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = aP * 0.8; g.lineCap = 'round';
          const corda = () => { g.beginPath(); g.moveTo(SP.x, SP.y); g.quadraticCurveTo(ctl.x, ctl.y, S.x, S.y); };
          corda(); g.strokeStyle = 'rgba(' + VP.luz + ',.22)'; g.lineWidth = 26 * esc; g.stroke(); corda(); g.strokeStyle = 'rgba(' + VP.luz + ',.45)'; g.lineWidth = 9 * esc; g.stroke(); corda(); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2.5 * esc; g.setLineDash([10 * esc, 14 * esc]); g.lineDashOffset = -t * 0.3; g.stroke(); g.setLineDash([]); g.restore();
          olhoBrilho(g, SP.x, SP.y, rp.width * 0.05, aP * 0.7, VP.olho, VP.lente);
          if (dt > 0 && t < T_CURA - 150 && Math.random() < 18 * dt * nP) viajantes.push({ u: 0, v: rnd(1.3, 1.9), s: rnd(7, 12) * esc, rot: rnd(0, PI2) });
        }
        for (let i = viajantes.length - 1; i >= 0; i--) { const vj = viajantes[i]; vj.u += vj.v * dt; if (vj.u >= 1) { viajantes.splice(i, 1); continue; } const q = naCurva(vj.u), al = Math.sin(Math.PI * vj.u);
          if (VP.forma === 'alma') almaMini(g, q.x, q.y, vj.s, vj.rot + t / 200, al); else crescente(g, q.x, q.y, vj.rot + t / 300, 1.2, vj.s, vj.s * 0.55, al, LUA); }
      }
      vinheta(g, W, H, C.x, C.y, Math.max(w, h) * 0.8, Math.hypot(W, H) * 0.6, V.vinheta, 0.22 * aM);
      // a lua sobe sobre a carta e derrama luz
      const M = { x: M0.x, y: M0.y - 14 * easeOut(clamp(t / 700)) + (calmo ? 0 : 4 * Math.sin(t / 400)) };
      if (aM > 0.01) {
        g.save(); g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 4; i++) {   // feixes de luar
          const fx = C.x + (i - 1.5) * w * 0.3, a = aM * 0.16 * (0.7 + 0.3 * Math.sin(t / 300 + i * 1.7)), gr = g.createLinearGradient(M.x, M.y, fx, rc.bottom);
          gr.addColorStop(0, 'rgba(' + V.luz + ',' + a.toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + V.luz + ',0)'); g.fillStyle = gr;
          g.beginPath(); g.moveTo(M.x - Rm * 0.18, M.y + Rm * 0.2); g.lineTo(M.x + Rm * 0.18, M.y + Rm * 0.2); g.lineTo(fx + w * 0.17, rc.bottom + h * 0.05); g.lineTo(fx - w * 0.17, rc.bottom + h * 0.05); g.closePath(); g.fill();
        }
        const hg = g.createRadialGradient(M.x, M.y, 0, M.x, M.y, Rm * 2.3); hg.addColorStop(0, 'rgba(' + V.luz + ',' + (0.5 * aM).toFixed(3) + ')'); hg.addColorStop(0.5, 'rgba(' + V.halo + ',' + (0.2 * aM).toFixed(3) + ')'); hg.addColorStop(1, 'rgba(' + V.halo + ',0)'); g.fillStyle = hg; g.fillRect(M.x - Rm * 2.3, M.y - Rm * 2.3, Rm * 4.6, Rm * 4.6);
        g.restore();
        V.emblema(g, M.x, M.y, Rm, aM);
      }
      // a estrela da lua acende
      if (aE > 0.01) {
        olhoBrilho(g, S.x, S.y, w * 0.07 * (0.8 + 0.2 * Math.sin(t / 160)), aE * 0.8, V.olho, V.lente);
        if (dt > 0 && t - gAn > 480) { gAn = t; anel(aneis, S.x, S.y, 200 * esc, 'rgb(' + V.luz + ')', 3 * esc, 0.6, w * 0.08); }
      }
      // onda de cura que sobe pela carta
      const u = clamp((t - 500) / 800);
      if (u > 0 && u < 1) {
        const y = rc.bottom - u * (h + h * 0.22) + h * 0.05, bh = h * 0.22, gr = g.createLinearGradient(0, y - bh, 0, y + bh);
        gr.addColorStop(0, 'rgba(125,255,179,0)'); gr.addColorStop(0.5, 'rgba(160,255,200,' + (0.55 * Math.sin(Math.PI * u)).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(125,255,179,0)');
        g.save(); g.globalCompositeOperation = 'lighter'; hexCarta(g, C.x, C.y, w, h, 1); g.clip(); g.fillStyle = gr; g.fillRect(rc.left - 4, y - bh, w + 8, bh * 2); g.restore();
      }
      // WOHS: a linha do monitor atravessa a carta e volta a bater
      if (eu === 'wohs' && t > E0r && t < T_CURA + 450) {
        const aE2 = 1 - ease(clamp((t - T_CURA) / 450));
        g.save(); hexCarta(g, C.x, C.y, w, h, 1); g.clip(); g.globalAlpha = aE2; tracoECG(g, rc.left + w * 0.04, rc.top + h * 0.47, w * 0.92, h * 0.09, (t - E0r) / EDr, ECG_W, 0.08, Math.max(1.5, 3 * esc)); g.restore();
      }
      // partículas de cura: pontos, brilhos, cruzes e luas pequenas subindo
      if (dt > 0 && t > 500 && t < 1750) {
        let n = 26 * dt * nP; n = Math.floor(n) + (Math.random() < n - Math.floor(n) ? 1 : 0);
        for (let i = 0; i < n; i++) {
          const q = Math.random(), f = q < 0.32 ? 'mais' : q < 0.7 ? 'ponto' : q < 0.88 ? 'faisca' : V.forma, cor = cores[(Math.random() * 4) | 0];
          pt(L, { f: f, cor: cor, x: rc.left + rnd(0.08, 0.92) * w, y: rc.top + rnd(0.55, 1.0) * h, vx: rnd(-14, 14) * esc, vy: -rnd(40, 120) * esc, ay: -10, atr: 0.3, add: f !== 'alma', s: (f === 'lua' || f === 'alma' ? rnd(5, 9) : f === 'ponto' ? rnd(1.5, 3) : rnd(4, 9)) * esc, fim: 0.3, rot: rnd(0, PI2), vr: rnd(-2, 2), life: rnd(900, 1700) });
        }
      }
      passoPt(L, dt); desenharPt(g, L); passoAneis(g, aneis, dt); desenharPops(g, pops, t);
      if (op.titulo !== false && t > 150 && t < 1500) {   // nome da habilidade
        const bw = clamp(w * 1.7, 320, W * 0.92) * eb / 1.0, bh = 58 * eb;
        faixa(g, clamp(C.x, bw / 2, W - bw / 2), Math.max(bh * 0.8, rc.top - 28 * eb), Math.min(bw, W * 0.94), bh, 'REGENERAÇÃO', op.sub != null ? op.sub : '+' + hp + ' DE VIDA', (t - 150) / 260, (t - 1250) / 240);
      }
    }
    function limpar() { carta.style.scale = ''; carta.style.filter = f0; if (par) par.style.filter = fP0; if (op.onFim) { try { op.onFim(); } catch (x) { console.error(x); } } }
    return rodar(FIM, ev, desenhar, limpar, calmo, op).then(() => ({ hp: hp }));
  }
  Efeitos.regeneracao = regeneracao;

  /* ---------------- TROCA: SEGUNDA VERSÃO ---------------- */
  function trocaDashow(a, b, op) {   // a sai, b entra: as duas cartas trocam de lugar em arcos de luar
    op = Object.assign({ som: true, volume: 0.8, titulo: true, manter: true }, op);
    if (!a || !b) return Promise.resolve(null);
    const calmo = op.calmo != null ? !!op.calmo : calmoSistema, snd = sonoriza(op), nP = calmo ? 0.5 : 1;
    const marcaDe = el => el.dataset && el.dataset.personagem;
    const entra = versao(op.entra || marcaDe(b) || (String(marcaDe(a)).toLowerCase() === 'wohs' ? 'dashow' : 'wohs')), sai = entra === 'wohs' ? 'dashow' : 'wohs', Va = VISUAL[sai], Vb = VISUAL[entra];
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(), W = global.innerWidth, A = centro(ra), B = centro(rb), dx = B.x - A.x, dy = B.y - A.y, dist = Math.hypot(dx, dy) || 1, nx = -dy / dist, ny = dx / dist;
    const esc = clamp(Math.sqrt(ra.width * ra.height) / 260, 0.5, 1.6), eb = clamp(esc, 0.8, 1.4), arco = Math.max(clamp(dist * 0.45, 50 * esc, 170 * esc), Math.min(ra.width, rb.width) * 0.5);
    const T0 = 250, T1 = 1000, TM = (T0 + T1) / 2, FIM = T1 + 1150, Mx = (A.x + B.x) / 2, My = (A.y + B.y) / 2;
    // onde quem entra vai pousar (no lugar de quem sai) e o que ele faz ao chegar
    const ab = areaCarta(b, entra), rE = { left: ab.left - dx, top: ab.top - dy, width: ab.width, height: ab.height }, CE = { x: rE.left + rE.width / 2, y: rE.top + rE.height / 2 };
    const olhoE = { x: rE.left + OLHO[0] * rE.width, y: rE.top + OLHO[1] * rE.height };
    let espiao = null;   // o fantasma do WOHS que espia ao entrar
    if (entra === 'wohs') { const arte = arteDe(b, op.arte), lg = Math.round(rE.width * 0.8 * Math.min(global.devicePixelRatio || 1, 2)); try { espiao = arte ? recortar(arte, P_ALMA, lg, 5) : null; } catch (e) { espiao = null; } if (!espiao) espiao = almaDesenho(lg, 5); }
    const bfa = filtroBase(a), bfb = filtroBase(b), fa0 = a.style.filter, fb0 = b.style.filter, pa0 = a.style.position, pb0 = b.style.position, za0 = a.style.zIndex, zb0 = b.style.zIndex;
    if (global.getComputedStyle(a).position === 'static') a.style.position = 'relative'; if (global.getComputedStyle(b).position === 'static') b.style.position = 'relative'; a.style.zIndex = 99997; b.style.zIndex = 99997;
    let L = [], aneis = [], fant = [], pops = [], rastroA = [], rastroB = [], arcos = [], gT = -999, gArc = -999, flash = 0, banner = false, tMeio = null, tPouso = null;
    const pa = u => ({ x: dx * u + nx * arco * Math.sin(Math.PI * u), y: dy * u + ny * arco * Math.sin(Math.PI * u) }), pb = u => ({ x: -dx * u - nx * arco * Math.sin(Math.PI * u), y: -dy * u - ny * arco * Math.sin(Math.PI * u) });
    const ev = [
      { t: 0, fn: () => snd('luaSobe') },
      { t: 40, fn: () => snd('laco') },
      { t: T0, fn: () => snd('troca') },
      { t: TM, fn: P => {
        snd('clarao'); if (entra === 'wohs') snd('batida'); tMeio = P.t; flash = 1;
        if (!calmo) for (let i = 0; i < 12; i++) { const an = i / 12 * PI2, v = rnd(140, 420) * esc; pt(L, { f: Vb.forma, add: entra !== 'wohs', x: Mx, y: My, vx: Math.cos(an) * v, vy: Math.sin(an) * v, atr: 2, s: rnd(6, 11) * esc, fim: 0.3, rot: an, vr: rnd(-4, 4), life: rnd(500, 900) }); } P.tremor = calmo ? 0 : 6; anel(aneis, Mx, My, 700 * esc, '#fff', 6 * esc, 1); anel(aneis, Mx, My, 420 * esc, 'rgb(' + LUA + ')', 5 * esc, 0.9, 4);
        for (let i = 0; i < 36 * nP; i++) { const an = rnd(0, PI2), v = rnd(200, 900) * esc; pt(L, { f: i % 2 ? 'risco' : 'faisca', cor: i % 3 ? '#fff' : 'rgb(' + LUA + ')', x: Mx, y: My, vx: Math.cos(an) * v, vy: Math.sin(an) * v, atr: 2.2, s: i % 2 ? 2.4 * esc : rnd(8, 16) * esc, fim: 0.2, life: rnd(300, 700), len: 0.04 }); }
        if (op.onTroca) { try { op.onTroca(); } catch (x) { console.error(x); } }
      } },
      { t: T1, fn: P => {
        snd('pouso'); banner = true; tPouso = P.t; if (op.titulo !== false) snd('faixa');
        [[A, rb, Vb], [B, ra, Va]].forEach(function (c) { anel(aneis, c[0].x, c[0].y, 360 * esc, 'rgb(' + c[2].luz + ')', 4 * esc, 0.8, 8); for (let i = 0; i < 12 * nP; i++) pt(L, { f: i % 2 ? 'faisca' : 'ponto', cor: i % 2 ? '#fff' : 'rgb(' + c[2].rastro + ')', x: c[0].x + rnd(-0.4, 0.4) * c[1].width, y: c[0].y + rnd(0.2, 0.5) * c[1].height, vx: rnd(-60, 60), vy: -rnd(30, 120), atr: 1.2, s: i % 2 ? rnd(5, 10) * esc : rnd(1.5, 3) * esc, fim: 0.2, life: rnd(500, 900) }); });
        if (entra === 'wohs') {   // entrada do WOHS: respingo de nanquim e o fantasma espiando
          snd('tinta'); snd('boo');
          for (let i = 0; i < 28 * nP; i++) { const an = rnd(-Math.PI, 0) + rnd(-0.3, 0.3), v = rnd(200, 620) * esc; pt(L, { f: 'tinta', add: false, cor: TINTA, x: CE.x + rnd(-0.3, 0.3) * rE.width, y: rE.top + rE.height * 0.92, vx: Math.cos(an) * v, vy: Math.sin(an) * v, ay: 1400 * esc, atr: 1, s: rnd(3, 8) * esc, fim: 0.5, life: rnd(500, 850) }); }
          pops.push({ t0: P.t + 180, x: CE.x + rE.width * 0.5, y: Math.max(30 * esc, rE.top + rE.height * 0.02), txt: 'BOO!', tam: 50 * esc, rot: 0.14, fill: '#fff', stroke: TINTA, life: 720, rise: 14 * esc, sk: 0.12, jit: calmo ? 0 : 3 });
        } else {   // entrada do DASHOW: o olho acende e a carta solta faíscas
          snd('zzt'); anel(aneis, olhoE.x, olhoE.y, 520 * esc, 'rgb(' + LILAS + ')', 4 * esc, 0.9, 4);
          for (let i = 0; i < 18 * nP; i++) { const an = rnd(0, PI2), v = rnd(200, 700) * esc; pt(L, { f: 'risco', cor: i % 2 ? '#fff' : 'rgb(' + CIANO + ')', x: olhoE.x, y: olhoE.y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, atr: 2.4, s: 2.2 * esc, life: rnd(200, 420), len: 0.05 }); }
          pops.push({ t0: P.t + 60, x: CE.x + rE.width * 0.5, y: Math.max(30 * esc, rE.top + rE.height * 0.06), txt: 'ZZT!', tam: 48 * esc, rot: -0.12, fill: '#f1e6ff', stroke: '#3b0aa8', life: 650, rise: 10 * esc, sk: -0.15, jit: calmo ? 0 : 4 });
        }
      } }
    ];
    function lacoMetade(g, quemE, x0, y0, x1, y1, w, t, a) {   // metade do laço entre as cartas, no estilo de cada versão
      if (a <= 0.01) return;
      if (quemE === 'wohs') { cordao(g, x0, y0, x1, y1, w, t, a); return; }
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a); g.lineCap = 'round';
      g.strokeStyle = 'rgba(' + VIOLETA + ',.45)'; g.lineWidth = w * 1.4; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      g.strokeStyle = 'rgba(' + LILAS + ',.9)'; g.lineWidth = w * 0.5; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, w * 0.18); g.setLineDash([w * 1.2, w * 0.9]); g.lineDashOffset = -t * 0.25; g.stroke(); g.setLineDash([]);
      g.restore();
      descarga(g, x0, y0, x1, y1, sr(((t / 50) | 0) + 9), w * 0.18, w * 0.7, CIANO, a * 0.8);
    }
    function rastro(g, lst, quemE, t) {   // faixa que acompanha a carta: luar no DASHOW, tinta rabiscada no WOHS
      g.save(); g.lineCap = 'round';
      if (quemE === 'wohs') {
        const R = sr(((t / 80) | 0) + 21);
        [[1, TINTA], [0.62, '#fff'], [0.08, TINTA]].forEach(function (c) { for (let i = 1; i < lst.length; i++) { const k = i / lst.length, j = c[0] < 0.1 ? 14 * esc : 0; g.strokeStyle = c[1]; g.globalAlpha = 0.85 * k; g.lineWidth = Math.max(1, (3 + 20 * k) * esc * c[0]); g.beginPath(); g.moveTo(lst[i - 1].x + (R() - 0.5) * j, lst[i - 1].y + (R() - 0.5) * j); g.lineTo(lst[i].x + (R() - 0.5) * j, lst[i].y + (R() - 0.5) * j); g.stroke(); } });
      } else {
        g.globalCompositeOperation = 'lighter';
        for (let i = 1; i < lst.length; i++) { const k = i / lst.length; g.strokeStyle = 'rgba(' + LILAS + ',' + (0.55 * k).toFixed(3) + ')'; g.lineWidth = (2 + 16 * k) * esc; g.beginPath(); g.moveTo(lst[i - 1].x, lst[i - 1].y); g.lineTo(lst[i].x, lst[i].y); g.stroke(); }
      }
      g.restore();
    }
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, u = ease(clamp((t - T0) / (T1 - T0))), s = Math.sin(Math.PI * u), pA = pa(u), pB = pb(u);
      flash = Math.max(0, flash - dt * 3.5);
      const gl = s * 0.9 + 0.2 * ease(clamp(t / 250)) * (1 - ease(clamp((t - T1) / 500)));
      const pose = tPouso === null ? 0 : (calmo ? 0.3 : 1) * Math.exp(-(t - tPouso) / 170) * Math.sin((t - tPouso) / 40);   // quem entra quica ao pousar
      [[a, bfa, fa0, pA, 1, Va, 0], [b, bfb, fb0, pB, -1, Vb, 0.09 * pose]].forEach(function (c) {
        c[0].style.translate = c[3].x + 'px ' + c[3].y + 'px'; c[0].style.scale = String(1 + 0.12 * s + c[6]); c[0].style.rotate = (c[4] * 7 * Math.sin(2 * Math.PI * u) * (calmo ? 0.4 : 1)).toFixed(2) + 'deg';
        c[0].style.filter = gl > 0.02 ? c[1] + 'drop-shadow(0 0 ' + (4 + 14 * gl).toFixed(1) + 'px rgba(' + c[5].rastro + ',' + (0.35 + 0.5 * gl).toFixed(2) + '))' : c[2];
      });
      escurecer(g, W, global.innerHeight, 0.4 * ease(clamp(t / 300)) * (1 - ease(clamp((t - T1) / 600))), [{ x: A.x + pA.x, y: A.y + pA.y, rx: ra.width * 0.85, ry: ra.height * 0.8 }, { x: B.x + pB.x, y: B.y + pB.y, rx: rb.width * 0.85, ry: rb.height * 0.8 }]);
      if (t >= T0 && t < T1 + 150 && dt > 0) { rastroA.push({ x: A.x + pA.x, y: A.y + pA.y }); rastroB.push({ x: B.x + pB.x, y: B.y + pB.y }); if (rastroA.length > 16) { rastroA.shift(); rastroB.shift(); } }
      else if (rastroA.length && dt > 0) { rastroA.shift(); rastroB.shift(); }
      rastro(g, rastroA, sai, t); rastro(g, rastroB, entra, t);
      // o laço: as duas versões se prendem uma à outra e se puxam até se cruzarem
      const aL = ease(clamp((t - 40) / 200)) * (1 - ease(clamp((t - (TM - 140)) / 140)));
      if (aL > 0.01) {
        const borda = (c, r, sx) => { const ex = Math.abs(dx) / dist, ey = Math.abs(dy) / dist, k = Math.min(ex > 0.01 ? r.width * 0.42 / ex : 1e9, ey > 0.01 ? r.height * 0.42 / ey : 1e9); return { x: c.x + sx * dx / dist * k, y: c.y + sx * dy / dist * k }; };
        const pa0 = borda({ x: A.x + pA.x, y: A.y + pA.y }, ra, 1), pb0 = borda({ x: B.x + pB.x, y: B.y + pB.y }, rb, -1), folga = (1 - ease(clamp((t - 100) / (T0 - 100)))) * 30 * esc * Math.sin(t / 60);
        const meio = { x: (pa0.x + pb0.x) / 2 + nx * folga, y: (pa0.y + pb0.y) / 2 + ny * folga }, w = 22 * esc * (0.6 + 0.4 * ease(clamp(t / 250)));
        lacoMetade(g, sai, pa0.x, pa0.y, meio.x, meio.y, w, t, aL); lacoMetade(g, entra, pb0.x, pb0.y, meio.x, meio.y, w, t, aL);
        g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = aL; faisca(g, meio.x, meio.y, (18 + 6 * Math.sin(t / 40)) * esc, '#fff'); g.restore();
      }
      if (t >= T0 && t < T1 && t - gT > 45) { gT = t; [[a, ra, pA, Va.fantasma], [b, rb, pB, Vb.fantasma]].forEach(function (c) { const el = clonar(c[0], c[1], c[3]); if (el) fant.push({ el: el, t0: t, x: c[2].x, y: c[2].y }); }); }
      for (let i = fant.length - 1; i >= 0; i--) { const f = fant[i], q = (t - f.t0) / 280; if (q >= 1) { f.el.remove(); fant.splice(i, 1); } else { f.el.style.translate = f.x + 'px ' + f.y + 'px'; f.el.style.opacity = (0.4 * (1 - q)).toFixed(2); } }
      if (flash > 0.02) { g.save(); g.globalCompositeOperation = 'lighter'; const al = flash * 0.55 * (calmo ? 0.5 : 1), gr = g.createRadialGradient(Mx, My, 0, Mx, My, 360 * esc); gr.addColorStop(0, 'rgba(255,255,255,' + al.toFixed(3) + ')'); gr.addColorStop(0.4, 'rgba(' + LUA + ',' + (al * 0.5).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + LILAS + ',0)'); g.fillStyle = gr; g.fillRect(Mx - 360 * esc, My - 360 * esc, 720 * esc, 720 * esc); faisca(g, Mx, My, 150 * esc * flash, 'rgba(255,255,255,' + Math.min(1, flash * 1.3).toFixed(2) + ')'); g.restore(); }
      // os símbolos das duas versões se encontram no meio e o de quem entra cresce no clarão
      if (t >= T0 && tMeio === null) { const q = ease(clamp((t - T0) / (TM - T0))); [[Va, A], [Vb, B]].forEach(function (c) { c[0].emblema(g, lerp(c[1].x, Mx, q), lerp(c[1].y, My, q), 46 * esc, q); }); }
      else if (tMeio !== null) { const q = (t - tMeio) / 750; if (q < 1) Vb.emblema(g, Mx, My, lerp(60, 140, easeOut(q)) * esc, 1 - ease(clamp((q - 0.35) / 0.65))); }
      // a assinatura de quem entra
      if (tPouso !== null) {
        const q = t - tPouso;
        if (entra === 'dashow' && q < 700) {
          olhoBrilho(g, olhoE.x, olhoE.y, rE.width * 0.06 * (1.4 - q / 700), 1 - q / 700);
          if (dt > 0 && q < 450 && t - gArc > 55) { gArc = t; for (let i = 0; i < 2 * nP; i++) { const an = rnd(0, PI2), r0 = 0.48, x0 = CE.x + Math.cos(an) * rE.width * r0, y0 = CE.y + Math.sin(an) * rE.height * r0, l = rnd(30, 70) * esc; arcos.push({ x0: x0, y0: y0, x1: x0 + Math.cos(an) * l, y1: y0 + Math.sin(an) * l, seed: (Math.random() * 1e6) | 0, t0: t, life: 110, w: 1.4 * esc, jit: 9 * esc, cor: i % 2 ? VIOLETA : CIANO }); } }
        }
      }
      for (let i = arcos.length - 1; i >= 0; i--) { const r = arcos[i], age = t - r.t0; if (age > r.life) { arcos.splice(i, 1); continue; } descarga(g, r.x0, r.y0, r.x1, r.y1, sr(r.seed + ((age / 38) | 0)), r.w, r.jit, r.cor, 1 - age / r.life); }
      if (op.titulo !== false && banner) {
        const u0 = t - T1, bw = clamp(dist * 0.8 + 240, 320, W * 0.92) * eb, bh = 58 * eb;
        faixa(g, clamp(Mx, bw / 2, W - bw / 2), Math.max(bh * 0.8, Math.min(ra.top, rb.top) - 28 * eb), Math.min(bw, W * 0.94), bh, 'TROCA', op.sub != null ? op.sub : 'ENTRA: ' + Vb.nome, u0 / 260, (u0 - 600) / 240);
      }
      if (tPouso !== null && entra === 'wohs' && espiao && t - tPouso < 1000) {   // o fantasma sobe de dentro da carta, olha em volta e volta
        const q = t - tPouso, sobe = q < 260 ? pop(q / 260) : q < 700 ? 1 : 1 - ease((q - 700) / 300), lg = rE.width * 0.62 * (0.7 + 0.3 * sobe), alt = espiao.alt * lg / espiao.larg;
        const y = Math.max(rE.top + rE.height * 0.32 - alt * 0.42 * sobe, 8 + alt * 0.9);
        carimbar(g, espiao, 0.5, 0.9, CE.x + (calmo ? 0 : Math.sin(q / 90) * 6 * esc), y, lg, 1, (calmo ? 0 : Math.sin(q / 120) * 0.12), clamp(sobe * 1.4));
      }
      passoPt(L, dt); desenharPt(g, L); passoAneis(g, aneis, dt); desenharPops(g, pops, t);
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

  /* ---------------- INDICADOR: TROCA DISPONÍVEL ---------------- */
  function trocaDisponivel(carta, op) {   // aura em volta da carta enquanto a troca pode ser usada; clicar chama op.onClique
    op = Object.assign({ texto: 'TROCA', pararAoClicar: true, som: true, volume: 0.8 }, op);
    const nada = { parar: function () {} };
    if (!carta) return nada;
    const calmo = op.calmo != null ? !!op.calmo : calmoSistema, eu = versao(op.personagem || (carta.dataset && carta.dataset.personagem)), V = VISUAL[eu];
    const Vo = VISUAL[op.entra ? versao(op.entra) : eu === 'wohs' ? 'dashow' : 'wohs'], dpr = Math.min(global.devicePixelRatio || 1, 2);
    const cv = document.createElement('canvas'), g = cv.getContext('2d');
    Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', pointerEvents: 'none', zIndex: 99990 });
    document.body.appendChild(cv);
    let ativo = true, hover = 0, alvoH = 0, aperto = 0, t0 = performance.now(), ult = t0, cw = 0, chh = 0;
    const cursor0 = carta.style.cursor; carta.style.cursor = 'pointer';
    const entra = () => { alvoH = 1; if (op.som !== false) sonoriza(op)('brilho'); }, sai = () => { alvoH = 0; };
    const clique = e => { aperto = 1; if (op.som !== false) sonoriza(op)('estrelaLua'); if (op.onClique) { try { op.onClique(e); } catch (x) { console.error(x); } } if (op.pararAoClicar) parar(); };
    carta.addEventListener('pointerenter', entra); carta.addEventListener('pointerleave', sai); carta.addEventListener('click', clique);
    function contorno(cx, cy, w, h) { if (global.GoghosCardShape) return global.GoghosCardShape.POLY.map(function (p) { return [cx + (p[0] - 0.5) * w, cy + (p[1] - 0.5) * h]; });
      const hx = w * 0.5, hy = h * 0.52; return [[cx, cy - hy], [cx + hx, cy - hy * 0.8], [cx + hx, cy + hy * 0.8], [cx, cy + hy], [cx - hx, cy + hy * 0.8], [cx - hx, cy - hy * 0.8]]; }
    function noContorno(V6, f) {   // ponto a uma fração f do perímetro
      const lens = V6.map((p, i) => Math.hypot(V6[(i + 1) % V6.length][0] - p[0], V6[(i + 1) % V6.length][1] - p[1])), tot = lens.reduce((a, b) => a + b, 0); let d = ((f % 1) + 1) % 1 * tot;
      for (let i = 0; i < V6.length; i++) { if (d <= lens[i]) { const u = d / lens[i], q = V6[(i + 1) % V6.length]; return { x: lerp(V6[i][0], q[0], u), y: lerp(V6[i][1], q[1], u) }; } d -= lens[i]; }
      return { x: V6[0][0], y: V6[0][1] };
    }
    function quadro(agora) {
      if (!ativo) return;
      const dt = Math.min(0.05, Math.max(0, (agora - ult) / 1000)), t = agora - t0; ult = agora;
      hover += (alvoH - hover) * Math.min(1, dt * 10); aperto = Math.max(0, aperto - dt * 3);
      const r = areaCarta(carta, eu), m = Math.max(34, r.width * 0.2), topo = m + 40, w = r.width + m * 2, h = r.height + m + topo;
      if (Math.round(w * dpr) !== cw || Math.round(h * dpr) !== chh) { cw = Math.round(w * dpr); chh = Math.round(h * dpr); cv.width = cw; cv.height = chh; cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
      cv.style.left = (r.left - m) + 'px'; cv.style.top = (r.top - topo) + 'px';
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      g.save(); if (global.GoghosCardShape) { g.translate(-(r.left - m), -(r.top - topo)); global.GoghosCardShape.behind(g, carta); g.translate(r.left - m, r.top - topo); }   // arena: atrás das cartas da frente
      const cx = m + r.width / 2, cy = topo + r.height / 2, esc = clamp(Math.sqrt(r.width * r.height) / 260, 0.5, 1.6), resp = calmo ? 0.5 : 0.5 + 0.5 * Math.sin(t / 380), V6 = contorno(cx, cy, r.width * 1.04, r.height * 1.03);
      const caminho = () => { g.beginPath(); V6.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };
      g.save(); g.lineJoin = 'round'; g.globalCompositeOperation = 'lighter';
      g.shadowColor = 'rgba(' + Vo.luz + ',.9)'; g.shadowBlur = (12 + 10 * hover) * esc; caminho(); g.strokeStyle = 'rgba(' + Vo.luz + ',' + (0.35 + 0.25 * resp + 0.3 * hover).toFixed(2) + ')'; g.lineWidth = (4 + 3 * hover) * esc; g.stroke(); g.shadowBlur = 0;
      caminho(); g.strokeStyle = 'rgba(255,255,255,' + (0.55 + 0.4 * hover).toFixed(2) + ')'; g.lineWidth = 2 * esc; g.setLineDash([14 * esc, 10 * esc]); g.lineDashOffset = calmo ? 0 : -t * 0.04 * (1 + 2 * hover); g.stroke(); g.setLineDash([]);
      g.restore();
      for (let k = 0; k < 3; k++) { const p = noContorno(V6, k / 3 + (calmo ? 0 : t / 9000 * (1 + 2 * hover))); Vo.emblema(g, p.x, p.y, (9 + 3 * hover) * esc, 0.9); }   // símbolos de quem entra correndo pela borda
      if (aperto > 0.01) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = aperto; caminho(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fill(); g.restore(); }
      // etiqueta "TROCA" com o símbolo de quem entra
      const by = topo - 22 - (calmo ? 0 : 3 * Math.sin(t / 300)), sc = clamp(esc, 0.8, 1.3) * (1 + 0.12 * hover), bw = 118, bh = 30;
      g.save(); g.translate(cx, by); g.scale(sc, sc); g.rotate(-0.05);
      const etiqueta = () => { g.beginPath(); g.moveTo(-bw / 2, -bh / 2); g.lineTo(bw / 2 - 10, -bh / 2); g.lineTo(bw / 2, 0); g.lineTo(bw / 2 - 10, bh / 2); g.lineTo(-bw / 2, bh / 2); g.lineTo(-bw / 2 + 10, 0); g.closePath(); };
      g.save(); g.translate(3, 4); etiqueta(); g.fillStyle = '#3a3342'; g.fill(); g.restore();
      etiqueta(); g.fillStyle = '#f5dfa8'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#e8b894'; g.stroke();
      g.fillStyle = '#3a3342'; g.font = '900 15px "Arial Black",Impact,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(op.texto, 12, 1);
      g.save(); g.translate(-36, 1); g.strokeStyle = '#3a3342'; g.fillStyle = '#3a3342'; g.lineWidth = 2.4; g.lineCap = 'round';   // setas de troca
      [[-1, -4], [1, 4]].forEach(c => { g.beginPath(); g.moveTo(-8 * c[0], c[1]); g.lineTo(8 * c[0], c[1]); g.stroke(); g.beginPath(); g.moveTo(10 * c[0], c[1]); g.lineTo(5 * c[0], c[1] - 4); g.lineTo(5 * c[0], c[1] + 4); g.closePath(); g.fill(); });
      g.restore();
      g.restore();
      g.restore();
      global.requestAnimationFrame(quadro);
    }
    function parar() {
      if (!ativo) return; ativo = false; cv.remove(); carta.style.cursor = cursor0;
      carta.removeEventListener('pointerenter', entra); carta.removeEventListener('pointerleave', sai); carta.removeEventListener('click', clique);
    }
    global.requestAnimationFrame(quadro);
    return { parar: parar };
  }
  Efeitos.trocaDisponivel = trocaDisponivel;
})(typeof window !== 'undefined' ? window : this);
