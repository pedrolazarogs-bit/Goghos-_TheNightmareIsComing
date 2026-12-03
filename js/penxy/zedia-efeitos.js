/*!
 * Efeitos da ZÉDIA, a Deusa primordial da bondade e da fertilidade (JS puro, sem áudio externo: tudo em canvas e Web Audio)
 *   O mesmo mangá preto e branco do Zeneerian, só que do lado da luz: quando ela age o mundo perde a cor e só o dourado fica
 *   (a auréola, o coração com o infinito, os fios de ouro). Retícula, nanquim, linhas de velocidade, quadros de impacto,
 *   ramos e flores brancas brotando, cut-in dos olhos, hit-stop, câmera lenta e coro, harpa e sinos no som.
 *
 *   Entrada ....... Efeitos.zedia.invocar(zedia, { aliados: [a1, a2] })     ela desce da luz (coração ∞, auréola, "VIVA!") e protege os aliados
 *   VIVA .......... Efeitos.zedia.viva(zedia, aliado, { de: atacante, dano: 999, vida: 1 })   um aliado ia ser eliminado e ela não deixa
 *   Imune ......... Efeitos.zedia.imune(zedia, fonte, { nome: 'Duelista' })   tentaram eliminá-la na hora: a redoma de luz purifica o golpe
 *   Aura .......... Efeitos.zedia.aura(zedia, true | false)                  auréola, brilho dourado e cruzes subindo enquanto ela estiver em batalha
 *   Proteção ...... Efeitos.zedia.proteger(aliado, true | false)             a auréola pequena nos aliados protegidos · .protegido(carta)
 *   Derrota ....... Efeitos.zedia.derrota(zedia)                             o coração se parte, a auréola quebra e os aliados perdem a proteção
 *   Regras ........ Efeitos.zedia.regra = { protegeAliados: true, imuneEliminacaoInstantanea: true, ataque: null }
 *
 * Integrado à arena GOGHOS v0.88.0: a cena congela na pausa (op.pausado), para se a partida for cancelada (op.signal/op.encerrar)
 *   e, como as cartas da arena são SVG, a aura e os pontos usam a camada da arte (Efeitos.zedia.hostDe, dada pela arena).
 * Opções gerais: som (true) · volume (0.8) · titulo (true, false ou um texto seu para a faixa) · cutin (true) · calmo (segue prefers-reduced-motion)
 *   onImpacto() · onFim() · olhos [{x,y},{x,y}] e estrela {x,y} (já calibrados na carta dela)
 * invocar: aliados (cartas que ganham a proteção no fim) · aura (true: liga a aura no fim). A carta dela fica escondida até descer da luz.
 * viva: de (a carta de quem deu o golpe; opcional) · dano (número do golpe, ex.: 999) · vida (com quanto o aliado fica, ex.: 1)
 *   onGolpe(aliado) quando o golpe acerta · onImpacto(aliado) quando ela salva
 * imune: nome (a habilidade, ex.: 'Duelista'); sem carta de origem, o golpe vem de fora da tela
 * derrota: restaurar (false: a carta fica oculta no fim, o jogo remove; true: reaparece, útil em testes)
 * Os pontos são frações da moldura da carta; margens transparentes na imagem são descontadas sozinhas (quando dá para ler a imagem).
 * Aura e proteção ficam dentro do elemento da carta: ele deve conter um <img> com a arte e não ter overflow:hidden.
 * Fonte dos textos: usa "German Beauty" se a página tiver essa fonte; senão, Arial Black/Impact. O som só toca depois de um toque/clique do jogador.
 */
