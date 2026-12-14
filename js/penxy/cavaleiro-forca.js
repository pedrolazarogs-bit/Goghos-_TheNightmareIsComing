// v1.7.2 · Cavaleiro ULTRA: aumento de ataque (+15 a cada 200 PV perdidos), no estilo dos efeitos do autor
// (js/penxy/cavaleiro-efeitos.js): nanquim, aço e ouro, anéis que abrem, faíscas de quatro pontas, gotas de tinta e um
// carimbo em quadrinhos ("+15 ATK!") com contorno roxo. A espada da carta brilha e o número do ataque conta até o valor novo.
// Uso: Efeitos.cavaleiroForca(carta, {de: 100, para: 115, ganho: 15, som, volume, signal, encerrar, pausado})
(function (global) {
  'use strict';
  const Efeitos = global.Efeitos = global.Efeitos || {};
  const PI2 = Math.PI * 2, OURO = '#ffc94a', ACO = '#c9d2e3', TINTA = '#19131a', ROXO = '#5a2bb0', ARCO = ['#ff8fd0', '#ffd36b', '#8fe3ff', '#b6ff9a'];
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = t => 1 - Math.pow(1 - t, 3), rnd = (a, b) => a + Math.random() * (b - a);
  const reduzido = () => !!global.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let ac = null;
  function audio(volume) {
    try { ac = ac || new (global.AudioContext || global.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; } catch (x) { return null; }
  }
  // Som: lâmina sendo afiada (chiado que sobe) e um sino metálico em duas notas.
  function som(op) {
    if (!op.som) return;
    const a = audio(); if (!a) return;
    const v = clamp(op.volume ?? 0.6), t = a.currentTime + 0.02, out = a.createGain(); out.gain.value = 0.5 * v; out.connect(a.destination);
    const len = Math.floor(a.sampleRate * 0.35), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const n = a.createBufferSource(), f = a.createBiquadFilter(), gn = a.createGain();
    n.buffer = buf; f.type = 'bandpass'; f.Q.value = 6; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(7200, t + 0.32);
    gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.35, t + 0.05); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    n.connect(f); f.connect(gn); gn.connect(out); n.start(t); n.stop(t + 0.36);
    [[1318.5, 0.36], [1975.5, 0.5]].forEach(([hz, at]) => {
      const o = a.createOscillator(), g = a.createGain(); o.type = 'triangle'; o.frequency.value = hz;
      g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(0.28, t + at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.7);
      o.connect(g); g.connect(out); o.start(t + at); o.stop(t + at + 0.72);
    });
  }
  function estrela4(g, x, y, r, rot) {
    g.save(); g.translate(x, y); g.rotate(rot); g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * 0.28 : r; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g.closePath(); g.fill(); g.restore();
  }
  function carimbo(g, txt, x, y, size, k, rot) {
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(k, k);
    g.font = '900 ' + size + 'px "Bangers","Luckiest Guy","Arial Black",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = size * 0.34; g.strokeStyle = TINTA; g.strokeText(txt, size * 0.06, size * 0.08);
    g.lineWidth = size * 0.2; g.strokeStyle = ROXO; g.strokeText(txt, 0, 0);
    const gr = g.createLinearGradient(0, -size / 2, 0, size / 2); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, '#ffe9c4'); gr.addColorStop(1, OURO);
    g.fillStyle = gr; g.fillText(txt, 0, 0); g.restore();
  }
  function caixa(el) { const r = el?.getBoundingClientRect?.(); return r && r.width > 0 ? r : null; }
  function forca(carta, op = {}) {
    if (!carta?.isConnected) return Promise.resolve(null);
    const de = Number(op.de) || 0, para = Number(op.para) || de, ganho = op.ganho ?? para - de;
    const numero = carta.querySelector('.printed-attack'), espada = carta.querySelector('.printed-attack-line') || numero;
    const rc = caixa(carta), rn = caixa(numero) || rc;
    if (!rc) { if (numero) numero.textContent = String(para); return Promise.resolve({ de, para }); }
    const calmo = reduzido() || op.calmo;
    const W = global.innerWidth, H = global.innerHeight, dpr = Math.min(global.devicePixelRatio || 1, 2), e = clamp(rc.width / 160, 0.6, 1.6);
    const N = { x: rn.left + rn.width / 2, y: rn.top + rn.height / 2 };
    const C = { x: rc.left + rc.width / 2, y: rc.top + rc.height * 0.42 };
    const tela = document.createElement('canvas');
    tela.width = W * dpr; tela.height = H * dpr; tela.setAttribute('aria-hidden', 'true');
    Object.assign(tela.style, { position: 'fixed', left: '0', top: '0', width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: '60' });
    document.body.append(tela);
    const g = tela.getContext('2d'); g.scale(dpr, dpr);
    const PT = [], AN = [], FIM = calmo ? 900 : 1650, tCarimbo = calmo ? 80 : 260, tConta = tCarimbo + 120, dConta = calmo ? 200 : 520;
    let t = 0, ultimo = null, contou = false, soou = false;
    const brilho = espada?.animate?.([{ filter: 'none' }, { filter: 'drop-shadow(0 0 10px ' + OURO + ') brightness(1.4)' }, { filter: 'none' }], { duration: FIM * 0.7, easing: 'ease-out' });
    const salto = numero?.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.35)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 520, delay: tConta + dConta, easing: 'cubic-bezier(.2,1.6,.4,1)' });
    if (numero) { numero.style.transformBox = 'fill-box'; numero.style.transformOrigin = 'center'; }
    // Faíscas que sobem pela lâmina e gotas de tinta saindo do número.
    if (!calmo) {
      for (let i = 0; i < 14; i++) { const a = -Math.PI / 2 + rnd(-1.1, 1.1), v = rnd(120, 340) * e; PT.push({ x: N.x + rnd(-12, 12) * e, y: N.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 380 * e, s: rnd(5, 10) * e, rot: rnd(0, 6), life: rnd(520, 860), t0: tCarimbo + rnd(0, 120), cor: i % 3 ? OURO : ARCO[i % 4], f: 'faisca' }); }
      for (let i = 0; i < 8; i++) { const a = rnd(0, PI2), v = rnd(90, 260) * e; PT.push({ x: N.x, y: N.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90 * e, ay: 900 * e, s: rnd(2, 4.5) * e, life: rnd(420, 700), t0: tCarimbo, cor: i % 3 ? TINTA : ROXO, f: 'tinta' }); }
      AN.push({ t0: tCarimbo, x: N.x, y: N.y, r0: 8 * e, r1: 120 * e, cor: '#ffffff', w: 5 * e, dur: 420 }, { t0: tCarimbo + 70, x: N.x, y: N.y, r0: 8 * e, r1: 170 * e, cor: OURO, w: 3.5 * e, dur: 560 }, { t0: tCarimbo + 140, x: C.x, y: C.y, r0: 20 * e, r1: rc.width * 0.9, cor: ARCO[1], w: 3 * e, dur: 700 });
    }
    const txt = '+' + ganho + ' ATK!', base = clamp(44 * e, 28, 72), alvoY = clamp(rc.top - base * 0.2, base, H - base), rot = -0.08;
    return new Promise(resolve => {
      function fim(cancelado) {
        tela.remove(); brilho?.cancel?.(); if (cancelado) salto?.cancel?.();
        if (numero) numero.textContent = String(para);
        resolve({ de, para, cancelado: !!cancelado });
      }
      function quadro(agora) {
        if (op.signal?.aborted || op.encerrar?.()) { fim(true); return; }
        const dt = ultimo == null ? 0 : Math.min(50, agora - ultimo); ultimo = agora;
        if (!op.pausado?.()) t += dt;
        g.clearRect(0, 0, W, H);
        if (!soou && t >= tCarimbo) { soou = true; try { som(op); } catch (x) { /* sem som */ } }
        // A contagem do número impresso (de → para), com o salto no fim.
        if (numero && t >= tConta) { const u = ease(clamp((t - tConta) / dConta)); numero.textContent = String(Math.round(de + (para - de) * u)); if (u >= 1) contou = true; }
        // Clarão dourado sobre o número.
        const fl = clamp(1 - Math.abs(t - tCarimbo) / 240);
        if (fl > 0) { const gr = g.createRadialGradient(N.x, N.y, 0, N.x, N.y, 90 * e); gr.addColorStop(0, 'rgba(255,233,180,' + 0.85 * fl + ')'); gr.addColorStop(1, 'rgba(255,201,74,0)'); g.fillStyle = gr; g.fillRect(N.x - 100 * e, N.y - 100 * e, 200 * e, 200 * e); }
        for (const A of AN) { const u = (t - A.t0) / A.dur; if (u < 0 || u > 1) continue; g.globalAlpha = 1 - u; g.strokeStyle = A.cor; g.lineWidth = A.w * (1 - u * 0.6); g.beginPath(); g.arc(A.x, A.y, A.r0 + (A.r1 - A.r0) * ease(u), 0, PI2); g.stroke(); }
        g.globalAlpha = 1;
        for (const p of PT) {
          const u = t - p.t0; if (u < 0 || u > p.life) continue; const s = u / 1000, k = 1 - u / p.life;
          const x = p.x + p.vx * s, y = p.y + p.vy * s + 0.5 * p.ay * s * s; g.globalAlpha = k; g.fillStyle = p.cor;
          if (p.f === 'faisca') estrela4(g, x, y, p.s * (0.6 + 0.4 * k), p.rot + s * 4); else { g.beginPath(); g.arc(x, y, p.s, 0, PI2); g.fill(); }
        }
        g.globalAlpha = 1;
        // O carimbo "+15 ATK!": entra grande, assenta sobre a carta e sobe sumindo.
        if (t >= tCarimbo) {
          const u = (t - tCarimbo) / (FIM - tCarimbo), k = u < 0.18 ? 1.6 - 0.6 * ease(u / 0.18) : 1, sai = clamp((u - 0.72) / 0.28);
          g.globalAlpha = 1 - sai; carimbo(g, txt, C.x, alvoY - sai * 30 * e, base, k, rot); g.globalAlpha = 1;
        }
        if (t >= FIM && (contou || !numero)) { fim(false); return; }
        global.requestAnimationFrame(quadro);
      }
      global.requestAnimationFrame(quadro);
    });
  }
  Efeitos.cavaleiroForca = forca;
})(globalThis);
