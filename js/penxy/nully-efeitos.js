/*!
 * Efeitos do NULLY, o artista da katana (JS puro, sem áudio externo: tudo em canvas e Web Audio)
 *   Um perfeccionista arrancado do próprio mundo, que trocou o pincel por uma katana comum: antes de cortar ele ESTUDA o golpe
 *   (linhas de construção a lápis, ângulo medido, a proporção áurea achando o ponto vital), avança rápido demais para os olhos,
 *   embainha a lâmina num mundo parado em preto e branco... e só então o corte aparece, como uma pincelada de nanquim que ele assina
 *   com o próprio selo (×× ☹). No 6, a execução: uma rajada de riscos brancos atravessando o alvo de todos os lados (uma estrela de
 *   8 pontas), depois três cortes pelo ponto vital; a carta se desmonta em pedaços e vira "OBRA-PRIMA".
 *   Estilo anime/mangá de luta frenética: faixa, cut-in do olho e do brilho correndo pela lâmina, hit-stop, câmera lenta, quadros de
 *   impacto, folhas de bordo cortadas ao meio, respingos de tinta. Som: koto, taikô, lápis riscando, saque da bainha, aço e tinta.
 *
 *   Corte Preciso . Efeitos.nully.corte(nully, alvo, { resultado })   rola o dado (D6 em 3D): 1–5 = dano (50 × dado), 6 = execução
 *   Regras ........ Efeitos.nully.regra = { execucao: [6], dano: n => 50 * n } · Efeitos.nully.executa(n) → true/false
 *   Compatível .... Efeitos.katana(alvo, { tipo: 'normal' | 'brutal' })   a chamada antiga continua funcionando (brutal = execução)
 *
 *   const r = await Efeitos.nully.corte(nully, inimigo, {
 *     resultado: dadoDoJogo,                         // 1–6 sorteado pelo jogo; sem isso o efeito sorteia
 *     onDado: ({ resultado, executa }) => {},        // quando o dado para
 *     onImpacto: ({ dano, executou }) => { executou ? eliminar(inimigo) : aplicarDano(inimigo, dano); }
 *   });   // r = { resultado, dano, executou }
 *
 * Opções: dano (o número mostrado; padrão regra.dano(resultado), null esconde) · dado (true: mostra o dado rolando; false se o jogo já
 *   mostra o dele) · esboco (true: as linhas de estudo antes do golpe) · titulo (true, false ou um texto seu para a faixa) · cutin (true:
 *   close da máscara; precisa de um <img> na carta do Nully) · som (true) · volume (0.8) · calmo (true/false; sem isso segue
 *   prefers-reduced-motion: sem hit-stop, câmera lenta, quadros piscando nem tremor) · restaurar (false: na execução a carta do alvo fica
 *   oculta no fim, o jogo remove; true: ela reaparece) · onDado() · onImpacto() · onFim().
 * Sem a carta do Nully (null), o golpe vem de fora da tela (inverter: true espelha). Os pontos da arte são frações da moldura; margens
 *   transparentes na imagem são descontadas sozinhas. Fonte dos textos: "German Beauty" se a página tiver; senão, Arial Black/Impact.
 *   O som só toca depois de um toque/clique do jogador.
 *
 * Patches da arena GOGHOS (v0.99.5), marcados com "Patch da arena":
 *   · as cartas da arena são SVG: a arte é o <image> principal da carta (a caixa na tela vem dele, e os pixels para as margens,
 *     o cut-in e os rastros vêm de um Image com a mesma arte, carregado antes do golpe);
 *   · signal (AbortSignal), encerrar() e pausado(): o golpe para junto com a série e congela enquanto o jogo está pausado.
 *   · Efeitos.prepararSom(): destrava o áudio no início da série, como fazia o katana.js que este arquivo substitui.
 *   · trava de segurança: se o tempo real (fora da pausa) passar 6 s do fim previsto, o golpe encerra e a partida segue.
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
  const TINTA = '#0d0b10', PAPEL = '#f6f1e3';
  const VERMELHO = '#e0202c', SELO_COR = '#d3202b', LAPIS = '#9cc8ff', OURO = ['#fff1b8', '#e6b34a', '#9a6a1c'];
  const HOLO = ['#ffd59e', '#f7a8c8', '#c9b6f2', '#a8e0f5', '#b8f0c8'];   // o fundo holográfico da carta
  const LUZ = '255,236,250', RUBI = '255,40,60', ACO = '230,236,250';
  const ARTE = { fenda: { x: 0.722, y: 0.275 }, olho: { x: 0.763, y: 0.285 }, tsuba: { x: 0.37, y: 0.325 }, lamina: { x: 0.42, y: 0.39 }, ponta: { x: 0.885, y: 0.525 } };   // pontos na arte do Nully (frações da moldura)
  const CORTE = { x: 0.16, y: 0.16, w: 0.84, h: 0.37 };   // o pedaço da arte do cut-in (máscara, olho e lâmina)
  try { if (document.fonts) document.fonts.load('40px "German Beauty"'); } catch (e) { /* sem a API de fontes */ }

  /* ═════════ PONTOS DA ARTE ═════════ */
  const caixas = new Map();
  // Patch da arena: a arte de uma carta é um <img> ou, nas cartas SVG da arena, o <image> principal (sem a fita de vida).
  const artesSvg = new Map();
  function arteDe(card) {
    if (!card) return { el: null, img: null };
    // v0.99.6: a arte SVG vem primeiro; as cartas da arena podem ter outros <img> (camadas de queimadura e desgaste).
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
    const a = arteDe(card), img = a.img, r = (a.el || card).getBoundingClientRect(), bb = caixaArte(img);   // Patch da arena: SVG
    const left = r.left + r.width * bb.x0, top = r.top + r.height * bb.y0, width = r.width * (bb.x1 - bb.x0), height = r.height * (bb.y1 - bb.y0);
    return { left: left, top: top, width: width, height: height, right: left + width, bottom: top + height };
  }
  function pontoArte(card, f) { const b = caixaTela(card); return { x: b.left + b.width * f.x, y: b.top + b.height * f.y }; }
  const centro = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  const escDe = r => clamp(Math.sqrt(r.width * r.height) / 260, 0.5, 1.6);
  const filtroBase = el => { const f = global.getComputedStyle(el).filter; return !f || f === 'none' ? '' : f + ' '; };
  function guarda(el) { return { el: el, translate: el.style.translate, rotate: el.style.rotate, scale: el.style.scale, filter: el.style.filter, opacity: el.style.opacity, zIndex: el.style.zIndex }; }
  function devolve(s) { ['translate', 'rotate', 'scale', 'filter', 'opacity', 'zIndex'].forEach(function (k) { s.el.style[k] = s[k]; }); }

  /* ═════════ DESENHO (NANQUIM, PAPEL E CORES HOLOGRÁFICAS) ═════════ */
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
  function escurecer(g, W, H, a, buracos) {   // penumbra de nanquim violeta, com "holofotes" nas cartas
    if (a <= 0.01) return;
    g.save(); g.globalAlpha = a; const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#1a1128'); gr.addColorStop(1, '#06040a'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1;
    for (const b of buracos) { g.save(); g.translate(b.x, b.y); g.scale(b.rx, b.ry); const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.7, 'rgba(0,0,0,1)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore(); }
    g.restore();
  }
  function vinheta(g, W, H, a, cor) {
    if (a <= 0.01) return;
    const R = Math.hypot(W, H) / 2, gr = g.createRadialGradient(W / 2, H / 2, R * 0.45, W / 2, H / 2, R * 1.05), c = cor || '120,90,200';
    gr.addColorStop(0, 'rgba(' + c + ',0)'); gr.addColorStop(0.7, 'rgba(' + c + ',' + (0.28 * a).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(8,4,14,' + (0.75 * a).toFixed(3) + ')');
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
  function kira(g, x, y, r, a, rot, cor) {   // brilho de estrela (a fenda vermelha do olho)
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


  /* ═════════ O TRAÇO DO ARTISTA ═════════ */
  function pincelada(g, A, B, w, u1, seed, a, cor, holo) {   // o corte como pincelada de nanquim: pressão no começo, pincel seco no fim
    if (u1 <= 0 || a <= 0.01 || w < 0.5) return;
    const R = sr(seed), dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux, n = 40, um = clamp(u1), corpo = 0.8;
    const J = []; for (let i = 0; i <= n; i++) J.push([R() - 0.5, R() - 0.5]);
    const perfil = v => v < 0.07 ? 0.55 + 6.4 * v : 1 - 0.58 * Math.pow((v - 0.07) / 0.93, 1.3);   // aperta forte no começo e vai afinando
    g.save(); g.globalAlpha = clamp(a); g.fillStyle = cor || TINTA; g.strokeStyle = cor || TINTA; g.lineCap = 'round';
    const uc = Math.min(um, corpo);
    g.beginPath();
    for (let i = 0; i <= n; i++) { const u = uc * i / n, ww = w * perfil(u / corpo) * (1 + J[i][0] * 0.3); i ? g.lineTo(A.x + dx * u + nx * ww, A.y + dy * u + ny * ww) : g.moveTo(A.x + dx * u + nx * ww, A.y + dy * u + ny * ww); }
    for (let i = n; i >= 0; i--) { const u = uc * i / n, ww = w * perfil(u / corpo) * (1 + J[i][1] * 0.3); g.lineTo(A.x + dx * u - nx * ww, A.y + dy * u - ny * ww); }
    g.closePath(); g.fill();
    g.beginPath(); g.arc(A.x + dx * 0.02, A.y + dy * 0.02, w * 0.75, 0, PI2); g.fill();   // a gota da pressão inicial
    if (um > corpo * 0.85) {   // fios do pincel seco, se abrindo no fim do traço
      const fim = um, wf = w * perfil(1) * 1.1;
      for (let k = 0; k < 6; k++) {
        const off = (k / 5 - 0.5) * 2 * wf * 0.9, comp = corpo + (fim - corpo) * (0.55 + R() * 0.45), lw = Math.max(0.8, w * (0.12 + R() * 0.14));
        g.lineWidth = lw; g.beginPath(); g.moveTo(A.x + dx * corpo * 0.9 + nx * off, A.y + dy * corpo * 0.9 + ny * off);
        const gap = corpo + (comp - corpo) * (0.3 + R() * 0.3);   // falha do pincel
        g.lineTo(A.x + dx * gap + nx * off * 1.1, A.y + dy * gap + ny * off * 1.1); g.moveTo(A.x + dx * (gap + 0.03) + nx * off * 1.12, A.y + dy * (gap + 0.03) + ny * off * 1.12); g.lineTo(A.x + dx * comp + nx * off * 1.2, A.y + dy * comp + ny * off * 1.2); g.stroke();
      }
    }
    if (holo) {   // o brilho holográfico da lâmina e o fio branco do aço
      const hx = A.x + dx * um, hy = A.y + dy * um, gr = g.createLinearGradient(A.x, A.y, hx, hy); HOLO.forEach((c, i) => gr.addColorStop(i / (HOLO.length - 1), c));
      g.globalAlpha = clamp(a) * holo; g.lineWidth = Math.max(1.5, w * 0.17); g.strokeStyle = gr; g.beginPath(); g.moveTo(A.x + nx * w * 0.42, A.y + ny * w * 0.42); g.lineTo(hx + nx * w * 0.2, hy + ny * w * 0.2); g.stroke();
      g.globalCompositeOperation = 'lighter'; g.lineWidth = Math.max(2, w * 0.22); g.strokeStyle = 'rgba(' + ACO + ',.4)'; g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(hx, hy); g.stroke();
      g.globalCompositeOperation = 'source-over'; g.lineWidth = Math.max(1.2, w * 0.065); g.strokeStyle = '#ffffff'; g.beginPath(); g.moveTo(A.x + dx * 0.04, A.y + dy * 0.04); g.lineTo(hx, hy); g.stroke();
    }
    g.restore();
  }
  function lapis(g, A, B, u, a, cor, tracejado, lw) {   // linha de construção, desenhada até "u"
    if (u <= 0 || a <= 0.01) return;
    const x = lerp(A.x, B.x, clamp(u)), y = lerp(A.y, B.y, clamp(u));
    g.save(); g.globalAlpha = clamp(a); g.lineCap = 'round'; if (tracejado) g.setLineDash(tracejado);
    g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(x, y); g.lineWidth = (lw || 1.4) + 2.2; g.strokeStyle = 'rgba(13,11,16,.55)'; g.stroke();
    g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(x, y); g.lineWidth = lw || 1.4; g.strokeStyle = cor || LAPIS; g.stroke();
    g.restore();
  }
  function arcoLapis(g, x, y, r, a0, a1, u, a, cor) {
    if (u <= 0 || a <= 0.01 || r < 2) return;
    g.save(); g.globalAlpha = clamp(a); g.lineCap = 'round';
    g.beginPath(); g.arc(x, y, r, a0, a0 + (a1 - a0) * clamp(u), a1 < a0); g.lineWidth = 3.6; g.strokeStyle = 'rgba(13,11,16,.55)'; g.stroke();
    g.beginPath(); g.arc(x, y, r, a0, a0 + (a1 - a0) * clamp(u), a1 < a0); g.lineWidth = 1.4; g.strokeStyle = cor || LAPIS; g.stroke();
    g.restore();
  }
  function rotulo(g, s, x, y, tam, cor, a, alinhar) {   // anotação à mão, como num caderno de estudos
    if (a <= 0.01 || tam < 4) return;
    g.save(); g.globalAlpha = clamp(a); g.font = tam + 'px ' + FONTE; g.textAlign = alinhar || 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = Math.max(2.5, tam * 0.3); g.strokeStyle = 'rgba(13,11,16,.9)'; g.strokeText(s, x, y); g.fillStyle = cor || LAPIS; g.fillText(s, x, y); g.restore();
  }
  function selo(g, x, y, s, rot, a, k, seed) {   // o hanko do Nully: ×× ☹ em vermelho, carimbado
    if (a <= 0.01 || s < 3) return;
    const R = sr(seed || 9);
    g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.rotate(rot); g.scale(k, k);
    const r = s * 0.16; g.beginPath(); g.moveTo(-s + r, -s); g.lineTo(s - r, -s); g.quadraticCurveTo(s, -s, s, -s + r); g.lineTo(s, s - r); g.quadraticCurveTo(s, s, s - r, s); g.lineTo(-s + r, s); g.quadraticCurveTo(-s, s, -s, s - r); g.lineTo(-s, -s + r); g.quadraticCurveTo(-s, -s, -s + r, -s); g.closePath();
    g.fillStyle = SELO_COR; g.fill();
    g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = PAPEL;
    g.lineWidth = s * 0.07; g.strokeRect(-s * 0.8, -s * 0.8, s * 1.6, s * 1.6);
    g.lineWidth = s * 0.16;
    [[-0.36, -0.22], [0.36, -0.22]].forEach(function (p) { const cx = p[0] * s, cy = p[1] * s, d = s * 0.17; g.beginPath(); g.moveTo(cx - d, cy - d); g.lineTo(cx + d, cy + d); g.moveTo(cx + d, cy - d); g.lineTo(cx - d, cy + d); g.stroke(); });   // ××
    g.beginPath(); g.arc(0, s * 0.5, s * 0.3, Math.PI * 1.18, Math.PI * 1.82); g.stroke();   // ☹
    g.globalCompositeOperation = 'destination-out';   // falhas de tinta do carimbo
    for (let i = 0; i < 26; i++) { g.beginPath(); g.arc((R() - 0.5) * 2 * s, (R() - 0.5) * 2 * s, s * (0.015 + R() * 0.05), 0, PI2); g.fill(); }
    g.restore();
  }
  function placaMuseu(g, P, x, y, w, a, k) {   // a plaquinha de museu: OBRA-PRIMA · por NULLY
    if (a <= 0.01) return;
    const h = w * 0.36, X = clamp(x, w / 2 + 8, P.W - w / 2 - 8), Y = clamp(y, h, P.H - h);
    g.save(); g.globalAlpha = clamp(a); g.translate(X, Y); g.scale(k, k);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-w / 2 + 5, -h / 2 + 7, w, h);
    const gr = g.createLinearGradient(0, -h / 2, 0, h / 2); gr.addColorStop(0, OURO[0]); gr.addColorStop(0.45, OURO[1]); gr.addColorStop(1, OURO[2]);
    g.fillStyle = gr; g.fillRect(-w / 2, -h / 2, w, h); g.lineWidth = Math.max(2, w * 0.02); g.strokeStyle = TINTA; g.strokeRect(-w / 2, -h / 2, w, h);
    g.strokeStyle = 'rgba(80,50,10,.6)'; g.lineWidth = 1; g.strokeRect(-w / 2 + w * 0.035, -h / 2 + w * 0.035, w - w * 0.07, h - w * 0.07);
    g.fillStyle = '#5a3d10'; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { g.beginPath(); g.arc(q[0] * (w / 2 - w * 0.06), q[1] * (h / 2 - w * 0.06), w * 0.016, 0, PI2); g.fill(); });
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2a1a05';
    g.font = Math.round(h * 0.42) + 'px ' + FONTE; g.fillText('OBRA-PRIMA', 0, -h * 0.1);
    g.font = Math.round(h * 0.2) + 'px ' + FONTE; g.fillText('por NULLY', 0, h * 0.26);
    g.restore();
  }
  function folha(g, x, y, s, rot, metade) {   // folha de bordo (a árvore vermelha da arte); metade = ±1 desenha só um lado
    if (s < 1) return;
    g.save(); g.translate(x, y); g.rotate(rot);
    if (metade) { g.beginPath(); g.rect(metade > 0 ? 0 : -s * 2, -s * 2, s * 2, s * 4); g.clip(); }
    const lob = [[-90, 1], [-35, 0.88], [22, 0.62], [158, 0.62], [215, 0.88]];
    g.beginPath();
    lob.forEach(function (l, i) {
      const a = l[0] * Math.PI / 180, b = (lob[(i + 1) % lob.length][0] + (i === lob.length - 1 ? 360 : 0)) * Math.PI / 180, m = (a + b) / 2, rn = (i === 2) ? 0.28 : 0.4;
      const px = Math.cos(a) * s * l[1], py = Math.sin(a) * s * l[1];
      i ? g.lineTo(px, py) : g.moveTo(px, py);
      g.lineTo(Math.cos(a + 0.22) * s * l[1] * 0.72, Math.sin(a + 0.22) * s * l[1] * 0.72);
      g.lineTo(Math.cos(m) * s * rn, Math.sin(m) * s * rn);
      g.lineTo(Math.cos(b - 0.22) * s * lob[(i + 1) % lob.length][1] * 0.72, Math.sin(b - 0.22) * s * lob[(i + 1) % lob.length][1] * 0.72);
    });
    g.closePath();
    const gr = g.createLinearGradient(0, -s, 0, s); gr.addColorStop(0, '#ff6a3a'); gr.addColorStop(1, '#c81e2c'); g.fillStyle = gr; g.fill();
    g.lineJoin = 'round'; g.lineWidth = Math.max(1, s * 0.12); g.strokeStyle = TINTA; g.stroke();
    g.beginPath(); g.moveTo(0, s * 0.75); g.lineTo(0, -s * 0.7); g.moveTo(0, 0); g.lineTo(Math.cos(-0.6) * s * 0.6, Math.sin(-0.6) * s * 0.6); g.moveTo(0, 0); g.lineTo(-Math.cos(-0.6) * s * 0.6, Math.sin(-0.6) * s * 0.6); g.lineWidth = Math.max(0.8, s * 0.07); g.stroke();
    g.restore();
  }

  /* ═════════ A CARTA EM PEDAÇOS (cópias recortadas com clip-path) ═════════ */
  function cortaPoligono(pg, px, py, dx, dy) {
    const A = [], B = [], lado = p => (p[0] - px) * dy - (p[1] - py) * dx;
    for (let i = 0; i < pg.length; i++) {
      const p = pg[i], q = pg[(i + 1) % pg.length], sp = lado(p), sq = lado(q);
      if (sp >= 0) A.push(p); if (sp <= 0) B.push(p);
      if ((sp > 0 && sq < 0) || (sp < 0 && sq > 0)) { const u = sp / (sp - sq), m = [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]; A.push(m); B.push(m); }
    }
    return [A, B].filter(x => x.length >= 3);
  }
  const areaPg = pg => { let s = 0; for (let i = 0; i < pg.length; i++) { const p = pg[i], q = pg[(i + 1) % pg.length]; s += p[0] * q[1] - q[0] * p[1]; } return Math.abs(s / 2); };
  function fatiar(alvo, linhas) {
    const r = alvo.getBoundingClientRect(); let polys = [[[0, 0], [r.width, 0], [r.width, r.height], [0, r.height]]];
    linhas.forEach(function (L) { const px = L.p.x - r.left, py = L.p.y - r.top, dx = Math.cos(L.a), dy = Math.sin(L.a), nv = []; polys.forEach(pg => cortaPoligono(pg, px, py, dx, dy).forEach(x => nv.push(x))); polys = nv; });
    return polys.filter(pg => areaPg(pg) > 30).map(function (pg) {
      let cx = 0, cy = 0; pg.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= pg.length; cy /= pg.length;
      const c = alvo.cloneNode(true); c.removeAttribute('id'); c.querySelectorAll('[id]').forEach(el => el.removeAttribute('id')); c.setAttribute('aria-hidden', 'true');
      c.style.inset = 'auto';
      Object.assign(c.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: '0', boxSizing: 'border-box', pointerEvents: 'none', zIndex: '99990', transition: 'none', animation: 'none', translate: '', rotate: '', scale: '', visibility: 'visible', opacity: '1',
        transformOrigin: (cx / r.width * 100).toFixed(2) + '% ' + (cy / r.height * 100).toFixed(2) + '%', clipPath: 'polygon(' + pg.map(p => (p[0] / r.width * 100).toFixed(2) + '% ' + (p[1] / r.height * 100).toFixed(2) + '%').join(',') + ')' });
      document.body.appendChild(c);
      return { el: c, cx: r.left + cx, cy: r.top + cy, vx: 0, vy: 0, vr: 0 };
    });
  }

  /* ═════════ PARTÍCULAS ═════════ */
  function pt(L, o) { L.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, ay: 0, atr: 0, life: 900, age: 0, s: 8, rot: 0, vr: 0, cor: '#fff', f: 'holo' }, o)); }
  function passoPt(L, dt) {
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i]; p.age += dt * 1000; if (p.age >= p.life) { L.splice(i, 1); continue; }
      const d = Math.exp(-p.atr * dt); p.vx *= d; p.vy = p.vy * d + p.ay * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    }
  }
  function desenharPt(g, L) {
    for (const p of L) {
      const u = p.age / p.life, k = u < 0.75 ? 1 : 1 - (u - 0.75) / 0.25, s = p.s * k;
      if (p.f === 'tinta') { const an = Math.atan2(p.vy, p.vx), sp = Math.min(3, Math.hypot(p.vx, p.vy) / 260); g.save(); g.translate(p.x, p.y); g.rotate(an); g.beginPath(); g.ellipse(0, 0, s * (1 + sp * 0.6), s, 0, 0, PI2); g.fillStyle = p.cor; g.fill(); g.beginPath(); g.arc(-s * (1.6 + sp), 0, s * 0.4, 0, PI2); g.fill(); g.restore(); }
      else if (p.f === 'mancha') { const R = sr(p.seed); g.save(); g.globalAlpha = u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4; g.fillStyle = p.cor; const r = p.s * Math.min(1, p.age / 60); g.beginPath(); g.arc(p.x, p.y, r, 0, PI2); g.fill(); for (let j = 0; j < 7; j++) { const a = R() * PI2, d = r * (1.05 + R() * 0.9), rr = r * (0.1 + R() * 0.28); g.beginPath(); g.arc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, rr, 0, PI2); g.fill(); } g.restore(); }
      else if (p.f === 'holo') faisca4(g, p.x, p.y, s, p.cor, p.rot + p.age / 300);
      else if (p.f === 'risco') { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - u; g.strokeStyle = p.cor; g.lineWidth = p.s; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); g.stroke(); g.restore(); }
      else if (p.f === 'folha') folha(g, p.x + Math.sin(p.age / 520 + p.ph) * p.s * 1.6, p.y, p.s, p.rot + Math.sin(p.age / 700 + p.ph) * 0.5, p.metade);
      else brilho(g, p.x, p.y, s * 2.5, 1 - u, p.cor);
    }
  }
  function respingosTinta(PT, A, B, n, e, vermelhos) {   // tinta voando dos dois lados do corte
    const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    for (let i = 0; i < n; i++) {
      const u = rnd(0.2, 0.85), sg = Math.random() < 0.5 ? -1 : 1, v = rnd(160, 620) * e, a = Math.atan2(ny * sg, nx * sg) + rnd(-0.6, 0.6) + (dx / L) * 0.3;
      pt(PT, { f: 'tinta', x: A.x + dx * u, y: A.y + dy * u, vx: Math.cos(a) * v + dx / L * 120 * e, vy: Math.sin(a) * v - 60 * e, ay: 1400 * e, atr: 0.5, s: rnd(2, 5.5) * e, life: rnd(500, 900), cor: Math.random() < (vermelhos || 0.15) ? VERMELHO : TINTA });
    }
  }
  function brilhosHolo(PT, A, B, n, e) { for (let i = 0; i < n; i++) { const u = rnd(0, 1); pt(PT, { f: 'holo', x: lerp(A.x, B.x, u) + rnd(-14, 14) * e, y: lerp(A.y, B.y, u) + rnd(-14, 14) * e, vx: rnd(-40, 40) * e, vy: rnd(-90, -20) * e, atr: 1.5, s: rnd(5, 11) * e, rot: rnd(0, 1), life: rnd(500, 900), cor: HOLO[i % HOLO.length] }); } }
  function manchas(PT, A, B, n, e, vermelhos) { for (let i = 0; i < n; i++) { const u = Math.random() < 0.5 ? rnd(-0.05, 0.12) : rnd(0.88, 1.05); pt(PT, { f: 'mancha', x: lerp(A.x, B.x, u) + rnd(-26, 26) * e, y: lerp(A.y, B.y, u) + rnd(-26, 26) * e, s: rnd(4, 9) * e, seed: (Math.random() * 1e5) | 0, life: rnd(900, 1400), cor: Math.random() < (vermelhos || 0.2) ? VERMELHO : TINTA }); } }
  function distLinha(p, A, B) { const dx = B.x - A.x, dy = B.y - A.y, L2 = dx * dx + dy * dy || 1, u = clamp(((p.x - A.x) * dx + (p.y - A.y) * dy) / L2, -0.3, 1.3); return Math.hypot(p.x - (A.x + dx * u), p.y - (A.y + dy * u)); }
  function cortaFolhas(PT, A, B, raio) {   // as folhas no caminho da lâmina se partem ao meio
    const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, novas = [];
    for (let i = PT.length - 1; i >= 0; i--) {
      const p = PT[i]; if (p.f !== 'folha' || p.metade || distLinha(p, A, B) > raio + p.s) continue;
      PT.splice(i, 1);
      [-1, 1].forEach(function (m) { novas.push(Object.assign({}, p, { metade: m, vx: p.vx + nx * m * 70 + rnd(-20, 20), vy: p.vy + ny * m * 70 - 40, ay: 260, vr: m * rnd(2, 4), age: 0, life: rnd(1100, 1500) })); });
    }
    novas.forEach(n => PT.push(n));
  }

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
  function cutin(g, W, H, cy, bh, img, u, sai, t, lado, exec) {   // close da máscara: o olho com a fenda vermelha e o brilho correndo pela lâmina
    const e = easeOut(clamp(u)), o = ease(clamp(sai)); if (e <= 0.001 || o >= 0.999) return;
    const desl = (1 - e) * -W * lado + o * W * lado, bw = Math.hypot(W, H) * 1.2;
    g.save(); g.translate(W / 2 + desl, cy); g.rotate(-0.07 * lado);
    g.fillStyle = TINTA; g.fillRect(-bw / 2, -bh / 2 - bh * 0.09, bw, bh * 1.18);
    g.save(); g.beginPath(); g.rect(-bw / 2, -bh / 2, bw, bh); g.clip();
    if (exec) { const gr = g.createRadialGradient(0, 0, bh * 0.2, 0, 0, bw * 0.45); gr.addColorStop(0, '#ff3a3a'); gr.addColorStop(0.35, '#9a0f1e'); gr.addColorStop(1, '#16101f'); g.fillStyle = gr; g.fillRect(-bw / 2, -bh / 2, bw, bh); }   // sol vermelho atrás dele
    else { const gr = g.createLinearGradient(-bw / 2, 0, bw / 2, 0); HOLO.forEach((c, i) => gr.addColorStop(i / (HOLO.length - 1), c)); g.fillStyle = gr; g.fillRect(-bw / 2, -bh / 2, bw, bh); }
    g.save(); g.globalAlpha = exec ? 0.22 : 0.45; linhasVel(g, 0, 0, bw, bh, 34, bh * 0.45, exec ? '#ff9aa4' : '#ffffff', 5, 1); g.restore();
    if (img && img.naturalWidth) {
      const bb = caixaArte(img), iw = img.naturalWidth, ih = img.naturalHeight, fw = (bb.x1 - bb.x0) * iw, fh = (bb.y1 - bb.y0) * ih;
      const sx = bb.x0 * iw + CORTE.x * fw, sy = bb.y0 * ih + CORTE.y * fh, sw = CORTE.w * fw, sh = CORTE.h * fh;
      const dh = bh * 1.12, dw = dh * sw / sh, dx = -dw / 2 + lado * bw * 0.015 + Math.sin(t / 300) * 3 - lado * (t % 2000) * 0.012, dy = -dh / 2;
      const Pf = f => ({ x: dx + (f.x - CORTE.x) / CORTE.w * dw, y: dy + (f.y - CORTE.y) / CORTE.h * dh });
      try { g.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh); } catch (err) { /* imagem indisponível */ }
      if (exec) { g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgba(255,120,130,.55)'; g.fillRect(dx, dy, dw, dh); g.restore(); }
      const c0 = exec ? 'rgba(22,16,31,' : (lado > 0 ? 'rgba(255,213,158,' : 'rgba(184,240,200,'), c1 = exec ? 'rgba(22,16,31,' : (lado > 0 ? 'rgba(184,240,200,' : 'rgba(255,213,158,');
      const vg = g.createLinearGradient(dx, 0, dx + dw, 0); vg.addColorStop(0, c0 + '.95)'); vg.addColorStop(0.15, c0 + '0)'); vg.addColorStop(0.85, c1 + '0)'); vg.addColorStop(1, c1 + '.95)'); g.fillStyle = vg; g.fillRect(dx - 1, -bh / 2, dw + 2, bh);
      const F = Pf(ARTE.fenda), L0 = Pf(ARTE.lamina), L1 = Pf(ARTE.ponta), cor = exec ? RUBI : RUBI;
      brilho(g, F.x, F.y, bh * (exec ? 0.3 : 0.2), clamp(u * 1.5 - 0.3), cor);
      kira(g, F.x, F.y, bh * (exec ? 0.11 : 0.08) * (0.85 + 0.15 * Math.sin(t / 45)), clamp(u * 1.5 - 0.3), t / 500);
      const q = clamp((u - 0.35) / 0.9); if (q > 0 && q < 1) { const gx = lerp(L0.x, L1.x, q), gy = lerp(L0.y, L1.y, q); brilho(g, gx, gy, bh * 0.25, 1, ACO); faisca4(g, gx, gy, bh * 0.12, '#ffffff', q * 2); }   // o brilho correndo pela lâmina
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
      let filtro = null;   // P.mono (0..1): o mundo perde a cor (o instante do iai)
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
        // Patch da arena: trava de segurança. Hit-stop e câmera lenta somam pouco mais de 2 s ao golpe; se o tempo real passar muito
        // do fim, encerra (a arena aplica o golpe pelo caminho de reserva se o impacto não tiver acontecido) e a partida segue.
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

  /* ═════════ O DADO DO CORTE PRECISO (D6 em 3D; a face da execução tem pontos vermelhos) ═════════ */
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
      g.fillStyle = regraExec(F.v) ? VERMELHO : '#1d1626';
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
      g.save(); g.fillStyle = 'rgba(16,8,24,' + (0.3 * (1 - 0.6 * alto) * Math.min(1, p * 3)).toFixed(3) + ')'; g.beginPath(); g.ellipse(x, Z.y + dS * 0.58, dS * 0.55 * (1 - 0.45 * alto), dS * 0.14 * (1 - 0.45 * alto), 0, 0, PI2); g.fill(); g.restore();   // sombra no chão
      dado3d(g, x, y, dS * k, R, brilho, cor);
    };
    return D;
  }

  /* ═════════ SOM (koto, taikô, lápis, bainha, aço e tinta) ═════════ */
  let ac, bus, ruido;
  function audio(vol) {
    const C = global.AudioContext || global.webkitAudioContext;
    if (!C) return null;
    if (!ac) {
      ac = new C(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.25;
      const mestre = ac.createGain(), lim = ac.createWaveShaper(), cl = new Float32Array(2048); mestre.gain.value = 0.85; for (let i = 0; i < 2048; i++) cl[i] = Math.tanh(1.5 * (i / 1023.5 - 1)); lim.curve = cl;
      bus = ac.createGain(); bus.connect(comp); comp.connect(mestre); mestre.connect(lim); lim.connect(ac.destination);
      const n = Math.floor(ac.sampleRate * 2.2), ir = ac.createBuffer(2, n, ac.sampleRate);   // eco de dojo de madeira
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.8); }
      const cv = ac.createConvolver(); cv.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.24; bus.connect(cv); cv.connect(wet); wet.connect(comp);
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
  function crepita(t, dur, vol, freq) {   // estalos (gotas de tinta)
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = bufRuido(); s.loop = true; f.type = 'bandpass'; f.frequency.value = freq || 2400; f.Q.value = 0.7; g.gain.setValueAtTime(0.0001, t);
    for (let x = 0; x < dur; x += 0.022) g.gain.setValueAtTime(Math.max(0.0001, Math.pow(Math.random(), 2.4) * vol * (1 - x / dur * 0.6)), t + x);
    g.gain.setValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  function metal(t, f, vol, dur) { [1, 1.47, 2.09, 2.56, 3.73].forEach(function (m, i) { if (f * m < 14000) tom(t, i % 2 ? 'triangle' : 'sine', f * m, f * m * 0.985, (dur || 0.5) / (1 + i * 0.6), vol / (1 + i * 0.8)); }); }   // chapa de metal batendo
  function ruidoEm(s, dur) { s.buffer = bufRuido(); s.loop = true; return Math.random() * 1.5; }
  function passagem(t, dur, fa, fp, fb, q, vol, pk) {   // lâmina cortando o ar: o tom sobe até a passagem e cai logo depois (Doppler)
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), o = ruidoEm(s, dur);
    f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(fa, t); f.frequency.exponentialRampToValueAtTime(fp, t + dur * pk); f.frequency.exponentialRampToValueAtTime(fb, t + dur);
    env(g, t, dur * pk, dur, vol); s.connect(f); f.connect(g); g.connect(bus); s.start(t, o); s.stop(t + dur + 0.02);
  }
  function tinido(t, base, dur, vol) { [1, 2.756, 5.404, 8.933].forEach(function (m, i) { const f = base * m; if (f > 15000) return; const d = dur / (1 + i * 0.9), a = vol / (1 + i * 0.7); tom(t, 'sine', f, f, d, a); tom(t, 'sine', f * 1.004, f * 1.004, d, a * 0.6); }); }   // o aço vibrando
  function koto(t, f, vol, dur) { tom(t, 'triangle', f, f * 0.997, dur || 0.9, vol, [f * 6, f * 2], 0.003); tom(t, 'sine', f * 2, f * 2, (dur || 0.9) * 0.45, vol * 0.35); sopro(t, 0.012, f * 4, f * 3, 2, vol * 0.5, 0.1); }   // corda beliscada
  function saque(t) {   // a lâmina raspando na bainha
    const dur = 0.2, s = ac.createBufferSource(), f = ac.createBiquadFilter(), am = ac.createGain(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain(), o = ruidoEm(s, dur);
    f.type = 'bandpass'; f.Q.value = 12; f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(7500, t + dur);
    am.gain.value = 0.55; lfo.frequency.value = 85; lg.gain.value = 0.45; lfo.connect(lg); lg.connect(am.gain);
    env(g, t, dur * 0.5, dur, 0.2); s.connect(f); f.connect(am); am.connect(g); g.connect(bus); s.start(t, o); s.stop(t + dur + 0.02); lfo.start(t); lfo.stop(t + dur + 0.02);
    tinido(t + dur - 0.02, 2600, 0.5, 0.05);
  }
  const Som = {
    olho(t) { tom(t, 'sine', 2400, 3100, 0.26, 0.05); tom(t + 0.05, 'sine', 3700, 3700, 0.3, 0.025); },
    faixa(t) { tom(t, 'sine', 170, 48, 0.2, 0.4); sopro(t, 0.14, 900, 3200, 0.9, 0.26, 0.05); tom(t + 0.01, 'square', 660, 660, 0.05, 0.03); },
    lancaDado(t) { sopro(t, 0.2, 900, 2600, 1, 0.14, 0.2); },
    quica(t, i) { const v = 0.55 / (1 + (i || 0) * 0.7); sopro(t, 0.05, 1500, 900, 5, v * 0.6, 0.05); tom(t, 'sine', 580, 390, 0.07, v * 0.5); tom(t, 'triangle', 1250, 950, 0.03, v * 0.2); },
    resultado(t, v) { koto(t, 440, 0.12); koto(t + 0.09, 587.3, 0.1); if (v >= 4) koto(t + 0.18, 659.3, 0.09); },
    execucao(t) { tom(t, 'sine', 96, 40, 0.8, 0.55); sopro(t, 0.14, 700, 160, 0.8, 0.3, 0.03, 'lowpass'); [659.3, 587.3, 493.9, 440, 329.6].forEach(function (f, i) { koto(t + 0.1 + i * 0.075, f, 0.11 - i * 0.012, 1.2); }); tinido(t + 0.05, 880, 1.6, 0.04); },
    cutin(t) { [1760, 2640, 3520].forEach(function (f, i) { tom(t + i * 0.012, 'sine', f, f * 0.995, 0.5 / (i + 1), 0.06 / (i + 1)); }); sopro(t, 0.28, 1200, 6500, 0.8, 0.14, 0.25, 'highpass'); },
    saque(t) { saque(t); },
    rabisco(t, n) { for (let i = 0; i < (n || 5); i++) { const d = i * rnd(0.06, 0.11); sopro(t + d, rnd(0.05, 0.1), rnd(2600, 3400), rnd(4200, 5600), 2.5, 0.07, 0.3); } },   // o lápis riscando o estudo
    traco(t) { sopro(t, 0.08, 3000, 5200, 3, 0.05, 0.4); },
    dash(t) { passagem(t, 0.14, 900, 4400, 1400, 3, 0.5, 0.55); passagem(t, 0.16, 300, 950, 260, 1, 0.34, 0.5); tom(t, 'sine', 150, 50, 0.16, 0.22); },
    silencio(t, d) { tom(t, 'sine', 3900, 3900, d, 0.016, null, d * 0.6); tom(t, 'sine', 55, 52, d, 0.06, null, d * 0.5); },   // o mundo parado
    chin(t) { sopro(t, 0.008, 5200, 5200, 0.7, 0.32, 0.2, 'highpass'); tom(t, 'square', 2300, 1800, 0.025, 0.045); tinido(t, 2900, 0.7, 0.05); },   // a lâmina de volta na bainha
    corte(t, k) {   // o corte aparecendo (k: 0.2–1, a força do dado)
      const v = rnd(0.94, 1.06), ti = t + 0.005;
      sopro(ti, 0.006, 5000, 5000, 0.7, 0.4 + 0.15 * k, 0.2, 'highpass'); sopro(ti, 0.1 + 0.05 * k, 6000, 900, 0.9, 0.45 + 0.25 * k, 0.08);
      tom(ti, 'sine', 170 * v, 55, 0.14 + 0.15 * k, 0.25 + 0.3 * k); tinido(ti, 1700 * v, 1.0, 0.07 + 0.04 * k);
      sopro(ti + 0.02, 0.2 + 0.1 * k, 1800, 380, 0.8, 0.12 + 0.12 * k, 0.05, 'lowpass'); crepita(ti + 0.02, 0.18 + 0.1 * k, 0.12 + 0.1 * k, 2600);   // tinta espirrando
    },
    corteExec(t, i) {
      const v = 1 + i * 0.08, ti = t + 0.005;
      sopro(ti, 0.006, 4200, 4200, 0.7, 0.5, 0.2, 'highpass'); sopro(ti, 0.13, 5500, 600, 0.8, 0.6, 0.06); sopro(ti + 0.01, 0.025, 1800 * v, 1500 * v, 4, 0.4, 0.1);
      tom(ti, 'sine', 130 * v, 30, 0.45, 0.6); tom(ti, 'triangle', 260 * v, 70, 0.1, 0.22); tinido(ti, 1300 * v, 1.3, 0.1);
      sopro(ti + 0.02, 0.3, 1600, 300, 0.8, 0.22, 0.05, 'lowpass'); crepita(ti + 0.02, 0.3, 0.22, 2400);
    },
    desmonta(t) { tom(t, 'sine', 110, 40, 0.5, 0.35); for (let i = 0; i < 7; i++) { const d = rnd(0.05, 0.75); sopro(t + d, 0.03, 2400, 1500, 2, rnd(0.08, 0.16), 0.1); tom(t + d, 'triangle', rnd(300, 600), 150, 0.06, 0.05); } passagem(t + 0.1, 0.5, 1000, 1100, 350, 0.8, 0.14, 0.2); },
    selo(t) { tom(t, 'sine', 120, 50, 0.2, 0.36); sopro(t, 0.09, 700, 200, 0.8, 0.22, 0.05, 'lowpass'); sopro(t + 0.01, 0.05, 3000, 2000, 1, 0.05, 0.2); },
    placa(t) { tinido(t, 1318.5, 1.6, 0.05); tinido(t + 0.12, 1760, 1.4, 0.035); koto(t + 0.05, 659.3, 0.06, 1.4); },
    volta(t) { passagem(t, 0.18, 700, 3000, 900, 2.5, 0.28, 0.5); },
    raio(t, i) { const k = 1 + (i || 0) * 0.07; passagem(t, 0.085, 1200 * k, 5200 * k, 1800 * k, 3.5, 0.26, 0.5); passagem(t, 0.09, 380 * k, 1100 * k, 360 * k, 1, 0.14, 0.5); },   // cada passada da rajada
    tink(t, i) { sopro(t, 0.006, 5200, 5200, 0.7, 0.16, 0.2, 'highpass'); tinido(t, 2300 + (i || 0) * 140, 0.32, 0.03); tom(t, 'sine', 160, 70, 0.07, 0.12); }
  };
  function sonoriza(op) { return function (nome, a) { if (!op.som || !audio(op.volume)) return; try { Som[nome](ac.currentTime + 0.01, a); } catch (e) { console.error(e); } }; }

  /* ═════════ REGRAS ═════════ */
  function regra() { return (Efeitos.nully && Efeitos.nully.regra) || {}; }
  function regraExec(n) { const r = regra().execucao || [6]; return r.indexOf(Math.round(n)) >= 0; }
  function danoDe(n) { const f = regra().dano; return typeof f === 'function' ? f(n) : 50 * n; }
  function textoExec() { const r = (regra().execucao || [6]).slice().sort(); return r.length > 1 ? r.slice(0, -1).join(', ') + ' OU ' + r[r.length - 1] : String(r[0]); }
  function graus(a) { const d = Math.abs(Math.atan2(Math.sin(a), Math.abs(Math.cos(a)))) * 180 / Math.PI; return d.toFixed(1).replace('.', ',') + '°'; }

  /* ═════════ CORTE PRECISO ═════════ */
  function corte(nu, alvo, op, calmo) {
    const W = global.innerWidth, H = global.innerHeight, rT = caixaTela(alvo), CT = centro(rT), et = escDe(rT);
    const tem = !!(nu && nu.isConnected), rN = tem ? caixaTela(nu) : null, CN = tem ? centro(rN) : { x: op.inverter ? W + 80 : -80, y: CT.y - rT.height * 0.2 }, e = tem ? escDe(rN) : et;
    const valor = op.resultado >= 1 && op.resultado <= 6 ? Math.round(op.resultado) : 1 + Math.floor(Math.random() * 6), exec = regraExec(valor);
    const dano = exec ? null : (op.dano !== undefined ? op.dano : danoDe(valor)), k = exec ? 1 : clamp(valor / 5, 0.2, 1);
    const som = sonoriza(op), img = tem ? arteDe(nu).img : null, sT = guarda(alvo), fT = filtroBase(alvo), vis0 = alvo.style.visibility, sN = tem ? guarda(nu) : null, fN = tem ? filtroBase(nu) : '', tr0 = tem ? nu.style.transition : '';
    if (tem) nu.style.transition = 'none';   // sem transição de CSS atrapalhando a corrida
    const lado = CT.x >= CN.x ? 1 : -1, aC = lado > 0 ? 0.62 : Math.PI - 0.62;
    const V = { x: rT.left + rT.width * 0.5, y: rT.top + rT.height * 0.382 };   // o ponto vital: a proporção áurea da moldura
    const Pc = exec ? V : { x: rT.left + rT.width * (0.5 + 0.05 * lado), y: rT.top + rT.height * 0.56 };
    const meia = Math.hypot(rT.width, rT.height) * (exec ? 0.6 : 0.5 + 0.1 * k);
    const LIN = (exec ? [aC, aC + Math.PI / 3, aC - Math.PI / 3] : [aC]).map(function (a, i) { const s = i % 2 ? -1 : 1, c = Math.cos(a) * s, sn = Math.sin(a) * s; return { a: a, p: Pc, A: { x: Pc.x - c * meia, y: Pc.y - sn * meia }, B: { x: Pc.x + c * meia, y: Pc.y + sn * meia }, seed: 11 + i * 7 }; });
    const wC = (exec ? 32 : 12 + 22 * k) * et;
    /* a corrida: até depois do alvo (ou para o lado, se não couber na tela) */
    const rEl = tem ? nu.getBoundingClientRect() : null;
    let D = { x: 0, y: 0 };
    if (tem) {
      const dx = CT.x - CN.x, dy = CT.y - CN.y, dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl, ext = (r, ux, uy) => Math.abs(ux) * r.width / 2 + Math.abs(uy) * r.height / 2;
      const cabe = p => p.x - rN.width / 2 >= 4 && p.x + rN.width / 2 <= W - 4 && p.y - rN.height / 2 >= 4 && p.y + rN.height / 2 <= H - 4;
      let E = { x: CT.x + ux * (ext(rT, ux, uy) + ext(rN, ux, uy) + 10), y: CT.y + uy * (ext(rT, ux, uy) + ext(rN, ux, uy) + 10) };
      if (!cabe(E)) { const s = CT.x < W / 2 ? 1 : -1, E2 = { x: CT.x + s * (rT.width / 2 + rN.width / 2 + 12), y: CT.y + rT.height * 0.06 }; E = cabe(E2) ? E2 : { x: clamp(E.x, rN.width / 2 + 4, W - rN.width / 2 - 4), y: clamp(E.y, rN.height / 2 + 4, H - rN.height / 2 - 4) }; }
      D = { x: E.x - CN.x, y: E.y - CN.y };
    }
    let fantasma = null;   // o Nully em tons holográficos, para os rastros da corrida
    if (img && img.naturalWidth) { fantasma = tela(rEl.width * 1.5, rEl.height * 1.5); const fg = fantasma.getContext('2d'); try { fg.drawImage(img, 0, 0, fantasma.width, fantasma.height); fg.globalCompositeOperation = 'source-atop'; const gr = fg.createLinearGradient(0, 0, fantasma.width, fantasma.height); HOLO.forEach((c, i) => gr.addColorStop(i / (HOLO.length - 1), c)); fg.globalAlpha = 0.72; fg.fillStyle = gr; fg.fillRect(0, 0, fantasma.width, fantasma.height); } catch (err) { fantasma = null; } }
    /* tempos */
    const usaDado = op.dado !== false, usaCut = op.cutin !== false && !calmo && !!img, usaEsb = op.esboco !== false;
    const titulo = op.titulo === false ? null : (op.titulo === true || op.titulo == null ? 'CORTE PRECISO' : String(op.titulo));
    const tLanca = usaDado ? 260 : 120, tPousa = usaDado ? tLanca + 820 : 140, tCut = tPousa + 220, dCut = exec ? 860 : 600;
    /* a rajada da execução: ele atravessa o alvo de vários lados (os riscos desenham uma estrela de 8 pontas) e só então para */
    const RAJ = [];
    if (exec) {
      const Rr = Math.max(rT.width, rT.height) * 0.62 + (tem ? rN.width * 0.25 : 40 * et), th0 = Math.atan2(CN.y - V.y, CN.x - V.x), durs = calmo ? [150, 140, 160] : [110, 85, 75, 66, 60, 55, 55, 85];
      let t0 = 0, prev = tem ? { x: CN.x, y: CN.y } : { x: V.x + Math.cos(th0) * Rr * 1.6, y: V.y + Math.sin(th0) * Rr * 1.6 }, th = th0 + Math.PI;
      durs.forEach(function (d, i) {
        const fimP = i === durs.length - 1 && tem ? { x: CN.x + D.x, y: CN.y + D.y } : { x: V.x + Math.cos(th) * Rr, y: V.y + Math.sin(th) * Rr };
        const ab = { x: fimP.x - prev.x, y: fimP.y - prev.y }, l2 = ab.x * ab.x + ab.y * ab.y || 1, uV = clamp(((V.x - prev.x) * ab.x + (V.y - prev.y) * ab.y) / l2, 0.05, 0.95), l = Math.sqrt(l2);
        RAJ.push({ A: prev, B: fimP, t0: t0, d: d, uV: uV, ux: ab.x / l, uy: ab.y / l, tx: null });
        prev = fimP; t0 += d + (calmo ? 50 : 0); th += Math.PI * 0.75;
      });
    }
    const dRaj = RAJ.length ? RAJ[RAJ.length - 1].t0 + RAJ[RAJ.length - 1].d + 30 : 0;
    const tEsb = usaCut ? tCut + dCut - 120 : tPousa + 200, dEsb = usaEsb ? (exec ? 860 : 560) : 0, tDash = tEsb + dEsb + 120, dDash = exec ? dRaj : 120, tPara = tDash + (exec ? dRaj : 0);
    const tChin = tDash + dDash + (exec ? 440 : 300) - (calmo ? 120 : 0), tCorte = tChin + 130;
    const cortes = exec ? [tCorte, tCorte + 110, tCorte + 220] : [tCorte], tSolta = tCorte + 520, tSelo = exec ? tCorte + 980 : tCorte + 380, tPlaca = tCorte + 1180;
    const tVolta = tem ? (exec ? tCorte + 780 : tCorte + 440) : 1e9, dVolta = 320, FIM = exec ? tCorte + 2650 : tCorte + 1450;
    const fh = clamp(Math.min(W, H) * 0.085, 40, 64), fw = Math.min(W - 24, fh * 7.6), fy = clamp(Math.min(tem ? rN.top : 1e9, rT.top) - fh * 0.85, fh * 0.75 + 6, H - fh), fx = tem ? (CN.x + CT.x) / 2 : CT.x;
    const bh = clamp(Math.min(W, H) * 0.24, 86, 200), by = clamp(tem ? (CN.y + CT.y) / 2 : CT.y, bh * 0.62 + 6, H - bh * 0.62 - 6);
    const dS = clamp((tem ? rN.width : rT.width) * 0.32, 32, 84), base = tem ? { r: rN, c: CN } : { r: rT, c: CT }, ladoZ = base.c.x < W / 2 ? 1 : -1, zx0 = base.c.x + ladoZ * (base.r.width * 0.5 + dS * 1.35);
    const Z = { x: clamp(zx0 >= dS * 1.3 && zx0 <= W - dS * 1.3 ? zx0 : base.c.x - ladoZ * (base.r.width * 0.5 + dS * 1.35), dS * 1.3, W - dS * 1.3), y: clamp(base.c.y + base.r.height * 0.1, dS * 1.6 + 60, H - dS * 2) };
    const FE = tem ? pontoArte(nu, ARTE.fenda) : null, TS = tem ? pontoArte(nu, ARTE.tsuba) : null;
    const PT = [], AN = [];
    let tDado = null, tC = [], pecas = null, letras = null, lChin = null, flash = 0, tamZ = 40, jitT = null, jitD = { x: 0, y: 0 };
    const dado = usaDado ? criaDado({ x: base.c.x, y: base.c.y - base.r.height * 0.1 }, Z, dS, valor, tLanca, tPousa - tLanca, function (nome, i) { som('quica', i); }) : null;
    for (let i = 0; i < 6; i++) pt(PT, { f: 'folha', x: rnd(0.05, 0.95) * W, y: rnd(-0.1, 0.5) * H, vx: rnd(-14, 14), vy: rnd(18, 34), s: rnd(6, 10) * e, rot: rnd(0, 6), vr: rnd(-0.6, 0.6), ph: rnd(0, 6), life: FIM + 2000 });
    const extraCorte = i => (g, tinta) => { const L = LIN[i]; pincelada(g, L.A, L.B, wC * 1.25, 1, L.seed, 1, tinta, 0); };
    const ev = [
      { t: 60, fn: function (P) { som('olho'); if (FE) AN.push({ t0: P.t, x: FE.x, y: FE.y, r0: 5 * e, r1: 60 * e, cor: VERMELHO, w: 3 * e, dur: 420 }); } },
      { t: 100, fn: function () { if (titulo) som('faixa'); } },
      { t: tCut, fn: function () { if (usaCut) { som('cutin'); } } },
      { t: tCut + dCut - 300, fn: function () { if (usaCut) som('saque'); } },
      { t: tPara, fn: function () { som('silencio', (tCorte - tPara) / 1000 + 0.1); } },
      { t: tDash, fn: function (P) { if (!exec) som('dash'); if (tem) AN.push({ t0: P.t, x: CN.x, y: CN.y, r0: 10 * e, r1: 120 * e, cor: '#ffffff', w: 4 * e, dur: 300 }); } },
      { t: tDash + dDash - 10, fn: function () { const L = LIN[0], u = 0.93; pt(PT, { f: 'folha', x: lerp(L.A.x, L.B.x, u), y: lerp(L.A.y, L.B.y, u) - 30 * e, vx: rnd(-6, 6), vy: 22, s: 10 * e, rot: rnd(0, 6), vr: 0.3, ph: 0, life: 6000 }); } },   // uma folha caindo bem no caminho do corte
      { t: tChin, fn: function (P) { som('chin'); lChin = P.t; } }
    ];
    if (usaDado) {
      ev.push({ t: tLanca, fn: function () { som('lancaDado'); } });
      ev.push({ t: tPousa, fn: function (P) { tDado = P.t; som(exec ? 'execucao' : 'resultado', valor); AN.push({ t0: P.t, x: Z.x, y: Z.y, r0: dS * 0.6, r1: 320 * e, cor: exec ? VERMELHO : HOLO[2], w: 5 * e, dur: 520 }); if (exec) for (let i = 0; i < 12; i++) { const a = rnd(0, PI2), v = rnd(120, 420) * e; pt(PT, { f: 'holo', cor: i % 2 ? '#fff' : '#ff8a96', x: Z.x, y: Z.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 3, s: rnd(6, 12) * e, rot: rnd(0, 1), life: rnd(300, 600) }); } } });
    }
    ev.push({ t: tPousa, fn: function () { if (op.onDado) { try { op.onDado({ resultado: valor, executa: exec }); } catch (x) { console.error(x); } } } });
    RAJ.forEach(function (r, i) {
      ev.push({ t: tDash + r.t0, fn: function () { som('raio', i); } });
      ev.push({ t: tDash + r.t0 + r.uV * r.d, fn: function (P) {
        r.tx = P.t; jitT = P.t; jitD = { x: r.ux, y: r.uy }; som('tink', i);
        if (!calmo) { P.tremor = Math.max(P.tremor, 3 + i * 0.5); if (i < RAJ.length - 1) P.hit(16); }
        for (let j = 0; j < (calmo ? 3 : 7); j++) { const an = Math.atan2(r.uy, r.ux) + rnd(-0.5, 0.5) + (j % 2 ? Math.PI : 0), v = rnd(260, 700) * et; pt(PT, { f: 'risco', x: V.x, y: V.y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, atr: 3, s: rnd(1.6, 3) * et, life: rnd(160, 300), cor: j % 3 ? '#ffffff' : HOLO[(i + j) % HOLO.length] }); }
        cortaFolhas(PT, r.A, r.B, 18 * et);
      } });
    });
    if (usaEsb) [0, 0.3, 0.55, 0.8].forEach(function (f, i) { ev.push({ t: tEsb + dEsb * f, fn: function () { som(i === 0 ? 'rabisco' : 'traco', 4); } }); });
    cortes.forEach(function (tc, i) {
      ev.push({ t: tc, fn: function (P) {
        tC[i] = P.t; const L = LIN[i], ult = i === cortes.length - 1;
        if (exec) { som('corteExec', i); P.hit(70 + 25 * i); P.impacto(ult ? [['pos', 36], ['neg', 32], ['inv', 30]] : [['pos', 34], ['neg', 28]], Pc.x, Pc.y, extraCorte(i)); P.tremor = Math.max(P.tremor, 9 + 4 * i); }
        else { som('corte', k); P.hit(90 + 50 * k); P.impacto(k > 0.5 ? [['pos', 40], ['neg', 36]] : [['pos', 36]], Pc.x, Pc.y, extraCorte(0)); P.lento(420 + 120 * k, 0.3, 100); P.tremor = 6 + 9 * k; }
        flash = 1;
        if (i === 0) { pecas = fatiar(alvo, LIN); alvo.style.visibility = 'hidden'; pecas.forEach(function (pc) { pc.sg = Math.sign((pc.cx - Pc.x) * Math.sin(aC) - (pc.cy - Pc.y) * Math.cos(aC)) || 1; }); }
        respingosTinta(PT, L.A, L.B, Math.round((exec ? 14 : 6 + 14 * k)), et, exec ? 0.3 : 0.12); manchas(PT, L.A, L.B, Math.round(exec ? 5 : 2 + 4 * k), et, exec ? 0.35 : 0.15); brilhosHolo(PT, L.A, L.B, Math.round(exec ? 8 : 4 + 6 * k), et); cortaFolhas(PT, L.A, L.B, 26 * et);
        AN.push({ t0: P.t, x: Pc.x, y: Pc.y, r0: 16 * et, r1: (exec ? 230 : 120 + 120 * k) * et, cor: exec ? VERMELHO : '#ffffff', w: 6 * et, dur: 480 });
        if (ult) {
          const txt = exec ? 'ZAN ZAN ZAN!!' : 'ZAN!', base = exec ? clamp(70 * et, 40, 100) : clamp((48 + 34 * k) * et, 32, 110), w0 = medir(P.g, txt, base); tamZ = w0 > P.W * 0.88 ? base * P.W * 0.88 / w0 : base;
          if (exec) P.lento(760, 0.25, 120);
          letras = letrasDe(P.g, txt, tamZ, exec ? 13 : 7);
          if (op.onImpacto) { try { op.onImpacto({ resultado: valor, dano: dano, executou: exec }); } catch (x) { console.error(x); } }
        }
      } });
    });
    if (exec) {
      ev.push({ t: tSolta, fn: function (P) { som('desmonta'); if (pecas) pecas.forEach(function (pc) { const dx = pc.cx - V.x, dy = pc.cy - V.y, d = Math.hypot(dx, dy) || 1, v = rnd(160, 300) * et; pc.vx = dx / d * v; pc.vy = dy / d * v - (dy < 0 ? 260 : 80) * et; pc.vr = rnd(60, 200) * (dx >= 0 ? 1 : -1); pc.t0 = P.t; }); respingosTinta(PT, LIN[1].A, LIN[1].B, 10, et, 0.4); } });
      ev.push({ t: tSelo, fn: function () { som('selo'); } });
      ev.push({ t: tPlaca, fn: function () { som('placa'); } });
    } else ev.push({ t: tSelo, fn: function () { som('selo'); } });
    if (tem) ev.push({ t: tVolta, fn: function () { som('volta'); } });

    function rajada(g, P, s0) {   // os riscos brancos cruzando o alvo, o Nully piscando na ponta de cada um
      const wb = (tem ? rN.width : rT.width) * 0.12;
      if (!calmo && s0 < dDash) { g.save(); g.globalAlpha = 0.28; linhasVel(g, V.x, V.y, P.W, P.H, 44, Math.min(P.W, P.H) * 0.12, '#ffffff', (s0 / 45) | 0, 1); g.restore(); }
      RAJ.forEach(function (r, i) {
        const s = s0 - r.t0; if (s < 0) return;
        const a = s < r.d ? 1 : 1 - ease(clamp((s - r.d) / 220)); if (a <= 0.01) return;
        const u1 = clamp(s / r.d), u0 = s < r.d ? Math.max(0, u1 - 0.75) : lerp(0.25, 1, ease(clamp((s - r.d) / 200)));
        const H0 = { x: lerp(r.A.x, r.B.x, u0), y: lerp(r.A.y, r.B.y, u0) }, H1 = { x: lerp(r.A.x, r.B.x, u1), y: lerp(r.A.y, r.B.y, u1) }, nx = -r.uy, ny = r.ux;
        const faixaR = (w, cor, al) => { g.globalAlpha = a * al; g.fillStyle = cor; g.beginPath(); g.moveTo(H0.x + nx * w * 0.12, H0.y + ny * w * 0.12); g.lineTo(H1.x + nx * w, H1.y + ny * w); g.lineTo(H1.x + r.ux * w * 1.6, H1.y + r.uy * w * 1.6); g.lineTo(H1.x - nx * w, H1.y - ny * w); g.lineTo(H0.x - nx * w * 0.12, H0.y - ny * w * 0.12); g.closePath(); g.fill(); };
        g.save(); faixaR(wb * 1.35, TINTA, 0.45); faixaR(wb, '#ffffff', 0.95);
        g.globalAlpha = a * 0.9; g.lineWidth = Math.max(1.5, wb * 0.18); g.lineCap = 'round'; g.strokeStyle = HOLO[i % HOLO.length]; g.beginPath(); g.moveTo(H0.x + nx * wb * 0.55, H0.y + ny * wb * 0.55); g.lineTo(H1.x + nx * wb * 0.7, H1.y + ny * wb * 0.7); g.stroke(); g.restore();
        if (fantasma && s < r.d + 80) { const al = s < r.d ? 0.75 : 0.75 * (1 - (s - r.d) / 80), gw = rEl.width * 0.64, gh = rEl.height * 0.64; g.save(); g.globalAlpha = al; g.translate(H1.x, H1.y); g.rotate(clamp(r.ux, -1, 1) * 0.12); g.drawImage(fantasma, -gw / 2, -gh / 2, gw, gh); g.restore(); }
        if (r.tx != null) { const sb = P.t - r.tx; if (sb >= 0 && sb < 200) { brilho(g, V.x, V.y, (calmo ? 60 : 110) * et, 1 - sb / 200, LUZ); faisca4(g, V.x, V.y, (calmo ? 14 : 26) * et * (1 - sb / 200), '#ffffff', Math.atan2(r.uy, r.ux) + Math.PI / 4); } }
      });
    }
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 420)) / 420)), parado = t >= tPara + 40 && t < tCorte;
      flash = Math.max(0, flash - dt * 4);
      P.mono = t < tPara ? 0 : (t < tCorte ? ease(clamp((t - tPara) / 140)) : 1 - ease(clamp((t - tCorte) / 260)));
      /* o Nully: o olho acende, ele corre até depois do alvo, espera de costas, embainha e volta */
      let up = 0, emE = false;
      if (tem) {
        up = t < tDash ? 0 : t < tDash + dDash ? (exec ? 0 : ease((t - tDash) / dDash)) : t < tVolta ? 1 : 1 - ease(clamp((t - tVolta) / dVolta));
        nu.style.opacity = exec && t >= tDash && t < tDash + dDash ? '0' : '';
        emE = t >= tDash + dDash && t < tVolta;
        const prep = t < tDash ? ease(clamp((t - tEsb) / 300)) : 0, tre = calmo || t >= tDash ? 0 : 1.2 * prep;
        nu.style.translate = (D.x * up - lado * 6 * prep * e + rnd(-tre, tre)).toFixed(1) + 'px ' + (D.y * up + rnd(-tre, tre)).toFixed(1) + 'px';
        nu.style.scale = String(1 + 0.05 * Math.sin(Math.PI * clamp((t - tDash) / dDash)) * (t >= tDash && t < tDash + dDash ? 1 : 0) + 0.03 * prep);
        nu.style.rotate = ((t >= tDash && t < tVolta + dVolta ? lado * 4 * (1 - clamp((t - tVolta) / dVolta)) : 0)).toFixed(2) + 'deg';
        nu.style.zIndex = up > 0 ? '7' : '';
        const gl = Math.max(prep, up > 0 && up < 1 ? 1 : 0);
        nu.style.filter = fN + (gl > 0.02 ? 'drop-shadow(0 0 ' + (16 * gl).toFixed(1) + 'px rgba(247,168,200,' + (0.9 * gl).toFixed(2) + '))' : '');
      }
      /* o alvo: treme no estudo, depois fica parado (já cortado, mas ainda não sabe) */
      if (!pecas) { const est = t > tEsb && t < tDash ? clamp((t - tEsb) / 300) : 0, sh = calmo ? 0 : 1.2 * est * et, jb = jitT != null ? forma(t - jitT, 10, 80) * 7 * et : 0; alvo.style.translate = (rnd(-sh, sh) + jitD.x * jb).toFixed(1) + 'px ' + (rnd(-sh, sh) + jitD.y * jb).toFixed(1) + 'px'; alvo.style.filter = fT + (est > 0.02 ? 'drop-shadow(0 0 ' + (10 * est).toFixed(1) + 'px rgba(' + RUBI + ',' + (0.6 * est).toFixed(2) + '))' : ''); }
      /* os pedaços */
      if (pecas) {
        const s0 = t - tC[0];
        pecas.forEach(function (pc) {
          let tx = 0, ty = 0, rt = 0, op1 = 1;
          if (!exec) { const f = forma(s0, 35, 300 + 200 * k), gap = (3 + 9 * k) * et, slip = (4 + 12 * k) * et, nx = Math.sin(aC), ny = -Math.cos(aC); tx = (nx * gap + Math.cos(aC) * slip * -1) * pc.sg * f; ty = (ny * gap + Math.sin(aC) * slip * -1) * pc.sg * f; }
          else if (pc.t0 == null) { const ch = tC.filter(x => x != null).length, f = forma(s0, 25, 900); tx = (pc.cx - V.x) * 0.03 * ch * f; ty = (pc.cy - V.y) * 0.03 * ch * f; }
          else { const s = (t - pc.t0) / 1000; tx = (pc.cx - V.x) * 0.09 + pc.vx * s; ty = (pc.cy - V.y) * 0.09 + pc.vy * s + 0.5 * 1100 * et * s * s; rt = pc.vr * s; op1 = 1 - ease(clamp((t - pc.t0 - 650) / 450)); }
          pc.el.style.translate = tx.toFixed(1) + 'px ' + ty.toFixed(1) + 'px'; pc.el.style.rotate = rt.toFixed(2) + 'deg'; pc.el.style.opacity = op1.toFixed(3);
          pc.el.style.filter = flash > 0.02 ? 'brightness(' + (1 + 1.6 * flash).toFixed(2) + ')' : '';
        });
        if (!exec && s0 > 300 + 500 * k + 300) { pecas.forEach(pc => pc.el.remove()); pecas = null; alvo.style.visibility = vis0; alvo.style.translate = ''; }
      }
      if (!pecas && tC[0] != null && !exec) { const s = t - tC[0], kb = forma(s, 30, 260); alvo.style.filter = fT + (kb > 0.05 ? 'brightness(' + (1 + 0.5 * kb).toFixed(2) + ')' : ''); }
      /* fundo */
      const buracos = [{ x: CT.x, y: CT.y, rx: rT.width * 0.95, ry: rT.height * 0.82 }]; if (tem) buracos.push({ x: CN.x + D.x * up, y: CN.y + D.y * up, rx: rN.width * 0.95, ry: rN.height * 0.82 }); if (dado && t < tDash + 200) buracos.push({ x: Z.x, y: Z.y, rx: dS * 2.4, ry: dS * 2.2 });
      escurecer(g, P.W, P.H, (0.5 * ease(clamp(t / 260)) + (parado ? 0.15 : 0)) * sai, buracos);
      vinheta(g, P.W, P.H, (0.35 * ease(clamp(t / 400)) + (tC[0] != null ? 0.7 * forma(t - tC[0], 30, 500) : 0)) * sai, exec && tC[0] != null ? '170,20,40' : null);
      if (parado) { g.fillStyle = 'rgba(246,241,227,' + (0.07 * ease(clamp((t - tDash) / 200))).toFixed(3) + ')'; g.fillRect(0, 0, P.W, P.H); }   // o instante parado: papel
      /* o olho acendendo no começo */
      if (FE && t > 60 && t < 700) { const u = (t - 60) / 640; kira(g, FE.x, FE.y, rN.width * 0.11 * Math.sin(Math.PI * u), 1, t / 300); }
      aneis(g, AN, t);
      if (titulo) faixa(g, P.W, fx, fy, fw, fh, titulo, usaDado ? '1~5 DANO · ' + textoExec() + ' EXECUÇÃO' : (exec ? 'EXECUÇÃO' : 'ATK 50!'), (t - 100) / 170, (t - (tEsb + 80)) / 200, ['#f1ebff', '#8e7cf0', '#2a1d52']);
      /* o dado */
      if (dado && t >= tLanca) {
        const daA = 1 - ease(clamp((t - tDash) / 240)), br = t >= tPousa ? 0.55 + 0.45 * Math.sin((t - tPousa) / 70) : 0;
        if (daA > 0.01) { g.save(); g.globalAlpha = daA; dado.desenhar(g, t, br * daA, exec ? RUBI : '201,182,242'); g.restore(); }
        if (t < tPousa + 420) { const a = clamp((t - tLanca) / 150) * (1 - ease(clamp((t - tPousa - 220) / 200))); g.globalAlpha = a; textoM(g, textoExec() + ' = EXECUÇÃO', clamp(Z.x, 90, P.W - 90), Z.y - dS * 1.45, clamp(16 * e, 12, 22), -0.04, '#ffffff', '#ffd0d6', VERMELHO); g.globalAlpha = 1; }
        if (tDado != null && daA > 0.01) { const s = t - tDado, a = daA * clamp(s / 120), txt = exec ? 'EXECUÇÃO!' : (dano != null ? '−' + dano : 'CORTE'), tam = clamp((exec ? 30 : 28) * e, 20, 44), mw = medir(g, txt, tam) / 2 + 10; g.globalAlpha = a; textoM(g, txt, clamp(Z.x, mw, P.W - mw), Z.y + dS * 1.1, tam * pop(clamp(s / 180)), -0.05, '#ffffff', exec ? '#ffd0d6' : '#e9e2ff', exec ? VERMELHO : '#5b46c8'); g.globalAlpha = 1; }
      }
      /* cut-in */
      if (usaCut) cutin(g, P.W, P.H, by, bh, img, (t - tCut) / 100, (t - (tCut + dCut - 100)) / 100, t - tCut, lado, exec);
      /* o estudo: linhas de construção a lápis, o ângulo, a proporção áurea e o ponto vital */
      if (usaEsb && t > tEsb && t < tCorte + 300) {
        const u = clamp((t - tEsb) / dEsb), aE = (t < tCorte ? 1 : 1 - ease(clamp((t - tCorte) / 260))) * clamp((t - tEsb) / 120), sub = (a, b) => clamp((u - a) / (b - a));
        const L0 = LIN[0], ax = rT.width * 0.62;
        if (!exec) {
          lapis(g, { x: Pc.x - ax, y: Pc.y }, { x: Pc.x + ax, y: Pc.y }, sub(0, 0.35), aE * 0.9);
          lapis(g, L0.A, L0.B, sub(0.15, 0.7), aE, '#ff5a6a', [7, 6], 1.8);
          arcoLapis(g, Pc.x, Pc.y, 30 * et, lado > 0 ? 0 : Math.PI, aC, sub(0.55, 0.8), aE);
          rotulo(g, graus(aC), Pc.x + (lado > 0 ? 44 : -44) * et, Pc.y + 14 * et, clamp(15 * et, 11, 20), LAPIS, aE * sub(0.7, 0.85), lado > 0 ? 'left' : 'right');
          [0.18, 0.82].forEach(function (f) { const q = { x: lerp(L0.A.x, L0.B.x, f), y: lerp(L0.A.y, L0.B.y, f) }, nx = -Math.sin(aC) * 8 * et, ny = Math.cos(aC) * 8 * et; lapis(g, { x: q.x - nx, y: q.y - ny }, { x: q.x + nx, y: q.y + ny }, sub(0.75, 0.95), aE); });
        } else {
          lapis(g, { x: V.x, y: rT.top - 14 * et }, { x: V.x, y: rT.bottom + 14 * et }, sub(0, 0.3), aE * 0.8);
          lapis(g, { x: rT.left - 14 * et, y: V.y }, { x: rT.right + 14 * et, y: V.y }, sub(0.05, 0.35), aE * 0.8);
          const rx = rT.left - 18 * et; lapis(g, { x: rx, y: rT.top }, { x: rx, y: rT.bottom }, sub(0.1, 0.4), aE);   // régua da proporção áurea
          [rT.top, V.y, rT.bottom].forEach(function (yy) { lapis(g, { x: rx - 6 * et, y: yy }, { x: rx + 6 * et, y: yy }, sub(0.3, 0.45), aE); });
          rotulo(g, 'φ', rx - 12 * et, V.y, clamp(20 * et, 14, 28), LAPIS, aE * sub(0.35, 0.5), 'right');
          const rv = rT.width * 0.16; arcoLapis(g, V.x, V.y, rv, -Math.PI / 2, Math.PI * 1.5, sub(0.3, 0.6), aE, '#ff5a6a'); arcoLapis(g, V.x, V.y, rv * 0.45, -Math.PI / 2, Math.PI * 1.5, sub(0.4, 0.62), aE, '#ff5a6a');
          const tPV = clamp(13 * et, 10, 18), cabeD = V.x + rv + 8 * et + medir(g, 'PONTO VITAL', tPV) < P.W - 6; rotulo(g, 'PONTO VITAL', cabeD ? V.x + rv + 8 * et : V.x - rv - 8 * et, V.y - rv - 4 * et, tPV, '#ff8a96', aE * sub(0.55, 0.72), cabeD ? 'left' : 'right');
          LIN.forEach(function (L, i) { lapis(g, L.A, L.B, sub(0.5 + i * 0.1, 0.8 + i * 0.07), aE, '#ff5a6a', [7, 6], 1.8); });
          rotulo(g, '60°', V.x + Math.cos(aC + Math.PI / 6) * rv * 1.9, V.y + Math.sin(aC + Math.PI / 6) * rv * 1.9, clamp(13 * et, 10, 18), LAPIS, aE * sub(0.85, 1));
        }
      }
      /* o instante parado: a linha do corte já está lá, só que fina e vermelha */
      if (t > tPara && t < tCorte + 60) { const a = clamp((t - tPara) / 150); LIN.forEach(function (L) { g.save(); g.globalAlpha = a * (0.55 + 0.35 * Math.sin(t / 60)); g.lineCap = 'round'; g.strokeStyle = 'rgba(' + RUBI + ',1)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(L.A.x, L.A.y); g.lineTo(L.B.x, L.B.y); g.stroke(); g.restore(); }); }
      /* a corrida: faixa branca, rastros holográficos, linhas de movimento */
      if (exec && t >= tDash && t < tDash + dDash + 320) rajada(g, P, t - tDash);
      if (tem && !exec && t > tDash - 10 && t < tDash + dDash + 260) {
        const s = t - tDash, a = 1 - ease(clamp((s - dDash) / 260)), p = Math.min(1, up), H0 = { x: CN.x, y: CN.y }, Hc = { x: CN.x + D.x * p, y: CN.y + D.y * p }, dl = Math.hypot(D.x, D.y) || 1, nx = -D.y / dl, ny = D.x / dl, w = rN.width * 0.32;
        g.save(); g.globalAlpha = a * 0.85; g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(H0.x + nx * 2, H0.y + ny * 2); g.lineTo(Hc.x + nx * w, Hc.y + ny * w); g.lineTo(Hc.x - nx * w, Hc.y - ny * w); g.lineTo(H0.x - nx * 2, H0.y - ny * 2); g.closePath(); g.fill(); g.restore();
        if (fantasma) for (let i = 1; i <= 5; i++) { const ui = p - i * 0.17; if (ui <= 0) break; g.save(); g.globalAlpha = a * 0.5 * (1 - i / 6); g.drawImage(fantasma, rEl.left + D.x * ui, rEl.top + D.y * ui, rEl.width, rEl.height); g.restore(); }
        if (!calmo && s < dDash + 120) { g.globalAlpha = 0.35 * a; linhasParalelas(g, D.x / dl, D.y / dl, P.W, P.H, 26, '#ffffff', 3, s / 30); g.globalAlpha = 1; }
      }
      if (tem && t > tVolta && t < tVolta + dVolta + 200 && fantasma) { const p = 1 - up, a = 1 - ease(clamp((t - tVolta - dVolta) / 200)); for (let i = 1; i <= 4; i++) { const ui = 1 - (p - i * 0.2); if (ui >= 1 || p - i * 0.2 <= 0) break; g.save(); g.globalAlpha = a * 0.4 * (1 - i / 5); g.drawImage(fantasma, rEl.left + D.x * ui, rEl.top + D.y * ui, rEl.width, rEl.height); g.restore(); } }
      if (!tem && !exec && t > tDash - 10 && t < tDash + 300) { const s = t - tDash, a = 1 - ease(clamp((s - 100) / 200)), x0 = op.inverter ? P.W + 40 : -40, x1 = lerp(x0, op.inverter ? -40 : P.W + 40, ease(clamp(s / 120))), w = rT.height * 0.16; g.save(); g.globalAlpha = a * 0.9; g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x0, CT.y - 2); g.lineTo(x1, CT.y - w); g.lineTo(x1, CT.y + w); g.lineTo(x0, CT.y + 2); g.closePath(); g.fill(); g.restore(); }
      /* "chin": a lâmina volta para a bainha */
      if (lChin != null && t - lChin < 900) {
        const s = t - lChin, a = 1 - ease(clamp((s - 600) / 300)), px = tem ? TS.x + D.x : CT.x + rT.width * 0.4 * (op.inverter ? -1 : 1), py = tem ? TS.y + D.y : rT.top;
        kira(g, px, py, 22 * e * Math.sin(Math.PI * clamp(s / 260)), 1, s / 200, ACO);
        g.globalAlpha = a; textoM(g, 'chin.', clamp(px + 30 * e, 40, P.W - 40), clamp(py - 26 * e, 20, P.H - 20), clamp(22 * e, 15, 30) * pop(clamp(s / 140)), -0.12, '#ffffff', '#c9cfdc', '#5b46c8'); g.globalAlpha = 1;
      }
      /* os cortes: pinceladas de nanquim com o fio de aço e o brilho holográfico */
      LIN.forEach(function (L, i) {
        if (tC[i] == null) return;
        const s = t - tC[i], u1 = clamp(s / (exec ? 55 : 70)), a = 1 - ease(clamp((s - (exec ? 560 - i * 110 : 520)) / 380)), ho = clamp(1 - s / 700);
        pincelada(g, L.A, L.B, wC, u1, L.seed, a, TINTA, ho);
        if (s < 200) { const hx = lerp(L.A.x, L.B.x, u1), hy = lerp(L.A.y, L.B.y, u1); brilho(g, hx, hy, 70 * et, 1 - s / 200, LUZ); }
      });
      if (flash > 0.01) brilho(g, Pc.x, Pc.y, (exec ? 200 : 120 + 80 * k) * et, flash, LUZ);
      passoPt(PT, dt); desenharPt(g, PT);
      /* letras, dano, selo e plaquinha */
      const tU = tC[cortes.length - 1];
      if (tU != null) {
        const s = t - tU, zx = CT.x - lado * rT.width * 0.25, zy = Math.max(60, rT.top - 18 * et);
        desenharLetras(g, P, letras, exec ? CT.x : zx, zy, s, tamZ, 3 * et, '#ffffff', exec ? '#ffd0d6' : '#e9e2ff', exec ? VERMELHO : '#5b46c8', exec ? 900 : 700);
        if (!exec && dano != null) numero(g, P, '−' + dano, CT.x - lado * rT.width * 0.3, CT.y - rT.height * 0.1, s - 100, clamp((34 + 18 * k) * et, 26, 70));
      }
      if (!exec && t > tSelo) { const s = t - tSelo, B = { x: lerp(LIN[0].A.x, LIN[0].B.x, 0.86), y: lerp(LIN[0].A.y, LIN[0].B.y, 0.86) }, mS = clamp(18 * et, 13, 28) * 1.5, sx = clamp(B.x, mS, P.W - mS), sy = clamp(B.y, mS, P.H - mS), kk = s < 120 ? lerp(2, 0.9, ease(s / 120)) : lerp(0.9, 1, clamp((s - 120) / 100)); selo(g, sx, sy, clamp(18 * et, 13, 28), -0.18 * lado, 1 - ease(clamp((s - 700) / 300)), kk, 5); }
      if (exec && t > tSelo) { const s = t - tSelo, kk = s < 140 ? lerp(2.4, 0.9, ease(s / 140)) : lerp(0.9, 1, clamp((s - 140) / 120)); selo(g, CT.x, CT.y - rT.height * 0.06, clamp(54 * et, 34, 80), -0.12, 1 - ease(clamp((s - 1100) / 400)), kk, 7); if (s < 160) brilho(g, CT.x, CT.y, 140 * et, 1 - s / 160, '255,120,120'); }
      if (exec && t > tPlaca) { const s = t - tPlaca, a = clamp(s / 140) * (1 - ease(clamp((s - 900) / 400))), dy = (1 - easeOut(clamp(s / 260))) * -30 * et; placaMuseu(g, P, CT.x, CT.y + rT.height * 0.3 + dy, clamp(180 * et, 130, 250), a, 1); }
    }
    function limpar() {
      if (pecas) pecas.forEach(pc => pc.el.remove());
      devolve(sT); alvo.style.visibility = exec && !op.restaurar ? 'hidden' : vis0;
      if (tem) { devolve(sN); nu.style.transition = tr0; }
    }
    return rodar(FIM, ev, desenhar, limpar, calmo, op).then(function () { return { resultado: valor, dano: dano, executou: exec }; });
  }

  /* ═════════ API ═════════ */
  function opcoes(op) { return Object.assign({ som: true, volume: 0.8, titulo: true, cutin: true, dado: true, esboco: true }, op); }
  const calmoDe = op => op.calmo != null ? !!op.calmo : calmoSistema;
  const fimDe = op => function (r) { if (op.onFim) { try { op.onFim(r); } catch (e) { console.error(e); } } return r; };
  const Nu = Efeitos.nully = {};
  Nu.regra = { execucao: [6], dano: function (n) { return 50 * n; } };
  Nu.executa = function (n) { return regraExec(n); };
  Nu.corte = Nu.ataque = function (nully, alvo, op) { op = opcoes(op); if (!alvo) return Promise.resolve({ resultado: null, dano: null, executou: false }); return carregaArtes([nully, alvo]).then(function () { return corte(nully || null, alvo, op, calmoDe(op)); }).then(fimDe(op)); };   // Patch da arena: arte SVG carregada antes
  // Patch da arena: destrava o áudio no gesto de início da série (a katana antiga fazia isso; a arena chama ao começar).
  Efeitos.prepararSom = function () { try { audio(0.8); } catch (_) { /* o efeito visual funciona sem áudio */ } };
  Efeitos.katana = function (alvo, op) {   // a chamada antiga: Efeitos.katana(carta, { tipo: 'normal' | 'brutal' })
    op = op || {}; const brutal = op.tipo === 'brutal';
    const o = Object.assign({ dado: false, titulo: false, cutin: brutal, esboco: brutal, resultado: brutal ? 6 : 3, dano: null, restaurar: true }, op);
    return Nu.corte(op.de || op.nully || null, alvo, o).then(function () {});
  };
})(window);