(function (global) {
  'use strict';
  const Efeitos = global.Efeitos = global.Efeitos || {};
  // Arena: a carta é um botão com SVG; hostDe(carta) devolve a camada com um <img> da arte, posicionada sobre ela.
  const hostDe = c => { try { return (Efeitos.zedia && Efeitos.zedia.hostDe && Efeitos.zedia.hostDe(c)) || c; } catch (e) { return c; } };
  const imgDe = c => hostDe(c).querySelector('img');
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
  const TINTA = '#0b0a0c', PAPEL = '#f4f1ea', OURO = '#e9b949', MEL = '#8a5a0c', FLOR = '#ffffff';
  const LUZ = '255,214,120';
  const ARTE = { olhos: [{ x: 0.395, y: 0.359 }, { x: 0.612, y: 0.359 }], cristal: { x: 0.4975, y: 0.229 }, boca: { x: 0.506, y: 0.4675 }, estrela: { x: 0.713, y: 0.617 }, rostoCut: { x: 0.5, y: 0.35 } };   // pontos na arte da Zédia (frações da moldura): os olhos, o cristal da testa, a boca, a estrela do VIVA e o centro do cut-in
  try { if (document.fonts) document.fonts.load('40px "German Beauty"'); } catch (e) { /* sem a API de fontes */ }

  /* ═════════ PONTOS DA ARTE ═════════ */
  const caixas = new Map();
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
    const img = imgDe(card), r = (img || hostDe(card)).getBoundingClientRect(), bb = caixaArte(img);
    const left = r.left + r.width * bb.x0, top = r.top + r.height * bb.y0, width = r.width * (bb.x1 - bb.x0), height = r.height * (bb.y1 - bb.y0);
    return { left: left, top: top, width: width, height: height, right: left + width, bottom: top + height };
  }
  function pontoArte(card, f) { const b = caixaTela(card); return { x: b.left + b.width * f.x, y: b.top + b.height * f.y }; }
  const centro = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  const escDe = r => clamp(Math.sqrt(r.width * r.height) / 260, 0.5, 1.6);
  const filtroBase = el => { const f = global.getComputedStyle(el).filter; return !f || f === 'none' ? '' : f + ' '; };
  function guarda(el) { return { el: el, translate: el.style.translate, rotate: el.style.rotate, scale: el.style.scale, filter: el.style.filter, opacity: el.style.opacity }; }
  function devolve(s) { ['translate', 'rotate', 'scale', 'filter', 'opacity'].forEach(function (k) { s.el.style[k] = s[k]; }); }

  /* ═════════ DESENHO EM NANQUIM ═════════ */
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
    g.strokeText(s, o * 1.1, o * 1.2); g.fillStyle = sombra || OURO; g.fillText(s, o * 1.1, o * 1.2);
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
  let RET = null;
  function sombra(g, W, H, a, buracos) {   // penumbra com retícula de mangá, deixando "holofotes" sobre as cartas
    if (a <= 0.01) return;
    if (!RET) { const p = tela(8, 8), q = p.getContext('2d'); q.fillStyle = '#000'; q.beginPath(); q.arc(4, 4, 2.3, 0, PI2); q.fill(); RET = p; }
    g.save(); g.globalAlpha = a * 0.6; g.fillStyle = '#060507'; g.fillRect(0, 0, W, H); g.globalAlpha = a; g.fillStyle = g.createPattern(RET, 'repeat'); g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1;
    for (const b of buracos) { g.save(); g.translate(b.x, b.y); g.scale(b.rx, b.ry); const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.68, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore(); }
    g.restore();
  }
  function rabiscos(g, cx, cy, rx, ry, n, seed, lw, a, cor) {   // rabiscos de nanquim em volta (hachuras e voltinhas, como o cabelo dela)
    if (a <= 0.01) return;
    const R = sr(seed); g.save(); g.globalAlpha = clamp(a); g.strokeStyle = cor || TINTA; g.lineCap = 'round'; g.lineJoin = 'round';
    for (let i = 0; i < n; i++) {
      const an = R() * PI2, k = 0.92 + R() * 0.25, x = cx + Math.cos(an) * rx * k, y = cy + Math.sin(an) * ry * k, l = (10 + R() * 26) * lw / 3, d = an + (R() - 0.5) * 0.9;
      g.lineWidth = lw * (0.6 + R() * 0.8); g.beginPath();
      if (R() < 0.25) { g.arc(x + Math.cos(an) * l * 0.4, y + Math.sin(an) * l * 0.4, l * 0.35, d, d + 4.6); }
      else { g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(d + 0.5) * l * 0.6, y + Math.sin(d + 0.5) * l * 0.6, x + Math.cos(d) * l, y + Math.sin(d) * l); }
      g.stroke();
    }
    g.restore();
  }
  /* ═════════ LUZ, AURÉOLA, FLORES ═════════ */
  function brilho(g, x, y, r, a, cor) {   // luz somada (dourada)
    if (a <= 0.01 || r < 1) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a);
    const c = cor || LUZ, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,252,235,.9)'); gr.addColorStop(0.35, 'rgba(' + c + ',.5)'); gr.addColorStop(1, 'rgba(' + c + ',0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
  }
  function faisca4(g, x, y, r, cor, rot) {   // brilho de 4 pontas com contorno
    if (r < 1) return;
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.beginPath();
    g.moveTo(0, -r); g.lineTo(r * 0.24, -r * 0.24); g.lineTo(r, 0); g.lineTo(r * 0.24, r * 0.24); g.lineTo(0, r); g.lineTo(-r * 0.24, r * 0.24); g.lineTo(-r, 0); g.lineTo(-r * 0.24, -r * 0.24); g.closePath();
    g.lineJoin = 'round'; g.lineWidth = Math.max(1.4, r * 0.22); g.strokeStyle = TINTA; g.stroke(); g.fillStyle = cor || '#fff'; g.fill(); g.restore();
  }
  function cruz(g, x, y, s, rot, cor) {   // a cruz "+" da carta dela, com contorno
    if (s < 1.5) return;
    const w = s * 0.34;
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.beginPath();
    g.moveTo(-w, -s); g.lineTo(w, -s); g.lineTo(w, -w); g.lineTo(s, -w); g.lineTo(s, w); g.lineTo(w, w); g.lineTo(w, s); g.lineTo(-w, s); g.lineTo(-w, w); g.lineTo(-s, w); g.lineTo(-s, -w); g.lineTo(-w, -w); g.closePath();
    g.lineJoin = 'round'; g.lineWidth = Math.max(1.4, s * 0.3); g.strokeStyle = TINTA; g.stroke(); g.fillStyle = cor || OURO; g.fill(); g.restore();
  }
  function cruzLinha(g, x, y, s) { g.beginPath(); g.moveTo(x - s, y); g.lineTo(x + s, y); g.moveTo(x, y - s); g.lineTo(x, y + s); g.stroke(); }
  function caminhoCoracao(g, s) { g.beginPath(); g.moveTo(0, s * 0.95); g.bezierCurveTo(-s * 1.35, s * 0.05, -s * 0.95, -s * 1.0, 0, -s * 0.42); g.bezierCurveTo(s * 0.95, -s * 1.0, s * 1.35, s * 0.05, 0, s * 0.95); g.closePath(); }
  function coracaoP(g, x, y, s, rot, cor) {   // coraçãozinho (partícula)
    if (s < 1.5) return;
    g.save(); g.translate(x, y); g.rotate(rot || 0); caminhoCoracao(g, s); g.fillStyle = cor || OURO; g.fill(); g.lineJoin = 'round'; g.lineWidth = Math.max(1.2, s * 0.22); g.strokeStyle = TINTA; g.stroke(); g.restore();
  }
  function coracaoInfinito(g, x, y, s, rot, a, racha) {   // o símbolo dela: coração dourado com o infinito e uma cruzinha (racha 0..1 parte em dois)
    if (a <= 0.01 || s < 3) return;
    if (a < 0.99) return isolado(g, a, x, y, s * 2.2, s * 2.6, c => coracaoInfinito(c, x, y, s, rot, 1, racha));
    racha = racha || 0;
    const corpo = function (c) {
      const gr = c.createLinearGradient(0, -s, 0, s); gr.addColorStop(0, '#fff6d6'); gr.addColorStop(1, '#efc055');
      caminhoCoracao(c, s); c.fillStyle = gr; c.fill(); c.lineJoin = 'round'; c.lineWidth = s * 0.13; c.strokeStyle = TINTA; c.stroke();
      c.beginPath(); for (let i = 0; i <= 48; i++) { const th = i / 48 * PI2, d = 1 + Math.pow(Math.sin(th), 2), xx = s * 0.46 * Math.cos(th) / d, yy = s * 0.46 * Math.sin(th) * Math.cos(th) / d - s * 0.12; i ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.closePath();
      c.lineWidth = s * 0.11; c.strokeStyle = TINTA; c.stroke();
      c.fillStyle = TINTA; c.fillRect(-s * 0.035, s * 0.3, s * 0.07, s * 0.24); c.fillRect(-s * 0.11, s * 0.385, s * 0.22, s * 0.07);
      c.beginPath(); c.ellipse(-s * 0.42, -s * 0.38, s * 0.14, s * 0.07, -0.7, 0, PI2); c.fillStyle = 'rgba(255,255,255,.9)'; c.fill();
    };
    g.save(); g.translate(x, y); g.rotate(rot || 0);
    if (racha <= 0) corpo(g);
    else {
      const zz = [[0, -s * 0.42], [-s * 0.14, -s * 0.15], [s * 0.12, s * 0.1], [-s * 0.1, s * 0.4], [0, s * 0.95]];
      [-1, 1].forEach(function (sg) {
        g.save(); g.translate(sg * racha * s * 0.55, racha * racha * s * 0.9); g.rotate(sg * racha * 0.55);
        g.beginPath(); g.moveTo(0, -s * 1.3); zz.forEach(p => g.lineTo(p[0], p[1])); g.lineTo(0, s * 1.3); g.lineTo(sg * s * 1.7, s * 1.3); g.lineTo(sg * s * 1.7, -s * 1.3); g.closePath(); g.clip();
        corpo(g);
        g.beginPath(); g.moveTo(0, -s * 0.42); zz.forEach(p => g.lineTo(p[0], p[1])); g.lineWidth = s * 0.12; g.strokeStyle = TINTA; g.lineJoin = 'round'; g.stroke();
        g.restore();
      });
    }
    g.restore();
  }
  function aureola(g, x, y, rx, ry, a, lw) {   // a auréola dourada, com contorno de nanquim
    if (a <= 0.01 || rx < 2) return;
    brilho(g, x, y, rx * 1.6, 0.55 * a);
    g.save(); g.globalAlpha = clamp(a);
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, PI2); g.lineWidth = lw * 2.3; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = lw; g.strokeStyle = OURO; g.stroke();
    g.beginPath(); g.ellipse(x, y - lw * 0.15, rx, ry, 0, Math.PI * 1.1, Math.PI * 1.75); g.lineCap = 'round'; g.lineWidth = lw * 0.35; g.strokeStyle = '#fff8dc'; g.stroke();
    g.restore();
  }
  function flor(g, x, y, r, rot, abre) {   // flor branca (fertilidade): pétalas redondas com contorno e miolo dourado
    if (r < 2 || abre <= 0.01) return;
    const k = easeOut(clamp(abre)), rr = r * k;
    g.save(); g.translate(x, y); g.rotate(rot + (1 - k) * 1.2); g.lineJoin = 'round';
    for (let i = 0; i < 6; i++) {
      g.save(); g.rotate(i * PI2 / 6); g.beginPath(); g.ellipse(0, -rr * 0.55, rr * 0.33, rr * 0.55, 0, 0, PI2); g.fillStyle = FLOR; g.fill(); g.lineWidth = Math.max(1, r * 0.08); g.strokeStyle = TINTA; g.stroke();
      g.beginPath(); g.moveTo(0, -rr * 0.25); g.lineTo(0, -rr * 0.8); g.lineWidth = Math.max(0.6, r * 0.04); g.strokeStyle = 'rgba(0,0,0,.25)'; g.stroke(); g.restore();
    }
    g.beginPath(); g.arc(0, 0, rr * 0.3, 0, PI2); g.fillStyle = OURO; g.fill(); g.lineWidth = Math.max(1, r * 0.08); g.strokeStyle = TINTA; g.stroke();
    g.fillStyle = MEL; for (let i = 0; i < 5; i++) { const a = i * PI2 / 5; g.beginPath(); g.arc(Math.cos(a) * rr * 0.13, Math.sin(a) * rr * 0.13, rr * 0.045, 0, PI2); g.fill(); }
    g.restore();
  }
  function folha(g, x, y, s, rot) {
    if (s < 1.5) return;
    g.save(); g.translate(x, y); g.rotate(rot); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 0.5, -s * 0.45, s, 0); g.quadraticCurveTo(s * 0.5, s * 0.45, 0, 0); g.closePath();
    g.fillStyle = FLOR; g.fill(); g.lineJoin = 'round'; g.lineWidth = Math.max(1, s * 0.12); g.strokeStyle = TINTA; g.stroke();
    g.beginPath(); g.moveTo(s * 0.1, 0); g.lineTo(s * 0.85, 0); g.lineWidth = Math.max(0.6, s * 0.06); g.stroke(); g.restore();
  }
  function petala(g, x, y, s, rot) {   // pétala branca caindo
    if (s < 1) return;
    g.save(); g.translate(x, y); g.rotate(rot); g.beginPath(); g.ellipse(0, 0, s * 0.42, s * 0.75, 0, 0, PI2);
    g.fillStyle = FLOR; g.fill(); g.lineWidth = Math.max(1, s * 0.14); g.strokeStyle = TINTA; g.stroke();
    g.beginPath(); g.moveTo(0, -s * 0.45); g.lineTo(0, s * 0.35); g.lineWidth = Math.max(0.6, s * 0.07); g.strokeStyle = 'rgba(200,150,40,.7)'; g.stroke(); g.restore();
  }
  function ramo(g, A, B, curva, p, lw, seed) {   // ramo crescendo de A até B, com folhas brotando; devolve os pontos já desenhados
    if (p <= 0.01) return [A];
    const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1, c = { x: mx - dy / L * curva * L, y: my + dx / L * curva * L }, n = 28, pts = [];
    for (let i = 0; i <= n * clamp(p); i++) { const u = i / n, v = 1 - u, wob = Math.sin(u * 11 + seed) * lw * 2.4 * Math.sin(Math.PI * u); pts.push({ x: v * v * A.x + 2 * v * u * c.x + u * u * B.x - dy / L * wob, y: v * v * A.y + 2 * v * u * c.y + u * u * B.y + dx / L * wob }); }
    if (pts.length < 2) return pts;
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    [[lw * 2.3, TINTA], [lw, FLOR]].forEach(function (q) { g.beginPath(); pts.forEach((pp, i) => i ? g.lineTo(pp.x, pp.y) : g.moveTo(pp.x, pp.y)); g.lineWidth = q[0]; g.strokeStyle = q[1]; g.stroke(); });
    for (let i = 3; i < pts.length - 1; i += 3) { const a = pts[i], b = pts[i + 1], ang = Math.atan2(b.y - a.y, b.x - a.x), lado = (i / 3) % 2 ? 1 : -1; folha(g, a.x, a.y, lw * 4.4 * clamp((pts.length - i) / 5), ang + lado * 0.9); }
    g.restore();
    return pts;
  }
  function fioDeOuro(g, A, B, t, a, w, curva) {   // o fio dourado que liga a Zédia a quem ela protege
    if (a <= 0.01) return;
    const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1, k = (curva == null ? 0.15 : curva) * L, cx = mx - dy / L * k, cy = my + dx / L * k - L * 0.05;
    const cam = () => { g.beginPath(); g.moveTo(A.x, A.y); g.quadraticCurveTo(cx, cy, B.x, B.y); };
    g.save(); g.globalAlpha = clamp(a); g.lineCap = 'round';
    g.save(); g.globalCompositeOperation = 'lighter'; cam(); g.lineWidth = w * 4; g.strokeStyle = 'rgba(' + LUZ + ',.3)'; g.stroke(); g.restore();
    cam(); g.lineWidth = w * 2.1; g.strokeStyle = TINTA; g.stroke(); cam(); g.lineWidth = w; g.strokeStyle = OURO; g.stroke();
    cam(); g.setLineDash([w * 1.2, w * 3.4]); g.lineDashOffset = -t / 10; g.lineWidth = w * 0.45; g.strokeStyle = '#fffbe8'; g.stroke(); g.setLineDash([]);
    g.restore();
  }
  function anelLuz(g, x, y, R, w, a) {   // anel de luz (branco e dourado, com contorno)
    if (a <= 0.01 || R < 2 || w < 0.3) return;
    g.save(); g.globalAlpha = clamp(a); g.beginPath(); g.arc(x, y, R, 0, PI2);
    g.lineWidth = w * 1.8; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = w * 1.2; g.strokeStyle = FLOR; g.stroke(); g.lineWidth = w * 0.45; g.strokeStyle = OURO; g.stroke(); g.restore();
  }
  function raios(g, x, y0, y1, w, a, t, seed) {   // feixes de luz descendo do céu
    if (a <= 0.01) return;
    const S = sr(seed); g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const off = (S() - 0.5) * w, ww = w * (0.12 + S() * 0.2), al = a * (0.2 + 0.14 * Math.sin(t / 300 + i * 1.7)), gr = g.createLinearGradient(0, y0, 0, y1);
      gr.addColorStop(0, 'rgba(' + LUZ + ',0)'); gr.addColorStop(0.3, 'rgba(255,242,205,' + al.toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + LUZ + ',' + (al * 0.6).toFixed(3) + ')');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x + off * 0.4 - ww * 0.3, y0); g.lineTo(x + off * 0.4 + ww * 0.3, y0); g.lineTo(x + off + ww, y1); g.lineTo(x + off - ww, y1); g.closePath(); g.fill();
    }
    g.restore();
  }
  function redoma(g, x, y, rx, ry, a, flash, e) {   // a redoma de luz em volta dela (treliça de cruzes)
    if (a <= 0.01 || rx < 4) return;
    if (a < 0.99) return isolado(g, a, x, y, rx * 1.15, ry * 1.15, c => redoma(c, x, y, rx, ry, 1, flash, e));
    g.save();
    const gr = g.createRadialGradient(x, y, Math.min(rx, ry) * 0.45, x, y, Math.max(rx, ry)); gr.addColorStop(0, 'rgba(255,240,190,0)'); gr.addColorStop(1, 'rgba(255,224,140,' + (0.35 + 0.4 * (flash || 0)).toFixed(3) + ')');
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, PI2); g.fillStyle = gr; g.fill();
    g.save(); g.clip(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5 * e; const s = Math.min(rx, ry) * 0.3;
    for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) cruzLinha(g, x + i * s + (j % 2 ? s / 2 : 0), y + j * s * 0.9, s * 0.14);
    g.restore();
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, PI2); g.lineWidth = 5 * e; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = 2.5 * e; g.strokeStyle = FLOR; g.stroke();
    g.beginPath(); g.ellipse(x, y, rx * 0.9, ry * 0.92, 0, Math.PI * 1.15, Math.PI * 1.5); g.lineWidth = 4 * e; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineCap = 'round'; g.stroke();
    if (flash > 0.01) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, PI2); g.fillStyle = 'rgba(255,255,255,' + (0.6 * clamp(flash)).toFixed(3) + ')'; g.fill(); }
    g.restore();
  }
  function olhar(g, pts, r, a, t) {   // os olhos dela brilham dourados, com uma estrelinha
    if (a <= 0.01) return;
    pts.forEach(function (p, k) { brilho(g, p.x, p.y, r * 2.2, a); g.save(); g.globalAlpha = clamp(a); faisca4(g, p.x + r * 0.35, p.y - r * 0.35, r * (0.7 + 0.15 * Math.sin(t / 70 + k)), '#fff', t / 400 + k); g.restore(); });
  }
  function marcaMorte(g, x, y, r, rot, a, t) {   // o sinal da eliminação instantânea: esfera de nanquim com a carinha "x x"
    if (a <= 0.01 || r < 2) return;
    g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.rotate(rot);
    g.fillStyle = TINTA; estrelaDentada(g, 0, 0, r * 1.5, 10, t / 200, 7, 0.6); g.fill();
    g.beginPath(); g.arc(0, 0, r, 0, PI2); g.fillStyle = TINTA; g.fill(); g.lineWidth = r * 0.1; g.strokeStyle = PAPEL; g.stroke();
    g.strokeStyle = PAPEL; g.lineCap = 'round'; g.lineWidth = r * 0.16; g.beginPath();
    [[-0.42, -0.18], [0.42, -0.18]].forEach(function (q) { const cx = q[0] * r, cy = q[1] * r, k = r * 0.17; g.moveTo(cx - k, cy - k); g.lineTo(cx + k, cy + k); g.moveTo(cx + k, cy - k); g.lineTo(cx - k, cy + k); });
    g.moveTo(-r * 0.3, r * 0.45); g.quadraticCurveTo(0, r * 0.18, r * 0.3, r * 0.45); g.stroke();
    g.restore();
  }
  function rachaduras(r, seed) {   // caminhos de rachadura numa carta (gerados uma vez)
    const S = sr(seed), cx = r.left + r.width * 0.5, cy = r.top + r.height * 0.38, out = [];
    for (let i = 0; i < 8; i++) {
      const an = -Math.PI / 2 + (i / 8) * PI2 + (S() - 0.5) * 0.5, L = Math.max(r.width, r.height) * (0.3 + S() * 0.3), pts = [[cx, cy]]; let x = cx, y = cy;
      for (let k = 1; k <= 5; k++) { x += Math.cos(an + (S() - 0.5) * 0.9) * L / 5; y += Math.sin(an + (S() - 0.5) * 0.9) * L / 5; pts.push([clamp(x, r.left + 4, r.right - 4), clamp(y, r.top + 4, r.bottom - 4)]); }
      out.push(pts);
    }
    return out;
  }
  function desenharRachas(g, R, p, ouro, lw, a) {   // p: quanto já rachou · ouro: quanto as rachaduras já viraram ouro (kintsugi)
    if (p <= 0.01 || a <= 0.01) return;
    g.save(); g.globalAlpha = clamp(a); g.lineCap = 'round'; g.lineJoin = 'round';
    R.forEach(function (pts) {
      const n = Math.max(2, Math.ceil(pts.length * clamp(p))), cam = () => { g.beginPath(); for (let i = 0; i < n; i++) i ? g.lineTo(pts[i][0], pts[i][1]) : g.moveTo(pts[i][0], pts[i][1]); };
      if (ouro > 0.01) { g.save(); g.globalCompositeOperation = 'lighter'; cam(); g.lineWidth = lw * 4; g.strokeStyle = 'rgba(' + LUZ + ',' + (0.45 * ouro).toFixed(3) + ')'; g.stroke(); g.restore(); }
      cam(); g.lineWidth = lw * (ouro > 0.01 ? 2.1 : 1.5); g.strokeStyle = TINTA; g.stroke();
      if (ouro > 0.01) { cam(); g.lineWidth = lw * 1.15; g.strokeStyle = 'rgba(240,190,70,' + ouro.toFixed(3) + ')'; g.stroke(); cam(); g.lineWidth = lw * 0.38; g.strokeStyle = 'rgba(255,250,220,' + ouro.toFixed(3) + ')'; g.stroke(); }
      else { cam(); g.lineWidth = lw * 0.4; g.strokeStyle = 'rgba(255,255,255,.6)'; g.stroke(); }
    });
    g.restore();
  }

  /* ═════════ PARTÍCULAS ═════════ */
  function pt(L, o) { L.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, ay: 0, atr: 0, life: 900, age: 0, s: 8, rot: 0, vr: 0, cor: FLOR, f: 'petala' }, o)); }
  function passoPt(L, dt) {
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i]; p.age += dt * 1000; if (p.age >= p.life) { L.splice(i, 1); continue; }
      const d = Math.exp(-p.atr * dt); p.vx *= d; p.vy = p.vy * d + p.ay * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    }
  }
  function desenharPt(g, L, t) {
    for (const p of L) {
      const u = p.age / p.life, s = p.s * (u < 0.75 ? 1 : 1 - (u - 0.75) / 0.25);
      if (p.f === 'petala') petala(g, p.x + Math.sin(t / 220 + p.rot) * 3, p.y, s, p.rot);
      else if (p.f === 'flor') flor(g, p.x, p.y, s, p.rot, clamp(p.age / 240) * (u < 0.8 ? 1 : 1 - (u - 0.8) / 0.2));
      else if (p.f === 'cruz') cruz(g, p.x, p.y, s, p.rot, p.cor);
      else if (p.f === 'coracao') coracaoP(g, p.x, p.y, s, p.rot, p.cor);
      else if (p.f === 'faisca') faisca4(g, p.x, p.y, s, p.cor, p.rot);
      else if (p.f === 'caco') { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.7, s * 0.3); g.lineTo(-s * 0.2, s * 0.8); g.lineTo(-s * 0.6, -s * 0.1); g.closePath(); g.fillStyle = p.cor; g.fill(); g.lineJoin = 'round'; g.lineWidth = Math.max(1.2, s * 0.22); g.strokeStyle = TINTA; g.stroke(); g.restore(); }
      else if (p.f === 'tinta') { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.strokeStyle = TINTA; g.lineCap = 'round'; g.lineWidth = Math.max(1, s * 0.3); g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * 0.8, s, 0); g.stroke(); g.restore(); }
      else brilho(g, p.x, p.y, s * 2.5, 1 - u);
    }
  }
  function aneisL(g, A, t) { for (let i = A.length - 1; i >= 0; i--) { const a = A[i], u = (t - a.t0) / a.dur; if (u >= 1) { A.splice(i, 1); continue; } if (u < 0) continue; anelLuz(g, a.x, a.y, lerp(a.r0, a.r1, easeOut(u)), a.w * (1 - 0.6 * u), 1 - u * u); } }
  function bencao(PT, x, y, n, v, e, life) {   // explosão de bênção: pétalas, cruzes, coraçõezinhos, brilhos e algumas flores
    for (let i = 0; i < n; i++) {
      const a = rnd(0, PI2), s = rnd(0.3, 1) * v, k = i % 6, f = k < 3 ? 'petala' : k === 3 ? 'cruz' : k === 4 ? 'coracao' : (i % 12 === 5 ? 'flor' : 'faisca');
      pt(PT, { f: f, x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * 0.3, ay: (f === 'petala' ? 70 : 30) * e, atr: 1.8, s: (f === 'flor' ? rnd(10, 16) : f === 'petala' ? rnd(6, 10) : rnd(5, 9)) * e, rot: rnd(0, 6), vr: rnd(-5, 5), life: rnd(life * 0.7, life * 1.2), cor: f === 'faisca' ? '#fff' : OURO });
    }
  }

  /* ═════════ PEÇAS DE MANGÁ ═════════ */
  function faixa(g, W, cx, cy, w, h, titulo, sub, u, sai) {   // faixa preta inclinada com fio branco e uma listra dourada
    const e = easeOut(clamp(u)), o = clamp(sai) * clamp(sai); if (e <= 0.001 || o >= 0.999) return;
    cx = clamp(cx, w / 2 + 8, W - w / 2 - 8);
    const x = cx - (1 - e) * (cx + w) + o * (W - cx + w), sk = h * 0.42;
    g.save(); g.translate(x, cy); g.rotate(-0.06);
    if (e < 0.98 || o > 0) { g.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 6; i++) { const yy = -h * 0.42 + i * h * 0.17, l = w * (0.3 + 0.5 * ((i * 37) % 7) / 7); g.fillRect(-w / 2 - l - 10, yy, l, 3); } }
    const caminho = (dx, dy, k) => { g.beginPath(); g.moveTo(-w / 2 + sk + dx, -h / 2 * k + dy); g.lineTo(w / 2 + dx, -h / 2 * k + dy); g.lineTo(w / 2 - sk + dx, h / 2 * k + dy); g.lineTo(-w / 2 + dx, h / 2 * k + dy); g.closePath(); };
    caminho(h * 0.12, h * 0.14, 1); g.fillStyle = OURO; g.fill();
    caminho(0, 0, 1); g.fillStyle = TINTA; g.fill();
    g.save(); caminho(0, 0, 1); g.clip(); rabiscos(g, 0, 0, w * 0.5, h * 0.5, 30, 7, 2, 0.35, '#3a3a40'); g.fillStyle = OURO; g.beginPath(); g.moveTo(w * 0.22, -h / 2); g.lineTo(w * 0.3, -h / 2); g.lineTo(w * 0.3 - sk, h / 2); g.lineTo(w * 0.22 - sk, h / 2); g.closePath(); g.fill(); g.restore();
    caminho(0, 0, 1); g.lineJoin = 'round'; g.lineWidth = h * 0.05; g.strokeStyle = PAPEL; g.stroke();
    textoM(g, titulo, -sk * 0.1, sub ? -h * 0.1 : 0, h * (sub ? 0.48 : 0.58), 0, '#ffffff', '#d9d6cf', OURO);
    if (sub) textoM(g, sub, -sk * 0.25, h * 0.3, h * 0.2, 0, '#ffffff', '#fff1c9', MEL);
    g.restore();
  }
  function cutin(g, W, H, cy, bh, img, f, u, sai, t, lado, olhos, texto) {   // faixa do "corte" com os olhos em close (preto e branco)
    const e = easeOut(clamp(u)), o = ease(clamp(sai)); if (e <= 0.001 || o >= 0.999) return;
    const desl = (1 - e) * -W * lado + o * W * lado;
    g.save(); g.translate(W / 2 + desl, cy); g.rotate(-0.07 * lado);
    const bw = Math.hypot(W, H) * 1.2;
    g.fillStyle = OURO; g.fillRect(-bw / 2, -bh / 2 - bh * 0.1, bw, bh * 1.2);
    g.save(); g.beginPath(); g.rect(-bw / 2, -bh / 2, bw, bh); g.clip();
    g.fillStyle = PAPEL; g.fillRect(-bw / 2, -bh / 2, bw, bh); linhasVel(g, 0, 0, bw, bh, 50, bh * 0.4, TINTA, 9 + ((t / 60) | 0), 1.2);
    if (img && img.naturalWidth) {
      const bb = caixaArte(img), iw = img.naturalWidth, ih = img.naturalHeight, fw = (bb.x1 - bb.x0) * iw, fh = (bb.y1 - bb.y0) * ih;
      const sh = fh * 0.26, sw = sh * 2.8, sx = clamp(bb.x0 * iw + f.x * fw - sw / 2, 0, Math.max(0, iw - sw)), sy = clamp(bb.y0 * ih + f.y * fh - sh / 2, 0, Math.max(0, ih - sh));
      const dh = bh * 1.1, dw = dh * sw / sh, dx = -dw / 2 + Math.sin(t / 250) * 5;
      try { g.drawImage(img, sx, sy, sw, sh, dx, -dh / 2, dw, dh); } catch (err) { /* imagem indisponível */ }
      (olhos || []).forEach(function (b, k) { const px = bb.x0 * iw + b.x * fw, py = bb.y0 * ih + b.y * fh; olhar(g, [{ x: dx + (px - sx) / sw * dw, y: -dh / 2 + (py - sy) / sh * dh }], bh * 0.09, 0.9 + 0.1 * Math.sin(t / 50 + k), t + k * 40); });
    }
    if (texto) textoM(g, texto, lado * W * 0.24, bh * 0.3, bh * 0.2, -0.06, '#ffffff', '#d9d6cf', OURO);
    g.restore(); g.restore();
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
  function rodar(FIM, evs, desenhar, limpar, calmo, op) {
    op = op || {};   // linha do tempo + hit-stop + câmera lenta + quadros de impacto + mundo em preto e branco
    return new Promise(function (resolve) {
      const W = global.innerWidth, H = global.innerHeight, dpr = Math.min(global.devicePixelRatio || 1, 2);
      const cv = document.createElement('canvas'); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99999 });
      document.body.appendChild(cv);
      const g = cv.getContext('2d'), P = { g: g, cv: cv, W: W, H: H, t: 0, r: 0, dt: 0, hs: 0, tremor: 0, sx: 0, sy: 0, imps: [], calmo: calmo, l0: 0, l1: 0, lf: 1, mono: 0 };
      P.hit = function (ms) { if (!calmo) P.hs = Math.max(P.hs, ms); };
      P.lento = function (ms, f, atraso) { if (!calmo) { P.l0 = P.r + (atraso || 0); P.l1 = P.l0 + ms; P.lf = f; } };
      P.impacto = function (seq, fx, fy, extra) { let a = P.r; seq.forEach(function (s) { P.imps.push({ tipo: s[0], r0: a, r1: a + s[1], fx: fx, fy: fy, extra: extra, seed: (Math.random() * 1e6) | 0 }); a += s[1]; }); };
      let filtro = null;   // P.mono (0..1): o mundo perde a cor na presença dela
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
        if ((op.signal && op.signal.aborted) || (op.encerrar && op.encerrar())) { try { limpar(P); } catch (e) { console.error(e); } cv.remove(); if (filtro) filtro.remove(); resolve(); return; }   // arena: partida cancelada
        if (op.pausado && op.pausado()) { ult = agora; global.requestAnimationFrame(quadro); return; }   // arena: pausa congela a cena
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

  /* ═════════ SOM (coro, harpa e sinos) ═════════ */
  let ac, bus, ruido;
  function audio(vol) {
    const C = global.AudioContext || global.webkitAudioContext;
    if (!C) return null;
    if (!ac) {
      ac = new C(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.25;
      const mestre = ac.createGain(), lim = ac.createWaveShaper(), cl = new Float32Array(2048); mestre.gain.value = 0.85; for (let i = 0; i < 2048; i++) cl[i] = Math.tanh(1.5 * (i / 1023.5 - 1)); lim.curve = cl;
      bus = ac.createGain(); bus.connect(comp); comp.connect(mestre); mestre.connect(lim); lim.connect(ac.destination);
      const n = Math.floor(ac.sampleRate * 3.4), ir = ac.createBuffer(2, n, ac.sampleRate);   // eco de catedral
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
      const cv = ac.createConvolver(); cv.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.34; bus.connect(cv); cv.connect(wet); wet.connect(comp);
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
  function coro(t, dur, fs, vol, atk) {   // coro: serras desafinadas passando por formantes de "ah"
    fs.forEach(function (f, i) { [-9, 0, 9].forEach(function (d) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d + i * 2; env(g, t, atk == null ? dur * 0.35 : atk, dur, vol / fs.length / 2.2); o.connect(g); [[700, 6], [1150, 8]].forEach(function (fm) { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = fm[0]; b.Q.value = fm[1]; g.connect(b); b.connect(bus); }); o.start(t); o.stop(t + dur + 0.02); }); });
  }
  function sino(t, f, vol, dur) { [1, 2.76, 5.4, 8.9].forEach(function (m, i) { if (f * m < 15000) tom(t, 'sine', f * m, f * m * 0.998, (dur || 1.4) / (1 + i * 0.7), vol / (1 + i * 0.9)); }); }
  function batida(t, vol) { tom(t, 'sine', 72, 42, 0.18, vol); tom(t + 0.22, 'sine', 64, 38, 0.22, vol * 0.75); sopro(t, 0.07, 420, 120, 0.8, vol * 0.3, 0.05, 'lowpass'); }   // coração
  function vidro(t, vol) { for (let i = 0; i < 9; i++) { const f = rnd(2000, 6200); tom(t + i * 0.018, 'sine', f, f * 0.97, rnd(0.15, 0.5), vol * rnd(0.3, 0.7)); } sopro(t, 0.25, 5000, 2600, 0.8, vol * 1.6, 0.02, 'highpass'); }
  function harpa(t, fs, passo, vol) { fs.forEach(function (f, i) { tom(t + i * passo, 'triangle', f, f, 1.1, vol); tom(t + i * passo, 'sine', f * 2, f * 2, 0.6, vol * 0.35); }); }
  const ESCALA = [523.3, 587.3, 659.3, 784, 880, 1046.5, 1174.7, 1318.5, 1568];   // pentatônica (harpa celestial)
  const Som = {
    abre(t) { coro(t, 3.2, [261.6, 329.6, 392, 523.3], 0.3, 1.6); sopro(t, 3, 3000, 9000, 0.7, 0.07, 0.6, 'highpass'); tom(t, 'sine', 65.4, 65.4, 3, 0.16, null, 1.2); },   // o céu se abre: coro subindo e brilho
    broto(t) { sopro(t, 0.9, 300, 1600, 1.4, 0.12, 0.5); harpa(t + 0.1, [523.3, 659.3, 784, 1046.5], 0.11, 0.06); },   // ramos brotando
    bate(t, i) { batida(t, 0.42 + 0.1 * (i || 0)); sino(t, 392 * (1 + 0.25 * (i || 0)), 0.05, 0.8); },
    nasce(t) { tom(t, 'sine', 110, 45, 1.2, 0.42); sopro(t, 1.2, 600, 8000, 0.6, 0.22, 0.04, 'highpass'); coro(t, 2.6, [261.6, 329.6, 392, 523.3, 659.3], 0.42, 0.04); sino(t, 1046.5, 0.13, 2.2); sino(t + 0.05, 1568, 0.07, 2); harpa(t + 0.1, ESCALA, 0.04, 0.05); },
    aureola(t) { sino(t, 1318.5, 0.1, 1.8); sino(t + 0.12, 1975.5, 0.05, 1.4); },
    faixa(t) { tom(t, 'sine', 160, 50, 0.22, 0.38); sopro(t, 0.16, 800, 3000, 0.9, 0.22, 0.05); },
    cutin(t) { [1760, 2640, 3520].forEach(function (f, i) { tom(t + i * 0.012, 'sine', f, f * 0.995, 0.5 / (i + 1), 0.07 / (i + 1)); }); sopro(t, 0.28, 1200, 6500, 0.8, 0.16, 0.25, 'highpass'); },
    viva(t) { coro(t, 1.8, [392, 493.9, 587.3, 784], 0.38, 0.03); harpa(t, [784, 987.8, 1174.7, 1568], 0.05, 0.07); tom(t, 'sine', 98, 49, 0.9, 0.33); },   // "VIVA!"
    fio(t) { tom(t, 'sine', 500, 1600, 0.35, 0.12, null, 0.05); harpa(t, [1046.5, 1318.5, 1568], 0.05, 0.05); },
    golpe(t) { tom(t, 'sine', 150, 45, 0.3, 0.5); sopro(t, 0.14, 2600, 500, 0.9, 0.35, 0.02); },
    quase(t) { tom(t, 'sine', 880, 880, 0.9, 0.05, null, 0.02); tom(t, 'sawtooth', 55, 52, 1.0, 0.08, [300, 150], 0.1); },   // o "bipe" da vida acabando
    salva(t) { batida(t, 0.6); batida(t + 0.55, 0.5); coro(t + 0.05, 1.8, [261.6, 329.6, 392, 523.3], 0.36, 0.05); sino(t, 784, 0.12, 1.6); harpa(t + 0.08, ESCALA.slice(0, 7), 0.045, 0.05); },
    escudo(t) { [1046.5, 1318.5, 1568, 2093].forEach(function (f, i) { tom(t + i * 0.03, 'sine', f, f * 1.003, 1.2, 0.05); }); sopro(t, 0.6, 4000, 9000, 1, 0.06, 0.3, 'highpass'); },
    morte(t) { tom(t, 'sawtooth', 60, 40, 0.6, 0.12, [400, 120], 0.15); sopro(t, 0.6, 200, 900, 1, 0.12, 0.6); },   // o sinal da morte vindo
    purifica(t) { tom(t, 'sine', 130, 50, 0.6, 0.42); sopro(t, 0.4, 5000, 1500, 0.8, 0.22, 0.02, 'highpass'); sino(t, 1568, 0.12, 1.6); coro(t + 0.05, 1.6, [523.3, 659.3, 784], 0.3, 0.03); },
    quebra(t) { vidro(t, 0.14); tom(t, 'sine', 220, 110, 1.6, 0.18); coro(t + 0.1, 2.4, [220, 261.6, 329.6], 0.3, 0.2); },   // o coração partido
    some(t) { sopro(t, 1.8, 6000, 1500, 0.6, 0.1, 0.3, 'highpass'); harpa(t, [1046.5, 880, 784, 659.3, 523.3, 440], 0.12, 0.05); }
  };
  function sonoriza(op) { return function (nome, a) { if (!op.som || !audio(op.volume)) return; try { Som[nome](ac.currentTime + 0.01, a); } catch (e) { console.error(e); } }; }

  /* ═════════ AURA DELA E PROTEÇÃO NOS ALIADOS (ficam na carta) ═════════ */
  const estados = new WeakMap(), protegidos = new Set(), WB = 300;
  const SELO = '<svg viewBox="-50 -50 100 100" width="100%" height="100%" overflow="visible"><circle r="44" fill="' + TINTA + '" stroke="' + PAPEL + '" stroke-width="5"/>' +
    '<path d="M0 30 C-40 6 -30 -30 0 -14 C30 -30 40 6 0 30Z" fill="#f3cf6e" stroke="' + TINTA + '" stroke-width="5" stroke-linejoin="round"/><path d="M-14 -4 C-14 -14 -2 -14 0 -4 C2 6 14 6 14 -4 C14 -14 2 -14 0 -4 C-2 6 -14 6 -14 -4Z" fill="none" stroke="' + TINTA + '" stroke-width="4"/>' +
    '<ellipse cx="0" cy="-36" rx="18" ry="5" fill="none" stroke="' + OURO + '" stroke-width="4"/></svg>';
  const SELO_ALIADO = '<svg viewBox="-50 -50 100 100" width="100%" height="100%" overflow="visible"><circle r="40" fill="' + PAPEL + '" stroke="' + TINTA + '" stroke-width="7"/><path d="M-9 -26 H9 V-9 H26 V9 H9 V26 H-9 V9 H-26 V-9 H-9Z" fill="' + OURO + '" stroke="' + TINTA + '" stroke-width="5" stroke-linejoin="round"/></svg>';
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
  function ligarEstado(card, tipo, op) {
    let E = estados.get(card);
    if (E && !E.saindo && E.tipo === tipo) return E.pronto;
    if (E) pararEstado(E);
    const host = hostDe(card), img = imgDe(card);
    E = { card: card, img: img, tipo: tipo, vis: 0, saindo: false, ult: 0, t0: 0, ps: [], calmo: op && op.calmo != null ? !!op.calmo : calmoSistema };
    estados.set(card, E); if (tipo === 'aliado') protegidos.add(card);
    E.pronto = new Promise(function (resolve) {
      const montar = function () {
        if (E.parou) return resolve(E);
        const rc = host.getBoundingClientRect(), W = WB, H = Math.round(WB * (rc.width > 4 ? rc.height / rc.width : (img ? img.naturalHeight / img.naturalWidth : 1.67))), mx = Math.round(W * 0.22), mt = Math.round(H * 0.2), mb = Math.round(H * 0.06);
        Object.assign(E, { W: W, H: H, ox: mx, oy: mt, bb: caixaArte(img) });
        E.cv = tela(W + 2 * mx, H + mt + mb); E.g = E.cv.getContext('2d');
        if (global.getComputedStyle(host).position === 'static') host.style.position = 'relative';
        Object.assign(E.cv.style, { position: 'absolute', left: -mx / W * 100 + '%', top: -mt / H * 100 + '%', width: E.cv.width / W * 100 + '%', height: E.cv.height / H * 100 + '%', pointerEvents: 'none', zIndex: 3 });
        host.appendChild(E.cv);
        const c = contornoExterno(img, W, H); E.borda = c.pts;
        const gs = c.sil.getContext('2d'); gs.globalCompositeOperation = 'source-in'; gs.fillStyle = 'rgb(255,205,90)'; gs.fillRect(0, 0, W, H);
        const h = tela(E.cv.width, E.cv.height), gh = h.getContext('2d');   // brilho dourado em volta da carta
        gh.shadowColor = 'rgb(255,215,110)'; gh.shadowBlur = (tipo === 'zedia' ? 0.08 : 0.05) * W; gh.drawImage(c.sil, mx, mt); gh.shadowBlur = 0; gh.globalCompositeOperation = 'destination-out'; gh.drawImage(c.sil, mx, mt);
        E.halo = h;
        const b = document.createElement('div'); b.innerHTML = tipo === 'zedia' ? SELO : SELO_ALIADO;
        Object.assign(b.style, { position: 'absolute', right: '-5%', top: tipo === 'zedia' ? '-1%' : '3%', width: tipo === 'zedia' ? '23%' : '18%', aspectRatio: '1', zIndex: 4, pointerEvents: 'none', filter: 'drop-shadow(0 0 5px rgba(255,210,100,.9))' });
        host.appendChild(b); E.badge = b;
        try { b.animate([{ transform: 'scale(.2) rotate(-60deg)' }, { transform: 'scale(1.3) rotate(8deg)', offset: 0.6 }, { transform: 'scale(1) rotate(0deg)' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.3,1)' }); } catch (e) { /* sem animação */ }
        requestAnimationFrame(function (tt) { E.ult = tt; E.t0 = tt; quadroEstado(E, tt); });
        resolve(E);
      };
      if (!img || (img.complete && img.naturalWidth)) montar(); else img.addEventListener('load', montar, { once: true });
    });
    return E.pronto;
  }
  function pararEstado(E) { E.parou = true; if (E.cv) E.cv.remove(); if (E.badge) E.badge.remove(); if (estados.get(E.card) === E) estados.delete(E.card); if (E.tipo === 'aliado') protegidos.delete(E.card); }
  function desligarEstado(card, agora) { const E = estados.get(card); if (!E) return; if (E.tipo === 'aliado') protegidos.delete(card); if (agora) { pararEstado(E); return; } E.saindo = true; if (E.badge) try { E.badge.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(1.4)' }], { duration: 300, fill: 'forwards' }); } catch (e) {} }
  function quadroEstado(E, t) {
    if (E.parou) return;
    requestAnimationFrame(function (tt) { quadroEstado(E, tt); });
    const dt0 = (t - E.ult) / 1000; if (dt0 < 0.028) return;   // ~30 quadros por segundo
    const dt = Math.min(0.05, dt0); E.ult = t;
    if (!E.card.isConnected) { E.fora = (E.fora || 0) + dt; if (E.fora > 5) pararEstado(E); return; }
    E.fora = 0;
    E.vis += ((E.saindo ? 0 : 1) - E.vis) * Math.min(1, dt * (E.saindo ? 7 : 3));
    if (E.saindo && E.vis < 0.02) { pararEstado(E); return; }
    const g = E.g, v = E.vis, s = (t - E.t0) / 1000, pul = 0.75 + 0.25 * Math.sin(s * 2.2), z = E.tipo === 'zedia', bb = E.bb, fw = E.W * (bb.x1 - bb.x0), fh = E.H * (bb.y1 - bb.y0);
    g.clearRect(0, 0, E.cv.width, E.cv.height);
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp((z ? 0.75 : 0.5) * pul * v); g.drawImage(E.halo, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    const hx = E.ox + E.W * (bb.x0 + 0.5 * (bb.x1 - bb.x0)), hy = E.oy + E.H * bb.y0 - fh * (z ? 0.05 : 0.04) + (E.calmo ? 0 : Math.sin(s * 2) * fh * 0.008), rx = fw * (z ? 0.2 : 0.15);
    aureola(g, hx, hy, rx, rx * 0.26, v, fw * (z ? 0.016 : 0.013));   // a auréola flutuando em cima da carta
    if (!E.saindo && (!E.cUlt || s - E.cUlt > (z ? 0.45 : 0.9))) {   // cruzinhas douradas subindo da borda (e pétalas brancas em volta dela)
      E.cUlt = s; const b = E.borda[(Math.random() * E.borda.length) | 0];
      pt(E.ps, { f: 'cruz', x: E.ox + b.x, y: E.oy + b.y, vx: b.nx * rnd(4, 12), vy: -rnd(16, 34), atr: 0.3, s: rnd(3, 5) * (z ? 1.2 : 1), rot: 0, life: rnd(1400, 2000), cor: OURO });
      if (z && Math.random() < 0.5) { const b2 = E.borda[(Math.random() * E.borda.length) | 0]; pt(E.ps, { f: 'petala', x: E.ox + b2.x, y: E.oy + b2.y, vx: b2.nx * rnd(6, 16), vy: rnd(-6, 12), ay: 5, atr: 0.4, s: rnd(4, 6), rot: rnd(0, 6), vr: rnd(-2, 2), life: rnd(2200, 3000) }); }
    }
    passoPt(E.ps, dt); g.globalAlpha = v; desenharPt(g, E.ps, t); g.globalAlpha = 1;
  }

  /* ═════════ CENAS ═════════ */
  function carimbar(g, P, x, y, s, texto, tam, c1, c2, sombraC) {
    if (s <= 0) return; const u = clamp(s / 200), saiC = ease(clamp((s - 700) / 260)); if (saiC >= 1) return;
    const kk = u < 0.6 ? lerp(2.2, 0.92, ease(u / 0.6)) : lerp(0.92, 1, (u - 0.6) / 0.4);
    g.globalAlpha = 1 - saiC; const mw = medir(g, texto, tam) / 2 + 12; textoM(g, texto, clamp(x, mw, P.W - mw), clamp(y, tam, P.H - tam), tam * kk, -0.08, c1 || '#ffffff', c2 || '#d9d6cf', sombraC || OURO); g.globalAlpha = 1;
  }


  /* ENTRADA: ela desce da luz e protege os aliados */
  function invocar(zed, op, calmo) {
    const rz = caixaTela(zed), C = centro(rz), e = escDe(rz), W = global.innerWidth, H = global.innerHeight, som = sonoriza(op), img = imgDe(zed), lado = C.x < W / 2 ? 1 : -1;
    const sZ = guarda(zed), fZ = filtroBase(zed), op0 = zed.style.opacity, olhos = () => (op.olhos || ARTE.olhos).map(f => pontoArte(zed, f));
    const AL = (op.aliados || []).filter(Boolean).map(function (el) { const r = caixaTela(el); return { el: el, r: r, c: centro(r), e: escDe(r), t0: null }; });
    const tV = 300, tH = 1250, tB = 2150, tA = 2900, tC0 = 3000, tVi = 3650, tAu = 4150, FIM = 5400 + AL.length * 150;
    const PT = [], AN = [], Hx = C.x, Hy = rz.top - rz.height * 0.05, Hrx = rz.width * 0.2;
    const ramos = [   // dois ramos subindo pelos lados e dois mais baixos abrindo para fora (não se cruzam)
      { A: { x: rz.left + rz.width * 0.12, y: rz.bottom + rz.height * 0.03 }, B: { x: rz.left - rz.width * 0.14, y: rz.top + rz.height * 0.16 }, c: -0.22, s: 3, d: 0 },
      { A: { x: rz.right - rz.width * 0.12, y: rz.bottom + rz.height * 0.03 }, B: { x: rz.right + rz.width * 0.14, y: rz.top + rz.height * 0.16 }, c: 0.22, s: 7, d: 120 },
      { A: { x: rz.left + rz.width * 0.3, y: rz.bottom + rz.height * 0.05 }, B: { x: rz.left - rz.width * 0.42, y: rz.bottom - rz.height * 0.3 }, c: -0.3, s: 11, d: 240 },
      { A: { x: rz.right - rz.width * 0.3, y: rz.bottom + rz.height * 0.05 }, B: { x: rz.right + rz.width * 0.42, y: rz.bottom - rz.height * 0.3 }, c: 0.3, s: 13, d: 360 }
    ];
    const titulo = op.titulo === false ? null : (op.titulo === true ? 'ZÉDIA' : String(op.titulo));
    const fh = clamp(Math.min(W, H) * 0.09, 42, 68), fw = Math.min(W - 24, fh * 7.2), fy = clamp(rz.top - fh * 1.4, fh * 0.75 + 6, H - fh);
    const bh = clamp(Math.min(W, H) * 0.24, 86, 200), by = clamp(C.y - rz.height * 0.1, bh * 0.62 + 6, H - bh * 0.62 - 6);
    const usaCut = op.cutin !== false && !calmo && img;
    let tNasce = null, tViva = null, cruzAcc = 0;
    zed.style.opacity = '0';
    const extraNasce = (g, tinta) => { g.save(); g.translate(C.x, C.y - rz.height * 0.05); caminhoCoracao(g, rz.width * 0.55); g.restore(); g.fillStyle = tinta; g.fill(); };
    const extraViva = (g, tinta) => { g.save(); g.translate(C.x, C.y); g.scale(1, 1.6); g.beginPath(); g.arc(0, 0, rz.width * 0.55, 0, PI2); g.restore(); g.fillStyle = tinta; g.fill(); g.beginPath(); g.ellipse(Hx, Hy, Hrx * 1.3, Hrx * 0.4, 0, 0, PI2); g.lineWidth = 12 * e; g.strokeStyle = tinta; g.stroke(); };
    const ev = [
      { t: 0, fn: function () { som('abre'); } },
      { t: tV, fn: function () { som('broto'); } },
      { t: tH + 200, fn: function () { som('bate', 0); } }, { t: tH + 550, fn: function () { som('bate', 1); } },
      { t: tB, fn: function (P) {   // o coração se abre em luz e ela nasce dele
        tNasce = P.t; som('nasce'); P.hit(140); P.impacto([['pos', 50], ['inv', 40]], C.x, C.y, extraNasce); P.lento(600, 0.3, 140); P.tremor = 8;
        AN.push({ t0: P.t, x: C.x, y: C.y, r0: 20 * e, r1: Math.hypot(W, H) * 0.6, w: 16 * e, dur: 900 }, { t0: P.t + 140, x: C.x, y: C.y, r0: 20 * e, r1: Math.hypot(W, H) * 0.45, w: 10 * e, dur: 800 });
        bencao(PT, C.x, C.y, 60, 560 * e, e, 1700);
        for (let i = 0; i < 6; i++) { const a = rnd(0, PI2), d = rnd(0.75, 1.15) * rz.width; pt(PT, { f: 'flor', x: C.x + Math.cos(a) * d, y: C.y + Math.sin(a) * d * 0.8, vy: -8, s: rnd(14, 22) * e, rot: rnd(0, 6), vr: rnd(-0.5, 0.5), life: rnd(1500, 2100) }); }
      } },
      { t: tA, fn: function () { som('aureola'); } },
      { t: tC0 - 50, fn: function () { if (titulo) som('faixa'); } },
      { t: tC0 + 150, fn: function () { if (usaCut) som('cutin'); } },
      { t: tVi, fn: function (P) { tViva = P.t; som('viva'); P.hit(100); P.impacto([['pos', 46]], C.x, C.y, extraViva); P.tremor = 6; bencao(PT, C.x, C.y - rz.height * 0.2, 30, 420 * e, e, 1500); if (op.onImpacto) { try { op.onImpacto(); } catch (x) { console.error(x); } } } },
      { t: tAu, fn: function () { if (op.aura !== false) ligarEstado(zed, 'zedia', op).catch(function (x) { console.error(x); }); } }
    ];
    AL.forEach(function (a, i) {
      ev.push({ t: tAu + 100 + i * 180, fn: function (P) { a.t0 = P.t; som('fio'); } });
      ev.push({ t: tAu + 400 + i * 180, fn: function (P) { a.tc = P.t; ligarEstado(a.el, 'aliado', op).catch(function (x) { console.error(x); }); AN.push({ t0: P.t, x: a.c.x, y: a.c.y, r0: 10 * a.e, r1: 90 * a.e, w: 7 * a.e, dur: 450 }); bencao(PT, a.c.x, a.r.top + a.r.height * 0.2, 10, 220 * a.e, a.e, 900); } });
    });
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 600)) / 600));
      P.mono = ease(clamp(t / 600)) * (1 - ease(clamp((t - (FIM - 700)) / 700)));
      const holo = tNasce != null ? clamp((t - tNasce) / 500) : 0;
      sombra(g, P.W, P.H, 0.75 * ease(clamp(t / 500)) * sai, (holo > 0 ? [{ x: C.x, y: C.y, rx: rz.width * 1.0 * holo, ry: rz.height * 0.85 * holo }] : []).concat(AL.filter(a => a.t0 != null).map(a => ({ x: a.c.x, y: a.c.y, rx: a.r.width * 0.95, ry: a.r.height * 0.82 }))));
      raios(g, C.x, -20, rz.bottom + rz.height * 0.1, rz.width * 1.3, ease(clamp(t / 400)) * (1 - 0.65 * ease(clamp((t - tB - 300) / 900))) * sai, t, 5);   // a coluna de luz
      if (t < tB) { cruzAcc += dt * 9; while (cruzAcc >= 1) { cruzAcc -= 1; pt(PT, { f: Math.random() < 0.6 ? 'cruz' : 'faisca', x: C.x + rnd(-0.55, 0.55) * rz.width, y: rz.top - rz.height * rnd(0.1, 0.5), vy: rnd(70, 130) * e, atr: 0.2, s: rnd(4, 7) * e, rot: 0, life: rnd(1200, 1700), cor: Math.random() < 0.5 ? OURO : '#fff' }); } }   // cruzes caindo na luz
      /* ramos e flores brancas brotando em volta (fertilidade) */
      const aR = 1 - ease(clamp((t - tB - 200) / 700));
      if (aR > 0.01) {
        g.save(); g.globalAlpha = aR;
        ramos.forEach(function (rm) {
          const p = easeOut(clamp((t - tV - rm.d) / 900)), pts = ramo(g, rm.A, rm.B, rm.c, p, 3.2 * e, rm.s);
          [0.45, 0.75, 1].forEach(function (f, k) { if (p > f - 0.05) { const q = pts[Math.min(pts.length - 1, Math.round((pts.length - 1) * Math.min(1, f / p)))]; flor(g, q.x, q.y, (k === 2 ? 15 : 10) * e, rm.s + k, clamp((p - f + 0.05) / 0.2) * (1 + 0.06 * Math.sin(t / 200 + k))); } });
        });
        g.restore();
      }
      /* o coração com o infinito: aparece, bate duas vezes e se abre */
      if (t >= tH && t < tB + 120) {
        const u = clamp((t - tH) / 260), bt = forma(t - tH - 200, 25, 130) + forma(t - tH - 550, 25, 130) * 1.2, carga = ease(clamp((t - tB + 200) / 200)), s = rz.width * 0.28 * pop(u) * (1 + 0.16 * bt + 0.25 * carga);
        brilho(g, C.x, C.y - rz.height * 0.05, s * (3 + 2 * carga), 0.6 + 0.4 * carga);
        coracaoInfinito(g, C.x, C.y - rz.height * 0.05, s, Math.sin(t / 300) * 0.05, t < tB ? 1 : 1 - (t - tB) / 120, 0);
      }
      /* ela aparece de dentro da luz e desce */
      if (tNasce != null) {
        const ap = clamp((t - tNasce) / 750);
        zed.style.opacity = String(ease(clamp(ap * 1.6)));
        zed.style.scale = String(lerp(1.12, 1, easeOut(ap)) + (tViva != null ? 0.05 * forma(t - tViva, 20, 260) : 0));
        zed.style.translate = '0px ' + ((1 - easeOut(ap)) * -26 * e).toFixed(1) + 'px';
        const gl = 0.5 + 0.5 * (1 - ap) + (tViva != null ? forma(t - tViva, 30, 500) : 0);
        zed.style.filter = fZ + 'brightness(' + lerp(4, 1, ease(ap)).toFixed(2) + ') drop-shadow(0 0 ' + (22 * gl).toFixed(1) + 'px rgba(255,215,110,' + clamp(0.9 * gl).toFixed(2) + '))';
        brilho(g, C.x, C.y, rz.width * 1.4, (1 - ap) * 0.9);
        if (t > tA - 200) olhar(g, olhos(), 10 * e, Math.sin(Math.PI * clamp((t - tA + 200) / 700)) + (tViva != null ? forma(t - tViva, 20, 500) * 1.2 : 0), t);
      }
      /* a auréola desce e assenta em cima da carta */
      if (t > tA) { const u = clamp((t - tA) / 380), y = lerp(Hy - rz.height * 0.45, Hy, easeOut(u)), k = u < 1 ? pop(u) : 1 + (tViva != null ? 0.15 * forma(t - tViva, 20, 300) : 0); aureola(g, Hx, y, Hrx * k, Hrx * 0.26 * k, clamp(u * 2) * (t > tAu ? 1 - ease(clamp((t - tAu) / 300)) : 1), rz.width * 0.016); }
      /* os fios dourados até os aliados */
      AL.forEach(function (a) {
        if (a.t0 == null) return;
        const S = pontoArte(zed, op.estrela || ARTE.estrela), u = clamp((t - a.t0) / 300), D = { x: lerp(S.x, a.c.x, easeOut(u)), y: lerp(S.y, a.c.y, easeOut(u)) }, al = 1 - ease(clamp((t - a.t0 - 900) / 500));
        fioDeOuro(g, S, D, t, al, 3.4 * e, 0.12);
        if (a.tc != null) carimbar(g, P, a.c.x, a.r.bottom + 16 * a.e, t - a.tc, 'PROTEGIDO', clamp(22 * a.e, 15, 32), '#ffffff', '#fff1c9', MEL);
      });
      aneisL(g, AN, t);
      passoPt(PT, dt); desenharPt(g, PT, t);
      if (usaCut) cutin(g, P.W, P.H, by, bh, img, op.cutinRosto || ARTE.rostoCut, (t - tC0 - 150) / 90, (t - (tVi - 90)) / 90, t, lado, op.olhos || ARTE.olhos, 'NINGUÉM VAI CAIR.');
      if (titulo) faixa(g, P.W, C.x, fy, fw, fh, titulo, 'A DEUSA PRIMORDIAL', (t - tC0 + 50) / 180, (t - (FIM - 500)) / 220);
      if (tViva != null) {   // VIVA!
        const s = t - tViva, tam = clamp(Math.min(P.W, P.H) * 0.16, 54, 150), a = 1 - ease(clamp((s - 900) / 300));
        if (a > 0) { g.globalAlpha = a; textoM(g, 'VIVA!', P.W / 2, clamp(C.y + rz.height * 0.05, tam, P.H - tam), tam * Math.max(0.2, s < 120 ? lerp(2.2, 0.95, easeOut(s / 120)) : lerp(0.95, 1, clamp((s - 120) / 300))), -0.08, '#ffffff', '#fff1c9', OURO); g.globalAlpha = 1; }
      }
    }
    function limpar() { devolve(sZ); zed.style.opacity = op0; }
    return rodar(FIM, ev, desenhar, limpar, calmo, op);
  }

  /* VIVA: um aliado ia ser eliminado e ela não deixa */
  function viva(zed, aliado, op, calmo) {
    const rz = caixaTela(zed), e = escDe(rz), ra = caixaTela(aliado), CA = centro(ra), ea = escDe(ra), W = global.innerWidth, H = global.innerHeight, som = sonoriza(op), S = pontoArte(zed, op.estrela || ARTE.estrela), CZ = centro(rz);
    const de = op.de || null, rd = de ? caixaTela(de) : null, CD = rd ? centro(rd) : null, EC = centro(aliado.getBoundingClientRect());
    const ux0 = CD ? CA.x - CD.x : 1, uy0 = CD ? CA.y - CD.y : 0.4, ul = Math.hypot(ux0, uy0) || 1, ux = ux0 / ul, uy = uy0 / ul, lado = ux >= 0 ? 1 : -1;
    const tG = de ? 320 : 160, tF = tG + 520, tS = tF + 280, FIM = tS + 1550;
    const R = rachaduras(ra, 5), PT = [], AN = [];
    const sZ = guarda(zed), sA = guarda(aliado), sD = de ? guarda(de) : null, fZ = filtroBase(zed), fA = filtroBase(aliado), fD = de ? filtroBase(de) : '';
    let tGolpe = null, tSalva = null;
    const titulo = op.titulo === false ? null : (op.titulo === true ? 'VIVA' : String(op.titulo));
    const fh = clamp(Math.min(W, H) * 0.08, 38, 60), fw = Math.min(W - 24, fh * 8.4), fy = clamp(Math.min(ra.top, rz.top, rd ? rd.top : 1e9) - fh * 0.9, fh * 0.75 + 6, H - fh);
    const extraGolpe = (g, tinta) => { g.save(); g.strokeStyle = tinta; g.lineCap = 'round'; g.lineWidth = 20 * ea; g.beginPath(); g.moveTo(CA.x - ra.width * 0.6, CA.y - ra.height * 0.4); g.lineTo(CA.x + ra.width * 0.6, CA.y + ra.height * 0.4); g.stroke(); g.restore(); };
    const extraSalva = (g, tinta) => { g.save(); g.translate(CA.x, CA.y); caminhoCoracao(g, ra.width * 0.5); g.restore(); g.fillStyle = tinta; g.fill(); };
    const ev = [
      { t: tG, fn: function (P) {
        tGolpe = P.t; som('golpe'); P.hit(90); P.impacto([['neg', 40]], CA.x, CA.y, extraGolpe); P.lento(520, 0.35, 90); P.tremor = 9;
        for (let k = 0; k < 12; k++) { const an = rnd(0, PI2), vv = rnd(200, 520) * ea; pt(PT, { f: 'tinta', x: CA.x, y: CA.y, vx: Math.cos(an) * vv, vy: Math.sin(an) * vv, atr: 2, s: rnd(8, 16) * ea, rot: an, vr: rnd(-6, 6), life: rnd(400, 700) }); }
        if (op.onGolpe) { try { op.onGolpe(aliado); } catch (x) { console.error(x); } }
      } },
      { t: tG + 140, fn: function () { som('quase'); } },
      { t: tF, fn: function () { som('fio'); } },
      { t: tS, fn: function (P) {
        tSalva = P.t; som('salva'); P.hit(110); P.impacto([['pos', 46], ['inv', 34]], CA.x, CA.y, extraSalva); P.tremor = 6;
        AN.push({ t0: P.t, x: CA.x, y: CA.y, r0: 16 * ea, r1: 200 * ea, w: 10 * ea, dur: 650 }, { t0: P.t + 120, x: CA.x, y: CA.y, r0: 16 * ea, r1: 150 * ea, w: 7 * ea, dur: 600 });
        bencao(PT, CA.x, CA.y, 44, 460 * ea, ea, 1500);
        for (let i = 0; i < 5; i++) { const a = rnd(0, PI2), d = rnd(0.7, 1.05) * ra.width; pt(PT, { f: 'flor', x: CA.x + Math.cos(a) * d, y: CA.y + Math.sin(a) * d * 0.8, vy: -8, s: rnd(12, 18) * ea, rot: rnd(0, 6), vr: rnd(-0.5, 0.5), life: rnd(1300, 1800) }); }
        if (op.onImpacto) { try { op.onImpacto(aliado); } catch (x) { console.error(x); } }
      } },
      { t: tS + 120, fn: function () { if (titulo) som('faixa'); } },
      { t: tS + 600, fn: function () { if (op.marcar !== false) ligarEstado(aliado, 'aliado', op).catch(function (x) { console.error(x); }); } }
    ];
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 450)) / 450));
      P.mono = ease(clamp((t - tG) / 250)) * (1 - ease(clamp((t - tS - 700) / 600)));
      /* quem ataca: recua e avança */
      if (de) { const u = clamp(t / tG), av = u < 0.55 ? -0.25 * ease(u / 0.55) : lerp(-0.25, 1, easeIn((u - 0.55) / 0.45)), volta = tGolpe != null ? 1 - ease(clamp((t - tGolpe) / 350)) : 1, d = Math.min(ul * 0.55, 160) * av * volta; de.style.translate = (ux * d).toFixed(1) + 'px ' + (uy * d).toFixed(1) + 'px'; de.style.filter = fD + 'contrast(1.2) brightness(' + (1 + 0.2 * Math.max(0, av) * volta).toFixed(2) + ')'; }
      /* o aliado: cai quase sem vida e depois se levanta */
      let tx = 0, ty = 0, rot = 0;
      if (tGolpe != null) {
        const d = ease(clamp((t - tGolpe) / 500)), r = tSalva != null ? ease(clamp((t - tSalva) / 450)) : 0, m = d * (1 - r), kb = forma(t - tGolpe, 20, 200) * (1 - r);
        tx = ux * 22 * ea * kb + (calmo ? 0 : rnd(-1.5, 1.5) * m * (tSalva == null ? 1 : 0)); ty = uy * 22 * ea * kb + 22 * ea * m; rot = lado * 9 * m;
        const fl = tSalva != null ? forma(t - tSalva, 10, 260) : 0;
        aliado.style.translate = tx.toFixed(1) + 'px ' + ty.toFixed(1) + 'px'; aliado.style.rotate = rot.toFixed(2) + 'deg';
        aliado.style.filter = fA + 'grayscale(' + m.toFixed(2) + ') brightness(' + (1 - 0.35 * m + 1.3 * fl).toFixed(2) + ')' + (tSalva != null ? ' drop-shadow(0 0 ' + (18 * forma(t - tSalva, 40, 700)).toFixed(1) + 'px rgba(255,215,110,.95))' : '');
        aliado.style.opacity = String(1 - 0.3 * m);
      }
      /* a Zédia: a estrela do VIVA acende e ela brilha */
      const gz = forma(t - tF + 200, 80, 700) + (tSalva != null ? forma(t - tSalva, 30, 500) : 0);
      zed.style.filter = fZ + 'drop-shadow(0 0 ' + (20 * gz).toFixed(1) + 'px rgba(255,215,110,' + clamp(0.95 * gz).toFixed(2) + ')) brightness(' + (1 + 0.15 * gz).toFixed(2) + ')';
      zed.style.scale = String(1 + 0.04 * forma(t - tF, 30, 250));
      sombra(g, P.W, P.H, 0.62 * ease(clamp((t - tG + 60) / 220)) * sai, [{ x: CA.x, y: CA.y, rx: ra.width * 0.95, ry: ra.height * 0.82 }, { x: CZ.x, y: CZ.y, rx: rz.width * 0.95, ry: rz.height * 0.82 }].concat(rd ? [{ x: CD.x, y: CD.y, rx: rd.width * 0.95, ry: rd.height * 0.82 }] : []));
      if (tSalva != null) raios(g, CA.x, -20, ra.bottom, ra.width * 1.2, forma(t - tSalva, 60, 900) * 1.4, t, 9);
      if (tGolpe != null && t - tGolpe < 220) {   // o corte de nanquim
        const s = t - tGolpe, k = clamp(s / 60), a = 1 - clamp((s - 120) / 100);
        g.save(); g.globalAlpha = a; g.lineCap = 'round'; const x0 = CA.x - ra.width * 0.6, y0 = CA.y - ra.height * 0.4, x1 = lerp(x0, CA.x + ra.width * 0.6, k), y1 = lerp(y0, CA.y + ra.height * 0.4, k);
        [[16 * ea, TINTA], [6 * ea, PAPEL]].forEach(function (q) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineWidth = q[0]; g.strokeStyle = q[1]; g.stroke(); }); g.restore();
      }
      /* rachaduras na carta, que viram ouro quando ela salva */
      g.save(); g.translate(EC.x + tx, EC.y + ty); g.rotate(rot * Math.PI / 180); g.translate(-EC.x, -EC.y);
      desenharRachas(g, R, tGolpe != null ? clamp((t - tGolpe) / 380) : 0, tSalva != null ? clamp((t - tSalva) / 300) : 0, 2.3 * ea, 1 - ease(clamp((t - tS - 1000) / 400)));
      g.restore();
      if (op.dano != null && tGolpe != null) { const q = (t - tGolpe) / 900; if (q > 0 && q < 1) { g.globalAlpha = q < 0.7 ? 1 : 1 - (q - 0.7) / 0.3; textoM(g, '−' + op.dano, clamp(CA.x + ra.width * 0.3, 60, P.W - 60), ra.top + ra.height * 0.25 - 40 * ea * easeOut(q), clamp(48 * ea, 28, 74) * Math.max(0.3, pop(q * 4)), 0.08, '#ffffff', '#d9d6cf', TINTA, null); g.globalAlpha = 1; } }
      if (tGolpe != null && tSalva == null && t - tGolpe > 220) { const tam = clamp(34 * ea, 22, 50); textoM(g, '...', CA.x - ra.width * 0.12 + tx, CA.y + ra.height * 0.1 + ty, tam, 0, '#ffffff', '#d9d6cf', TINTA); }
      /* o fio dourado sai da estrela dela até o aliado */
      if (t >= tF) {
        const u = clamp((t - tF) / (tS - tF)), D = { x: lerp(S.x, CA.x, easeOut(u)), y: lerp(S.y, CA.y, easeOut(u)) };
        fioDeOuro(g, S, D, t, 1 - ease(clamp((t - tS - 700) / 500)), 4 * e, 0.12);
        if (u < 1) { brilho(g, D.x, D.y, 26 * e, 0.9); faisca4(g, D.x, D.y, 9 * e, '#fff', t / 80); }
      }
      if (tSalva != null) {   // o coração ∞ aparece no aliado, a auréola desce e "VIVA!"
        const s = t - tSalva, u = clamp(s / 240), bt = forma(s - 550, 25, 140), sz = ra.width * 0.26 * pop(u) * (1 + 0.15 * bt);
        brilho(g, CA.x, CA.y, sz * 3.2, (1 - ease(clamp((s - 700) / 500))) * 0.9);
        coracaoInfinito(g, CA.x, CA.y, sz, Math.sin(t / 300) * 0.05, 1 - ease(clamp((s - 800) / 400)), 0);
        if (s > 150) { const v = clamp((s - 150) / 300), hrx = ra.width * 0.15; aureola(g, CA.x, lerp(ra.top - ra.height * 0.3, ra.top - ra.height * 0.04, easeOut(v)), hrx * pop(v), hrx * 0.26 * pop(v), clamp(v * 2) * (1 - ease(clamp((s - 1100) / 300))), ra.width * 0.013); }
        const tam = clamp(Math.min(P.W, P.H) * 0.12, 44, 110), a = 1 - ease(clamp((s - 950) / 300));
        if (s > 80 && a > 0) { const q = s - 80; g.globalAlpha = a; textoM(g, 'VIVA!', clamp(CA.x, medir(g, 'VIVA!', tam) * 0.55 + 10, P.W - medir(g, 'VIVA!', tam) * 0.55 - 10), clamp(ra.top + ra.height * 0.08, tam * 0.7, P.H - tam), tam * Math.max(0.2, q < 120 ? lerp(2, 0.95, easeOut(q / 120)) : 1), -0.08, '#ffffff', '#fff1c9', OURO); g.globalAlpha = 1; }
        carimbar(g, P, CA.x, ra.bottom + 16 * ea, s - 280, op.vida != null ? 'SALVO! · VIDA ' + op.vida : 'SALVO!', clamp(26 * ea, 17, 38), '#ffffff', '#fff1c9', MEL);
      }
      aneisL(g, AN, t);
      passoPt(PT, dt); desenharPt(g, PT, t);
      if (titulo && tSalva != null) faixa(g, P.W, (CA.x + CZ.x) / 2, fy, fw, fh, titulo, 'NENHUM ALIADO PODE SER ELIMINADO', (t - tSalva - 100) / 180, (t - (FIM - 450)) / 220);
    }
    function limpar() { devolve(sZ); devolve(sA); if (sD) devolve(sD); }
    return rodar(FIM, ev, desenhar, limpar, calmo, op);
  }

  /* IMUNE: tentaram eliminá-la na hora e a redoma de luz purifica o golpe */
  function imune(zed, fonte, op, calmo) {
    const rz = caixaTela(zed), C = centro(rz), e = escDe(rz), W = global.innerWidth, H = global.innerHeight, som = sonoriza(op), olhos = (op.olhos || ARTE.olhos).map(f => pontoArte(zed, f));
    const rf = fonte ? caixaTela(fonte) : null, O = rf ? centro(rf) : { x: C.x < W / 2 ? W + 60 : -60, y: C.y - rz.height * 0.2 }, dx = C.x - O.x, dy = C.y - O.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    const drx = rz.width * 0.74, dry = rz.height * 0.62, B = { x: C.x - ux * drx, y: C.y - uy * dry }, nome = op.nome ? String(op.nome).toUpperCase() : 'ELIMINAÇÃO INSTANTÂNEA';
    const tB = 620, FIM = tB + 1650, PT = [], AN = [], Hy = rz.top - rz.height * 0.05, Hrx = rz.width * 0.2;
    const sZ = guarda(zed), fZ = filtroBase(zed), sF = fonte ? guarda(fonte) : null, fF = fonte ? filtroBase(fonte) : '';
    let tBate = null;
    const extra = (g, tinta) => { g.save(); g.beginPath(); g.ellipse(C.x, C.y, drx, dry, 0, 0, PI2); g.lineWidth = 16 * e; g.strokeStyle = tinta; g.stroke(); g.fillStyle = tinta; estrelaDentada(g, B.x, B.y, 90 * e, 11, 0.3, 4, 0.4); g.fill(); g.restore(); };
    const ev = [
      { t: 0, fn: function () { som('morte'); } },
      { t: tB * 0.5, fn: function () { som('escudo'); } },
      { t: tB, fn: function (P) {
        tBate = P.t; som('purifica'); P.hit(100); P.impacto([['pos', 40], ['inv', 30]], B.x, B.y, extra); P.tremor = 6;
        AN.push({ t0: P.t, x: B.x, y: B.y, r0: 10 * e, r1: 160 * e, w: 9 * e, dur: 550 });
        bencao(PT, B.x, B.y, 30, 380 * e, e, 1200);
        for (let i = 0; i < 10; i++) { const a = Math.atan2(-uy, -ux) + rnd(-1.2, 1.2), v = rnd(220, 520) * e; pt(PT, { f: 'tinta', x: B.x, y: B.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 2.4, s: rnd(8, 14) * e, rot: a, vr: rnd(-6, 6), life: rnd(350, 600) }); }
        if (op.onImpacto) { try { op.onImpacto(); } catch (x) { console.error(x); } }
      } },
      { t: tB + 220, fn: function () { som('aureola'); } }
    ];
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 420)) / 420));
      P.mono = tBate != null ? 0.85 * (1 - ease(clamp((t - tBate - 900) / 500))) : 0.5 * clamp(t / 300);
      const gl = tBate != null ? forma(t - tBate, 20, 700) : 0;
      zed.style.filter = fZ + 'drop-shadow(0 0 ' + (24 * gl).toFixed(1) + 'px rgba(255,215,110,' + clamp(0.95 * gl).toFixed(2) + ')) brightness(' + (1 + 0.15 * gl).toFixed(2) + ')';
      zed.style.scale = String(1 + 0.04 * gl);
      if (fonte) { const dr = tBate != null ? forma(t - tBate, 60, 900) : 0, j = forma(t, 20, 200); fonte.style.filter = fF + 'grayscale(' + clamp(dr * 1.5).toFixed(2) + ') brightness(' + (1 + 0.3 * j - 0.25 * dr).toFixed(2) + ')'; fonte.style.translate = (-ux * 8 * j * e).toFixed(1) + 'px ' + (-uy * 8 * j * e).toFixed(1) + 'px'; }
      sombra(g, P.W, P.H, 0.55 * ease(clamp(t / 240)) * sai, [{ x: C.x, y: C.y, rx: rz.width * 0.95, ry: rz.height * 0.82 }].concat(rf ? [{ x: O.x, y: O.y, rx: rf.width * 0.95, ry: rf.height * 0.82 }] : []));
      /* a redoma de luz aparece em volta dela */
      const aD = clamp((t - tB * 0.45) / (tB * 0.4)) * (tBate != null ? 1 - ease(clamp((t - tBate - 700) / 500)) : 1);
      redoma(g, C.x, C.y, drx * (1 + (tBate != null ? 0.04 * forma(t - tBate, 15, 200) : 0)), dry, aD, tBate != null ? forma(t - tBate, 10, 260) : 0, e);
      if (tBate == null) {   // o sinal da morte voando até ela, com rastro de nanquim
        const u = clamp(t / tB), k = easeIn(u) * 0.55 + u * 0.45, x = lerp(O.x, B.x, k), y = lerp(O.y, B.y, k) - Math.sin(Math.PI * u) * 30 * e, r = (15 + 5 * u) * e;
        for (let i = 1; i <= 5; i++) { const uu = clamp(u - i * 0.045), kk = easeIn(uu) * 0.55 + uu * 0.45; g.save(); g.globalAlpha = 0.5 - i * 0.08; g.beginPath(); g.arc(lerp(O.x, B.x, kk), lerp(O.y, B.y, kk) - Math.sin(Math.PI * uu) * 30 * e, r * (1 - i * 0.12), 0, PI2); g.fillStyle = TINTA; g.fill(); g.restore(); }
        marcaMorte(g, x, y, r, Math.sin(t / 90) * 0.2, 1, t);
        const tam = clamp(20 * e, 14, 30); textoM(g, nome, clamp(x, medir(g, nome, tam) / 2 + 10, P.W - medir(g, nome, tam) / 2 - 10), y - r * 1.6 - tam * 0.6, tam, -0.05, '#ffffff', '#d9d6cf', TINTA);
      } else {
        const s = t - tBate;
        if (s < 320) { const k = 1 - s / 320; marcaMorte(g, B.x, B.y, 20 * e * (1 + s / 300), 0, k * k, t); brilho(g, B.x, B.y, 90 * e, k); g.save(); g.fillStyle = FLOR; estrelaDentada(g, B.x, B.y, 70 * e * (0.4 + 0.8 * clamp(s / 120)), 10, s / 300, 21, 0.45); g.globalAlpha = k; g.lineJoin = 'round'; g.lineWidth = 4 * e; g.strokeStyle = TINTA; g.stroke(); g.fill(); g.restore(); }   // o sinal vira luz
        olhar(g, olhos, 10 * e, 0.3 + gl, t);
        aureola(g, C.x, Hy, Hrx * (1 + 0.25 * gl), Hrx * 0.26 * (1 + 0.25 * gl), clamp(gl * 1.5) * sai, rz.width * 0.016);
        const tam = clamp(Math.min(P.W, P.H) * 0.12, 44, 110), a = 1 - ease(clamp((s - 950) / 300)), mw = medir(g, 'IMUNE!', tam) * 0.55 + 10, x = clamp(C.x, mw, P.W - mw), y = clamp(rz.top - tam * 0.1, tam, P.H - tam * 1.6);
        if (s > 120 && a > 0) { const q = s - 120; g.globalAlpha = a; textoM(g, 'IMUNE!', x, y, tam * Math.max(0.2, q < 120 ? lerp(2, 0.95, easeOut(q / 120)) : 1), -0.08, '#ffffff', '#fff1c9', OURO); textoM(g, nome + ' ANULADA', x, y + tam * 0.72, tam * 0.22, -0.08, '#ffffff', '#d9d6cf', TINTA); g.globalAlpha = 1; }
        if (fonte && s > 200) carimbar(g, P, O.x, rf.bottom + 14 * escDe(rf), s - 200, 'SEM EFEITO', clamp(24 * escDe(rf), 16, 36), '#ffffff', '#d9d6cf', TINTA);
      }
      aneisL(g, AN, t);
      passoPt(PT, dt); desenharPt(g, PT, t);
    }
    function limpar() { devolve(sZ); if (sF) devolve(sF); }
    return rodar(FIM, ev, desenhar, limpar, calmo, op);
  }

  /* DERROTA: o coração dela se parte, a auréola quebra e os aliados perdem a proteção */
  function derrota(zed, op, calmo) {
    const rz = caixaTela(zed), C = centro(rz), e = escDe(rz), som = sonoriza(op), FIM = 2700, PT = [], sZ = guarda(zed), fZ = filtroBase(zed), op0 = zed.style.opacity, Hy = rz.top - rz.height * 0.05, Hrx = rz.width * 0.2;
    const AL = Array.from(protegidos).filter(el => el !== zed && el.isConnected).map(function (el) { const r = caixaTela(el); return { el: el, r: r, c: centro(r), e: escDe(r) }; });
    const tQ = 750, tF = 1000;
    let tQuebra = null, petAcc = 0;
    const extra = (g, tinta) => { g.save(); g.translate(C.x, C.y - rz.height * 0.08); caminhoCoracao(g, rz.width * 0.4); g.restore(); g.fillStyle = tinta; g.fill(); };
    const ev = [
      { t: 0, fn: function () { som('golpe'); } },
      { t: 300, fn: function () { som('bate', 0); } },
      { t: tQ, fn: function (P) {
        tQuebra = P.t; som('quebra'); P.hit(110); P.impacto([['neg', 44]], C.x, C.y, extra); P.tremor = 7;
        desligarEstado(zed);
        for (let i = 0; i < 14; i++) { const a = rnd(0, PI2), v = rnd(120, 340) * e; pt(PT, { f: 'caco', x: C.x + Math.cos(a) * Hrx, y: Hy + Math.sin(a) * Hrx * 0.26, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5 - 60, ay: 700 * e, atr: 0.8, s: rnd(5, 9) * e, rot: rnd(0, 6), vr: rnd(-10, 10), life: rnd(800, 1200), cor: OURO }); }   // a auréola se estilhaça
        AL.forEach(function (a) { desligarEstado(a.el); for (let i = 0; i < 6; i++) { const an = rnd(0, PI2), v = rnd(80, 200) * a.e; pt(PT, { f: 'caco', x: a.c.x, y: a.r.top - a.r.height * 0.04, vx: Math.cos(an) * v, vy: Math.sin(an) * v * 0.5, ay: 600 * a.e, atr: 0.8, s: rnd(4, 7) * a.e, rot: rnd(0, 6), vr: rnd(-10, 10), life: rnd(700, 1000), cor: OURO }); } });
        if (op.onImpacto) { try { op.onImpacto(); } catch (x) { console.error(x); } }
      } },
      { t: tQ + 350, fn: function () { som('some'); } }
    ];
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt;
      P.mono = ease(clamp(t / 300)) * (1 - ease(clamp((t - 2100) / 600)));
      const q = clamp(t / tQ), some = clamp((t - tF) / 1000);
      zed.style.translate = (calmo || tQuebra != null ? 0 : rnd(-2.5, 2.5) * q).toFixed(1) + 'px ' + (14 * e * ease(some)).toFixed(1) + 'px';
      zed.style.filter = fZ + 'grayscale(' + clamp(q * 1.2).toFixed(2) + ') brightness(' + (1 - 0.5 * some).toFixed(2) + ')';
      zed.style.opacity = String(1 - ease(some));
      if (tQuebra == null) aureola(g, C.x, Hy, Hrx, Hrx * 0.26, Math.random() < 0.15 * q ? 0.2 : 0.9, rz.width * 0.016);   // a auréola falhando
      const s = rz.width * 0.26 * (pop(clamp(t / 260)) * (1 + 0.1 * forma(t - 300, 25, 140)));
      coracaoInfinito(g, C.x, C.y - rz.height * 0.08, s, 0, tQuebra == null ? clamp(t / 200) : 1 - ease(clamp((t - tQuebra - 600) / 500)), tQuebra != null ? clamp((t - tQuebra) / 800) : 0);
      if (tQuebra != null) { petAcc += dt * 10; while (petAcc >= 1) { petAcc -= 1; pt(PT, { f: 'petala', x: C.x + rnd(-0.7, 0.7) * rz.width, y: rz.top - rz.height * 0.1, vx: rnd(-14, 14), vy: rnd(30, 60) * e, ay: 8, atr: 0.3, s: rnd(5, 9) * e, rot: rnd(0, 6), vr: rnd(-2, 2), life: rnd(1500, 2200) }); } }
      passoPt(PT, dt); desenharPt(g, PT, t);
      if (tQuebra != null) {
        const s2 = t - tQuebra - 200;
        carimbar(g, P, C.x, rz.bottom + 18 * e, s2, 'CORAÇÃO PARTIDO', clamp(26 * e, 18, 40), '#ffffff', '#d9d6cf', TINTA);
        AL.forEach(function (a) { carimbar(g, P, a.c.x, a.r.bottom + 14 * a.e, s2 - 200, 'SEM PROTEÇÃO', clamp(20 * a.e, 14, 30), '#ffffff', '#d9d6cf', TINTA); });
      }
    }
    function limpar() { devolve(sZ); zed.style.opacity = op.restaurar ? op0 : '0'; if (op.restaurar) desligarEstado(zed, true); }
    return rodar(FIM, ev, desenhar, limpar, calmo, op);
  }

  /* ═════════ API ═════════ */
  function opcoes(op) { return Object.assign({ som: true, volume: 0.8, titulo: true, cutin: true }, op); }
  const calmoDe = op => op.calmo != null ? !!op.calmo : calmoSistema;
  const fimDe = op => function () { if (op.onFim) { try { op.onFim(); } catch (e) { console.error(e); } } };
  const Zd = Efeitos.zedia = {};
  Zd.regra = { protegeAliados: true, imuneEliminacaoInstantanea: true, ataque: null };
  Zd.invocar = Zd.entrar = function (zed, op) { op = opcoes(op); return invocar(zed, op, calmoDe(op)).then(fimDe(op)); };
  Zd.viva = function (zed, aliado, op) { op = opcoes(op); return viva(zed, aliado, op, calmoDe(op)).then(fimDe(op)); };
  Zd.imune = function (zed, fonte, op) { op = opcoes(op); return imune(zed, fonte, op, calmoDe(op)).then(fimDe(op)); };
  Zd.derrota = function (zed, op) { op = opcoes(op); return derrota(zed, op, calmoDe(op)).then(fimDe(op)); };
  Zd.aura = function (zed, ligar, op) { if (ligar === false) { desligarEstado(zed); return Promise.resolve(); } return ligarEstado(zed, 'zedia', opcoes(op)).then(function () {}); };
  Zd.proteger = function (aliado, ligar, op) { if (ligar === false) { desligarEstado(aliado); return Promise.resolve(); } return ligarEstado(aliado, 'aliado', opcoes(op)).then(function () {}); };
  Zd.protegido = function (carta) { const E = estados.get(carta); return !!(E && E.tipo === 'aliado' && !E.saindo); };
  Zd.remover = function (carta) { const E = estados.get(carta); if (E && E.tipo === 'zedia') Array.from(protegidos).forEach(function (el) { desligarEstado(el, true); }); desligarEstado(carta, true); };
})(window);
