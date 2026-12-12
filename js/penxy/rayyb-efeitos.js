/*!
 * Efeitos da RAYYB, guardiã dos Portões Primordiais (JS puro, sem áudio externo: tudo em canvas e Web Audio)
 *   Vigilante e serena, mas implacável: com a gema da lua crescente na testa, ela põe qualquer ameaça para dormir. Anime/mangá de
 *   luta frenética em cores chapadas com contorno de nanquim: a pílula preta com a cruz voando girando, a nuvem de gás do sono,
 *   a noite caindo com estrelas, a lua crescente subindo, a areia do sono em espiral, a canção de ninar de caixinha de música,
 *   o "Zzz" que fica na carta e, a cada turno, o dado para tentar acordar (1 ou 2: o despertador toca; senão, ronco).
 *
 *   Sleeping Pill . Efeitos.rayyb.ataque(rayyb, alvo, { dano: 80, soninho })     a pílula voa, estoura em gás (soninho: true = o alvo dorme)
 *   Soninho ....... Efeitos.rayyb.soninho(rayyb, alvo)                            a lua sobe, a areia cai, o alvo adormece (1 uso por rodada: o jogo controla)
 *   Acordar ....... Efeitos.rayyb.tentarAcordar(alvo, { resultado })              no turno do alvo: o dado rola; 1 ou 2 = acorda
 *   Estado ........ Efeitos.rayyb.dormir(carta, true | false) · Efeitos.rayyb.dormindo(carta) → true/false
 *   Regras ........ Efeitos.rayyb.regra = { acorda: [1, 2] } · Efeitos.rayyb.acorda(n) → true/false
 *
 *   await Efeitos.rayyb.ataque(rayyb, inimigo, { onImpacto: () => aplicarDano(inimigo, 80) });
 *   await Efeitos.rayyb.soninho(rayyb, inimigo);                     // o "Zzz" fica na carta do inimigo
 *   // no turno do inimigo adormecido:
 *   const r = await Efeitos.rayyb.tentarAcordar(inimigo, { resultado: dadoDoJogo });   // r = { resultado, acordou }
 *   if (!r.acordou) pularTurno(inimigo);
 *
 * Opções gerais: som (true) · volume (0.8) · titulo (true, false ou um texto seu) · cutin (true: close do rosto com a gema; precisa de um
 *   <img> na carta da Rayyb) · calmo (true/false; sem isso segue prefers-reduced-motion) · onImpacto() · onFim().
 * ataque: dano (80; null esconde) · soninho (false). tentarAcordar: resultado (1–6; sem isso sorteia) · dado (true: mostra o dado rolando)
 *   · onDado({ resultado, acorda }). Retorna Promise<{ resultado, acordou }>.
 * O "Zzz" fica dentro do elemento da carta: ele deve conter um <img> com a arte e não ter overflow:hidden.
 * Fonte dos textos: "German Beauty" se a página tiver; senão, Arial Black/Impact. O som só toca depois de um toque/clique do jogador.
 *
 * Patches da arena GOGHOS (v1.4.0), marcados com "Patch da arena":
 *   · as cartas da arena são SVG: a arte é o <image> principal da carta (a caixa na tela vem dele, e os pixels para as margens,
 *     o cut-in e o contorno vêm de um Image com a mesma arte, carregado antes do golpe);
 *   · signal (AbortSignal), encerrar() e pausado(): o golpe para junto com a série e congela enquanto o jogo está pausado;
 *   · trava de segurança: se o tempo real (fora da pausa) passar 6 s do fim previsto, o golpe encerra e a partida segue;
 *   · o "Zzz" e o dado de acordar ficam na camada exatamente sobre a arte pintada (ArenaCardEffects.artHost), que tem um <img> da mesma arte.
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
  const TINTA = '#0d0b14', PAPEL = '#f7f2ff';
  const VERMELHO = '#e8323c', ROXO = '#8a00ff', ROSA = '#ff5aa5', LILAS = '#cdb6ff', LUA = '#ffcf6b', LUA2 = '#ff9d3c', GEMA = '#bff4ff', AMARELO = '#ffe36b';
  const LUZ = '245,235,255', RUBI = '255,90,165', CIANO = '170,240,255', OURO = '255,210,110';
  const ARTE = { gema: { x: 0.53, y: 0.25 }, olho: { x: 0.504, y: 0.364 }, boca: { x: 0.698, y: 0.428 }, pilula: { x: 0.205, y: 0.433 } };   // pontos na arte da Rayyb (frações da moldura)
  const CORTE = { x: 0.12, y: 0.16, w: 0.88, h: 0.34 };   // o pedaço da arte do cut-in (pílula, gema e rosto)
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
  function escurecer(g, W, H, a, buracos, noite) {   // penumbra violeta (a noite caindo), com "holofotes" nas cartas
    if (a <= 0.01) return;
    g.save(); g.globalAlpha = a; const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, noite ? '#1b0b45' : '#160a2c'); gr.addColorStop(1, noite ? '#05020f' : '#06030c'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1;
    for (const b of buracos) { g.save(); g.translate(b.x, b.y); g.scale(b.rx, b.ry); const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.7, 'rgba(0,0,0,1)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore(); }
    g.restore();
  }
  function vinheta(g, W, H, a, cor) {
    if (a <= 0.01) return;
    const R = Math.hypot(W, H) / 2, gr = g.createRadialGradient(W / 2, H / 2, R * 0.45, W / 2, H / 2, R * 1.05), c = cor || '140,60,220';
    gr.addColorStop(0, 'rgba(' + c + ',0)'); gr.addColorStop(0.7, 'rgba(' + c + ',' + (0.28 * a).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(8,4,18,' + (0.75 * a).toFixed(3) + ')');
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
  function kira(g, x, y, r, a, rot, cor) {   // brilho de estrela (o olho e a gema da lua)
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

  function estrela5(g, x, y, r, rot, cor) {   // estrelinha de 5 pontas com contorno
    if (r < 1) return;
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * 0.46 : r; i ? g.lineTo(Math.cos(a) * d, Math.sin(a) * d) : g.moveTo(Math.cos(a) * d, Math.sin(a) * d); }
    g.closePath(); g.lineJoin = 'round'; g.lineWidth = Math.max(1.3, r * 0.26); g.strokeStyle = TINTA; g.stroke(); g.fillStyle = cor || AMARELO; g.fill();
    g.beginPath(); g.arc(-r * 0.18, -r * 0.2, r * 0.16, 0, PI2); g.fillStyle = '#fff'; g.fill(); g.restore();
  }

  /* ═════════ A PÍLULA, A NUVEM DO SONO, A LUA ═════════ */
  function pilula(g, x, y, s, rot, metade, a) {   // a pílula preta com a cruz branca (a "Sleeping Pill" da arte); metade = ±1 desenha só um lado
    if (s < 1 || a === 0) return;
    g.save(); g.globalAlpha = a == null ? 1 : clamp(a); g.translate(x, y); g.rotate(rot);
    if (metade) { g.beginPath(); g.rect(metade > 0 ? 0 : -s * 2, -s * 2, s * 2, s * 4); g.clip(); }
    const w = s * 1.15, h = s * 1.3, r = s * 0.45;
    const cam = () => { g.beginPath(); g.moveTo(-w + r, -h); g.lineTo(w - r, -h); g.quadraticCurveTo(w, -h, w, -h + r); g.lineTo(w, h * 0.25); g.quadraticCurveTo(w * 0.9, h * 0.85, 0, h); g.quadraticCurveTo(-w * 0.9, h * 0.85, -w, h * 0.25); g.lineTo(-w, -h + r); g.quadraticCurveTo(-w, -h, -w + r, -h); g.closePath(); };
    cam(); g.lineWidth = Math.max(2, s * 0.22); g.strokeStyle = '#ffffff'; g.stroke(); g.lineWidth = Math.max(1.2, s * 0.1); g.strokeStyle = TINTA; g.stroke();
    cam(); const gr = g.createLinearGradient(-w, -h, w, h); gr.addColorStop(0, '#4a4458'); gr.addColorStop(0.45, '#1a1622'); gr.addColorStop(1, '#09070d'); g.fillStyle = gr; g.fill();
    const c = s * 0.62, b = s * 0.2; g.fillStyle = '#ffffff'; g.fillRect(-b, -c, b * 2, c * 2); g.fillRect(-c, -b, c * 2, b * 2);   // a cruz
    g.beginPath(); g.ellipse(-w * 0.5, -h * 0.55, w * 0.22, h * 0.14, -0.5, 0, PI2); g.fillStyle = 'rgba(255,255,255,.45)'; g.fill();
    g.restore();
  }
  function nuvens(g, L, a) {   // todas as nuvens de gás como uma massa só: primeiro o contorno, depois o recheio
    if (!L.length || a <= 0.01) return;
    g.save(); g.globalAlpha = clamp(a);
    L.forEach(function (p) { const u = p.age / p.life, r = p.s * (0.5 + 0.8 * easeOut(Math.min(1, u * 2))); g.beginPath(); g.arc(p.x, p.y, r + Math.max(2, r * 0.12), 0, PI2); g.fillStyle = 'rgba(13,11,20,' + (0.7 * (1 - u)).toFixed(3) + ')'; g.fill(); });
    L.forEach(function (p) { const u = p.age / p.life, r = p.s * (0.5 + 0.8 * easeOut(Math.min(1, u * 2))), gr = g.createRadialGradient(p.x - r * 0.3, p.y - r * 0.35, r * 0.1, p.x, p.y, r); gr.addColorStop(0, 'rgba(255,240,255,' + (0.85 * (1 - u)).toFixed(3) + ')'); gr.addColorStop(0.5, p.cor.replace('A', (0.78 * (1 - u)).toFixed(3))); gr.addColorStop(1, p.cor.replace('A', (0.68 * (1 - u)).toFixed(3))); g.beginPath(); g.arc(p.x, p.y, r, 0, PI2); g.fillStyle = gr; g.fill(); });
    g.restore();
  }
  function luaCrescente(g, x, y, r, a, rot) {   // a lua da gema: crescente amarelo-laranja com contorno e brilho
    if (a <= 0.01 || r < 3) return;
    g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.rotate(rot || 0);
    brilho(g, 0, 0, r * 2.2, 0.55, OURO);
    const r2 = r * 0.82, dx = r * 0.5, dy = -r * 0.28, d = Math.hypot(dx, dy), aa = (r * r - r2 * r2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, r * r - aa * aa));
    const px = aa * dx / d, py = aa * dy / d, i1 = { x: px - h * dy / d, y: py + h * dx / d }, i2 = { x: px + h * dy / d, y: py - h * dx / d };
    const cam = () => { g.beginPath(); g.arc(0, 0, r, Math.atan2(i1.y, i1.x), Math.atan2(i2.y, i2.x), false); g.arc(dx, dy, r2, Math.atan2(i2.y - dy, i2.x - dx), Math.atan2(i1.y - dy, i1.x - dx), true); g.closePath(); };
    cam(); g.lineJoin = 'round'; g.lineWidth = Math.max(3, r * 0.1); g.strokeStyle = TINTA; g.stroke();
    cam(); const gr = g.createLinearGradient(-r, -r, r, r); gr.addColorStop(0, '#fff2b8'); gr.addColorStop(0.45, LUA); gr.addColorStop(1, LUA2); g.fillStyle = gr; g.fill();
    g.save(); cam(); g.clip(); g.beginPath(); g.arc(-r * 0.35, r * 0.2, r * 0.75, 0, PI2); g.lineWidth = r * 0.12; g.strokeStyle = 'rgba(255,255,255,.35)'; g.stroke(); g.restore();
    g.restore();
  }
  function nota(g, x, y, s, rot, cor) {   // nota musical (a canção de ninar)
    if (s < 2) return;
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.lineCap = 'round'; g.lineJoin = 'round';
    const desenha = (w, c) => { g.beginPath(); g.ellipse(0, 0, s * 0.55, s * 0.4, -0.4, 0, PI2); g.moveTo(s * 0.48, -s * 0.12); g.lineTo(s * 0.48, -s * 1.7); g.quadraticCurveTo(s * 1.15, -s * 1.3, s * 1.05, -s * 0.75); g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
    desenha(Math.max(3, s * 0.42), TINTA); desenha(Math.max(1.5, s * 0.16), cor || '#ffffff');
    g.beginPath(); g.ellipse(0, 0, s * 0.5, s * 0.36, -0.4, 0, PI2); g.fillStyle = cor || '#ffffff'; g.fill();
    g.restore();
  }
  function relogio(g, x, y, s, t, a) {   // o despertador tocando
    if (a <= 0.01) return;
    const tr = Math.sin(t / 22) * 0.18;
    g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.rotate(tr); g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = Math.max(2.5, s * 0.1); g.strokeStyle = TINTA;
    [[-0.62, -0.8], [0.62, -0.8]].forEach(function (p) { g.beginPath(); g.arc(p[0] * s, p[1] * s, s * 0.36, Math.PI, PI2); g.closePath(); g.fillStyle = AMARELO; g.fill(); g.stroke(); });   // sinos
    g.beginPath(); g.moveTo(-s * 0.6, s * 0.8); g.lineTo(-s * 0.8, s * 1.1); g.moveTo(s * 0.6, s * 0.8); g.lineTo(s * 0.8, s * 1.1); g.stroke();   // pés
    g.beginPath(); g.arc(0, 0, s, 0, PI2); g.fillStyle = ROSA; g.fill(); g.stroke();
    g.beginPath(); g.arc(0, 0, s * 0.78, 0, PI2); g.fillStyle = '#fffaf0'; g.fill(); g.lineWidth = Math.max(1.5, s * 0.06); g.stroke();
    g.lineWidth = Math.max(2, s * 0.09); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -s * 0.55); g.moveTo(0, 0); g.lineTo(s * 0.38, s * 0.12); g.stroke();
    g.rotate(-tr); for (let k = 0; k < 3; k++) { const an = -Math.PI / 2 + (k - 1) * 0.55; [-1, 1].forEach(function (sg) { g.beginPath(); g.moveTo(sg * Math.cos(an) * s * 1.35, Math.sin(an) * s * 1.35); g.lineTo(sg * Math.cos(an) * s * 1.7, Math.sin(an) * s * 1.7); g.lineWidth = Math.max(2, s * 0.08); g.stroke(); }); }   // tracinhos de vibração
    g.restore();
  }
  function bolhaSono(g, x, y, r, a) {   // a bolha de quem dorme
    if (a <= 0.01 || r < 2) return;
    g.save(); g.globalAlpha = clamp(a); g.beginPath(); g.arc(x, y, r, 0, PI2); const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.7, 'rgba(190,220,255,.25)'); gr.addColorStop(1, 'rgba(160,200,255,.45)'); g.fillStyle = gr; g.fill();
    g.lineWidth = Math.max(1.5, r * 0.07); g.strokeStyle = 'rgba(13,11,20,.75)'; g.stroke(); g.beginPath(); g.arc(x - r * 0.35, y - r * 0.38, r * 0.18, 0, PI2); g.fillStyle = '#fff'; g.fill(); g.restore();
  }
  function letraZ(g, x, y, tam, rot, a) { if (a <= 0.01 || tam < 4) return; g.globalAlpha = clamp(a); textoM(g, 'Z', x, y, tam, rot, '#ffffff', LILAS, '#5a2bb0'); g.globalAlpha = 1; }
  function ceuEstrelado(g, W, H, a, t, sem) {   // estrelinhas piscando no céu da noite
    if (a <= 0.01) return;
    const R = sr(sem || 3);
    for (let i = 0; i < 46; i++) { const x = R() * W, y = R() * H, f = R() * 6, b = 0.5 + 0.5 * Math.sin(t / 380 + f * 3), s = 1 + R() * 2.4; g.globalAlpha = clamp(a) * (0.25 + 0.75 * b); if (i % 5 === 0) faisca4(g, x, y, s * 3.2, '#fff6d0', f); else { g.beginPath(); g.arc(x, y, s * 0.9, 0, PI2); g.fillStyle = '#ffffff'; g.fill(); } }
    g.globalAlpha = 1;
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
    const gas = [];
    for (const p of L) {
      const u = p.age / p.life, k = u < 0.75 ? 1 : 1 - (u - 0.75) / 0.25, s = p.s * k;
      if (p.f === 'gas') { gas.push(p); continue; }
      if (p.age < 0) continue;
      if (p.f === 'z') letraZ(g, p.x + Math.sin(p.age / 300 + p.rot) * p.s * 0.4, p.y, p.s * (0.6 + 0.6 * Math.min(1, u * 2)), -0.2 + Math.sin(p.age / 400) * 0.15, u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3);
      else if (p.f === 'nota') { g.globalAlpha = u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3; nota(g, p.x + Math.sin(p.age / 260 + p.rot) * p.s * 0.8, p.y, p.s, Math.sin(p.age / 300) * 0.25, p.cor); g.globalAlpha = 1; }
      else if (p.f === 'areia') { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = (1 - u) * (0.6 + 0.4 * Math.sin(p.age / 40 + p.rot)); g.beginPath(); g.arc(p.x, p.y, s, 0, PI2); g.fillStyle = p.cor; g.fill(); g.restore(); if (p.rot > 5) faisca4(g, p.x, p.y, s * 2.4, '#fff6d0', p.age / 200); }
      else if (p.f === 'estrela') estrela5(g, p.x, p.y, s, p.rot + p.age / 200, p.cor);
      else if (p.f === 'faisca') faisca4(g, p.x, p.y, s, p.cor, p.rot);
      else if (p.f === 'risco') { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - u; g.strokeStyle = p.cor; g.lineWidth = p.s; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); g.stroke(); g.restore(); }
      else if (p.f === 'casca') pilula(g, p.x, p.y, p.s, p.rot, p.metade, 1 - ease(clamp((u - 0.6) / 0.4)));
      else brilho(g, p.x, p.y, s * 2.5, 1 - u, p.cor);
    }
    nuvens(g, gas, 1);
  }
  function gasDoSono(PT, x, y, n, e, raio, vida) {   // a nuvem lilás e rosa saindo da pílula
    const cores = ['rgba(205,182,255,A)', 'rgba(255,159,208,A)', 'rgba(176,140,255,A)'];
    for (let i = 0; i < n; i++) { const a = rnd(0, PI2), d = rnd(0, raio * 0.5), v = rnd(30, 110) * e; pt(PT, { f: 'gas', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 18 * e, atr: 1.6, s: rnd(0.22, 0.4) * raio, life: (vida || 1400) * rnd(0.75, 1.15), cor: cores[i % 3] }); }
  }
  function zzz(PT, x, y, n, e, intervalo) { for (let i = 0; i < n; i++) pt(PT, { f: 'z', x: x + i * 6 * e, y: y, vx: rnd(14, 30) * e, vy: -rnd(36, 60) * e, s: rnd(20, 30) * e, rot: rnd(0, 6), life: rnd(1200, 1700), age: -i * (intervalo || 260) }); }
  function faiscas(PT, x, y, n, e, cores) { for (let i = 0; i < n; i++) { const a = rnd(0, PI2), v = rnd(220, 640) * e; pt(PT, { f: 'risco', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 3, s: rnd(1.8, 3.2) * e, life: rnd(180, 340), cor: (cores || ['#ffffff', '#ffd6f0', LILAS])[i % 3] }); } }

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
  function cutin(g, W, H, cy, bh, img, u, sai, t, lado, noite) {   // close do rosto: a gema da lua brilhando, a boca aberta, a pílula pronta
    const e = easeOut(clamp(u)), o = ease(clamp(sai)); if (e <= 0.001 || o >= 0.999) return;
    const desl = (1 - e) * -W * lado + o * W * lado, bw = Math.hypot(W, H) * 1.2;
    g.save(); g.translate(W / 2 + desl, cy); g.rotate(-0.07 * lado);
    g.fillStyle = TINTA; g.fillRect(-bw / 2, -bh / 2 - bh * 0.09, bw, bh * 1.18);
    g.save(); g.beginPath(); g.rect(-bw / 2, -bh / 2, bw, bh); g.clip();
    let gr = g.createLinearGradient(-bw / 2, 0, bw / 2, 0); gr.addColorStop(0, noite ? '#12063a' : '#3a0a7a'); gr.addColorStop(0.5, ROXO); gr.addColorStop(1, noite ? '#3a1580' : ROSA); g.fillStyle = gr; g.fillRect(-bw / 2, -bh / 2, bw, bh);
    if (noite) ceuEstrelado(g, bw, bh, 0.9, t, 7); else { g.save(); g.globalAlpha = 0.4; linhasVel(g, 0, 0, bw, bh, 34, bh * 0.4, '#ffd6f0', 11, 1); g.restore(); }
    if (img && img.naturalWidth) {
      const bb = caixaArte(img), iw = img.naturalWidth, ih = img.naturalHeight, fw = (bb.x1 - bb.x0) * iw, fh = (bb.y1 - bb.y0) * ih;
      const sx = bb.x0 * iw + CORTE.x * fw, sy = bb.y0 * ih + CORTE.y * fh, sw = CORTE.w * fw, sh = CORTE.h * fh;
      const dh = bh * 1.12, dw = dh * sw / sh, dx = -dw / 2 + lado * bw * 0.015 + Math.sin(t / 280) * 3 - lado * (t % 2000) * 0.012, dy = -dh / 2;
      const Pf = f => ({ x: dx + (f.x - CORTE.x) / CORTE.w * dw, y: dy + (f.y - CORTE.y) / CORTE.h * dh });
      try { g.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh); } catch (err) { /* imagem indisponível */ }
      const c0 = noite ? 'rgba(18,6,58,' : 'rgba(58,10,122,', c1 = noite ? 'rgba(58,21,128,' : 'rgba(255,90,165,';
      const vg = g.createLinearGradient(dx, 0, dx + dw, 0); vg.addColorStop(0, c0 + '.95)'); vg.addColorStop(0.14, c0 + '0)'); vg.addColorStop(0.86, c1 + '0)'); vg.addColorStop(1, c1 + '.95)'); g.fillStyle = vg; g.fillRect(dx - 1, -bh / 2, dw + 2, bh);
      const G = Pf(ARTE.gema), O = Pf(ARTE.olho), Pi = Pf(ARTE.pilula), q = clamp(u * 1.4 - 0.3);
      brilho(g, G.x, G.y, bh * (0.25 + 0.1 * Math.sin(t / 90)), q, CIANO); kira(g, G.x, G.y, bh * 0.12, q, t / 400, CIANO);   // a gema da lua
      kira(g, O.x, O.y, bh * 0.07, q, -t / 500, RUBI);
      if (!noite) brilho(g, Pi.x, Pi.y, bh * 0.2, q * 0.8, LUZ);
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

  /* ═════════ O DADO DE ACORDAR (D6 em 3D; as faces que acordam têm pontos vermelhos) ═════════ */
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
      g.fillStyle = regraAcorda(F.v) ? VERMELHO : '#1d1626';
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
      g.save(); g.fillStyle = 'rgba(14,6,30,' + (0.3 * (1 - 0.6 * alto) * Math.min(1, p * 3)).toFixed(3) + ')'; g.beginPath(); g.ellipse(x, Z.y + dS * 0.58, dS * 0.55 * (1 - 0.45 * alto), dS * 0.14 * (1 - 0.45 * alto), 0, 0, PI2); g.fill(); g.restore();   // sombra no chão
      dado3d(g, x, y, dS * k, R, brilho, cor);
    };
    return D;
  }

  /* ═════════ SOM (caixinha de música, gás, ronco e despertador) ═════════ */
  let ac, bus, ruido;
  function audio(vol) {
    const C = global.AudioContext || global.webkitAudioContext;
    if (!C) return null;
    if (!ac) {
      ac = new C(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.25;
      const mestre = ac.createGain(), lim = ac.createWaveShaper(), cl = new Float32Array(2048); mestre.gain.value = 0.85; for (let i = 0; i < 2048; i++) cl[i] = Math.tanh(1.5 * (i / 1023.5 - 1)); lim.curve = cl;
      bus = ac.createGain(); bus.connect(comp); comp.connect(mestre); mestre.connect(lim); lim.connect(ac.destination);
      const n = Math.floor(ac.sampleRate * 2.4), ir = ac.createBuffer(2, n, ac.sampleRate);   // eco de salão do palácio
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
  function crepita(t, dur, vol, freq) {   // estalos (o estouro da pílula)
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
  const NINAR = [659.3, 659.3, 784, 659.3, 659.3, 784, 659.3, 784, 1046.5, 987.8, 880, 880, 784];   // canção de ninar (domínio público)
  const Som = {
    olho(t) { tom(t, 'sine', 2400, 3100, 0.24, 0.05); tom(t + 0.05, 'sine', 3700, 3700, 0.25, 0.022); },
    gema(t) { tinido(t, 1568, 1.4, 0.05); caixinha(t + 0.05, 2093, 0.04, 1); },
    faixa(t) { tom(t, 'sine', 170, 48, 0.2, 0.4); sopro(t, 0.14, 900, 3200, 0.9, 0.26, 0.05); tom(t + 0.01, 'square', 660, 660, 0.05, 0.03); },
    cutin(t) { [1760, 2640, 3520].forEach(function (f, i) { tom(t + i * 0.012, 'sine', f, f * 0.995, 0.5 / (i + 1), 0.06 / (i + 1)); }); sopro(t, 0.28, 1200, 6500, 0.8, 0.14, 0.25, 'highpass'); },
    mira(t) { for (let i = 0; i < 5; i++) caixinha(t + i * 0.05, 1568 + i * 196, 0.025, 0.4); },
    lanca(t) { passagem(t, 0.3, 600, 2600, 900, 2, 0.34, 0.45); tom(t, 'triangle', 300, 520, 0.12, 0.08); },
    gira(t, d) { for (let x = 0; x < d; x += 0.06) sopro(t + x, 0.04, 2200, 1800, 3, 0.04, 0.4); },
    pof(t) { tom(t, 'sine', 220, 60, 0.22, 0.68); sopro(t, 0.08, 2500, 600, 1, 0.42, 0.05); sopro(t + 0.03, 0.9, 1800, 300, 0.6, 0.22, 0.15, 'lowpass'); crepita(t, 0.1, 0.15, 3000); },
    gas(t) { sopro(t, 1.2, 900, 2400, 0.7, 0.12, 0.3); [1318.5, 1568, 1975.5].forEach(function (f, i) { caixinha(t + 0.15 + i * 0.12, f, 0.03, 0.8); }); },
    noite(t) { [220, 277.2, 329.6, 440].forEach(function (f, i) { tom(t, 'sine', f, f * 1.002, 2.2, 0.035, null, 0.9); tom(t, 'sine', f * 1.006, f * 1.006, 2.2, 0.025, null, 0.9); }); },   // o céu escurecendo
    lua(t) { tom(t, 'sine', 330, 660, 1.2, 0.05, null, 0.8); tinido(t + 0.6, 1046.5, 1.6, 0.04); },
    areia(t, d) { for (let i = 0; i < d * 18; i++) { const x = rnd(0, d), f = rnd(2600, 5200); tom(t + x, 'sine', f, f * 1.1, 0.08, 0.015); } },
    ninar(t) { NINAR.forEach(function (f, i) { caixinha(t + i * 0.16, f, 0.075, 1.1); }); caixinha(t, 329.6, 0.04, 2); caixinha(t + 0.96, 392, 0.04, 2); },
    dormiu(t) { tom(t, 'sine', 523.3, 392, 0.6, 0.08); tom(t + 0.25, 'sine', 392, 329.6, 0.8, 0.07); },
    ronco(t) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain(); s.buffer = bufRuido(); s.loop = true; f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(380, t); f.frequency.linearRampToValueAtTime(260, t + 0.9); lfo.frequency.value = 32; lg.gain.value = 0.06; lfo.connect(lg); lg.connect(g.gain); env(g, t, 0.35, 0.9, 0.12); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + 1); lfo.start(t); lfo.stop(t + 1); sopro(t + 1.0, 0.7, 2600, 900, 0.8, 0.06, 0.5); tom(t + 1.05, 'sine', 700, 420, 0.5, 0.03); },   // khhh... fiuuu
    lancaDado(t) { sopro(t, 0.2, 900, 2600, 1, 0.14, 0.2); },
    quica(t, i) { const v = 0.55 / (1 + (i || 0) * 0.7); sopro(t, 0.05, 1500, 900, 5, v * 0.6, 0.05); tom(t, 'sine', 580, 390, 0.07, v * 0.5); tom(t, 'triangle', 1250, 950, 0.03, v * 0.2); },
    despertador(t) { const o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain(); o.type = 'square'; o.frequency.value = 1760; lfo.type = 'square'; lfo.frequency.value = 24; lg.gain.value = 0.045; lfo.connect(lg); lg.connect(g.gain); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.045, t + 0.01); g.gain.setValueAtTime(0.045, t + 0.7); g.gain.linearRampToValueAtTime(0.0001, t + 0.8); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.82); lfo.start(t); lfo.stop(t + 0.82); tinido(t, 2637, 0.9, 0.04); },   // TRIIIM
    acordou(t) { tom(t, 'triangle', 220, 660, 0.16, 0.12); [784, 988, 1175, 1568].forEach(function (f, i) { tom(t + 0.15 + i * 0.05, 'triangle', f, f, 0.18, 0.06); }); sopro(t, 0.05, 3000, 2000, 1, 0.16, 0.2); },
    ploc(t) { tom(t, 'sine', 900, 1800, 0.06, 0.12); sopro(t, 0.03, 4000, 3000, 1, 0.12, 0.2); },
    continua(t) { caixinha(t, 784, 0.05, 1); caixinha(t + 0.2, 659.3, 0.05, 1.2); },
    carimbo(t) { tom(t, 'sine', 110, 45, 0.22, 0.4); sopro(t, 0.1, 800, 200, 0.8, 0.22, 0.05, 'lowpass'); },
    marca(t) { caixinha(t, 1318.5, 0.04, 0.8); caixinha(t + 0.1, 987.8, 0.04, 1); }
  };
  function sonoriza(op) { return function (nome, a) { if (!op.som || !audio(op.volume)) return; try { Som[nome](ac.currentTime + 0.01, a); } catch (e) { console.error(e); } }; }

  /* ═════════ REGRAS ═════════ */
  function regraAcorda(n) { const r = (Efeitos.rayyb && Efeitos.rayyb.regra && Efeitos.rayyb.regra.acorda) || [1, 2]; return r.indexOf(Math.round(n)) >= 0; }
  function textoAcorda() { const r = ((Efeitos.rayyb && Efeitos.rayyb.regra && Efeitos.rayyb.regra.acorda) || [1, 2]).slice().sort(); return r.length > 1 ? r.slice(0, -1).join(', ') + ' OU ' + r[r.length - 1] : String(r[0]); }

  /* ═════════ DORMINDO: O "ZZZ" NA CARTA (persistente) ═════════ */
  const estados = new WeakMap(), WB = 300;
  const SELO = '<svg viewBox="-50 -50 100 100" width="100%" height="100%" overflow="visible"><circle r="44" fill="#1b0b45" stroke="#fff" stroke-width="5"/>' +
    '<path d="M-6 -30 A30 30 0 1 0 22 18 A24 24 0 1 1 -6 -30 Z" fill="' + LUA + '" stroke="' + TINTA + '" stroke-width="3.5" stroke-linejoin="round"/>' +
    '<text x="12" y="-6" font-family="Arial Black,Impact,sans-serif" font-size="22" fill="#fff" stroke="' + TINTA + '" stroke-width="3" paint-order="stroke">Z</text><text x="24" y="-22" font-family="Arial Black,Impact,sans-serif" font-size="15" fill="#fff" stroke="' + TINTA + '" stroke-width="2.5" paint-order="stroke">z</text></svg>';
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
  function ligarSono(card, op) {
    let E = estados.get(card);
    if (E && !E.saindo) return E.pronto;
    if (E) pararSono(E);
    const img = arteDe(card).img;
    E = { card: card, img: img, vis: 0, saindo: false, ult: 0, t0: 0, calmo: op && op.calmo != null ? !!op.calmo : calmoSistema, ploc: null };
    estados.set(card, E);
    E.pronto = new Promise(function (resolve) {
      const montar = function () {
        if (E.parou) return resolve(E);
        const rc = card.getBoundingClientRect(), W = WB, H = Math.round(WB * (rc.width > 4 ? rc.height / rc.width : (img ? img.naturalHeight / img.naturalWidth : 1.67))), mx = Math.round(W * 0.2), mt = Math.round(H * 0.16), mb = 4;
        Object.assign(E, { W: W, H: H, ox: mx, oy: mt, bb: caixaArte(img) });
        E.cv = tela(W + 2 * mx, H + mt + mb); E.g = E.cv.getContext('2d');
        if (global.getComputedStyle(card).position === 'static') card.style.position = 'relative';
        Object.assign(E.cv.style, { position: 'absolute', left: -mx / W * 100 + '%', top: -mt / H * 100 + '%', width: E.cv.width / W * 100 + '%', height: E.cv.height / H * 100 + '%', pointerEvents: 'none', zIndex: 3 });
        card.appendChild(E.cv);
        const sil = contornoExterno(img, W, H).sil, ti = tela(W, H), gt = ti.getContext('2d'); gt.drawImage(sil, 0, 0); gt.globalCompositeOperation = 'source-in'; const gr = gt.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgb(40,20,110)'); gr.addColorStop(1, 'rgb(15,8,45)'); gt.fillStyle = gr; gt.fillRect(0, 0, W, H); E.tinta = ti;
        const b = document.createElement('div'); b.innerHTML = SELO;
        Object.assign(b.style, { position: 'absolute', right: '-7%', top: '16%', width: '24%', aspectRatio: '1', zIndex: 4, pointerEvents: 'none', filter: 'drop-shadow(0 0 5px rgba(' + OURO + ',.8))' });
        b.setAttribute('aria-label', 'Dormindo'); card.appendChild(b); E.badge = b;
        try { b.animate([{ transform: 'scale(.2) rotate(-60deg)' }, { transform: 'scale(1.3) rotate(8deg)', offset: 0.6 }, { transform: 'scale(1) rotate(0deg)' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.3,1)' }); } catch (e) { /* sem animação */ }
        requestAnimationFrame(function (tt) { E.ult = tt; E.t0 = tt; quadroSono(E, tt); });
        resolve(E);
      };
      if (!img || (img.complete && img.naturalWidth)) montar(); else img.addEventListener('load', montar, { once: true });
    });
    return E.pronto;
  }
  function pararSono(E) { E.parou = true; if (E.cv) E.cv.remove(); if (E.badge) E.badge.remove(); if (estados.get(E.card) === E) estados.delete(E.card); }
  function desligarSono(card, agora, ploc) { const E = estados.get(card); if (!E) return; if (agora) { pararSono(E); return; } E.saindo = true; if (ploc) E.ploc = performance.now(); if (E.badge) try { E.badge.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(1.5)' }], { duration: 320, fill: 'forwards' }); } catch (e) {} }
  function quadroSono(E, t) {
    if (E.parou) return;
    requestAnimationFrame(function (tt) { quadroSono(E, tt); });
    const dt0 = (t - E.ult) / 1000; if (dt0 < 0.028) return;   // ~30 quadros por segundo
    const dt = Math.min(0.05, dt0); E.ult = t;
    if (!E.card.isConnected) { E.fora = (E.fora || 0) + dt; if (E.fora > 5) pararSono(E); return; }
    E.fora = 0;
    E.vis += ((E.saindo ? 0 : 1) - E.vis) * Math.min(1, dt * (E.saindo ? 6 : 3));
    const plocU = E.ploc ? (t - E.ploc) / 500 : 0;
    if (E.saindo && E.vis < 0.02 && plocU >= 1) { pararSono(E); return; }
    const g = E.g, v = E.vis, s = (t - E.t0) / 1000, bb = E.bb, fw = E.W * (bb.x1 - bb.x0), fh = E.H * (bb.y1 - bb.y0), fx0 = E.ox + E.W * bb.x0, fy0 = E.oy + E.H * bb.y0;
    g.clearRect(0, 0, E.cv.width, E.cv.height);
    const resp = 0.5 + 0.5 * Math.sin(s * PI2 / 3.2);   // a respiração (3,2 s)
    g.globalAlpha = v * (0.2 + 0.12 * resp); g.drawImage(E.tinta, E.ox, E.oy); g.globalAlpha = 1;   // a carta na penumbra da noite
    const zx = fx0 + fw * 0.8, zy = fy0 + fh * 0.2, ciclo = 2.4;
    for (let k = 0; k < 3; k++) { const u = ((s + k * ciclo / 3) % ciclo) / ciclo, x = zx + fw * 0.12 * u + Math.sin(u * 6 + k) * fw * 0.02, y = zy - fh * 0.32 * u, tam = fw * (0.08 + 0.1 * u); letraZ(g, x, y, tam, -0.25 + 0.1 * Math.sin(s + k), v * (u < 0.15 ? u / 0.15 : u > 0.75 ? (1 - u) / 0.25 : 1)); }
    const br = fw * (0.03 + 0.05 * resp); bolhaSono(g, fx0 + fw * 0.7, fy0 + fh * 0.3, br, v * 0.95);
    if (!E.calmo) for (let k = 0; k < 4; k++) { const ph = s * 0.8 + k * 1.7, b = 0.5 + 0.5 * Math.sin(ph * 2); g.globalAlpha = v * b; faisca4(g, fx0 + fw * (0.15 + 0.22 * k), fy0 + fh * (0.08 + 0.04 * (k % 2)), fw * 0.025 * (0.6 + b), '#fff6d0', ph); g.globalAlpha = 1; }
    if (plocU > 0 && plocU < 1) { const x = fx0 + fw * 0.7, y = fy0 + fh * 0.3; g.globalAlpha = 1 - plocU; for (let k = 0; k < 8; k++) { const an = k * PI2 / 8, d = fw * (0.04 + 0.16 * easeOut(plocU)); g.beginPath(); g.moveTo(x + Math.cos(an) * d * 0.6, y + Math.sin(an) * d * 0.6); g.lineTo(x + Math.cos(an) * d, y + Math.sin(an) * d); g.lineWidth = Math.max(1.5, fw * 0.012); g.strokeStyle = '#ffffff'; g.lineCap = 'round'; g.stroke(); } g.globalAlpha = 1; }
  }

  /* ═════════ CENAS ═════════ */
  function fazDormir(PT, alvo, rT, CT, et) { zzz(PT, CT.x + rT.width * 0.25, rT.top + rT.height * 0.2, 3, et, 300); }
  function embalo(alvo, fT, t, t0, et, calmo, fim) {   // o alvo pesando de sono: balança, escurece
    const q = clamp((t - t0) / 500) * (fim == null ? 1 : 1 - ease(clamp((t - fim) / 400))), bal = Math.sin((t - t0) / 600);
    alvo.style.rotate = (calmo ? 0 : bal * 3.5 * q).toFixed(2) + 'deg'; alvo.style.translate = '0px ' + (q * 3 * et).toFixed(1) + 'px';
    alvo.style.filter = fT + 'brightness(' + (1 - 0.18 * q).toFixed(2) + ') saturate(' + (1 - 0.25 * q).toFixed(2) + ')' + (q > 0.02 ? ' drop-shadow(0 0 ' + (12 * q).toFixed(1) + 'px rgba(205,182,255,' + (0.8 * q).toFixed(2) + '))' : '');
  }
  function textoDormiu(g, P, CT, rT, s, et) {
    carimbar(g, P, CT.x, CT.y + rT.height * 0.05, s, 'DORMIU!', clamp(36 * et, 24, 54), '#ffffff', LILAS, '#5a2bb0');
    if (s > 160) { const u = s - 160, tam = clamp(14 * et, 11, 20), a = clamp(u / 160) * (1 - ease(clamp((s - 700) / 260))); g.globalAlpha = a; textoM(g, textoAcorda() + ' PARA ACORDAR', clamp(CT.x, 90, P.W - 90), CT.y + rT.height * 0.05 + clamp(36 * et, 24, 54) * 0.92, tam * pop(clamp(u / 160)), 0, '#ffffff', '#ffd6f0', '#5a2bb0'); g.globalAlpha = 1; }
  }

  /* SLEEPING PILL: a pílula voa girando e estoura em gás do sono */
  function ataque(ry, alvo, op, calmo) {
    const W = global.innerWidth, H = global.innerHeight, rR = caixaTela(ry), rT = caixaTela(alvo), CR = centro(rR), CT = centro(rT), e = escDe(rR), et = escDe(rT);
    const P0 = pontoArte(ry, ARTE.pilula), T = { x: CT.x, y: CT.y - rT.height * 0.05 }, lado = T.x >= P0.x ? 1 : -1;
    const dx = T.x - P0.x, dy = T.y - P0.y, Ld = Math.hypot(dx, dy) || 1, Q = { x: (P0.x + T.x) / 2, y: Math.min(P0.y, T.y) - Ld * 0.28 };   // o arco por cima
    const pos = u => { const v = 1 - u; return { x: v * v * P0.x + 2 * v * u * Q.x + u * u * T.x, y: v * v * P0.y + 2 * v * u * Q.y + u * u * T.y }; };
    const som = sonoriza(op), sR = guarda(ry), sT = guarda(alvo), fR = filtroBase(ry), fT = filtroBase(alvo);
    const dano = op.dano === undefined ? 80 : op.dano, dorme = !!op.soninho, titulo = op.titulo === false ? null : (op.titulo === true || op.titulo == null ? 'SLEEPING PILL' : String(op.titulo));
    const tMira = 160, tL = calmo ? 380 : 480, V = 400, tHit = tL + V, tDorme = tHit + 520, FIM = dorme ? tHit + 2050 : tHit + 1350;
    const fh = clamp(Math.min(W, H) * 0.085, 40, 64), fw = Math.min(W - 24, fh * 7.6), fy = clamp(Math.min(rR.top, rT.top) - fh * 0.85, fh * 0.75 + 6, H - fh), fx = (CR.x + CT.x) / 2;
    const PT = [], AN = [], RA = [], OL = pontoArte(ry, ARTE.olho), GE = pontoArte(ry, ARTE.gema), S = clamp(rR.width * 0.13, 14, 34);
    let tH = null, letras = null, numT = null, flash = 0;
    const ev = [
      { t: 40, fn: function () { som('olho'); som('gema'); } },
      { t: 100, fn: function () { if (titulo) som('faixa'); } },
      { t: tMira, fn: function () { som('mira'); } },
      { t: tL, fn: function (P) { som('lanca'); som('gira', V / 1000); AN.push({ t0: P.t, x: P0.x, y: P0.y, r0: 6 * e, r1: 70 * e, cor: '#ffffff', w: 3 * e, dur: 300 }); } },
      { t: tHit, fn: function (P) {
        tH = P.t; som('pof'); som('gas'); flash = 1; P.hit(90); P.impacto(dorme ? [['pos', 36], ['neg', 30]] : [['pos', 34]], T.x, T.y, function (g, tinta) { g.fillStyle = tinta; estrelaDentada(g, T.x, T.y, 130 * et, 12, 0.2, 5, 0.38); g.fill(); }); P.tremor = 8;
        gasDoSono(PT, T.x, T.y, 20, et, rT.width * (dorme ? 0.95 : 0.85), dorme ? 1600 : 1300); faiscas(PT, T.x, T.y, 12, et);
        [-1, 1].forEach(function (m) { pt(PT, { f: 'casca', x: T.x, y: T.y, vx: m * rnd(140, 220) * et, vy: -rnd(180, 260) * et, ay: 1100 * et, s: S * 1.1, rot: rnd(0, 6), vr: m * rnd(6, 10), metade: m, life: 900 }); });
        for (let i = 0; i < 8; i++) { const a = rnd(0, PI2), v = rnd(120, 300) * et; pt(PT, { f: 'estrela', x: T.x, y: T.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60 * et, ay: 300 * et, atr: 1.5, s: rnd(4, 8) * et, rot: rnd(0, 6), life: rnd(500, 900), cor: i % 2 ? AMARELO : LILAS }); }
        AN.push({ t0: P.t, x: T.x, y: T.y, r0: 14 * et, r1: 170 * et, cor: LILAS, w: 6 * et, dur: 460 }, { t0: P.t + 60, x: T.x, y: T.y, r0: 14 * et, r1: 230 * et, cor: '#ffffff', w: 4 * et, dur: 560 });
        letras = letrasDe(P.g, 'POF!', clamp(62 * et, 36, 92), 5);
        if (dano != null && dano !== false) numT = { t0: P.t + 100, txt: '−' + dano };
        if (op.onImpacto) { try { op.onImpacto({ dano: dano, dormiu: dorme }); } catch (x) { console.error(x); } }
      } }
    ];
    if (dorme) { ev.push({ t: tDorme, fn: function (P) { som('dormiu'); fazDormir(PT, alvo, rT, CT, et); } }); ev.push({ t: tDorme + 380, fn: function () { som('carimbo'); } }); }
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 420)) / 420)), prep = ease(clamp(t / tL)) * (1 - ease(clamp((t - tL) / 160)));
      flash = Math.max(0, flash - dt * 3.5);
      const kick = tH == null && t > tL ? forma(t - tL, 20, 160) : 0;
      ry.style.translate = (-lado * (6 * prep + 12 * kick) * e).toFixed(1) + 'px ' + (2 * prep * e).toFixed(1) + 'px'; ry.style.scale = String(1 + 0.04 * prep);
      ry.style.filter = fR + (prep > 0.02 ? 'drop-shadow(0 0 ' + (16 * prep).toFixed(1) + 'px rgba(205,182,255,' + (0.9 * prep).toFixed(2) + '))' : '');
      if (tH != null) {
        const s = t - tH, kb = forma(s, 25, 300), fl = forma(s, 8, 160);
        if (dorme && t > tDorme) embalo(alvo, fT, t, tDorme, et, calmo, FIM - 420);
        else { alvo.style.translate = (lado * 20 * et * kb + (calmo ? 0 : rnd(-2, 2) * fl)).toFixed(1) + 'px ' + (-6 * et * kb).toFixed(1) + 'px'; alvo.style.rotate = (lado * 6 * kb).toFixed(2) + 'deg'; alvo.style.filter = fT + 'brightness(' + (1 + 1.2 * fl).toFixed(2) + ')'; }
        alvo.style.zIndex = '6';
      }
      escurecer(g, P.W, P.H, 0.52 * ease(clamp(t / 260)) * sai, [{ x: CR.x, y: CR.y, rx: rR.width * 0.95, ry: rR.height * 0.82 }, { x: CT.x, y: CT.y, rx: rT.width * 0.95, ry: rT.height * 0.82 }]);
      vinheta(g, P.W, P.H, (0.35 * ease(clamp(t / 400)) + (tH != null ? 0.6 * forma(t - tH, 30, 500) : 0)) * sai);
      if (t > 40 && t < 700) { const u = (t - 40) / 660; kira(g, OL.x, OL.y, rR.width * 0.08 * Math.sin(Math.PI * u), 1, t / 300, RUBI); brilho(g, GE.x, GE.y, rR.width * 0.22, Math.sin(Math.PI * u), CIANO); kira(g, GE.x, GE.y, rR.width * 0.1 * Math.sin(Math.PI * u), 1, -t / 400, CIANO); }
      aneis(g, AN, t);
      if (titulo) faixa(g, P.W, fx, fy, fw, fh, titulo, (dano != null && dano !== false ? 'ATK ' + dano : 'PÍLULA') + (dorme ? ' · SONINHO' : ''), (t - 100) / 170, (t - (tHit + 300)) / 200, ['#efe2ff', ROXO, '#2a0a5a']);
      /* a mira: a trajetória em estrelinhas */
      if (t > tMira && t < tHit) { const u = clamp((t - tMira) / 260), a = t < tL ? 1 : 1 - (t - tL) / V; for (let i = 1; i < 14; i++) { const q = i / 14; if (q > u) break; const p = pos(q); g.globalAlpha = a * (0.5 + 0.5 * Math.sin(t / 80 + i)); faisca4(g, p.x, p.y, (3 + 2 * (i % 2)) * e, i % 3 ? '#ffffff' : LILAS, t / 300); } g.globalAlpha = 1; }
      if (t < tL) brilho(g, P0.x, P0.y, rR.width * (0.12 + 0.2 * prep), 0.5 + 0.5 * prep, LUZ);
      /* a pílula voando */
      if (t >= tL && tH == null) {
        const u = clamp((t - tL) / V), p = pos(easeIn(u) * 0.35 + u * 0.65), sc = S * (1 + 0.5 * Math.sin(Math.PI * u));
        RA.push({ x: p.x, y: p.y }); if (RA.length > 16) RA.shift();
        g.save(); g.lineCap = 'round'; for (let i = 1; i < RA.length; i++) { const k = i / RA.length; g.globalAlpha = k * 0.85; g.beginPath(); g.moveTo(RA[i - 1].x, RA[i - 1].y); g.lineTo(RA[i].x, RA[i].y); g.lineWidth = sc * 1.6 * k; g.strokeStyle = i % 2 ? '#ff9fd0' : LILAS; g.stroke(); } g.restore();
        if (Math.random() < 0.8) pt(PT, { f: Math.random() < 0.5 ? 'estrela' : 'faisca', x: p.x + rnd(-sc, sc), y: p.y + rnd(-sc, sc), vx: rnd(-40, 40), vy: rnd(-40, 40), atr: 2, s: rnd(3, 6) * e, rot: rnd(0, 6), life: rnd(300, 500), cor: Math.random() < 0.5 ? AMARELO : '#ffffff' });
        pilula(g, p.x, p.y, sc, (t - tL) / 40, 0, 1);
      }
      passoPt(PT, dt); desenharPt(g, PT);
      if (tH != null) {
        const s = t - tH;
        if (s < 220) { const kk = s < 70 ? lerp(0.3, 1.1, s / 70) : lerp(1.1, 0.85, (s - 70) / 150); g.save(); g.fillStyle = '#ffd6f0'; estrelaDentada(g, T.x, T.y, 110 * et * kk, 12, 0.2 + s / 400, 33, 0.42); g.lineJoin = 'round'; g.lineWidth = 5 * et; g.strokeStyle = TINTA; g.stroke(); g.fill(); g.fillStyle = '#fff'; estrelaDentada(g, T.x, T.y, 60 * et * kk, 9, 0.5, 34, 0.45); g.fill(); g.restore(); }
        if (flash > 0.01) brilho(g, T.x, T.y, 150 * et, flash, LUZ);
        desenharLetras(g, P, letras, T.x - lado * rT.width * 0.2, Math.max(60, rT.top - 16 * et), s, clamp(62 * et, 36, 92), 2.5 * et, '#ffffff', '#ffd6f0', '#5a2bb0', 650);
        if (numT) numero(g, P, numT.txt, CT.x + lado * rT.width * 0.32, CT.y - rT.height * 0.15, t - numT.t0, clamp(46 * et, 30, 70));
        if (dorme && t > tDorme) textoDormiu(g, P, CT, rT, t - tDorme - 380, et);
      }
    }
    function limpar() { devolve(sR); devolve(sT); if (dorme && op.dormir !== false) ligarSono(alvo, op); }
    return rodar(FIM, ev, desenhar, limpar, calmo, op).then(function () { return { dano: dano, dormiu: dorme }; });
  }

  /* SONINHO: a noite cai, a lua sobe sobre o alvo, a areia do sono desce em espiral e ele adormece */
  function soninho(ry, alvo, op, calmo) {
    const W = global.innerWidth, H = global.innerHeight, rT = caixaTela(alvo), CT = centro(rT), et = escDe(rT);
    const tem = !!(ry && ry.isConnected), rR = tem ? caixaTela(ry) : null, CR = tem ? centro(rR) : null, e = tem ? escDe(rR) : et;
    const som = sonoriza(op), sR = tem ? guarda(ry) : null, sT = guarda(alvo), fR = tem ? filtroBase(ry) : '', fT = filtroBase(alvo), img = tem ? arteDe(ry).img : null;
    const usaCut = op.cutin !== false && !calmo && !!img, titulo = op.titulo === false ? null : (op.titulo === true || op.titulo == null ? 'SONINHO' : String(op.titulo)), lado = tem ? (CT.x >= CR.x ? 1 : -1) : 1;
    const tCut = 260, dCut = 680, tLua = usaCut ? tCut + dCut - 140 : 380, dLua = 650, tAreia = tLua + 420, dAreia = 900, tDorme = tAreia + 640, FIM = tDorme + 1500;
    const fh = clamp(Math.min(W, H) * 0.085, 40, 64), fw = Math.min(W - 24, fh * 7.6), fy = clamp(Math.min(tem ? rR.top : 1e9, rT.top) - fh * 0.85, fh * 0.75 + 6, H - fh), fx = tem ? (CR.x + CT.x) / 2 : CT.x;
    const bh = clamp(Math.min(W, H) * 0.24, 86, 200), by = clamp(tem ? (CR.y + CT.y) / 2 : CT.y, bh * 0.62 + 6, H - bh * 0.62 - 6);
    const rL = clamp(rT.width * 0.42, 34, 110), Lx = CT.x + rT.width * 0.12, Ly0 = rT.top + rT.height * 0.3, Ly1 = Math.max(rL * 1.2 + 4, rT.top - rL * 0.55);   // a lua: começa atrás da carta e sobe
    const PT = [], AN = [], OL = tem ? pontoArte(ry, ARTE.olho) : null, GE = tem ? pontoArte(ry, ARTE.gema) : null;
    let tD = null, flash = 0;
    const ev = [
      { t: 20, fn: function () { som('noite'); } },
      { t: 60, fn: function () { if (tem) { som('olho'); som('gema'); } } },
      { t: 110, fn: function () { if (titulo) som('faixa'); } },
      { t: tCut, fn: function () { if (usaCut) som('cutin'); } },
      { t: tLua, fn: function (P) { som('lua'); } },
      { t: tAreia, fn: function () { som('areia', dAreia / 1000); som('ninar'); } },
      { t: tDorme, fn: function (P) { tD = P.t; som('dormiu'); flash = 0.7; fazDormir(PT, alvo, rT, CT, et); AN.push({ t0: P.t, x: CT.x, y: CT.y, r0: 20 * et, r1: 200 * et, cor: LILAS, w: 5 * et, dur: 600 }); } },
      { t: tDorme + 380, fn: function () { som('carimbo'); } }
    ];
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 450)) / 450)), noite = ease(clamp(t / 500)) * sai;
      flash = Math.max(0, flash - dt * 2.5);
      if (tem) { const q = clamp(t / 300) * (1 - ease(clamp((t - tAreia - 400) / 400))); ry.style.filter = fR + (q > 0.02 ? 'drop-shadow(0 0 ' + (18 * q).toFixed(1) + 'px rgba(170,240,255,' + (0.9 * q).toFixed(2) + '))' : ''); ry.style.scale = String(1 + 0.03 * q); }
      if (t > tAreia + 300) embalo(alvo, fT, t, tAreia + 300, et, calmo, FIM - 450);
      alvo.style.zIndex = '6';
      const bur = [{ x: CT.x, y: CT.y, rx: rT.width * 0.95, ry: rT.height * 0.82 }]; if (tem) bur.push({ x: CR.x, y: CR.y, rx: rR.width * 0.95, ry: rR.height * 0.82 });
      escurecer(g, P.W, P.H, 0.66 * noite, bur, true);
      ceuEstrelado(g, P.W, P.H, noite, t, 5);
      vinheta(g, P.W, P.H, 0.4 * noite);
      if (tem && t > 60 && t < 900) { const u = (t - 60) / 840; kira(g, OL.x, OL.y, rR.width * 0.08 * Math.sin(Math.PI * u), 1, t / 300, RUBI); brilho(g, GE.x, GE.y, rR.width * 0.26, Math.sin(Math.PI * u), CIANO); kira(g, GE.x, GE.y, rR.width * 0.12 * Math.sin(Math.PI * u), 1, -t / 400, CIANO); }
      /* a lua subindo */
      if (t > tLua) {
        const u = easeOut(clamp((t - tLua) / dLua)), a = clamp((t - tLua) / 200) * (1 - ease(clamp((t - tDorme - 500) / 500))), ly = lerp(Ly0, Ly1, u);
        luaCrescente(g, Lx, ly + Math.sin(t / 700) * 3 * et, rL * (0.7 + 0.3 * u), a, -0.35);
        for (let k = 0; k < 5; k++) { const an = k * PI2 / 5 + t / 1400, d = rL * 1.5; g.globalAlpha = a * (0.5 + 0.5 * Math.sin(t / 200 + k)); faisca4(g, Lx + Math.cos(an) * d, ly + Math.sin(an) * d * 0.6, rL * 0.13, k % 2 ? '#fff6d0' : GEMA, an); g.globalAlpha = 1; }
        if (t > tAreia && t < tAreia + dAreia) for (let i = 0; i < 3; i++) { const q = (t - tAreia) / dAreia, an = q * 10 + i * 2.1, rr = rT.width * (0.55 - 0.3 * q); pt(PT, { f: 'areia', x: Lx - rL * 0.3, y: ly + rL * 0.4, vx: (CT.x + Math.cos(an) * rr - Lx) * 1.4, vy: (CT.y - rT.height * 0.1 + Math.sin(an) * rr * 0.4 - ly) * 1.4, atr: 1.2, s: rnd(1.6, 3.2) * et, rot: rnd(0, 6.5), life: rnd(700, 1000), cor: i % 2 ? 'rgb(255,214,120)' : 'rgb(205,182,255)' }); }
        if (t > tAreia && t < tAreia + 1300 && Math.random() < 0.08) pt(PT, { f: 'nota', x: Lx + rnd(-rL, rL), y: ly + rL * 0.6, vx: rnd(-20, 20), vy: -rnd(30, 50) * et, s: rnd(8, 12) * et, rot: rnd(0, 6), life: 1300, cor: Math.random() < 0.5 ? '#ffffff' : '#ffd6f0' });
      }
      aneis(g, AN, t);
      if (titulo) faixa(g, P.W, fx, fy, fw, fh, titulo, 'PARA ACORDAR: ' + textoAcorda() + ' NO DADO', (t - 110) / 170, (t - (tLua + 120)) / 200, ['#efe2ff', ROXO, '#2a0a5a']);
      if (usaCut) cutin(g, P.W, P.H, by, bh, img, (t - tCut) / 100, (t - (tCut + dCut - 110)) / 100, t - tCut, lado, true);
      passoPt(PT, dt); desenharPt(g, PT);
      if (flash > 0.01) brilho(g, CT.x, CT.y, 160 * et, flash, '205,182,255');
      if (tD != null) textoDormiu(g, P, CT, rT, t - tD - 380, et);
    }
    function limpar() { if (tem) devolve(sR); devolve(sT); if (op.dormir !== false) ligarSono(alvo, op); }
    return rodar(FIM, ev, desenhar, limpar, calmo, op);
  }

  /* TENTAR ACORDAR: no turno do alvo, o dado decide (1 ou 2: o despertador toca; senão, ronco) */
  function tentarAcordar(alvo, op, calmo) {
    const W = global.innerWidth, H = global.innerHeight, rT = caixaTela(alvo), CT = centro(rT), et = escDe(rT);
    const valor = op.resultado >= 1 && op.resultado <= 6 ? Math.round(op.resultado) : 1 + Math.floor(Math.random() * 6), acorda = regraAcorda(valor);
    const som = sonoriza(op), sT = guarda(alvo), fT = filtroBase(alvo), usaDado = op.dado !== false;
    const dS = clamp(rT.width * 0.3, 30, 80), ladoZ = CT.x < W / 2 ? 1 : -1, zx0 = CT.x + ladoZ * (rT.width * 0.5 + dS * 1.4);
    const Z = { x: clamp(zx0 >= dS * 1.3 && zx0 <= W - dS * 1.3 ? zx0 : CT.x - ladoZ * (rT.width * 0.5 + dS * 1.4), dS * 1.3, W - dS * 1.3), y: clamp(CT.y, dS * 1.6 + 60, H - dS * 2) };
    const tLanca = 200, tPousa = usaDado ? tLanca + 820 : 220, tRes = tPousa + 260, FIM = acorda ? tRes + 1350 : tRes + 1650;
    const PT = [], AN = [], RX = { x: CT.x + rT.width * 0.32, y: rT.top + rT.height * 0.12 };
    let tDado = null, tR = null, letras = null;
    const dado = usaDado ? criaDado({ x: Z.x - ladoZ * dS * 2, y: rT.top - dS * 1.2 }, Z, dS, valor, tLanca, tPousa - tLanca, function (nome, i) { som('quica', i); }) : null;
    const ev = [
      { t: 40, fn: function () { som('ronco'); } },
      { t: tPousa, fn: function (P) { tDado = P.t; if (usaDado) AN.push({ t0: P.t, x: Z.x, y: Z.y, r0: dS * 0.6, r1: 240 * et, cor: acorda ? AMARELO : LILAS, w: 5 * et, dur: 500 }); if (op.onDado) { try { op.onDado({ resultado: valor, acorda: acorda }); } catch (x) { console.error(x); } } } },
      { t: tRes, fn: function (P) {
        tR = P.t;
        if (acorda) { som('despertador'); som('ploc'); som('acordou'); desligarSono(alvo, false, true); P.tremor = calmo ? 0 : 7; faiscas(PT, RX.x, RX.y, 12, et, ['#ffffff', AMARELO, '#ffd6f0']); for (let i = 0; i < 8; i++) { const a = rnd(0, PI2), v = rnd(120, 300) * et; pt(PT, { f: 'estrela', x: CT.x, y: rT.top + rT.height * 0.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80 * et, ay: 400 * et, atr: 1.5, s: rnd(4, 8) * et, rot: rnd(0, 6), life: rnd(500, 800), cor: i % 2 ? AMARELO : '#ffffff' }); } AN.push({ t0: P.t, x: CT.x, y: CT.y, r0: 20 * et, r1: 200 * et, cor: AMARELO, w: 5 * et, dur: 500 }); letras = letrasDe(P.g, 'TRIIIM!', clamp(46 * et, 28, 70), 9); }
        else { som('ronco'); som('continua'); zzz(PT, RX.x, RX.y + rT.height * 0.05, 4, et * 1.3, 220); }
      } },
      { t: tRes + 420, fn: function () { som('carimbo'); } }
    ];
    if (usaDado) ev.push({ t: tLanca, fn: function () { som('lancaDado'); } });
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 400)) / 400));
      /* o alvo: dormindo, balançando; acorda num pulo ou ronca mais fundo */
      if (tR != null && acorda) { const s = t - tR, pulo = forma(s, 25, 220); alvo.style.translate = (calmo ? 0 : rnd(-3, 3) * forma(s, 10, 300)).toFixed(1) + 'px ' + (-24 * et * pulo).toFixed(1) + 'px'; alvo.style.rotate = '0deg'; alvo.style.filter = fT + 'brightness(' + (1 + 0.6 * forma(s, 10, 200)).toFixed(2) + ')'; }
      else embalo(alvo, fT, t + 500, 0, et, calmo, FIM - 400);
      alvo.style.zIndex = '6';
      const bur = [{ x: CT.x, y: CT.y, rx: rT.width * 0.95, ry: rT.height * 0.82 }]; if (dado) bur.push({ x: Z.x, y: Z.y, rx: dS * 2.4, ry: dS * 2.2 });
      escurecer(g, P.W, P.H, 0.45 * ease(clamp(t / 260)) * sai, bur, !acorda || tR == null);
      if (!acorda || tR == null) ceuEstrelado(g, P.W, P.H, 0.6 * ease(clamp(t / 400)) * sai, t, 9);
      aneis(g, AN, t);
      if (dado && t >= tLanca) {
        const daA = 1 - ease(clamp((t - (FIM - 500)) / 400)), br = t >= tPousa ? 0.55 + 0.45 * Math.sin((t - tPousa) / 70) : 0;
        g.save(); g.globalAlpha = daA; dado.desenhar(g, t, br * daA, acorda ? '255,227,107' : '205,182,255'); g.restore();
        if (t < tPousa + 420) { const a = clamp((t - tLanca) / 150) * (1 - ease(clamp((t - tPousa - 220) / 200))); g.globalAlpha = a; textoM(g, textoAcorda() + ' = ACORDA', clamp(Z.x, 80, P.W - 80), Z.y - dS * 1.45, clamp(15 * et, 11, 21), -0.04, '#ffffff', '#ffd6f0', '#5a2bb0'); g.globalAlpha = 1; }
      }
      /* o resultado */
      if (tR != null) {
        const s = t - tR;
        if (acorda) {
          relogio(g, RX.x, RX.y - rT.height * 0.06, clamp(34 * et, 22, 52) * pop(clamp(s / 160)), t, 1 - ease(clamp((s - 900) / 300)));
          desenharLetras(g, P, letras, RX.x, Math.max(40, RX.y - rT.height * 0.3), s, clamp(46 * et, 28, 70), 3 * et, '#ffffff', AMARELO, '#a3490b', 760);
          if (s < 500) { g.globalAlpha = 1 - s / 500; textoM(g, '!', CT.x - rT.width * 0.25, rT.top + rT.height * 0.15, clamp(60 * et, 36, 90) * pop(clamp(s / 120)), -0.15, '#ffffff', AMARELO, '#a3490b'); g.globalAlpha = 1; }
          carimbar(g, P, CT.x, CT.y + rT.height * 0.05, s - 420, 'ACORDOU!', clamp(36 * et, 24, 54), '#ffffff', AMARELO, '#a3490b');
        } else {
          const u = clamp(s / 1100), br = clamp(26 * et, 18, 44) * (0.4 + 1.2 * Math.sin(Math.PI * u));
          bolhaSono(g, CT.x + rT.width * 0.15, rT.top + rT.height * 0.33, br, 1 - ease(clamp((s - 1100) / 200)));
          carimbar(g, P, CT.x, CT.y + rT.height * 0.05, s - 420, 'ZZZ...', clamp(38 * et, 24, 56), '#ffffff', LILAS, '#5a2bb0');
          if (s > 600) { const u2 = s - 600, a = clamp(u2 / 160) * (1 - ease(clamp((s - 1250) / 260))); g.globalAlpha = a; textoM(g, 'AINDA DORMINDO', clamp(CT.x, 80, P.W - 80), CT.y + rT.height * 0.05 + clamp(38 * et, 24, 56) * 0.9, clamp(15 * et, 11, 21) * pop(clamp(u2 / 160)), 0, '#ffffff', '#ffd6f0', '#5a2bb0'); g.globalAlpha = 1; }
        }
      }
      passoPt(PT, dt); desenharPt(g, PT);
    }
    function limpar() { devolve(sT); if (acorda) desligarSono(alvo, false, false); }
    return rodar(FIM, ev, desenhar, limpar, calmo, op).then(function () { return { resultado: valor, acordou: acorda }; });
  }

  /* ═════════ API ═════════ */
  function opcoes(op) { return Object.assign({ som: true, volume: 0.8, titulo: true, cutin: true, dado: true }, op); }
  const calmoDe = op => op.calmo != null ? !!op.calmo : calmoSistema;
  const fimDe = op => function (r) { if (op.onFim) { try { op.onFim(r); } catch (e) { console.error(e); } } return r; };
  const Ra = Efeitos.rayyb = {};
  Ra.regra = { acorda: [1, 2] };
  Ra.acorda = function (n) { return regraAcorda(n); };
  Ra.ataque = Ra.sleepingPill = function (ry, alvo, op) { op = opcoes(op); if (!ry || !alvo) return Promise.resolve({ dano: null, dormiu: false }); return carregaArtes([ry, alvo]).then(function () { return ataque(ry, alvo, op, calmoDe(op)); }).then(fimDe(op)); };   // Patch da arena: arte SVG carregada antes
  Ra.soninho = function (ry, alvo, op) { op = opcoes(op); if (!alvo) return Promise.resolve(); return carregaArtes([ry, alvo].filter(Boolean)).then(function () { return soninho(ry || null, alvo, op, calmoDe(op)); }).then(fimDe(op)); };   // Patch da arena
  Ra.tentarAcordar = function (alvo, op) { op = opcoes(op); if (!alvo || !estados.has(alvo) || estados.get(alvo).saindo) return Promise.resolve({ resultado: null, acordou: true }); return tentarAcordar(alvo, op, calmoDe(op)).then(fimDe(op)); };
  Ra.dormir = function (carta, ligar, op) { if (!carta) return Promise.resolve(); if (ligar === false) { desligarSono(carta, false, true); return Promise.resolve(); } if (!estados.has(carta)) sonoriza(opcoes(op))('marca'); return ligarSono(carta, opcoes(op)).then(function () {}); };
  Ra.dormindo = function (carta) { const E = estados.get(carta); return !!(E && !E.saindo); };
  Ra.remover = function (carta) { desligarSono(carta, true); };
})(window);
