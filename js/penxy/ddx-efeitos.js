/* Integrado à arena GOGHOS (v1.10.0): lê a arte das cartas SVG, dano real de cada peixada (damages/danos) e onImpact/onHit da arena. */
/*!
 * Efeitos do DD-X (JS puro, sem áudio externo: tudo em canvas e Web Audio) · substitui o ddx-fx.js (DdxFX v1.0)
 *   Alien gente boa, preso neste mundo depois que a nave não pousou direito. Pele lima, a lua crescente roxa na testa, o olhar
 *   de canto com pupila roxa, QUATRO braços elásticos e peixes como arma. Luta frenética de anime com humor: arcos de água,
 *   "PLAFT!", peixes tontos de olho em X, cardume em redemoinho e o disco voador amassado que vem buscá-lo na derrota.
 *
 *   Fish .......... Efeitos.ddx.ataque(ddx, alvo, { dano: 75 })          2 peixadas, uma de cada braço (75 × 2)
 *   Cardume ....... Efeitos.ddx.cardume(ddx, alvo, { dano: 70 })         os 4 braços: 4 peixadas e o cardume em redemoinho (70 × 4)
 *   Dano .......... Efeitos.ddx.dano(carta, 120)                         o alien leva o golpe: balança como gelatina e espirra gosma
 *   Derrota ....... Efeitos.ddx.derrota(ddx)                             o disco voador desce, abduz a carta e vai embora
 *   Volta ......... Efeitos.ddx.restaurar(ddx)                           mostra a carta de novo
 *
 *   await Efeitos.ddx.ataque(ddx, inimigo, { onImpacto: g => aplicarDano(inimigo, g.dano) });   // chamado a cada peixada
 *   await Efeitos.ddx.cardume(ddx, inimigo, { onImpacto: g => aplicarDano(inimigo, g.dano) });  // 4 vezes, g.golpe = 1..4
 *
 * Opções gerais: som (true) · volume (0.8) · titulo (true, false ou um texto seu) · cutin (true: close do olhar) · calmo
 *   (true/false; sem isso segue prefers-reduced-motion) · onFim().
 * ataque/cardume: dano (75 / 70 por peixada; null esconde os números) · golpes (2 / 4) · onImpacto({ golpe, dano }) · onFinal()
 *   (cardume, no estouro do redemoinho). dano: carta e valor (o número; null esconde). derrota: esconder (true) · onFim().
 *
 * Compatível com o script antigo: DdxFX.attack(de, alvo, { damage, hits }), DdxFX.cardume(...), DdxFX.damage(alvo, n),
 *   DdxFX.death(alvo, { hide }), DdxFX.restore(alvo), DdxFX.unlock(), setVolume, mute, setReducedMotion e clear continuam
 *   funcionando (aceitam elemento, seletor CSS ou { x, y, w, h }).
 * Fonte dos textos: "German Beauty" se a página tiver; senão, Arial Black/Impact. O som só toca depois de um toque/clique do jogador.
 */
