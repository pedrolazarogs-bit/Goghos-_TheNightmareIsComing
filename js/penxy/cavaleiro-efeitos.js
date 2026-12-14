/*!
 * Efeitos do CAVALEIRO no modo ULTRA (JS puro, sem áudio externo: tudo em canvas e Web Audio)
 *   Gastando 1 Fragmento Primordial, o Cavaleiro quebra a própria armadura: perde a redução de 70% de dano, mas a vida sobe
 *   70% (720 → 1220). Mangá em preto e branco, como a arte da carta ULTRA: o fragmento entra na carta, as rachaduras de
 *   nanquim vazam luz, a carta antiga estoura em cacos de aço, o escudo dos 70% se parte, o coração bate e a vida sobe.
 *   O ataque é a Scalibur (a espada-obelisco preta com o fio branco e a linha vermelha) descendo de cima sobre o alvo.
 *
 *   Modo ULTRA .... Efeitos.cavaleiro.ultra(cavaleiro, { imagem, fragmento })     o fragmento entra, a armadura racha e estoura, a vida sobe
 *   Scalibur ...... Efeitos.cavaleiro.ataque(cavaleiro, alvo, { dano: 100 })      o salto e a espada descendo sobre o alvo
 *   Golpe ......... Efeitos.cavaleiro.golpe(cavaleiro, atacante, { dano })         sem armadura: o escudo fantasma quebra e o dano passa inteiro
 *   Estado ........ Efeitos.cavaleiro.aura(carta, true | false) · Efeitos.cavaleiro.emUltra(carta) → true/false
 *   Regras ........ Efeitos.cavaleiro.regra = { fragmentos: 1, reducaoNormal: 0.7, reducaoUltra: 0, bonusVida: 0.7, vidaNormal: 720, vidaUltra: 1220, atk: 100 }
 *
 *   await Efeitos.cavaleiro.ultra(cav, { imagem: 'img/cavaleiro-ultra.png', fragmento: cartaDoFragmento });   // a arte troca no estouro
 *   await Efeitos.cavaleiro.ataque(cav, inimigo, { onImpacto: () => aplicarDano(inimigo, 100) });
 *   await Efeitos.cavaleiro.golpe(cav, inimigo, { dano: 150, onImpacto: r => aplicarDano(cav, r.sofrido) });   // r.sofrido = 150
 *
 * Opções gerais: som (true) · volume (0.8) · titulo (true, false ou um texto seu) · cutin (true: close da arte ULTRA) · calmo
 *   (true/false; sem isso segue prefers-reduced-motion) · onImpacto() · onFim().
 * ultra: imagem (endereço da arte ULTRA; troca o <img> da carta no estouro) · fragmento (o elemento da carta de Fragmento; ele voa
 *   e some) · consumir (true: o fragmento fica escondido no fim) · vidaAntes (720) · vida (1220) · reducao (70) · aura (true)
 *   · onTroca() (no estouro, se você mesmo for trocar a arte). Retorna Promise<{ vidaAntes, vida, reducao: 0 }>.
 * ataque: dano (100; null esconde) · onImpacto({ dano }). golpe: dano (100) · onImpacto({ dano, bloqueado: 0, sofrido }).
 * A aura fica dentro do elemento da carta: ele deve conter um <img> com a arte e não ter overflow:hidden.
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
  const TINTA = '#0a0a10', PAPEL = '#fefbeb';
  const VERMELHO = '#e8224a', CREME = '#fff3c4', ACO = '#c2c4cc', ACO2 = '#7587a8', OURO = '#f6d27a', LINHA = '#fd4966';
  const ARCO = ['#c9b4ff', '#ffb3d1', '#ffd6a8', '#c8f7a8', '#a8e6ff'];   // o arco-íris pastel dos Fragmentos Primordiais
  const ARCO_RGB = ['201,180,255', '255,179,209', '255,214,168', '200,247,168', '168,230,255'];
  const LUZ = '255,248,222', DOURADO = '246,210,122', RUBI = '232,34,74';
  const ARTE = { racha: { x: 0.64, y: 0.33 }, espada: { x: 0.34, y: 0.4 }, escudo: { x: 0.214, y: 0.436 }, vida: { x: 0.37, y: 0.701 } };   // pontos na carta (frações da moldura)
  const CORTE = { x: 0.26, y: 0.17, w: 0.74, h: 0.31 };   // o pedaço da arte do cut-in (o capacete partido e o cabelo)
  const ESTRELA_F = { c: { x: 0.487, y: 0.39 }, w: 0.728 };   // a estrela branca da carta de Fragmento (centro e largura, em frações da carta)
  const ESTRELA_PTS = [[0.851, 0.202], [0.657, 0.279], [0.447, 0.239], [0.587, 0.412], [0.123, 0.579], [0.532, 0.499], [0.557, 0.567], [0.642, 0.497], [0.839, 0.456], [0.749, 0.38]];
  const ESTRELA_TRI = [[0.233, 0.475], [0.357, 0.358], [0.454, 0.409]];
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
    const img = card.querySelector('img'), r = (img || card).getBoundingClientRect(), bb = caixaArte(img);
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
  let RET = null;
  function sombra(g, W, H, a, buracos) {   // penumbra com retícula de mangá, deixando "holofotes" nas cartas
    if (a <= 0.01) return;
    if (!RET) { const p = tela(7, 7), q = p.getContext('2d'); q.fillStyle = '#000'; q.beginPath(); q.arc(3.5, 3.5, 1.9, 0, PI2); q.fill(); RET = p; }
    g.save(); g.globalAlpha = a * 0.6; g.fillStyle = '#100e14'; g.fillRect(0, 0, W, H);
    g.globalAlpha = a * 0.75; g.fillStyle = g.createPattern(RET, 'repeat'); g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1;
    for (const b of buracos) { g.save(); g.translate(b.x, b.y); g.scale(b.rx, b.ry); const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.7, 'rgba(0,0,0,1)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore(); }
    g.restore();
  }
  function vinheta(g, W, H, a, cor) {
    if (a <= 0.01) return;
    const R = Math.hypot(W, H) / 2, gr = g.createRadialGradient(W / 2, H / 2, R * 0.45, W / 2, H / 2, R * 1.05), c = cor || '40,36,52';
    gr.addColorStop(0, 'rgba(' + c + ',0)'); gr.addColorStop(0.7, 'rgba(' + c + ',' + (0.28 * a).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(6,6,10,' + (0.75 * a).toFixed(3) + ')');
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
  function kira(g, x, y, r, a, rot, cor) {   // brilho de estrela (a ponta da espada)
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

  function raiosLuz(g, x, y, R, n, rot, a, seed) {   // raios de luz saindo das rachaduras
    if (a <= 0.01 || R < 2) return;
    const S = sr(seed); g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const an = rot + i * PI2 / n + S() * 0.3, w = 0.025 + S() * 0.05, rr = R * (0.6 + S() * 0.6), gr = g.createLinearGradient(x, y, x + Math.cos(an) * rr, y + Math.sin(an) * rr);
      gr.addColorStop(0, 'rgba(' + LUZ + ',' + (0.75 * a).toFixed(3) + ')'); gr.addColorStop(0.5, 'rgba(' + ARCO_RGB[i % 5] + ',' + (0.35 * a).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + ARCO_RGB[i % 5] + ',0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(an - w) * rr, y + Math.sin(an - w) * rr); g.lineTo(x + Math.cos(an + w) * rr, y + Math.sin(an + w) * rr); g.closePath(); g.fill();
    }
    g.restore();
  }

  /* ═════════ O FRAGMENTO PRIMORDIAL ═════════ */
  function estrelaPrimordial(g, cx, cy, S, rot) {   // a estrela-raio dos Fragmentos Primordiais (só monta o caminho)
    const k = S / ESTRELA_F.w, P = p => { const x = (p[0] - ESTRELA_F.c.x) * k, y = (p[1] - ESTRELA_F.c.y) * k; return [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]; };
    g.beginPath(); ESTRELA_PTS.forEach((p, i) => { const q = P(p); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath();
    ESTRELA_TRI.forEach((p, i) => { const q = P(p); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath();
  }
  function fragmentoCarta(g, x, y, w, rot, img, brilhoF, t) {   // a carta de Fragmento Primordial voando (usa a imagem dela, se tiver)
    const h = w * 1576 / 1002;
    g.save(); g.translate(x, y); g.rotate(rot);
    if (brilhoF > 0.01) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(brilhoF); g.shadowBlur = w * 0.35; ARCO.forEach((c, i) => { g.shadowColor = c; g.strokeStyle = c; g.lineWidth = 3; g.strokeRect(-w / 2 - 2 - i, -h / 2 - 2 - i, w + 4 + i * 2, h + 4 + i * 2); }); g.restore(); }
    let ok = false;
    if (img && img.naturalWidth) { try { g.drawImage(img, -w / 2, -h / 2, w, h); ok = true; } catch (e) { ok = false; } }
    if (!ok) {
      const r = w * 0.06; g.beginPath(); g.moveTo(-w / 2 + r, -h / 2); g.arcTo(w / 2, -h / 2, w / 2, h / 2, r); g.arcTo(w / 2, h / 2, -w / 2, h / 2, r); g.arcTo(-w / 2, h / 2, -w / 2, -h / 2, r); g.arcTo(-w / 2, -h / 2, w / 2, -h / 2, r); g.closePath(); g.fillStyle = '#000'; g.fill();
      g.fillStyle = '#fff'; estrelaPrimordial(g, 0, -h * (0.5 - ESTRELA_F.c.y), w * ESTRELA_F.w, 0); g.fill();
      textoM(g, '×1', 0, h * 0.36, w * 0.2, -0.02, '#ffffff', ARCO[3], '#333333', '#000000');
    }
    if (brilhoF > 0.01) {   // reflexo holográfico passando
      g.save(); g.beginPath(); g.rect(-w / 2, -h / 2, w, h); g.clip(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5 * clamp(brilhoF);
      const fx = ((t / 700) % 1.6 - 0.3) * w * 2 - w, gr = g.createLinearGradient(fx - w * 0.5, -h / 2, fx + w * 0.5, h / 2);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); ARCO.forEach((c, i) => gr.addColorStop(0.3 + i * 0.1, c)); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-w / 2, -h / 2, w, h); g.restore();
    }
    g.restore();
  }

  /* ═════════ A ARMADURA: RACHADURAS, CACOS E O ESCUDO DOS 70% ═════════ */
  function teia(O, rc, seed) {   // a teia de rachaduras saindo de O (em coordenadas de tela): segmentos para desenhar e os cacos (polígonos)
    const R = sr(seed), n = 11, H = rc.height, an0 = R() * PI2, AN = [0.1, 0.23, 0.4, 0.64, 1.2], raios = [];
    for (let i = 0; i < n; i++) raios.push(an0 + (i + (R() - 0.5) * 0.5) * PI2 / n);
    const V = AN.map(function (r) { return raios.map(function (a) { const rr = r * H * (0.84 + R() * 0.32); return [O.x + Math.cos(a) * rr, O.y + Math.sin(a) * rr]; }); });
    const dist = p => Math.hypot(p[0] - O.x, p[1] - O.y);
    const quebra = function (a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, j = Math.min(l * 0.12, H * 0.018); return [a, [a[0] + dx * 0.33 + nx * (R() - 0.5) * 2 * j, a[1] + dy * 0.33 + ny * (R() - 0.5) * 2 * j], [a[0] + dx * 0.66 + nx * (R() - 0.5) * 2 * j, a[1] + dy * 0.66 + ny * (R() - 0.5) * 2 * j], b]; };
    const segs = [], cacos = [], O2 = [O.x, O.y];
    for (let j = 0; j < AN.length; j++) for (let i = 0; i < n; i++) {
      const i2 = (i + 1) % n, a = j ? V[j - 1][i] : O2, b = V[j][i], c = V[j][i2];
      segs.push({ p: quebra(a, b), da: dist(a), db: dist(b) });
      if (j < AN.length - 1 && (j === 0 || R() > 0.32)) segs.push({ p: quebra(b, c), da: Math.min(dist(b), dist(c)), db: Math.max(dist(b), dist(c)) + H * 0.05 });
      cacos.push(j ? [V[j - 1][i], V[j - 1][i2], c, b] : [O2, b, c]);
    }
    const dentro = p => p[0] > rc.left - 2 && p[0] < rc.right + 2 && p[1] > rc.top - 2 && p[1] < rc.bottom + 2;
    return { segs: segs, cacos: cacos.filter(function (pg) { let cx = 0, cy = 0; pg.forEach(function (p) { cx += p[0]; cy += p[1]; }); return dentro([cx / pg.length, cy / pg.length]) || pg.some(dentro); }) };
  }
  function desenhaTeia(g, segs, front, a, lw) {   // as rachaduras avançando: brilho dourado, nanquim e um fio de luz no meio
    if (a <= 0.01 || front <= 0) return;
    const passa = function (s) {
      const u = clamp((front - s.da) / Math.max(8, s.db - s.da)); if (u <= 0) return false;
      const n = s.p.length - 1, m = u * n; g.beginPath(); g.moveTo(s.p[0][0], s.p[0][1]);
      for (let k = 1; k <= n; k++) { if (k <= m) g.lineTo(s.p[k][0], s.p[k][1]); else { const f = m - (k - 1); if (f > 0) g.lineTo(lerp(s.p[k - 1][0], s.p[k][0], f), lerp(s.p[k - 1][1], s.p[k][1], f)); break; } }
      return true;
    };
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(' + DOURADO + ',' + (0.38 * a).toFixed(3) + ')'; g.lineWidth = lw * 2.6; segs.forEach(function (s) { if (passa(s)) g.stroke(); });
    g.globalCompositeOperation = 'source-over'; g.strokeStyle = TINTA; g.lineWidth = lw * 1.7; segs.forEach(function (s) { if (passa(s)) g.stroke(); });
    g.strokeStyle = '#fffbe8'; g.lineWidth = lw * 0.42; segs.forEach(function (s) { if (passa(s)) g.stroke(); });
    g.restore();
  }
  function cortaCacos(pgs, fonte, rI, rc, dpr, O, e) {   // recorta a carta antiga nos cacos da teia: frente com a arte, verso de aço hachurado
    const out = [];
    pgs.forEach(function (pg) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; pg.forEach(function (p) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); });
      x0 = Math.max(x0, rI.left); y0 = Math.max(y0, rI.top); x1 = Math.min(x1, rI.right); y1 = Math.min(y1, rI.bottom);
      const w = x1 - x0, h = y1 - y0; if (w < 3 || h < 3) return;
      const f = tela(w * dpr, h * dpr), b = tela(w * dpr, h * dpr), gf = f.getContext('2d'), gb = b.getContext('2d');
      const cam = q => { q.beginPath(); pg.forEach(function (p, i) { i ? q.lineTo(p[0], p[1]) : q.moveTo(p[0], p[1]); }); q.closePath(); };
      [gf, gb].forEach(function (q) { q.setTransform(dpr, 0, 0, dpr, -x0 * dpr, -y0 * dpr); q.save(); cam(q); q.clip(); q.drawImage(fonte, rI.left, rI.top, rI.width, rI.height); q.restore(); });
      let cheio = 0;
      try { const d = gf.getImageData(0, 0, f.width, f.height).data, passo = Math.max(4, ((d.length / 4 / 300) | 0) * 4); for (let k = 3; k < d.length; k += passo) if (d[k] > 80) cheio++; } catch (x) { cheio = 99; }
      if (cheio < 5) return;
      gf.globalCompositeOperation = 'source-atop'; cam(gf); gf.lineJoin = 'round'; gf.lineWidth = 4; gf.strokeStyle = TINTA; gf.stroke();
      gb.globalCompositeOperation = 'source-in'; const gr = gb.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, '#eceef4'); gr.addColorStop(0.5, ACO); gr.addColorStop(1, ACO2); gb.fillStyle = gr; gb.fillRect(x0, y0, w, h);
      gb.globalCompositeOperation = 'source-atop'; gb.strokeStyle = 'rgba(10,10,16,.35)'; gb.lineWidth = 1.2;
      for (let k = -6; k < 14; k++) { gb.beginPath(); gb.moveTo(x0 + k * 6, y0); gb.lineTo(x0 + k * 6 + h * 0.6, y1); gb.stroke(); }   // hachura de mangá no aço
      cam(gb); gb.lineWidth = 4; gb.strokeStyle = TINTA; gb.stroke();
      const cx = x0 + w / 2, cy = y0 + h / 2, dx = cx - O.x, dy = cy - O.y, dl = Math.hypot(dx, dy) || 1, sp = rnd(160, 400) * e * (0.7 + dl / rc.height * 1.4);
      out.push({ f: f, b: b, w: w, h: h, x: cx, y: cy, vx: dx / dl * sp, vy: dy / dl * sp - rnd(80, 260) * e, rot: 0, vr: rnd(-4.5, 4.5), fl: 0, vf: rnd(2, 7) * (Math.random() < 0.5 ? -1 : 1), kz: Math.random() < 0.3 ? rnd(0.25, 0.7) : rnd(-0.25, 0.05), vida: rnd(650, 1050) });
    });
    return out;
  }
  function passoCacos(C, dt, e) { C.forEach(function (c) { c.x += c.vx * dt; c.vy += 1500 * e * dt; c.y += c.vy * dt; c.rot += c.vr * dt; c.fl += c.vf * dt; }); }
  function desenhaCacos(g, C, s) {   // os cacos girando (alguns viram e mostram o verso de aço; alguns voam para a "câmera")
    if (s < 0) return;
    C.forEach(function (c) {
      const a = 1 - ease(clamp((s - c.vida) / 280)); if (a <= 0.01) return;
      const fx = Math.cos(c.fl), k = 1 + c.kz * clamp(s / 900), sx = Math.abs(fx) < 0.05 ? (fx < 0 ? -0.05 : 0.05) : fx;
      g.save(); g.globalAlpha = a; g.translate(c.x, c.y); g.rotate(c.rot); g.scale(k * sx, k); g.drawImage(fx >= 0 ? c.f : c.b, -c.w / 2, -c.h / 2, c.w, c.h); g.restore();
    });
  }
  function escudoCam(g, s) {   // o escudo do selo de armadura (caixa 200 × 240, centrado)
    const k = s / 200, P = (x, y) => [(x - 100) * k, (y - 120) * k];
    g.beginPath(); let p = P(100, 8); g.moveTo(p[0], p[1]); p = P(184, 41); g.lineTo(p[0], p[1]);
    let a = P(184, 120), b = P(158, 188); p = P(100, 232); g.bezierCurveTo(a[0], a[1], b[0], b[1], p[0], p[1]);
    a = P(42, 188); b = P(16, 120); p = P(16, 41); g.bezierCurveTo(a[0], a[1], b[0], b[1], p[0], p[1]); g.closePath();
  }
  const ZIG = [[100, -12], [90, 52], [112, 98], [87, 142], [110, 188], [100, 252]];
  function escudo(g, x, y, s, rot, a, txt, racha, metade, fantasma) {   // o escudo de aço dos 70% (metade = ±1 desenha só um lado da racha)
    if (a <= 0.01 || s < 4) return;
    const k = s / 200, Z = ZIG.map(p => [(p[0] - 100) * k, (p[1] - 120) * k]);
    g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.rotate(rot || 0); g.lineJoin = 'round'; g.lineCap = 'round';
    if (metade) { g.beginPath(); Z.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.lineTo(metade * s, s * 0.7); g.lineTo(metade * s, -s * 0.7); g.closePath(); g.clip(); }
    if (fantasma) g.setLineDash([s * 0.07, s * 0.05]);
    escudoCam(g, s); g.lineWidth = Math.max(3, s * 0.08); g.strokeStyle = fantasma ? OURO : TINTA; g.stroke(); g.setLineDash([]);
    escudoCam(g, s); const gr = g.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2); gr.addColorStop(0, fantasma ? 'rgba(236,238,244,.28)' : '#f2f3f7'); gr.addColorStop(0.5, fantasma ? 'rgba(194,196,204,.22)' : ACO); gr.addColorStop(1, fantasma ? 'rgba(117,135,168,.3)' : ACO2); g.fillStyle = gr; g.fill();
    g.save(); g.scale(0.76, 0.78); g.translate(0, -s * 0.02); escudoCam(g, s); g.restore(); g.lineWidth = Math.max(2, s * 0.05); g.strokeStyle = fantasma ? 'rgba(246,210,122,.6)' : OURO; g.stroke();
    if (!fantasma) { g.save(); escudoCam(g, s); g.clip(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(-s * 0.5, -s * 0.6); g.lineTo(-s * 0.1, -s * 0.6); g.lineTo(-s * 0.45, s * 0.2); g.lineTo(-s * 0.6, s * 0.1); g.closePath(); g.fill(); g.restore(); }
    if (txt) textoM(g, txt, 0, s * 0.04, s * 0.3, 0, '#ffffff', fantasma ? '#f6e7bd' : '#e3e5ec', TINTA);
    if (racha > 0) {
      const m = clamp(racha) * (Z.length - 1); g.beginPath(); g.moveTo(Z[0][0], Z[0][1]);
      for (let i = 1; i < Z.length; i++) { if (i <= m) g.lineTo(Z[i][0], Z[i][1]); else { const f = m - (i - 1); if (f > 0) g.lineTo(lerp(Z[i - 1][0], Z[i][0], f), lerp(Z[i - 1][1], Z[i][1], f)); break; } }
      g.lineWidth = Math.max(3, s * 0.06); g.strokeStyle = '#ffffff'; g.stroke(); g.lineWidth = Math.max(1.5, s * 0.03); g.strokeStyle = TINTA; g.stroke();
    }
    g.restore();
  }

  /* ═════════ A SCALIBUR ═════════ */
  function espada(g, x, y, L, ang, a, brilhoE, t) {   // a espada-obelisco preta: fio branco, linha vermelha, guarda de aço com a gema holográfica
    if (a <= 0.01 || L < 6) return;
    const w = L * 0.11, lw = Math.max(2, L * 0.016), b0 = L * 0.04, ponta = L * 0.86;
    g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.rotate(ang); g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); g.rect(-L * 0.2, -w * 0.22, L * 0.2, w * 0.44); g.fillStyle = '#2a2530'; g.fill(); g.lineWidth = lw; g.strokeStyle = TINTA; g.stroke();   // cabo
    g.strokeStyle = '#8a8296'; g.lineWidth = lw * 0.5; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(-L * 0.05 * i, -w * 0.2); g.lineTo(-L * 0.05 * i + L * 0.02, w * 0.2); g.stroke(); }
    g.beginPath(); g.arc(-L * 0.215, 0, w * 0.3, 0, PI2); g.fillStyle = OURO; g.fill(); g.lineWidth = lw; g.strokeStyle = TINTA; g.stroke();   // pomo
    const lam = () => { g.beginPath(); g.moveTo(b0, -w / 2); g.lineTo(ponta, -w / 2); g.lineTo(L, 0); g.lineTo(ponta, w / 2); g.lineTo(b0, w / 2); g.closePath(); };
    lam(); g.lineWidth = lw * 3; g.strokeStyle = '#ffffff'; g.stroke();   // contorno branco (aparece no escuro)
    lam(); g.fillStyle = '#16141c'; g.fill(); g.lineWidth = lw; g.strokeStyle = TINTA; g.stroke();
    g.beginPath(); g.moveTo(b0 + L * 0.02, -w * 0.38); g.lineTo(ponta, -w * 0.38); g.lineTo(L - L * 0.04, -w * 0.04); g.lineTo(ponta - L * 0.02, -w * 0.2); g.lineTo(b0 + L * 0.02, -w * 0.2); g.closePath(); g.fillStyle = '#eceef4'; g.fill();   // o fio branco
    g.beginPath(); g.moveTo(b0 + L * 0.05, w * 0.14); g.lineTo(ponta - L * 0.03, w * 0.14); g.lineWidth = Math.max(1.2, w * 0.1); g.strokeStyle = LINHA; g.stroke();   // a linha vermelha
    g.beginPath(); g.moveTo(-L * 0.015, -w * 1.05); g.lineTo(b0 + L * 0.015, -w * 0.85); g.lineTo(b0 + L * 0.015, w * 0.85); g.lineTo(-L * 0.015, w * 1.05); g.closePath(); g.fillStyle = ACO; g.fill(); g.lineWidth = lw; g.strokeStyle = TINTA; g.stroke();   // guarda
    const gx = b0 * 0.5; g.beginPath(); g.moveTo(gx, -w * 0.32); g.lineTo(gx + w * 0.24, 0); g.lineTo(gx, w * 0.32); g.lineTo(gx - w * 0.24, 0); g.closePath();
    const gh = g.createLinearGradient(0, -w * 0.32, 0, w * 0.32); ARCO.forEach((c, i) => gh.addColorStop(i / 4, c)); g.fillStyle = gh; g.fill(); g.lineWidth = lw * 0.7; g.stroke();   // a gema holográfica
    if (brilhoE > 0.01) {   // luz correndo pela lâmina
      const px = b0 + (ponta - b0) * ((t / 380) % 1); g.save(); lam(); g.clip(); g.globalCompositeOperation = 'lighter';
      const gr = g.createLinearGradient(px - L * 0.12, 0, px + L * 0.12, 0); gr.addColorStop(0, 'rgba(' + LUZ + ',0)'); gr.addColorStop(0.5, 'rgba(' + LUZ + ',' + (0.85 * clamp(brilhoE)).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + LUZ + ',0)'); g.fillStyle = gr; g.fillRect(b0, -w, L, w * 2); g.restore();
    }
    g.restore();
  }
  function arrasto(g, cx, cy, r0, r1, a0, a1, a, seed) {   // o arrasto do golpe em mangá: crescente preto com riscos brancos, mais grosso na frente (a1)
    const span = a1 - a0; if (a <= 0.01 || Math.abs(span) < 0.02 || r1 < 4) return;
    const R = sr(seed), n = 30, pIn = u => r1 - (r1 - r0) * Math.pow(u, 0.8);
    g.save(); g.globalAlpha = clamp(a); g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i <= n; i++) { const an = a0 + span * i / n; i ? g.lineTo(cx + Math.cos(an) * r1, cy + Math.sin(an) * r1) : g.moveTo(cx + Math.cos(an) * r1, cy + Math.sin(an) * r1); }
    for (let i = n; i >= 0; i--) { const u = i / n, an = a0 + span * u, rr = pIn(u); g.lineTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr); }
    g.closePath(); g.lineWidth = 5; g.strokeStyle = '#ffffff'; g.stroke(); g.fillStyle = TINTA; g.fill();
    g.strokeStyle = '#ffffff';
    for (let k = 0; k < 10; k++) {
      const us = 0.15 + R() * 0.6, rr = lerp(pIn(us), r1, 0.1 + R() * 0.85), s0 = a0 + span * us;
      g.lineWidth = 1 + R() * 2.4; g.beginPath(); span > 0 ? g.arc(cx, cy, Math.max(1, rr), s0, a1) : g.arc(cx, cy, Math.max(1, rr), a1, s0); g.stroke();
    }
    g.globalCompositeOperation = 'lighter'; g.lineWidth = 6; g.strokeStyle = 'rgba(' + LUZ + ',.6)'; g.beginPath(); span > 0 ? g.arc(cx, cy, r1, a0 + span * 0.4, a1) : g.arc(cx, cy, r1, a1, a0 + span * 0.4); g.stroke();
    g.restore();
  }
  function corteTinta(g, A, B, w, u, a) {   // o talho da espada: traço de nanquim mais grosso de um lado, com o fio de luz no meio
    if (u <= 0 || a <= 0.01) return;
    const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, n = 24, um = clamp(u), perfil = v => Math.sin(Math.PI * v) * (0.55 + 0.45 * (1 - v));
    g.save(); g.globalAlpha = clamp(a);
    const forma2 = function (ww, cor) { g.beginPath(); for (let i = 0; i <= n; i++) { const v = um * i / n, p = perfil(v) * ww; i ? g.lineTo(A.x + dx * v + nx * p, A.y + dy * v + ny * p) : g.moveTo(A.x + nx * p, A.y + ny * p); } for (let i = n; i >= 0; i--) { const v = um * i / n, p = perfil(v) * ww * 0.5; g.lineTo(A.x + dx * v - nx * p, A.y + dy * v - ny * p); } g.closePath(); g.fillStyle = cor; g.fill(); };
    forma2(w * 1.45, '#ffffff'); forma2(w, TINTA);
    g.beginPath(); g.moveTo(A.x + dx * 0.04, A.y + dy * 0.04); g.lineTo(A.x + dx * um * 0.96, A.y + dy * um * 0.96); g.lineWidth = Math.max(1, w * 0.16); g.strokeStyle = '#fffbe8'; g.stroke();
    g.restore();
  }
  function geraRachas(x, y, n, comp, r0, seed) {   // rachaduras no chão em volta do alvo
    const R = sr(seed), out = [];
    for (let i = 0; i < n; i++) {
      let d = (i + R() * 0.7) * PI2 / n; const pts = [[x + Math.cos(d) * r0, y + Math.sin(d) * r0]], seg = 4 + ((R() * 3) | 0), L = comp * (0.5 + R() * 0.6);
      let px = pts[0][0], py = pts[0][1];
      for (let k = 0; k < seg; k++) { d += (R() - 0.5) * 0.8; px += Math.cos(d) * L / seg; py += Math.sin(d) * L / seg; pts.push([px, py]); }
      out.push(pts);
    }
    return out;
  }
  function desenhaRachas(g, Ls, u, a, lw) {
    if (a <= 0.01 || u <= 0) return;
    g.save(); g.globalAlpha = clamp(a); g.lineJoin = 'round'; g.lineCap = 'round';
    const trecho = function (p) { const n = p.length - 1, m = clamp(u) * n; g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let k = 1; k <= n; k++) { if (k <= m) g.lineTo(p[k][0], p[k][1]); else { const f = m - (k - 1); if (f > 0) g.lineTo(lerp(p[k - 1][0], p[k][0], f), lerp(p[k - 1][1], p[k][1], f)); break; } } };
    Ls.forEach(function (p) { trecho(p); g.lineWidth = lw * 2.6; g.strokeStyle = '#ffffff'; g.stroke(); });
    Ls.forEach(function (p) { trecho(p); g.lineWidth = lw; g.strokeStyle = TINTA; g.stroke(); });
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
  function lasca(g, x, y, s, rot, cor, a) { if (a <= 0.01 || s < 1) return; g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(rot); g.beginPath(); g.moveTo(s, 0); g.lineTo(-s * 0.6, s * 0.7); g.lineTo(-s * 0.35, -s * 0.85); g.closePath(); g.fillStyle = cor || ACO; g.fill(); g.lineJoin = 'round'; g.lineWidth = Math.max(1, s * 0.22); g.strokeStyle = TINTA; g.stroke(); g.restore(); }
  function cristal(g, x, y, s, rot, a) {   // os cristais holográficos da moldura antiga
    if (a <= 0.01 || s < 1) return;
    g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(rot); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.55, 0); g.lineTo(0, s); g.lineTo(-s * 0.55, 0); g.closePath();
    const gr = g.createLinearGradient(-s, -s, s, s); ARCO.forEach((c, i) => gr.addColorStop(i / 4, c)); g.fillStyle = gr; g.fill(); g.lineJoin = 'round'; g.lineWidth = Math.max(1, s * 0.2); g.strokeStyle = TINTA; g.stroke(); g.restore();
  }
  function desenharPt(g, L) {
    for (const p of L) {
      if (p.age < 0) continue;
      const u = p.age / p.life, k = u < 0.75 ? 1 : 1 - (u - 0.75) / 0.25, s = p.s * k, sa = 1 - ease(clamp((u - 0.7) / 0.3));
      if (p.f === 'faisca') faisca4(g, p.x, p.y, s, p.cor, p.rot);
      else if (p.f === 'risco') { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - u; g.strokeStyle = p.cor; g.lineWidth = p.s; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); g.stroke(); g.restore(); }
      else if (p.f === 'lasca') lasca(g, p.x, p.y, p.s, p.rot, p.cor, sa);
      else if (p.f === 'cristal') cristal(g, p.x, p.y, p.s, p.rot, sa);
      else if (p.f === 'tinta') { g.globalAlpha = sa; g.beginPath(); g.arc(p.x, p.y, s, 0, PI2); g.fillStyle = p.cor; g.fill(); g.globalAlpha = 1; }
      else if (p.f === 'poeira') {   // nuvenzinha branca com contorno (mangá)
        const r = p.s * (0.5 + 0.8 * easeOut(Math.min(1, u * 1.6))); g.save(); g.globalAlpha = 1 - ease(u);
        [[0, 0, 1], [0.7, 0.2, 0.7], [-0.65, 0.25, 0.72]].forEach(function (c) { g.beginPath(); g.arc(p.x + c[0] * r, p.y + c[1] * r, r * c[2] + 2, 0, PI2); g.fillStyle = TINTA; g.fill(); });
        [[0, 0, 1], [0.7, 0.2, 0.7], [-0.65, 0.25, 0.72]].forEach(function (c) { g.beginPath(); g.arc(p.x + c[0] * r, p.y + c[1] * r, r * c[2], 0, PI2); g.fillStyle = '#f4f2ee'; g.fill(); });
        g.restore();
      }
      else if (p.f === 'estrela') { g.save(); g.globalAlpha = sa; g.shadowBlur = s; g.shadowColor = p.cor; g.fillStyle = '#ffffff'; estrelaPrimordial(g, p.x, p.y, s, p.rot); g.fill(); g.restore(); }
      else brilho(g, p.x, p.y, s * 2.5, 1 - u, p.cor);
    }
  }
  function faiscas(PT, x, y, n, e, cores) { for (let i = 0; i < n; i++) { const a = rnd(0, PI2), v = rnd(220, 640) * e; pt(PT, { f: 'risco', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 3, s: rnd(1.8, 3.2) * e, life: rnd(180, 340), cor: (cores || ['#ffffff', '#fff3c4', OURO])[i % 3] }); } }
  function lascas(PT, x, y, n, e, v0, cores) { for (let i = 0; i < n; i++) { const a = rnd(0, PI2), v = rnd(0.4, 1) * (v0 || 420) * e; pt(PT, { f: 'lasca', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160 * e, ay: 1300 * e, atr: 0.4, s: rnd(4, 9) * e, rot: rnd(0, 6), vr: rnd(-12, 12), life: rnd(600, 1000), cor: (cores || [ACO, '#eceef4', ACO2])[i % 3] }); } }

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
  function cutin(g, W, H, cy, bh, img, u, sai, t, lado, txt) {   // close da arte em preto e branco: papel creme, luz diagonal e linhas de velocidade
    const e = easeOut(clamp(u)), o = ease(clamp(sai)); if (e <= 0.001 || o >= 0.999) return;
    const desl = (1 - e) * -W * lado + o * W * lado, bw = Math.hypot(W, H) * 1.2;
    g.save(); g.translate(W / 2 + desl, cy); g.rotate(-0.07 * lado);
    g.fillStyle = TINTA; g.fillRect(-bw / 2, -bh / 2 - bh * 0.09, bw, bh * 1.18);
    g.save(); g.beginPath(); g.rect(-bw / 2, -bh / 2, bw, bh); g.clip();
    g.fillStyle = PAPEL; g.fillRect(-bw / 2, -bh / 2, bw, bh);
    g.fillStyle = CREME; for (let i = 0; i < 9; i++) { const x = -bw * 0.5 + i * bw * 0.13 - (t * 0.04) % (bw * 0.13); g.beginPath(); g.moveTo(x, -bh / 2); g.lineTo(x + bh * 0.22, -bh / 2); g.lineTo(x - bh * 0.38, bh / 2); g.lineTo(x - bh * 0.6, bh / 2); g.closePath(); g.fill(); }   // a luz diagonal do fundo da carta
    g.save(); g.globalAlpha = 0.55; linhasVel(g, 0, 0, bw, bh, 46, bh * 0.42, TINTA, 13, 1); g.restore();
    if (img && img.naturalWidth) {
      const bb = caixaArte(img), iw = img.naturalWidth, ih = img.naturalHeight, fw = (bb.x1 - bb.x0) * iw, fh = (bb.y1 - bb.y0) * ih;
      const sx = bb.x0 * iw + CORTE.x * fw, sy = bb.y0 * ih + CORTE.y * fh, sw = CORTE.w * fw, sh = CORTE.h * fh;
      const dh = bh * 1.1, dw = dh * sw / sh, dx = -dw / 2 + lado * bw * 0.02 + Math.sin(t / 280) * 3 - lado * (t % 2000) * 0.012, dy = -dh / 2;
      try { g.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh); } catch (err) { /* imagem indisponível */ }
      const vg = g.createLinearGradient(dx, 0, dx + dw, 0); vg.addColorStop(0, 'rgba(254,251,235,1)'); vg.addColorStop(0.14, 'rgba(254,251,235,0)'); vg.addColorStop(0.86, 'rgba(254,251,235,0)'); vg.addColorStop(1, 'rgba(254,251,235,1)'); g.fillStyle = vg; g.fillRect(dx - 1, -bh / 2, dw + 2, bh);
    }
    if (txt) textoM(g, txt, -lado * Math.min(W, bw) * 0.3, bh * 0.06, bh * 0.34 * pop(clamp(u * 1.3 - 0.2)), -0.06, '#ffffff', '#ffd6a8', '#5a2bb0');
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


  function contadorVida(g, P, x, y, s, de, ate, dur, e, txt) {   // o coração batendo e a vida subindo
    if (s <= 0) return; const fim = dur + 700; if (s > fim + 300) return;
    const u = clamp((s - 120) / dur), v = Math.round(lerp(de, ate, easeOut(u))), a = 1 - ease(clamp((s - fim) / 300));
    const b1 = forma(s, 15, 140), b2 = forma(s - 210, 15, 140), b3 = s > 120 + dur ? forma(s - 120 - dur, 20, 260) : 0, pulso = Math.max(b1, b2) * 0.5 + b3 * 0.7;
    const tam = clamp(50 * e, 34, 76) * pop(clamp(s / 180)) * (1 + 0.14 * pulso), str = String(v), mw = medir(g, str, tam) / 2, hs = tam * 0.36 * (1 + 0.3 * pulso);
    const cx = clamp(x, mw + hs * 2.4 + 8, P.W - mw - 12), hx = cx - mw - hs * 1.2;
    g.save(); g.globalAlpha = a;
    brilho(g, cx, y, tam * (1.5 + pulso), 0.45 + 0.4 * pulso, RUBI);
    caminhoCoracao(g, hx, y - hs * 0.15, hs); g.lineJoin = 'round'; g.lineWidth = Math.max(4, tam * 0.1); g.strokeStyle = TINTA; g.stroke(); g.fillStyle = VERMELHO; g.fill();
    g.beginPath(); g.ellipse(hx - hs * 0.4, y - hs * 0.55, hs * 0.22, hs * 0.14, -0.6, 0, PI2); g.fillStyle = 'rgba(255,255,255,.7)'; g.fill();
    g.restore();
    g.globalAlpha = a; textoM(g, str, cx, y, tam, -0.05, '#ffffff', '#ffd0d6', VERMELHO);
    if (s > 200) textoM(g, txt, cx, y + tam * 0.8, tam * 0.34 * pop(clamp((s - 200) / 160)), 0, '#ffffff', OURO, '#7a4a10');
    g.globalAlpha = 1;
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

  /* ═════════ SOM (aço, vidro, sinos e o coração) ═════════ */
  let ac, bus, ruido;
  function audio(vol) {
    const C = global.AudioContext || global.webkitAudioContext;
    if (!C) return null;
    if (!ac) {
      ac = new C(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.25;
      const mestre = ac.createGain(), lim = ac.createWaveShaper(), cl = new Float32Array(2048); mestre.gain.value = 0.85; for (let i = 0; i < 2048; i++) cl[i] = Math.tanh(1.5 * (i / 1023.5 - 1)); lim.curve = cl;
      bus = ac.createGain(); bus.connect(comp); comp.connect(mestre); mestre.connect(lim); lim.connect(ac.destination);
      const n = Math.floor(ac.sampleRate * 2.4), ir = ac.createBuffer(2, n, ac.sampleRate);   // eco de salão de castelo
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
  function crepita(t, dur, vol, freq) {   // estalos (aço e vidro rachando)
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
  function sino(t, f, vol, dur) { [1, 2.76, 5.4, 8.9].forEach(function (m, i) { if (f * m < 15000) tom(t, 'sine', f * m, f * m * 0.998, (dur || 1.4) / (1 + i * 0.7), vol / (1 + i * 0.9)); }); }
  function vidro(t, vol) { for (let i = 0; i < 9; i++) { const f = rnd(2000, 6200); tom(t + i * 0.018, 'sine', f, f * 0.97, rnd(0.15, 0.5), vol * rnd(0.3, 0.7)); } sopro(t, 0.25, 5000, 2600, 0.8, vol * 1.6, 0.02, 'highpass'); }
  const Som = {
    faixa(t) { tom(t, 'sine', 170, 48, 0.2, 0.4); sopro(t, 0.14, 900, 3200, 0.9, 0.26, 0.05); tom(t + 0.01, 'square', 660, 660, 0.05, 0.03); },
    cutin(t) { [1760, 2640, 3520].forEach(function (f, i) { tom(t + i * 0.012, 'sine', f, f * 0.995, 0.5 / (i + 1), 0.06 / (i + 1)); }); sopro(t, 0.28, 1200, 6500, 0.8, 0.14, 0.25, 'highpass'); },
    fragmento(t) { sino(t, 1318.5, 0.1, 1.6); sino(t + 0.08, 1975.5, 0.05, 1.2); sopro(t, 0.6, 2000, 7000, 0.7, 0.07, 0.3, 'highpass'); },
    voa(t, d) { passagem(t, d, 500, 2600, 900, 1.5, 0.22, 0.75); [1046.5, 1318.5, 1568, 2093].forEach(function (f, i) { tom(t + i * d / 4, 'sine', f, f, 0.3, 0.03); }); },
    absorve(t) { vidro(t, 0.08); tom(t, 'sine', 880, 220, 0.5, 0.1); sopro(t, 0.5, 6000, 800, 0.7, 0.16, 0.05, 'lowpass'); sino(t, 523.3, 0.1, 1.8); },
    carga(t, d) { tom(t, 'sawtooth', 55, 160, d, 0.07, [300, 1400], 0.8); tom(t, 'sine', 40, 90, d, 0.24, null, 0.7); sopro(t, d, 300, 2600, 0.8, 0.12, 0.9); },   // o poder subindo
    range(t) { tom(t, 'sawtooth', 72, 64, 0.5, 0.05, [600, 300], 0.1); metal(t, 180, 0.04, 0.5); },   // o aço rangendo
    racha(t, i) { const v = 0.16 + 0.07 * (i || 0); crepita(t, 0.18, v, 3600); tom(t, 'triangle', 1400 - (i || 0) * 150, 700, 0.08, v * 0.4); sopro(t, 0.12, 6000, 2600, 1, v * 0.5, 0.05, 'highpass'); },
    estouro(t) { tom(t, 'sine', 120, 30, 0.9, 0.6); sopro(t, 0.7, 3200, 180, 0.7, 0.46, 0.02, 'lowpass'); crepita(t, 0.45, 0.45, 2600); vidro(t + 0.01, 0.1); [380, 520, 760, 990].forEach(function (f, i) { metal(t + i * 0.025, f, 0.07, 0.7); }); },
    tilinta(t) { for (let i = 0; i < 9; i++) { const d = 0.3 + i * rnd(0.07, 0.14); metal(t + d, rnd(1200, 2600), 0.03 / (1 + i * 0.15), 0.25); } },   // os cacos caindo
    escudo(t) { metal(t, 520, 0.1, 0.9); sopro(t, 0.2, 1200, 4000, 1, 0.08, 0.2); },
    quebraEscudo(t) { crepita(t, 0.25, 0.36, 3000); metal(t, 330, 0.12, 0.6); metal(t + 0.02, 760, 0.07, 0.5); tom(t, 'sine', 150, 50, 0.3, 0.36); vidro(t, 0.05); },
    batida(t) { tom(t, 'sine', 75, 42, 0.16, 0.5); tom(t + 0.21, 'sine', 70, 40, 0.2, 0.42); },   // tum-tum
    conta(t, d) { const n = 14; for (let i = 0; i < n; i++) { const f = 900 + i * 60, x = t + i * d / n; tom(x, 'square', f, f, 0.03, 0.018); tom(x, 'sine', f * 2, f * 2, 0.04, 0.02); } },
    vida(t) { [523.3, 659.3, 784, 1046.5].forEach(function (f, i) { tom(t + i * 0.05, 'triangle', f, f, 0.5, 0.05); }); sino(t + 0.2, 1568, 0.04, 1.2); },
    ultra(t) { [65.4, 98, 130.8, 196].forEach(function (f) { tom(t, 'sawtooth', f, f, 1.4, 0.04, [400, 2200], 0.15); tom(t, 'sawtooth', f * 1.006, f * 1.006, 1.4, 0.03, [400, 2200], 0.15); }); sopro(t, 1.2, 9000, 3000, 0.6, 0.1, 0.02, 'highpass'); tom(t, 'sine', 90, 40, 0.6, 0.36); sino(t + 0.05, 1046.5, 0.05, 1.6); },
    carimbo(t) { tom(t, 'sine', 110, 45, 0.22, 0.4); sopro(t, 0.1, 800, 200, 0.8, 0.22, 0.05, 'lowpass'); },
    saca(t) { tinido(t, 1318.5, 1.2, 0.05); sopro(t, 0.35, 2500, 9000, 2, 0.1, 0.3, 'highpass'); tom(t, 'sawtooth', 2400, 3600, 0.25, 0.018, [6000, 9000]); },   // shiiing
    salto(t) { passagem(t, 0.3, 300, 1800, 600, 1.2, 0.34, 0.5); tom(t, 'sine', 140, 80, 0.15, 0.2); },
    kira(t) { tinido(t, 2637, 0.6, 0.045); },
    corte(t) { passagem(t, 0.16, 400, 5200, 900, 1.4, 0.48, 0.8); tom(t, 'sawtooth', 300, 90, 0.16, 0.05, [2000, 400]); },
    impacto(t) { tom(t, 'sine', 130, 32, 0.8, 0.66); sopro(t, 0.5, 3000, 160, 0.7, 0.5, 0.02, 'lowpass'); crepita(t, 0.35, 0.45, 2200); metal(t, 260, 0.1, 0.9); metal(t + 0.01, 610, 0.06, 0.6); },
    chao(t) { crepita(t + 0.04, 0.5, 0.26, 1500); tom(t + 0.04, 'sine', 70, 35, 0.5, 0.26); },   // o chão rachando
    volta(t) { sopro(t, 0.32, 2400, 600, 1.2, 0.22, 0.2); },
    fantasma(t) { [880, 1320, 1760].forEach(function (f, i) { tom(t + i * 0.02, 'sine', f, f * 1.01, 0.4, 0.03); }); sopro(t, 0.25, 2000, 6000, 0.8, 0.05, 0.6, 'highpass'); },
    vem(t) { passagem(t, 0.24, 500, 3000, 900, 1.3, 0.3, 0.8); },
    pancada(t) { tom(t, 'sine', 150, 40, 0.4, 0.6); sopro(t, 0.25, 2200, 300, 0.8, 0.38, 0.02, 'lowpass'); crepita(t, 0.15, 0.28, 2500); },
    marca(t) { sino(t, 1046.5, 0.05, 1); }
  };
  function sonoriza(op) { return function (nome, a) { if (!op.som || !audio(op.volume)) return; try { Som[nome](ac.currentTime + 0.01, a); } catch (e) { console.error(e); } }; }

  /* ═════════ MODO ULTRA: A AURA DE NANQUIM NA CARTA (persistente) ═════════ */
  const auras = new WeakMap(), WB = 300;
  let nSelo = 0;
  function seloUltra() {
    const id = 'cvUltra' + (++nSelo);
    return '<svg viewBox="0 0 132 52" width="100%" height="100%" overflow="visible"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1">' + ARCO.map(function (c, i) { return '<stop offset="' + (i / 4) + '" stop-color="' + c + '"/>'; }).join('') + '</linearGradient></defs>' +
      '<path d="M14 4 H128 L118 48 H4 Z" fill="' + TINTA + '" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/>' +
      '<text x="66" y="38" text-anchor="middle" font-family="German Beauty, Arial Black, Impact, sans-serif" font-size="33" fill="url(#' + id + ')" stroke="' + TINTA + '" stroke-width="1.5" paint-order="stroke">ULTRA</text></svg>';
  }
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
  function ligarAura(card, op) {
    let E = auras.get(card);
    if (E && !E.saindo) return E.pronto;
    if (E) pararAura(E);
    const img = card.querySelector('img');
    E = { card: card, img: img, vis: 0, saindo: false, ult: 0, t0: 0, calmo: op && op.calmo != null ? !!op.calmo : calmoSistema };
    auras.set(card, E);
    E.pronto = new Promise(function (resolve) {
      const montar = function () {
        if (E.parou) return resolve(E);
        const rc = card.getBoundingClientRect(), W = WB, H = Math.round(WB * (rc.width > 4 ? rc.height / rc.width : (img && img.naturalWidth ? img.naturalHeight / img.naturalWidth : 1.67))), mx = Math.round(W * 0.2), mt = Math.round(H * 0.17), mb = Math.round(H * 0.05);
        Object.assign(E, { W: W, H: H, ox: mx, oy: mt });
        E.cv = tela(W + 2 * mx, H + mt + mb); E.g = E.cv.getContext('2d');
        if (global.getComputedStyle(card).position === 'static') card.style.position = 'relative';
        Object.assign(E.cv.style, { position: 'absolute', left: -mx / W * 100 + '%', top: -mt / H * 100 + '%', width: E.cv.width / W * 100 + '%', height: E.cv.height / H * 100 + '%', pointerEvents: 'none', zIndex: 3 });
        card.appendChild(E.cv);
        const C = contornoExterno(img, W, H), cx = W / 2, cy = H / 2; E.sil = C.sil;
        const pts = C.pts.slice().sort(function (a, b) { return Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx); }), passo = Math.max(1, Math.floor(pts.length / 72));
        E.fl = pts.filter(function (p, i) { return i % passo === 0; });
        const gr = E.g.createLinearGradient(0, 0, E.cv.width, E.cv.height); ARCO_RGB.forEach(function (c, i) { gr.addColorStop(i / 4, 'rgba(' + c + ',.6)'); }); E.grad = gr;
        const b = document.createElement('div'); b.innerHTML = seloUltra();
        Object.assign(b.style, { position: 'absolute', left: '-12%', top: '5%', width: '50%', aspectRatio: '132 / 52', zIndex: 4, pointerEvents: 'none', rotate: '-8deg', filter: 'drop-shadow(0 0 4px rgba(255,255,255,.55))' });
        b.setAttribute('aria-label', 'Modo ULTRA'); card.appendChild(b); E.badge = b;
        const atraso = (op && op.atrasoSelo) || 0;
        try { b.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1.25)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)', opacity: 1 }], { duration: 420, delay: atraso, fill: 'backwards', easing: 'cubic-bezier(.2,.8,.3,1)' }); } catch (e) { /* sem animação */ }
        requestAnimationFrame(function (tt) { E.ult = tt; E.t0 = tt; quadroAura(E, tt); });
        resolve(E);
      };
      if (!img || (img.complete && img.naturalWidth)) montar(); else img.addEventListener('load', montar, { once: true });
    });
    return E.pronto;
  }
  function pararAura(E) { E.parou = true; if (E.cv) E.cv.remove(); if (E.badge) E.badge.remove(); if (auras.get(E.card) === E) auras.delete(E.card); }
  function desligarAura(card, agora) { const E = auras.get(card); if (!E) return; if (agora) { pararAura(E); return; } E.saindo = true; if (E.badge) try { E.badge.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(1.4)' }], { duration: 320, fill: 'forwards' }); } catch (e) {} }
  function quadroAura(E, t) {
    if (E.parou) return;
    requestAnimationFrame(function (tt) { quadroAura(E, tt); });
    const dt0 = (t - E.ult) / 1000; if (dt0 < 0.028) return;   // ~30 quadros por segundo
    const dt = Math.min(0.05, dt0); E.ult = t;
    if (!E.card.isConnected) { E.fora = (E.fora || 0) + dt; if (E.fora > 5) pararAura(E); return; }
    E.fora = 0;
    E.vis += ((E.saindo ? 0 : 1) - E.vis) * Math.min(1, dt * (E.saindo ? 5 : 2.5));
    if (E.saindo && E.vis < 0.02) { pararAura(E); return; }
    const g = E.g, v = E.vis, rel = (t - E.t0) / 1000, s = E.calmo ? 0 : rel, ox = E.ox, oy = E.oy, Hh = E.H, resp = 0.5 + 0.5 * Math.sin(rel * PI2 / 2.6);
    g.clearRect(0, 0, E.cv.width, E.cv.height);
    const chamas = function (ext, enc) {   // chamas de mangá saindo da moldura, puxadas para cima
      g.beginPath();
      for (let i = 0; i < E.fl.length; i++) {
        const p = E.fl[i], n1 = 0.5 + 0.5 * Math.sin(s * 3.1 + i * 1.93), n2 = 0.5 + 0.5 * Math.sin(s * 5.3 + i * 0.71 + 1.3);
        let dx = p.nx, dy = p.ny - 0.85; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
        const L = Math.max(0, (Hh * (0.028 + 0.085 * n1 * n2 + 0.025 * resp + (p.ny < -0.3 ? 0.02 : 0)) + ext) * v * enc), wb = Hh * 0.024 + ext * 0.45, px = ox + p.x - dx * Hh * 0.01, py = oy + p.y - dy * Hh * 0.01;
        const tx = px + dx * L + Math.sin(s * 4 + i) * Hh * 0.006, ty = py + dy * L;
        g.moveTo(px - dy * wb, py + dx * wb);
        g.quadraticCurveTo(px + dx * L * 0.45 - dy * wb * 0.7, py + dy * L * 0.45 + dx * wb * 0.7, tx, ty);
        g.quadraticCurveTo(px + dx * L * 0.45 + dy * wb * 0.7, py + dy * L * 0.45 - dx * wb * 0.7, px + dy * wb, py - dx * wb);
        g.closePath();
      }
    };
    chamas(Hh * 0.014, 1); g.fillStyle = TINTA; g.fill();
    chamas(0, 1); g.fillStyle = '#ffffff'; g.fill();
    chamas(-Hh * 0.012, 0.6); g.fillStyle = E.grad; g.fill();   // o miolo com o arco-íris do fragmento
    g.globalCompositeOperation = 'destination-out'; g.drawImage(E.sil, ox, oy); g.globalCompositeOperation = 'source-over';
    if (!E.calmo) for (let k = 0; k < 5; k++) { const ph = rel * 0.9 + k * 1.3, b = 0.5 + 0.5 * Math.sin(ph * 2.2), p = E.fl[((k * 17 + Math.floor(ph / 3.14) * 5) * 7) % E.fl.length]; g.globalAlpha = v * b; faisca4(g, ox + p.x + p.nx * Hh * 0.05, oy + p.y + p.ny * Hh * 0.05, Hh * 0.016 * (0.6 + b), ARCO[k % 5], ph); g.globalAlpha = 1; }
  }

  /* ═════════ CENAS ═════════ */
  function textoUltra(g, P, x, y, s, e) { carimbar(g, P, x, y, s, 'ULTRA!', clamp(56 * e, 34, 84), '#ffffff', '#ffd6a8', '#5a2bb0'); }

  /* MODO ULTRA: o fragmento entra na carta, a armadura racha, estoura em cacos, o escudo dos 70% quebra e a vida sobe */
  function ultra(cav, op, calmo) {
    const W = global.innerWidth, H = global.innerHeight, dpr = Math.min(global.devicePixelRatio || 1, 2);
    const img = cav.querySelector('img'), rR = caixaTela(cav), CR = centro(rR), e = escDe(rR), rIb = (img || cav).getBoundingClientRect(), rI = { left: rIb.left, top: rIb.top, width: rIb.width, height: rIb.height, right: rIb.right, bottom: rIb.bottom };
    const O = pontoArte(cav, ARTE.racha), som = sonoriza(op), sR = guarda(cav), fR = filtroBase(cav), RG = Efeitos.cavaleiro.regra;
    const titulo = op.titulo === false ? null : (op.titulo === true || op.titulo == null ? 'MODO ULTRA' : String(op.titulo));
    const vidaA = op.vidaAntes != null ? op.vidaAntes : RG.vidaNormal, vidaB = op.vida != null ? op.vida : RG.vidaUltra, red = op.reducao != null ? op.reducao : Math.round(RG.reducaoNormal * 100);
    const usaCut = op.cutin !== false && !calmo && !!img, srcNova = typeof op.imagem === 'string' ? op.imagem : (op.imagem && op.imagem.src) || null;
    if (srcNova) { const pre = new Image(); pre.src = srcNova; }
    /* o fragmento: sai da carta dele (ou de baixo da tela) */
    const fEl = op.fragmento && op.fragmento.isConnected ? op.fragmento : null, sF = fEl ? guarda(fEl) : null, fImg = fEl ? (fEl.tagName === 'IMG' ? fEl : fEl.querySelector('img')) : null;
    const rF = fEl ? fEl.getBoundingClientRect() : null, wF = rF ? rF.width : clamp(rR.width * 0.42, 40, 110), F0 = rF ? centro(rF) : { x: CR.x, y: H + wF }, F1 = { x: F0.x, y: F0.y - wF * 0.7 }, ladoF = O.x >= F0.x ? 1 : -1;
    const Q = { x: (F1.x + O.x) / 2 - ladoF * Math.abs(F1.y - O.y) * 0.25, y: Math.min(F1.y, O.y) - wF * 0.6 };
    /* tempos */
    const tF0 = 80, tF1 = tF0 + 220, tF = tF1 + 380, tB = tF + (calmo ? 600 : 820), tCut = tB + 240, dCut = 760;
    const tEsc = tB + (calmo ? 320 : 420), tQE = tEsc + 430, tVida = tEsc + 640, dConta = 760, tUltra = tVida + dConta + 260, FIM = tUltra + 1000;
    /* a teia de rachaduras e os cacos da carta antiga (prontos antes, para o estouro não travar) */
    const TE = teia(O, rR, 7);
    let velha = null, CAC = [];
    if (img && img.naturalWidth && rI.width > 4) { try { velha = tela(rI.width * dpr, rI.height * dpr); velha.getContext('2d').drawImage(img, 0, 0, velha.width, velha.height); CAC = cortaCacos(TE.cacos, velha, rI, rR, dpr, O, e); } catch (x) { velha = null; CAC = []; } }
    let mask = null, mg = null;
    if (img && img.naturalWidth && rI.width > 4) { mask = tela(rI.width * dpr, rI.height * dpr); mg = mask.getContext('2d'); }
    const fh = clamp(Math.min(W, H) * 0.085, 40, 64), fw = Math.min(W - 24, fh * 7.6), fy = clamp(rR.top - fh * 0.85, fh * 0.75 + 6, H - fh);
    const bh = clamp(Math.min(W, H) * 0.24, 86, 200), by = rR.top - bh * 0.62 - 10 >= bh * 0.62 ? rR.top - bh * 0.62 - 10 : (rR.bottom + bh * 0.62 + 10 <= H - bh * 0.62 ? rR.bottom + bh * 0.62 + 10 : H / 2);
    const S = clamp(rR.width * 0.44, 48, 124), E0 = pontoArte(cav, ARTE.escudo), E1 = { x: clamp(E0.x - rR.width * 0.12, S * 0.6 + 6, W - S * 0.6 - 6), y: clamp(E0.y - rR.height * 0.14, S * 0.7 + 6, H - S * 0.7) };
    const VI = pontoArte(cav, ARTE.vida), PT = [], AN = [], RA = [];
    let tQ = null, letras = null, flash = 0, abs = null;
    const ev = [
      { t: 20, fn: function () { if (titulo) som('faixa'); } },
      { t: tF0, fn: function () { som('fragmento'); if (fEl) fEl.style.opacity = '0'; } },
      { t: tF1, fn: function () { som('voa', (tF - tF1) / 1000); } },
      { t: tF, fn: function (P) {
        abs = P.t; som('absorve'); som('carga', (tB - tF) / 1000); flash = 0.9; P.tremor = calmo ? 0 : 4;
        AN.push({ t0: P.t, x: O.x, y: O.y, r0: 10 * e, r1: 150 * e, cor: ARCO[0], w: 5 * e, dur: 420 }, { t0: P.t + 60, x: O.x, y: O.y, r0: 10 * e, r1: 210 * e, cor: ARCO[4], w: 3 * e, dur: 520 });
        for (let i = 0; i < 14; i++) { const a = i * PI2 / 14, d = rR.width * 0.7; pt(PT, { f: 'faisca', x: O.x + Math.cos(a) * d, y: O.y + Math.sin(a) * d, vx: -Math.cos(a) * d * 3, vy: -Math.sin(a) * d * 3, life: 320, s: rnd(4, 7) * e, rot: rnd(0, 6), cor: ARCO[i % 5] }); }
      } },
      { t: tF + 150, fn: function () { som('racha', 0); som('range'); } },
      { t: tF + (calmo ? 330 : 380), fn: function () { som('racha', 1); } },
      { t: tF + (calmo ? 470 : 580), fn: function () { som('racha', 2); som('range'); } },
      { t: tF + (calmo ? 560 : 720), fn: function () { som('racha', 3); } },
      { t: tB, fn: function (P) {
        tQ = P.t; som('estouro'); som('tilinta'); flash = 1;
        P.hit(110); P.lento(650, 0.3, 150); P.tremor = 14;
        P.impacto([['inv', 45], ['pos', 55], ['neg', 40]], O.x, O.y, function (g, tinta) { g.fillStyle = tinta; estrelaDentada(g, O.x, O.y, rR.height * 0.62, 14, 0.3, 7, 0.36); g.fill(); });
        if (srcNova && img) { try { img.src = srcNova; } catch (x) { /* sem troca */ } }
        if (op.onTroca) { try { op.onTroca(); } catch (x) { console.error(x); } }
        for (let i = 0; i < 16; i++) { const a = rnd(0, PI2), v = rnd(200, 560) * e; pt(PT, { f: 'cristal', x: O.x + rnd(-20, 20) * e, y: O.y + rnd(-20, 20) * e, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 200 * e, ay: 1200 * e, atr: 0.5, s: rnd(4, 8) * e, rot: rnd(0, 6), vr: rnd(-10, 10), life: rnd(700, 1100) }); }
        lascas(PT, O.x, O.y, 16, e, 560); faiscas(PT, O.x, O.y, 18, e);
        for (let i = 0; i < 10; i++) { const a = rnd(0, PI2), v = rnd(200, 520) * e; pt(PT, { f: 'tinta', x: O.x, y: O.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80 * e, ay: 1300 * e, atr: 0.6, s: rnd(2, 5) * e, life: rnd(500, 800), cor: TINTA }); }
        AN.push({ t0: P.t, x: O.x, y: O.y, r0: 20 * e, r1: 260 * e, cor: '#ffffff', w: 7 * e, dur: 520 }, { t0: P.t + 50, x: O.x, y: O.y, r0: 20 * e, r1: 330 * e, cor: ARCO[1], w: 4 * e, dur: 640 });
        letras = letrasDe(P.g, 'KRAAASH!', clamp(58 * e, 34, 86), 21);
      } },
      { t: tCut, fn: function () { if (usaCut) som('cutin'); } },
      { t: tEsc, fn: function () { som('escudo'); } },
      { t: tQE, fn: function (P) { som('quebraEscudo'); lascas(PT, E1.x, E1.y, 12, e, 420); faiscas(PT, E1.x, E1.y, 10, e, ['#ffffff', ACO, OURO]); P.tremor = Math.max(P.tremor, 6); } },
      { t: tQE + 200, fn: function () { som('carimbo'); } },
      { t: tVida, fn: function () { som('batida'); } },
      { t: tVida + 120, fn: function () { som('conta', dConta / 1000); } },
      { t: tVida + 120 + dConta, fn: function (P) { som('vida'); AN.push({ t0: P.t, x: VI.x, y: VI.y, r0: 16 * e, r1: 170 * e, cor: VERMELHO, w: 5 * e, dur: 520 }); } },
      { t: tUltra, fn: function (P) {
        som('ultra'); som('carimbo'); flash = 0.8; P.tremor = Math.max(P.tremor, 7);
        AN.push({ t0: P.t, x: CR.x, y: CR.y, r0: 30 * e, r1: 300 * e, cor: '#ffffff', w: 6 * e, dur: 600 }, { t0: P.t + 70, x: CR.x, y: CR.y, r0: 30 * e, r1: 360 * e, cor: ARCO[2], w: 4 * e, dur: 700 });
        for (let i = 0; i < 12; i++) { const a = rnd(0, PI2), v = rnd(160, 380) * e; pt(PT, { f: 'estrela', x: CR.x, y: CR.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80 * e, ay: 200 * e, atr: 1.4, s: rnd(10, 18) * e, rot: rnd(0, 6), life: rnd(600, 900), cor: ARCO[i % 5] }); }
        if (op.aura !== false) ligarAura(cav, Object.assign({}, op, { atrasoSelo: 850 }));
      } }
    ];
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 450)) / 450));
      flash = Math.max(0, flash - dt * 3.6);
      const carga = t >= tF && tQ == null ? clamp((t - tF) / (tB - tF)) : 0;
      P.mono = 0.85 * ease(clamp((t - tF) / (tB - tF))) * (1 - ease(clamp((t - (tUltra - 300)) / 500)));
      /* a carta: tremendo na carga, explodindo de luz no estouro */
      let shx = 0, shy = 0;
      if (carga > 0 && !calmo) { const amp = 4.5 * e * Math.pow(carga, 1.6); shx = rnd(-amp, amp); shy = rnd(-amp, amp); }
      if (tQ == null) {
        const ci = ((t / 110) | 0) % 5;
        cav.style.translate = shx.toFixed(1) + 'px ' + shy.toFixed(1) + 'px';
        cav.style.filter = fR + (carga > 0 ? 'brightness(' + (1 + 0.12 * carga).toFixed(2) + ') drop-shadow(0 0 ' + (6 + 16 * carga).toFixed(1) + 'px rgba(' + ARCO_RGB[ci] + ',' + (0.55 + 0.45 * carga).toFixed(2) + '))' : '');
      } else {
        const s = t - tQ, fl = forma(s, 8, 420), q = forma(s, 40, 700), ul = t > tUltra ? forma(t - tUltra, 20, 500) : 0;
        cav.style.translate = '0px 0px'; cav.style.scale = String(1 + 0.08 * q + 0.05 * ul);
        cav.style.filter = fR + 'brightness(' + (1 + 0.6 * fl + 0.4 * ul).toFixed(2) + ')' + (fl + ul > 0.02 ? ' drop-shadow(0 0 ' + (18 * Math.max(fl, ul)).toFixed(1) + 'px rgba(' + LUZ + ',' + Math.max(fl, ul).toFixed(2) + '))' : '');
      }
      cav.style.zIndex = '6';
      sombra(g, P.W, P.H, 0.5 * ease(clamp(t / 300)) * sai, [{ x: CR.x, y: CR.y, rx: rR.width * 0.95, ry: rR.height * 0.8 }]);
      vinheta(g, P.W, P.H, (0.3 + 0.4 * carga) * sai);
      if (titulo) faixa(g, P.W, CR.x, fy, fw, fh, titulo, '1 FRAGMENTO PRIMORDIAL', (t - 20) / 170, (t - (tF + 120)) / 200, ['#4a4560', TINTA, '#5a2bb0']);
      /* o fragmento voando até a carta */
      if (t >= tF0 && t < tF) {
        let x, y, w, rot, br;
        if (t < tF1) { const u = easeOut(clamp((t - tF0) / (tF1 - tF0))); x = F0.x; y = lerp(F0.y, F1.y, u); w = wF * (1 + 0.15 * u); rot = Math.sin(u * Math.PI) * 0.15 * ladoF; br = 0.4 + 0.6 * u; }
        else { const u = clamp((t - tF1) / (tF - tF1)), q = easeIn(u) * 0.6 + u * 0.4, v = 1 - q; x = v * v * F1.x + 2 * v * q * Q.x + q * q * O.x; y = v * v * F1.y + 2 * v * q * Q.y + q * q * O.y; w = wF * 1.15 * (1 - 0.72 * q); rot = q * PI2 * 1.5 * ladoF; br = 1; }
        RA.push({ x: x, y: y }); if (RA.length > 14) RA.shift();
        g.save(); g.lineCap = 'round'; for (let i = 1; i < RA.length; i++) { const k = i / RA.length; g.globalAlpha = k * 0.8; g.beginPath(); g.moveTo(RA[i - 1].x, RA[i - 1].y); g.lineTo(RA[i].x, RA[i].y); g.lineWidth = w * 0.5 * k; g.strokeStyle = ARCO[i % 5]; g.stroke(); } g.restore();
        if (Math.random() < 0.7) pt(PT, { f: 'faisca', x: x + rnd(-w, w) * 0.5, y: y + rnd(-w, w) * 0.5, vx: rnd(-40, 40), vy: rnd(-40, 40), atr: 2, s: rnd(3, 6) * e, rot: rnd(0, 6), life: rnd(300, 500), cor: ARCO[(Math.random() * 5) | 0] });
        fragmentoCarta(g, x, y, w, rot, fImg, br, t);
      }
      /* a carga: luz e rachaduras na carta */
      if (carga > 0) {
        raiosLuz(g, O.x + shx, O.y + shy, rR.height * (0.5 + 0.9 * carga), 12, t / 1400, 0.25 + 0.6 * carga, 3);
        brilho(g, O.x + shx, O.y + shy, rR.width * (0.22 + 0.38 * carga), 0.3 + 0.4 * carga, LUZ);
        if (mask) {
          mg.setTransform(1, 0, 0, 1, 0, 0); mg.globalCompositeOperation = 'source-over'; mg.clearRect(0, 0, mask.width, mask.height);
          mg.setTransform(dpr, 0, 0, dpr, -rI.left * dpr, -rI.top * dpr);
          desenhaTeia(mg, TE.segs, Math.pow(carga, 1.4) * rR.height * 1.3, 0.5 + 0.5 * carga, clamp(2.4 * e, 1.6, 3.6));
          mg.globalCompositeOperation = 'destination-in'; try { mg.drawImage(img, rI.left, rI.top, rI.width, rI.height); } catch (x) { /* imagem indisponível */ }
          mg.globalCompositeOperation = 'source-over';
          g.drawImage(mask, rI.left + shx, rI.top + shy, rI.width, rI.height);
        }
        if (!calmo && Math.random() < carga * 0.5) { const a = rnd(0, PI2), d = rnd(0.1, 0.4) * rR.height; pt(PT, { f: 'lasca', x: O.x + Math.cos(a) * d, y: O.y + Math.sin(a) * d, vx: Math.cos(a) * rnd(80, 200) * e, vy: -rnd(100, 260) * e, ay: 1100 * e, s: rnd(2.5, 5) * e, rot: rnd(0, 6), vr: rnd(-10, 10), life: 600, cor: ACO }); }
      }
      /* o fragmento entrando: a estrela-raio encolhendo para dentro da carta */
      if (abs != null && t - abs < 380) { const s = (t - abs) / 380, k = 1 - easeIn(s); g.save(); g.globalAlpha = 1 - s * 0.6; g.shadowBlur = 24 * e; g.shadowColor = ARCO[((t / 60) | 0) % 5]; g.fillStyle = '#ffffff'; estrelaPrimordial(g, O.x, O.y, rR.width * 1.1 * k, s * 3); g.fill(); g.restore(); }
      if (abs != null && t - abs < 800) { const s = t - abs, a = clamp(s / 120) * (1 - ease(clamp((s - 550) / 250))); g.globalAlpha = a; textoM(g, '−1 FRAGMENTO', clamp(CR.x, 90, P.W - 90), Math.max(24, rR.top - 14 * e), clamp(17 * e, 12, 24) * pop(clamp(s / 160)), -0.04, '#ffffff', '#ffd6a8', '#5a2bb0'); g.globalAlpha = 1; }
      aneis(g, AN, t);
      passoPt(PT, dt); desenharPt(g, PT);
      if (tQ != null) { passoCacos(CAC, dt, e); desenhaCacos(g, CAC, t - tQ); }
      if (flash > 0.01) brilho(g, tQ != null ? CR.x : O.x, tQ != null ? CR.y : O.y, rR.height * (tQ != null ? 0.75 : 0.6), flash * 0.6, LUZ);
      if (tQ != null) desenharLetras(g, P, letras, CR.x, Math.max(50, rR.top - 30 * e), t - tQ, clamp(58 * e, 34, 86), 3 * e, '#ffffff', '#ffd6a8', '#5a2bb0', 700);
      if (usaCut) cutin(g, P.W, P.H, by, bh, img, (t - tCut) / 110, (t - (tCut + dCut - 110)) / 110, t - tCut, CR.x < P.W / 2 ? -1 : 1, 'ULTRA');
      /* o escudo dos 70%: aparece, racha e se parte */
      if (t >= tEsc) {
        const s = t - tEsc, sq = t - tQE;
        if (sq < 0) {
          const u = clamp(s / 220), x = lerp(E0.x, E1.x, easeOut(u)), y = lerp(E0.y, E1.y, easeOut(u)), tr = s > 220 && !calmo ? rnd(-2, 2) * clamp((s - 220) / 200) : 0;
          escudo(g, x + tr, y, S * pop(u), Math.sin(s / 60) * 0.03, 1, red + '%', clamp((s - 230) / 180), 0, false);
          if (s > 80) { g.globalAlpha = clamp((s - 80) / 120); textoM(g, 'REDUÇÃO DE DANO', clamp(E1.x, 80, P.W - 80), E1.y - S * 0.72, clamp(13 * e, 10, 18), -0.04, '#ffffff', '#e3e5ec', TINTA); g.globalAlpha = 1; }
        } else if (sq < 1100) {
          const u = sq / 1000, a = 1 - ease(clamp((sq - 700) / 400));
          [-1, 1].forEach(function (m) { escudo(g, E1.x + m * (40 * u + 160 * u * u) * e, E1.y + (-60 * u + 900 * u * u) * e, S, m * u * 2.2, a, red + '%', 1, m, false); });
          if (sq < 600) { g.globalAlpha = clamp(sq / 100) * (1 - ease(clamp((sq - 400) / 200))); textoM(g, '0%', E1.x, E1.y, S * 0.42 * pop(clamp(sq / 160)), -0.06, '#ffffff', '#ffd0d6', VERMELHO); g.globalAlpha = 1; }
        }
        carimbar(g, P, CR.x, rR.top + rR.height * 0.42, t - tQE - 200, 'SEM ARMADURA!', clamp(30 * e, 20, 44), '#ffffff', '#e3e5ec', TINTA);
      }
      contadorVida(g, P, VI.x + rR.width * 0.1, VI.y, t - tVida, vidaA, vidaB, dConta, e, '+' + Math.round((RG.bonusVida || 0.7) * 100) + '% DE VIDA');
      if (t > tUltra) textoUltra(g, P, CR.x, rR.top + rR.height * 0.3, t - tUltra, e);
    }
    function limpar() { devolve(sR); if (fEl) { devolve(sF); if (op.consumir !== false) fEl.style.visibility = 'hidden'; } if (srcNova && img && img.getAttribute('src') !== srcNova) img.src = srcNova; if (op.aura !== false) ligarAura(cav, op); }
    return rodar(FIM, ev, desenhar, limpar, calmo).then(function () { return { vidaAntes: vidaA, vida: vidaB, reducao: 0 }; });
  }

  /* SCALIBUR: o salto e a espada-obelisco descendo de cima sobre o alvo */
  function ataque(cav, alvo, op, calmo) {
    const W = global.innerWidth, H = global.innerHeight, rC = caixaTela(cav), rT = caixaTela(alvo), CC = centro(rC), CT = centro(rT), e = escDe(rC), et = escDe(rT);
    const dxT = CT.x - CC.x, lado = Math.abs(dxT) < rT.width * 0.3 ? (CT.x > W / 2 ? 1 : -1) : (dxT > 0 ? 1 : -1);
    const som = sonoriza(op), sC = guarda(cav), sT = guarda(alvo), fC = filtroBase(cav), fT = filtroBase(alvo), img = cav.querySelector('img');
    const dano = op.dano === undefined ? 100 : op.dano, titulo = op.titulo === false ? null : (op.titulo === true || op.titulo == null ? 'SCALIBUR' : String(op.titulo));
    const usaCut = op.cutin !== false && !calmo && !!img;
    const tS = 110, dS = 240, tCut = 260, dCut = 640, tSalto = usaCut ? tCut + dCut - 130 : 430, dSalto = 270, tGolpe = tSalto + dSalto + 90, dGolpe = 95, tHit = tGolpe + dGolpe, tVolta = tHit + 380, dVolta = 330, FIM = tVolta + dVolta + 380;
    const Ax = clamp(CT.x - lado * (rT.width * 0.5 + rC.width * 0.3), rC.width * 0.5 + 4, W - rC.width * 0.5 - 4);
    const A = { x: Ax, y: clamp(CT.y - rT.height * 0.36, rC.height * 0.5 + 4, H - rC.height * 0.5 - 4) }, B = { x: Ax + lado * rC.width * 0.06, y: clamp(CT.y + rT.height * 0.12, rC.height * 0.5 + 4, H - rC.height * 0.5 - 4) };
    const Hm = { x: lado * rC.width * 0.24, y: -rC.height * 0.1 }, L = clamp(Math.max(rT.width * 1.15, rC.height * 0.78), 90, 360), f0 = -0.7, f1 = Math.PI * 0.93, ang = f => -Math.PI / 2 + lado * f;
    const rIb = (img || cav).getBoundingClientRect(), CI = centro(rIb);
    let fantasma = null;   // o Cavaleiro em preto e branco carregado, para os rastros do salto
    if (img && img.naturalWidth) { fantasma = tela(rIb.width * 1.2, rIb.height * 1.2); try { const fg = fantasma.getContext('2d'); fg.filter = 'grayscale(1) contrast(1.8) brightness(1.1)'; fg.drawImage(img, 0, 0, fantasma.width, fantasma.height); } catch (x) { fantasma = null; } }
    const fh = clamp(Math.min(W, H) * 0.085, 40, 64), fw = Math.min(W - 24, fh * 7.6), fy = clamp(Math.min(rC.top, rT.top) - fh * 0.85, fh * 0.75 + 6, H - fh), fx = (CC.x + CT.x) / 2;
    const bh = clamp(Math.min(W, H) * 0.24, 86, 200), by = clamp((CC.y + CT.y) / 2, bh * 0.62 + 6, H - bh * 0.62 - 6);
    const S0 = { x: CT.x - lado * rT.width * 0.55, y: rT.top + rT.height * 0.02 }, S1 = { x: CT.x + lado * rT.width * 0.5, y: rT.bottom - rT.height * 0.04 };
    const RACH = geraRachas(CT.x, CT.y + rT.height * 0.1, 9, rT.height * 0.7, rT.width * 0.42, 17), PT = [], AN = [], HIST = [];
    let tH = null, letras = null, numT = null, flash = 0;
    const ev = [
      { t: 30, fn: function () { if (titulo) som('faixa'); } },
      { t: tS, fn: function () { som('saca'); } },
      { t: tCut, fn: function () { if (usaCut) som('cutin'); } },
      { t: tSalto, fn: function () { som('salto'); } },
      { t: tSalto + dSalto, fn: function () { som('kira'); } },
      { t: tGolpe, fn: function () { som('corte'); } },
      { t: tHit, fn: function (P) {
        tH = P.t; som('impacto'); som('chao'); flash = 1;
        P.hit(120); P.tremor = 16;
        P.impacto([['neg', 40], ['pos', 50]], CT.x, CT.y, function (g, tinta, fundo) { g.save(); g.strokeStyle = tinta; g.lineCap = 'round'; g.lineWidth = rT.width * 0.12; g.beginPath(); g.moveTo(S0.x - (S1.x - S0.x) * 0.6, S0.y - (S1.y - S0.y) * 0.6); g.lineTo(S1.x + (S1.x - S0.x) * 0.6, S1.y + (S1.y - S0.y) * 0.6); g.stroke(); g.strokeStyle = fundo; g.lineWidth = rT.width * 0.03; g.stroke(); g.restore(); });
        AN.push({ t0: P.t, x: CT.x, y: CT.y, r0: 20 * et, r1: 260 * et, cor: '#ffffff', w: 7 * et, dur: 480 }, { t0: P.t + 60, x: CT.x, y: CT.y, r0: 20 * et, r1: 330 * et, cor: OURO, w: 4 * et, dur: 600 });
        lascas(PT, CT.x, CT.y + rT.height * 0.1, 14, et, 520, [ACO, '#eceef4', '#d9d2c4']); faiscas(PT, CT.x, CT.y, 18, et);
        for (let i = 0; i < 6; i++) { const m = i % 2 ? 1 : -1, x = CT.x + m * rT.width * rnd(0.25, 0.55); pt(PT, { f: 'poeira', x: x, y: rT.bottom - rT.height * rnd(0.02, 0.14), vx: m * rnd(70, 170) * et, vy: -rnd(30, 90) * et, atr: 2.2, s: rnd(13, 22) * et, life: rnd(650, 950) }); }
        for (let i = 0; i < 10; i++) { const a = rnd(0, PI2), v = rnd(200, 520) * et; pt(PT, { f: 'tinta', x: CT.x, y: CT.y, vx: Math.cos(a) * v + lado * 120 * et, vy: Math.sin(a) * v - 100 * et, ay: 1300 * et, atr: 0.6, s: rnd(2, 5) * et, life: rnd(500, 800), cor: i % 4 ? TINTA : VERMELHO }); }
        letras = letrasDe(P.g, 'ZAAANG!', clamp(64 * et, 36, 96), 13);
        if (dano != null && dano !== false) numT = { t0: P.t + 100, txt: '−' + dano };
        if (op.onImpacto) { try { op.onImpacto({ dano: dano }); } catch (x) { console.error(x); } }
      } },
      { t: tVolta, fn: function () { som('volta'); } }
    ];
    function pose(t) {   // onde está o centro da carta (deslocamento a partir de casa), giro e escala
      if (t < tSalto) { const p = ease(clamp((t - tS) / 260)); return { x: -lado * 4 * e * p, y: 5 * e * p, r: -lado * 3 * p, k: 1 + 0.02 * p }; }
      if (t < tSalto + dSalto) { const u = ease(clamp((t - tSalto) / dSalto)); return { x: (A.x - CC.x) * u - lado * 4 * e * (1 - u), y: (A.y - CC.y) * u - Math.sin(Math.PI * u) * rC.height * 0.3, r: -lado * (3 + 5 * u), k: 1 + 0.06 * u }; }
      if (t < tGolpe) { const f = Math.sin((t - tSalto - dSalto) / 60) * 2 * e; return { x: A.x - CC.x, y: A.y - CC.y - 3 * e + f, r: -lado * 8, k: 1.06 }; }
      if (t < tHit) { const u = easeIn(clamp((t - tGolpe) / dGolpe)); return { x: lerp(A.x, B.x, u) - CC.x, y: lerp(A.y, B.y, u) - CC.y, r: lerp(-lado * 8, lado * 12, u), k: 1.06 - 0.06 * u }; }
      if (t < tVolta) { const s = t - tHit, q = forma(s, 20, 200); return { x: B.x - CC.x, y: B.y - CC.y + 4 * e * q, r: lado * (12 - 6 * clamp(s / 300)), k: 1 }; }
      const u = ease(clamp((t - tVolta) / dVolta)); return { x: (B.x - CC.x) * (1 - u), y: (B.y - CC.y) * (1 - u) - Math.sin(Math.PI * u) * rC.height * 0.18, r: lado * 6 * (1 - u), k: 1 };
    }
    function fi(t) {   // o ângulo da espada (0 = para cima; positivo = para o lado do alvo)
      if (t < tSalto + dSalto) return f0 - 0.25 * ease(clamp((t - tSalto) / dSalto));
      if (t < tGolpe) return f0 - 0.25;
      if (t < tHit) return lerp(f0 - 0.25, f1, easeIn(clamp((t - tGolpe) / dGolpe)));
      if (t < tVolta) return f1 - 0.06 * forma(t - tHit, 20, 200);
      return lerp(f1, f0, ease(clamp((t - tVolta) / dVolta)));
    }
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 380)) / 380));
      flash = Math.max(0, flash - dt * 3.2);
      P.mono = 0.8 * ease(clamp((t - tSalto + 150) / 250)) * (1 - ease(clamp((t - tVolta) / 400)));
      const po = pose(t);
      cav.style.translate = po.x.toFixed(1) + 'px ' + po.y.toFixed(1) + 'px'; cav.style.rotate = po.r.toFixed(2) + 'deg'; cav.style.scale = po.k.toFixed(3); cav.style.zIndex = '7';
      const brC = t > tS && t < tSalto ? ease(clamp((t - tS) / 200)) : 0;
      cav.style.filter = fC + (brC > 0.02 ? 'drop-shadow(0 0 ' + (14 * brC).toFixed(1) + 'px rgba(' + LUZ + ',' + (0.85 * brC).toFixed(2) + '))' : '');
      if (t >= tSalto && t < tVolta + dVolta) { HIST.push({ x: po.x, y: po.y, r: po.r, k: po.k }); if (HIST.length > 16) HIST.shift(); } else if (HIST.length) HIST.shift();
      if (tH != null) {
        const s = t - tH, kb = forma(s, 25, 320), fl = forma(s, 8, 160);
        alvo.style.translate = (lado * 16 * et * kb + (calmo ? 0 : rnd(-3, 3) * fl)).toFixed(1) + 'px ' + (12 * et * kb).toFixed(1) + 'px'; alvo.style.rotate = (lado * 7 * kb).toFixed(2) + 'deg';
        alvo.style.filter = fT + (fl > 0.02 ? 'grayscale(' + fl.toFixed(2) + ') contrast(' + (1 + 0.8 * fl).toFixed(2) + ') brightness(' + (1 + 0.6 * fl).toFixed(2) + ')' : '');
        alvo.style.zIndex = '6';
      }
      sombra(g, P.W, P.H, 0.45 * ease(clamp(t / 260)) * sai, [{ x: CC.x + po.x, y: CC.y + po.y, rx: rC.width * 0.95, ry: rC.height * 0.8 }, { x: CT.x, y: CT.y, rx: rT.width * 0.95, ry: rT.height * 0.8 }]);
      vinheta(g, P.W, P.H, (0.3 * ease(clamp(t / 400)) + (tH != null ? 0.6 * forma(t - tH, 30, 500) : 0)) * sai);
      if (titulo) faixa(g, P.W, fx, fy, fw, fh, titulo, (dano != null && dano !== false ? 'ATK ' + dano : 'ESPADA') + ' · ULTRA', (t - 30) / 170, (t - (tSalto + 80)) / 200, ['#6b6f82', '#15141b', '#7a1020']);
      /* linhas de movimento no salto e no golpe */
      if (t > tSalto && t < tHit + 60) { const desce = t > tGolpe, ux = desce ? 0.15 * lado : (A.x - CC.x), uy = desce ? 1 : (A.y - CC.y), ul = Math.hypot(ux, uy) || 1; g.save(); g.globalAlpha = 0.5; linhasParalelas(g, ux / ul, uy / ul, P.W, P.H, 26, 'rgba(10,10,16,.55)', 5, (t / 300) % 1); g.restore(); }
      if (tH != null && t - tH < 260) { g.save(); g.globalAlpha = 1 - (t - tH) / 260; linhasVel(g, CT.x, CT.y, P.W, P.H, 60, rT.height * 0.75, 'rgba(10,10,16,.8)', 9, 1.3); g.restore(); }
      /* rastros do salto (o Cavaleiro em preto e branco) */
      if (fantasma && HIST.length > 4) for (let i = HIST.length - 4; i >= 0 && i > HIST.length - 17; i -= 4) { const h = HIST[i], a = 0.26 * (i + 1) / HIST.length; g.save(); g.globalAlpha = a; g.translate(CI.x + h.x, CI.y + h.y); g.rotate(h.r * Math.PI / 180); g.scale(h.k, h.k); g.drawImage(fantasma, -rIb.width / 2, -rIb.height / 2, rIb.width, rIb.height); g.restore(); }
      /* o chão rachando e o talho */
      if (tH != null) { const s = t - tH, a = 1 - ease(clamp((s - 650) / 300)); desenhaRachas(g, RACH, clamp(s / 180), a, clamp(3 * et, 2, 5)); corteTinta(g, S0, S1, rT.width * 0.11, clamp(s / 70), 1 - ease(clamp((s - 420) / 260))); }
      aneis(g, AN, t);
      /* a espada e o arrasto */
      const Pv = { x: CC.x + po.x + Hm.x, y: CC.y + po.y + Hm.y }, fa = fi(t);
      if (t >= tGolpe && (tH == null || t - tH < 200)) { const aa = tH == null ? 1 : 1 - (t - tH) / 200; arrasto(g, Pv.x, Pv.y, L * 0.58, L * 1.03, ang(f0 - 0.25), ang(Math.min(fa, f1)), aa, 23); }
      if (t >= tS) {
        const cresce = easeOut(clamp((t - tS) / dS)), a = t < tVolta ? 1 : 1 - ease(clamp((t - tVolta) / (dVolta * 0.8)));
        if (t < tS + dS) { const SP = pontoArte(cav, ARTE.espada); brilho(g, SP.x, SP.y, rC.width * 0.5 * (1 - cresce * 0.5), 1 - cresce, LUZ); }
        espada(g, Pv.x, Pv.y, L * (0.35 + 0.65 * cresce), ang(fa), a, t < tSalto + dSalto + 80 ? 1 : 0.4, t);
        if (t > tSalto + dSalto - 40 && t < tGolpe + 20) { const tip = { x: Pv.x + Math.cos(ang(fa)) * L, y: Pv.y + Math.sin(ang(fa)) * L }, u = (t - (tSalto + dSalto - 40)) / (tGolpe + 60 - (tSalto + dSalto - 40)); kira(g, tip.x, tip.y, L * 0.16 * Math.sin(Math.PI * clamp(u)), 1, t / 200, LUZ); }
        if (t > tVolta && t < tVolta + dVolta && Math.random() < 0.6) { const u = rnd(0.1, 1); pt(PT, { f: 'luz', x: Pv.x + Math.cos(ang(fa)) * L * u, y: Pv.y + Math.sin(ang(fa)) * L * u, vx: rnd(-30, 30), vy: -rnd(40, 90) * e, s: rnd(3, 6) * e, life: 500, cor: DOURADO }); }
      }
      passoPt(PT, dt); desenharPt(g, PT);
      if (tH != null) {
        const s = t - tH;
        if (s < 200) { const kk = s < 60 ? lerp(0.3, 1.15, s / 60) : lerp(1.15, 0.85, (s - 60) / 140); g.save(); g.fillStyle = '#ffffff'; estrelaDentada(g, CT.x, CT.y, 120 * et * kk, 12, 0.2 + s / 400, 33, 0.4); g.lineJoin = 'round'; g.lineWidth = 6 * et; g.strokeStyle = TINTA; g.stroke(); g.fill(); g.fillStyle = TINTA; estrelaDentada(g, CT.x, CT.y, 54 * et * kk, 9, 0.5, 34, 0.45); g.fill(); g.restore(); }
        if (flash > 0.01) brilho(g, CT.x, CT.y, 160 * et, flash, LUZ);
        desenharLetras(g, P, letras, CT.x + lado * rT.width * 0.15, Math.max(60, rT.top - 18 * et), s, clamp(64 * et, 36, 96), 3 * et, '#ffffff', '#d9dbe3', '#7a1020', 700);
        if (numT) numero(g, P, numT.txt, CT.x + lado * rT.width * 0.32, CT.y - rT.height * 0.12, t - numT.t0, clamp(48 * et, 30, 72));
      }
      if (usaCut) cutin(g, P.W, P.H, by, bh, img, (t - tCut) / 110, (t - (tCut + dCut - 110)) / 110, t - tCut, lado, null);
    }
    function limpar() { devolve(sC); devolve(sT); }
    return rodar(FIM, ev, desenhar, limpar, calmo).then(function () { return { dano: dano }; });
  }

  /* GOLPE: sem a armadura, o escudo fantasma dos 70% quebra na hora e o dano passa inteiro */
  function golpe(cav, de, op, calmo) {
    const W = global.innerWidth, H = global.innerHeight, rC = caixaTela(cav), CC = centro(rC), e = escDe(rC), tem = !!(de && de.isConnected && de !== cav);
    const rD = tem ? caixaTela(de) : null, CD = tem ? centro(rD) : { x: CC.x + rC.width * 0.6, y: -rC.height * 0.5 };
    const dano = op.dano == null ? 100 : op.dano, red = op.reducao != null ? op.reducao : Math.round(Efeitos.cavaleiro.regra.reducaoNormal * 100);
    const som = sonoriza(op), sC = guarda(cav), fC = filtroBase(cav), sD = tem ? guarda(de) : null;
    const dx = CC.x - CD.x, dy = CC.y - CD.y, dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl;
    const S = clamp(rC.width * 0.62, 56, 150), ES = { x: CC.x - ux * rC.height * 0.18, y: CC.y - uy * rC.height * 0.18 }, IMP = { x: CC.x - ux * rC.height * 0.08, y: CC.y - uy * rC.height * 0.08 };
    const tVem = tem ? 120 : 60, tEsc = 40, tHit = tVem + 200, FIM = tHit + 1250;
    const PT = [], AN = [];
    let tH = null, numT = null, flash = 0;
    const ev = [
      { t: tEsc, fn: function () { som('fantasma'); } },
      { t: tVem, fn: function () { som('vem'); } },
      { t: tHit, fn: function (P) {
        tH = P.t; som('pancada'); som('quebraEscudo'); flash = 1;
        P.hit(80); P.tremor = 11; P.impacto([['pos', 40]], IMP.x, IMP.y, function (g, tinta) { g.fillStyle = tinta; estrelaDentada(g, IMP.x, IMP.y, rC.height * 0.5, 12, 0.2, 3, 0.4); g.fill(); });
        lascas(PT, ES.x, ES.y, 12, e, 460, ['rgba(236,238,244,.9)', ACO, OURO]); faiscas(PT, IMP.x, IMP.y, 14, e, ['#ffffff', '#ffd0d6', VERMELHO]);
        AN.push({ t0: P.t, x: IMP.x, y: IMP.y, r0: 16 * e, r1: 200 * e, cor: '#ffffff', w: 6 * e, dur: 420 }, { t0: P.t + 50, x: IMP.x, y: IMP.y, r0: 16 * e, r1: 240 * e, cor: VERMELHO, w: 4 * e, dur: 520 });
        if (dano != null && dano !== false) numT = { t0: P.t + 80, txt: '−' + dano };
        if (op.onImpacto) { try { op.onImpacto({ dano: dano, bloqueado: 0, sofrido: dano }); } catch (x) { console.error(x); } }
      } },
      { t: tHit + 200, fn: function () { som('carimbo'); } }
    ];
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 380)) / 380));
      flash = Math.max(0, flash - dt * 3.5);
      if (tem) { const q = t < tHit ? ease(clamp((t - tVem + 80) / 200)) : 1 - ease(clamp((t - tHit) / 260)); de.style.translate = (ux * 22 * e * q).toFixed(1) + 'px ' + (uy * 22 * e * q).toFixed(1) + 'px'; de.style.zIndex = '6'; }
      if (tH != null) {
        const s = t - tH, kb = forma(s, 20, 300), fl = forma(s, 8, 220);
        cav.style.translate = (ux * 18 * e * kb + (calmo ? 0 : rnd(-3, 3) * fl)).toFixed(1) + 'px ' + (uy * 18 * e * kb).toFixed(1) + 'px'; cav.style.rotate = ((ux >= 0 ? 1 : -1) * 6 * kb).toFixed(2) + 'deg';
        cav.style.filter = fC + (fl > 0.02 ? 'brightness(' + (1 + 0.5 * fl).toFixed(2) + ') sepia(' + fl.toFixed(2) + ') saturate(' + (1 + 4 * fl).toFixed(2) + ') hue-rotate(-30deg)' : '');
      }
      cav.style.zIndex = '7';
      sombra(g, P.W, P.H, 0.35 * ease(clamp(t / 200)) * sai, [{ x: CC.x, y: CC.y, rx: rC.width * 0.95, ry: rC.height * 0.8 }].concat(tem ? [{ x: CD.x, y: CD.y, rx: rD.width * 0.9, ry: rD.height * 0.8 }] : []));
      /* o golpe vindo */
      if (t >= tVem && t < tHit + 40) { const u = easeIn(clamp((t - tVem) / (tHit - tVem))), x = lerp(CD.x, IMP.x, u), y = lerp(CD.y, IMP.y, u), l = rC.height * 0.5; g.save(); g.lineCap = 'round'; g.strokeStyle = TINTA; g.lineWidth = 12 * e; g.beginPath(); g.moveTo(x - ux * l, y - uy * l); g.lineTo(x, y); g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 6 * e; g.stroke(); g.restore(); brilho(g, x, y, 30 * e, 0.9, LUZ); }
      /* o escudo fantasma: aparece tremendo e quebra sem segurar nada */
      if (tH == null && t >= tEsc) { const u = clamp((t - tEsc) / 160); escudo(g, ES.x, ES.y, S * pop(u), 0, (0.55 + 0.25 * Math.sin(t / 30)) * u, red + '%', clamp((t - tHit + 90) / 90), 0, true); }
      else if (tH != null && t - tH < 700) { const s = (t - tH) / 1000, a = 1 - ease(clamp((t - tH - 300) / 400)); [-1, 1].forEach(function (m) { escudo(g, ES.x + (m * 120 * s + ux * 200 * s) * e, ES.y + (uy * 200 * s + 700 * s * s) * e, S, m * s * 4, a * 0.7, red + '%', 1, m, true); }); }
      aneis(g, AN, t);
      passoPt(PT, dt); desenharPt(g, PT);
      if (tH != null) {
        const s = t - tH;
        if (s < 200) { const kk = s < 60 ? lerp(0.3, 1.1, s / 60) : lerp(1.1, 0.85, (s - 60) / 140); g.save(); g.fillStyle = '#ffd0d6'; estrelaDentada(g, IMP.x, IMP.y, 90 * e * kk, 11, 0.3, 5, 0.42); g.lineJoin = 'round'; g.lineWidth = 5 * e; g.strokeStyle = TINTA; g.stroke(); g.fill(); g.fillStyle = '#ffffff'; estrelaDentada(g, IMP.x, IMP.y, 46 * e * kk, 8, 0.5, 6, 0.45); g.fill(); g.restore(); }
        if (flash > 0.01) brilho(g, IMP.x, IMP.y, 130 * e, flash, RUBI);
        if (numT) numero(g, P, numT.txt, CC.x + rC.width * 0.3, CC.y - rC.height * 0.1, t - numT.t0, clamp(50 * e, 32, 76));
        carimbar(g, P, CC.x, rC.top + rC.height * 0.45, s - 200, 'SEM ARMADURA!', clamp(28 * e, 19, 42), '#ffffff', '#ffd0d6', VERMELHO);
        if (s > 360) { const u = s - 360, a = clamp(u / 140) * (1 - ease(clamp((s - 900) / 260))); g.globalAlpha = a; textoM(g, 'DANO INTEIRO · 0% DE REDUÇÃO', clamp(CC.x, 110, P.W - 110), rC.top + rC.height * 0.45 + clamp(28 * e, 19, 42) * 0.95, clamp(12 * e, 10, 17) * pop(clamp(u / 140)), 0, '#ffffff', '#e3e5ec', TINTA); g.globalAlpha = 1; }
      }
    }
    function limpar() { devolve(sC); if (tem) devolve(sD); }
    return rodar(FIM, ev, desenhar, limpar, calmo).then(function () { return { dano: dano, bloqueado: 0, sofrido: dano }; });
  }

  /* ═════════ API ═════════ */
  function opcoes(op) { return Object.assign({ som: true, volume: 0.8, titulo: true, cutin: true }, op); }
  const calmoDe = op => op.calmo != null ? !!op.calmo : calmoSistema;
  const fimDe = op => function (r) { if (op.onFim) { try { op.onFim(r); } catch (e) { console.error(e); } } return r; };
  const Cv = Efeitos.cavaleiro = {};
  Cv.regra = { fragmentos: 1, reducaoNormal: 0.7, reducaoUltra: 0, bonusVida: 0.7, vidaNormal: 720, vidaUltra: 1220, atk: 100 };
  Cv.podeUltra = function (fragmentos) { return (fragmentos || 0) >= Cv.regra.fragmentos; };
  Cv.ultra = function (cav, op) { op = opcoes(op); if (!cav) return Promise.resolve({ vidaAntes: null, vida: null, reducao: 0 }); return ultra(cav, op, calmoDe(op)).then(fimDe(op)); };
  Cv.ataque = Cv.scalibur = function (cav, alvo, op) { op = opcoes(op); if (!cav || !alvo) return Promise.resolve({ dano: null }); return ataque(cav, alvo, op, calmoDe(op)).then(fimDe(op)); };
  Cv.golpe = function (cav, de, op) { op = opcoes(op); if (!cav) return Promise.resolve({ dano: null, bloqueado: 0, sofrido: null }); return golpe(cav, de || null, op, calmoDe(op)).then(fimDe(op)); };
  Cv.aura = function (carta, ligar, op) { if (!carta) return Promise.resolve(); if (ligar === false) { desligarAura(carta, false); return Promise.resolve(); } if (!auras.has(carta)) sonoriza(opcoes(op))('marca'); return ligarAura(carta, opcoes(op)).then(function () {}); };
  Cv.emUltra = function (carta) { const E = auras.get(carta); return !!(E && !E.saindo); };
  Cv.remover = function (carta) { desligarAura(carta, true); };
})(window);
