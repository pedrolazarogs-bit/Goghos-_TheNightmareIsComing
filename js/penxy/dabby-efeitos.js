/* Integrado à arena GOGHOS (v1.12.0, Multiplayer local): lê a arte das cartas SVG (arteDe/carregaArtes, como em
 * ddx-efeitos.js). O motor decide quem é marcado e quanto dano passa pela linha; aqui só a animação e a marca na carta. */
/*!
 * Efeitos do DABBY EDY (JS puro, sem áudio externo: tudo em canvas e Web Audio)
 *   Torturado e morto por THUZI, ele teve a alma presa num boneco vodu: cabelo de lã roxa, algodão saindo pelo rasgo, o olho
 *   de botão vermelho e o sorriso costurado de dentes afiados. Aqui tudo é costura: linha vermelha, pontos em X, botões,
 *   algodão e o alfinete vodu de cabeça vermelha, com o fundo holográfico pastel da carta.
 *
 *   Ataque ........ Efeitos.dabby.ataque(dabby, alvo, { dano: 50 })                "1 Pin": puxa o alfinete do algodão, crava e puxa de volta pela linha
 *   Vodu .......... Efeitos.dabby.vodu(dabby, alvo)                                crava o alfinete gigante: o alvo vira o boneco e fica marcado
 *   Redirecionar .. Efeitos.dabby.redirecionar(dabby, { dano, de: atacante })      o golpe acerta o Dabby e 80% corre pela linha até o marcado
 *   Soltar ........ Efeitos.dabby.soltar(alvoQueMorreu, { dabby })                 o alfinete salta da carta morta e volta para o Dabby
 *   Estado ........ Efeitos.dabby.marcar(dabby, alvo) · marcado(dabby) → carta ou null · remover(carta)
 *   Regras ........ Efeitos.dabby.regra = { redireciona: 0.8 } · Efeitos.dabby.divide(dano) → { redirecionado, sofrido }
 *
 *   await Efeitos.dabby.vodu(dabby, inimigo);                                       // o alfinete fica cravado na carta do inimigo
 *   const r = await Efeitos.dabby.redirecionar(dabby, { dano: 150, de: atacante,
 *     onImpacto: x => aplicarDano(dabby, x.sofrido),                                // 30
 *     onRedireciona: x => aplicarDano(x.alvo, x.dano) });                           // 120 no marcado
 *   if (marcadoMorreu) { await Efeitos.dabby.soltar(marcado, { dabby }); }           // depois o jogador escolhe outro e chama vodu de novo
 *
 * Opções gerais: som (true) · volume (0.8) · titulo (true, false ou um texto seu) · cutin (true: close do sorriso) · calmo
 *   (true/false; sem isso segue prefers-reduced-motion) · onFim().
 * ataque: dano (50; null esconde) · onImpacto({ dano }). vodu: de (a carta marcada antes; sem isso usa a registrada) · onImpacto().
 * redirecionar: dano (100) · de (carta do atacante, opcional) · alvo (o marcado; sem isso usa o registrado) · onImpacto({ dano,
 *   sofrido, redirecionado }) · onRedireciona({ alvo, dano }). Retorna { dano, redirecionado, sofrido, alvo }. Sem marcado, o Dabby
 *   leva tudo. soltar: dabby (para o alfinete voltar para ele).
 * A marca fica dentro do elemento da carta: ele deve conter um <img> com a arte e não ter overflow:hidden.
 * Fonte dos textos: "German Beauty" se a página tiver; senão, Arial Black/Impact. O som só toca depois de um toque/clique do jogador.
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
  const TINTA = '#140d1f', PAPEL = '#fff6dc';
  const ROXO = '#5b4bdc', ROXO2 = '#7f5fe0', LILAS = '#b9a6f5', ROSA = '#f7a8c9', CEU = '#9fd6f5', MENTA = '#b8f2c0', VERMELHO = '#e0344f', BOTAO = '#f2cf86', ALGODAO = '#fbfaf2', ACO = '#d9dce6';
  const HOLO = [ROSA, LILAS, CEU, MENTA];   // o fundo holográfico pastel da carta
  const LUZ = '255,246,220', SANGUE = '224,52,79', VIOLETA = '127,95,224', RUBI = '224,52,79';
  const ARTE = { botao: { x: 0.732, y: 0.283 }, olho: { x: 0.576, y: 0.357 }, algodao: { x: 0.379, y: 0.283 }, sorriso: { x: 0.69, y: 0.42 } };   // pontos na carta (frações da moldura)
  const CORTE = { x: 0.3, y: 0.2, w: 0.7, h: 0.3 };   // o pedaço da arte do cut-in (o rasgo de algodão, os olhos e o sorriso)
  const ENT = { x: 0.64, y: 0.25 }, ANG = 2.3, VIS = 0.3;   // onde o alfinete fica cravado na carta marcada (frações do elemento), ângulo e parte visível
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
    const ps = cards.filter(Boolean).map(arteDe).map(function (a) { const I = a.img; return !I || I.complete ? null : new Promise(function (r) { I.addEventListener('load', r, { once: true }); I.addEventListener('error', r, { once: true }); }); }).filter(Boolean);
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
  function penumbra(g, W, H, a, buracos, cor) {   // escurece em roxo, deixando "holofotes" nas cartas
    if (a <= 0.01) return;
    g.save(); g.fillStyle = 'rgba(' + (cor || '22,12,40') + ',' + (0.62 * a).toFixed(3) + ')'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-out';
    for (const b of buracos) { g.save(); g.translate(b.x, b.y); g.scale(b.rx, b.ry); const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.7, 'rgba(0,0,0,1)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore(); }
    g.restore();
  }
  function vinheta(g, W, H, a, cor) {
    if (a <= 0.01) return;
    const R = Math.hypot(W, H) / 2, gr = g.createRadialGradient(W / 2, H / 2, R * 0.45, W / 2, H / 2, R * 1.05), c = cor || VIOLETA;
    gr.addColorStop(0, 'rgba(' + c + ',0)'); gr.addColorStop(0.7, 'rgba(' + c + ',' + (0.22 * a).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(14,6,26,' + (0.75 * a).toFixed(3) + ')');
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
  function kira(g, x, y, r, a, rot, cor) {   // brilho de estrela (o olho de botão)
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


  /* ═════════ COSTURA: ALFINETE, LINHA, PONTOS, BOTÕES, ALGODÃO ═════════ */
  function alfinete(g, hx, hy, L, ang, a, ponta) {   // o alfinete vodu: cabeça vermelha e agulha de aço; L = parte visível a partir da cabeça
    if (a <= 0.01 || L < 3) return;
    const r = Math.max(4, L * 0.11), lw = Math.max(1.3, L * 0.032), pt0 = ponta ? L * 0.1 : 0;
    g.save(); g.globalAlpha = clamp(a); g.translate(hx, hy); g.rotate(ang); g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(r * 0.5, 0); g.lineTo(L - pt0, 0); g.lineWidth = lw * 2.8; g.strokeStyle = TINTA; g.stroke();
    if (ponta) { g.beginPath(); g.moveTo(L - pt0 * 1.3, -lw * 1.4); g.lineTo(L + lw * 0.6, 0); g.lineTo(L - pt0 * 1.3, lw * 1.4); g.closePath(); g.fillStyle = TINTA; g.fill(); }
    g.beginPath(); g.moveTo(r * 0.5, 0); g.lineTo(L - pt0 * 0.9, 0); g.lineWidth = lw * 1.4; g.strokeStyle = ACO; g.stroke();
    if (ponta) { g.beginPath(); g.moveTo(L - pt0 * 1.1, -lw * 0.7); g.lineTo(L - lw * 0.3, 0); g.lineTo(L - pt0 * 1.1, lw * 0.7); g.closePath(); g.fillStyle = ACO; g.fill(); }
    g.beginPath(); g.moveTo(r * 0.9, -lw * 0.35); g.lineTo(L * 0.82, -lw * 0.35); g.lineWidth = lw * 0.5; g.strokeStyle = '#ffffff'; g.stroke();
    g.beginPath(); g.arc(0, 0, r, 0, PI2); g.lineWidth = lw * 1.7; g.strokeStyle = TINTA; g.stroke();
    const gr = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); gr.addColorStop(0, '#ff8a9c'); gr.addColorStop(0.5, VERMELHO); gr.addColorStop(1, '#8e0f2b'); g.fillStyle = gr; g.fill();
    g.beginPath(); g.ellipse(-r * 0.35, -r * 0.4, r * 0.32, r * 0.2, -0.6, 0, PI2); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill();
    g.restore();
  }
  function furo(g, x, y, s, a) {   // o furo onde o alfinete entra: franzido do pano
    if (a <= 0.01) return;
    g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.lineCap = 'round';
    g.beginPath(); g.ellipse(0, 0, s * 0.5, s * 0.32, -0.6, 0, PI2); g.fillStyle = TINTA; g.fill();
    g.strokeStyle = 'rgba(20,13,31,.75)'; g.lineWidth = Math.max(1, s * 0.12);
    for (let i = 0; i < 5; i++) { const an = i * PI2 / 5 + 0.3; g.beginPath(); g.moveTo(Math.cos(an) * s * 0.65, Math.sin(an) * s * 0.45); g.lineTo(Math.cos(an) * s * 1.25, Math.sin(an) * s * 0.9); g.stroke(); }
    g.restore();
  }
  function curvaFio(A, B, curv) {   // a curva da linha entre A e B (com barriga "curv" para o lado)
    const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, C = { x: (A.x + B.x) / 2 + nx * curv, y: (A.y + B.y) / 2 + ny * curv };
    return function (u, ond) { const v = 1 - u, o = ond || 0; return [v * v * A.x + 2 * v * u * C.x + u * u * B.x + nx * o, v * v * A.y + 2 * v * u * C.y + u * u * B.y + ny * o]; };
  }
  function fio(g, A, B, curv, u0, u1, a, w, t, tremor, pulso) {   // a linha vermelha de A até B, só o trecho u0..u1; pulso = posição (0..1) de um brilho correndo por ela
    if (a <= 0.01 || u1 <= u0 + 0.001) return;
    const P = curvaFio(A, B, curv), n = 36, tr = tremor || 0;
    const cam = function () { g.beginPath(); for (let i = 0; i <= n; i++) { const u = lerp(u0, u1, i / n), p = P(u, Math.sin(u * Math.PI * 3 + t / 90) * Math.sin(u * Math.PI) * tr); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } };
    g.save(); g.globalAlpha = clamp(a); g.lineCap = 'round'; g.lineJoin = 'round';
    cam(); g.lineWidth = w + 3; g.strokeStyle = TINTA; g.stroke();
    cam(); g.lineWidth = w; g.strokeStyle = VERMELHO; g.stroke();
    g.setLineDash([w * 0.9, w * 1.5]); g.lineDashOffset = -t / 25; cam(); g.lineWidth = Math.max(1, w * 0.36); g.strokeStyle = '#ff9fb2'; g.stroke(); g.setLineDash([]);   // a torção da linha
    if (pulso != null && pulso >= u0 && pulso <= u1) { const p = P(pulso, 0); brilho(g, p[0], p[1], w * 9, 1, SANGUE); brilho(g, p[0], p[1], w * 4, 1, LUZ); }
    g.restore();
  }
  function xis(g, x, y, s, rot, a, cor) {   // ponto em X (costura)
    if (a <= 0.01 || s < 1) return;
    g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.rotate(rot || 0); g.lineCap = 'round';
    g.beginPath(); g.moveTo(-s, -s); g.lineTo(s, s); g.moveTo(s, -s); g.lineTo(-s, s);
    g.lineWidth = Math.max(2, s * 0.55) + 3; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = Math.max(2, s * 0.55); g.strokeStyle = cor || VERMELHO; g.stroke();
    g.restore();
  }
  function botaoCostura(g, x, y, r, rot, a, cor) {   // botão de 4 furos
    if (a <= 0.01 || r < 1) return;
    g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.rotate(rot || 0);
    g.beginPath(); g.arc(0, 0, r, 0, PI2); g.fillStyle = cor || BOTAO; g.fill(); g.lineWidth = Math.max(1.5, r * 0.18); g.strokeStyle = TINTA; g.stroke();
    g.beginPath(); g.arc(0, 0, r * 0.72, 0, PI2); g.lineWidth = Math.max(1, r * 0.1); g.strokeStyle = 'rgba(20,13,31,.35)'; g.stroke();
    g.fillStyle = TINTA; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (p) { g.beginPath(); g.arc(p[0] * r * 0.26, p[1] * r * 0.26, r * 0.13, 0, PI2); g.fill(); });
    g.restore();
  }
  function algodao(g, x, y, r, a, rot) {   // tufo de algodão (enchimento do boneco)
    if (a <= 0.01 || r < 1) return;
    const B = [[0, 0, 1], [0.75, 0.15, 0.7], [-0.7, 0.2, 0.72], [0.25, -0.62, 0.62], [-0.35, -0.55, 0.55]];
    g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.rotate(rot || 0);
    B.forEach(function (c) { g.beginPath(); g.arc(c[0] * r, c[1] * r, r * c[2] + 2, 0, PI2); g.fillStyle = TINTA; g.fill(); });
    B.forEach(function (c) { g.beginPath(); g.arc(c[0] * r, c[1] * r, r * c[2], 0, PI2); g.fillStyle = ALGODAO; g.fill(); });
    g.strokeStyle = 'rgba(20,13,31,.25)'; g.lineWidth = 1; B.slice(1).forEach(function (c) { g.beginPath(); g.arc(c[0] * r * 0.8, c[1] * r * 0.8, r * c[2] * 0.6, 0.4, 2.2); g.stroke(); });
    g.restore();
  }
  function boneco(g, x, y, h, a, t) {   // a silhueta do boneco vodu, costurada, com o coração de pano onde o alfinete entra
    if (a <= 0.01 || h < 10) return;
    g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.rotate(Math.sin(t / 140) * 0.03);
    const k = h, cam = function () {
      g.beginPath(); g.arc(0, -0.3 * k, 0.17 * k, 0, PI2);
      g.moveTo(-0.1 * k, -0.15 * k); g.lineTo(-0.38 * k, -0.11 * k); g.quadraticCurveTo(-0.45 * k, -0.04 * k, -0.37 * k, 0.03 * k); g.lineTo(-0.13 * k, 0.01 * k);
      g.lineTo(-0.21 * k, 0.4 * k); g.quadraticCurveTo(-0.14 * k, 0.5 * k, -0.05 * k, 0.42 * k); g.lineTo(0, 0.2 * k); g.lineTo(0.05 * k, 0.42 * k);
      g.quadraticCurveTo(0.14 * k, 0.5 * k, 0.21 * k, 0.4 * k); g.lineTo(0.13 * k, 0.01 * k); g.lineTo(0.37 * k, 0.03 * k); g.quadraticCurveTo(0.45 * k, -0.04 * k, 0.38 * k, -0.11 * k); g.lineTo(0.1 * k, -0.15 * k); g.closePath();
    };
    cam(); g.fillStyle = 'rgba(' + VIOLETA + ',.42)'; g.fill(); g.lineJoin = 'round'; g.lineWidth = Math.max(4, k * 0.03); g.strokeStyle = TINTA; g.stroke();
    g.setLineDash([k * 0.03, k * 0.022]); cam(); g.lineWidth = Math.max(2, k * 0.012); g.strokeStyle = '#ffffff'; g.stroke(); g.setLineDash([]);
    xis(g, -0.065 * k, -0.32 * k, 0.035 * k, 0, 1, '#ffffff'); xis(g, 0.065 * k, -0.32 * k, 0.035 * k, 0, 1, '#ffffff');
    g.beginPath(); g.moveTo(-0.08 * k, -0.22 * k); for (let i = 1; i <= 6; i++) g.lineTo(-0.08 * k + i * 0.027 * k, -0.22 * k + (i % 2 ? 0.02 : 0) * k); g.lineWidth = Math.max(1.5, k * 0.01); g.strokeStyle = '#ffffff'; g.stroke();
    caminhoCoracao(g, 0.02 * k, -0.08 * k, 0.07 * k); g.fillStyle = VERMELHO; g.fill(); g.lineWidth = Math.max(2, k * 0.012); g.strokeStyle = TINTA; g.stroke();
    g.restore();
  }
  function circuloCostura(g, x, y, rx, ry, u, a, t) {   // o círculo de costura em volta do marcado: pontos corridos, X e botões
    if (a <= 0.01 || u <= 0) return;
    const fim = -Math.PI / 2 + PI2 * clamp(u);
    g.save(); g.globalAlpha = clamp(a); g.lineCap = 'round';
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, -Math.PI / 2, fim); g.lineWidth = 9; g.strokeStyle = 'rgba(' + VIOLETA + ',.35)'; g.stroke();
    g.setLineDash([rx * 0.07, rx * 0.045]); g.lineDashOffset = -t / 40;
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, -Math.PI / 2, fim); g.lineWidth = 6; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = 3; g.strokeStyle = VERMELHO; g.stroke();
    g.beginPath(); g.ellipse(x, y, rx * 0.88, ry * 0.88, 0, -Math.PI / 2, -Math.PI / 2 + PI2 * clamp(u * 1.1 - 0.1)); g.lineWidth = 2; g.strokeStyle = '#ffffff'; g.stroke(); g.setLineDash([]);
    for (let i = 0; i < 8; i++) { const an = -Math.PI / 2 + i * PI2 / 8 + PI2 / 16; if (an > fim) continue; xis(g, x + Math.cos(an) * rx * 0.94, y + Math.sin(an) * ry * 0.94, Math.max(3, rx * 0.035), an, 1, '#ffffff'); }
    for (let i = 0; i < 4; i++) { const an = -Math.PI / 2 + i * PI2 / 4; if (an > fim) continue; botaoCostura(g, x + Math.cos(an) * rx, y + Math.sin(an) * ry, Math.max(5, rx * 0.075), t / 600 + i, 1, i % 2 ? BOTAO : LILAS); }
    g.restore();
  }
  function amarra(g, cx, cy, w, h, u, a, t, aperto) {   // a linha dando voltas na carta (a parte de trás mais fina)
    if (a <= 0.01 || u <= 0) return;
    const S = 3 * PI2, sMax = S * clamp(u), k = aperto || 1, rot = -0.25, c = Math.cos(rot), s0 = Math.sin(rot), n = 90;
    const P = function (s) { const x = Math.cos(s) * w * 0.66 * k, y = -h * 0.3 + (s / S) * h * 0.6 + Math.sin(s) * h * 0.09 * k; return [cx + x * c - y * s0, cy + x * s0 + y * c]; };
    g.save(); g.globalAlpha = clamp(a); g.lineCap = 'round';
    [false, true].forEach(function (frente) {
      for (let i = 0; i < n; i++) {
        const sa = i / n * S, sb = (i + 1) / n * S; if (sa > sMax) break;
        const fr = Math.sin((sa + sb) / 2) > 0; if (fr !== frente) continue;
        const p = P(sa), q = P(Math.min(sb, sMax)); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]);
        if (frente) { g.lineWidth = 7; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = 4; g.strokeStyle = VERMELHO; g.stroke(); }
        else { g.lineWidth = 3; g.strokeStyle = 'rgba(142,15,43,.7)'; g.stroke(); }
      }
    });
    g.restore();
  }
  function risada(g, x, y, s, tam) {   // "HE HE HE" do Dabby
    if (s <= 0 || s > 1100) return;
    for (let i = 0; i < 3; i++) {
      const si = s - i * 120; if (si <= 0) continue;
      const a = clamp(si / 80) * (1 - ease(clamp((s - 800) / 300))), k = pop(clamp(si / 160));
      g.globalAlpha = a; textoM(g, 'HE', x + (i - 1) * tam * 1.05 + Math.sin(si / 70 + i) * 2, y - i * tam * 0.35 - si * 0.02, tam * k, (i - 1) * 0.12, '#ffffff', LILAS, ROXO); g.globalAlpha = 1;
    }
  }
  function poseAlfinete(r, k) {   // o alfinete cravado numa carta (retângulo do elemento): entrada, cabeça, parte visível e ângulo
    const L = r.width * VIS * (k || 1), dx = Math.cos(ANG), dy = Math.sin(ANG), ex = r.left + ENT.x * r.width, ey = r.top + ENT.y * r.height;
    return { ex: ex, ey: ey, hx: ex - dx * L, hy: ey - dy * L, L: L, ang: ANG, dx: dx, dy: dy };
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
      else if (p.f === 'xis') xis(g, p.x, p.y, p.s * pop(clamp(u * 4)), p.rot, sa, p.cor);
      else if (p.f === 'botao') botaoCostura(g, p.x, p.y, p.s, p.rot, sa, p.cor);
      else if (p.f === 'algodao') algodao(g, p.x, p.y, p.s * (0.6 + 0.5 * easeOut(Math.min(1, u * 2))), 1 - ease(clamp((u - 0.55) / 0.45)), p.rot);
      else if (p.f === 'fibra') { g.save(); g.globalAlpha = sa; g.translate(p.x, p.y); g.rotate(p.rot); g.lineCap = 'round'; g.beginPath(); g.moveTo(-p.s, 0); g.quadraticCurveTo(0, p.s * 0.6, p.s, 0); g.lineWidth = 4; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = 2; g.strokeStyle = p.cor; g.stroke(); g.restore(); }
      else brilho(g, p.x, p.y, s * 2.5, 1 - u, p.cor);
    }
  }
  function faiscas(PT, x, y, n, e, cores) { for (let i = 0; i < n; i++) { const a = rnd(0, PI2), v = rnd(220, 620) * e; pt(PT, { f: 'risco', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 3, s: rnd(1.8, 3.2) * e, life: rnd(180, 340), cor: (cores || ['#ffffff', '#ffd0d8', LILAS])[i % 3] }); } }
  function costurasVoando(PT, x, y, n, e) { for (let i = 0; i < n; i++) { const a = rnd(0, PI2), v = rnd(160, 420) * e; pt(PT, { f: i % 3 === 2 ? 'botao' : i % 3 ? 'xis' : 'fibra', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120 * e, ay: 900 * e, atr: 1, s: rnd(4, 8) * e, rot: rnd(0, 6), vr: rnd(-8, 8), life: rnd(600, 900), cor: [VERMELHO, '#ffffff', BOTAO, LILAS][i % 4] }); } }
  function tufos(PT, x, y, n, e) { for (let i = 0; i < n; i++) { const a = rnd(-Math.PI, 0), v = rnd(60, 200) * e; pt(PT, { f: 'algodao', x: x + rnd(-6, 6) * e, y: y + rnd(-6, 6) * e, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 120 * e, atr: 2.2, s: rnd(6, 11) * e, rot: rnd(0, 6), life: rnd(600, 900) }); } }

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
  function cutin(g, W, H, cy, bh, img, u, sai, t, lado, noite) {   // close do sorriso: fundo holográfico pastel (ou roxo, no Vodu) e bordas costuradas
    const e = easeOut(clamp(u)), o = ease(clamp(sai)); if (e <= 0.001 || o >= 0.999) return;
    const desl = (1 - e) * -W * lado + o * W * lado, bw = Math.hypot(W, H) * 1.2;
    g.save(); g.translate(W / 2 + desl, cy); g.rotate(-0.07 * lado);
    g.fillStyle = TINTA; g.fillRect(-bw / 2, -bh / 2 - bh * 0.09, bw, bh * 1.18);
    g.save(); g.beginPath(); g.rect(-bw / 2, -bh / 2, bw, bh); g.clip();
    const bg = g.createLinearGradient(-bw / 2, -bh / 2, bw / 2, bh / 2);
    if (noite) { bg.addColorStop(0, '#2a1a5a'); bg.addColorStop(0.5, '#4a2f9a'); bg.addColorStop(1, '#1a0f3a'); } else HOLO.concat([ROSA]).forEach(function (c, i) { bg.addColorStop(i / 4, c); });
    g.fillStyle = bg; g.fillRect(-bw / 2, -bh / 2, bw, bh);
    g.save(); g.globalAlpha = noite ? 0.35 : 0.55; linhasVel(g, 0, 0, bw, bh, 42, bh * 0.42, noite ? '#b9a6f5' : '#ffffff', 11, 1); g.restore();
    if (img && img.naturalWidth) {
      const bb = caixaArte(img), iw = img.naturalWidth, ih = img.naturalHeight, fw = (bb.x1 - bb.x0) * iw, fh = (bb.y1 - bb.y0) * ih;
      const sx = bb.x0 * iw + CORTE.x * fw, sy = bb.y0 * ih + CORTE.y * fh, sw = CORTE.w * fw, sh = CORTE.h * fh;
      const dh = bh * 1.1, dw = dh * sw / sh, dx = -dw / 2 + lado * bw * 0.02 + Math.sin(t / 250) * 3, dy = -dh / 2 + Math.sin(t / 90) * 1.5;
      try { g.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh); } catch (err) { /* imagem indisponível */ }
      const c0 = noite ? '42,26,90' : '247,168,201', c1 = noite ? '26,15,58' : '184,242,192', vg = g.createLinearGradient(dx, 0, dx + dw, 0);
      vg.addColorStop(0, 'rgba(' + c0 + ',1)'); vg.addColorStop(0.14, 'rgba(' + c0 + ',0)'); vg.addColorStop(0.86, 'rgba(' + c1 + ',0)'); vg.addColorStop(1, 'rgba(' + c1 + ',1)'); g.fillStyle = vg; g.fillRect(dx - 1, -bh / 2, dw + 2, bh);
    }
    g.restore();
    g.setLineDash([bh * 0.09, bh * 0.06]); g.lineDashOffset = -t / 20; g.lineCap = 'round';   // as bordas costuradas
    [-1, 1].forEach(function (m) { g.beginPath(); g.moveTo(-bw / 2, m * (bh / 2 + bh * 0.045)); g.lineTo(bw / 2, m * (bh / 2 + bh * 0.045)); g.lineWidth = Math.max(3, bh * 0.035); g.strokeStyle = VERMELHO; g.stroke(); });
    g.setLineDash([]);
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
        if (P.t < FIM) global.requestAnimationFrame(quadro);
        else { try { limpar(P); } catch (e) { console.error(e); } cv.remove(); if (filtro) filtro.remove(); resolve(); }
      }
      global.requestAnimationFrame(quadro);
    });
  }

  /* ═════════ SOM (costura, alfinete e caixinha desafinada) ═════════ */
  let ac, bus, ruido;
  function audio(vol) {
    const C = global.AudioContext || global.webkitAudioContext;
    if (!C) return null;
    if (!ac) {
      ac = new C(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.25;
      const mestre = ac.createGain(), lim = ac.createWaveShaper(), cl = new Float32Array(2048); mestre.gain.value = 0.85; for (let i = 0; i < 2048; i++) cl[i] = Math.tanh(1.5 * (i / 1023.5 - 1)); lim.curve = cl;
      bus = ac.createGain(); bus.connect(comp); comp.connect(mestre); mestre.connect(lim); lim.connect(ac.destination);
      const n = Math.floor(ac.sampleRate * 2.4), ir = ac.createBuffer(2, n, ac.sampleRate);   // eco de quarto velho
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
  function crepita(t, dur, vol, freq) {   // estalos (pano e linha)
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
  function caixinha(t, f, vol, dur) { tom(t, 'sine', f, f, dur || 1.2, vol, null, 0.003); tom(t, 'sine', f * 2.01, f * 2.01, (dur || 1.2) * 0.5, vol * 0.4, null, 0.003); tom(t, 'sine', f * 3.98, f * 3.98, (dur || 1.2) * 0.25, vol * 0.15, null, 0.002); }   // caixinha de música
  const CANTIGA = [659.3, 622.3, 659.3, 622.3, 659.3, 493.9, 587.3, 523.3, 440];   // "Für Elise" (domínio público), numa caixinha meio desafinada
  const Som = {
    faixa(t) { tom(t, 'sine', 170, 48, 0.2, 0.38); sopro(t, 0.14, 900, 3200, 0.9, 0.24, 0.05); tom(t + 0.01, 'square', 660, 660, 0.05, 0.03); },
    cutin(t) { [1760, 2640, 3520].forEach(function (f, i) { tom(t + i * 0.012, 'sine', f, f * 0.995, 0.5 / (i + 1), 0.06 / (i + 1)); }); sopro(t, 0.28, 1200, 6500, 0.8, 0.13, 0.25, 'highpass'); },
    olho(t) { tom(t, 'sine', 2600, 3300, 0.2, 0.045); caixinha(t + 0.03, 1975.5 * 0.982, 0.04, 0.8); },
    rasga(t) { sopro(t, 0.22, 1800, 4200, 1.4, 0.22, 0.02); crepita(t, 0.18, 0.14, 3000); },   // o pano rasgando
    agulha(t) { tinido(t, 2637, 0.5, 0.035); tom(t, 'sine', 4200, 5200, 0.15, 0.022); },
    algodao(t) { sopro(t, 0.18, 1400, 600, 0.7, 0.15, 0.02, 'lowpass'); },   // pof de algodão
    mira(t) { [0, 1, 2].forEach(function (i) { tom(t + i * 0.05, 'square', 1800 + i * 240, 1800 + i * 240, 0.025, 0.014); }); },
    tiro(t) { passagem(t, 0.18, 700, 4200, 1200, 1.6, 0.34, 0.7); },
    linha(t, d) { const D = d || 0.25; sopro(t, D, 2500, 6000, 3, 0.12, 0.05); tom(t, 'triangle', 700, 1400, D, 0.03); },   // o zíper da linha
    tsuk(t, k) { const v = k || 1; tom(t, 'sine', 180, 60, 0.18, 0.46 * v); crepita(t, 0.06, 0.28 * v, 4000); metal(t, 1900, 0.045 * v, 0.25); sopro(t, 0.06, 5000, 2000, 1, 0.22 * v, 0.01, 'highpass'); },
    puxa(t) { passagem(t, 0.22, 3200, 800, 700, 1.2, 0.24, 0.4); tom(t, 'triangle', 500, 1300, 0.12, 0.05); },
    aperta(t) { tom(t, 'sawtooth', 300, 520, 0.3, 0.03, [1200, 2000]); sopro(t, 0.3, 2000, 4000, 2, 0.06, 0.15); },
    costura(t) { for (let i = 0; i < 8; i++) { tom(t + i * 0.055, 'square', 2400, 2300, 0.015, 0.018); sopro(t + i * 0.055, 0.03, 6000, 4000, 2, 0.05, 0.005, 'highpass'); } },
    caixa(t) { CANTIGA.forEach(function (f, i) { caixinha(t + i * 0.17, f * (i % 3 === 2 ? 0.982 : 1), 0.055, 1.2); }); },
    batida(t) { tom(t, 'sine', 70, 40, 0.18, 0.46); tom(t + 0.22, 'sine', 64, 38, 0.22, 0.38); },
    crava(t) { Som.tsuk(t, 1.25); tom(t, 'sine', 110, 32, 0.7, 0.36); sopro(t, 0.4, 2400, 200, 0.7, 0.28, 0.02, 'lowpass'); },
    risada(t) { [0, 0.12, 0.24].forEach(function (d, i) { const f = 340 - i * 20; tom(t + d, 'sawtooth', f * 1.12, f, 0.09, 0.03, [900, 1500], 0.01); sopro(t + d, 0.08, 1500, 1100, 3, 0.05, 0.01); }); },   // he he he
    golpe(t) { passagem(t, 0.22, 500, 3000, 900, 1.3, 0.28, 0.8); },
    pancada(t) { tom(t, 'sine', 140, 50, 0.3, 0.38); sopro(t, 0.2, 1600, 500, 0.8, 0.24, 0.02, 'lowpass'); },
    pulso(t, d) { tom(t, 'sine', 300, 900, d, 0.07); tom(t, 'triangle', 600, 1800, d, 0.025); },
    arrebenta(t) { tom(t, 'triangle', 1100, 280, 0.12, 0.14); crepita(t, 0.04, 0.24, 5000); },
    pop(t) { tom(t, 'sine', 500, 1400, 0.08, 0.22); sopro(t, 0.05, 3000, 6000, 1, 0.14, 0.01, 'highpass'); },
    carimbo(t) { tom(t, 'sine', 110, 45, 0.22, 0.36); sopro(t, 0.1, 800, 200, 0.8, 0.2, 0.05, 'lowpass'); },
    marca(t) { caixinha(t, 1318.5 * 0.982, 0.05, 1); }
  };
  function sonoriza(op) { return function (nome, a) { if (!op.som || !audio(op.volume)) return; try { Som[nome](ac.currentTime + 0.01, a); } catch (e) { console.error(e); } }; }

  /* ═════════ A MARCA DO VODU NA CARTA (persistente) ═════════ */
  const marcas = new WeakMap(), vinculos = new WeakMap(), WB = 300;
  const SELO = '<svg viewBox="0 0 64 64" width="100%" height="100%" overflow="visible"><circle cx="32" cy="32" r="28" fill="#2a1a4a" stroke="#ffffff" stroke-width="4"/>' +
    '<circle cx="31" cy="35" r="15" fill="' + BOTAO + '" stroke="' + TINTA + '" stroke-width="3"/><circle cx="31" cy="35" r="10.5" fill="none" stroke="#b98a3e" stroke-width="2"/>' +
    '<g fill="' + TINTA + '"><circle cx="27" cy="31" r="2.3"/><circle cx="35" cy="31" r="2.3"/><circle cx="27" cy="39" r="2.3"/><circle cx="35" cy="39" r="2.3"/></g>' +
    '<line x1="47" y1="15" x2="19" y2="50" stroke="' + TINTA + '" stroke-width="5.5" stroke-linecap="round"/><line x1="47" y1="15" x2="19.5" y2="49.5" stroke="' + ACO + '" stroke-width="2.6" stroke-linecap="round"/>' +
    '<circle cx="48" cy="14" r="7" fill="' + VERMELHO + '" stroke="' + TINTA + '" stroke-width="3"/><circle cx="46" cy="12" r="2" fill="#fff" opacity=".85"/></svg>';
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
  function ligarMarca(card, dabby, op) {
    let E = marcas.get(card);
    if (E && !E.saindo) { if (dabby) E.dabby = dabby; return E.pronto; }
    if (E) pararMarca(E);
    const img = arteDe(card).img;   // Patch da arena
    E = { card: card, dabby: dabby || null, img: img, vis: 0, saindo: false, ult: 0, t0: 0, golpe: -1e9, calmo: op && op.calmo != null ? !!op.calmo : calmoSistema, imediato: !!(op && op.imediato) };
    marcas.set(card, E);
    E.pronto = new Promise(function (resolve) {
      const montar = function () {
        if (E.parou) return resolve(E);
        const rc = card.getBoundingClientRect(), W = WB, H = Math.round(WB * (rc.width > 4 ? rc.height / rc.width : (img && img.naturalWidth ? img.naturalHeight / img.naturalWidth : 1.67))), mx = Math.round(W * 0.1), mt = Math.round(H * 0.08), mb = Math.round(H * 0.05);
        Object.assign(E, { W: W, H: H, ox: mx, oy: mt });
        E.cv = tela(W + 2 * mx, H + mt + mb); E.g = E.cv.getContext('2d');
        if (global.getComputedStyle(card).position === 'static') card.style.position = 'relative';
        Object.assign(E.cv.style, { position: 'absolute', left: -mx / W * 100 + '%', top: -mt / H * 100 + '%', width: E.cv.width / W * 100 + '%', height: E.cv.height / H * 100 + '%', pointerEvents: 'none', zIndex: 3 });
        card.appendChild(E.cv);
        E.sil = contornoExterno(img, W, H).sil;
        E.tinta = tela(W, H); const q = E.tinta.getContext('2d'); q.drawImage(E.sil, 0, 0); q.globalCompositeOperation = 'source-in'; const gr = q.createRadialGradient(W * ENT.x, H * ENT.y, 0, W * ENT.x, H * ENT.y, H * 0.9); gr.addColorStop(0, 'rgba(224,52,79,.9)'); gr.addColorStop(0.5, 'rgba(127,95,224,.7)'); gr.addColorStop(1, 'rgba(42,26,74,.9)'); q.fillStyle = gr; q.fillRect(0, 0, W, H);
        const b = document.createElement('div'); b.innerHTML = SELO;
        Object.assign(b.style, { position: 'absolute', left: '-9%', top: '14%', width: '30%', aspectRatio: '1', zIndex: 4, pointerEvents: 'none', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,.5))' });
        b.setAttribute('aria-label', 'Marcado pelo vodu'); card.appendChild(b); E.badge = b;
        try { b.animate([{ transform: 'scale(.2) rotate(-40deg)', opacity: 0 }, { transform: 'scale(1.2) rotate(8deg)', opacity: 1, offset: 0.6 }, { transform: 'scale(1) rotate(0)', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.8,.3,1)' }); } catch (e) { /* sem animação */ }
        if (E.imediato) E.vis = 1;
        requestAnimationFrame(function (tt) { E.ult = tt; E.t0 = tt; quadroMarca(E, tt); });
        resolve(E);
      };
      if (!img || (img.complete && img.naturalWidth)) montar(); else img.addEventListener('load', montar, { once: true });
    });
    return E.pronto;
  }
  function pararMarca(E) { E.parou = true; if (E.cv) E.cv.remove(); if (E.badge) E.badge.remove(); if (marcas.get(E.card) === E) marcas.delete(E.card); }
  function desligarMarca(card, agora) { const E = marcas.get(card); if (!E) return; if (agora) { pararMarca(E); return; } E.saindo = true; if (E.badge) try { E.badge.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(1.4)' }], { duration: 300, fill: 'forwards' }); } catch (e) {} }
  function quadroMarca(E, t) {
    if (E.parou) return;
    requestAnimationFrame(function (tt) { quadroMarca(E, tt); });
    const dt0 = (t - E.ult) / 1000; if (dt0 < 0.028) return;   // ~30 quadros por segundo
    const dt = Math.min(0.05, dt0); E.ult = t;
    if (!E.card.isConnected) { E.fora = (E.fora || 0) + dt; if (E.fora > 5) pararMarca(E); return; }
    E.fora = 0;
    E.vis += ((E.saindo ? 0 : 1) - E.vis) * Math.min(1, dt * (E.saindo ? 6 : 3));
    if (E.saindo && E.vis < 0.02) { pararMarca(E); return; }
    const g = E.g, v = E.vis, rel = (t - E.t0) / 1000, s = E.calmo ? 0 : rel, W = E.W, H = E.H, ox = E.ox, oy = E.oy;
    const dor = forma(t - E.golpe, 30, 420), bat = E.calmo ? 0 : Math.max(forma((rel % 1.6) * 1000, 40, 220), 0.7 * forma((rel % 1.6) * 1000 - 230, 40, 240));
    g.clearRect(0, 0, E.cv.width, E.cv.height);
    g.globalAlpha = v * (0.06 + 0.08 * bat + 0.3 * dor); g.drawImage(E.tinta, ox, oy); g.globalAlpha = 1;   // o pulso roxo-vermelho da maldição
    const ex = ox + ENT.x * W + (dor > 0 ? rnd(-2, 2) * dor : 0), ey = oy + ENT.y * H, L = W * VIS * (1 - 0.22 * dor), dx = Math.cos(ANG), dy = Math.sin(ANG), hx = ex - dx * L, hy = ey - dy * L;
    if (bat > 0.02 || dor > 0.02) { const k = Math.max(bat, dor); g.save(); g.globalAlpha = v * k * 0.7; g.beginPath(); g.arc(ex, ey, W * (0.06 + 0.12 * (1 - k)), 0, PI2); g.lineWidth = 3; g.strokeStyle = VERMELHO; g.stroke(); g.restore(); }
    xis(g, ex - W * 0.13, ey + W * 0.05, W * 0.022, 0.2, v * 0.9); xis(g, ex + W * 0.04, ey + W * 0.14, W * 0.018, -0.3, v * 0.9);
    furo(g, ex, ey, W * 0.03, v);
    alfinete(g, hx, hy, L, ANG, v, false);
    const A = { x: hx + dx * W * 0.06, y: hy + dy * W * 0.06 }, bx = A.x + Math.sin(s * 1.3) * W * 0.05 - W * 0.02, by = A.y + H * 0.26, C = { x: (A.x + bx) / 2 + Math.sin(s * 1.3 + 0.8) * W * 0.04 + W * 0.03, y: (A.y + by) / 2 + H * 0.05 };
    g.save(); g.globalAlpha = v; g.lineCap = 'round'; g.beginPath(); g.moveTo(A.x, A.y); g.quadraticCurveTo(C.x, C.y, bx, by); g.lineWidth = 5; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = 2.6; g.strokeStyle = VERMELHO; g.stroke(); g.restore();   // a linha pendurada
    botaoCostura(g, bx, by + W * 0.03, W * 0.04, Math.sin(s * 1.3) * 0.5, v, LILAS);   // com um botãozinho na ponta
  }

  /* ═════════ CENAS ═════════ */
  function divide(dano) { const d = Math.max(0, +dano || 0), r = Math.round(d * Efeitos.dabby.regra.redireciona); return { redirecionado: r, sofrido: d - r }; }
  function marcadoDe(dab) { const a = dab ? vinculos.get(dab) : null; return a && a.isConnected && marcas.has(a) ? a : null; }

  /* 1 PIN: puxa o alfinete do algodão, crava no alvo e puxa de volta pela linha */
  function ataque(dab, alvo, op, calmo) {
    const W = global.innerWidth, H = global.innerHeight, rD = caixaTela(dab), rT = caixaTela(alvo), CD = centro(rD), CT = centro(rT), e = escDe(rD), et = escDe(rT);
    const som = sonoriza(op), sD = guarda(dab), sT = guarda(alvo), fD = filtroBase(dab), fT = filtroBase(alvo), img = arteDe(dab).img;   // Patch da arena
    const dano = op.dano === undefined ? 50 : op.dano, titulo = op.titulo === false ? null : (op.titulo === true || op.titulo == null ? '1 PIN' : String(op.titulo));
    const usaCut = op.cutin !== false && !calmo && !!img, lado = CT.x >= CD.x ? 1 : -1;
    const AL = pontoArte(dab, ARTE.algodao), OB = pontoArte(dab, ARTE.botao), L = clamp(rD.height * 0.4, 50, 130);
    const E = { x: CT.x + lado * rT.width * 0.08, y: CT.y - rT.height * 0.12 }, M = { x: clamp(CD.x + lado * rD.width * 0.12, L * 0.6, W - L * 0.6), y: Math.max(L * 0.6, rD.top - L * 0.3) };
    const angM = Math.atan2(E.y - M.y, E.x - M.x), dxM = Math.cos(angM), dyM = Math.sin(angM);
    const tOlho = 90, tSaca = 200, dSaca = 300, tCut = 300, dCut = 620, tMira = usaCut ? tCut + dCut - 100 : 540, dMira = 230, tTiro = tMira + dMira, dTiro = 170, tHit = tTiro + dTiro, tPuxa = tHit + 430, dPuxa = 300, FIM = tPuxa + dPuxa + 520;
    const fh = clamp(Math.min(W, H) * 0.085, 40, 64), fw = Math.min(W - 24, fh * 7.6), fy = clamp(Math.min(rD.top, rT.top) - fh * 0.85, fh * 0.75 + 6, H - fh), fx = (CD.x + CT.x) / 2;
    const bh = clamp(Math.min(W, H) * 0.24, 86, 200), by = clamp((CD.y + CT.y) / 2, bh * 0.62 + 6, H - bh * 0.62 - 6);
    const PT = [], AN = [];
    let tH = null, letras = null, numT = null, flash = 0;
    const ev = [
      { t: 20, fn: function () { if (titulo) som('faixa'); } },
      { t: tOlho, fn: function () { som('olho'); } },
      { t: tSaca, fn: function () { som('rasga'); tufos(PT, AL.x, AL.y, 4, e); } },
      { t: tSaca + dSaca - 40, fn: function () { som('agulha'); som('algodao'); tufos(PT, AL.x, AL.y, 3, e); } },
      { t: tCut, fn: function () { if (usaCut) som('cutin'); } },
      { t: tMira, fn: function () { som('mira'); } },
      { t: tTiro, fn: function () { som('tiro'); } },
      { t: tHit, fn: function (P) {
        tH = P.t; som('tsuk', 1.35); som('batida'); flash = 1; P.hit(70); P.tremor = 8;
        P.impacto([['neg', 35], ['pos', 35]], E.x, E.y, function (g, tinta) { g.save(); g.strokeStyle = tinta; g.lineCap = 'round'; g.lineWidth = rT.width * 0.1; const s = rT.width * 0.42; g.beginPath(); g.moveTo(E.x - s, E.y - s); g.lineTo(E.x + s, E.y + s); g.moveTo(E.x + s, E.y - s); g.lineTo(E.x - s, E.y + s); g.stroke(); g.restore(); });
        AN.push({ t0: P.t, x: E.x, y: E.y, r0: 10 * et, r1: 150 * et, cor: VERMELHO, w: 5 * et, dur: 420 }, { t0: P.t + 50, x: E.x, y: E.y, r0: 10 * et, r1: 200 * et, cor: LILAS, w: 3 * et, dur: 520 });
        costurasVoando(PT, E.x, E.y, 9, et); faiscas(PT, E.x, E.y, 12, et);
        letras = letrasDe(P.g, 'TSUK!', clamp(56 * et, 32, 84), 9);
        if (dano != null && dano !== false) numT = { t0: P.t + 90, txt: '−' + dano };
        if (op.onImpacto) { try { op.onImpacto({ dano: dano }); } catch (x) { console.error(x); } }
      } },
      { t: tPuxa, fn: function () { som('puxa'); } },
      { t: tPuxa + dPuxa, fn: function () { som('algodao'); tufos(PT, AL.x, AL.y, 4, e); } }
    ];
    function pino(t) {   // onde está o alfinete: cabeça, ângulo, parte visível, ponta à mostra
      if (t < tSaca + dSaca) { const u = easeOut(clamp((t - tSaca) / dSaca)); return { hx: lerp(AL.x, M.x - dxM * 0, u), hy: lerp(AL.y, M.y, u) - L * 0.2 * Math.sin(Math.PI * u), ang: Math.PI / 2 + Math.sin(u * 6) * 0.15 * (1 - u), L: L * u, ponta: u > 0.96, k: u }; }
      if (t < tTiro) { const u = ease(clamp((t - tMira) / dMira)), a = lerp(Math.PI / 2, angM, u) + (t >= tMira ? 0 : Math.sin(t / 90) * 0.08); return { hx: M.x - Math.cos(a) * L * 0.5 * u, hy: M.y - Math.sin(a) * L * 0.5 * u + Math.sin(t / 120) * 3, ang: a, L: L, ponta: true, k: 1 }; }
      if (t < tHit) { const u = easeIn(clamp((t - tTiro) / dTiro)), H0 = { x: M.x - dxM * L * 0.5, y: M.y - dyM * L * 0.5 }, H1 = { x: E.x - dxM * L * 0.7, y: E.y - dyM * L * 0.7 }; return { hx: lerp(H0.x, H1.x, u), hy: lerp(H0.y, H1.y, u), ang: angM, L: L, ponta: true, k: 1 }; }
      if (t < tPuxa) { const s = t - tHit, w = Math.sin(s / 28) * 0.1 * (1 - clamp(s / 380)); return { hx: E.x - Math.cos(angM + w) * L * 0.7, hy: E.y - Math.sin(angM + w) * L * 0.7, ang: angM + w, L: L * 0.7, ponta: false, k: 1 }; }
      const u = clamp((t - tPuxa) / dPuxa), q = ease(u), H1 = { x: E.x - dxM * L * 0.7, y: E.y - dyM * L * 0.7 }, a = angM + q * PI2 * 1.5 * lado;
      return { hx: lerp(H1.x, AL.x, q), hy: lerp(H1.y, AL.y, q) - Math.sin(Math.PI * q) * rD.height * 0.35, ang: a, L: L * (1 - 0.6 * q), ponta: true, k: 1 - 0.5 * q, fim: u >= 1 };
    }
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 380)) / 380));
      flash = Math.max(0, flash - dt * 3.4);
      /* o Dabby: puxa (inclina para trás), arremessa (vai para a frente) e dá o puxão */
      const pu = t >= tSaca && t < tMira ? forma(t - tSaca, 80, dSaca + 100) : 0, ar = forma(t - tTiro + 40, 40, 260), ya = forma(t - tPuxa, 40, 300);
      dab.style.translate = (lado * (10 * ar - 8 * ya) * e).toFixed(1) + 'px ' + (4 * pu * e).toFixed(1) + 'px'; dab.style.rotate = (lado * (-4 * pu + 6 * ar - 7 * ya)).toFixed(2) + 'deg'; dab.style.zIndex = '7';
      const gl = forma(t - tOlho, 40, 400); dab.style.filter = fD + (gl > 0.02 ? 'drop-shadow(0 0 ' + (12 * gl).toFixed(1) + 'px rgba(' + SANGUE + ',' + (0.8 * gl).toFixed(2) + '))' : '');
      if (tH != null) { const s = t - tH, kb = forma(s, 20, 260), fl = forma(s, 8, 200); alvo.style.translate = (dxM * 10 * et * kb + (calmo ? 0 : rnd(-3, 3) * fl)).toFixed(1) + 'px ' + (dyM * 10 * et * kb).toFixed(1) + 'px'; alvo.style.filter = fT + (fl > 0.02 ? 'sepia(' + (0.6 * fl).toFixed(2) + ') hue-rotate(' + (-60 * fl).toFixed(0) + 'deg) saturate(' + (1 + 1.5 * fl).toFixed(2) + ') brightness(' + (1 + 0.3 * fl).toFixed(2) + ')' : ''); alvo.style.zIndex = '6'; }
      penumbra(g, P.W, P.H, 0.42 * ease(clamp(t / 260)) * sai, [{ x: CD.x, y: CD.y, rx: rD.width * 0.95, ry: rD.height * 0.8 }, { x: CT.x, y: CT.y, rx: rT.width * 0.95, ry: rT.height * 0.8 }]);
      vinheta(g, P.W, P.H, 0.4 * ease(clamp(t / 400)) * sai);
      if (titulo) faixa(g, P.W, fx, fy, fw, fh, titulo, (dano != null && dano !== false ? 'ATK ' + dano : 'ALFINETE') + ' · VODU', (t - 20) / 170, (t - (tMira + 60)) / 200, [ROXO2, '#2a1a5a', '#8e0f2b']);
      if (gl > 0.02) kira(g, OB.x, OB.y, rD.width * 0.22 * gl, gl, t / 200, SANGUE);
      const pn = pino(t);
      /* a mira: pontos de costura até o alvo */
      if (t >= tMira && t < tTiro + 60) { const a = clamp((t - tMira) / 120) * (1 - clamp((t - tTiro) / 60)); g.save(); g.globalAlpha = a; g.setLineDash([8 * e, 7 * e]); g.lineDashOffset = -t / 15; g.lineCap = 'round'; g.beginPath(); g.moveTo(M.x + dxM * L * 0.55, M.y + dyM * L * 0.55); g.lineTo(E.x, E.y); g.lineWidth = 5 * e; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = 2.5 * e; g.strokeStyle = '#ffffff'; g.stroke(); g.setLineDash([]); g.restore(); xis(g, E.x, E.y, 9 * et * pop(clamp((t - tMira) / 160)), t / 300, a, VERMELHO); }
      /* a linha: do rasgo de algodão até a cabeça do alfinete */
      if (t >= tSaca + 60 && !pn.fim) { const tenso = t >= tPuxa ? 1 : t >= tHit ? 0.2 : 0, curv = lado * rD.height * 0.18 * (1 - tenso) * (t < tTiro ? 0.4 : 1); fio(g, AL, { x: pn.hx, y: pn.hy }, curv, 0, 1, 1, clamp(3.2 * e, 2.4, 4.4), t, 3 * (1 - tenso)); }
      aneis(g, AN, t);
      if (t >= tTiro && t < tHit) { for (let i = 1; i <= 4; i++) pt(PT, { f: 'risco', x: pn.hx + dxM * pn.L * 0.5, y: pn.hy + dyM * pn.L * 0.5, vx: -dxM * 900 * e, vy: -dyM * 900 * e, atr: 6, s: 2.5 * e, life: 90, cor: i % 2 ? '#ffffff' : ROSA }); }
      if (tH != null && t - tH < 520) boneco(g, CT.x, CT.y + rT.height * 0.05, rT.height * 0.82, (1 - ease(clamp((t - tH - 200) / 320))) * 0.9, t);
      if (tH != null && t < tPuxa) furo(g, E.x, E.y, 7 * et, 1);
      if (t >= tSaca) alfinete(g, pn.hx, pn.hy, pn.L, pn.ang, pn.fim ? 0 : 1, pn.ponta);
      passoPt(PT, dt); desenharPt(g, PT);
      if (tH != null) {
        const s = t - tH;
        if (flash > 0.01) brilho(g, E.x, E.y, 120 * et, flash, SANGUE);
        desenharLetras(g, P, letras, CT.x - lado * rT.width * 0.1, Math.max(56, rT.top - 16 * et), s, clamp(56 * et, 32, 84), 3 * et, '#ffffff', ROSA, '#8e0f2b', 700);
        if (numT) numero(g, P, numT.txt, CT.x + lado * rT.width * 0.3, CT.y - rT.height * 0.05, t - numT.t0, clamp(46 * et, 28, 70));
      }
      if (t > tPuxa + dPuxa) risada(g, clamp(CD.x + lado * rD.width * 0.2, 70, P.W - 70), rD.top - 4 * e, t - tPuxa - dPuxa, clamp(28 * e, 18, 38));
      if (usaCut) cutin(g, P.W, P.H, by, bh, img, (t - tCut) / 110, (t - (tCut + dCut - 110)) / 110, t - tCut, lado, false);
    }
    function limpar() { devolve(sD); devolve(sT); }
    ev.push({ t: tPuxa + dPuxa + 30, fn: function () { som('risada'); } });
    return rodar(FIM, ev, desenhar, limpar, calmo).then(function () { return { dano: dano }; });
  }

  /* VODU: a linha amarra o alvo, o círculo de costura fecha e o alfinete gigante crava: o alvo vira o boneco */
  function vodu(dab, alvo, op, calmo) {
    const W = global.innerWidth, H = global.innerHeight, rD = caixaTela(dab), rT = caixaTela(alvo), CD = centro(rD), CT = centro(rT), e = escDe(rD), et = escDe(rT);
    const som = sonoriza(op), sD = guarda(dab), sT = guarda(alvo), fD = filtroBase(dab), fT = filtroBase(alvo), img = arteDe(dab).img;   // Patch da arena
    const titulo = op.titulo === false ? null : (op.titulo === true || op.titulo == null ? 'VODU' : String(op.titulo));
    const usaCut = op.cutin !== false && !calmo && !!img, lado = CT.x >= CD.x ? 1 : -1;
    let antigo = op.de && op.de !== alvo && op.de.isConnected ? op.de : null; if (!antigo) { const v = vinculos.get(dab); if (v && v !== alvo && v.isConnected && marcas.has(v)) antigo = v; }
    const AL = pontoArte(dab, ARTE.algodao), OB = pontoArte(dab, ARTE.botao), rTe = alvo.getBoundingClientRect(), PO = poseAlfinete(rTe, 1);
    const Lt = PO.L * 1.4, rCab = Lt * 0.12 + 8, D = Math.max(PO.L * 0.6, Math.min(clamp(rT.height * 0.75, 90, 260), (PO.hy - rCab) / Math.max(0.2, -Math.sin(ANG + Math.PI)), (W - rCab - PO.hx) / Math.max(0.2, Math.cos(ANG + Math.PI)))), A0 = { x: PO.hx - PO.dx * D, y: PO.hy - PO.dy * D };   // o alfinete gigante, pairando antes de cravar
    const S0 = antigo ? poseAlfinete(antigo.getBoundingClientRect(), 1) : null, ORI = S0 ? { x: S0.hx, y: S0.hy } : AL;
    const tOlho = 100, tSai = 160, dSai = 620, tCut = 240, dCut = 660, tLinha = usaCut ? tCut + dCut - 80 : 520, dLinha = 260, tAmarra = tLinha + dLinha - 40, dAmarra = 420, tCirc = tLinha + 120, dCirc = 520;
    const tAlf = tAmarra + dAmarra + 160, dAlf = 120, tCrava = tAlf + dAlf, FIM = tCrava + 1350;
    const fh = clamp(Math.min(W, H) * 0.085, 40, 64), fw = Math.min(W - 24, fh * 7.6), fy = clamp(Math.min(rD.top, rT.top) - fh * 0.85, fh * 0.75 + 6, H - fh), fx = (CD.x + CT.x) / 2;
    const bh = clamp(Math.min(W, H) * 0.24, 86, 200), by = clamp((CD.y + CT.y) / 2, bh * 0.62 + 6, H - bh * 0.62 - 6);
    const PT = [], AN = [];
    let tC = null, letras = null, flash = 0;
    if (antigo) { desligarMarca(antigo, true); }
    const ev = [
      { t: 20, fn: function () { if (titulo) som('faixa'); } },
      { t: tOlho, fn: function () { som('olho'); som('caixa'); } },
      { t: tSai, fn: function () { if (antigo) som('pop'); else { som('rasga'); tufos(PT, AL.x, AL.y, 5, e); } } },
      { t: tCut, fn: function () { if (usaCut) som('cutin'); } },
      { t: tLinha, fn: function () { som('linha', dLinha / 1000); } },
      { t: tAmarra, fn: function () { som('aperta'); } },
      { t: tCirc, fn: function () { som('costura'); } },
      { t: tAlf - 60, fn: function () { som('tiro'); } },
      { t: tCrava, fn: function (P) {
        tC = P.t; som('crava'); som('batida'); flash = 1; P.hit(110); P.tremor = 12;
        P.impacto([['inv', 40], ['neg', 45]], PO.ex, PO.ey, function (g, tinta) { g.save(); g.fillStyle = tinta; g.translate(CT.x, CT.y); const k = rT.height * 1.1; g.beginPath(); g.arc(0, -0.3 * k, 0.17 * k, 0, PI2); g.fill(); g.fillRect(-0.4 * k, -0.15 * k, 0.8 * k, 0.17 * k); g.fillRect(-0.14 * k, -0.15 * k, 0.28 * k, 0.4 * k); g.fillRect(-0.2 * k, 0.2 * k, 0.15 * k, 0.28 * k); g.fillRect(0.05 * k, 0.2 * k, 0.15 * k, 0.28 * k); g.restore(); });
        AN.push({ t0: P.t, x: PO.ex, y: PO.ey, r0: 12 * et, r1: 230 * et, cor: VERMELHO, w: 6 * et, dur: 520 }, { t0: P.t + 60, x: PO.ex, y: PO.ey, r0: 12 * et, r1: 300 * et, cor: LILAS, w: 4 * et, dur: 640 });
        costurasVoando(PT, PO.ex, PO.ey, 14, et); faiscas(PT, PO.ex, PO.ey, 16, et);
        letras = letrasDe(P.g, 'TSUK!!', clamp(64 * et, 36, 96), 19);
        if (op.onImpacto) { try { op.onImpacto({ alvo: alvo }); } catch (x) { console.error(x); } }
      } },
      { t: tCrava + 160, fn: function () { vinculos.set(dab, alvo); ligarMarca(alvo, dab, Object.assign({}, op, { imediato: true })); } },
      { t: tCrava + 260, fn: function () { som('carimbo'); } },
      { t: tCrava + 480, fn: function () { som('risada'); } }
    ];
    function pino(t) {   // o alfinete gigante: sai do algodão (ou da carta marcada antes), paira sobre o alvo e crava
      if (t < tSai) return null;
      if (t < tAlf) {
        const u = ease(clamp((t - tSai) / dSai)), q = easeOut(clamp((t - tSai) / 160));
        const x = lerp(ORI.x, A0.x, u), y = lerp(ORI.y, A0.y, u) - Math.sin(Math.PI * u) * Math.min(rD.height, H * 0.3) * 0.5, a = lerp(antigo ? S0.ang : -Math.PI / 2, ANG + (u < 1 ? PI2 * lado : 0), u) + (u >= 1 ? Math.sin(t / 40) * 0.04 * clamp((t - tSai - dSai) / 200) : 0);
        return { hx: x, hy: y, ang: a, L: Lt * (0.45 + 0.55 * u) * (antigo ? 1 : q), ponta: true };
      }
      const u = easeIn(clamp((t - tAlf) / dAlf)), hx = PO.hx - PO.dx * D * (1 - u), hy = PO.hy - PO.dy * D * (1 - u), vis = PO.L + D * (1 - u);
      return { hx: hx, hy: hy, ang: ANG, L: Math.min(Lt, vis), ponta: vis >= Lt };
    }
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 420)) / 420));
      flash = Math.max(0, flash - dt * 3);
      const gl = forma(t - tOlho, 60, 700), ri = t > tCrava + 480 ? forma(t - tCrava - 480, 40, 500) : 0;
      dab.style.filter = fD + (gl + ri > 0.02 ? 'drop-shadow(0 0 ' + (14 * Math.max(gl, ri)).toFixed(1) + 'px rgba(' + SANGUE + ',' + (0.85 * Math.max(gl, ri)).toFixed(2) + '))' : ''); dab.style.zIndex = '7';
      dab.style.rotate = (ri * Math.sin(t / 45) * 3).toFixed(2) + 'deg';
      if (tC != null) { const s = t - tC, kb = forma(s, 20, 300), fl = forma(s, 10, 300); alvo.style.translate = ((calmo ? 0 : rnd(-4, 4) * fl)).toFixed(1) + 'px ' + (8 * et * kb).toFixed(1) + 'px'; alvo.style.scale = String(1 - 0.04 * kb); alvo.style.filter = fT + (fl > 0.02 ? 'sepia(' + (0.7 * fl).toFixed(2) + ') hue-rotate(' + (-80 * fl).toFixed(0) + 'deg) saturate(' + (1 + 2 * fl).toFixed(2) + ')' : ''); alvo.style.zIndex = '6'; }
      penumbra(g, P.W, P.H, 0.55 * ease(clamp(t / 300)) * sai, [{ x: CD.x, y: CD.y, rx: rD.width * 0.95, ry: rD.height * 0.8 }, { x: CT.x, y: CT.y, rx: rT.width * 1.05, ry: rT.height * 0.85 }]);
      vinheta(g, P.W, P.H, 0.55 * ease(clamp(t / 400)) * sai);
      if (titulo) faixa(g, P.W, fx, fy, fw, fh, titulo, Math.round(Efeitos.dabby.regra.redireciona * 100) + '% DO DANO', (t - 20) / 170, (t - (tLinha + 60)) / 200, [ROXO, '#1a0f3a', '#8e0f2b']);
      if (gl > 0.02) kira(g, OB.x, OB.y, rD.width * 0.26 * gl, gl, t / 200, SANGUE);
      /* o círculo de costura e a linha amarrando o alvo */
      const someAmarra = tC != null ? 1 - ease(clamp((t - tC - 150) / 450)) : 1;
      circuloCostura(g, CT.x, CT.y, rT.width * 0.82, rT.height * 0.6, easeOut(clamp((t - tCirc) / dCirc)), (tC != null ? 1 - ease(clamp((t - tC - 500) / 500)) : 1) * sai, t);
      const pn = pino(t);
      if (pn && t >= tSai + 40 && t < tLinha + 160) { const a = 1 - ease(clamp((t - tLinha) / 160)); fio(g, AL, { x: pn.hx, y: pn.hy }, lado * rD.height * 0.2, 0, 1, a, clamp(3.2 * e, 2.4, 4.4), t, 3); }
      if (t >= tLinha) { const u = easeOut(clamp((t - tLinha) / dLinha)); fio(g, AL, CT, -lado * rT.height * 0.25, 0, u, someAmarra, clamp(3.6 * e, 2.6, 5), t, 4); }
      if (t >= tAmarra) amarra(g, CT.x, CT.y, rT.width, rT.height, easeOut(clamp((t - tAmarra) / dAmarra)), someAmarra, t, tC != null ? 1 - 0.15 * ease(clamp((t - tC) / 150)) : 1);
      aneis(g, AN, t);
      if (tC != null && t - tC < 700) boneco(g, CT.x, CT.y + rT.height * 0.05, rT.height * 0.9, (1 - ease(clamp((t - tC - 300) / 400))) * 0.95, t);
      if (pn) { if (tC == null && t >= tAlf - 40) brilho(g, PO.ex, PO.ey, rT.width * 0.4, clamp((t - tAlf + 40) / 100), SANGUE); if (tC != null) furo(g, PO.ex, PO.ey, rTe.width * 0.03, 1); alfinete(g, pn.hx, pn.hy, pn.L, pn.ang, tC != null ? 1 - clamp((t - tC - 900) / 200) : 1, pn.ponta); }
      passoPt(PT, dt); desenharPt(g, PT);
      if (tC != null) {
        const s = t - tC;
        if (flash > 0.01) brilho(g, PO.ex, PO.ey, 150 * et, flash, SANGUE);
        desenharLetras(g, P, letras, CT.x, Math.max(60, rT.top - 18 * et), s, clamp(64 * et, 36, 96), 3 * et, '#ffffff', ROSA, '#8e0f2b', 700);
        carimbar(g, P, CT.x, CT.y + rT.height * 0.18, s - 260, 'MARCADO!', clamp(34 * et, 22, 50), '#ffffff', LILAS, ROXO);
        if (s > 420) { const u = s - 420, a = clamp(u / 140) * (1 - ease(clamp((s - 1000) / 250))); g.globalAlpha = a; textoM(g, 'RECEBE ' + Math.round(Efeitos.dabby.regra.redireciona * 100) + '% DO DANO DO DABBY', clamp(CT.x, 120, P.W - 120), CT.y + rT.height * 0.18 + clamp(34 * et, 22, 50) * 0.95, clamp(12 * et, 10, 17) * pop(clamp(u / 140)), 0, '#ffffff', LILAS, TINTA); g.globalAlpha = 1; }
        risada(g, clamp(CD.x, 70, P.W - 70), rD.top - 4 * e, s - 480, clamp(28 * e, 18, 38));
      }
      if (usaCut) cutin(g, P.W, P.H, by, bh, img, (t - tCut) / 110, (t - (tCut + dCut - 110)) / 110, t - tCut, lado, true);
    }
    function limpar() { devolve(sD); devolve(sT); vinculos.set(dab, alvo); ligarMarca(alvo, dab, Object.assign({}, op, { imediato: true })); }
    return rodar(FIM, ev, desenhar, limpar, calmo).then(function () { return { alvo: alvo }; });
  }

  /* REDIRECIONAR: o golpe acerta o Dabby, a linha aparece e 80% da dor corre por ela até o marcado */
  function redirecionar(dab, op, calmo) {
    const W = global.innerWidth, H = global.innerHeight, rD = caixaTela(dab), CD = centro(rD), e = escDe(rD);
    const alvo = op.alvo && op.alvo.isConnected && op.alvo !== dab ? op.alvo : marcadoDe(dab), tem = !!alvo;
    const dano = op.dano == null ? 100 : op.dano, dv = tem ? divide(dano) : { redirecionado: 0, sofrido: Math.max(0, +dano || 0) };
    const de = op.de && op.de.isConnected && op.de !== dab ? op.de : null, rA = de ? caixaTela(de) : null, CA = de ? centro(rA) : { x: CD.x + rD.width * 0.6, y: -rD.height * 0.5 };
    const som = sonoriza(op), sD = guarda(dab), fD = filtroBase(dab), sA = de ? guarda(de) : null, sT = tem && alvo !== de ? guarda(alvo) : null, fT = tem ? filtroBase(alvo) : '';
    const rT = tem ? caixaTela(alvo) : null, CT = tem ? centro(rT) : null, et = tem ? escDe(rT) : e, PO = tem ? poseAlfinete(alvo.getBoundingClientRect(), 1) : null, AL = pontoArte(dab, ARTE.algodao);
    const dx = CD.x - CA.x, dy = CD.y - CA.y, dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl, IMP = { x: CD.x - ux * rD.height * 0.1, y: CD.y - uy * rD.height * 0.1 };
    const tVem = de ? 120 : 60, tHit = tVem + 200, tFio = tHit + 50, dFio = 130, tPulso = tHit + 160, dPulso = 320, tChega = tPulso + dPulso, FIM = tem ? tChega + 1150 : tHit + 1000;
    const curv = tem ? (CT.x >= CD.x ? -1 : 1) * Math.hypot(CT.x - CD.x, CT.y - CD.y) * 0.18 : 0, PT = [], AN = [];
    let tH = null, tG = null, numD = null, numT = null, letras = null, flash = 0;
    const ev = [
      { t: tVem, fn: function () { som('golpe'); } },
      { t: tHit, fn: function (P) {
        tH = P.t; som('pancada'); som('algodao'); flash = 1; P.hit(60); P.tremor = 7;
        P.impacto([['pos', 35]], IMP.x, IMP.y);
        tufos(PT, IMP.x, IMP.y, 6, e); faiscas(PT, IMP.x, IMP.y, 10, e);
        AN.push({ t0: P.t, x: IMP.x, y: IMP.y, r0: 12 * e, r1: 150 * e, cor: '#ffffff', w: 5 * e, dur: 380 });
        if (dv.sofrido > 0 || !tem) numD = { t0: P.t + 60, txt: '−' + dv.sofrido };
        if (op.onImpacto) { try { op.onImpacto({ dano: dano, sofrido: dv.sofrido, redirecionado: dv.redirecionado }); } catch (x) { console.error(x); } }
      } },
      { t: tFio, fn: function () { if (tem) som('linha', 0.14); } },
      { t: tPulso, fn: function () { if (tem) som('pulso', dPulso / 1000); } },
      { t: tChega, fn: function (P) {
        if (!tem) return;
        tG = P.t; som('tsuk', 1.1); som('batida'); P.hit(80); P.tremor = 10;
        P.impacto([['neg', 40]], PO.ex, PO.ey);
        const M = marcas.get(alvo); if (M) M.golpe = performance.now();
        AN.push({ t0: P.t, x: PO.ex, y: PO.ey, r0: 10 * et, r1: 200 * et, cor: VERMELHO, w: 6 * et, dur: 480 }, { t0: P.t + 50, x: PO.ex, y: PO.ey, r0: 10 * et, r1: 260 * et, cor: LILAS, w: 3 * et, dur: 560 });
        costurasVoando(PT, PO.ex, PO.ey, 9, et); faiscas(PT, PO.ex, PO.ey, 12, et);
        letras = letrasDe(P.g, 'VODU!', clamp(52 * et, 30, 80), 27);
        numT = { t0: P.t + 80, txt: '−' + dv.redirecionado };
        if (op.onRedireciona) { try { op.onRedireciona({ alvo: alvo, dano: dv.redirecionado }); } catch (x) { console.error(x); } }
      } },
      { t: tChega + 140, fn: function () { if (tem) som('risada'); } }
    ];
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 380)) / 380));
      flash = Math.max(0, flash - dt * 3.5);
      if (de) { const q = t < tHit ? ease(clamp((t - tVem + 80) / 200)) : 1 - ease(clamp((t - tHit) / 260)); de.style.translate = (ux * 22 * e * q).toFixed(1) + 'px ' + (uy * 22 * e * q).toFixed(1) + 'px'; de.style.zIndex = '6'; }
      if (tH != null) { const s = t - tH, kb = forma(s, 20, 260), fl = forma(s, 8, 200); dab.style.translate = (ux * 12 * e * kb + (calmo ? 0 : rnd(-2, 2) * fl)).toFixed(1) + 'px ' + (uy * 12 * e * kb).toFixed(1) + 'px'; dab.style.rotate = ((ux >= 0 ? 1 : -1) * 4 * kb).toFixed(2) + 'deg'; }
      const ri = tG != null ? forma(t - tG - 140, 40, 500) : 0;
      dab.style.filter = fD + (ri > 0.02 ? 'drop-shadow(0 0 ' + (14 * ri).toFixed(1) + 'px rgba(' + SANGUE + ',' + (0.85 * ri).toFixed(2) + '))' : ''); dab.style.zIndex = '7';
      if (tG != null) { const s = t - tG, kb = forma(s, 20, 300), fl = forma(s, 10, 260); alvo.style.translate = ((calmo ? 0 : rnd(-4, 4) * fl)).toFixed(1) + 'px ' + (7 * et * kb).toFixed(1) + 'px'; alvo.style.filter = fT + (fl > 0.02 ? 'sepia(' + (0.7 * fl).toFixed(2) + ') hue-rotate(' + (-80 * fl).toFixed(0) + 'deg) saturate(' + (1 + 2 * fl).toFixed(2) + ')' : ''); alvo.style.zIndex = '6'; }
      const bur = [{ x: CD.x, y: CD.y, rx: rD.width * 0.95, ry: rD.height * 0.8 }]; if (tem) bur.push({ x: CT.x, y: CT.y, rx: rT.width * 0.95, ry: rT.height * 0.8 }); if (de && de !== alvo) bur.push({ x: CA.x, y: CA.y, rx: rA.width * 0.9, ry: rA.height * 0.8 });
      penumbra(g, P.W, P.H, 0.4 * ease(clamp(t / 220)) * sai, bur);
      /* o golpe vindo */
      if (t >= tVem && t < tHit + 40) { const u = easeIn(clamp((t - tVem) / (tHit - tVem))), x = lerp(CA.x, IMP.x, u), y = lerp(CA.y, IMP.y, u), l = rD.height * 0.5; g.save(); g.lineCap = 'round'; g.strokeStyle = TINTA; g.lineWidth = 12 * e; g.beginPath(); g.moveTo(x - ux * l, y - uy * l); g.lineTo(x, y); g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 6 * e; g.stroke(); g.restore(); brilho(g, x, y, 30 * e, 0.9, LUZ); }
      /* a linha do vodu, com a dor correndo até o marcado */
      if (tem && t >= tFio) {
        const u = easeOut(clamp((t - tFio) / dFio)), a = 1 - ease(clamp((t - tChega - 300) / 400)), pu = t >= tPulso && t < tChega + 40 ? easeIn(clamp((t - tPulso) / dPulso)) : null;
        const B = { x: PO.hx, y: PO.hy };
        fio(g, AL, B, curv * (1 - 0.5 * forma(t - tChega, 20, 300)), 0, u, a, clamp(3.6 * e, 2.6, 5), t, 2, pu);
        if (pu != null) { const p = curvaFio(AL, B, curv)(pu, 0); for (let i = 0; i < 2; i++) pt(PT, { f: 'risco', x: p[0], y: p[1], vx: rnd(-60, 60), vy: rnd(-60, 60), atr: 4, s: 2.5 * e, life: 160, cor: i ? '#ffd0d8' : VERMELHO }); g.globalAlpha = clamp(pu * 6); textoM(g, Math.round(Efeitos.dabby.regra.redireciona * 100) + '%', p[0], p[1] - 18 * e, clamp(20 * e, 14, 28), -0.05, '#ffffff', ROSA, '#8e0f2b'); g.globalAlpha = 1; }
      }
      aneis(g, AN, t);
      if (tG != null && t - tG < 520) boneco(g, CT.x, CT.y + rT.height * 0.05, rT.height * 0.82, (1 - ease(clamp((t - tG - 200) / 320))) * 0.85, t);
      passoPt(PT, dt); desenharPt(g, PT);
      if (tH != null) {
        const s = t - tH;
        if (s < 180) { const kk = s < 60 ? lerp(0.3, 1, s / 60) : lerp(1, 0.8, (s - 60) / 120); g.save(); g.fillStyle = '#ffffff'; estrelaDentada(g, IMP.x, IMP.y, 70 * e * kk, 10, 0.3, 5, 0.42); g.lineJoin = 'round'; g.lineWidth = 5 * e; g.strokeStyle = TINTA; g.stroke(); g.fill(); g.restore(); }
        if (flash > 0.01) brilho(g, IMP.x, IMP.y, 110 * e, flash, LUZ);
        if (numD) numero(g, P, numD.txt, CD.x + rD.width * 0.3, CD.y - rD.height * 0.12, t - numD.t0, clamp((tem ? 32 : 46) * e, 22, 70));
      }
      if (tG != null) {
        const s = t - tG;
        desenharLetras(g, P, letras, CT.x, Math.max(56, rT.top - 16 * et), s, clamp(52 * et, 30, 80), 3 * et, '#ffffff', ROSA, '#8e0f2b', 700);
        if (numT) numero(g, P, numT.txt, CT.x + rT.width * 0.28, CT.y - rT.height * 0.05, t - numT.t0, clamp(50 * et, 30, 76));
        risada(g, clamp(CD.x, 70, P.W - 70), rD.top - 4 * e, s - 140, clamp(28 * e, 18, 38));
      }
    }
    function limpar() { devolve(sD); if (sA) devolve(sA); if (sT) devolve(sT); }
    return rodar(FIM, ev, desenhar, limpar, calmo).then(function () { return { dano: dano, redirecionado: dv.redirecionado, sofrido: dv.sofrido, alvo: alvo }; });
  }

  /* SOLTAR: o marcado morreu; o alfinete salta da carta, a linha arrebenta e ele volta para o Dabby */
  function soltar(alvo, op, calmo) {
    const W = global.innerWidth, H = global.innerHeight, M = marcas.get(alvo), dab = op.dabby && op.dabby.isConnected ? op.dabby : (M && M.dabby && M.dabby.isConnected ? M.dabby : null);
    const som = sonoriza(op), rTe = alvo.getBoundingClientRect(), PO = poseAlfinete(rTe, 1), et = escDe(caixaTela(alvo));
    const rD = dab ? caixaTela(dab) : null, CD = dab ? centro(rD) : null, e = dab ? escDe(rD) : et, AL = dab ? pontoArte(dab, ARTE.algodao) : null;
    if (dab && vinculos.get(dab) === alvo) vinculos.delete(dab);
    desligarMarca(alvo, true);
    const tPop = 160, tVolta = 420, dVolta = 520, FIM = (dab ? tVolta + dVolta : tVolta) + 1000, Lf = PO.L * 1.9, rT = caixaTela(alvo), CT = centro(rT), sai0 = FIM - 350, lado = dab ? (CD.x >= PO.ex ? 1 : -1) : 1, PT = [];
    const ev = [
      { t: 30, fn: function () { som('puxa'); } },
      { t: tPop, fn: function (P) { som('pop'); som('arrebenta'); faiscas(PT, PO.ex, PO.ey, 10, et); costurasVoando(PT, PO.ex, PO.ey, 5, et); letras = letrasDe(P.g, 'PLOC!', clamp(40 * et, 26, 60), 31); tP = P.t; } },
      { t: tVolta, fn: function () { if (dab) som('puxa'); } },
      { t: tVolta + dVolta, fn: function () { if (dab) { som('algodao'); som('marca'); tufos(PT, AL.x, AL.y, 5, e); } } }
    ];
    let letras = null, tP = null;
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - sai0) / 350));
      const bur = [{ x: CT.x, y: CT.y, rx: rT.width * 0.95, ry: rT.height * 0.8 }]; if (dab) bur.push({ x: CD.x, y: CD.y, rx: rD.width * 0.95, ry: rD.height * 0.8 });
      penumbra(g, P.W, P.H, 0.32 * ease(clamp(t / 200)) * sai, bur);
      let hx, hy, ang, L, pontaV, a = 1;
      if (t < tPop) { const w = Math.sin(t / 22) * 0.08 * clamp(t / 100); hx = PO.ex - Math.cos(ANG + w) * PO.L; hy = PO.ey - Math.sin(ANG + w) * PO.L; ang = ANG + w; L = PO.L; pontaV = false; furo(g, PO.ex, PO.ey, rTe.width * 0.03, 1); }
      else if (t < tVolta || !dab) { const s = (t - tPop) / 1000, q = easeOut(clamp((t - tPop) / 140)); hx = PO.hx - PO.dx * Lf * 0.5 * q + (dab ? 0 : 0); hy = PO.hy - PO.dy * Lf * 0.5 * q + (dab ? 0 : 900 * s * s * e - 200 * s * e); ang = ANG + q * 0.6 * lado + (dab ? 0 : s * 6); L = lerp(PO.L, Lf, q); pontaV = true; if (!dab) a = 1 - ease(clamp((t - tPop - 500) / 400)); }
      else { const u = clamp((t - tVolta) / dVolta), q = ease(u), H0 = { x: PO.hx - PO.dx * Lf * 0.5, y: PO.hy - PO.dy * Lf * 0.5 }; hx = lerp(H0.x, AL.x, q); hy = lerp(H0.y, AL.y, q) - Math.sin(Math.PI * q) * Math.min(H * 0.25, 160); ang = ANG + 0.6 * lado + q * PI2 * 1.5 * lado; L = Lf * (1 - 0.65 * q); pontaV = true; a = u >= 1 ? 0 : 1; }
      if (t >= tPop && t < tPop + 600) { const s = (t - tPop) / 1000, A = { x: PO.hx + PO.dx * Lf * 0.08, y: PO.hy + PO.dy * Lf * 0.08 + 700 * s * s * et }; g.save(); g.globalAlpha = 1 - clamp(s / 0.6); g.lineCap = 'round'; g.beginPath(); g.moveTo(A.x, A.y); g.quadraticCurveTo(A.x + 10 * et, A.y + rTe.height * 0.12, A.x - 4 * et, A.y + rTe.height * 0.24); g.lineWidth = 5; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = 2.6; g.strokeStyle = VERMELHO; g.stroke(); g.restore(); botaoCostura(g, A.x - 4 * et, A.y + rTe.height * 0.26, rTe.width * 0.04, s * 8, 1 - clamp(s / 0.6), LILAS); }
      if (dab && t >= tVolta && t < tVolta + dVolta) { const u = clamp((t - tVolta) / dVolta); fio(g, AL, { x: hx, y: hy }, lado * rD.height * 0.25 * (1 - u), 0, 1, 1, clamp(3 * e, 2.2, 4.2), t, 2); }
      if (t >= tPop && t < tPop + 260) brilho(g, PO.ex, PO.ey, rTe.width * 0.5, 1 - (t - tPop) / 260, SANGUE);
      alfinete(g, hx, hy, L, ang, a, pontaV);
      passoPt(PT, dt); desenharPt(g, PT);
      if (tP != null) desenharLetras(g, P, letras, PO.ex, Math.max(44, PO.hy - 14 * et), t - tP, clamp(40 * et, 26, 60), 2 * et, '#ffffff', ROSA, '#8e0f2b', 600);
      if (dab && t > tVolta + dVolta) { const s = t - tVolta - dVolta, aa = clamp(s / 140) * (1 - ease(clamp((s - 700) / 300))); g.globalAlpha = aa; textoM(g, 'ESCOLHA UM NOVO ALVO', clamp(CD.x, 120, P.W - 120), Math.max(30, rD.top - 18 * e), clamp(15 * e, 11, 20) * pop(clamp(s / 160)), -0.03, '#ffffff', LILAS, ROXO); g.globalAlpha = 1; }
    }
    return rodar(FIM, ev, desenhar, function () {}, calmo).then(function () { return { dabby: dab }; });
  }

  /* ═════════ API ═════════ */
  function opcoes(op) { return Object.assign({ som: true, volume: 0.8, titulo: true, cutin: true }, op); }
  const calmoDe = op => op.calmo != null ? !!op.calmo : calmoSistema;
  const fimDe = op => function (r) { if (op.onFim) { try { op.onFim(r); } catch (e) { console.error(e); } } return r; };
  const Db = Efeitos.dabby = {};
  Db.regra = { redireciona: 0.8 };
  Db.divide = divide;
  // Patch da arena: cada cena espera a arte das cartas SVG (carregaArtes) antes de medir.
  Db.ataque = Db.pin = function (dab, alvo, op) { op = opcoes(op); if (!dab || !alvo) return Promise.resolve({ dano: null }); return carregaArtes([dab, alvo]).then(function () { return ataque(dab, alvo, op, calmoDe(op)); }).then(fimDe(op)); };
  Db.vodu = function (dab, alvo, op) { op = opcoes(op); if (!dab || !alvo) return Promise.resolve({ alvo: null }); return carregaArtes([dab, alvo]).then(function () { return vodu(dab, alvo, op, calmoDe(op)); }).then(fimDe(op)); };
  Db.redirecionar = function (dab, op) { op = opcoes(op); if (!dab) return Promise.resolve({ dano: null, redirecionado: 0, sofrido: null, alvo: null }); return carregaArtes([dab, op.alvo, op.de]).then(function () { return redirecionar(dab, op, calmoDe(op)); }).then(fimDe(op)); };
  Db.soltar = function (alvo, op) { op = opcoes(op); if (!alvo) return Promise.resolve({ dabby: null }); return carregaArtes([alvo, op.dabby]).then(function () { return soltar(alvo, op, calmoDe(op)); }).then(fimDe(op)); };
  Db.marcar = function (dab, alvo, op) { if (!alvo) return Promise.resolve(); if (dab) { const v = vinculos.get(dab); if (v && v !== alvo) desligarMarca(v, true); vinculos.set(dab, alvo); } return ligarMarca(alvo, dab || null, opcoes(op)).then(function () {}); };
  Db.marcado = function (dab) { return marcadoDe(dab); };
  Db.remover = function (carta) { const E = marcas.get(carta); if (E && E.dabby && vinculos.get(E.dabby) === carta) vinculos.delete(E.dabby); desligarMarca(carta, true); };
})(window);