(function (global) {
  'use strict';
  const Efeitos = global.Efeitos = global.Efeitos || {};
  let calmoSistema = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  let GERACAO = 0;   // DdxFX.clear() troca a geração e as cenas em andamento terminam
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
  const TINTA = '#1a1022', PAPEL = '#fff7dc';
  const LIMA = '#e2ec5a', NEON = '#d4ff00', VERDE = '#7dff8a', MENTA = '#44d6a0', ROXO = '#8a3ff0', VIOLETA = '#c08cff', AQUA = '#7fe8ff', PESSEGO = '#f8dfa0', VERMELHO = '#ff4d6d';
  const LUZ = '240,255,200', AGUA = '127,232,255', ROXO_RGB = '138,63,240', NEON_RGB = '212,255,0', RUBI = '138,63,240';
  const PEIXES = [['#ff9a5a', '#ffe0b0'], ['#3fd0ff', '#c8f6ff'], ['#c06bff', '#f0d8ff'], ['#7dff8a', '#e6ffe0']];   // [dorso, barriga]
  const ARTE = { lua: { x: 0.555, y: 0.254 }, olhoE: { x: 0.477, y: 0.357 }, olhoD: { x: 0.662, y: 0.367 } };   // pontos na carta (frações da moldura)
  const OMBROS = [{ x: -0.47, y: 0.02 }, { x: 0.47, y: 0.02 }, { x: -0.45, y: 0.24 }, { x: 0.45, y: 0.24 }];   // de onde saem os 4 braços (frações da moldura, a partir do centro)
  const CORTE = { x: 0.3, y: 0.22, w: 0.68, h: 0.23 };   // o pedaço da arte do cut-in (a lua e o olhar de canto)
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
  function penumbra(g, W, H, a, buracos) {   // escurece em verde-noite, deixando "holofotes" nas cartas
    if (a <= 0.01) return;
    g.save(); g.fillStyle = 'rgba(8,24,20,' + (0.58 * a).toFixed(3) + ')'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-out';
    for (const b of buracos) { g.save(); g.translate(b.x, b.y); g.scale(b.rx, b.ry); const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.7, 'rgba(0,0,0,1)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore(); }
    g.restore();
  }
  function vinheta(g, W, H, a, cor) {
    if (a <= 0.01) return;
    const R = Math.hypot(W, H) / 2, gr = g.createRadialGradient(W / 2, H / 2, R * 0.45, W / 2, H / 2, R * 1.05), c = cor || '68,214,160';
    gr.addColorStop(0, 'rgba(' + c + ',0)'); gr.addColorStop(0.7, 'rgba(' + c + ',' + (0.2 * a).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(6,18,14,' + (0.72 * a).toFixed(3) + ')');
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
  function kira(g, x, y, r, a, rot, cor) {   // brilho de estrela (a lua roxa e o olhar)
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


  /* ═════════ O ALIEN: LUA ROXA, BRAÇOS, PEIXES ═════════ */
  function luaRoxa(g, x, y, r, rot, a, brilhoL) {   // a lua crescente roxa da testa
    if (a <= 0.01 || r < 2) return;
    g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.rotate(rot || 0);
    if (brilhoL > 0.01) brilho(g, 0, 0, r * 2.6, brilhoL, ROXO_RGB);
    const r2 = r * 0.8, dx = r * 0.48, dy = -r * 0.3, d = Math.hypot(dx, dy), aa = (r * r - r2 * r2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, r * r - aa * aa));
    const px = aa * dx / d, py = aa * dy / d, i1 = { x: px - h * dy / d, y: py + h * dx / d }, i2 = { x: px + h * dy / d, y: py - h * dx / d };
    const cam = () => { g.beginPath(); g.arc(0, 0, r, Math.atan2(i1.y, i1.x), Math.atan2(i2.y, i2.x), false); g.arc(dx, dy, r2, Math.atan2(i2.y - dy, i2.x - dx), Math.atan2(i1.y - dy, i1.x - dx), true); g.closePath(); };
    cam(); g.lineJoin = 'round'; g.lineWidth = Math.max(2, r * 0.14); g.strokeStyle = TINTA; g.stroke();
    cam(); const gr = g.createLinearGradient(-r, -r, r, r); gr.addColorStop(0, VIOLETA); gr.addColorStop(0.5, ROXO); gr.addColorStop(1, '#5a1fb0'); g.fillStyle = gr; g.fill();
    g.beginPath(); g.arc(r * 0.95, -r * 0.6, r * 0.2, 0, PI2); g.fillStyle = ROXO; g.fill(); g.lineWidth = Math.max(1.5, r * 0.08); g.stroke();   // a bolinha ao lado da lua
    g.restore();
  }
  function peixe(g, x, y, L, ang, pal, t, sx, sy, tonto, a) {   // peixe de desenho animado virado para +x; tonto = olho em X depois da peixada
    const al = a == null ? 1 : a; if (al <= 0.01 || L < 3) return;
    const Hh = L * 0.24, w = Math.sin(t / 45) * Hh * 0.5, lw = Math.max(1.5, L * 0.045);
    g.save(); g.globalAlpha = clamp(al); g.translate(x, y); g.rotate(ang); g.scale(sx || 1, sy || 1); g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-L * 0.33, 0); g.lineTo(-L * 0.6, -Hh * 1.25 + w); g.quadraticCurveTo(-L * 0.47, w * 0.2, -L * 0.6, Hh * 1.25 + w); g.closePath(); g.fillStyle = pal[0]; g.fill(); g.lineWidth = lw; g.strokeStyle = TINTA; g.stroke();
    g.beginPath(); g.moveTo(L * 0.12, -Hh * 0.88); g.quadraticCurveTo(-L * 0.02, -Hh * 1.9, -L * 0.22, -Hh * 0.72); g.closePath(); g.fillStyle = pal[0]; g.fill(); g.stroke();
    const corpo = () => { g.beginPath(); g.moveTo(L * 0.5, 0); g.quadraticCurveTo(L * 0.32, -Hh * 1.25, -L * 0.2, -Hh * 0.72); g.quadraticCurveTo(-L * 0.36, -Hh * 0.3, -L * 0.38, 0); g.quadraticCurveTo(-L * 0.36, Hh * 0.3, -L * 0.2, Hh * 0.72); g.quadraticCurveTo(L * 0.32, Hh * 1.25, L * 0.5, 0); g.closePath(); };
    corpo(); const f = g.createLinearGradient(0, -Hh, 0, Hh); f.addColorStop(0, pal[0]); f.addColorStop(0.52, pal[0]); f.addColorStop(0.6, pal[1]); f.addColorStop(1, pal[1]); g.fillStyle = f; g.fill(); g.lineWidth = lw; g.strokeStyle = TINTA; g.stroke();
    g.save(); corpo(); g.clip(); g.strokeStyle = 'rgba(26,16,34,.26)'; g.lineWidth = Math.max(1, L * 0.018); for (let i = 0; i < 3; i++) for (let j = -1; j <= 1; j++) { g.beginPath(); g.arc(-L * 0.12 + i * L * 0.1, j * Hh * 0.55, Hh * 0.3, -1.2, 1.2); g.stroke(); } g.restore();
    g.beginPath(); g.ellipse(L * 0.08, -Hh * 0.55, L * 0.16, Hh * 0.15, -0.15, 0, PI2); g.fillStyle = 'rgba(255,255,255,.55)'; g.fill();
    g.beginPath(); g.arc(L * 0.18, 0, Hh * 0.85, -1.0, 1.0); g.lineWidth = Math.max(1, L * 0.028); g.strokeStyle = TINTA; g.stroke();
    const ex = L * 0.32, ey = -Hh * 0.22, er = Hh * 0.36;
    g.beginPath(); g.arc(ex, ey, er, 0, PI2); g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = Math.max(1, L * 0.025); g.stroke();
    if (tonto) { g.beginPath(); g.moveTo(ex - er * 0.5, ey - er * 0.5); g.lineTo(ex + er * 0.5, ey + er * 0.5); g.moveTo(ex + er * 0.5, ey - er * 0.5); g.lineTo(ex - er * 0.5, ey + er * 0.5); g.lineWidth = Math.max(1.5, er * 0.35); g.stroke(); }
    else { g.beginPath(); g.arc(ex + er * 0.2, ey, er * 0.48, 0, PI2); g.fillStyle = TINTA; g.fill(); g.beginPath(); g.arc(ex + er * 0.05, ey - er * 0.2, er * 0.16, 0, PI2); g.fillStyle = '#ffffff'; g.fill(); }
    g.beginPath(); g.ellipse(L * 0.47, Hh * 0.2, L * 0.03, Hh * (tonto ? 0.26 : 0.15), 0, 0, PI2); g.fillStyle = TINTA; g.fill();
    g.restore();
  }
  function braco(g, S, M, curv, w, a) {   // braço de alien, lima e elástico, do ombro S até a mão M (com a lua roxa no meio)
    if (a <= 0.01 || w < 1) return;
    const dx = M.x - S.x, dy = M.y - S.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, C = { x: (S.x + M.x) / 2 + nx * curv, y: (S.y + M.y) / 2 + ny * curv };
    g.save(); g.globalAlpha = clamp(a); g.lineCap = 'round'; g.lineJoin = 'round';
    const cam = () => { g.beginPath(); g.moveTo(S.x, S.y); g.quadraticCurveTo(C.x, C.y, M.x, M.y); };
    cam(); g.lineWidth = w + 5; g.strokeStyle = TINTA; g.stroke();
    cam(); g.lineWidth = w; g.strokeStyle = LIMA; g.stroke();
    g.save(); g.translate(-nx * w * 0.22, -ny * w * 0.22); cam(); g.lineWidth = w * 0.32; g.strokeStyle = 'rgba(214,170,0,.55)'; g.stroke(); g.restore();
    g.save(); g.translate(nx * w * 0.2, ny * w * 0.2); cam(); g.lineWidth = w * 0.16; g.strokeStyle = 'rgba(255,255,230,.85)'; g.stroke(); g.restore();
    const mx = 0.25 * S.x + 0.5 * C.x + 0.25 * M.x, my = 0.25 * S.y + 0.5 * C.y + 0.25 * M.y;
    if (L > w * 2.2) luaRoxa(g, mx, my, w * 0.34, Math.atan2(dy, dx), 1, 0);
    g.beginPath(); g.arc(M.x, M.y, w * 0.6, 0, PI2); g.fillStyle = LIMA; g.fill(); g.lineWidth = 2.5; g.strokeStyle = TINTA; g.stroke();
    g.restore();
  }
  function arcoAgua(g, cx, cy, r0, r1, a0, a1, a, seed) {   // o arco de água da peixada: crescente aqua com riscos brancos e gotas na borda
    const span = a1 - a0; if (a <= 0.01 || Math.abs(span) < 0.03 || r1 < 4) return;
    const R = sr(seed), n = 28, pIn = u => r1 - (r1 - r0) * Math.pow(u, 0.8);
    g.save(); g.globalAlpha = clamp(a); g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath();
    for (let i = 0; i <= n; i++) { const an = a0 + span * i / n; i ? g.lineTo(cx + Math.cos(an) * r1, cy + Math.sin(an) * r1) : g.moveTo(cx + Math.cos(an) * r1, cy + Math.sin(an) * r1); }
    for (let i = n; i >= 0; i--) { const u = i / n, an = a0 + span * u, rr = pIn(u); g.lineTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr); }
    g.closePath(); g.lineWidth = 4; g.strokeStyle = TINTA; g.stroke();
    const gr = g.createRadialGradient(cx, cy, r0, cx, cy, r1); gr.addColorStop(0, 'rgba(' + AGUA + ',.35)'); gr.addColorStop(0.7, 'rgba(' + AGUA + ',.85)'); gr.addColorStop(1, 'rgba(230,252,255,.95)'); g.fillStyle = gr; g.fill();
    g.strokeStyle = '#ffffff';
    for (let k = 0; k < 8; k++) { const us = 0.2 + R() * 0.6, rr = lerp(pIn(us), r1, 0.15 + R() * 0.8), s0 = a0 + span * us; g.lineWidth = 1 + R() * 2.2; g.beginPath(); span > 0 ? g.arc(cx, cy, Math.max(1, rr), s0, a1) : g.arc(cx, cy, Math.max(1, rr), a1, s0); g.stroke(); }
    for (let k = 0; k < 9; k++) { const u = 0.15 + R() * 0.85, an = a0 + span * u, rr = r1 + 4 + R() * 10, s = 2 + R() * 3.5; g.beginPath(); g.arc(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr, s, 0, PI2); g.fillStyle = 'rgba(' + AGUA + ',.95)'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = TINTA; g.stroke(); }
    g.restore();
  }
  function coroa(g, x, y, R, u, seed) {   // a coroa de água do respingo: espetos com gotinhas nas pontas
    if (u <= 0 || u >= 1 || R < 4) return;
    const S = sr(seed), n = 12, k = Math.sin(Math.PI * Math.min(1, u * 1.2)), a = 1 - ease(clamp((u - 0.6) / 0.4));
    g.save(); g.globalAlpha = a; g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const an = (i + S() * 0.6) * PI2 / n, L = R * (0.45 + 0.55 * S()) * k, r0 = R * 0.25, x0 = x + Math.cos(an) * r0, y0 = y + Math.sin(an) * r0 * 0.8, x1 = x + Math.cos(an) * (r0 + L), y1 = y + Math.sin(an) * (r0 + L) * 0.8 - L * 0.25;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineWidth = R * 0.07 + 4; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = R * 0.07; g.strokeStyle = AQUA; g.stroke();
      g.beginPath(); g.arc(x1, y1, R * 0.06 + 2, 0, PI2); g.fillStyle = '#e6fbff'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = TINTA; g.stroke();
    }
    g.restore();
  }
  function disco(g, x, y, w, t, a, rot, dentro) {   // o disco voador do DD-X (amassado do pouso, com curativo), a lua roxa no casco
    if (a <= 0.01 || w < 10) return;
    const h = w * 0.36;
    g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.rotate(rot || 0); g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); g.ellipse(0, -h * 0.18, w * 0.25, h * 0.62, 0, Math.PI, 0); g.closePath();
    const gd = g.createLinearGradient(0, -h * 0.8, 0, 0); gd.addColorStop(0, 'rgba(200,250,255,.9)'); gd.addColorStop(1, 'rgba(127,232,255,.55)'); g.fillStyle = gd; g.fill();
    if (dentro) {   // o DD-X lá dentro, de olho na gente
      g.save(); g.clip(); const hx = Math.sin(t / 300) * w * 0.02, hy = -h * 0.28;
      g.beginPath(); g.ellipse(hx, hy, w * 0.14, h * 0.36, 0, 0, PI2); g.fillStyle = LIMA; g.fill(); g.lineWidth = 2; g.strokeStyle = TINTA; g.stroke();
      [-1, 1].forEach(function (m) { g.beginPath(); g.ellipse(hx + m * w * 0.055, hy + h * 0.05, w * 0.04, h * 0.07, m * 0.2, 0, PI2); g.fillStyle = '#ffffff'; g.fill(); g.stroke(); g.beginPath(); g.ellipse(hx + m * w * 0.055 + w * 0.008, hy + h * 0.05, w * 0.008, h * 0.05, 0, 0, PI2); g.fillStyle = ROXO; g.fill(); });
      luaRoxa(g, hx, hy - h * 0.18, w * 0.035, 0, 1, 0);
      g.restore();
    }
    g.beginPath(); g.ellipse(0, -h * 0.18, w * 0.25, h * 0.62, 0, Math.PI, 0); g.closePath(); g.lineWidth = 3; g.strokeStyle = TINTA; g.stroke();
    g.beginPath(); g.ellipse(-w * 0.1, -h * 0.5, w * 0.05, h * 0.12, -0.5, 0, PI2); g.fillStyle = 'rgba(255,255,255,.8)'; g.fill();
    g.beginPath(); g.ellipse(0, 0, w * 0.5, h * 0.3, 0, 0, PI2); const gc = g.createLinearGradient(0, -h * 0.3, 0, h * 0.3); gc.addColorStop(0, '#e8edf2'); gc.addColorStop(0.5, '#a9b3c2'); gc.addColorStop(1, '#6d7686'); g.fillStyle = gc; g.fill(); g.lineWidth = 3; g.strokeStyle = TINTA; g.stroke();
    g.beginPath(); g.ellipse(0, h * 0.02, w * 0.44, h * 0.13, 0, 0, Math.PI); g.lineWidth = 1.5; g.stroke();
    for (let i = 0; i < 7; i++) { const an = Math.PI * (0.12 + 0.76 * i / 6), lx = Math.cos(an) * w * 0.44, ly = h * 0.02 + Math.sin(an) * h * 0.13, on = ((t / 140 + i) | 0) % 2; g.beginPath(); g.arc(lx, ly, w * 0.022, 0, PI2); g.fillStyle = on ? NEON : VIOLETA; g.fill(); g.lineWidth = 1.2; g.stroke(); if (on) brilho(g, lx, ly, w * 0.06, 0.6, NEON_RGB); }
    luaRoxa(g, -w * 0.25, -h * 0.06, h * 0.1, -0.3, 1, 0);
    g.beginPath(); g.moveTo(w * 0.28, -h * 0.2); g.quadraticCurveTo(w * 0.34, -h * 0.02, w * 0.3, h * 0.14); g.lineWidth = 2; g.strokeStyle = 'rgba(26,16,34,.7)'; g.stroke();   // o amassado
    g.save(); g.translate(w * 0.36, -h * 0.02); g.rotate(0.6); g.fillStyle = PESSEGO; g.strokeStyle = TINTA; g.lineWidth = 1.5; g.fillRect(-w * 0.07, -h * 0.04, w * 0.14, h * 0.08); g.strokeRect(-w * 0.07, -h * 0.04, w * 0.14, h * 0.08); g.rotate(-1.2); g.fillRect(-w * 0.07, -h * 0.04, w * 0.14, h * 0.08); g.strokeRect(-w * 0.07, -h * 0.04, w * 0.14, h * 0.08); g.restore();   // o curativo
    g.beginPath(); g.ellipse(0, h * 0.27, w * 0.12, h * 0.07, 0, 0, PI2); g.fillStyle = NEON; g.fill(); g.lineWidth = 2; g.strokeStyle = TINTA; g.stroke();
    g.restore();
  }
  function feixe(g, x, y0, y1, w0, w1, a, t) {   // o raio trator: cone lima com anéis subindo
    if (a <= 0.01 || y1 <= y0) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a);
    const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, 'rgba(212,255,0,.35)'); gr.addColorStop(0.7, 'rgba(160,255,120,.22)'); gr.addColorStop(1, 'rgba(200,255,200,.4)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - w0, y0); g.lineTo(x + w0, y0); g.lineTo(x + w1, y1); g.lineTo(x - w1, y1); g.closePath(); g.fill();
    for (let i = 0; i < 4; i++) { const u = ((t / 900 + i / 4) % 1), y = y1 - u * (y1 - y0), w = lerp(w1, w0, u); g.globalAlpha = clamp(a) * (1 - u) * 0.8; g.strokeStyle = VERDE; g.lineWidth = 2.5; g.beginPath(); g.ellipse(x, y, w, w * 0.18, 0, 0, PI2); g.stroke(); }
    g.globalAlpha = clamp(a) * 0.45; g.fillStyle = NEON; g.beginPath(); g.ellipse(x, y1, w1 * 1.05, w1 * 0.16, 0, 0, PI2); g.fill();
    g.restore();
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
      if (p.age < 0) continue;
      const u = p.age / p.life, k = u < 0.75 ? 1 : 1 - (u - 0.75) / 0.25, s = p.s * k, sa = 1 - ease(clamp((u - 0.7) / 0.3));
      if (p.f === 'faisca') faisca4(g, p.x, p.y, s, p.cor, p.rot);
      else if (p.f === 'risco') { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - u; g.strokeStyle = p.cor; g.lineWidth = p.s; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); g.stroke(); g.restore(); }
      else if (p.f === 'gota') { g.globalAlpha = sa; g.beginPath(); g.arc(p.x, p.y, Math.max(0.5, p.s), 0, PI2); g.fillStyle = p.cor || AQUA; g.fill(); g.lineWidth = 1.2; g.strokeStyle = TINTA; g.stroke(); g.beginPath(); g.arc(p.x - p.s * 0.3, p.y - p.s * 0.3, p.s * 0.3, 0, PI2); g.fillStyle = '#ffffff'; g.fill(); g.globalAlpha = 1; }
      else if (p.f === 'bolha') { const r = p.s * (0.6 + 0.5 * Math.min(1, u * 3)); g.globalAlpha = 1 - u * u; g.beginPath(); g.arc(p.x + Math.sin(p.age / 90 + p.rot) * 4, p.y, r, 0, PI2); g.lineWidth = 1.8; g.strokeStyle = AQUA; g.stroke(); g.beginPath(); g.arc(p.x + Math.sin(p.age / 90 + p.rot) * 4 - r * 0.3, p.y - r * 0.3, Math.max(1, r * 0.22), 0, PI2); g.fillStyle = '#ffffff'; g.fill(); g.globalAlpha = 1; }
      else if (p.f === 'escama') { g.save(); g.globalAlpha = sa; g.translate(p.x, p.y); g.rotate(p.rot); g.beginPath(); g.arc(0, 0, p.s, Math.PI, 0); g.lineTo(0, p.s * 0.6); g.closePath(); g.fillStyle = p.cor; g.fill(); g.lineWidth = 1.2; g.strokeStyle = TINTA; g.stroke(); g.restore(); }
      else if (p.f === 'gosma') { g.save(); g.globalAlpha = sa; g.translate(p.x, p.y); g.rotate(p.rot); g.beginPath(); g.ellipse(0, 0, p.s, p.s * 0.75, 0, 0, PI2); g.fillStyle = p.cor || LIMA; g.fill(); g.lineWidth = 1.5; g.strokeStyle = TINTA; g.stroke(); g.beginPath(); g.arc(-p.s * 0.3, -p.s * 0.25, p.s * 0.25, 0, PI2); g.fillStyle = 'rgba(255,255,255,.8)'; g.fill(); g.restore(); }
      else if (p.f === 'fumaca') { const r = p.s * (0.6 + 0.9 * easeOut(Math.min(1, u * 1.5))); g.save(); g.globalAlpha = (1 - ease(u)) * 0.9; [[0, 0, 1], [0.7, 0.2, 0.7], [-0.65, 0.25, 0.72]].forEach(function (c) { g.beginPath(); g.arc(p.x + c[0] * r, p.y + c[1] * r, r * c[2] + 2, 0, PI2); g.fillStyle = TINTA; g.fill(); }); [[0, 0, 1], [0.7, 0.2, 0.7], [-0.65, 0.25, 0.72]].forEach(function (c) { g.beginPath(); g.arc(p.x + c[0] * r, p.y + c[1] * r, r * c[2], 0, PI2); g.fillStyle = '#b9c0c8'; g.fill(); }); g.restore(); }
      else if (p.f === 'estrela') { g.save(); g.globalAlpha = sa; g.fillStyle = p.cor; g.lineWidth = 1.5; g.strokeStyle = TINTA; g.translate(p.x, p.y); g.rotate(p.rot); g.beginPath(); for (let i = 0; i < 10; i++) { const an = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? s * 0.45 : s; i ? g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr) : g.moveTo(Math.cos(an) * rr, Math.sin(an) * rr); } g.closePath(); g.fill(); g.stroke(); g.restore(); }
      else brilho(g, p.x, p.y, s * 2.5, 1 - u, p.cor);
    }
  }
  function faiscas(PT, x, y, n, e, cores) { for (let i = 0; i < n; i++) { const a = rnd(0, PI2), v = rnd(220, 620) * e; pt(PT, { f: 'risco', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 3, s: rnd(1.8, 3.2) * e, life: rnd(180, 340), cor: (cores || ['#ffffff', '#e6fbff', NEON])[i % 3] }); } }
  function respingo(PT, x, y, n, e, v0) { for (let i = 0; i < n; i++) { const a = rnd(-Math.PI * 0.95, -Math.PI * 0.05) + (i % 4 === 0 ? Math.PI : 0), v = rnd(0.35, 1) * (v0 || 460) * e; pt(PT, { f: 'gota', x: x + rnd(-6, 6) * e, y: y + rnd(-6, 6) * e, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 1300 * e, atr: 0.5, s: rnd(2.5, 5.5) * e, life: rnd(550, 900), cor: i % 5 ? AQUA : '#e6fbff' }); } }
  function bolhas(PT, x, y, n, e, esp) { for (let i = 0; i < n; i++) pt(PT, { f: 'bolha', x: x + rnd(-1, 1) * (esp || 30) * e, y: y + rnd(-0.5, 0.5) * (esp || 30) * e, vx: rnd(-20, 20), vy: -rnd(40, 110) * e, atr: 0.5, s: rnd(4, 11) * e, rot: rnd(0, 6), life: rnd(800, 1400), age: -rnd(0, 150) }); }
  function escamas(PT, x, y, n, e, pal) { for (let i = 0; i < n; i++) { const a = rnd(0, PI2), v = rnd(140, 380) * e; pt(PT, { f: i % 3 ? 'escama' : 'estrela', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 100 * e, ay: 700 * e, atr: 1, s: rnd(3.5, 7) * e, rot: rnd(0, 6), vr: rnd(-8, 8), life: rnd(500, 850), cor: i % 3 ? pal[i % 2] : [NEON, VIOLETA, '#ffffff'][i % 3] }); } }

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
  function cutin(g, W, H, cy, bh, img, u, sai, t, lado, txt) {   // close do olhar de canto: fundo lima e verde com linhas de velocidade e uma grade de nave
    const e = easeOut(clamp(u)), o = ease(clamp(sai)); if (e <= 0.001 || o >= 0.999) return;
    const desl = (1 - e) * -W * lado + o * W * lado, bw = Math.hypot(W, H) * 1.2;
    g.save(); g.translate(W / 2 + desl, cy); g.rotate(-0.07 * lado);
    g.fillStyle = TINTA; g.fillRect(-bw / 2, -bh / 2 - bh * 0.09, bw, bh * 1.18);
    g.save(); g.beginPath(); g.rect(-bw / 2, -bh / 2, bw, bh); g.clip();
    const bg = g.createLinearGradient(0, -bh / 2, 0, bh / 2); bg.addColorStop(0, VERDE); bg.addColorStop(0.65, '#5fe8a8'); bg.addColorStop(1, MENTA); g.fillStyle = bg; g.fillRect(-bw / 2, -bh / 2, bw, bh);
    g.save(); g.globalAlpha = 0.18; g.strokeStyle = TINTA; g.lineWidth = 1; const pas = bh * 0.18; for (let x = -bw / 2 - ((t * 0.08) % pas); x < bw / 2; x += pas) { g.beginPath(); g.moveTo(x, -bh / 2); g.lineTo(x, bh / 2); g.stroke(); } for (let y = -bh / 2; y < bh / 2; y += pas) { g.beginPath(); g.moveTo(-bw / 2, y); g.lineTo(bw / 2, y); g.stroke(); } g.restore();
    g.save(); g.globalAlpha = 0.6; linhasVel(g, 0, 0, bw, bh, 44, bh * 0.42, '#f4ffd0', 21, 1); g.restore();
    if (img && img.naturalWidth) {
      const bb = caixaArte(img), iw = img.naturalWidth, ih = img.naturalHeight, fw = (bb.x1 - bb.x0) * iw, fh = (bb.y1 - bb.y0) * ih;
      const sx = bb.x0 * iw + CORTE.x * fw, sy = bb.y0 * ih + CORTE.y * fh, sw = CORTE.w * fw, sh = CORTE.h * fh;
      const dh = bh * 1.12, dw = dh * sw / sh, dx = -dw / 2 + lado * bw * 0.02 + Math.sin(t / 250) * 3 - lado * (t % 2000) * 0.012, dy = -dh / 2;
      try { g.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh); } catch (err) { /* imagem indisponível */ }
      const vg = g.createLinearGradient(dx, 0, dx + dw, 0); vg.addColorStop(0, 'rgba(125,255,138,1)'); vg.addColorStop(0.12, 'rgba(125,255,138,0)'); vg.addColorStop(0.88, 'rgba(125,255,138,0)'); vg.addColorStop(1, 'rgba(125,255,138,1)'); g.fillStyle = vg; g.fillRect(dx - 1, -bh / 2, dw + 2, bh);
      const k = forma(t, 120, 520); if (k > 0.02) { const ox = dx + dw * ((ARTE.olhoD.x - CORTE.x) / CORTE.w), oy = dy + dh * ((ARTE.olhoD.y - CORTE.y) / CORTE.h); kira(g, ox, oy, bh * 0.4 * k, k, t / 200, ROXO_RGB); }
    }
    if (txt) textoM(g, txt, -lado * Math.min(W, bw) * 0.32, bh * 0.08, bh * 0.4 * pop(clamp(u * 1.3 - 0.2)), -0.06, '#ffffff', NEON, ROXO);
    g.restore();
    g.fillStyle = '#ffffff'; g.fillRect(-bw / 2, -bh / 2 - 3, bw, 3); g.fillRect(-bw / 2, bh / 2, bw, 3);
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
    g.globalAlpha = 1 - saiC; const mw = Math.min(P.W / 2, medir(g, texto, tam) * kk / 2 + tam * 0.25); textoM(g, texto, clamp(x, mw, P.W - mw), clamp(y, tam, P.H - tam), tam * kk, -0.08, c1 || '#ffffff', c2 || '#d9d6cf', sombraC || VERMELHO); g.globalAlpha = 1;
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
  function rodar(FIM, evs, desenhar, limpar, calmo) {   // linha do tempo + hit-stop + câmera lenta + quadros de impacto + mundo perdendo a cor
    return new Promise(function (resolve) {
      const W = global.innerWidth, H = global.innerHeight, dpr = Math.min(global.devicePixelRatio || 1, 2);
      const cv = document.createElement('canvas'); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99999 });
      document.body.appendChild(cv);
      const g = cv.getContext('2d'), P = { g: g, cv: cv, W: W, H: H, t: 0, r: 0, dt: 0, hs: 0, tremor: 0, sx: 0, sy: 0, imps: [], calmo: calmo, l0: 0, l1: 0, lf: 1, mono: 0, ger: GERACAO };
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
      function quadro(agora) {
        const real = Math.min(0.05, Math.max(0, (agora - ult) / 1000)); ult = agora; P.r += real * 1000;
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
        if (P.t < FIM && P.ger === GERACAO) global.requestAnimationFrame(quadro);
        else { try { limpar(P); } catch (e) { console.error(e); } cv.remove(); if (filtro) filtro.remove(); resolve(); }
      }
      global.requestAnimationFrame(quadro);
    });
  }

  /* ═════════ SOM (água, bolhas, peixes e o disco voador) ═════════ */
  let ac, bus, ruido;
  function audio(vol) {
    const C = global.AudioContext || global.webkitAudioContext;
    if (!C) return null;
    if (!ac) {
      ac = new C(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.25;
      const mestre = ac.createGain(), lim = ac.createWaveShaper(), cl = new Float32Array(2048); mestre.gain.value = 0.85; for (let i = 0; i < 2048; i++) cl[i] = Math.tanh(1.5 * (i / 1023.5 - 1)); lim.curve = cl;
      bus = ac.createGain(); bus.connect(comp); comp.connect(mestre); mestre.connect(lim); lim.connect(ac.destination);
      const n = Math.floor(ac.sampleRate * 2.4), ir = ac.createBuffer(2, n, ac.sampleRate);   // eco de caverna molhada
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
      const cv = ac.createConvolver(); cv.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.26; bus.connect(cv); cv.connect(wet); wet.connect(comp);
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
  function crepita(t, dur, vol, freq) {   // estalos (motor engasgando)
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
  function bloops(t, n, span, vol) { for (let i = 0; i < n; i++) { const f = rnd(500, 1100), d = t + Math.random() * span; tom(d, 'sine', f, f * rnd(1.5, 2.1), rnd(0.05, 0.1), vol * rnd(0.6, 1)); } }   // bolhas subindo
  function sino(t, f, vol, dur) { [[1, 1], [2.01, 0.35], [3.98, 0.15]].forEach(function (p) { tom(t, 'sine', f * p[0], f * p[0] * 0.998, (dur || 1.2) / (p[0] > 1 ? 1.6 : 1), vol * p[1], null, 0.004); }); }
  function teremim(t, f0, f1, dur, vol) {   // o "uuuu" de alien: seno com vibrato
    const o = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); lfo.frequency.value = 7; lg.gain.value = f0 * 0.035; lfo.connect(lg); lg.connect(o.frequency);
    env(g, t, Math.min(0.08, dur * 0.3), dur, vol); o.connect(g); g.connect(bus); o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  }
  const Som = {
    faixa(t) { tom(t, 'sine', 170, 48, 0.2, 0.38); sopro(t, 0.14, 900, 3200, 0.9, 0.24, 0.05); tom(t + 0.01, 'square', 660, 660, 0.05, 0.03); },
    cutin(t) { [1760, 2640, 3520].forEach(function (f, i) { tom(t + i * 0.012, 'sine', f, f * 0.995, 0.5 / (i + 1), 0.06 / (i + 1)); }); sopro(t, 0.28, 1200, 6500, 0.8, 0.13, 0.25, 'highpass'); },
    alien(t) { teremim(t, 520, 880, 0.45, 0.07); teremim(t + 0.05, 780, 1320, 0.4, 0.035); },
    braco(t, i) { tom(t, 'sine', 380 + (i || 0) * 90, 900 + (i || 0) * 120, 0.09, 0.1); sopro(t, 0.08, 1500, 3500, 1.2, 0.12, 0.01); bloops(t, 2, 0.08, 0.05); },   // o braço saindo (pop molhado)
    balanco(t, i) { const k = (i || 0) % 2; passagem(t, 0.16, 700 + k * 400, 3800, 1100, 1.2, 0.36, 0.75); tom(t, 'sine', 400 + k * 90, 900 + k * 120, 0.15, 0.06); },
    plaft(t, k) { const s = (k || 1) * 1.4; sopro(t, 0.09, 1100, 500, 1.2, 0.6 * s, 0.001); tom(t, 'sine', 190, 70, 0.18, 0.46 * s); tom(t + 0.01, 'triangle', 600, 1500, 0.1, 0.07 * s); sopro(t + 0.02, 0.3, 3200, 1400, 0.8, 0.3 * s, 0.004); sopro(t + 0.02, 0.18, 5000, 8000, 0.7, 0.12 * s, 0.004, 'highpass'); bloops(t + 0.05, 4, 0.3, 0.05 * s); },
    nota(t, i) { sino(t + 0.02, [1046.5, 1174.7, 1318.5, 1568][(i || 0) % 4], 0.06, 0.8); },
    poder(t) { for (let i = 0; i < 4; i++) tom(t + i * 0.07, 'sine', 400 + i * 150, 800 + i * 220, 0.18, 0.08); sopro(t, 0.4, 1500, 5000, 1.5, 0.16, 0.2); teremim(t + 0.1, 440, 990, 0.6, 0.05); },
    redemoinho(t, d) { bloops(t, 14, d, 0.06); sopro(t, d, 600, 3500, 1.2, 0.2, d * 0.6); tom(t, 'triangle', 260, 520, d, 0.05, null, d * 0.6); },
    estouro(t) { sopro(t, 0.6, 3200, 900, 0.8, 0.5, 0.004); sopro(t, 0.3, 5000, 8000, 0.7, 0.2, 0.004, 'highpass'); tom(t, 'sine', 150, 45, 0.5, 0.55); [1046.5, 1318.5, 1568, 2093].forEach(function (f, i) { sino(t + 0.01 + i * 0.03, f, 0.07, 1.4); }); bloops(t + 0.05, 6, 0.4, 0.06); },
    volta(t) { sopro(t, 0.3, 2400, 600, 1.2, 0.2, 0.15); },
    gelatina(t, k) { const s = (k || 1) * 1.7; sopro(t, 0.1, 3000, 1100, 1, 0.5 * s, 0.001); tom(t, 'sine', 170, 65, 0.22, 0.45 * s); tom(t + 0.02, 'sine', 300, 520, 0.18, 0.08 * s); tom(t + 0.1, 'sine', 260, 440, 0.16, 0.06 * s); sopro(t + 0.03, 0.25, 3200, 1400, 0.8, 0.2 * s, 0.004); },   // blorp
    disco(t, d) { for (let i = 0; i < 8; i++) teremim(t + i * (d / 8), 330 + (i % 2) * 40, 360 + (i % 2) * 40, d / 8 + 0.05, 0.08); tom(t, 'sawtooth', 70, 72, d, 0.06, [500, 500], 0.3); },   // o zumbido do disco
    raio(t, d) { sopro(t, d, 400, 4500, 1.2, 0.3, d * 0.5); tom(t, 'sawtooth', 110, 330, d, 0.06, [800, 800], d * 0.5); for (let i = 0; i < 10; i++) tom(t + i * d / 10, 'sine', 330 + i * 55, (330 + i * 55) * 1.35, 0.17, 0.09); },
    engole(t) { tom(t, 'sine', 300, 900, 0.1, 0.32); tom(t + 0.1, 'sine', 900, 240, 0.12, 0.26); bloops(t + 0.05, 3, 0.15, 0.06); },   // blup
    engasga(t) { for (let i = 0; i < 4; i++) { crepita(t + i * 0.09, 0.07, 0.32, 1200); tom(t + i * 0.09, 'square', 90, 60, 0.06, 0.07); } },   // cof-cof do motor
    zarpa(t) { passagem(t, 0.4, 600, 5200, 2600, 1.6, 0.6, 0.5); teremim(t, 700, 1800, 0.4, 0.09); },
    plim(t) { tom(t, 'sine', 900, 2400, 0.12, 0.26); sino(t + 0.02, 2093, 0.16, 1.6); sino(t + 0.05, 1568, 0.11, 1.4); }
  };
  function sonoriza(op) { return function (nome, a) { if (!op.som || !audio(op.volume)) return; try { Som[nome](ac.currentTime + 0.01, a); } catch (e) { console.error(e); } }; }

  /* ═════════ CENAS ═════════ */
  function ombro(rc, i, dx, dy) { const o = OMBROS[i % 4]; return { x: rc.left + rc.width * (0.5 + o.x) + (dx || 0), y: rc.top + rc.height * (0.5 + o.y) + (dy || 0) }; }

  /* FISH e CARDUME: os braços saem com os peixes, o DD-X avança e distribui peixadas (o Cardume fecha com o redemoinho) */
  function luta(dd, alvo, op, calmo, cardume) {
    const W = global.innerWidth, H = global.innerHeight, rC = caixaTela(dd), rT = caixaTela(alvo), CC = centro(rC), CT = centro(rT), e = escDe(rC), et = escDe(rT);
    const som = sonoriza(op), sC = guarda(dd), sT = guarda(alvo), fC = filtroBase(dd), fT = filtroBase(alvo), arte = arteDe(dd), img = arte.img;   // Patch da arena
    const danos = Array.isArray(op.danos) ? op.danos : null;   // Patch da arena: dano real de cada peixada (0/null = esquiva, Parry ou bloqueio)
    const N = clamp(op.golpes || (danos ? danos.length : 0) || (cardume ? 4 : 2), 1, 8), dano = op.dano === undefined ? (cardume ? 70 : 75) : op.dano;
    const danoDe = k => danos ? (danos[k] > 0 ? danos[k] : null) : dano;
    const titulo = op.titulo === false ? null : (op.titulo === true || op.titulo == null ? (cardume ? 'CARDUME' : 'FISH') : String(op.titulo));
    const usaCut = op.cutin !== false && !calmo && !!img, dxT = CT.x - CC.x, dyT = CT.y - CC.y, dist = Math.hypot(dxT, dyT) || 1, ux = dxT / dist, uy = dyT / dist, lado = dxT >= 0 ? 1 : -1;
    const avanco = Math.max(0, dist - (rT.height + rC.height) * 0.5 * 0.95) * 0.6, D = { x: ux * avanco, y: uy * avanco };
    const LU = pontoArte(dd, ARTE.lua), Lf = clamp(rC.width * 0.62, 48, 150), wb = clamp(rC.width * 0.085, 7, 18);
    const nb = cardume ? 4 : 2, tOlho = 90, tBraco = 200, iBraco = cardume ? 90 : 120, tCut = 300, dCut = 620;
    const tDash = usaCut ? tCut + dCut - 60 : tBraco + nb * iBraco + 220, dDash = 190, iG = cardume ? 170 : 270, dSw = cardume ? 100 : 125;
    const golpes = []; for (let k = 0; k < N; k++) golpes.push({ k: k, t0: tDash + dDash + 60 + k * iG });
    golpes.forEach(function (G) { G.tHit = G.t0 + dSw * 0.72; G.t1 = G.t0 + dSw; });
    const ultimo = golpes[N - 1].tHit, tCard = cardume ? ultimo + 240 : null, dCard = 760, tEst = cardume ? tCard + dCard : null, tVolta = (cardume ? tEst + 300 : ultimo + 380), dVolta = 300, FIM = tVolta + dVolta + 650;
    const fh = clamp(Math.min(W, H) * 0.085, 40, 64), fw = Math.min(W - 24, fh * 7.6), fy = clamp(Math.min(rC.top, rT.top) - fh * 0.85, fh * 0.75 + 6, H - fh), fx = (CC.x + CT.x) / 2;
    const bh = clamp(Math.min(W, H) * 0.24, 86, 200), by = clamp((CC.y + CT.y) / 2, bh * 0.62 + 6, H - bh * 0.62 - 6);
    const PT = [], AN = [], CR = [], NUM = [], HIST = [], BR = [];
    for (let i = 0; i < nb; i++) BR.push({ i: i, pal: PEIXES[(cardume ? i : i * 2 + 1) % 4], t0: tBraco + i * iBraco, tonto: -1e9, ap: 1 });
    golpes.forEach(function (G) { G.b = cardume ? BR[[0, 3, 1, 2][G.k % 4] % nb] : BR[G.k % 2]; });
    let flash = 0, letras = null, tLet = 0, final = null, rede = null;
    const ev = [
      { t: 20, fn: function () { if (titulo) som('faixa'); } },
      { t: tOlho, fn: function () { som(cardume ? 'poder' : 'alien'); } },
      { t: tCut, fn: function () { if (usaCut) som('cutin'); } },
      { t: tDash, fn: function () { som('balanco', 1); } },
      { t: tVolta, fn: function () { som('volta'); } }
    ];
    BR.forEach(function (b) { ev.push({ t: b.t0, fn: function (P) { som('braco', b.i); const S = ombro(rC, b.i); respingo(PT, S.x, S.y, 4, e, 200); AN.push({ t0: P.t, x: S.x, y: S.y, r0: 4 * e, r1: 40 * e, cor: cardume ? VIOLETA : AQUA, w: 3 * e, dur: 360 }); } }); });
    golpes.forEach(function (G) {
      ev.push({ t: G.t0, fn: function () { som('balanco', G.k); } });
      ev.push({ t: G.tHit, fn: function (P) {
        if (danos && danoDe(G.k) == null) {   // Patch da arena: peixada que não entrou (a arena mostra a esquiva/o Parry)
          G.feito = true; G.erra = true; G.ponto = { x: CT.x, y: CT.y }; som('balanco', G.k); respingo(PT, CT.x, CT.y, 6, et, 300);
          if (op.onImpacto) { try { op.onImpacto({ golpe: G.k + 1, dano: 0 }); } catch (x2) { console.error(x2); } }
          return;
        }
        const dano = danoDe(G.k);
        G.feito = true; G.b.tonto = P.t; const x = CT.x + rnd(-0.12, 0.12) * rT.width, y = CT.y + rnd(-0.1, 0.06) * rT.height, esc = cardume ? 0.75 + G.k * 0.1 : 0.9 + G.k * 0.15;
        som('plaft', esc); som('nota', G.k); flash = 1; P.hit(cardume ? 55 : 80); P.tremor = Math.max(P.tremor, 7 + 3 * G.k);
        if (!calmo && (G.k === N - 1 || !cardume)) P.impacto(G.k === N - 1 ? [['neg', 35], ['pos', 40]] : [['pos', 35]], x, y);
        CR.push({ x: x, y: y, R: rT.width * 0.55 * esc, t0: P.t, dur: 460, seed: 11 + G.k });
        AN.push({ t0: P.t, x: x, y: y, r0: 10 * et, r1: (150 + 30 * G.k) * et, cor: AQUA, w: 5 * et, dur: 440 }, { t0: P.t + 40, x: x, y: y, r0: 10 * et, r1: (110 + 20 * G.k) * et, cor: '#ffffff', w: 3 * et, dur: 320 });
        respingo(PT, x, y, 14 + 3 * G.k, et, 480); bolhas(PT, x, y, 5, et, 26); escamas(PT, x, y, 8, et, G.b.pal); faiscas(PT, x, y, 8, et);
        letras = letrasDe(P.g, cardume ? (G.k === N - 1 ? 'PLAFT!!' : 'PLAFT!') : (G.k ? 'SPLASH!' : 'PLAFT!'), clamp((50 + 6 * G.k) * et, 30, 84), 7 + G.k); tLet = P.t; G.ponto = { x: x, y: y };
        if (dano != null && dano !== false) NUM.push({ t0: P.t + 60, txt: '−' + dano, x: CT.x + (G.k % 2 ? -1 : 1) * rT.width * 0.28, y: CT.y - rT.height * (0.08 + 0.1 * (G.k % 3)), tam: clamp((40 + 4 * G.k) * et, 26, 70) });
        if (op.onImpacto) { try { op.onImpacto({ golpe: G.k + 1, dano: dano }); } catch (x2) { console.error(x2); } }
      } });
    });
    if (cardume) {
      ev.push({ t: tCard, fn: function (P) { som('redemoinho', dCard / 1000); rede = { t0: P.t, peixes: [] }; for (let i = 0; i < 14; i++) rede.peixes.push({ a0: i / 14 * PI2, lane: rnd(0.85, 1.15), off: rnd(-0.25, 0.25), pal: PEIXES[i % 4], sz: rnd(0.8, 1.2) }); } });
      ev.push({ t: tEst, fn: function (P) {
        final = P.t; som('estouro'); flash = 1.2; P.hit(110); P.tremor = 16;
        P.impacto([['inv', 40], ['pos', 50]], CT.x, CT.y, function (g, tinta) { g.fillStyle = tinta; estrelaDentada(g, CT.x, CT.y, rT.height * 0.75, 16, 0.2, 41, 0.4); g.fill(); });
        CR.push({ x: CT.x, y: CT.y, R: rT.width * 1.1, t0: P.t, dur: 620, seed: 61 });
        AN.push({ t0: P.t, x: CT.x, y: CT.y, r0: 20 * et, r1: 320 * et, cor: AQUA, w: 8 * et, dur: 620 }, { t0: P.t + 60, x: CT.x, y: CT.y, r0: 20 * et, r1: 260 * et, cor: NEON, w: 5 * et, dur: 560 }, { t0: P.t + 110, x: CT.x, y: CT.y, r0: 20 * et, r1: 200 * et, cor: '#ffffff', w: 3 * et, dur: 420 });
        respingo(PT, CT.x, CT.y, 36, et, 700); bolhas(PT, CT.x, CT.y, 12, et, 60); escamas(PT, CT.x, CT.y, 16, et, ['#ff9a5a', '#3fd0ff']); faiscas(PT, CT.x, CT.y, 18, et);
        letras = letrasDe(P.g, 'KA-SPLASH!!', clamp(60 * et, 34, 92), 77); tLet = P.t;
        if (op.onFinal) { try { op.onFinal(); } catch (x2) { console.error(x2); } }
      } });
    }
    function pose(t) {   // o DD-X: prepara, avança, recua um pouquinho a cada peixada e volta
      if (t < tDash) { const p = ease(clamp((t - tBraco) / 300)); return { x: -ux * 6 * e * p, y: -uy * 6 * e * p + Math.sin(t / 160) * 1.5 * p, r: -lado * 3 * p, k: 1 + 0.03 * p }; }
      if (t < tDash + dDash) { const u = easeOut(clamp((t - tDash) / dDash)); return { x: lerp(-ux * 6 * e, D.x, u), y: lerp(-uy * 6 * e, D.y, u), r: lerp(-lado * 3, lado * 4, u), k: 1.05 }; }
      if (t < tVolta) { let rec = 0; golpes.forEach(function (G) { rec = Math.max(rec, forma(t - G.tHit, 20, 180)); }); return { x: D.x - ux * 10 * e * rec, y: D.y - uy * 10 * e * rec, r: lado * (4 - 3 * rec), k: 1.05 }; }
      const u = ease(clamp((t - tVolta) / dVolta)); return { x: D.x * (1 - u), y: D.y * (1 - u) - Math.sin(Math.PI * u) * rC.height * 0.1, r: lado * 4 * (1 - u), k: 1 + 0.05 * (1 - u) };
    }
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 400)) / 400));
      flash = Math.max(0, flash - dt * 3.4);
      const po = pose(t);
      dd.style.translate = po.x.toFixed(1) + 'px ' + po.y.toFixed(1) + 'px'; dd.style.rotate = po.r.toFixed(2) + 'deg'; dd.style.scale = po.k.toFixed(3); dd.style.zIndex = '7';
      const gl = forma(t - tOlho, 60, cardume ? 900 : 600); dd.style.filter = fC + (gl > 0.02 ? 'drop-shadow(0 0 ' + (16 * gl).toFixed(1) + 'px rgba(' + ROXO_RGB + ',' + (0.85 * gl).toFixed(2) + '))' : '');
      let kb = 0, fl = 0; golpes.forEach(function (G) { if (G.feito && !G.erra) { kb = Math.max(kb, forma(t - G.tHit, 20, 240)); fl = Math.max(fl, forma(t - G.tHit, 8, 160)); } });
      if (final != null) { kb = Math.max(kb, 1.4 * forma(t - final, 20, 380)); fl = Math.max(fl, forma(t - final, 8, 260)); }
      if (kb > 0.01 || fl > 0.01) { alvo.style.translate = (ux * 14 * et * kb + (calmo ? 0 : rnd(-3, 3) * fl)).toFixed(1) + 'px ' + (uy * 14 * et * kb).toFixed(1) + 'px'; alvo.style.rotate = (lado * 5 * kb).toFixed(2) + 'deg'; alvo.style.filter = fT + (fl > 0.02 ? 'brightness(' + (1 + 0.5 * fl).toFixed(2) + ') saturate(' + (1 + fl).toFixed(2) + ') hue-rotate(' + (25 * fl).toFixed(0) + 'deg)' : ''); }
      else { alvo.style.translate = sT.translate; alvo.style.rotate = sT.rotate; alvo.style.filter = sT.filter; }
      alvo.style.zIndex = '6';
      const CCa = { x: CC.x + po.x, y: CC.y + po.y }, rCa = { left: rC.left + po.x, top: rC.top + po.y, width: rC.width, height: rC.height };
      penumbra(g, P.W, P.H, 0.42 * ease(clamp(t / 260)) * sai, [{ x: CCa.x, y: CCa.y, rx: rC.width * 1.1, ry: rC.height * 0.85 }, { x: CT.x, y: CT.y, rx: rT.width * 0.95, ry: rT.height * 0.8 }]);
      vinheta(g, P.W, P.H, 0.42 * ease(clamp(t / 400)) * sai);
      if (titulo) faixa(g, P.W, fx, fy, fw, fh, titulo, cardume ? (dano != null && dano !== false ? dano + ' × ' + N : N + ' BRAÇOS') : (dano != null && dano !== false ? 'ATK ' + dano + ' × ' + N : 'PEIXADA × ' + N), (t - 20) / 170, (t - (tDash + 40)) / 200, cardume ? [ROXO, '#3a1580', '#0f6b4a'] : ['#3fbf7a', '#0f5a3e', ROXO]);
      /* a lua roxa da testa brilhando (no Cardume, a lua grande girando atrás) */
      if (gl > 0.02) { const L2 = { x: LU.x + po.x, y: LU.y + po.y }; kira(g, L2.x, L2.y, rC.width * 0.24 * gl, gl, t / 200, ROXO_RGB); }
      if (cardume && t > tOlho && t < tVolta + 200) { const a = ease(clamp((t - tOlho) / 300)) * (1 - ease(clamp((t - tVolta) / 200))), r = clamp(rC.width * 0.2, 16, 46); brilho(g, CCa.x, CCa.y, rC.width * 1.1, 0.35 * a, ROXO_RGB); luaRoxa(g, CCa.x, Math.max(r * 1.3, rCa.top - r * 1.1) + Math.sin(t / 200) * 3, r * pop(clamp((t - tOlho) / 260)), -0.3 + Math.sin(t / 400) * 0.25, a, 0.8); }
      if (t >= tDash && t < tVolta + dVolta) { HIST.push({ x: po.x, y: po.y }); if (HIST.length > 10) HIST.shift(); } else if (HIST.length) HIST.shift();
      if (t >= tDash && t < tDash + dDash + 80 && img && img.naturalWidth) for (let i = 0; i < HIST.length - 1; i += 2) { const h = HIST[i], a = 0.28 * (i + 1) / HIST.length; g.save(); g.globalAlpha = a; g.globalCompositeOperation = 'lighter'; const rI = arte.el.getBoundingClientRect(); try { g.drawImage(img, rI.left - po.x + h.x, rI.top - po.y + h.y, rI.width, rI.height); } catch (x2) { /* imagem indisponível */ } g.restore(); }
      if (t > tDash && t < tDash + dDash + 60) { g.save(); g.globalAlpha = 0.5; linhasParalelas(g, ux, uy, P.W, P.H, 26, 'rgba(240,255,200,.6)', 5, (t / 300) % 1); g.restore(); }
      aneis(g, AN, t);
      CR.forEach(function (c) { coroa(g, c.x, c.y, c.R, (t - c.t0) / c.dur, c.seed); });
      /* os braços com os peixes */
      BR.forEach(function (b) {
        if (t < b.t0) return;
        const S = ombro(rCa, b.i), lb = b.i % 2 ? 1 : -1, ap = pop(clamp((t - b.t0) / 200)) * (1 - ease(clamp((t - tVolta - 60) / (dVolta * 0.8))));
        if (ap <= 0.01) return;
        let ang = -Math.PI / 2 + lb * (0.95 + 0.15 * Math.sin(t / 130 + b.i)) + (b.i > 1 ? lb * 0.4 : 0), La = rC.height * 0.26, sw = null;
        golpes.forEach(function (G) {   // a peixada: o braço estica até o alvo e varre (de trás para a frente, passando por ele)
          if (G.b !== b || t < G.t0 - 140 || t > G.t1 + 220) return;
          const tg = { x: CT.x - S.x, y: CT.y - S.y }, dT = Math.hypot(tg.x, tg.y), phi = Math.atan2(tg.y, tg.x), lad = Math.cos(phi - 1.7) * lb >= Math.cos(phi + 1.7) * lb ? 1 : -1, a0 = phi - lad * 1.7, a1 = phi + lad * 0.45, Lr = clamp(dT - Lf * 0.5, rC.height * 0.22, rC.height * 1.4);
          if (t < G.t0) { const u = ease(clamp((t - (G.t0 - 140)) / 140)); ang = lerp(ang, a0, u); La = lerp(La, Math.min(Lr, rC.height * 0.42), u); }
          else if (t < G.t1) { const u = (t - G.t0) / dSw, q = u < 0.72 ? easeIn(u / 0.72) * 0.72 : u; ang = lerp(a0, a1, q / 1); La = lerp(Math.min(Lr, rC.height * 0.42), Lr, clamp(q / 0.6)); sw = { a0: a0, a: ang, Lr: La }; }
          else { const u = ease(clamp((t - G.t1) / 220)); ang = lerp(a1, ang, u); La = lerp(Lr * 0.8, La, u); if (t - G.t1 < 140) sw = { a0: a0, a: a1, Lr: Lr, sai: (t - G.t1) / 140 }; }
        });
        if (sw) arcoAgua(g, S.x, S.y, sw.Lr * 0.9, sw.Lr + Lf * 1.05, sw.a0, sw.a, (sw.sai == null ? 1 : 1 - sw.sai) * 0.95, 31 + b.i);
        const M = { x: S.x + Math.cos(ang) * La * ap, y: S.y + Math.sin(ang) * La * ap }, sq = forma(t - b.tonto, 15, 200);
        braco(g, S, M, -lb * La * 0.18, wb * ap, 1);
        peixe(g, M.x + Math.cos(ang) * Lf * 0.38 * ap, M.y + Math.sin(ang) * Lf * 0.38 * ap, Lf * ap, ang + Math.sin(t / 90 + b.i) * 0.08, b.pal, t + b.i * 40, 1 - 0.28 * sq, 1 + 0.45 * sq, t - b.tonto < 900, 1);
      });
      /* o cardume em redemoinho (Cardume) */
      if (rede) {
        const s = t - rede.t0, k = clamp(s / (dCard * 0.92)), out = final != null ? clamp((t - final) / 420) : 0, R0 = Math.max(rT.width, rT.height) * 0.85, sz = Math.max(18, Math.min(rT.width, rT.height) * 0.26);
        if (out < 1) {
          g.save(); g.globalAlpha = (1 - out) * clamp(s / 150) * 0.85; g.lineCap = 'round';
          for (let j = 0; j < 3; j++) { g.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40, an = s / 140 + j * PI2 / 3 + u * 4, rr = lerp(R0 * 1.05, R0 * 0.25, u) * (1 - 0.45 * easeOut(k)); i ? g.lineTo(CT.x + Math.cos(an) * rr, CT.y + Math.sin(an) * rr * 0.8) : g.moveTo(CT.x + Math.cos(an) * rr, CT.y + Math.sin(an) * rr * 0.8); } g.lineWidth = 9; g.strokeStyle = 'rgba(26,16,34,.6)'; g.stroke(); g.lineWidth = 5; g.strokeStyle = 'rgba(' + AGUA + ',.9)'; g.stroke(); }
          g.restore();
          rede.peixes.forEach(function (f) {
            const ang = f.a0 + s / 1000 * 7.5 * (0.9 + 0.2 * f.lane), rad = (lerp(R0 * f.lane, R0 * 0.45, easeOut(k)) + out * out * R0 * 2.4) * (1 + 0.06 * Math.sin(s / 100 + f.a0));
            peixe(g, CT.x + Math.cos(ang) * rad, CT.y + Math.sin(ang) * rad * 0.8, sz * f.sz, ang + Math.PI / 2 + f.off, f.pal, s + f.a0 * 100, 1, 1, out > 0, clamp(s / 150) * (1 - out));
          });
        }
      }
      passoPt(PT, dt); desenharPt(g, PT);
      golpes.forEach(function (G) { if (!G.feito || G.erra || t - G.tHit > 180) return; const s = t - G.tHit, kk = s < 60 ? lerp(0.3, 1.1, s / 60) : lerp(1.1, 0.8, (s - 60) / 120); g.save(); g.fillStyle = '#ffffff'; estrelaDentada(g, G.ponto.x, G.ponto.y, (70 + 12 * G.k) * et * kk, 11, 0.3 + G.k, 5 + G.k, 0.42); g.lineJoin = 'round'; g.lineWidth = 5 * et; g.strokeStyle = TINTA; g.stroke(); g.fill(); g.fillStyle = AQUA; estrelaDentada(g, G.ponto.x, G.ponto.y, 30 * et * kk, 8, 0.5, 9, 0.45); g.fill(); g.restore(); });
      if (flash > 0.01) brilho(g, CT.x, CT.y, 150 * et, Math.min(1, flash), AGUA);
      if (letras) desenharLetras(g, P, letras, CT.x, Math.max(56, rT.top - 16 * et), t - tLet, clamp(56 * et, 32, 90), 3 * et, '#ffffff', AQUA, final != null ? ROXO : '#0f5a3e', 620);
      NUM.forEach(function (n) { numero(g, P, n.txt, n.x, n.y, t - n.t0, n.tam); });
      if (cardume) golpes.forEach(function (G) { if (!G.feito) return; const s = t - G.tHit; if (s > 600 || (golpes[G.k + 1] && golpes[G.k + 1].feito)) return; g.globalAlpha = 1 - ease(clamp((s - 400) / 200)); textoM(g, '×' + (G.k + 1), clamp(CCa.x + lado * rC.width * 0.55, 40, P.W - 40), CCa.y - rC.height * 0.32, clamp(34 * e, 22, 50) * pop(clamp(s / 140)), -0.08, '#ffffff', NEON, ROXO); g.globalAlpha = 1; });
      if (usaCut) cutin(g, P.W, P.H, by, bh, img, (t - tCut) / 110, (t - (tCut + dCut - 110)) / 110, t - tCut, lado, cardume ? '×' + N : null);
    }
    function limpar() { devolve(sC); devolve(sT); }
    return rodar(FIM, ev, desenhar, limpar, calmo).then(function () { return { dano: dano, golpes: N, total: dano != null && dano !== false ? dano * N : null }; });
  }

  /* DANO: o alien leva o golpe, balança como gelatina e espirra gosma lima */
  function dano(carta, valor, op, calmo) {
    const rC = caixaTela(carta), CC = centro(rC), e = escDe(rC), som = sonoriza(op), sC = guarda(carta), fC = filtroBase(carta);
    const v = valor == null || valor === false ? null : valor, esc = clamp((+v || 100) / 220, 0.35, 1.5), FIM = 1150, PT = [], AN = [];
    let t0 = null, letras = null;
    const ev = [{ t: 10, fn: function (P) {
      t0 = P.t; som('gelatina', esc); P.hit(Math.round(40 + 40 * esc)); P.tremor = 5 + 7 * esc;
      if (esc > 0.9) P.impacto([['pos', 40]], CC.x, CC.y);
      for (let i = 0; i < Math.round(8 + 10 * esc); i++) { const a = rnd(0, PI2), vv = rnd(150, 150 + 300 * esc) * e; pt(PT, { f: 'gosma', x: CC.x, y: CC.y, vx: Math.cos(a) * vv, vy: Math.sin(a) * vv - 120 * e, ay: 1100 * e, atr: 0.6, s: rnd(4, 9) * e, rot: rnd(0, 6), life: rnd(600, 950), cor: [LIMA, NEON, VERDE][i % 3] }); }
      respingo(PT, CC.x, CC.y, Math.round(6 + 6 * esc), e, 380); escamas(PT, CC.x, CC.y, 6, e, [VIOLETA, LIMA]); bolhas(PT, CC.x, CC.y, 4, e, 30);
      AN.push({ t0: P.t, x: CC.x, y: CC.y, r0: 10 * e, r1: (120 + 80 * esc) * e, cor: NEON, w: 5 * e, dur: 420 }, { t0: P.t + 50, x: CC.x, y: CC.y, r0: 10 * e, r1: (90 + 60 * esc) * e, cor: VIOLETA, w: 3 * e, dur: 380 });
      letras = letrasDe(P.g, esc > 0.9 ? 'BLORP!!' : 'BLORP!', clamp((40 + 14 * esc) * e, 26, 76), 3);
    } }];
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt;
      if (t0 != null) {
        const s = t - t0, amp = (0.14 + 0.08 * esc) * Math.exp(-s / 260), w = Math.sin(s / 38);
        carta.style.scale = (1 + amp * w).toFixed(3) + ' ' + (1 - amp * w).toFixed(3); carta.style.rotate = (Math.sin(s / 55) * 4 * Math.exp(-s / 300)).toFixed(2) + 'deg';
        const fl = forma(s, 8, 240); carta.style.filter = fC + (fl > 0.02 ? 'brightness(' + (1 + 0.6 * fl).toFixed(2) + ') drop-shadow(0 0 ' + (14 * fl).toFixed(1) + 'px rgba(' + NEON_RGB + ',' + (0.9 * fl).toFixed(2) + '))' : ''); carta.style.zIndex = '7';
        aneis(g, AN, t); passoPt(PT, dt); desenharPt(g, PT);
        if (s < 170) { const kk = s < 60 ? lerp(0.3, 1, s / 60) : lerp(1, 0.8, (s - 60) / 110); g.save(); g.fillStyle = LIMA; estrelaDentada(g, CC.x, CC.y, (60 + 30 * esc) * e * kk, 10, 0.3, 5, 0.42); g.lineJoin = 'round'; g.lineWidth = 5 * e; g.strokeStyle = TINTA; g.stroke(); g.fill(); g.fillStyle = '#ffffff'; estrelaDentada(g, CC.x, CC.y, 28 * e * kk, 8, 0.5, 6, 0.45); g.fill(); g.restore(); }
        desenharLetras(g, P, letras, CC.x, Math.max(50, rC.top - 12 * e), s, clamp((40 + 14 * esc) * e, 26, 76), 2.5 * e, '#ffffff', NEON, ROXO, 600);
        if (v != null) numero(g, P, '−' + v, CC.x + rC.width * 0.28, CC.y - rC.height * 0.1, s - 50, clamp((40 + 14 * esc) * e, 28, 76));
      }
    }
    function limpar() { devolve(sC); }
    return rodar(FIM, ev, desenhar, limpar, calmo).then(function () { return { dano: v }; });
  }

  /* DERROTA: o disco voador (amassado do pouso) desce, abduz a carta, engasga e vai embora num "plim" */
  function derrota(carta, op, calmo) {
    const W = global.innerWidth, H = global.innerHeight, rC = caixaTela(carta), CC = centro(rC), e = escDe(rC), som = sonoriza(op), sC = guarda(carta), fC = filtroBase(carta);
    const uw = clamp(rC.width * 1.15, 90, 260), uh = uw * 0.36, Ux = CC.x, Uy = Math.max(uh * 0.9 + 6, rC.top - rC.height * 0.45), PT = [];
    const tDesce = 0, dDesce = 650, tRaio = 700, tSobe = 900, dSobe = 1100, tEngole = tSobe + dSobe, tCof = tEngole + 250, tVai = tCof + 300, dVai = 380, tPlim = tVai + dVai, FIM = tPlim + 900;
    const Sai = { x: W + uw, y: -uh * 2 };
    let plim = null;
    const ev = [
      { t: 10, fn: function () { som('disco', (tVai - 10) / 1000); } },
      { t: tRaio, fn: function () { som('raio', dSobe / 1000 + 0.2); } },
      { t: tEngole, fn: function (P) { som('engole'); faiscas(PT, Ux, Uy + uh * 0.3, 12, e, [NEON, '#ffffff', VERDE]); } },
      { t: tCof, fn: function () { som('engasga'); for (let i = 0; i < 4; i++) pt(PT, { f: 'fumaca', x: Ux + uw * 0.38, y: Uy - uh * 0.05, vx: rnd(30, 90) * e, vy: -rnd(20, 60) * e, atr: 1.5, s: rnd(8, 14) * e, life: rnd(600, 900), age: -i * 70 }); } },
      { t: tVai, fn: function () { som('zarpa'); } },
      { t: tPlim, fn: function (P) { plim = P.t; som('plim'); } }
    ];
    function posDisco(t) {
      if (t < tDesce + dDesce) { const u = easeOut(clamp((t - tDesce) / dDesce)); return { x: Ux + Math.sin(u * 7) * uw * 0.12 * (1 - u), y: lerp(-uh * 2, Uy, u), r: Math.sin(u * 9) * 0.25 * (1 - u) }; }
      if (t < tVai) { const b = t >= tEngole ? forma(t - tEngole, 30, 260) : 0, c = t >= tCof ? Math.sin((t - tCof) / 25) * forma(t - tCof, 20, 280) : 0; return { x: Ux + Math.sin(t / 260) * 3 + c * 4, y: Uy + Math.sin(t / 200) * 3 + b * 6, r: Math.sin(t / 300) * 0.05 + c * 0.08 }; }
      const u = easeIn(clamp((t - tVai) / dVai)); return { x: lerp(Ux, Sai.x, u), y: lerp(Uy, Sai.y, u) + Math.sin(u * Math.PI) * -40, r: -0.3 * u };
    }
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 400)) / 400)), D = posDisco(t);
      penumbra(g, P.W, P.H, 0.4 * ease(clamp(t / 300)) * sai, [{ x: CC.x, y: (CC.y + Uy) / 2, rx: rC.width * 1.1, ry: (CC.y - Uy) / 2 + rC.height * 0.8 }]);
      const raio = clamp((t - tRaio) / 200) * (1 - clamp((t - tEngole - 80) / 200));
      feixe(g, D.x, D.y + uh * 0.25, rC.bottom + rC.height * 0.05, uw * 0.12, rC.width * 0.75, raio, t);
      if (raio > 0.3 && t < tEngole) for (let i = 0; i < 2; i++) pt(PT, { f: 'faisca', x: CC.x + rnd(-0.45, 0.45) * rC.width, y: rC.top + rC.height * rnd(0.3, 1), vx: 0, vy: -rnd(140, 280) * e, atr: 0.5, s: rnd(3, 6) * e, rot: rnd(0, 6), life: rnd(500, 900), cor: [NEON, VERDE, '#ffffff', VIOLETA][i % 4] });
      /* a carta sendo puxada: sobe, gira, encolhe e some dentro do disco */
      if (t >= tSobe) {
        const u = clamp((t - tSobe) / dSobe), q = ease(u), alvoY = D.y + uh * 0.2;
        carta.style.translate = ((D.x - CC.x) * q).toFixed(1) + 'px ' + ((alvoY - CC.y) * q).toFixed(1) + 'px'; carta.style.rotate = (540 * easeIn(u)).toFixed(1) + 'deg'; carta.style.scale = lerp(1, 0.05, easeIn(u)).toFixed(3);
        carta.style.filter = fC + 'brightness(' + (1 + 0.8 * q).toFixed(2) + ') drop-shadow(0 0 ' + (20 * q).toFixed(1) + 'px rgba(' + NEON_RGB + ',.9))'; carta.style.opacity = t >= tEngole ? '0' : '';
      } else if (t >= tRaio) { const k = clamp((t - tRaio) / 200); carta.style.translate = (Math.sin(t / 30) * 2 * k).toFixed(1) + 'px 0px'; carta.style.filter = fC + 'drop-shadow(0 0 ' + (10 * k).toFixed(1) + 'px rgba(' + NEON_RGB + ',.8))'; }
      carta.style.zIndex = '7';
      if (t > tVai && t < tPlim + 100) { g.save(); g.globalAlpha = 0.6; g.lineCap = 'round'; for (let i = 0; i < 5; i++) { const k = (i - 2) * uh * 0.15; g.beginPath(); g.moveTo(D.x - (Sai.x - Ux) * 0.12 + k, D.y - (Sai.y - Uy) * 0.12 + k); g.lineTo(D.x - (Sai.x - Ux) * 0.4 + k, D.y - (Sai.y - Uy) * 0.4 + k); g.lineWidth = 3; g.strokeStyle = i % 2 ? NEON : '#ffffff'; g.stroke(); } g.restore(); }
      if (t < tPlim + 80) disco(g, D.x, D.y, uw * (t > tVai ? 1 - 0.4 * clamp((t - tVai) / dVai) : 1), t, 1, D.r, t >= tEngole);
      if (t >= tEngole && t < tVai) { const s = t - tEngole; g.globalAlpha = clamp(s / 120) * (1 - ease(clamp((s - 400) / 150))); textoM(g, 'BLUP!', D.x - uw * 0.45, D.y - uh * 0.6, clamp(26 * e, 18, 40) * pop(clamp(s / 140)), -0.1, '#ffffff', NEON, ROXO); g.globalAlpha = 1; }
      if (t >= tCof && t < tVai + 100) { const s = t - tCof; g.globalAlpha = clamp(s / 100) * (1 - ease(clamp((s - 300) / 100))); textoM(g, 'COF COF', D.x + uw * 0.55, D.y - uh * 0.5, clamp(18 * e, 13, 28) * pop(clamp(s / 140)), 0.12, '#ffffff', '#d9dee6', TINTA); g.globalAlpha = 1; }
      passoPt(PT, dt); desenharPt(g, PT);
      if (plim != null) { const s = (t - plim) / 1000, P2 = { x: clamp(Sai.x, 30, P.W - 30), y: clamp(Sai.y, 30, P.H - 30) }; kira(g, P2.x, P2.y, 60 * e * easeOut(clamp(s * 3)), 1 - clamp(s / 0.8), s * 4, NEON_RGB); luaRoxa(g, P2.x, P2.y + 30 * e, 18 * e * pop(clamp(s * 4)), -0.5 + s, 1 - clamp((s - 0.4) / 0.4), 0.5); }
    }
    function limpar() { devolve(sC); if (op.esconder !== false) carta.style.visibility = 'hidden'; }
    return rodar(FIM, ev, desenhar, limpar, calmo).then(function () { return { escondida: op.esconder !== false }; });
  }

  /* ═════════ API ═════════ */
  let VOLUME = 0.8, MUDO = false;
  function opcoes(op) { const o = Object.assign({ som: !MUDO, volume: VOLUME, titulo: true, cutin: true }, op); if (MUDO) o.som = false; return o; }
  const calmoDe = op => op.calmo != null ? !!op.calmo : calmoSistema;
  const fimDe = op => function (r) { if (op.onFim) { try { op.onFim(r); } catch (e) { console.error(e); } } return r; };
  const Dx = Efeitos.ddx = {};
  Dx.ataque = Dx.fish = function (dd, alvo, op) { op = opcoes(op); if (!dd || !alvo) return Promise.resolve({ dano: null }); return carregaArtes([dd, alvo]).then(function () { return luta(dd, alvo, op, calmoDe(op), false); }).then(fimDe(op)); };
  Dx.cardume = function (dd, alvo, op) { op = opcoes(op); if (!dd || !alvo) return Promise.resolve({ dano: null }); return carregaArtes([dd, alvo]).then(function () { return luta(dd, alvo, op, calmoDe(op), true); }).then(fimDe(op)); };
  Dx.dano = function (carta, valor, op) { op = opcoes(op); if (!carta) return Promise.resolve({ dano: null }); return carregaArtes([carta]).then(function () { return dano(carta, valor, op, calmoDe(op)); }).then(fimDe(op)); };
  Dx.derrota = function (carta, op) { op = opcoes(op); if (!carta) return Promise.resolve({ escondida: false }); return carregaArtes([carta]).then(function () { return derrota(carta, op, calmoDe(op)); }).then(fimDe(op)); };
  Dx.restaurar = function (carta) { if (!carta) return; carta.style.visibility = ''; carta.style.opacity = ''; carta.style.translate = ''; carta.style.rotate = ''; carta.style.scale = ''; };

  /* compatibilidade com o ddx-fx.js antigo (DdxFX) */
  function elDe(x) {   // elemento, seletor CSS ou { x, y, w, h } (um elemento temporário no lugar)
    if (typeof x === 'string') { const q = document.querySelector(x); if (!q) console.warn('DdxFX: elemento não encontrado:', x); return { el: q, tmp: false }; }
    if (x && x.getBoundingClientRect) return { el: x, tmp: false };
    if (x && typeof x === 'object') { const d = document.createElement('div'); Object.assign(d.style, { position: 'fixed', left: x.x + 'px', top: x.y + 'px', width: (x.w || 0) + 'px', height: (x.h || 0) + 'px', pointerEvents: 'none', opacity: '0' }); document.body.appendChild(d); return { el: d, tmp: true }; }
    return { el: null, tmp: false };
  }
  function comEls(lista, fn) { const r = lista.map(elDe); return Promise.resolve(fn.apply(null, r.map(function (x) { return x.el; }))).then(function (v) { r.forEach(function (x) { if (x.tmp && x.el) x.el.remove(); }); return v; }); }
  function compat(o, n) {   // Patch da arena: damages (dano real de cada golpe), onImpact (no 1º golpe) e onHit(i) (a cada golpe)
    const danos = Array.isArray(o.damages) ? o.damages : null, iguais = danos && danos.every(function (d) { return d === danos[0]; });
    return { dano: danos ? (iguais && danos[0] > 0 ? danos[0] : null) : (o.damage == null ? null : o.damage), danos: danos, golpes: o.hits || (danos && danos.length) || n,
      onImpacto: function (g) { if (g.golpe === 1 && o.onImpact) { try { o.onImpact(); } catch (e) { console.error(e); } } if (o.onHit) o.onHit(g.golpe - 1); } };
  }
  const DdxFX = {
    version: '2.0.0',
    colors: { lime: LIMA, neon: NEON, mint: VERDE, teal: MENTA, purple: ROXO, violet: VIOLETA, aqua: AQUA, ink: TINTA, peach: PESSEGO, cream: PAPEL },
    attack: function (de, alvo, o) { o = o || {}; return comEls([de, alvo], function (a, b) { return Dx.ataque(a, b, compat(o, 2)); }).then(function () {}); },
    cardume: function (de, alvo, o) { o = o || {}; return comEls([de, alvo], function (a, b) { return Dx.cardume(a, b, compat(o, 4)); }).then(function () {}); },
    damage: function (alvo, n) { return comEls([alvo], function (a) { return Dx.dano(a, n); }).then(function () {}); },
    death: function (alvo, o) { o = o || {}; return comEls([alvo], function (a) { return Dx.derrota(a, { esconder: o.hide !== false }); }).then(function () {}); },
    restore: function (alvo) { const r = elDe(alvo); if (r.el && !r.tmp) Dx.restaurar(r.el); else if (r.tmp) r.el.remove(); },
    sfx: {},
    unlock: function () { audio(VOLUME); },
    setVolume: function (v) { VOLUME = clamp(+v || 0); if (ac && bus) bus.gain.value = MUDO ? 0 : VOLUME; },
    mute: function (m) { MUDO = m !== false; if (ac && bus) bus.gain.value = MUDO ? 0 : VOLUME; },
    setReducedMotion: function (b) { calmoSistema = !!b; },
    clear: function () { GERACAO++; }
  };
  [['fishSwing', 'balanco'], ['fishSlap', 'plaft'], ['cardumeStart', 'poder'], ['shoal', 'redemoinho'], ['hit', 'gelatina'], ['death', 'disco']].forEach(function (p) { DdxFX.sfx[p[0]] = function (a) { sonoriza(opcoes({}))(p[1], p[1] === 'redemoinho' || p[1] === 'disco' ? 0.9 : a); }; });
  Dx.compat = DdxFX;
  global.DdxFX = DdxFX;
})(typeof window !== 'undefined' ? window : globalThis);
