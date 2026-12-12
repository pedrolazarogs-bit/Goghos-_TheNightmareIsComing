/*!
 * Efeitos da STALLY, a lutadora dos chutes (JS puro, sem áudio externo: tudo em canvas e Web Audio)
 *   Treinada por um mestre, ela luta só com os pés e as pernas, sempre com aquele sorriso de quem já ganhou. Anime/mangá de luta
 *   frenética em cores chapadas com contorno de nanquim: arcos de chute, estrelas de impacto, faixa, cut-in do sorriso com o curativo,
 *   o salto até o alto da tela, o mergulho de cometa da VOADORA, hit-stop, câmera lenta, quadros de impacto, poeira, rachaduras
 *   e as estrelinhas de tontura (o ícone da carta) girando na cabeça de quem leva o stun, com o contador de turnos.
 *   Som: chutes, baque, salto, vento, mergulho, explosão do impacto, piu-piu da tontura.
 *
 *   Chute ........ Efeitos.stally.chute(stally, alvo, { dano: 90 })              o ataque normal (Kick): corrida e combo de três chutes
 *   Voadora ...... Efeitos.stally.voadora(stally, alvo, { resultado })           o segundo ataque, mais forte (+80); no dado, 1 ou 2 = acerta e atordoa por 3 turnos, 3 a 6 = erra (sem dano nem stun)
 *   Stun ......... Efeitos.stally.stun(carta, 3)                                  estrelinhas girando + contador; stun(carta, 0) tira
 *                  Efeitos.stally.passaTurno(carta) → Promise<turnos que faltam>  uma estrelinha vai embora; no 0 a carta se recupera
 *                  (stun e passaTurno aceitam { som: false } como terceiro/segundo argumento)
 *                  Efeitos.stally.turnos(carta) → número (0 = sem stun)
 *   Regras ....... Efeitos.stally.regra = { atordoa: [1, 2], turnos: 3, bonus: 80, base: 90 } · Efeitos.stally.atordoa(n) → true/false
 *
 *   await Efeitos.stally.chute(stally, inimigo, { onImpacto: () => aplicarDano(inimigo, 90) });
 *   const r = await Efeitos.stally.voadora(stally, inimigo, {
 *     resultado: dadoDoJogo,                         // 1–6 sorteado pelo jogo; sem isso o efeito sorteia
 *     onDado: ({ resultado, acerta }) => {},
 *     onImpacto: ({ dano }) => { aplicarDano(inimigo, dano); atordoar(inimigo, 3); },   // só no acerto (1 ou 2)
 *     onErro: ({ resultado }) => {}                    // 3 a 6: ela erra, sem dano nem stun
 *   });   // r = { resultado, dano, atordoou, errou } · no acerto, as estrelinhas e o contador já ficam na carta do inimigo
 *   // a cada turno do inimigo: const faltam = await Efeitos.stally.passaTurno(inimigo);
 *
 * Opções: dano (chute: 90; voadora: base + bônus = 170; null esconde o número) · dado (true: mostra o dado rolando na voadora; false se o
 *   jogo já mostra o dele) · turnos (3) · stun (true: deixa o stun na carta no fim; false se o jogo cuida disso) · titulo (true, false ou
 *   um texto seu) · cutin (true; precisa de um <img> na carta da Stally) · som (true) · volume (0.8) · calmo (true/false; sem isso segue
 *   prefers-reduced-motion) · onDado() · onImpacto() (só no acerto) · onErro() (só no erro) · onFim().
 * As estrelinhas do stun ficam dentro do elemento da carta: ele deve conter um <img> com a arte e não ter overflow:hidden.
 * Fonte dos textos: "German Beauty" se a página tiver; senão, Arial Black/Impact. O som só toca depois de um toque/clique do jogador.
 *
 * Patches da arena GOGHOS (v1.4.0), marcados com "Patch da arena":
 *   · as cartas da arena são SVG: a arte é o <image> principal da carta (a caixa na tela vem dele, e os pixels para as margens,
 *     o cut-in e o contorno vêm de um Image com a mesma arte, carregado antes do golpe);
 *   · signal (AbortSignal), encerrar() e pausado(): o golpe para junto com a série e congela enquanto o jogo está pausado;
 *   · trava de segurança: se o tempo real (fora da pausa) passar 6 s do fim previsto, o golpe encerra e a partida segue;
 *   · selo (false): na Voadora, sem as estrelinhas e o carimbo ATORDOADO! quando o jogo diz que o alvo não ficou atordoado
 *     (defendeu com Parry, esquivou ou caiu com o golpe);
 *   · as estrelinhas do stun ficam na camada exatamente sobre a arte pintada (ArenaCardEffects.artHost), que tem um <img> da mesma arte.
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
  const easeIn = u => u * u * u;
  const pop = u => { u = clamp(u); const c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
  const forma = (s, a, b) => s < 0 ? 0 : (1 - Math.exp(-s / a)) * Math.exp(-s / b);
  const sr = seed => { let s = (seed | 0) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; }; };
  const tela = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };


  const FONTE = '"German Beauty","Arial Black",Impact,sans-serif';
  const TINTA = '#0d0b10', PAPEL = '#f4fbf6';
  const VERMELHO = '#e8323c', LIMA = '#dcff9e', VERDE = '#3fb59a', CEU = '#a8fbff', AZUL = '#5f8ff2', AMARELO = '#ffe36b';
  const LUZ = '240,255,215', RUBI = '255,60,70', SOL = '255,227,107';
  const ARTE = { olho: { x: 0.747, y: 0.32 }, olhoE: { x: 0.542, y: 0.33 }, sorriso: { x: 0.673, y: 0.383 }, punho: { x: 0.39, y: 0.36 }, cabeca: { x: 0.624, y: 0.295 } };   // pontos na arte da Stally (frações da moldura)
  const CORTE = { x: 0.27, y: 0.17, w: 0.73, h: 0.31 };   // o pedaço da arte do cut-in (punho, rosto e sorriso)
  try { if (document.fonts) document.fonts.load('40px "German Beauty"'); } catch (e) { /* sem a API de fontes */ }

  /* ═════════ PONTOS DA ARTE ═════════ */
  const caixas = new Map();
  // Patch da arena: nas cartas SVG, a arte é o <image> principal; os pixels vêm de um Image com a mesma arte (em cache).
  const artesSvg = new Map();
  function arteDe(card) {
    if (!card) return { el: null, img: null };
    const im = card.querySelector('.original-card image:not(.card-health image)');
    const href = im && (im.getAttribute('href') || im.getAttribute('xlink:href'));
    if (href) {
      const url = new URL(href, document.baseURI).href; let I = artesSvg.get(url);
      if (!I) { I = new Image(); I.decoding = 'async'; I.src = url; artesSvg.set(url, I); }
      return { el: im, img: I };
    }
    const img = card.querySelector('img'); return { el: img || card, img: img || null };
  }
  function carregaArtes(cards) {   // Patch da arena: espera a arte (já em cache) antes de medir, com limite de 600 ms
    const ps = cards.map(arteDe).map(function (a) { const I = a.img; return !I || I.complete ? null : new Promise(function (r) { I.addEventListener('load', r, { once: true }); I.addEventListener('error', r, { once: true }); }); }).filter(Boolean);
    return ps.length ? Promise.race([Promise.all(ps), new Promise(function (r) { setTimeout(r, 600); })]) : Promise.resolve();
  }
  function caixaArte(img) {
    if (!img || !img.naturalWidth) return { x0: 0, y0: 0, x1: 1, y1: 1 };
    const k = img.currentSrc || img.src; if (caixas.has(k)) return caixas.get(k);
    let bb = { x0: 0, y0: 0, x1: 1, y1: 1 };
    try {
      const w = 120, h = Math.max(1, Math.round(120 * img.naturalHeight / img.naturalWidth)), c = tela(w, h), g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 > x0 && y1 > y0) bb = { x0: x0 / w, y0: y0 / h, x1: (x1 + 1) / w, y1: (y1 + 1) / h };
    } catch (e) { /* imagem de outra origem */ }
    caixas.set(k, bb); return bb;
  }
  function caixaTela(card) {   // a moldura da carta na tela
    const a = arteDe(card), img = a.img, r = (a.el || card).getBoundingClientRect(), bb = caixaArte(img);   // Patch da arena
    const left = r.left + r.width * bb.x0, top = r.top + r.height * bb.y0, width = r.width * (bb.x1 - bb.x0), height = r.height * (bb.y1 - bb.y0);
    return { left: left, top: top, width: width, height: height, right: left + width, bottom: top + height };
  }
  function pontoArte(card, f) { const b = caixaTela(card); return { x: b.left + b.width * f.x, y: b.top + b.height * f.y }; }
  const centro = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  const escDe = r => clamp(Math.sqrt(r.width * r.height) / 260, 0.5, 1.6);
  const filtroBase = el => { const f = global.getComputedStyle(el).filter; return !f || f === 'none' ? '' : f + ' '; };
  function guarda(el) { return { el: el, translate: el.style.translate, rotate: el.style.rotate, scale: el.style.scale, filter: el.style.filter, opacity: el.style.opacity, zIndex: el.style.zIndex }; }
  function devolve(s) { ['translate', 'rotate', 'scale', 'filter', 'opacity', 'zIndex'].forEach(function (k) { s.el.style[k] = s[k]; }); }

  /* ═════════ DESENHO (NANQUIM E CORES CHAPADAS) ═════════ */
  let RASC = null;
  function isolado(g, a, cx, cy, hw, hh, fn) {
    if (a <= 0.01) return;
    if (a >= 0.99) { g.save(); fn(g); g.restore(); return; }
    const m = g.getTransform(), k = Math.hypot(m.a, m.b) || 1, w = Math.ceil(hw * 2 * k), h = Math.ceil(hh * 2 * k);
    if (w < 1 || h < 1) return;
    if (w > 3000 || h > 3000) { g.save(); g.globalAlpha = a; fn(g); g.restore(); return; }
    if (!RASC) RASC = document.createElement('canvas');
    if (RASC.width < w || RASC.height < h) { RASC.width = Math.max(RASC.width, w); RASC.height = Math.max(RASC.height, h); }
    const r = RASC.getContext('2d'); r.setTransform(1, 0, 0, 1, 0, 0); r.globalAlpha = 1; r.globalCompositeOperation = 'source-over'; r.clearRect(0, 0, w + 2, h + 2);
    r.setTransform(k, 0, 0, k, -(cx - hw) * k, -(cy - hh) * k); r.save(); fn(r); r.restore();
    g.save(); g.globalAlpha = a; g.drawImage(RASC, 0, 0, w, h, cx - hw, cy - hh, w / k, h / k); g.restore();
  }
  function medir(g, s, tam) { g.save(); g.font = tam + 'px ' + FONTE; const w = g.measureText(s).width; g.restore(); return w; }
  function textoM(g, s, x, y, tam, rot, c1, c2, sombra, tinta) {   // letra de mangá com contorno grosso e bloco de sombra
    if (tam < 3) return;
    const a = g.globalAlpha;
    if (a < 0.99) { const hw = medir(g, s, tam) / 2 + tam * 0.6, hh = tam * 1.1, sn = Math.abs(Math.sin(rot || 0)); g.save(); g.globalAlpha = 1; isolado(g, a, x, y, hw + hh * sn, hh + hw * sn, c => textoM(c, s, x, y, tam, rot, c1, c2, sombra, tinta)); g.restore(); return; }
    const o = tam * 0.075; tinta = tinta || TINTA;
    g.save(); g.translate(x, y); g.rotate(rot || 0);
    g.font = tam + 'px ' + FONTE; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.miterLimit = 2; g.lineWidth = tam * 0.2; g.strokeStyle = tinta;
    g.strokeText(s, o * 2.2, o * 2.4); g.fillStyle = tinta; g.fillText(s, o * 2.2, o * 2.4);
    g.strokeText(s, o * 1.1, o * 1.2); g.fillStyle = sombra || VERMELHO; g.fillText(s, o * 1.1, o * 1.2);
    g.strokeText(s, 0, 0);
    if (Array.isArray(c1)) { const gr = g.createLinearGradient(-medir(g, s, tam) / 2, 0, medir(g, s, tam) / 2, 0); c1.forEach((c, i) => gr.addColorStop(i / (c1.length - 1), c)); g.fillStyle = gr; }
    else { const gr = g.createLinearGradient(0, -tam * 0.45, 0, tam * 0.45); gr.addColorStop(0, c1 || '#ffffff'); gr.addColorStop(1, c2 || '#d9d6cf'); g.fillStyle = gr; }
    g.fillText(s, 0, 0);
    g.restore();
  }
  function linhasVel(g, fx, fy, W, H, n, r0, cor, seed, esp) {
    const R = sr(seed), rmax = Math.hypot(W, H) * 1.1; g.fillStyle = cor;
    for (let i = 0; i < n; i++) {
      const a = R() * PI2, w = (0.004 + R() * 0.012) * (esp || 1), ri = r0 * (0.8 + R() * 0.9);
      g.beginPath(); g.moveTo(fx + Math.cos(a) * ri, fy + Math.sin(a) * ri); g.lineTo(fx + Math.cos(a - w) * rmax, fy + Math.sin(a - w) * rmax); g.lineTo(fx + Math.cos(a + w) * rmax, fy + Math.sin(a + w) * rmax); g.closePath(); g.fill();
    }
  }
  function estrelaDentada(g, x, y, R, n, rot, seed, ri) {
    const r = sr(seed); g.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, rr = i % 2 ? R * (ri || 0.42) : R * (0.72 + r() * 0.5); i ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath();
  }
  function linhasParalelas(g, ux, uy, W, H, n, cor, seed, fase) {   // linhas de movimento paralelas (a tela "corre" na direção do golpe)
    const R = sr(seed), px = -uy, py = ux, D = Math.hypot(W, H); g.fillStyle = cor;
    for (let i = 0; i < n; i++) {
      const o = (R() - 0.5) * D, c = ((R() + fase) % 1) * D * 1.6 - D * 0.3, l = D * (0.12 + R() * 0.3), w = 1 + R() * 3.5;
      const x0 = W / 2 + px * o + ux * (c - D / 2), y0 = H / 2 + py * o + uy * (c - D / 2);
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 - ux * l + px * w, y0 - uy * l + py * w); g.lineTo(x0 - ux * l - px * w, y0 - uy * l - py * w); g.closePath(); g.fill();
    }
  }
  function escurecer(g, W, H, a, buracos) {   // penumbra azul-petróleo, com "holofotes" nas cartas
    if (a <= 0.01) return;
    g.save(); g.globalAlpha = a; const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0e2a33'); gr.addColorStop(1, '#04090c'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1;
    for (const b of buracos) { g.save(); g.translate(b.x, b.y); g.scale(b.rx, b.ry); const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.7, 'rgba(0,0,0,1)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore(); }
    g.restore();
  }
  function vinheta(g, W, H, a, cor) {
    if (a <= 0.01) return;
    const R = Math.hypot(W, H) / 2, gr = g.createRadialGradient(W / 2, H / 2, R * 0.45, W / 2, H / 2, R * 1.05), c = cor || '60,180,150';
    gr.addColorStop(0, 'rgba(' + c + ',0)'); gr.addColorStop(0.7, 'rgba(' + c + ',' + (0.28 * a).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(4,12,14,' + (0.75 * a).toFixed(3) + ')');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  function brilho(g, x, y, r, a, cor) {   // luz somada
    if (a <= 0.01 || r < 1) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a);
    const c = cor || LUZ, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.3, 'rgba(' + c + ',.55)'); gr.addColorStop(1, 'rgba(' + c + ',0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
  }
  function faisca4(g, x, y, r, cor, rot) {   // brilho de 4 pontas com contorno
    if (r < 1) return;
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.beginPath();
    g.moveTo(0, -r); g.lineTo(r * 0.24, -r * 0.24); g.lineTo(r, 0); g.lineTo(r * 0.24, r * 0.24); g.lineTo(0, r); g.lineTo(-r * 0.24, r * 0.24); g.lineTo(-r, 0); g.lineTo(-r * 0.24, -r * 0.24); g.closePath();
    g.lineJoin = 'round'; g.lineWidth = Math.max(1.4, r * 0.22); g.strokeStyle = TINTA; g.stroke(); g.fillStyle = cor || '#fff'; g.fill(); g.restore();
  }
  function kira(g, x, y, r, a, rot, cor) {   // brilho de estrela (o olho e o sorriso)
    if (a <= 0.01 || r < 1) return;
    brilho(g, x, y, r * 1.7, a, cor || RUBI);
    g.save(); g.globalAlpha = clamp(a); faisca4(g, x, y, r, '#fff', rot); faisca4(g, x, y, r * 0.45, cor ? 'rgb(' + cor + ')' : '#ff8a96', rot + Math.PI / 4); g.restore();
  }
  function anelT(g, x, y, r, cor, w) { if (r < 1 || w < 0.3) return; g.beginPath(); g.arc(x, y, r, 0, PI2); g.lineWidth = w * 2; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = w; g.strokeStyle = cor; g.stroke(); }
  function aneis(g, A, t) {
    for (let i = A.length - 1; i >= 0; i--) {
      const a = A[i], u = (t - a.t0) / a.dur; if (u >= 1) { A.splice(i, 1); continue; } if (u < 0) continue;
      g.globalAlpha = a.fino ? 0.55 * (1 - u) : 1; anelT(g, a.x, a.y, lerp(a.r0, a.r1, easeOut(u)), a.cor, a.w * (1 - 0.7 * u)); g.globalAlpha = 1;
    }
  }
  function caminhoCoracao(g, x, y, s) { g.beginPath(); g.moveTo(x, y + s * 0.95); g.bezierCurveTo(x - s * 1.35, y + s * 0.05, x - s * 0.95, y - s, x, y - s * 0.42); g.bezierCurveTo(x + s * 0.95, y - s, x + s * 1.35, y + s * 0.05, x, y + s * 0.95); g.closePath(); }


  /* ═════════ CHUTES, IMPACTOS E ESTRELINHAS ═════════ */
  function arcoChute(g, cx, cy, R, a0, a1, u, w, a, forte) {   // o arco do chute: lua crescente, grossa na ponta
    if (a <= 0.01 || u <= 0) return;
    const um = clamp(u), ah = a0 + (a1 - a0) * um, at = a0 + (a1 - a0) * Math.max(0, um - 0.7), n = 26, sg = a1 > a0 ? 1 : -1;
    const fora = [], dentro = [];
    for (let i = 0; i <= n; i++) { const q = i / n, an = at + (ah - at) * q, ww = w * Math.pow(q, 0.8) * (q > 0.92 ? 1 - (q - 0.92) / 0.08 * 0.75 : 1); fora.push([cx + Math.cos(an) * (R + ww), cy + Math.sin(an) * (R + ww)]); dentro.push([cx + Math.cos(an) * (R - ww * 0.35), cy + Math.sin(an) * (R - ww * 0.35)]); }
    const cam = () => { g.beginPath(); fora.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); for (let i = n; i >= 0; i--) g.lineTo(dentro[i][0], dentro[i][1]); g.closePath(); };
    g.save(); g.globalAlpha = clamp(a); g.lineJoin = 'round';
    cam(); g.lineWidth = Math.max(2.5, w * 0.28); g.strokeStyle = TINTA; g.stroke();
    const hx = cx + Math.cos(ah) * R, hy = cy + Math.sin(ah) * R, tx = cx + Math.cos(at) * R, ty = cy + Math.sin(at) * R, gr = g.createLinearGradient(tx, ty, hx, hy);
    gr.addColorStop(0, 'rgba(63,181,154,.2)'); gr.addColorStop(0.55, forte ? AMARELO : LIMA); gr.addColorStop(1, '#ffffff'); g.fillStyle = gr; cam(); g.fill();
    g.lineWidth = Math.max(1, w * 0.1); g.strokeStyle = 'rgba(255,255,255,.9)'; g.beginPath(); for (let i = Math.floor(n * 0.35); i <= n; i++) { const an = at + (ah - at) * i / n; i === Math.floor(n * 0.35) ? g.moveTo(cx + Math.cos(an) * (R + w * 0.35), cy + Math.sin(an) * (R + w * 0.35)) : g.lineTo(cx + Math.cos(an) * (R + w * 0.35), cy + Math.sin(an) * (R + w * 0.35)); } g.stroke();
    g.restore();
  }
  function estrela5(g, x, y, r, rot, cor) {   // estrelinha de 5 pontas com contorno (o ícone da carta)
    if (r < 1) return;
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * 0.46 : r; i ? g.lineTo(Math.cos(a) * d, Math.sin(a) * d) : g.moveTo(Math.cos(a) * d, Math.sin(a) * d); }
    g.closePath(); g.lineJoin = 'round'; g.lineWidth = Math.max(1.3, r * 0.26); g.strokeStyle = TINTA; g.stroke(); g.fillStyle = cor || AMARELO; g.fill();
    g.beginPath(); g.arc(-r * 0.18, -r * 0.2, r * 0.16, 0, PI2); g.fillStyle = '#fff'; g.fill(); g.restore();
  }
  function tontura(g, cx, cy, rx, ry, ph, n, s, a, so) {   // as estrelinhas girando e os anéis cruzados (so: 'atras' | 'frente' | tudo)
    if (a <= 0.01) return;
    g.save(); g.globalAlpha = clamp(a); g.lineCap = 'round';
    const anel = (inc, a0, a1) => { g.save(); g.translate(cx, cy); g.rotate(inc); g.beginPath(); g.ellipse(0, 0, rx, ry, 0, a0, a1); g.lineWidth = Math.max(2.4, rx * 0.05); g.strokeStyle = 'rgba(13,11,16,.55)'; g.stroke(); g.lineWidth = Math.max(1.2, rx * 0.022); g.strokeStyle = '#fff6c2'; g.stroke(); g.restore(); };
    if (so !== 'frente') { anel(0.16, Math.PI, PI2); anel(-0.16, Math.PI, PI2); }
    if (so !== 'atras') { anel(0.16, 0, Math.PI); anel(-0.16, 0, Math.PI); }
    for (let k = 0; k < n; k++) {
      const an = ph + k * PI2 / n, sn = Math.sin(an), frente = sn > 0; if ((so === 'atras' && frente) || (so === 'frente' && !frente)) continue;
      const d = 0.78 + 0.22 * sn, x = cx + Math.cos(an) * rx, y = cy + sn * ry + Math.cos(an) * Math.sin(k % 2 ? 0.16 : -0.16) * rx;
      estrela5(g, x, y, s * d * (0.9 + 0.12 * Math.sin(ph * 3 + k)), an * 0.6, AMARELO);
    }
    g.restore();
  }
  function rachas(g, x, y, R, a, seed, lw) {   // rachaduras saindo do ponto do impacto
    if (a <= 0.01) return;
    const r = sr(seed); g.save(); g.globalAlpha = clamp(a); g.lineCap = 'round'; g.lineJoin = 'miter';
    for (let i = 0; i < 9; i++) {
      let an = i / 9 * PI2 + r() * 0.5, px = x, py = y; const comp = R * (0.55 + r() * 0.5), passos = 4;
      g.beginPath(); g.moveTo(px, py);
      for (let j = 0; j < passos; j++) { an += (r() - 0.5) * 0.7; px += Math.cos(an) * comp / passos; py += Math.sin(an) * comp / passos; g.lineTo(px, py); }
      g.lineWidth = lw * 2.2; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = lw * 0.8; g.strokeStyle = 'rgba(255,255,255,.75)'; g.stroke();
    }
    g.restore();
  }
  function impactoEstrela(g, x, y, R, s, cor) {   // a estrela dentada do golpe
    if (R < 2) return;
    g.save(); g.fillStyle = cor || AMARELO; estrelaDentada(g, x, y, R, 12, 0.2 + s / 400, 33, 0.42); g.lineJoin = 'round'; g.lineWidth = Math.max(3, R * 0.06); g.strokeStyle = TINTA; g.stroke(); g.fill();
    g.fillStyle = '#ffffff'; estrelaDentada(g, x, y, R * 0.55, 9, 0.5, 34, 0.45); g.fill(); g.restore();
  }

  /* ═════════ PARTÍCULAS ═════════ */
  function pt(L, o) { L.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, ay: 0, atr: 0, life: 900, age: 0, s: 8, rot: 0, vr: 0, cor: '#fff', f: 'faisca' }, o)); }
  function passoPt(L, dt) {
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i]; p.age += dt * 1000; if (p.age >= p.life) { L.splice(i, 1); continue; }
      const d = Math.exp(-p.atr * dt); p.vx *= d; p.vy = p.vy * d + p.ay * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    }
  }
  function desenharPt(g, L) {
    for (const p of L) {
      const u = p.age / p.life, k = u < 0.75 ? 1 : 1 - (u - 0.75) / 0.25, s = p.s * k;
      if (p.f === 'poeira') { g.save(); g.globalAlpha = (1 - u) * 0.8; const r = p.s * (0.6 + u * 0.9), nuvem = () => { g.beginPath(); g.arc(p.x, p.y, r, 0, PI2); g.arc(p.x - r * 0.7, p.y + r * 0.25, r * 0.7, 0, PI2); g.arc(p.x + r * 0.75, p.y + r * 0.2, r * 0.65, 0, PI2); }; nuvem(); g.lineWidth = Math.max(2, r * 0.18); g.strokeStyle = 'rgba(13,11,16,.75)'; g.stroke(); nuvem(); g.fillStyle = p.cor || '#ece6d6'; g.fill(); g.restore(); }
      else if (p.f === 'estrela') estrela5(g, p.x, p.y, s, p.rot + p.age / 200, p.cor);
      else if (p.f === 'faisca') faisca4(g, p.x, p.y, s, p.cor, p.rot);
      else if (p.f === 'risco') { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - u; g.strokeStyle = p.cor; g.lineWidth = p.s; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); g.stroke(); g.restore(); }
      else if (p.f === 'caco') { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.75, s * 0.25); g.lineTo(-s * 0.15, s * 0.85); g.lineTo(-s * 0.7, -s * 0.1); g.closePath(); g.fillStyle = p.cor; g.fill(); g.lineJoin = 'round'; g.lineWidth = Math.max(1.2, s * 0.22); g.strokeStyle = TINTA; g.stroke(); g.restore(); }
      else brilho(g, p.x, p.y, s * 2.5, 1 - u, p.cor);
    }
  }
  function poeira(PT, x, y, n, e, larg) { for (let i = 0; i < n; i++) { const sg = i % 2 ? 1 : -1; pt(PT, { f: 'poeira', x: x + rnd(-0.5, 0.5) * (larg || 40) * e, y: y + rnd(-6, 6) * e, vx: sg * rnd(40, 160) * e, vy: -rnd(10, 60) * e, atr: 2.5, s: rnd(9, 18) * e, life: rnd(500, 850) }); } }
  function faiscas(PT, x, y, n, e, cores) { for (let i = 0; i < n; i++) { const a = rnd(0, PI2), v = rnd(260, 760) * e; pt(PT, { f: 'risco', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 3, s: rnd(1.8, 3.4) * e, life: rnd(180, 340), cor: (cores || ['#ffffff', '#fff3a6', LIMA])[i % 3] }); } }
  function estrelinhas(PT, x, y, n, e) { for (let i = 0; i < n; i++) { const a = rnd(0, PI2), v = rnd(120, 380) * e; pt(PT, { f: 'estrela', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80 * e, ay: 500 * e, atr: 1.5, s: rnd(5, 10) * e, rot: rnd(0, 6), life: rnd(500, 900), cor: i % 4 ? AMARELO : LIMA }); } }

  /* ═════════ PEÇAS DE ANIME ═════════ */
  function faixa(g, W, cx, cy, w, h, titulo, sub, u, sai, cor) {   // faixa inclinada com moldura preta e cores chapadas (o nome do golpe)
    const e = easeOut(clamp(u)), o = clamp(sai) * clamp(sai); if (e <= 0.001 || o >= 0.999) return;
    cx = clamp(cx, w / 2 + 8, W - w / 2 - 8);
    const x = cx - (1 - e) * (cx + w) + o * (W - cx + w), sk = h * 0.42;
    g.save(); g.translate(x, cy); g.rotate(-0.06);
    if (e < 0.98 || o > 0) { g.fillStyle = 'rgba(255,240,200,.75)'; for (let i = 0; i < 6; i++) { const yy = -h * 0.42 + i * h * 0.17, l = w * (0.3 + 0.5 * ((i * 37) % 7) / 7); g.fillRect(-w / 2 - l - 10, yy, l, 3); } }   // riscos de velocidade
    const caminho = (dx, dy, k) => { g.beginPath(); g.moveTo(-w / 2 + sk + dx, -h / 2 * k + dy); g.lineTo(w / 2 + dx, -h / 2 * k + dy); g.lineTo(w / 2 - sk + dx, h / 2 * k + dy); g.lineTo(-w / 2 + dx, h / 2 * k + dy); g.closePath(); };
    caminho(h * 0.12, h * 0.14, 1); g.fillStyle = TINTA; g.fill();
    caminho(0, 0, 1); const gr = g.createLinearGradient(0, -h / 2, 0, h / 2); gr.addColorStop(0, cor[0]); gr.addColorStop(1, cor[1]); g.fillStyle = gr; g.fill();
    g.save(); caminho(0, 0, 1); g.clip(); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(-w / 2, -h / 2, w, h * 0.3);   // brilho em cima
    g.fillStyle = TINTA; for (let i = 0; i < 5; i++) { const xx = w / 2 - sk * 1.1 - i * h * 0.3; g.beginPath(); g.moveTo(xx, -h / 2); g.lineTo(xx + h * 0.13, -h / 2); g.lineTo(xx + h * 0.13 - sk, h / 2); g.lineTo(xx - sk, h / 2); g.closePath(); g.globalAlpha = 0.18; g.fill(); } g.globalAlpha = 1;
    g.restore();
    caminho(0, 0, 1); g.lineJoin = 'round'; g.lineWidth = h * 0.09; g.strokeStyle = TINTA; g.stroke();
    caminho(0, 0, 0.8); g.lineWidth = h * 0.025; g.strokeStyle = 'rgba(255,255,255,.7)'; g.stroke();
    textoM(g, titulo, -sk * 0.15, sub ? -h * 0.1 : 0, h * (sub ? 0.48 : 0.58), 0, '#ffffff', '#ffe27a', cor[2]);
    if (sub) textoM(g, sub, -sk * 0.3, h * 0.3, h * 0.22, 0, '#ffffff', '#ffd9a0', cor[2]);
    g.restore();
  }
  function cutin(g, W, H, cy, bh, img, u, sai, t, lado) {   // close do sorriso: o punho, o curativo e o brilho nos dentes
    const e = easeOut(clamp(u)), o = ease(clamp(sai)); if (e <= 0.001 || o >= 0.999) return;
    const desl = (1 - e) * -W * lado + o * W * lado, bw = Math.hypot(W, H) * 1.2;
    g.save(); g.translate(W / 2 + desl, cy); g.rotate(-0.07 * lado);
    g.fillStyle = TINTA; g.fillRect(-bw / 2, -bh / 2 - bh * 0.09, bw, bh * 1.18);
    g.save(); g.beginPath(); g.rect(-bw / 2, -bh / 2, bw, bh); g.clip();
    let gr = g.createLinearGradient(-bw / 2, 0, bw / 2, 0); gr.addColorStop(0, '#1f7a6a'); gr.addColorStop(0.45, VERDE); gr.addColorStop(0.7, LIMA); gr.addColorStop(1, CEU); g.fillStyle = gr; g.fillRect(-bw / 2, -bh / 2, bw, bh);
    g.save(); g.globalAlpha = 0.5; linhasVel(g, 0, 0, bw, bh, 34, bh * 0.4, '#ffffff', 9, 1); g.restore();
    if (img && img.naturalWidth) {
      const bb = caixaArte(img), iw = img.naturalWidth, ih = img.naturalHeight, fw = (bb.x1 - bb.x0) * iw, fh = (bb.y1 - bb.y0) * ih;
      const sx = bb.x0 * iw + CORTE.x * fw, sy = bb.y0 * ih + CORTE.y * fh, sw = CORTE.w * fw, sh = CORTE.h * fh;
      const dh = bh * 1.12, dw = dh * sw / sh, dx = -dw / 2 + lado * bw * 0.02 + Math.sin(t / 260) * 3 - lado * (t % 2000) * 0.012, dy = -dh / 2;
      const Pf = f => ({ x: dx + (f.x - CORTE.x) / CORTE.w * dw, y: dy + (f.y - CORTE.y) / CORTE.h * dh });
      try { g.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh); } catch (err) { /* imagem indisponível */ }
      const vg = g.createLinearGradient(dx, 0, dx + dw, 0); vg.addColorStop(0, 'rgba(31,122,106,.95)'); vg.addColorStop(0.15, 'rgba(31,122,106,0)'); vg.addColorStop(0.85, 'rgba(168,251,255,0)'); vg.addColorStop(1, 'rgba(168,251,255,.95)'); g.fillStyle = vg; g.fillRect(dx - 1, -bh / 2, dw + 2, bh);
      const S = Pf(ARTE.sorriso), O = Pf(ARTE.olho), Pu = Pf(ARTE.punho), q = clamp(u * 1.4 - 0.3);
      kira(g, S.x + bh * 0.05, S.y - bh * 0.02, bh * 0.13 * (0.85 + 0.15 * Math.sin(t / 50)), q, t / 400, SOL);   // o brilho no sorriso
      kira(g, O.x, O.y, bh * 0.08, q, -t / 500, '120,220,255');
      if (u > 0.5) for (let i = 0; i < 3; i++) { const an = -Math.PI / 2 + (i - 1) * 0.6, r0 = bh * 0.2, r1 = bh * 0.34; g.beginPath(); g.moveTo(Pu.x + Math.cos(an) * r0, Pu.y + Math.sin(an) * r0); g.lineTo(Pu.x + Math.cos(an) * r1, Pu.y + Math.sin(an) * r1); g.lineCap = 'round'; g.lineWidth = Math.max(3, bh * 0.03); g.strokeStyle = TINTA; g.stroke(); }   // tracinhos de "pronta!" no punho
    }
    g.restore();
    g.fillStyle = '#fff'; g.fillRect(-bw / 2, -bh / 2 - 3, bw, 3); g.fillRect(-bw / 2, bh / 2, bw, 3);
    g.restore();
  }
  function letrasDe(g, txt, tam, seed) {   // monta as letras de uma onomatopeia (cada uma com seu tremor e giro)
    const R = sr(seed), L = []; let a = 0; const w = medir(g, txt, tam) * 1.04;
    for (let i = 0; i < txt.length; i++) { const wl = medir(g, txt[i], tam); L.push({ c: txt[i], x: -w / 2 + a + wl / 2, dy: (R() - 0.5) * tam * 0.26, rot: (R() - 0.5) * 0.36, k: 0.92 + R() * 0.18, at: i * 30 }); a += wl * 1.04; }
    L.w = w; return L;
  }
  function desenharLetras(g, P, L, x, y, s, tam, tr, c1, c2, sombra, vida) {
    if (s <= 0 || !L) return; const saiL = ease(clamp((s - (vida || 760)) / 300)); if (saiL >= 1) return;
    const bx = clamp(x, L.w / 2 + 12, P.W - L.w / 2 - 12), by = clamp(y, tam * 0.8, P.H - tam * 0.8);
    g.globalAlpha = 1 - saiL; L.forEach(function (l) { const u = (s - l.at) / 150; if (u <= 0) return; const q = s < 520 ? tr : 0; textoM(g, l.c, bx + l.x + rnd(-q, q), by + l.dy - 26 * saiL + rnd(-q, q), tam * l.k * Math.max(0.2, pop(u)), l.rot, c1, c2, sombra); }); g.globalAlpha = 1;
  }
  function numero(g, P, txt, x, y, s, tam) {   // o dano subindo
    if (s <= 0 || s > 1100) return; const u = s / 1100, a = 1 - ease(clamp((u - 0.6) / 0.4)), mw = medir(g, txt, tam) / 2 + 10;
    g.globalAlpha = a; textoM(g, txt, clamp(x, mw, P.W - mw), y - 46 * easeOut(u), tam * pop(clamp(s / 160)), -0.06, '#ffffff', '#ffd0d6', VERMELHO); g.globalAlpha = 1;
  }
  function carimbar(g, P, x, y, s, texto, tam, c1, c2, sombraC) {
    if (s <= 0) return; const u = clamp(s / 200), saiC = ease(clamp((s - 700) / 260)); if (saiC >= 1) return;
    const kk = u < 0.6 ? lerp(2.2, 0.92, ease(u / 0.6)) : lerp(0.92, 1, (u - 0.6) / 0.4);
    g.globalAlpha = 1 - saiC; const mw = medir(g, texto, tam) / 2 + 12; textoM(g, texto, clamp(x, mw, P.W - mw), clamp(y, tam, P.H - tam), tam * kk, -0.08, c1 || '#ffffff', c2 || '#d9d6cf', sombraC || VERMELHO); g.globalAlpha = 1;
  }


  function quadroImpacto(P, im) {
    const g = P.g, W = P.W, H = P.H, m = Math.min(W, H);
    g.save();
    if (im.tipo === 'inv') { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); linhasVel(g, im.fx, im.fy, W, H, 70, m * 0.07, '#000', im.seed, 1.4); }
    else {
      const pos = im.tipo === 'pos', fundo = pos ? PAPEL : TINTA, tinta = pos ? TINTA : PAPEL;
      g.fillStyle = fundo; g.fillRect(0, 0, W, H); linhasVel(g, im.fx, im.fy, W, H, 110, m * 0.06, tinta, im.seed, 1.6);
      if (im.extra) im.extra(g, tinta, fundo);
    }
    g.restore();
  }

  /* ═════════ MOTOR DE CENA ═════════ */
  function rodar(FIM, evs, desenhar, limpar, calmo, ctl) {   // Patch da arena: ctl = { signal, encerrar(), pausado() }   // linha do tempo + hit-stop + câmera lenta + quadros de impacto + mundo perdendo a cor
    return new Promise(function (resolve) {
      const W = global.innerWidth, H = global.innerHeight, dpr = Math.min(global.devicePixelRatio || 1, 2);
      const cv = document.createElement('canvas'); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99999 });
      document.body.appendChild(cv);
      const g = cv.getContext('2d'), P = { g: g, cv: cv, W: W, H: H, t: 0, r: 0, dt: 0, hs: 0, tremor: 0, sx: 0, sy: 0, imps: [], calmo: calmo, l0: 0, l1: 0, lf: 1, mono: 0 };
      P.hit = function (ms) { if (!calmo) P.hs = Math.max(P.hs, ms); };
      P.lento = function (ms, f, atraso) { if (!calmo) { P.l0 = P.r + (atraso || 0); P.l1 = P.l0 + ms; P.lf = f; } };
      P.impacto = function (seq, fx, fy, extra) { let a = P.r; seq.forEach(function (s) { P.imps.push({ tipo: s[0], r0: a, r1: a + s[1], fx: fx, fy: fy, extra: extra, seed: (Math.random() * 1e6) | 0 }); a += s[1]; }); };
      let filtro = null;   // P.mono (0..1): o mundo perde a cor (opcional)
      function pintaTela() {
        const v = clamp(P.mono || 0);
        if (v > 0.01 && !filtro) { filtro = document.createElement('div'); Object.assign(filtro.style, { position: 'fixed', left: '0', top: '0', width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99998 }); document.body.appendChild(filtro); }
        if (!filtro) return;
        const f = v > 0.01 ? 'grayscale(' + v.toFixed(3) + ') contrast(' + (1 + 0.35 * v).toFixed(3) + ') brightness(' + (1 - 0.06 * v).toFixed(3) + ')' : 'none';
        if (f !== filtro._f) { filtro._f = f; filtro.style.backdropFilter = f; filtro.style.webkitBackdropFilter = f; }
      }
      evs.sort(function (a, b) { return a.t - b.t; });
      let pi = 0, ult = performance.now(), mb = 'normal';
      let acabou = false;
      function termina() { if (acabou) return; acabou = true; try { limpar(P); } catch (e) { console.error(e); } cv.remove(); if (filtro) filtro.remove(); resolve(); }
      function quadro(agora) {
        // Patch da arena: a série recomeçou (signal) ou os efeitos foram reduzidos (encerrar): limpa e sai; pausado congela o tempo.
        if (ctl && ((ctl.signal && ctl.signal.aborted) || (typeof ctl.encerrar === 'function' && ctl.encerrar()))) { termina(); return; }
        if (ctl && typeof ctl.pausado === 'function' && ctl.pausado()) { ult = agora; global.requestAnimationFrame(quadro); return; }
        const real = Math.min(0.05, Math.max(0, (agora - ult) / 1000)); ult = agora; P.r += real * 1000;
        // Patch da arena: trava de segurança. Se o tempo real passar muito do fim, encerra e a partida segue.
        if (P.r > FIM + 6000) { termina(); return; }
        let dt = real; if (P.hs > 0) { P.hs -= real * 1000; dt = 0; } else if (P.r >= P.l0 && P.r < P.l1) dt = real * lerp(P.lf, 1, ease((P.r - P.l0) / (P.l1 - P.l0)));
        P.dt = dt; P.t += dt * 1000;
        try { while (pi < evs.length && P.t >= evs[pi].t) evs[pi++].fn(P); } catch (e) { console.error(e); }
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
        P.tremor = Math.max(0, P.tremor - real * 34); P.sx = calmo ? 0 : rnd(-P.tremor, P.tremor); P.sy = calmo ? 0 : rnd(-P.tremor, P.tremor);
        const im = calmo ? null : P.imps.find(function (i) { return P.r >= i.r0 && P.r < i.r1; }); let m = 'normal';
        try {
          if (im) { m = im.tipo === 'inv' ? 'difference' : 'normal'; quadroImpacto(P, im); }
          else { g.save(); g.translate(P.sx, P.sy); desenhar(P); g.restore(); }
        } catch (e) { console.error(e); }
        if (m !== mb) { cv.style.mixBlendMode = m; mb = m; }
        try { pintaTela(); } catch (e) { /* sem backdrop-filter */ }
        if (P.t < FIM) global.requestAnimationFrame(quadro);
        else termina();
      }
      global.requestAnimationFrame(quadro);
    });
  }

  /* ═════════ O DADO DA VOADORA (D6 em 3D; as faces do stun têm pontos vermelhos) ═════════ */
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
      g.fillStyle = 'rgb(' + Math.round(250 * sh) + ',' + Math.round(244 * sh) + ',' + Math.round(228 * sh) + ')'; g.fill();
      g.lineWidth = Math.max(1.5, s * 0.075); g.strokeStyle = TINTA; g.stroke();
      const rp = h * (F.v === 1 ? 0.28 : 0.17);
      g.fillStyle = regraStun(F.v) ? VERMELHO : '#1d1626';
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
      g.save(); g.fillStyle = 'rgba(4,14,16,' + (0.3 * (1 - 0.6 * alto) * Math.min(1, p * 3)).toFixed(3) + ')'; g.beginPath(); g.ellipse(x, Z.y + dS * 0.58, dS * 0.55 * (1 - 0.45 * alto), dS * 0.14 * (1 - 0.45 * alto), 0, 0, PI2); g.fill(); g.restore();   // sombra no chão
      dado3d(g, x, y, dS * k, R, brilho, cor);
    };
    return D;
  }

  /* ═════════ SOM (chutes, baques, salto, vento, explosão e piu-piu) ═════════ */
  let ac, bus, ruido;
  function audio(vol) {
    const C = global.AudioContext || global.webkitAudioContext;
    if (!C) return null;
    if (!ac) {
      ac = new C(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.25;
      const mestre = ac.createGain(), lim = ac.createWaveShaper(), cl = new Float32Array(2048); mestre.gain.value = 0.85; for (let i = 0; i < 2048; i++) cl[i] = Math.tanh(1.5 * (i / 1023.5 - 1)); lim.curve = cl;
      bus = ac.createGain(); bus.connect(comp); comp.connect(mestre); mestre.connect(lim); lim.connect(ac.destination);
      const n = Math.floor(ac.sampleRate * 1.3), ir = ac.createBuffer(2, n, ac.sampleRate);   // eco de ginásio de treino
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
      const cv = ac.createConvolver(); cv.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.18; bus.connect(cv); cv.connect(wet); wet.connect(comp);
    }
    if (ac.state === 'suspended') { try { const p = ac.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) { /* aguardando um toque */ } }
    bus.gain.value = vol == null ? 0.8 : vol;
    return ac;
  }
  function env(g, t, atk, dur, vol) { atk = Math.max(0.001, Math.min(atk, dur * 0.9)); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  function bufRuido() { if (!ruido) { const n = (ac.sampleRate * 2) | 0; ruido = ac.createBuffer(1, n, ac.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; } return ruido; }
  function sopro(t, dur, f0, f1, q, vol, atk, tipo) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = bufRuido(); s.loop = true; f.type = tipo || 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, dur * (atk == null ? 0.3 : atk), dur, vol);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  function tom(t, tipo, f0, f1, dur, vol, lp, atk) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, atk || 0.005, dur, vol); o.connect(g);
    if (lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(lp[0], t); f.frequency.exponentialRampToValueAtTime(lp[1], t + dur); g.connect(f); f.connect(bus); } else g.connect(bus);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function crepita(t, dur, vol, freq) {   // estalos (poeira e lascas)
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = bufRuido(); s.loop = true; f.type = 'bandpass'; f.frequency.value = freq || 2400; f.Q.value = 0.7; g.gain.setValueAtTime(0.0001, t);
    for (let x = 0; x < dur; x += 0.022) g.gain.setValueAtTime(Math.max(0.0001, Math.pow(Math.random(), 2.4) * vol * (1 - x / dur * 0.6)), t + x);
    g.gain.setValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  function metal(t, f, vol, dur) { [1, 1.47, 2.09, 2.56, 3.73].forEach(function (m, i) { if (f * m < 14000) tom(t, i % 2 ? 'triangle' : 'sine', f * m, f * m * 0.985, (dur || 0.5) / (1 + i * 0.6), vol / (1 + i * 0.8)); }); }   // chapa de metal batendo
  function ruidoEm(s, dur) { s.buffer = bufRuido(); s.loop = true; return Math.random() * 1.5; }
  function passagem(t, dur, fa, fp, fb, q, vol, pk) {   // algo passando rápido pelo ar: o tom sobe até a passagem e cai logo depois (Doppler)
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), o = ruidoEm(s, dur);
    f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(fa, t); f.frequency.exponentialRampToValueAtTime(fp, t + dur * pk); f.frequency.exponentialRampToValueAtTime(fb, t + dur);
    env(g, t, dur * pk, dur, vol); s.connect(f); f.connect(g); g.connect(bus); s.start(t, o); s.stop(t + dur + 0.02);
  }
  function tinido(t, base, dur, vol) { [1, 2.756, 5.404, 8.933].forEach(function (m, i) { const f = base * m; if (f > 15000) return; const d = dur / (1 + i * 0.9), a = vol / (1 + i * 0.7); tom(t, 'sine', f, f, d, a); tom(t, 'sine', f * 1.004, f * 1.004, d, a * 0.6); }); }   // brilho metálico
  const Som = {
    olho(t) { tom(t, 'sine', 2400, 3100, 0.24, 0.05); tom(t + 0.05, 'sine', 3700, 3700, 0.25, 0.022); },
    faixa(t) { tom(t, 'sine', 170, 48, 0.2, 0.4); sopro(t, 0.14, 900, 3200, 0.9, 0.26, 0.05); tom(t + 0.01, 'square', 660, 660, 0.05, 0.03); },
    cutin(t) { [1760, 2640, 3520].forEach(function (f, i) { tom(t + i * 0.012, 'sine', f, f * 0.995, 0.5 / (i + 1), 0.06 / (i + 1)); }); sopro(t, 0.28, 1200, 6500, 0.8, 0.14, 0.25, 'highpass'); crepita(t + 0.25, 0.12, 0.12, 3200); },   // + estalo dos dedos
    lancaDado(t) { sopro(t, 0.2, 900, 2600, 1, 0.14, 0.2); },
    quica(t, i) { const v = 0.55 / (1 + (i || 0) * 0.7); sopro(t, 0.05, 1500, 900, 5, v * 0.6, 0.05); tom(t, 'sine', 580, 390, 0.07, v * 0.5); tom(t, 'triangle', 1250, 950, 0.03, v * 0.2); },
    stunSim(t) { [523.3, 659.3, 784, 1046.5].forEach(function (f, i) { tom(t + i * 0.07, 'square', f, f, 0.12, 0.035, [f * 4, f * 2]); tom(t + i * 0.07, 'sine', f * 2, f * 2, 0.2, 0.03); }); tinido(t + 0.28, 1568, 0.9, 0.04); },
    stunNao(t) { tom(t, 'triangle', 523.3, 523.3, 0.14, 0.1); tom(t + 0.15, 'triangle', 440, 440, 0.24, 0.1); },
    esquiva(t) { passagem(t, 0.16, 900, 3200, 1400, 2.2, 0.3, 0.45); tom(t, 'sine', 1300, 2000, 0.08, 0.03); },   // o alvo sai do caminho
    erro(t) { tom(t, 'sine', 120, 50, 0.16, 0.3); sopro(t, 0.22, 900, 180, 0.9, 0.24, 0.05, 'lowpass'); crepita(t + 0.01, 0.12, 0.12, 1800); tom(t + 0.24, 'triangle', 392, 370, 0.15, 0.07); tom(t + 0.42, 'triangle', 330, 247, 0.38, 0.07); },   // o pé no chão vazio e o “uó-uó”
    agacha(t) { sopro(t, 0.12, 300, 160, 1, 0.12, 0.3, 'lowpass'); },
    dash(t) { passagem(t, 0.14, 700, 3400, 1100, 2.5, 0.42, 0.55); tom(t, 'sine', 130, 50, 0.14, 0.18); },
    chute(t, i) { const v = 1 + (i || 0) * 0.08; passagem(t, 0.09, 800 * v, 3600 * v, 1300 * v, 2.2, 0.32, 0.6); tom(t + 0.05, 'sine', 160 * v, 55, 0.13, 0.42); sopro(t + 0.05, 0.07, 1100, 220, 0.9, 0.34, 0.05, 'lowpass'); sopro(t + 0.05, 0.006, 5000, 5000, 0.7, 0.18, 0.2, 'highpass'); },
    pow(t) { passagem(t, 0.11, 600, 3000, 900, 2, 0.4, 0.6); tom(t + 0.06, 'sine', 125, 38, 0.32, 0.7); sopro(t + 0.06, 0.24, 1400, 150, 0.8, 0.46, 0.04, 'lowpass'); crepita(t + 0.07, 0.14, 0.2, 2200); },
    salto(t) { tom(t, 'triangle', 190, 620, 0.18, 0.1); passagem(t + 0.02, 0.36, 400, 2600, 1800, 1.4, 0.34, 0.75); sopro(t, 0.1, 400, 200, 1, 0.16, 0.2, 'lowpass'); },
    ar(t, d) { sopro(t, d, 520, 760, 1.2, 0.08, 0.4); tinido(t + 0.02, 2093, 0.6, 0.03); },
    mergulho(t) { passagem(t, 0.22, 2600, 1200, 320, 1.2, 0.48, 0.35); tom(t, 'sawtooth', 420, 110, 0.22, 0.05, [2400, 600]); sopro(t, 0.22, 200, 600, 0.7, 0.2, 0.6, 'lowpass'); },
    boom(t) { tom(t, 'sine', 92, 26, 1.1, 0.8); tom(t, 'sine', 55, 28, 1.3, 0.38); sopro(t, 0.9, 3200, 110, 0.7, 0.56, 0.02, 'lowpass'); crepita(t + 0.02, 0.5, 0.36, 2000); sopro(t, 0.05, 6000, 2500, 0.8, 0.3, 0.05, 'highpass'); for (let i = 0; i < 5; i++) { const d = rnd(0.08, 0.6); sopro(t + d, 0.04, 1800, 700, 2, rnd(0.08, 0.14), 0.1); } },
    tonto(t) { for (let i = 0; i < 4; i++) { const d = i * 0.17; tom(t + d, 'sine', 2600, 3300, 0.07, 0.045); tom(t + d + 0.08, 'sine', 3200, 2400, 0.08, 0.035); } tom(t, 'triangle', 330, 170, 0.6, 0.1); },   // piu-piu
    carimbo(t) { tom(t, 'sine', 110, 45, 0.22, 0.4); sopro(t, 0.1, 800, 200, 0.8, 0.22, 0.05, 'lowpass'); },
    flip(t) { passagem(t, 0.3, 500, 2400, 700, 1.6, 0.3, 0.5); },
    pouso(t) { tom(t, 'sine', 140, 60, 0.12, 0.3); sopro(t, 0.12, 900, 200, 1, 0.2, 0.05, 'lowpass'); },
    turno(t) { tom(t, 'square', 1320, 1320, 0.05, 0.03); tom(t + 0.05, 'sine', 2600, 1900, 0.12, 0.04); },
    livre(t) { [784, 988, 1175, 1568].forEach(function (f, i) { tom(t + i * 0.05, 'triangle', f, f, 0.18, 0.06); }); sopro(t, 0.3, 300, 900, 4, 0.08, 0.3); },
    marca(t) { tom(t, 'sine', 900, 1500, 0.14, 0.05); tom(t + 0.08, 'sine', 1500, 1200, 0.18, 0.04); }
  };
  function sonoriza(op) { return function (nome, a) { if (!op.som || !audio(op.volume)) return; try { Som[nome](ac.currentTime + 0.01, a); } catch (e) { console.error(e); } }; }

  /* ═════════ REGRAS ═════════ */
  function regra() { return (Efeitos.stally && Efeitos.stally.regra) || {}; }
  function regraStun(n) { const r = regra().atordoa || [1, 2]; return r.indexOf(Math.round(n)) >= 0; }
  function textoStun() { const r = (regra().atordoa || [1, 2]).slice().sort(); return r.length > 1 ? r.slice(0, -1).join(', ') + ' OU ' + r[r.length - 1] : String(r[0]); }
  const turnosPadrao = () => regra().turnos || 3, base = () => regra().base != null ? regra().base : 90, bonus = () => regra().bonus != null ? regra().bonus : 80;

  /* ═════════ STUN: AS ESTRELINHAS NA CARTA (persistente) ═════════ */
  const estados = new WeakMap(), WB = 300;
  const SELO = '<svg viewBox="-50 -50 100 100" width="100%" height="100%" overflow="visible" style="position:absolute;inset:0"><circle r="44" fill="' + TINTA + '" stroke="#fff" stroke-width="5"/>' +
    '<path d="M30 -44 l4 8 8.5 1.2 -6.2 5.8 1.6 8.4 -7.9 -4 -7.9 4 1.6 -8.4 -6.2 -5.8 8.5 -1.2z" fill="' + AMARELO + '" stroke="' + TINTA + '" stroke-width="3"/></svg>';
  function contornoExterno(img, W, H) {   // pontos da borda de fora da arte (com a direção "para fora")
    const out = [], s = tela(W, H), gs = s.getContext('2d'); if (img) gs.drawImage(img, 0, 0, W, H);
    try {
      const p = gs.getImageData(0, 0, W, H).data, Q = 3, gw = Math.ceil(W / Q), gh = Math.ceil(H / Q), cheio = new Uint8Array(gw * gh), fora = new Uint8Array(gw * gh), fila = [];
      for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) cheio[gy * gw + gx] = p[((gy * Q) * W + gx * Q) * 4 + 3] > 150 ? 1 : 0;
      const marca = (gx, gy) => { if (gx < 0 || gy < 0 || gx >= gw || gy >= gh) return; const i = gy * gw + gx; if (cheio[i] || fora[i]) return; fora[i] = 1; fila.push(i); };
      for (let gx = 0; gx < gw; gx++) { marca(gx, 0); marca(gx, gh - 1); } for (let gy = 0; gy < gh; gy++) { marca(0, gy); marca(gw - 1, gy); }
      for (let k = 0; k < fila.length; k++) { const i = fila[k], gx = i % gw, gy = (i / gw) | 0; marca(gx + 1, gy); marca(gx - 1, gy); marca(gx, gy + 1); marca(gx, gy - 1); }
      const vazio = (gx, gy) => gx < 0 || gy < 0 || gx >= gw || gy >= gh || fora[gy * gw + gx] === 1;
      for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
        if (!cheio[gy * gw + gx] || (!vazio(gx + 1, gy) && !vazio(gx - 1, gy) && !vazio(gx, gy + 1) && !vazio(gx, gy - 1))) continue;
        let nx = 0, ny = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (vazio(gx + dx, gy + dy)) { nx += dx; ny += dy; }
        const l = Math.hypot(nx, ny); if (l > 0.01) out.push({ x: gx * Q, y: gy * Q, nx: nx / l, ny: ny / l });
      }
    } catch (e) { /* imagem de outra origem */ }
    if (out.length < 20) { const V = [[W / 2, 0], [W, H * 0.1], [W, H * 0.9], [W / 2, H], [0, H * 0.9], [0, H * 0.1]]; for (let i = 0; i < 6; i++) { const a = V[i], b = V[(i + 1) % 6], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); for (let q = 0; q < l; q += 4) out.push({ x: a[0] + dx * q / l, y: a[1] + dy * q / l, nx: dy / l, ny: -dx / l }); } }
    return { pts: out, sil: s };
  }
  function ligarStun(card, n, op) {
    let E = estados.get(card);
    if (E && !E.saindo) { const antes = E.n; E.n = n; atualizaSelo(E, antes !== n); return E.pronto; }
    if (E) pararStun(E);
    const img = arteDe(card).img;
    E = { card: card, img: img, n: n, vis: 0, saindo: false, ult: 0, t0: 0, voando: [], calmo: op && op.calmo != null ? !!op.calmo : calmoSistema };
    estados.set(card, E);
    E.pronto = new Promise(function (resolve) {
      const montar = function () {
        if (E.parou) return resolve(E);
        const rc = card.getBoundingClientRect(), W = WB, H = Math.round(WB * (rc.width > 4 ? rc.height / rc.width : (img ? img.naturalHeight / img.naturalWidth : 1.67))), mx = Math.round(W * 0.16), mt = Math.round(H * 0.12), mb = 4;
        Object.assign(E, { W: W, H: H, ox: mx, oy: mt, bb: caixaArte(img) });
        E.cv = tela(W + 2 * mx, H + mt + mb); E.g = E.cv.getContext('2d');
        if (global.getComputedStyle(card).position === 'static') card.style.position = 'relative';
        Object.assign(E.cv.style, { position: 'absolute', left: -mx / W * 100 + '%', top: -mt / H * 100 + '%', width: E.cv.width / W * 100 + '%', height: E.cv.height / H * 100 + '%', pointerEvents: 'none', zIndex: 3 });
        card.appendChild(E.cv);
        E.sil = contornoExterno(img, W, H).sil;
        const b = document.createElement('div'); b.innerHTML = SELO + '<span></span>';
        Object.assign(b.style, { position: 'absolute', left: '-7%', top: '3%', width: '27%', aspectRatio: '1', zIndex: 4, pointerEvents: 'none', filter: 'drop-shadow(0 0 5px rgba(' + SOL + ',.9))' });
        const sp = b.querySelector('span'); Object.assign(sp.style, { position: 'absolute', left: '50%', top: '54%', transform: 'translate(-50%,-50%)', font: '400 1em ' + FONTE, color: '#fff', textShadow: '-2px -2px 0 ' + TINTA + ',2px -2px 0 ' + TINTA + ',-2px 2px 0 ' + TINTA + ',2px 2px 0 ' + TINTA, lineHeight: '1' });
        card.appendChild(b); E.badge = b; E.num = sp;
        const ajusta = () => { const w = b.getBoundingClientRect().width; sp.style.fontSize = Math.max(11, w * 0.62) + 'px'; }; ajusta(); E.ajusta = ajusta;
        atualizaSelo(E, false);
        try { b.animate([{ transform: 'scale(.2) rotate(-60deg)' }, { transform: 'scale(1.3) rotate(8deg)', offset: 0.6 }, { transform: 'scale(1) rotate(0deg)' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.3,1)' }); } catch (e) { /* sem animação */ }
        requestAnimationFrame(function (tt) { E.ult = tt; E.t0 = tt; quadroStun(E, tt); });
        resolve(E);
      };
      if (!img || (img.complete && img.naturalWidth)) montar(); else img.addEventListener('load', montar, { once: true });
    });
    return E.pronto;
  }
  function atualizaSelo(E, pulsa) {
    if (!E.num) return; E.num.textContent = String(Math.max(0, E.n)); E.badge.setAttribute('aria-label', 'Atordoado: ' + E.n + ' turno(s)'); if (E.ajusta) E.ajusta();
    if (pulsa) try { E.num.animate([{ transform: 'translate(-50%,-50%) scale(1.8)', color: AMARELO }, { transform: 'translate(-50%,-50%) scale(1)', color: '#fff' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.3,1)' }); } catch (e) { /* sem animação */ }
  }
  function pararStun(E) { E.parou = true; if (E.cv) E.cv.remove(); if (E.badge) E.badge.remove(); if (estados.get(E.card) === E) estados.delete(E.card); }
  function desligarStun(card, agora) { const E = estados.get(card); if (!E) return; if (agora) { pararStun(E); return; } E.saindo = true; E.n = 0; if (E.badge) try { E.badge.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(1.5)' }], { duration: 320, fill: 'forwards' }); } catch (e) {} }
  function quadroStun(E, t) {
    if (E.parou) return;
    requestAnimationFrame(function (tt) { quadroStun(E, tt); });
    const dt0 = (t - E.ult) / 1000; if (dt0 < 0.028) return;   // ~30 quadros por segundo
    const dt = Math.min(0.05, dt0); E.ult = t;
    if (!E.card.isConnected) { E.fora = (E.fora || 0) + dt; if (E.fora > 5) pararStun(E); return; }
    E.fora = 0;
    E.vis += ((E.saindo ? 0 : 1) - E.vis) * Math.min(1, dt * (E.saindo ? 6 : 4));
    if (E.saindo && E.vis < 0.02 && !E.voando.length) { pararStun(E); return; }
    const g = E.g, v = E.vis, s = (t - E.t0) / 1000, bb = E.bb, fw = E.W * (bb.x1 - bb.x0), fh = E.H * (bb.y1 - bb.y0), fx0 = E.ox + E.W * bb.x0, fy0 = E.oy + E.H * bb.y0;
    g.clearRect(0, 0, E.cv.width, E.cv.height);
    const cx = fx0 + fw * 0.5, cy = fy0 + fh * 0.1, rx = fw * 0.38, ry = fw * 0.095, ph = s * (E.calmo ? 1.2 : 2.6), n = Math.max(2, Math.min(5, E.n + 1)), sz = fw * 0.07;
    tontura(g, cx, cy, rx, ry, ph, n, sz, v, 'atras');
    g.globalCompositeOperation = 'destination-out'; g.drawImage(E.sil, E.ox, E.oy); g.globalCompositeOperation = 'source-over';   // o que passa atrás some atrás da carta
    tontura(g, cx, cy, rx, ry, ph, n, sz, v, 'frente');
    for (let i = E.voando.length - 1; i >= 0; i--) {   // a estrelinha que vai embora a cada turno
      const f = E.voando[i], u = (t - f.t0) / 900; if (u >= 1) { E.voando.splice(i, 1); continue; }
      const x = cx + f.dx * fw * 0.5 * easeOut(u), y = cy - fw * 0.5 * easeOut(u) + fw * 0.35 * u * u;
      g.globalAlpha = 1 - ease(clamp((u - 0.5) / 0.5)); estrela5(g, x, y, sz * (1.3 + 0.4 * Math.sin(u * 9)), u * 9, f.livre ? LIMA : AMARELO);
      if (f.livre && u < 0.6) { g.globalAlpha = 1 - u / 0.6; for (let k = 0; k < 6; k++) { const an = k * PI2 / 6 + u * 3, d = fw * 0.12 + fw * 0.4 * u; faisca4(g, cx + Math.cos(an) * d, cy + fh * 0.18 + Math.sin(an) * d * 0.6, sz * 0.8, k % 2 ? '#fff' : LIMA, an); } }
      g.globalAlpha = 1;
    }
  }
  function passaTurnoStun(card, som) {
    const E = estados.get(card); if (!E || E.saindo) return Promise.resolve(0);
    return E.pronto.then(function () {
      E.n = Math.max(0, E.n - 1); E.voando.push({ t0: performance.now(), dx: Math.random() < 0.5 ? -1 : 1, livre: E.n === 0 });
      som(E.n === 0 ? 'livre' : 'turno'); atualizaSelo(E, true);
      if (E.n === 0) { E.saindo = true; if (E.badge) try { E.badge.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(1.5)' }], { duration: 420, delay: 250, fill: 'forwards' }); } catch (e) {} }
      return new Promise(r => setTimeout(() => r(E.n), 450));
    });
  }

  /* ═════════ CENAS ═════════ */
  function fantasmaDe(img, w, h, c1, c2) {   // a carta tingida, para os rastros de velocidade
    if (!img || !img.naturalWidth) return null;
    const f = tela(w * 1.4, h * 1.4), g = f.getContext('2d');
    try { g.drawImage(img, 0, 0, f.width, f.height); g.globalCompositeOperation = 'source-atop'; const gr = g.createLinearGradient(0, 0, f.width, f.height); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.globalAlpha = 0.7; g.fillStyle = gr; g.fillRect(0, 0, f.width, f.height); } catch (e) { return null; }
    return f;
  }
  const ext = (r, ux, uy) => Math.abs(ux) * r.width / 2 + Math.abs(uy) * r.height / 2;
  function desenhaFantasma(g, f, x, y, w, h, rot, sc, a) { if (!f || a <= 0.01) return; g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(rot); g.scale(sc, sc); g.drawImage(f, -w / 2, -h / 2, w, h); g.restore(); }

  /* CHUTE: corrida e combo de três chutes (o ataque normal) */
  function chute(st, alvo, op, calmo) {
    const W = global.innerWidth, H = global.innerHeight, rS = caixaTela(st), rT = caixaTela(alvo), CS = centro(rS), CT = centro(rT), e = escDe(rS), et = escDe(rT);
    const dx = CT.x - CS.x, dy = CT.y - CS.y, dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl, lado = ux >= 0 ? 1 : -1, af = Math.atan2(uy, ux);
    const para = Math.max(0, dl - (ext(rT, ux, uy) + ext(rS, ux, uy)) * 0.78), D = { x: ux * para, y: uy * para };
    const som = sonoriza(op), sS = guarda(st), sT = guarda(alvo), fS = filtroBase(st), fT = filtroBase(alvo), tr0 = st.style.transition, rEl = st.getBoundingClientRect(), img = arteDe(st).img;
    st.style.transition = 'none';
    const fan = fantasmaDe(img, rEl.width, rEl.height, LIMA, VERDE);
    const C = { x: CT.x - ux * ext(rT, ux, uy) * 0.25, y: CT.y - uy * ext(rT, ux, uy) * 0.25 };   // onde os chutes acertam
    const R = Math.max(rT.width * 0.8, 70), Hc = { x: C.x - ux * R, y: C.y - uy * R };   // o centro dos arcos (o quadril dela), para o arco passar bem no alvo
    const dano = op.dano === undefined ? base() : op.dano, titulo = op.titulo === false ? null : (op.titulo === true || op.titulo == null ? 'CHUTE!' : String(op.titulo));
    const tDash = 300, dDash = 130, K = [{ t: 470, a0: af + 1.0 * lado, a1: af - 0.55 * lado }, { t: 610, a0: af - 0.95 * lado, a1: af + 0.6 * lado }, { t: 790, a0: af + 1.3 * lado, a1: af - 1.15 * lado, forte: true }];
    const dK = 90, tVolta = 1060, dVolta = 340, FIM = 1750;
    const fh = clamp(Math.min(W, H) * 0.085, 40, 64), fw = Math.min(W - 24, fh * 7.6), fy = clamp(Math.min(rS.top, rT.top) - fh * 0.85, fh * 0.75 + 6, H - fh), fx = (CS.x + CT.x) / 2;
    const PT = [], AN = [], OL = pontoArte(st, ARTE.olho);
    let tK = [], letras = [], numT = null, flash = 0, jit = null;
    const ev = [
      { t: 40, fn: function () { som('olho'); } },
      { t: 90, fn: function () { if (titulo) som('faixa'); } },
      { t: 160, fn: function () { som('agacha'); } },
      { t: tDash, fn: function () { som('dash'); poeira(PT, CS.x, rS.bottom - 6 * e, 5, e, rS.width * 0.5); } },
      { t: tVolta, fn: function () { som('flip'); } },
      { t: tVolta + dVolta, fn: function () { som('pouso'); poeira(PT, CS.x, rS.bottom - 4 * e, 6, e, rS.width * 0.6); } }
    ];
    K.forEach(function (k, i) {
      ev.push({ t: k.t, fn: function () { som(k.forte ? 'pow' : 'chute', i); } });
      ev.push({ t: k.t + dK * 0.6, fn: function (P) {
        tK[i] = P.t; jit = { t: P.t, x: Math.cos(k.a1) * 0.6 + ux * 0.8, y: Math.sin(k.a1) * 0.6 + uy * 0.8, f: k.forte ? 1 : 0.5 }; flash = k.forte ? 1 : 0.5;
        const px = C.x + rnd(-0.12, 0.12) * rT.width, py = C.y + rnd(-0.12, 0.12) * rT.height;
        k.px = px; k.py = py; faiscas(PT, px, py, k.forte ? 16 : 8, et); if (k.forte) { estrelinhas(PT, px, py, 6, et); }
        AN.push({ t0: P.t, x: px, y: py, r0: 10 * et, r1: (k.forte ? 170 : 80) * et, cor: k.forte ? AMARELO : '#ffffff', w: (k.forte ? 7 : 4) * et, dur: k.forte ? 460 : 300 });
        letras[i] = letrasDe(P.g, k.forte ? 'POW!' : 'PÁ!', clamp((k.forte ? 66 : 40) * et, 26, 96), 3 + i);
        if (k.forte) { P.hit(110); P.impacto([['pos', 40], ['neg', 34]], px, py, function (g, tinta) { g.fillStyle = tinta; estrelaDentada(g, px, py, 150 * et, 12, 0.2, 5, 0.38); g.fill(); }); P.lento(380, 0.3, 110); P.tremor = 11; if (dano != null && dano !== false) numT = { t0: P.t + 80, txt: '−' + dano }; if (op.onImpacto) { try { op.onImpacto({ dano: dano }); } catch (x) { console.error(x); } } }
        else { P.hit(45); P.tremor = Math.max(P.tremor, 4); }
      } });
    });
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 380)) / 380));
      flash = Math.max(0, flash - dt * 4);
      /* a Stally: agacha, corre, chuta (balançando a cada golpe) e volta num pulo */
      const prep = t < tDash ? ease(clamp((t - 120) / 180)) : 0, up = t < tDash ? 0 : t < tDash + dDash ? ease((t - tDash) / dDash) : t < tVolta ? 1 : 1 - ease(clamp((t - tVolta) / dVolta));
      const pulo = t > tVolta ? Math.sin(Math.PI * clamp((t - tVolta) / dVolta)) * rS.height * 0.28 : 0;
      let gir = 0; K.forEach(function (k, i) { if (tK[i] != null) gir += (k.forte ? 14 : 7) * lado * forma(t - tK[i], 15, 120) * (i % 2 ? -1 : 1); });
      st.style.translate = (D.x * up - ux * 10 * prep * e).toFixed(1) + 'px ' + (D.y * up - uy * 10 * prep * e - pulo + 5 * prep * e).toFixed(1) + 'px';
      st.style.rotate = ((t >= tDash && t < tVolta ? 8 * lado : 0) + gir).toFixed(2) + 'deg';
      st.style.scale = String(1 - 0.04 * prep + 0.04 * (up > 0 && up < 1 ? 1 : 0));
      st.style.zIndex = up > 0 ? '7' : '';
      st.style.filter = fS + (up > 0 || prep > 0 ? 'drop-shadow(0 0 ' + (12 * Math.max(prep, up > 0 ? 1 : 0)).toFixed(1) + 'px rgba(220,255,158,.9))' : '');
      /* o alvo: tranco em cada chute, voa um pouco no último */
      if (jit) { const f = forma(t - jit.t, 20, jit.f > 0.8 ? 300 : 110), d = (jit.f > 0.8 ? 30 : 9) * et * f; alvo.style.translate = (jit.x * d + (calmo ? 0 : rnd(-2, 2) * f)).toFixed(1) + 'px ' + (jit.y * d).toFixed(1) + 'px'; alvo.style.rotate = (lado * (jit.f > 0.8 ? 9 : 3) * f).toFixed(2) + 'deg'; alvo.style.filter = fT + (f > 0.05 ? 'brightness(' + (1 + 0.9 * f).toFixed(2) + ')' : ''); alvo.style.zIndex = '6'; }
      escurecer(g, P.W, P.H, 0.5 * ease(clamp(t / 240)) * sai, [{ x: CS.x + D.x * up, y: CS.y + D.y * up - pulo, rx: rS.width * 0.95, ry: rS.height * 0.82 }, { x: CT.x, y: CT.y, rx: rT.width * 0.95, ry: rT.height * 0.82 }]);
      vinheta(g, P.W, P.H, (0.3 * ease(clamp(t / 400)) + (tK[2] != null ? 0.6 * forma(t - tK[2], 30, 420) : 0)) * sai);
      if (t > 40 && t < 600) kira(g, OL.x, OL.y, rS.width * 0.08 * Math.sin(Math.PI * clamp((t - 40) / 520)), 1, t / 300, '120,220,255');
      aneis(g, AN, t);
      if (titulo) faixa(g, P.W, fx, fy, fw, fh, titulo, dano != null && dano !== false ? 'ATK ' + dano : 'KICK', (t - 90) / 160, (t - 760) / 200, ['#efffc8', VERDE, '#14453a']);
      /* corrida: rastro verde-limão */
      if (t > tDash - 10 && t < tDash + dDash + 220) {
        const s = t - tDash, a = 1 - ease(clamp((s - dDash) / 220)), p = Math.min(1, up);
        if (fan) for (let i = 1; i <= 4; i++) { const ui = p - i * 0.2; if (ui <= 0) break; desenhaFantasma(g, fan, CS.x + D.x * ui, CS.y + D.y * ui, rEl.width, rEl.height, 8 * lado * Math.PI / 180, 1, a * 0.45 * (1 - i / 5)); }
        if (!calmo && s < dDash + 100) { g.globalAlpha = 0.3 * a; linhasParalelas(g, ux, uy, P.W, P.H, 24, '#ffffff', 3, s / 30); g.globalAlpha = 1; }
      }
      /* os arcos dos chutes */
      K.forEach(function (k, i) {
        const s = t - k.t; if (s < 0 || s > 520) return;
        const u = s / dK, a = s < dK ? 1 : 1 - ease(clamp((s - dK) / 260));
        arcoChute(g, Hc.x, Hc.y, R, k.a0, k.a1, u < 1 ? u : 1, (k.forte ? 42 : 28) * et, a, k.forte);
        if (tK[i] != null && t - tK[i] < 200) { const sb = t - tK[i], kk = sb < 60 ? lerp(0.3, 1.1, sb / 60) : lerp(1.1, 0.85, (sb - 60) / 140); impactoEstrela(g, k.px, k.py, (k.forte ? 110 : 52) * et * kk, sb, k.forte ? AMARELO : '#ffffff'); }
      });
      if (flash > 0.01 && tK.length) { const k = K[tK.length - 1]; if (k.px != null) brilho(g, k.px, k.py, 130 * et, flash, LUZ); }
      passoPt(PT, dt); desenharPt(g, PT);
      K.forEach(function (k, i) { if (tK[i] == null) return; const vx = k.forte ? CT.x : CT.x + (i ? 1 : -1) * rT.width * 0.42, vy = k.forte ? Math.max(60, rT.top - 18 * et) : rT.top + rT.height * (0.18 + 0.2 * i); desenharLetras(g, P, letras[i], vx, vy, t - tK[i], clamp((k.forte ? 66 : 40) * et, 26, 96), 2.5 * et, '#ffffff', k.forte ? AMARELO : LIMA, k.forte ? '#a3490b' : '#1f7a6a', k.forte ? 700 : 380); });
      if (numT) numero(g, P, numT.txt, CT.x + lado * rT.width * 0.32, CT.y - rT.height * 0.12, t - numT.t0, clamp(46 * et, 30, 70));
    }
    function limpar() { devolve(sS); devolve(sT); st.style.transition = tr0; }
    return rodar(FIM, ev, desenhar, limpar, calmo, op).then(function () { return { dano: dano }; });
  }

  /* VOADORA: dado, salto até o alto, mergulho de cometa, impacto e, no 1 ou 2, stun por 3 turnos */
  function voadora(st, alvo, op, calmo) {
    const W = global.innerWidth, H = global.innerHeight, rS = caixaTela(st), rT = caixaTela(alvo), CS = centro(rS), CT = centro(rT), e = escDe(rS), et = escDe(rT);
    const valor = op.resultado >= 1 && op.resultado <= 6 ? Math.round(op.resultado) : 1 + Math.floor(Math.random() * 6), atordoa = regraStun(valor), erra = !atordoa, turnos = op.turnos || turnosPadrao();   // só acerta no 1 ou 2 (e atordoa); de 3 a 6 ela erra: sem dano nem stun
    const dano = op.dano === undefined ? base() + bonus() : op.dano;
    const som = sonoriza(op), sS = guarda(st), sT = guarda(alvo), fS = filtroBase(st), fT = filtroBase(alvo), tr0 = st.style.transition, rEl = st.getBoundingClientRect(), img = arteDe(st).img;
    st.style.transition = 'none';
    const fan = fantasmaDe(img, rEl.width, rEl.height, '#fff6c2', VERDE);
    const lado = CT.x >= CS.x ? 1 : -1, SC = 1.2;
    /* o alto do salto: acima do alvo se couber; senão, de lado, para o mergulho vir na diagonal */
    const mY = rS.height * SC * 0.5 + 10, mX = rS.width * SC * 0.5 + 10;
    let A = { x: clamp(lerp(CS.x, CT.x, 0.55), mX, W - mX), y: clamp(CT.y - rT.height * 1.0, mY, H - mY) };
    if (CT.y - A.y < rT.height * 0.55) { const s = CT.x < W / 2 ? 1 : -1; A = { x: clamp(CT.x + s * (rT.width * 1.25 + rS.width * 0.3), mX, W - mX), y: clamp(Math.min(CT.y - rT.height * 0.3, CS.y - rS.height * 0.4), mY, H - mY) }; }
    const ddx = CT.x - A.x, ddy = CT.y - A.y, ddl = Math.hypot(ddx, ddy) || 1, vx = ddx / ddl, vy = ddy / ddl, ladoM = vx >= 0 ? 1 : -1;
    const kI = erra ? 0.12 : 0.42, I = { x: CT.x - vx * (ext(rT, vx, vy) + ext(rS, vx, vy)) * kI, y: CT.y - vy * (ext(rT, vx, vy) + ext(rS, vx, vy)) * kI }, C = { x: CT.x - vx * ext(rT, vx, vy) * 0.3, y: CT.y - vy * ext(rT, vx, vy) * 0.3 };   // onde ela para · onde o pé acerta
    const DA = { x: A.x - CS.x, y: A.y - CS.y }, DI = { x: I.x - CS.x, y: I.y - CS.y };
    const usaDado = op.dado !== false, usaCut = op.cutin !== false && !calmo && !!img, titulo = op.titulo === false ? null : (op.titulo === true || op.titulo == null ? 'VOADORA' : String(op.titulo));
    const tLanca = usaDado ? 260 : 120, tPousa = usaDado ? tLanca + 820 : 140, tCut = tPousa + 200, dCut = 640;
    const tAgacha = usaCut ? tCut + dCut - 160 : tPousa + 180, tSalto = tAgacha + 190, dSalto = 380, tApex = tSalto + dSalto, dApex = calmo ? 160 : 280, tMerg = tApex + dApex, dMerg = 170, tImp = tMerg + dMerg;
    const tRebote = tImp + 280, dRebote = 560, tStun = tImp + 470, FIM = atordoa ? tImp + 1900 : tImp + 1350;
    /* no erro (3 a 6): o alvo sai do caminho no último instante, para o lado (perpendicular ao mergulho) onde houver mais espaço, e depois volta */
    const EQ = (function () {
      if (!erra) return { x: 0, y: 0 };
      const nx = -vy, ny = vx, d = (ext(rT, nx, ny) + ext(rS, nx, ny)) * 0.62, mx = W / 2 - CT.x, my = H / 2 - CT.y, ml = Math.hypot(mx, my) || 1;
      const nota = s => { const ox = nx * d * s, oy = ny * d * s; return (Math.max(0, -(rT.left + ox)) + Math.max(0, rT.right + ox - W) + Math.max(0, -(rT.top + oy)) + Math.max(0, rT.bottom + oy - H)) * 1000 - (nx * s * mx + ny * s * my) / ml; };
      const s = nota(1) <= nota(-1) ? 1 : -1; return { x: nx * d * s, y: ny * d * s };
    })();
    const tEsq = tMerg - 60, dEsq = 140, tVoltaE = tImp + 480, dVoltaE = 340, rElT = alvo.getBoundingClientRect(), CTe = centro(rElT), fanT = erra ? fantasmaDe(arteDe(alvo).img, rElT.width, rElT.height, '#ffffff', CEU) : null;
    function esquiva(t) {   // deslocamento, giro e brilho do alvo durante a esquiva (null quando não há esquiva)
      if (!erra || t < tEsq) return null;
      const u = t < tEsq + dEsq ? easeOut((t - tEsq) / dEsq) : t < tVoltaE ? 1 : 1 - ease(clamp((t - tVoltaE) / dVoltaE)), hop = Math.sin(Math.PI * clamp((t - tEsq) / (dEsq * 1.6))) * rT.height * 0.06;
      return { x: EQ.x * u, y: EQ.y * u - hop, r: (EQ.x >= 0 ? 1 : -1) * 9 * u, br: t < tImp + 200 ? u : u * (1 - clamp((t - tImp - 200) / 200)) };
    }
    const fh = clamp(Math.min(W, H) * 0.085, 40, 64), fw = Math.min(W - 24, fh * 7.6), fy = clamp(Math.min(rS.top, rT.top) - fh * 0.85, fh * 0.75 + 6, H - fh), fx = (CS.x + CT.x) / 2;
    const bh = clamp(Math.min(W, H) * 0.24, 86, 200), by = clamp((CS.y + CT.y) / 2, bh * 0.62 + 6, H - bh * 0.62 - 6);
    const dS = clamp(rS.width * 0.32, 32, 84), ladoZ = CS.x < W / 2 ? 1 : -1, zx0 = CS.x + ladoZ * (rS.width * 0.5 + dS * 1.35);
    const Z = { x: clamp(zx0 >= dS * 1.3 && zx0 <= W - dS * 1.3 ? zx0 : CS.x - ladoZ * (rS.width * 0.5 + dS * 1.35), dS * 1.3, W - dS * 1.3), y: clamp(CS.y + rS.height * 0.1, dS * 1.6 + 60, H - dS * 2) };
    const PT = [], AN = [], OL = pontoArte(st, ARTE.olho), SR = pontoArte(st, ARTE.sorriso);
    let tDado = null, tI = null, tSt = null, lV = null, lB = null, numT = null, flash = 0, tE = null, tQ = null, lE = null;
    const dado = usaDado ? criaDado({ x: CS.x, y: CS.y - rS.height * 0.1 }, Z, dS, valor, tLanca, tPousa - tLanca, function (nome, i) { som('quica', i); }) : null;
    const pose = 22 * ladoM, poseM = 30 * ladoM;   // inclinação da carta no ar e no mergulho
    const extra = (g, tinta) => { g.fillStyle = tinta; estrelaDentada(g, C.x, C.y, 190 * et, 14, 0.2, 5, 0.36); g.fill(); };
    const ev = [
      { t: 40, fn: function () { som('olho'); } },
      { t: 90, fn: function () { if (titulo) som('faixa'); } },
      { t: tCut, fn: function () { if (usaCut) som('cutin'); } },
      { t: tAgacha, fn: function () { som('agacha'); } },
      { t: tSalto, fn: function (P) { som('salto'); poeira(PT, CS.x, rS.bottom - 6 * e, 8, e, rS.width * 0.7); AN.push({ t0: P.t, x: CS.x, y: rS.bottom - 8 * e, r0: 10 * e, r1: 110 * e, cor: '#ffffff', w: 4 * e, dur: 360 }); lV = letrasDe(P.g, 'VOADORAAA!', 10, 21); } },
      { t: tApex - 40, fn: function () { som('ar', (dApex + 80) / 1000); } },
      { t: tMerg, fn: function () { som('mergulho'); } },
      { t: tImp, fn: function (P) {
        if (erra) {   // errou: o pé acha só o chão; sem dano, sem estrela de impacto e sem stun
          tE = P.t; som('erro'); P.hit(40); P.tremor = 5; const py = I.y + rS.height * 0.4;
          poeira(PT, I.x, py, 10, e, rS.width * 0.9); AN.push({ t0: P.t, x: I.x, y: py, r0: 10 * e, r1: 140 * e, cor: '#ffffff', w: 4 * e, dur: 400, fino: true });
          if (op.onErro) { try { op.onErro({ resultado: valor }); } catch (x) { console.error(x); } }
          return;
        }
        tI = P.t; som('boom'); flash = 1;
        P.hit(160); P.impacto([['pos', 50], ['neg', 44], ['inv', 38]], C.x, C.y, extra); P.lento(640, 0.25, 160); P.tremor = 20;
        AN.push({ t0: P.t, x: C.x, y: C.y, r0: 20 * et, r1: 260 * et, cor: AMARELO, w: 9 * et, dur: 560 }, { t0: P.t + 70, x: C.x, y: C.y, r0: 20 * et, r1: 340 * et, cor: '#ffffff', w: 6 * et, dur: 640 }, { t0: P.t + 150, x: C.x, y: C.y, r0: 20 * et, r1: 420 * et, cor: LIMA, w: 4 * et, dur: 720 });
        faiscas(PT, C.x, C.y, 22, et); estrelinhas(PT, C.x, C.y, 10, et); poeira(PT, C.x, C.y + rT.height * 0.15, 12, et, rT.width);
        for (let i = 0; i < 12; i++) { const a = rnd(0, PI2), v = rnd(240, 640) * et; pt(PT, { f: 'caco', x: C.x, y: C.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 220 * et, ay: 1400 * et, atr: 0.5, s: rnd(5, 10) * et, rot: rnd(0, 6), vr: rnd(-12, 12), life: rnd(700, 1000), cor: i % 3 ? '#cfd6d2' : '#8a948f' }); }
        const tb = clamp(Math.min(98 * et, P.W / 6.2), 44, 130); lB = letrasDe(P.g, 'BOOOM!!', tb, 27); lB.tam = tb;
        if (dano != null && dano !== false) numT = { t0: P.t + 140, txt: '−' + dano };
        if (op.onImpacto) { try { op.onImpacto({ resultado: valor, dano: dano, atordoou: atordoa }); } catch (x) { console.error(x); } }
      } },
      { t: tRebote, fn: function () { som('flip'); } },
      { t: tRebote + dRebote, fn: function () { som('pouso'); poeira(PT, CS.x, rS.bottom - 4 * e, 7, e, rS.width * 0.6); } }
    ];
    if (usaDado) {
      ev.push({ t: tLanca, fn: function () { som('lancaDado'); } });
      ev.push({ t: tPousa, fn: function (P) { tDado = P.t; som(atordoa ? 'stunSim' : 'stunNao'); AN.push({ t0: P.t, x: Z.x, y: Z.y, r0: dS * 0.6, r1: 300 * e, cor: atordoa ? AMARELO : '#c9d4cf', w: 5 * e, dur: 520 }); if (atordoa) estrelinhas(PT, Z.x, Z.y, 8, e); } });
    }
    ev.push({ t: tPousa, fn: function () { if (op.onDado) { try { op.onDado({ resultado: valor, atordoa: atordoa, acerta: !erra, erra: erra }); } catch (x) { console.error(x); } } } });
    if (erra) ev.push({ t: tEsq, fn: function (P) { tQ = P.t; som('esquiva'); const tam = clamp(34 * et, 22, 50); lE = letrasDe(P.g, 'VUSH!', tam, 13); lE.tam = tam; } });
    if (atordoa && op.selo !== false) { ev.push({ t: tStun, fn: function (P) { tSt = P.t; som('tonto'); } }); ev.push({ t: tStun + 260, fn: function () { som('carimbo'); } }); }
    function posStally(t) {   // translate (px), giro (graus) e escala da carta da Stally
      if (t < tAgacha) return { x: 0, y: 0, r: 0, s: 1 };
      if (t < tSalto) { const u = ease((t - tAgacha) / (tSalto - tAgacha)); return { x: 0, y: 6 * e * u, r: -4 * ladoM * u, s: 1 - 0.06 * u }; }
      if (t < tApex) { const u = easeOut((t - tSalto) / dSalto), arco = Math.sin(Math.PI * u) * rS.height * 0.18; return { x: DA.x * u, y: DA.y * u - arco, r: pose * u, s: lerp(1, SC, u) }; }
      if (t < tMerg) { const u = (t - tApex) / dApex; return { x: DA.x, y: DA.y - Math.sin(Math.PI * u) * 8 * e, r: pose + (poseM - pose) * u, s: SC }; }
      if (t < tImp) { const u = easeIn((t - tMerg) / dMerg); return { x: lerp(DA.x, DI.x, u), y: lerp(DA.y, DI.y, u), r: poseM, s: lerp(SC, 1.08, u) }; }
      if (t < tRebote) { const k = erra ? 12 * e * forma(t - tImp, 40, 220) : -6 * e * forma(t - tImp, 20, 200); return { x: DI.x + vx * k, y: DI.y + vy * k, r: poseM + (erra ? 10 * ladoM * forma(t - tImp, 40, 260) : 0), s: 1.08 }; }
      if (t < tRebote + dRebote) { const u = ease((t - tRebote) / dRebote), arco = Math.sin(Math.PI * u) * rS.height * 0.55; return { x: lerp(DI.x, 0, u), y: lerp(DI.y, 0, u) - arco, r: poseM * (1 - u) - 360 * ladoM * u, s: lerp(1.08, 1, u) }; }
      return { x: 0, y: 0, r: 0, s: 1 };
    }
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 420)) / 420));
      flash = Math.max(0, flash - dt * 3);
      const ps = posStally(t), noAr = t >= tSalto && t < tRebote + dRebote;
      st.style.translate = ps.x.toFixed(1) + 'px ' + ps.y.toFixed(1) + 'px'; st.style.rotate = ps.r.toFixed(2) + 'deg'; st.style.scale = ps.s.toFixed(3); st.style.zIndex = noAr ? '8' : '';
      const gl = t >= tAgacha && t < tImp ? 1 : 0; st.style.filter = fS + (gl ? 'drop-shadow(0 0 16px rgba(220,255,158,.95)) drop-shadow(0 0 4px rgba(255,255,255,.9))' : '');
      /* o alvo: arremessado pelo impacto e, no stun, cambaleando; no erro, ele se esquiva para o lado e volta */
      const qE = esquiva(t);
      if (qE) { alvo.style.translate = qE.x.toFixed(1) + 'px ' + qE.y.toFixed(1) + 'px'; alvo.style.rotate = qE.r.toFixed(2) + 'deg'; alvo.style.zIndex = '6'; alvo.style.filter = fT + (qE.br > 0.02 ? 'drop-shadow(0 0 ' + (12 * qE.br).toFixed(1) + 'px rgba(168,251,255,' + (0.9 * qE.br).toFixed(2) + '))' : ''); }
      else
      if (tI != null) {
        const s = t - tI, kb = forma(s, 25, 420), fl = forma(s, 8, 180), tont = tSt != null ? clamp((t - tSt) / 300) * (1 - ease(clamp((t - (FIM - 500)) / 400))) : 0, bal = Math.sin((t - (tSt || 0)) / 170);
        alvo.style.translate = (vx * 46 * et * kb + (calmo ? 0 : rnd(-3, 3) * fl) + bal * 5 * et * tont).toFixed(1) + 'px ' + (vy * 46 * et * kb - 10 * et * kb).toFixed(1) + 'px';
        alvo.style.rotate = (ladoM * 18 * kb + bal * 6 * tont).toFixed(2) + 'deg'; alvo.style.zIndex = '6';
        alvo.style.filter = fT + 'brightness(' + (1 + 1.5 * fl).toFixed(2) + ')' + (tont > 0.02 ? ' drop-shadow(0 0 ' + (12 * tont).toFixed(1) + 'px rgba(' + SOL + ',' + (0.85 * tont).toFixed(2) + '))' : '');
      }
      const cS = { x: CS.x + ps.x, y: CS.y + ps.y };
      const bur = [{ x: cS.x, y: cS.y, rx: rS.width * 0.95 * ps.s, ry: rS.height * 0.82 * ps.s }, { x: CT.x + (qE ? qE.x : 0), y: CT.y + (qE ? qE.y : 0), rx: rT.width * 0.95, ry: rT.height * 0.82 }]; if (dado && t < tSalto) bur.push({ x: Z.x, y: Z.y, rx: dS * 2.4, ry: dS * 2.2 });
      escurecer(g, P.W, P.H, (0.55 * ease(clamp(t / 260))) * sai, bur);
      vinheta(g, P.W, P.H, (0.35 * ease(clamp(t / 400)) + (tI != null ? 0.8 * forma(t - tI, 30, 520) : 0)) * sai, tSt != null ? '255,210,80' : null);
      if (t > 40 && t < 640) kira(g, OL.x, OL.y, rS.width * 0.08 * Math.sin(Math.PI * clamp((t - 40) / 560)), 1, t / 300, '120,220,255');
      aneis(g, AN, t);
      if (titulo) faixa(g, P.W, fx, fy, fw, fh, titulo, '+' + bonus() + ' · ' + textoStun() + ' ACERTA + STUN', (t - 90) / 170, (t - (tAgacha + 60)) / 200, ['#efffc8', VERDE, '#14453a']);
      /* o dado */
      if (dado && t >= tLanca) {
        const daA = 1 - ease(clamp((t - tSalto) / 260)), br = t >= tPousa ? 0.55 + 0.45 * Math.sin((t - tPousa) / 70) : 0;
        if (daA > 0.01) { g.save(); g.globalAlpha = daA; dado.desenhar(g, t, br * daA, atordoa ? SOL : '200,214,208'); g.restore(); }
        if (t < tPousa + 420) { const a = clamp((t - tLanca) / 150) * (1 - ease(clamp((t - tPousa - 220) / 200))); g.globalAlpha = a; textoM(g, textoStun() + ' = ACERTA', clamp(Z.x, 80, P.W - 80), Z.y - dS * 1.45, clamp(16 * e, 12, 22), -0.04, '#ffffff', '#fff3a6', '#a3490b'); g.globalAlpha = 1; }
        if (tDado != null && daA > 0.01) { const s = t - tDado, txt = atordoa ? 'ACERTA!' : 'FALHOU!', tam = clamp(30 * e, 20, 44), mw = medir(g, txt, tam) / 2 + 10; g.globalAlpha = daA * clamp(s / 120); textoM(g, txt, clamp(Z.x, mw, P.W - mw), Z.y + dS * 1.1, tam * pop(clamp(s / 180)), -0.05, '#ffffff', atordoa ? AMARELO : '#d5ddd9', atordoa ? '#a3490b' : '#3a4440'); g.globalAlpha = 1; if (atordoa && s < 900) tontura(g, Z.x, Z.y - dS * 0.9, dS * 0.9, dS * 0.22, s / 160, 3, dS * 0.2, daA * clamp(s / 200)); }
      }
      /* cut-in */
      if (usaCut) cutin(g, P.W, P.H, by, bh, img, (t - tCut) / 100, (t - (tCut + dCut - 110)) / 100, t - tCut, lado);
      /* no ar: rastro de cometa, fantasmas, linhas de movimento */
      if (t >= tSalto && t < tApex + 60 && fan) for (let i = 1; i <= 3; i++) { const tt = t - i * 45; if (tt < tSalto) break; const q = posStally(tt); desenhaFantasma(g, fan, CS.x + q.x, CS.y + q.y, rEl.width, rEl.height, q.r * Math.PI / 180, q.s, 0.35 * (1 - i / 4)); }
      if (t >= tApex && t < tMerg) { const u = (t - tApex) / dApex; kira(g, cS.x + ladoM * rS.width * 0.3, cS.y - rS.height * 0.35, rS.width * 0.16 * Math.sin(Math.PI * clamp(u * 1.4)), 1, u * 3, SOL); if (!calmo) { g.globalAlpha = 0.25; linhasVel(g, cS.x, cS.y, P.W, P.H, 40, rS.width * 0.9, '#ffffff', (t / 50) | 0, 1); g.globalAlpha = 1; } }
      if (t >= tMerg - 10 && t < tImp + 260) {
        const s = t - tMerg, a = t < tImp ? 1 : 1 - ease(clamp((t - tImp) / 260)), p = clamp(s / dMerg), sc = lerp(SC, 1.08, easeIn(p)), w = rS.width * 0.3, atras = ext(rS, vx, vy) * sc * 0.8, hx = lerp(CS.x + DA.x, CS.x + DI.x, easeIn(p)) - vx * atras, hy = lerp(CS.y + DA.y, CS.y + DI.y, easeIn(p)) - vy * atras, nx = -vy, ny = vx, tx = CS.x + DA.x - vx * (atras + rS.width * 1.2), ty = CS.y + DA.y - vy * (atras + rS.width * 1.2);   // a cauda termina atrás da carta (o canvas fica por cima dela)
        const cauda = (ww, cor, al) => { g.globalAlpha = a * al; g.fillStyle = cor; g.beginPath(); g.moveTo(tx + nx * ww * 0.1, ty + ny * ww * 0.1); g.lineTo(hx + nx * ww, hy + ny * ww); g.arc(hx, hy, ww, Math.atan2(ny, nx), Math.atan2(-ny, -nx), true); g.lineTo(tx - nx * ww * 0.1, ty - ny * ww * 0.1); g.closePath(); g.fill(); };
        g.save(); cauda(w * 1.15, 'rgba(13,11,16,.6)', 1); cauda(w, VERDE, 0.95); cauda(w * 0.72, LIMA, 1); cauda(w * 0.38, '#ffffff', 1); g.restore(); g.globalAlpha = 1;
        if (fan && t < tImp) for (let i = 2; i <= 4; i++) { const tt = t - i * 40; if (tt < tMerg) break; const q = posStally(tt); desenhaFantasma(g, fan, CS.x + q.x, CS.y + q.y, rEl.width, rEl.height, q.r * Math.PI / 180, q.s, 0.3 * (1 - i / 5)); }
        if (!calmo && t < tImp + 60) { g.globalAlpha = 0.4 * a; linhasParalelas(g, vx, vy, P.W, P.H, 30, '#ffffff', 4, s / 25); linhasVel(g, C.x, C.y, P.W, P.H, 44, Math.min(P.W, P.H) * 0.15, '#fffbe0', (t / 40) | 0, 1); g.globalAlpha = 1; }
        if (t < tImp && Math.random() < 0.7) pt(PT, { f: 'estrela', x: hx + rnd(-w, w), y: hy + rnd(-w, w), vx: -vx * 80, vy: -vy * 80, atr: 2, s: rnd(4, 7) * e, rot: rnd(0, 6), life: rnd(300, 500), cor: Math.random() < 0.5 ? AMARELO : LIMA });
      }
      /* o impacto: estrela gigante, rachaduras, flash */
      if (tI != null) {
        const s = t - tI;
        if (s < 260) { const kk = s < 80 ? lerp(0.3, 1.2, s / 80) : lerp(1.2, 0.9, (s - 80) / 180); impactoEstrela(g, C.x, C.y, 170 * et * kk, s, AMARELO); }
        rachas(g, C.x + vx * 18 * et * forma(s, 25, 420), C.y + vy * 18 * et * forma(s, 25, 420), Math.min(rT.width, rT.height) * 0.55, 1 - ease(clamp((s - 500) / 400)), 19, Math.max(1.4, 2.2 * et));
        if (s < 180 && !calmo) { g.globalAlpha = 0.6 * (1 - s / 180); linhasVel(g, C.x, C.y, P.W, P.H, 56, Math.min(P.W, P.H) * 0.12, '#fff', 91, 1.2); g.globalAlpha = 1; }
        if (flash > 0.01) brilho(g, C.x, C.y, 200 * et, flash, LUZ);
      }
      passoPt(PT, dt); desenharPt(g, PT);
      /* letras */
      if (lV && t < tMerg + 200) { const s = t - tSalto, tam = clamp(Math.min(58 * e, P.W / 6.5), 30, 84); if (!lV.ok) { lV = letrasDe(g, 'VOADORAAA!', tam, 21); lV.ok = true; } desenharLetras(g, P, lV, P.W / 2, Math.max(tam * 0.95 + 12, Math.min(A.y - rS.height * 0.7, P.H * 0.22)), s, tam, 3 * e, '#ffffff', LIMA, '#14453a', dSalto + dApex + 60); }
      if (lB) desenharLetras(g, P, lB, CT.x, Math.max(lB.tam * 0.8, rT.top - 24 * et), t - tI, lB.tam, 3.5 * et, '#ffffff', AMARELO, '#a3490b', 760);
      if (numT) numero(g, P, numT.txt, CT.x - ladoM * rT.width * 0.32, CT.y - rT.height * 0.1, t - numT.t0, clamp(52 * et, 32, 76));
      /* o erro: o vulto do alvo fica onde ele estava, "VUSH!" na esquiva e "ERROU!" onde ela caiu */
      if (tQ != null && fanT) { const s = t - tQ, a = 0.45 * (1 - clamp(s / (tImp - tQ + 140))); if (a > 0.01) { desenhaFantasma(g, fanT, CTe.x, CTe.y, rElT.width, rElT.height, 0, 1, a); desenhaFantasma(g, fanT, CTe.x + EQ.x * 0.5, CTe.y + EQ.y * 0.5, rElT.width, rElT.height, 0, 1, a * 0.5); } }
      if (lE) desenharLetras(g, P, lE, CT.x + EQ.x, CT.y + EQ.y - rT.height * 0.42, t - tQ, lE.tam, 2 * et, '#ffffff', CEU, '#1f5f7a', 560);
      if (tE != null) carimbar(g, P, I.x, I.y - rS.height * 0.3, t - tE - 80, 'ERROU!', clamp(46 * et, 28, 66), '#ffffff', '#cfd8d4', '#3a4440');
      /* o stun: estrelinhas girando na cabeça do alvo e o carimbo */
      if (tSt != null) {
        const s = t - tSt, a = clamp(s / 220) * (1 - ease(clamp((t - (FIM - 380)) / 380))), ox = parseFloat(alvo.style.translate) || 0, rr = rT.width * 0.36;
        tontura(g, CT.x + ox, rT.top + rT.height * 0.1, rr, rT.width * 0.09, s / 1000 * 2.6 + 1, Math.min(5, turnos + 1), rT.width * 0.055 * pop(clamp(s / 260)), a);
        carimbar(g, P, CT.x, CT.y + rT.height * 0.06, s - 260, 'ATORDOADO!', clamp(34 * et, 22, 52), '#ffffff', AMARELO, '#a3490b');
        if (s > 420) { const u = s - 420, al = clamp(u / 160) * a, tam = clamp(17 * et, 12, 24), txt = turnos + (turnos === 1 ? ' TURNO' : ' TURNOS'); g.globalAlpha = al; textoM(g, txt, CT.x, CT.y + rT.height * 0.06 + clamp(34 * et, 22, 52) * 0.95, tam * pop(clamp(u / 160)), 0, '#ffffff', '#fff3a6', '#14453a'); g.globalAlpha = 1; }
      }
    }
    function limpar() { devolve(sS); devolve(sT); st.style.transition = tr0; if (atordoa && op.stun !== false) ligarStun(alvo, turnos, op); }
    return rodar(FIM, ev, desenhar, limpar, calmo, op).then(function () { return { resultado: valor, dano: erra ? 0 : dano, atordoou: atordoa, errou: erra }; });
  }

  /* ═════════ API ═════════ */
  function opcoes(op) { return Object.assign({ som: true, volume: 0.8, titulo: true, cutin: true, dado: true }, op); }
  const calmoDe = op => op.calmo != null ? !!op.calmo : calmoSistema;
  const fimDe = op => function (r) { if (op.onFim) { try { op.onFim(r); } catch (e) { console.error(e); } } return r; };
  const St = Efeitos.stally = {};
  St.regra = { atordoa: [1, 2], turnos: 3, bonus: 80, base: 90 };
  St.atordoa = function (n) { return regraStun(n); };
  St.chute = St.ataque = function (st, alvo, op) { op = opcoes(op); if (!st || !alvo) return Promise.resolve({ dano: null }); return carregaArtes([st, alvo]).then(function () { return chute(st, alvo, op, calmoDe(op)); }).then(fimDe(op)); };   // Patch da arena: arte SVG carregada antes
  St.voadora = function (st, alvo, op) { op = opcoes(op); if (!st || !alvo) return Promise.resolve({ resultado: null, dano: null, atordoou: false, errou: false }); return carregaArtes([st, alvo]).then(function () { return voadora(st, alvo, op, calmoDe(op)); }).then(fimDe(op)); };   // Patch da arena
  St.stun = function (carta, turnos, op) { if (!carta) return Promise.resolve(); const n = turnos === undefined ? turnosPadrao() : Math.max(0, Math.round(+turnos || 0)); if (!n) { desligarStun(carta); return Promise.resolve(); } if (!estados.has(carta)) sonoriza(opcoes(op))('marca'); return ligarStun(carta, n, op).then(function () {}); };
  St.passaTurno = function (carta, op) { return passaTurnoStun(carta, sonoriza(opcoes(op))); };
  St.turnos = function (carta) { const E = estados.get(carta); return E && !E.saindo ? E.n : 0; };
  St.remover = function (carta) { desligarStun(carta, true); };
})(window);
