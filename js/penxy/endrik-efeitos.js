/*!
 * Efeitos do ENDRIK, o garoto do ferro-velho e o seu tubarão de metal (JS puro, sem áudio externo: tudo em canvas e Web Audio)
 *   Anime/mangá de luta frenética em cores chapadas com contorno de nanquim: sonar, mira travando, cut-in do olho vermelho e da
 *   lente roxa carregando, faixa com o nome do golpe, o tubarão mecânico "nadando" pelo ar (água, bolhas, jato), mordida com hit-stop,
 *   câmera lenta, quadros de impacto, o canhão da boca disparando, o dado em 3D do Devorador e a bocarra fechando sobre a tela.
 *   Som: sonar, servos, bipes, laser, jato, água, metal mastigando e o "tã-dã... tã-dã" de tubarão chegando.
 *
 *   Metal Shark ... Efeitos.endrik.ataque(endrik, alvo, { dano: 250 })          o tubarão sai da carta, morde o alvo, dispara o canhão e volta
 *   Devorador ..... Efeitos.endrik.devorador(endrik, assassino, { resultado })   passiva: derrotado, o Endrik solta o tubarão contra quem o eliminou;
 *                   o dado decide: 1 ou 2 = o tubarão devora e elimina o oponente na hora · 3 a 6 = o oponente escapa e o tubarão vira sucata
 *   Aura .......... Efeitos.endrik.aura(endrik, true | false)                   uma barbatana circulando na água em volta da carta (a passiva está armada)
 *   Regras ........ Efeitos.endrik.regra = { devora: [1, 2] } · Efeitos.endrik.devora(n) → true/false
 *
 *   await Efeitos.endrik.ataque(endrik, inimigo, { onImpacto: () => aplicarDano(inimigo, 250) });
 *   const r = await Efeitos.endrik.devorador(endrik, quemMatou, {
 *     resultado: dadoDoJogo,                       // 1–6 sorteado pelo jogo; sem isso o efeito sorteia
 *     onDado: ({ resultado, devora }) => {},       // quando o dado para
 *     onImpacto: ({ devorou }) => { if (devorou) eliminar(quemMatou); }
 *   });   // r = { resultado, devorou }
 *
 * Opções gerais: som (true) · volume (0.8) · titulo (true, false ou um texto seu para a faixa) · cutin (true: close do olho e da lente;
 *   precisa de um <img> na carta) · calmo (true/false; sem isso segue prefers-reduced-motion: sem hit-stop, câmera lenta, quadros piscando
 *   nem tremor) · onImpacto() · onFim().
 * ataque: dano (número mostrado na mordida; padrão 250, null esconde) · laser (true: o canhão da boca dispara depois da mordida)
 * devorador: resultado (1–6) · onDado({ resultado, devora }) · onImpacto({ devorou }) · restaurar (false: no fim a carta do Endrik fica oculta e,
 *   se foi devorado, a do oponente também; o jogo remove. true: as duas reaparecem, útil em testes). Sem assassino (null), o tubarão sai,
 *   não acha ninguém e vira sucata. Retorna Promise<{ resultado, devorou }>.
 * aura: a barbatana e o selo ficam dentro do elemento da carta: ele deve conter um <img> com a arte e não ter overflow:hidden.
 * Os pontos da arte são frações da moldura (o olho, a lente, a boca); margens transparentes na imagem são descontadas sozinhas.
 * Fonte dos textos: usa "German Beauty" se a página tiver essa fonte; senão, Arial Black/Impact. O som só toca depois de um toque/clique do jogador.
 *
 * Patches da arena GOGHOS (v0.99.6), marcados com "Patch da arena":
 *   · as cartas da arena são SVG: a arte é o <image> principal da carta (a caixa na tela vem dele, e os pixels para as margens,
 *     o cut-in e o contorno vêm de um Image com a mesma arte, carregado antes do golpe). A aura recebe da arena a camada que fica
 *     exatamente sobre a arte pintada, com um <img> da mesma arte (ArenaCardEffects.artHost);
 *   · signal (AbortSignal), encerrar() e pausado(): o golpe para junto com a série e congela enquanto o jogo está pausado;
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
  const TINTA = '#0d0b14', PAPEL = '#f4f8fa';
  const VERMELHO = '#e8324a', CIANO = '#7fe3f0', METAL = '#6b7380', METAL2 = '#a9b2be', DENTE = '#fdf1cf', GENGIVA = '#c2385a';
  const PELE = ['#8fd3e3', '#c6f0f7', '#f6fbfc'];   // o tubarão: dorso, flanco e barriga
  const LUZ = '140,235,250', LILAS = '176,128,255', RUBI = '255,46,66';
  const ARTE = { olho: { x: 0.668, y: 0.258 }, lente: { x: 0.655, y: 0.418 }, boca: { x: 0.567, y: 0.413 }, estrela: { x: 0.714, y: 0.612 } };   // pontos na arte do Endrik (frações da moldura)
  const CORTE = { x: 0.24, y: 0.15, w: 0.74, h: 0.35 };   // o pedaço da arte que aparece no cut-in (olho, dentes e lente)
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
  function escurecer(g, W, H, a, buracos) {   // penumbra azul-marinho (fundo do mar), deixando "holofotes" sobre as cartas
    if (a <= 0.01) return;
    g.save(); g.globalAlpha = a; const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#071a2b'); gr.addColorStop(1, '#03060d'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1;
    for (const b of buracos) { g.save(); g.translate(b.x, b.y); g.scale(b.rx, b.ry); const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.7, 'rgba(0,0,0,1)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore(); }
    g.restore();
  }
  function vinheta(g, W, H, a, cor) {
    if (a <= 0.01) return;
    const R = Math.hypot(W, H) / 2, gr = g.createRadialGradient(W / 2, H / 2, R * 0.45, W / 2, H / 2, R * 1.05), c = cor || '20,120,170';
    gr.addColorStop(0, 'rgba(' + c + ',0)'); gr.addColorStop(0.7, 'rgba(' + c + ',' + (0.3 * a).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(4,14,30,' + (0.75 * a).toFixed(3) + ')');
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
  function kira(g, x, y, r, a, rot, cor) {   // brilho de estrela (o olho vermelho piscando)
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

  /* ═════════ O TUBARÃO DE METAL ═════════ */
  const DOBRA = [0.15, 0.085], BOCA_T = [0.45, 0.085];   // dobradiça da mandíbula · o ponto da mordida (frações do corpo)
  function emTub(x, y, s, ang, p) {   // um ponto do tubarão (frações do corpo) na tela
    const f = Math.cos(ang) < 0 ? -1 : 1, c = Math.cos(ang), si = Math.sin(ang), px = p[0] * s, py = p[1] * s * f;
    return { x: x + px * c - py * si, y: y + px * si + py * c };
  }
  function poseHorizontal(a, lim) { const c = Math.cos(a), el = Math.atan2(Math.sin(a), Math.abs(c)), e2 = clamp(el, -lim, lim); return c >= 0 ? e2 : Math.PI - e2; }   // deixa o corpo mais deitado (tubarão em pé fica estranho)
  function centroPelaBoca(M, ang, s) { const b = emTub(0, 0, s, ang, BOCA_T); return { x: M.x - b.x, y: M.y - b.y }; }   // onde fica o corpo para a boca cair em M
  function lenteTub(o) { const a = 0.1 + 0.62 * clamp(o.boca || 0); return [0.19 + Math.cos(a * 0.45) * 0.25, 0.088 + Math.sin(a * 0.45) * 0.25]; }
  function tubarao(g, x, y, s, ang, o) {   // o tubarão mecânico de perfil, apontando para "ang"; a barriga fica sempre para baixo
    o = o || {};
    if (s < 6) return;
    const t = o.t || 0, flip = Math.cos(ang) < 0 ? -1 : 1, J = 0.1 + 0.62 * clamp(o.boca || 0), cauda = Math.sin(t / 85) * 0.22 * (o.nado == null ? 1 : o.nado);
    const LW = 0.017, Hn = DOBRA;
    g.save(); g.translate(x, y); g.rotate(ang); g.scale(s, s * flip); if (o.esticar) g.scale(1 + o.esticar, 1 - o.esticar * 0.6);
    g.lineJoin = 'round'; g.lineCap = 'round';
    const tinta = (w) => { g.lineWidth = w || LW; g.strokeStyle = TINTA; g.stroke(); };
    const gira = (p, a) => { const dx = p[0] - Hn[0], dy = p[1] - Hn[1], c = Math.cos(a), si = Math.sin(a); return [Hn[0] + dx * c - dy * si, Hn[1] + dx * si + dy * c]; };
    /* jato de propulsão (atrás de tudo) */
    if (o.jato > 0.01) {
      const L = (0.2 + 0.05 * Math.sin(t / 19) + 0.04 * Math.random()) * o.jato, bx = -0.5, by = 0.115;
      brilho(g, bx - L * 0.45, by, L * 0.95, 0.8 * clamp(o.jato), LUZ);
      g.beginPath(); g.moveTo(bx, by - 0.04); g.quadraticCurveTo(bx - L * 0.55, by - 0.035, bx - L, by); g.quadraticCurveTo(bx - L * 0.55, by + 0.035, bx, by + 0.04); g.closePath();
      g.fillStyle = CIANO; g.fill(); tinta(LW * 0.75);
      g.beginPath(); g.moveTo(bx, by - 0.02); g.quadraticCurveTo(bx - L * 0.35, by - 0.014, bx - L * 0.6, by); g.quadraticCurveTo(bx - L * 0.35, by + 0.014, bx, by + 0.02); g.closePath(); g.fillStyle = '#fff'; g.fill();
    }
    /* cauda (balançando) */
    g.save(); g.translate(-0.38, 0); g.rotate(cauda); g.translate(0.38, 0);
    g.beginPath(); g.moveTo(-0.36, -0.05); g.quadraticCurveTo(-0.47, -0.13, -0.63, -0.33); g.quadraticCurveTo(-0.57, -0.14, -0.52, -0.01); g.quadraticCurveTo(-0.56, 0.1, -0.61, 0.23); g.quadraticCurveTo(-0.47, 0.12, -0.36, 0.05); g.closePath();
    let gr = g.createLinearGradient(0, -0.33, 0, 0.23); gr.addColorStop(0, PELE[0]); gr.addColorStop(1, PELE[1]); g.fillStyle = gr; g.fill(); tinta();
    g.beginPath(); g.moveTo(-0.5, -0.2); g.lineTo(-0.56, -0.13); g.moveTo(-0.52, 0.12); g.lineTo(-0.57, 0.08); g.lineWidth = LW * 0.6; g.strokeStyle = TINTA; g.stroke();   // emendas de chapa
    g.restore();
    /* barbatana do dorso */
    g.beginPath(); g.moveTo(0.05, -0.19); g.quadraticCurveTo(-0.04, -0.31, -0.13, -0.44); g.quadraticCurveTo(-0.12, -0.28, -0.18, -0.16); g.closePath();
    gr = g.createLinearGradient(0, -0.44, 0, -0.16); gr.addColorStop(0, PELE[0]); gr.addColorStop(1, PELE[1]); g.fillStyle = gr; g.fill(); tinta();
    g.beginPath(); g.moveTo(-0.115, -0.4); g.quadraticCurveTo(-0.105, -0.28, -0.15, -0.18); g.lineWidth = LW * 1.6; g.strokeStyle = METAL2; g.stroke();   // borda de metal
    /* propulsor embaixo da cauda */
    g.beginPath(); g.moveTo(-0.33, 0.085); g.lineTo(-0.46, 0.085); g.lineTo(-0.5, 0.068); g.lineTo(-0.5, 0.162); g.lineTo(-0.46, 0.145); g.lineTo(-0.33, 0.145); g.closePath();
    gr = g.createLinearGradient(0, 0.07, 0, 0.16); gr.addColorStop(0, METAL2); gr.addColorStop(1, METAL); g.fillStyle = gr; g.fill(); tinta(LW * 0.8);
    g.beginPath(); g.moveTo(-0.4, 0.085); g.lineTo(-0.4, 0.145); g.lineWidth = LW * 0.6; g.stroke();
    /* dentro da boca: escuro, com o canhão e a lente roxa */
    const Lf = gira([0.47, 0.085], J), Lc = gira([0.3, 0.118], J);
    g.beginPath(); g.moveTo(Hn[0], Hn[1]); g.quadraticCurveTo(0.33, 0.1, 0.5, 0.045); g.lineTo(Lf[0], Lf[1]); g.quadraticCurveTo(Lc[0], Lc[1], Hn[0], Hn[1]); g.closePath();
    g.fillStyle = '#3b0d1f'; g.fill();
    g.save(); g.clip();
    g.save(); g.translate(0.19, 0.088); g.rotate(J * 0.45);
    g.beginPath(); g.rect(-0.05, -0.036, 0.27, 0.072); gr = g.createLinearGradient(0, -0.036, 0, 0.036); gr.addColorStop(0, METAL2); gr.addColorStop(0.5, '#d9dfe6'); gr.addColorStop(1, METAL); g.fillStyle = gr; g.fill(); tinta(LW * 0.8);
    g.beginPath(); g.moveTo(0.06, -0.036); g.lineTo(0.06, 0.036); g.moveTo(0.13, -0.036); g.lineTo(0.13, 0.036); g.lineWidth = LW * 0.6; g.stroke();
    g.beginPath(); g.arc(0.25, 0, 0.043, 0, PI2); g.fillStyle = METAL; g.fill(); tinta(LW * 0.8);
    gr = g.createRadialGradient(0.243, -0.008, 0, 0.25, 0, 0.03); gr.addColorStop(0, '#efe6ff'); gr.addColorStop(0.45, '#9b6bff'); gr.addColorStop(1, '#3b1690'); g.beginPath(); g.arc(0.25, 0, 0.029, 0, PI2); g.fillStyle = gr; g.fill();
    g.restore(); g.restore();
    /* o corpo */
    const corpo = () => { g.beginPath(); g.moveTo(0.53, 0.0); g.bezierCurveTo(0.47, -0.15, 0.22, -0.215, 0.0, -0.2); g.bezierCurveTo(-0.17, -0.185, -0.31, -0.09, -0.4, -0.045); g.lineTo(-0.4, 0.045); g.bezierCurveTo(-0.3, 0.1, -0.12, 0.19, 0.05, 0.185); g.quadraticCurveTo(0.12, 0.17, Hn[0], Hn[1]); g.quadraticCurveTo(0.33, 0.1, 0.5, 0.045); g.closePath(); };
    corpo(); gr = g.createLinearGradient(0, -0.21, 0, 0.05); gr.addColorStop(0, PELE[0]); gr.addColorStop(0.55, PELE[1]); gr.addColorStop(1, PELE[1]); g.fillStyle = gr; g.fill();
    g.save(); corpo(); g.clip();
    g.beginPath(); g.moveTo(0.56, 0.03); g.quadraticCurveTo(0.1, 0.0, -0.42, 0.025); g.lineTo(-0.42, 0.3); g.lineTo(0.56, 0.3); g.closePath(); g.fillStyle = PELE[2]; g.fill();   // barriga branca
    g.beginPath(); g.moveTo(0.4, -0.16); g.quadraticCurveTo(0.1, -0.215, -0.25, -0.14); g.lineWidth = 0.03; g.strokeStyle = 'rgba(255,255,255,.55)'; g.stroke();   // brilho no dorso
    g.beginPath(); g.moveTo(-0.1, -0.215); g.quadraticCurveTo(-0.16, 0.0, -0.13, 0.2); g.lineWidth = LW * 0.6; g.strokeStyle = TINTA; g.stroke();   // emenda de chapa
    for (let k = 0; k < 4; k++) { const yy = -0.15 + k * 0.09, xx = -0.135 + Math.abs(yy) * 0.12; g.beginPath(); g.arc(xx + 0.022, yy, 0.009, 0, PI2); g.fillStyle = METAL; g.fill(); }   // rebites
    g.beginPath(); g.moveTo(-0.3, -0.115); g.lineTo(-0.19, -0.135); g.lineTo(-0.18, -0.045); g.lineTo(-0.31, -0.03); g.closePath(); g.fillStyle = METAL2; g.fill(); g.lineWidth = LW * 0.7; g.strokeStyle = TINTA; g.stroke();   // remendo de sucata
    [[-0.285, -0.1], [-0.205, -0.115], [-0.2, -0.06], [-0.29, -0.045]].forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 0.008, 0, PI2); g.fillStyle = METAL; g.fill(); });
    g.beginPath(); g.rect(-0.41, -0.06, 0.04, 0.12); g.fillStyle = METAL; g.fill();   // anel de metal na cauda
    for (let k = 0; k < 3; k++) { const gx = 0.085 - k * 0.04; g.beginPath(); g.moveTo(gx + 0.012, -0.06); g.quadraticCurveTo(gx - 0.012, 0.01, gx + 0.008, 0.08); g.lineWidth = LW * 1.2; g.strokeStyle = TINTA; g.stroke(); }   // guelras (fendas de ventilação)
    g.restore();
    corpo(); tinta(LW * 1.25);
    /* mandíbula de baixo (gira na dobradiça) */
    g.save(); g.translate(Hn[0], Hn[1]); g.rotate(J); g.translate(-Hn[0], -Hn[1]);
    g.beginPath(); g.moveTo(Hn[0] - 0.035, Hn[1] + 0.012); g.quadraticCurveTo(0.3, 0.118, 0.47, 0.085); g.quadraticCurveTo(0.46, 0.155, 0.33, 0.2); g.quadraticCurveTo(0.17, 0.225, 0.07, 0.178); g.closePath();
    g.fillStyle = PELE[2]; g.fill(); tinta();
    for (let k = 0; k < 5; k++) {
      const u = 0.18 + k * 0.17, px = (1 - u) * (1 - u) * Hn[0] + 2 * (1 - u) * u * 0.3 + u * u * 0.47, py = (1 - u) * (1 - u) * Hn[1] + 2 * (1 - u) * u * 0.118 + u * u * 0.085, hh = 0.05 + 0.018 * k;
      g.beginPath(); g.moveTo(px - 0.026, py + 0.004); g.lineTo(px + 0.004, py - hh); g.lineTo(px + 0.026, py + 0.004); g.closePath(); g.fillStyle = DENTE; g.fill(); tinta(LW * 0.75);
    }
    g.restore();
    /* dentes de cima */
    for (let k = 0; k < 5; k++) {
      const u = 0.16 + k * 0.18, px = (1 - u) * (1 - u) * Hn[0] + 2 * (1 - u) * u * 0.33 + u * u * 0.5, py = (1 - u) * (1 - u) * Hn[1] + 2 * (1 - u) * u * 0.1 + u * u * 0.045, hh = 0.055 + 0.02 * k;
      g.beginPath(); g.moveTo(px - 0.03, py - 0.006); g.lineTo(px - 0.004, py + hh); g.lineTo(px + 0.03, py - 0.006); g.closePath(); g.fillStyle = DENTE; g.fill(); tinta(LW * 0.75);
    }
    /* barbatana do peito */
    g.beginPath(); g.moveTo(0.05, 0.14); g.quadraticCurveTo(-0.02, 0.24, -0.13, 0.315); g.quadraticCurveTo(-0.09, 0.22, -0.07, 0.16); g.closePath(); g.fillStyle = PELE[0]; g.fill(); tinta();
    /* o olho (bravo, com a íris vermelha) */
    g.beginPath(); g.moveTo(0.215, -0.118); g.lineTo(0.39, -0.072); g.quadraticCurveTo(0.31, -0.002, 0.222, -0.06); g.closePath(); g.fillStyle = TINTA; g.fill();
    const aceso = o.apagado ? (Math.random() < 0.35 ? 1 : 0) : 1;
    g.beginPath(); g.arc(0.335, -0.062, 0.021, 0, PI2); g.fillStyle = aceso ? '#ff2a3a' : '#4a4652'; g.fill();
    g.beginPath(); g.arc(0.341, -0.069, 0.007, 0, PI2); g.fillStyle = '#fff'; g.fill();
    g.beginPath(); g.moveTo(0.18, -0.145); g.quadraticCurveTo(0.3, -0.135, 0.405, -0.085); g.lineWidth = LW * 1.7; g.strokeStyle = TINTA; g.stroke();
    /* luzes por cima: o olho vermelho e a lente roxa carregando */
    if (o.olho > 0.01 && aceso) brilho(g, 0.335, -0.062, 0.1 + 0.04 * o.olho, 0.75 * o.olho, RUBI);
    if (o.lente > 0.01) {
      const l = lenteTub(o), r = 0.09 + 0.22 * o.lente, a = clamp(o.lente * 1.2);
      g.save(); g.globalCompositeOperation = 'lighter'; const gl = g.createRadialGradient(l[0], l[1], 0, l[0], l[1], r); gl.addColorStop(0, 'rgba(255,255,255,' + a.toFixed(3) + ')'); gl.addColorStop(0.22, 'rgba(200,160,255,' + a.toFixed(3) + ')'); gl.addColorStop(0.55, 'rgba(138,92,255,' + (0.45 * a).toFixed(3) + ')'); gl.addColorStop(1, 'rgba(138,92,255,0)'); g.fillStyle = gl; g.fillRect(l[0] - r, l[1] - r, r * 2, r * 2); g.restore();
    }
    g.restore();
  }

  /* ═════════ HUD, ÁGUA E SUCATA ═════════ */
  function mira(g, x, y, r, rot, a, cor, coracao) {   // a mira com coração (o ícone da carta)
    if (a <= 0.01 || r < 3) return;
    g.save(); g.globalAlpha = clamp(a); g.translate(x, y); g.rotate(rot); g.lineCap = 'round';
    const w = Math.max(2, r * 0.085);
    for (let k = 0; k < 4; k++) { const a0 = k * Math.PI / 2 + 0.3, a1 = a0 + Math.PI / 2 - 0.6; g.beginPath(); g.arc(0, 0, r, a0, a1); g.lineWidth = w * 2.3; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = w; g.strokeStyle = cor; g.stroke(); }
    for (let k = 0; k < 4; k++) { const c = Math.cos(k * Math.PI / 2), si = Math.sin(k * Math.PI / 2); g.beginPath(); g.moveTo(c * r * 0.66, si * r * 0.66); g.lineTo(c * r * 1.28, si * r * 1.28); g.lineWidth = w * 2.3; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = w; g.strokeStyle = '#fff'; g.stroke(); }
    g.rotate(-rot);
    if (coracao) { caminhoCoracao(g, 0, r * 0.02, r * 0.26); g.fillStyle = cor; g.fill(); g.lineWidth = w * 0.9; g.strokeStyle = TINTA; g.stroke(); }
    else { g.beginPath(); g.arc(0, 0, w * 0.9, 0, PI2); g.fillStyle = cor; g.fill(); }
    g.restore();
  }
  function colchetes(g, b, folga, a, cor) {   // cantoneiras de "alvo travado" em volta de uma carta
    if (a <= 0.01) return;
    const x0 = b.left - folga, y0 = b.top - folga, x1 = b.right + folga, y1 = b.bottom + folga, l = Math.min(b.width, b.height) * 0.2, w = Math.max(2.5, b.width * 0.022);
    g.save(); g.globalAlpha = clamp(a); g.lineCap = 'square'; g.lineJoin = 'miter';
    const cant = () => { g.beginPath(); g.moveTo(x0, y0 + l); g.lineTo(x0, y0); g.lineTo(x0 + l, y0); g.moveTo(x1 - l, y0); g.lineTo(x1, y0); g.lineTo(x1, y0 + l); g.moveTo(x1, y1 - l); g.lineTo(x1, y1); g.lineTo(x1 - l, y1); g.moveTo(x0 + l, y1); g.lineTo(x0, y1); g.lineTo(x0, y1 - l); };
    cant(); g.lineWidth = w * 2.2; g.strokeStyle = TINTA; g.stroke(); cant(); g.lineWidth = w; g.strokeStyle = cor; g.stroke();
    g.restore();
  }
  function gota(g, x, y, s, rot) {   // gota d'água com contorno (a ponta fica para trás)
    if (s < 0.8) return;
    g.save(); g.translate(x, y); g.rotate(rot);
    g.beginPath(); g.moveTo(-s * 1.9, 0); g.bezierCurveTo(-s * 0.6, -s * 0.95, s, -s * 1.05, s, 0); g.bezierCurveTo(s, s * 1.05, -s * 0.6, s * 0.95, -s * 1.9, 0); g.closePath();
    g.fillStyle = '#a9ecf7'; g.fill(); g.lineJoin = 'round'; g.lineWidth = Math.max(1.1, s * 0.3); g.strokeStyle = TINTA; g.stroke();
    g.beginPath(); g.arc(s * 0.25, -s * 0.35, s * 0.28, 0, PI2); g.fillStyle = '#fff'; g.fill(); g.restore();
  }
  function bolha(g, x, y, s, a) {
    if (s < 0.8 || a <= 0.01) return;
    g.save(); g.globalAlpha = clamp(a); g.beginPath(); g.arc(x, y, s, 0, PI2); g.fillStyle = 'rgba(150,235,250,.16)'; g.fill();
    g.lineWidth = Math.max(1, s * 0.2); g.strokeStyle = 'rgba(235,252,255,.95)'; g.stroke();
    g.beginPath(); g.arc(x - s * 0.35, y - s * 0.35, s * 0.25, 0, PI2); g.fillStyle = '#fff'; g.fill(); g.restore();
  }
  function engrenagem(g, x, y, r, rot, cor) {
    g.save(); g.translate(x, y); g.rotate(rot); g.beginPath();
    for (let i = 0; i < 32; i++) { const a = i / 32 * PI2, d = (i % 4 < 2) ? r : r * 0.74; i ? g.lineTo(Math.cos(a) * d, Math.sin(a) * d) : g.moveTo(Math.cos(a) * d, Math.sin(a) * d); }
    g.closePath(); g.fillStyle = cor || METAL2; g.fill(); g.lineJoin = 'round'; g.lineWidth = Math.max(1.2, r * 0.16); g.strokeStyle = TINTA; g.stroke();
    g.beginPath(); g.arc(0, 0, r * 0.3, 0, PI2); g.fillStyle = TINTA; g.fill(); g.restore();
  }
  function parafuso(g, x, y, s, rot) {
    g.save(); g.translate(x, y); g.rotate(rot); g.lineJoin = 'round'; g.lineWidth = Math.max(1, s * 0.18); g.strokeStyle = TINTA;
    g.beginPath(); g.rect(-s * 0.18, 0, s * 0.36, s * 1.1); g.fillStyle = METAL; g.fill(); g.stroke();
    g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * PI2; i ? g.lineTo(Math.cos(a) * s * 0.45, Math.sin(a) * s * 0.3) : g.moveTo(Math.cos(a) * s * 0.45, Math.sin(a) * s * 0.3); } g.closePath(); g.fillStyle = METAL2; g.fill(); g.stroke();
    g.restore();
  }
  function placa(g, x, y, s, rot, cor) {   // chapa do casco, com rebites
    g.save(); g.translate(x, y); g.rotate(rot); g.beginPath(); g.moveTo(-s, -s * 0.55); g.lineTo(s * 0.9, -s * 0.7); g.lineTo(s, s * 0.5); g.lineTo(-s * 0.8, s * 0.6); g.closePath();
    g.fillStyle = cor || PELE[1]; g.fill(); g.lineJoin = 'round'; g.lineWidth = Math.max(1.2, s * 0.14); g.strokeStyle = TINTA; g.stroke();
    g.fillStyle = METAL; [[-0.6, -0.3], [0.6, -0.4], [0.6, 0.25]].forEach(function (p) { g.beginPath(); g.arc(p[0] * s, p[1] * s, s * 0.1, 0, PI2); g.fill(); });
    g.restore();
  }
  function denteP(g, x, y, s, rot) { g.save(); g.translate(x, y); g.rotate(rot); g.beginPath(); g.moveTo(-s * 0.55, -s * 0.5); g.lineTo(s * 0.55, -s * 0.5); g.lineTo(0, s); g.closePath(); g.fillStyle = DENTE; g.fill(); g.lineJoin = 'round'; g.lineWidth = Math.max(1, s * 0.18); g.strokeStyle = TINTA; g.stroke(); g.restore(); }
  function rastroAgua(g, R, w, a) {   // a fita de água que o tubarão deixa no ar
    if (R.length < 2 || a <= 0.01) return;
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) for (let i = 1; i < R.length; i++) {
      const k = i / (R.length - 1); g.globalAlpha = clamp(a) * k * (pass ? 0.9 : 0.5);
      g.beginPath(); g.moveTo(R[i - 1].x, R[i - 1].y); g.lineTo(R[i].x, R[i].y); g.lineWidth = w * k * (pass ? 0.35 : 1); g.strokeStyle = pass ? '#ffffff' : 'rgb(' + LUZ + ')'; g.stroke();
    }
    g.restore();
  }
  function mordida(g, x, y, r, a) {   // a marca da mordida na carta: um anel de furos de dente
    if (a <= 0.01 || r < 4) return;
    g.save(); g.globalAlpha = clamp(a); g.lineJoin = 'round';
    const n = 7, lw = Math.max(1.4, r * 0.03);
    for (let fila = 0; fila < 2; fila++) for (let i = 0; i < n; i++) {
      const v = (i + 0.5) / n, an = (fila ? 0 : Math.PI) + v * Math.PI, px = x + Math.cos(an) * r, py = y + Math.sin(an) * r * 0.55;
      const dx = x - px, dy = y - py, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, s = r * 0.17 * (0.7 + 0.3 * Math.sin(v * Math.PI));
      const tri = k => { g.beginPath(); g.moveTo(px - uy * s * 0.55 * k, py + ux * s * 0.55 * k); g.lineTo(px + ux * s * 1.35 * k, py + uy * s * 1.35 * k); g.lineTo(px + uy * s * 0.55 * k, py - ux * s * 0.55 * k); g.closePath(); };
      tri(1); g.fillStyle = '#3a0612'; g.fill(); g.lineWidth = lw; g.strokeStyle = TINTA; g.stroke(); tri(0.55); g.fillStyle = '#d43c5c'; g.fill();
    }
    g.restore();
  }
  function laser(g, A, B, w, a, t) {   // o disparo do canhão da boca
    if (a <= 0.01 || w < 0.5) return;
    const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1, an = Math.atan2(dy, dx);
    g.save(); g.translate(A.x, A.y); g.rotate(an); g.globalAlpha = clamp(a);
    g.globalCompositeOperation = 'lighter'; let gr = g.createLinearGradient(0, -w * 1.8, 0, w * 1.8); gr.addColorStop(0, 'rgba(' + LILAS + ',0)'); gr.addColorStop(0.5, 'rgba(' + LILAS + ',.75)'); gr.addColorStop(1, 'rgba(' + LILAS + ',0)'); g.fillStyle = gr; g.fillRect(0, -w * 1.8, L, w * 3.6);
    g.globalCompositeOperation = 'source-over'; g.beginPath(); g.rect(0, -w * 0.55, L, w * 1.1); g.fillStyle = '#9b6bff'; g.fill(); g.lineWidth = Math.max(1.5, w * 0.16); g.strokeStyle = TINTA; g.stroke();
    g.fillStyle = '#ffffff'; g.fillRect(0, -w * 0.22, L, w * 0.44);
    g.lineWidth = Math.max(1.5, w * 0.14); g.strokeStyle = '#efe6ff';
    for (let k = 0; k < 5; k++) { const xx = ((t * 1.6 + k * L / 5) % L); g.beginPath(); g.ellipse(xx, 0, w * 0.35, w * 1.05, 0, 0, PI2); g.stroke(); }   // anéis correndo pelo raio
    g.restore();
  }
  function mandibulas(g, W, H, cx, cy, rx, ry, abre, entra, t) {   // a bocarra vista por dentro: garganta de metal e dentes em volta da abertura
    const k = easeOut(clamp(entra)), M = Math.max(W, H), Rx = lerp(M * 1.6, rx, k), g0 = lerp(M * 1.1, ry, k) * clamp(abre);
    const yU = x => { const q = (x - cx) / Rx; return Math.abs(q) >= 1 ? cy : cy - g0 * Math.sqrt(1 - q * q); }, yL = x => { const q = (x - cx) / Rx; return Math.abs(q) >= 1 ? cy : cy + g0 * Math.sqrt(1 - q * q); };
    const lw = Math.max(2.5, Math.min(W, H) * 0.008), N = 48;
    const metade = (cima) => { const y = cima ? yU : yL, borda = cima ? -40 : H + 40; g.beginPath(); g.moveTo(-40, borda); for (let i = 0; i <= N; i++) { const x = -40 + (W + 80) * i / N; g.lineTo(x, y(x)); } g.lineTo(W + 40, borda); g.closePath(); };
    const labio = (cima) => { const y = cima ? yU : yL, a = Math.max(-40, cx - Rx), b = Math.min(W + 40, cx + Rx); g.beginPath(); for (let i = 0; i <= N; i++) { const x = a + (b - a) * i / N; i ? g.lineTo(x, y(x)) : g.moveTo(x, y(x)); } };
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    [true, false].forEach(function (cima) {   // garganta escura com costelas de metal rebitadas
      metade(cima); const gr = g.createRadialGradient(cx, cy, Math.max(Math.min(Rx, M), 10) * 0.6, cx, cy, Math.hypot(W, H)); gr.addColorStop(0, '#7a1a38'); gr.addColorStop(0.3, '#3d0c1f'); gr.addColorStop(1, '#12040a'); g.fillStyle = gr; g.fill();
      g.save(); metade(cima); g.clip();
      for (let r = 1; r <= 3; r++) {
        const ex = Rx * (1 + 0.42 * r) + r * M * 0.05, ey = Math.max(g0, 10) * (1 + 0.42 * r) + r * M * 0.06, a0 = cima ? Math.PI : 0;
        g.beginPath(); g.ellipse(cx, cy, ex, ey, 0, a0, a0 + Math.PI); g.lineWidth = lw * 4.4; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = lw * 2.6; g.strokeStyle = r % 2 ? '#5d6470' : '#7b8390'; g.stroke();
        g.lineWidth = lw * 0.8; g.strokeStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(cx, cy, ex, ey, 0, a0 + 0.15, a0 + Math.PI - 0.15); g.stroke();
        for (let j = 1; j < 9; j++) { const an = a0 + j / 9 * Math.PI; g.beginPath(); g.arc(cx + Math.cos(an) * ex, cy + Math.sin(an) * ey, lw * 0.75, 0, PI2); g.fillStyle = METAL2; g.fill(); }
      }
      labio(cima); g.lineWidth = Math.max(12, Math.min(W, H) * 0.07); g.strokeStyle = GENGIVA; g.stroke();   // gengiva só em volta da abertura
      labio(cima); g.lineWidth = Math.max(4, Math.min(W, H) * 0.022); g.strokeStyle = '#e2607c'; g.stroke();
      g.restore();
    });
    if (cx - Rx > -40) { g.beginPath(); g.moveTo(-40, cy); g.lineTo(cx - Rx, cy); g.moveTo(cx + Rx, cy); g.lineTo(W + 40, cy); g.lineWidth = lw * 1.2; g.strokeStyle = TINTA; g.stroke(); }   // os lábios fechados dos lados
    /* dentes em volta da abertura, apontando para dentro (os de baixo trançados com os de cima) */
    const n = 7, tw = 2 * Rx / n;
    [true, false].forEach(function (cima) {
      const y = cima ? yU : yL, sg = cima ? 1 : -1;
      for (let i = 0; i < (cima ? n : n - 1); i++) {
        const xc = cx - Rx + tw * (i + (cima ? 0.5 : 1)), q = (xc - cx) / Rx, x0 = xc - tw * 0.47, x1 = xc + tw * 0.47, tl = tw * (1.55 - 0.75 * q * q), y0 = y(x0) - sg * lw * 2, y1 = y(x1) - sg * lw * 2, ym = (y0 + y1) / 2;
        const vx = -q * 0.45, vl = Math.hypot(vx, 1), tip = { x: xc + vx / vl * tl, y: ym + sg / vl * tl };
        g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(xc - tw * 0.18 + (tip.x - xc) * 0.4, ym + sg * tl * 0.55, tip.x, tip.y); g.quadraticCurveTo(xc + tw * 0.2 + (tip.x - xc) * 0.4, ym + sg * tl * 0.5, x1, y1); g.closePath();
        g.fillStyle = DENTE; g.fill();
        g.save(); g.clip(); g.beginPath(); g.moveTo(x0, y0); g.lineTo(tip.x, tip.y); g.lineTo(xc - tw * 0.05, ym); g.closePath(); g.fillStyle = 'rgba(200,160,100,.4)'; g.fill(); g.restore();
        g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(xc - tw * 0.18 + (tip.x - xc) * 0.4, ym + sg * tl * 0.55, tip.x, tip.y); g.quadraticCurveTo(xc + tw * 0.2 + (tip.x - xc) * 0.4, ym + sg * tl * 0.5, x1, y1); g.lineWidth = lw * 1.2; g.strokeStyle = TINTA; g.stroke();
        g.beginPath(); g.moveTo(xc + tw * 0.12, ym + sg * tl * 0.12); g.lineTo(xc + tw * 0.05 + (tip.x - xc) * 0.5, ym + sg * tl * 0.5); g.lineWidth = lw * 0.9; g.strokeStyle = 'rgba(255,255,255,.85)'; g.stroke();   // brilho
      }
    });
    labio(true); g.lineWidth = lw; g.strokeStyle = TINTA; g.stroke(); labio(false); g.stroke();
    g.restore();
  }
  function dentada(g, W, H, cy, gap, tw, tinta, fundo) {   // quadro de impacto: a bocarra fechada, dentes trançados
    for (const cima of [true, false]) {
      const sg = cima ? 1 : -1, y0 = cima ? -10 : H + 10, base = cy - sg * gap, off = cima ? 0 : tw / 2, x0 = Math.ceil((W + 10) / tw) * tw + off;
      g.beginPath(); g.moveTo(-10, y0); g.lineTo(W + 10, y0); g.lineTo(W + 10, base);
      for (let xc = x0; xc > -tw; xc -= tw) { g.lineTo(xc + tw * 0.46, base); g.lineTo(xc, cy + sg * gap * 0.85); g.lineTo(xc - tw * 0.46, base); }
      g.lineTo(-10, base); g.closePath(); g.fillStyle = tinta; g.fill();
      if (fundo) { g.beginPath(); for (let xc = x0; xc > -tw; xc -= tw) { g.moveTo(xc + tw * 0.46, base - sg * gap * 1.6); g.lineTo(xc + tw * 0.46, base); g.lineTo(xc, cy + sg * gap * 0.85); } g.lineWidth = 3; g.strokeStyle = fundo; g.stroke(); }
    }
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
  function desenharRachas(g, R, p, ouro, lw, a) {   // p: quanto já rachou · ouro: brilho nas rachaduras (0 = só nanquim)
    if (p <= 0.01 || a <= 0.01) return;
    g.save(); g.globalAlpha = clamp(a); g.lineCap = 'round'; g.lineJoin = 'round';
    R.forEach(function (pts) {
      const n = Math.max(2, Math.ceil(pts.length * clamp(p))), cam = () => { g.beginPath(); for (let i = 0; i < n; i++) i ? g.lineTo(pts[i][0], pts[i][1]) : g.moveTo(pts[i][0], pts[i][1]); };
      if (ouro > 0.01) { g.save(); g.globalCompositeOperation = 'lighter'; cam(); g.lineWidth = lw * 4; g.strokeStyle = 'rgba(' + LUZ + ',' + (0.45 * ouro).toFixed(3) + ')'; g.stroke(); g.restore(); }
      cam(); g.lineWidth = lw * (ouro > 0.01 ? 2.1 : 1.5); g.strokeStyle = TINTA; g.stroke();
      if (ouro > 0.01) { cam(); g.lineWidth = lw * 1.15; g.strokeStyle = 'rgba(120,225,245,' + ouro.toFixed(3) + ')'; g.stroke(); cam(); g.lineWidth = lw * 0.38; g.strokeStyle = 'rgba(240,253,255,' + ouro.toFixed(3) + ')'; g.stroke(); }
      else { cam(); g.lineWidth = lw * 0.4; g.strokeStyle = 'rgba(255,255,255,.6)'; g.stroke(); }
    });
    g.restore();
  }

  /* ═════════ PARTÍCULAS ═════════ */
  function pt(L, o) { L.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, ay: 0, atr: 0, life: 900, age: 0, s: 8, rot: 0, vr: 0, cor: '#fff', f: 'gota' }, o)); }
  function passoPt(L, dt) {
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i]; p.age += dt * 1000; if (p.age >= p.life) { L.splice(i, 1); continue; }
      const d = Math.exp(-p.atr * dt); p.vx *= d; p.vy = p.vy * d + p.ay * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    }
  }
  function desenharPt(g, L) {
    for (const p of L) {
      const u = p.age / p.life, k = u < 0.75 ? 1 : 1 - (u - 0.75) / 0.25, s = p.s * k;
      if (p.f === 'gota') gota(g, p.x, p.y, s, Math.atan2(p.vy, p.vx));
      else if (p.f === 'bolha') bolha(g, p.x + Math.sin(p.age / 140 + p.rot) * p.s * 0.5, p.y, p.s * (u < 0.85 ? 1 : 1 + (u - 0.85) * 2.5), u < 0.85 ? 0.95 : 0.95 * (1 - (u - 0.85) / 0.15));
      else if (p.f === 'faisca') faisca4(g, p.x, p.y, s, p.cor, p.rot);
      else if (p.f === 'risco') { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - u; g.strokeStyle = p.cor; g.lineWidth = p.s; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); g.stroke(); g.restore(); }
      else if (p.f === 'caco') { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.75, s * 0.25); g.lineTo(-s * 0.15, s * 0.85); g.lineTo(-s * 0.7, -s * 0.1); g.closePath(); g.fillStyle = p.cor; g.fill(); g.lineJoin = 'round'; g.lineWidth = Math.max(1.2, s * 0.22); g.strokeStyle = TINTA; g.stroke(); g.restore(); }
      else if (p.f === 'fumaca') { g.save(); g.globalAlpha = (1 - u) * 0.55; g.beginPath(); g.arc(p.x, p.y, p.s * (0.6 + u * 1.3), 0, PI2); g.fillStyle = p.cor; g.fill(); g.restore(); }
      else if (p.f === 'engrenagem') engrenagem(g, p.x, p.y, p.s, p.rot, p.cor);
      else if (p.f === 'parafuso') parafuso(g, p.x, p.y, p.s, p.rot);
      else if (p.f === 'placa') placa(g, p.x, p.y, p.s, p.rot, p.cor);
      else if (p.f === 'dente') denteP(g, p.x, p.y, p.s, p.rot);
      else if (p.f === 'lente') { g.save(); g.beginPath(); g.arc(p.x, p.y, p.s, 0, PI2); g.fillStyle = METAL; g.fill(); g.lineWidth = Math.max(1.2, p.s * 0.2); g.strokeStyle = TINTA; g.stroke(); g.beginPath(); g.arc(p.x, p.y, p.s * 0.62, 0, PI2); g.fillStyle = '#8a5cff'; g.fill(); g.restore(); }
      else brilho(g, p.x, p.y, s * 2.5, 1 - u, p.cor);
    }
  }
  function respingo(PT, x, y, n, v, e, ux, uy) {   // água espirrando (gotas e bolhas)
    for (let i = 0; i < n; i++) { const a = (ux != null ? Math.atan2(uy, ux) : -Math.PI / 2) + rnd(-1.3, 1.3), vv = rnd(0.4, 1) * v * e; pt(PT, { f: 'gota', x: x, y: y, vx: Math.cos(a) * vv, vy: Math.sin(a) * vv - 120 * e, ay: 1100 * e, atr: 0.4, s: rnd(3, 6.5) * e, life: rnd(600, 950) }); }
    for (let i = 0; i < n * 0.6; i++) pt(PT, { f: 'bolha', x: x + rnd(-20, 20) * e, y: y + rnd(-14, 14) * e, vx: rnd(-40, 40) * e, vy: -rnd(30, 90) * e, atr: 1.2, s: rnd(3, 8) * e, rot: rnd(0, 6), life: rnd(700, 1300) });
  }
  function faiscasMetal(PT, x, y, n, e) {
    for (let i = 0; i < n; i++) { const a = rnd(0, PI2), v = rnd(260, 820) * e; pt(PT, { f: 'risco', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 3, s: rnd(1.6, 3.2) * e, life: rnd(180, 360), cor: i % 3 ? '#ffd35a' : '#ffffff' }); }
    for (let i = 0; i < n * 0.4; i++) pt(PT, { f: 'faisca', x: x + rnd(-30, 30) * e, y: y + rnd(-30, 30) * e, vy: -20, s: rnd(7, 13) * e, rot: rnd(0, 1), life: 420, cor: i % 2 ? '#fff6c8' : '#ffd23f' });
  }
  function sucata(PT, x, y, e, s) {   // o tubarão se desmancha em peças de ferro-velho
    const add = (f, n, o) => { for (let i = 0; i < n; i++) { const a = rnd(-Math.PI, 0) + rnd(-0.3, 0.3), v = rnd(180, 520) * e; pt(PT, Object.assign({ f: f, x: x + rnd(-0.3, 0.3) * s, y: y + rnd(-0.12, 0.12) * s, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120 * e, ay: 1300 * e, atr: 0.2, rot: rnd(0, 6), vr: rnd(-9, 9), life: rnd(1300, 1800) }, o(i))); } };
    add('placa', 9, i => ({ s: rnd(0.07, 0.11) * s, cor: i % 3 ? PELE[i % 2 ? 1 : 0] : METAL2 }));
    add('engrenagem', 5, i => ({ s: rnd(0.05, 0.08) * s, cor: i % 2 ? METAL2 : '#c9a24a' }));
    add('parafuso', 6, () => ({ s: rnd(0.045, 0.065) * s }));
    add('dente', 7, () => ({ s: rnd(0.045, 0.07) * s }));
    add('lente', 1, () => ({ s: 0.06 * s }));
    for (let i = 0; i < 14; i++) pt(PT, { f: 'fumaca', cor: i % 2 ? '#3a3f48' : '#5b616c', x: x + rnd(-0.25, 0.25) * s, y: y + rnd(-0.12, 0.12) * s, vx: rnd(-40, 40) * e, vy: -rnd(20, 70) * e, atr: 1.4, s: rnd(14, 26) * e, life: rnd(900, 1400) });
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
  function cutin(g, W, H, cy, bh, img, u, sai, t, lado, carga, hud, escuro) {   // faixa do "corte": close do olho vermelho e da lente roxa carregando, com HUD
    const e = easeOut(clamp(u)), o = ease(clamp(sai)); if (e <= 0.001 || o >= 0.999) return;
    const desl = (1 - e) * -W * lado + o * W * lado, bw = Math.hypot(W, H) * 1.2;
    g.save(); g.translate(W / 2 + desl, cy); g.rotate(-0.07 * lado);
    g.fillStyle = TINTA; g.fillRect(-bw / 2, -bh / 2 - bh * 0.09, bw, bh * 1.18);
    g.save(); g.beginPath(); g.rect(-bw / 2, -bh / 2, bw, bh); g.clip();
    let gr = g.createLinearGradient(-bw / 2, 0, bw / 2, 0); gr.addColorStop(0, '#4a0716'); gr.addColorStop(0.5, VERMELHO); gr.addColorStop(1, '#ff7a8a'); g.fillStyle = gr; g.fillRect(-bw / 2, -bh / 2, bw, bh);
    if (img && img.naturalWidth) {
      const bb = caixaArte(img), iw = img.naturalWidth, ih = img.naturalHeight, fw = (bb.x1 - bb.x0) * iw, fh = (bb.y1 - bb.y0) * ih;
      const sx = bb.x0 * iw + CORTE.x * fw, sy = bb.y0 * ih + CORTE.y * fh, sw = CORTE.w * fw, sh = CORTE.h * fh;
      const dh = bh * 1.12, dw = dh * sw / sh, dx = -dw / 2 + lado * bw * 0.04 + Math.sin(t / 300) * 4 - lado * (t % 2000) * 0.012, dy = -dh / 2;
      const P = f => ({ x: dx + (f.x - CORTE.x) / CORTE.w * dw, y: dy + (f.y - CORTE.y) / CORTE.h * dh });
      const L = P(ARTE.lente), O = P(ARTE.olho);
      g.save(); g.globalAlpha = 0.35; linhasVel(g, L.x, L.y, bw, bh, 30, bh * 0.4, '#ffd0d6', 7, 1); g.restore();
      try { g.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh); } catch (err) { /* imagem indisponível */ }
      if (escuro) { g.fillStyle = 'rgba(20,4,10,' + (0.45 * escuro).toFixed(3) + ')'; g.fillRect(dx, dy, dw, dh); }
      const vg = g.createLinearGradient(dx, 0, dx + dw, 0); vg.addColorStop(0, 'rgba(74,7,22,.95)'); vg.addColorStop(0.16, 'rgba(74,7,22,0)'); vg.addColorStop(0.84, 'rgba(255,122,138,0)'); vg.addColorStop(1, 'rgba(255,122,138,.95)');
      g.fillStyle = vg; g.fillRect(dx - 1, -bh / 2, dw + 2, bh);
      brilho(g, L.x, L.y, bh * (0.12 + 0.5 * carga), 0.4 + 0.6 * carga, LILAS);   // a lente carregando
      if (carga > 0.5) brilho(g, L.x, L.y, bh * 0.1, (carga - 0.5) * 2, '255,255,255');
      kira(g, O.x, O.y, bh * 0.16 * (0.8 + 0.2 * Math.sin(t / 50)), clamp(u * 1.4 - 0.2), t / 400);   // o olho vermelho
      const k = 1 + 1.2 * (1 - easeOut(clamp(u * 1.6 - 0.3))), cb = { left: O.x - bh * 0.17 * k, right: O.x + bh * 0.17 * k, top: O.y - bh * 0.13 * k, bottom: O.y + bh * 0.13 * k, width: bh * 0.34 * k, height: bh * 0.26 * k };
      colchetes(g, cb, 0, clamp(u * 2 - 0.6), CIANO);
      const sy2 = -bh / 2 + ((t / 650) % 1) * bh; g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(' + LUZ + ',.28)'; g.fillRect(dx, sy2, dw, Math.max(2, bh * 0.02)); g.restore();   // linha de varredura
    }
    if (hud) { g.font = '700 ' + Math.round(clamp(bh * 0.1, 10, 16)) + 'px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace'; g.textBaseline = 'middle'; g.textAlign = lado > 0 ? 'right' : 'left'; const hx = lado > 0 ? W / 2 - 14 : -W / 2 + 14, hy = bh / 2 - bh * 0.14; if ((t / 260 | 0) % 4 !== 3) { g.fillStyle = 'rgba(4,10,20,.75)'; const tw = g.measureText(hud).width; g.fillRect(lado > 0 ? hx - tw - 6 : hx - 6, hy - bh * 0.075, tw + 12, bh * 0.15); g.fillStyle = CIANO; g.fillText(hud, hx, hy); } }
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
      let filtro = null;   // P.mono (0..1): o mundo perde a cor (o Endrik caiu)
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

  /* ═════════ O DADO DO DEVORADOR (D6 em 3D; as faces que devoram têm pontos vermelhos) ═════════ */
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
      g.fillStyle = 'rgb(' + Math.round(238 * sh) + ',' + Math.round(245 * sh) + ',' + Math.round(250 * sh) + ')'; g.fill();
      g.lineWidth = Math.max(1.5, s * 0.075); g.strokeStyle = TINTA; g.stroke();
      const rp = h * (F.v === 1 ? 0.28 : 0.17);
      g.fillStyle = regraDevora(F.v) ? '#e0203c' : '#1b2230';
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
      g.save(); g.fillStyle = 'rgba(2,8,20,' + (0.3 * (1 - 0.6 * alto) * Math.min(1, p * 3)).toFixed(3) + ')'; g.beginPath(); g.ellipse(x, Z.y + dS * 0.58, dS * 0.55 * (1 - 0.45 * alto), dS * 0.14 * (1 - 0.45 * alto), 0, 0, PI2); g.fill(); g.restore();   // sombra no chão
      dado3d(g, x, y, dS * k, R, brilho, cor);
    };
    return D;
  }

  /* ═════════ SOM (sonar, servos, laser, água e metal) ═════════ */
  let ac, bus, ruido;
  function audio(vol) {
    const C = global.AudioContext || global.webkitAudioContext;
    if (!C) return null;
    if (!ac) {
      ac = new C(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.25;
      const mestre = ac.createGain(), lim = ac.createWaveShaper(), cl = new Float32Array(2048); mestre.gain.value = 0.85; for (let i = 0; i < 2048; i++) cl[i] = Math.tanh(1.5 * (i / 1023.5 - 1)); lim.curve = cl;
      bus = ac.createGain(); bus.connect(comp); comp.connect(mestre); mestre.connect(lim); lim.connect(ac.destination);
      const n = Math.floor(ac.sampleRate * 1.5), ir = ac.createBuffer(2, n, ac.sampleRate);   // eco de galpão (o ferro-velho)
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
      const cv = ac.createConvolver(); cv.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.2; bus.connect(cv); cv.connect(wet); wet.connect(comp);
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
  function crepita(t, dur, vol, freq) {   // estalos (metal triturado, faíscas)
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = bufRuido(); s.loop = true; f.type = 'bandpass'; f.frequency.value = freq || 2400; f.Q.value = 0.7; g.gain.setValueAtTime(0.0001, t);
    for (let x = 0; x < dur; x += 0.022) g.gain.setValueAtTime(Math.max(0.0001, Math.pow(Math.random(), 2.4) * vol * (1 - x / dur * 0.6)), t + x);
    g.gain.setValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  function metal(t, f, vol, dur) { [1, 1.47, 2.09, 2.56, 3.73].forEach(function (m, i) { if (f * m < 14000) tom(t, i % 2 ? 'triangle' : 'sine', f * m, f * m * 0.985, (dur || 0.5) / (1 + i * 0.6), vol / (1 + i * 0.8)); }); }   // chapa de metal batendo
  function bolhas(t, n, vol) { for (let i = 0; i < n; i++) { const f = rnd(320, 720), d = i * rnd(0.04, 0.09); tom(t + d, 'sine', f, f * 2.2, 0.06, vol * rnd(0.5, 1)); } }
  function respinga(t, vol) { sopro(t, 0.4, 3600, 380, 0.8, vol, 0.03, 'lowpass'); crepita(t, 0.32, vol * 0.55, 3200); sopro(t + 0.02, 0.3, 6000, 2500, 0.8, vol * 0.3, 0.05, 'highpass'); }
  function nota(t, f, dur, vol) { tom(t, 'sawtooth', f, f, dur, vol, [420, 170], 0.012); tom(t, 'sine', f / 2, f / 2, dur * 1.1, vol * 1.1, null, 0.012); tom(t, 'triangle', f * 2, f * 2, dur * 0.7, vol * 0.4, null, 0.012); }
  const Som = {
    sonar(t) { tom(t, 'sine', 1250, 1238, 1.2, 0.2, null, 0.004); tom(t, 'sine', 2500, 2480, 0.35, 0.04); tom(t + 0.34, 'sine', 1250, 1240, 0.8, 0.06); sopro(t, 0.03, 4200, 3000, 1, 0.16, 0.1, 'bandpass'); },
    servo(t) { tom(t, 'sawtooth', 150, 420, 0.34, 0.09, [1200, 2400], 0.05); sopro(t, 0.34, 700, 2100, 3, 0.07, 0.3); tom(t + 0.32, 'square', 900, 900, 0.03, 0.03); },
    bip(t, i) { const f = 1500 + (i || 0) * 120; tom(t, 'square', f, f, 0.05, 0.035); tom(t, 'sine', f, f, 0.07, 0.05); },
    trava(t) { tom(t, 'square', 1800, 1800, 0.07, 0.04); tom(t + 0.08, 'square', 2400, 2400, 0.12, 0.045); tom(t, 'sine', 2400, 2400, 0.25, 0.05); sopro(t, 0.05, 5000, 3000, 1, 0.12, 0.1, 'highpass'); },
    faixa(t) { tom(t, 'sine', 170, 48, 0.2, 0.4); sopro(t, 0.14, 900, 3200, 0.9, 0.26, 0.05); tom(t + 0.01, 'square', 660, 660, 0.05, 0.035); },
    cutin(t) { [1760, 2640, 3520].forEach(function (f, i) { tom(t + i * 0.012, 'sine', f, f * 0.995, 0.5 / (i + 1), 0.07 / (i + 1)); }); sopro(t, 0.28, 1200, 6500, 0.8, 0.16, 0.25, 'highpass'); },
    carga(t) { tom(t, 'sawtooth', 160, 1500, 0.55, 0.06, [700, 5000], 0.45); tom(t, 'sine', 90, 380, 0.55, 0.2, null, 0.4); sopro(t, 0.55, 500, 5200, 4, 0.07, 0.9); },   // a lente roxa carregando
    lanca(t) { respinga(t, 0.5); tom(t, 'sine', 170, 48, 0.32, 0.55); sopro(t + 0.02, 0.36, 300, 1600, 1.2, 0.36, 0.12); bolhas(t + 0.05, 5, 0.06); },
    voo(t, d) { sopro(t, d, 650, 1500, 1.0, 0.24, 0.4); sopro(t, d, 220, 420, 0.7, 0.18, 0.4, 'lowpass'); bolhas(t + 0.05, 4, 0.04); },
    abre(t) { tom(t, 'sawtooth', 260, 120, 0.16, 0.07, [1300, 500]); tom(t + 0.12, 'square', 950, 950, 0.03, 0.035); },
    nhac(t) { tom(t, 'sine', 150, 38, 0.5, 0.7); metal(t, 430, 0.16, 0.6); crepita(t, 0.34, 0.45, 2200); sopro(t, 0.24, 5000, 1500, 0.8, 0.3, 0.02, 'highpass'); sopro(t + 0.02, 0.6, 1800, 150, 0.7, 0.36, 0.02, 'lowpass'); },
    laser(t) { tom(t, 'sawtooth', 1900, 210, 0.42, 0.11, [6000, 1200]); tom(t, 'square', 950, 120, 0.36, 0.06, [4000, 900]); tom(t, 'sine', 240, 60, 0.4, 0.34); sopro(t, 0.5, 6000, 900, 1.2, 0.16, 0.02, 'bandpass'); },
    chacoalha(t) { sopro(t, 0.14, 600, 2400, 1.2, 0.26, 0.3); sopro(t + 0.17, 0.14, 2400, 600, 1.2, 0.24, 0.3); crepita(t + 0.05, 0.3, 0.2, 1800); },
    volta(t) { sopro(t, 0.32, 2400, 600, 1.2, 0.28, 0.2); sopro(t, 0.32, 300, 900, 0.8, 0.16, 0.3, 'lowpass'); bolhas(t, 3, 0.04); },
    mergulho(t) { respinga(t, 0.32); tom(t, 'sine', 210, 70, 0.22, 0.28); bolhas(t + 0.05, 6, 0.05); },
    acorda(t) { tom(t, 'sine', 62, 40, 0.24, 0.42); tom(t + 0.3, 'sine', 58, 38, 0.26, 0.34); tom(t + 0.55, 'sawtooth', 70, 140, 0.5, 0.05, [300, 900], 0.3); },   // o coração parado... e algo ligando
    olho(t) { tom(t, 'sine', 2200, 2700, 0.25, 0.05); tom(t, 'square', 1100, 1100, 0.04, 0.03); tom(t + 0.09, 'square', 1650, 1650, 0.05, 0.03); },
    racha(t) { crepita(t, 0.28, 0.5, 3400); tom(t, 'triangle', 1200, 760, 0.09, 0.09); sopro(t, 0.18, 6000, 3000, 1, 0.14, 0.05, 'highpass'); },
    explode(t) { tom(t, 'sine', 120, 34, 0.75, 0.6); sopro(t, 0.6, 3000, 200, 0.7, 0.5, 0.02, 'lowpass'); respinga(t + 0.03, 0.42); metal(t, 360, 0.12, 0.7); crepita(t, 0.5, 0.35, 2600); },
    dun(t, i) { const f = i % 2 ? 87.31 : 82.41, v = 0.17 + Math.min(0.12, i * 0.018); nota(t, f, 0.34, v); },   // tã-dã... tã-dã (tubarão chegando)
    lancaDado(t) { sopro(t, 0.2, 900, 2600, 1, 0.14, 0.2); },
    quica(t, i) { const v = 0.55 / (1 + (i || 0) * 0.7); sopro(t, 0.05, 1500, 900, 5, v * 0.6, 0.05); tom(t, 'sine', 580, 390, 0.07, v * 0.5); tom(t, 'triangle', 1250, 950, 0.03, v * 0.2); },
    sucesso(t) { nota(t, 82.41, 0.5, 0.26); nota(t + 0.02, 123.5, 0.5, 0.16); tom(t, 'square', 880, 880, 0.08, 0.04); tom(t + 0.1, 'square', 1320, 1320, 0.16, 0.04); metal(t, 620, 0.06, 0.6); },
    falha(t) { tom(t, 'triangle', 440, 415, 0.18, 0.12); tom(t + 0.2, 'triangle', 370, 330, 0.36, 0.12); },
    dash(t) { sopro(t, 0.26, 400, 3200, 1.0, 0.42, 0.2); sopro(t, 0.3, 250, 700, 0.8, 0.22, 0.2, 'lowpass'); tom(t, 'sawtooth', 90, 180, 0.28, 0.05, [600, 1600]); },
    bocarra(t) { sopro(t, 0.34, 180, 900, 0.8, 0.3, 0.5, 'lowpass'); tom(t, 'sawtooth', 68, 54, 0.45, 0.1, [500, 220], 0.15); tom(t + 0.2, 'sawtooth', 300, 140, 0.2, 0.05, [1500, 600]); },
    devora(t) { tom(t, 'sine', 140, 30, 0.9, 0.75); tom(t, 'sine', 60, 28, 1.2, 0.35); metal(t, 380, 0.2, 0.8); crepita(t, 0.45, 0.5, 2000); sopro(t, 0.3, 5000, 1400, 0.8, 0.3, 0.02, 'highpass'); sopro(t + 0.03, 0.8, 1600, 120, 0.7, 0.42, 0.02, 'lowpass'); },
    mastiga(t) { crepita(t, 0.12, 0.42, 2600); tom(t, 'sine', 125, 58, 0.11, 0.32); metal(t, rnd(700, 1000), 0.05, 0.25); },
    engole(t) { tom(t, 'sine', 250, 68, 0.28, 0.36); sopro(t, 0.26, 900, 200, 1, 0.18, 0.2, 'lowpass'); bolhas(t + 0.15, 4, 0.05); },
    carimbo(t) { tom(t, 'sine', 110, 45, 0.22, 0.4); sopro(t, 0.1, 800, 200, 0.8, 0.22, 0.05, 'lowpass'); },
    sai(t) { sopro(t, 0.4, 600, 2600, 1.1, 0.3, 0.3); respinga(t + 0.25, 0.22); bolhas(t + 0.3, 5, 0.04); },
    esquiva(t) { sopro(t, 0.16, 1200, 4800, 1.5, 0.32, 0.2); tom(t, 'sine', 900, 1500, 0.1, 0.04); },
    vazio(t) { tom(t, 'sine', 140, 52, 0.24, 0.4); metal(t, 520, 0.09, 0.35); sopro(t, 0.1, 3000, 900, 1, 0.2, 0.05); },
    duvida(t) { tom(t, 'square', 620, 760, 0.09, 0.03); tom(t + 0.13, 'square', 760, 560, 0.12, 0.03); },
    pane(t) { for (let i = 0; i < 7; i++) { const d = i * 0.085 + rnd(0, 0.03); sopro(t + d, 0.06, 420, 180, 1, 0.24, 0.1, 'lowpass'); tom(t + d, 'sawtooth', 95, 62, 0.06, 0.05, [600, 300]); } crepita(t, 0.7, 0.3, 3000); tom(t, 'sawtooth', 900, 110, 0.8, 0.045, [2400, 400]); },
    desmancha(t) { tom(t, 'sine', 110, 40, 0.5, 0.45); sopro(t, 0.5, 2400, 220, 0.7, 0.4, 0.02, 'lowpass'); for (let i = 0; i < 9; i++) metal(t + rnd(0.02, 0.85), rnd(300, 1300), rnd(0.05, 0.1), rnd(0.2, 0.45)); crepita(t, 0.6, 0.3, 2400); }
  };
  function sonoriza(op) { return function (nome, a) { if (!op.som || !audio(op.volume)) return; try { Som[nome](ac.currentTime + 0.01, a); } catch (e) { console.error(e); } }; }

  /* ═════════ AURA: A BARBATANA CIRCULANDO (fica na carta) ═════════ */
  const estados = new WeakMap(), WB = 300;
  const SELO = '<svg viewBox="-50 -50 100 100" width="100%" height="100%" overflow="visible"><circle r="44" fill="#fff" stroke="' + TINTA + '" stroke-width="6"/>' +
    '<g fill="none" stroke-linecap="round"><path d="M0 -30 A30 30 0 0 1 30 0 M0 30 A30 30 0 0 1 -30 0" stroke="' + TINTA + '" stroke-width="11"/><path d="M0 -30 A30 30 0 0 1 30 0 M0 30 A30 30 0 0 1 -30 0" stroke="' + VERMELHO + '" stroke-width="6"/></g>' +
    '<path d="M-17 14 Q-6 -20 16 -27 Q6 -6 13 14 Z" fill="' + PELE[0] + '" stroke="' + TINTA + '" stroke-width="5" stroke-linejoin="round"/><path d="M-22 15 H22" stroke="' + TINTA + '" stroke-width="5" stroke-linecap="round"/></svg>';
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
  function barbatana(g, x, y, h, dir, s, k) {   // a barbatana saindo da água (dir: para onde nada)
    g.save(); g.translate(x, y); g.scale(dir * h, h); g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-0.62, 0); g.quadraticCurveTo(-0.1, -0.2, 0.5, 0); g.lineTo(0.5, 0.02); g.quadraticCurveTo(0.12, -0.55, -0.45, -1.0); g.quadraticCurveTo(-0.38, -0.45, -0.62, 0); g.closePath();
    const gr = g.createLinearGradient(0, -1, 0, 0); gr.addColorStop(0, PELE[0]); gr.addColorStop(1, PELE[1]); g.fillStyle = gr; g.fill(); g.lineWidth = 0.09; g.strokeStyle = TINTA; g.stroke();
    g.beginPath(); g.moveTo(-0.4, -0.86); g.quadraticCurveTo(-0.35, -0.42, -0.5, -0.06); g.lineWidth = 0.1; g.strokeStyle = METAL2; g.stroke();
    g.beginPath(); g.arc(-0.05, -0.22, 0.06, 0, PI2); g.fillStyle = METAL; g.fill();
    g.restore();
    g.save(); g.globalAlpha *= 0.9; g.beginPath(); g.ellipse(x - dir * h * 0.05, y + h * 0.02, h * 0.75, h * 0.12, 0, 0, PI2); g.fillStyle = 'rgba(235,252,255,.8)'; g.fill(); g.restore();   // espuma
    for (let i = 0; i < 2; i++) { const a = s * 9 + i * 2.4; gota(g, x - dir * h * (0.55 + 0.1 * i), y - h * (0.1 + 0.12 * Math.abs(Math.sin(a))), h * 0.06 * k, dir > 0 ? Math.PI * 0.85 : Math.PI * 0.15); }
  }
  function ondaAnel(g, cx, cy, rx, ry, a0, a1, s, lw) {   // a linha d'água em volta da carta
    g.save(); g.lineCap = 'round';
    const cam = () => { g.beginPath(); for (let i = 0; i <= 40; i++) { const a = a0 + (a1 - a0) * i / 40, w = 1 + 0.06 * Math.sin(a * 9 + s * 3); i ? g.lineTo(cx + Math.cos(a) * rx * w, cy + Math.sin(a) * ry * w) : g.moveTo(cx + Math.cos(a) * rx * w, cy + Math.sin(a) * ry * w); } };
    cam(); g.lineWidth = lw * 3.2; g.strokeStyle = 'rgba(' + LUZ + ',.32)'; g.stroke(); cam(); g.lineWidth = lw; g.strokeStyle = 'rgba(240,253,255,.85)'; g.stroke();
    g.restore();
  }
  function ligarAura(card, op) {
    let E = estados.get(card);
    if (E && !E.saindo) { E.pausa = false; return E.pronto; }
    if (E) pararAura(E);
    const img = card.querySelector('img');
    E = { card: card, img: img, vis: 0, saindo: false, pausa: false, ult: 0, t0: 0, rs: [], calmo: op && op.calmo != null ? !!op.calmo : calmoSistema };
    estados.set(card, E);
    E.pronto = new Promise(function (resolve) {
      const montar = function () {
        if (E.parou) return resolve(E);
        const rc = card.getBoundingClientRect(), W = WB, H = Math.round(WB * (rc.width > 4 ? rc.height / rc.width : (img ? img.naturalHeight / img.naturalWidth : 1.67))), mx = Math.round(W * 0.2), mt = Math.round(H * 0.04), mb = Math.round(H * 0.1);
        Object.assign(E, { W: W, H: H, ox: mx, oy: mt, bb: caixaArte(img) });
        E.cv = tela(W + 2 * mx, H + mt + mb); E.g = E.cv.getContext('2d');
        if (global.getComputedStyle(card).position === 'static') card.style.position = 'relative';
        Object.assign(E.cv.style, { position: 'absolute', left: -mx / W * 100 + '%', top: -mt / H * 100 + '%', width: E.cv.width / W * 100 + '%', height: E.cv.height / H * 100 + '%', pointerEvents: 'none', zIndex: 3 });
        card.appendChild(E.cv);
        const c = contornoExterno(img, W, H); E.sil = c.sil;
        const sl = tela(W, H), gs = sl.getContext('2d'); gs.drawImage(c.sil, 0, 0); gs.globalCompositeOperation = 'source-in'; gs.fillStyle = 'rgb(' + LUZ + ')'; gs.fillRect(0, 0, W, H);
        const h = tela(E.cv.width, E.cv.height), gh = h.getContext('2d'); gh.shadowColor = 'rgb(' + LUZ + ')'; gh.shadowBlur = 0.05 * W; gh.drawImage(sl, mx, mt); gh.shadowBlur = 0; gh.globalCompositeOperation = 'destination-out'; gh.drawImage(sl, mx, mt);
        E.halo = h;
        const b = document.createElement('div'); b.innerHTML = SELO;
        Object.assign(b.style, { position: 'absolute', right: '-5%', top: '1%', width: '21%', aspectRatio: '1', zIndex: 4, pointerEvents: 'none', filter: 'drop-shadow(0 0 5px rgba(' + LUZ + ',.9))' });
        card.appendChild(b); E.badge = b;
        try { b.animate([{ transform: 'scale(.2) rotate(-60deg)' }, { transform: 'scale(1.3) rotate(8deg)', offset: 0.6 }, { transform: 'scale(1) rotate(0deg)' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.3,1)' }); } catch (e) { /* sem animação */ }
        requestAnimationFrame(function (tt) { E.ult = tt; E.t0 = tt; quadroAura(E, tt); });
        resolve(E);
      };
      if (!img || (img.complete && img.naturalWidth)) montar(); else img.addEventListener('load', montar, { once: true });
    });
    return E.pronto;
  }
  function pararAura(E) { E.parou = true; if (E.cv) E.cv.remove(); if (E.badge) E.badge.remove(); if (estados.get(E.card) === E) estados.delete(E.card); }
  function desligarAura(card, agora) { const E = estados.get(card); if (!E) return; if (agora) { pararAura(E); return; } E.saindo = true; if (E.badge) try { E.badge.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(1.4)' }], { duration: 300, fill: 'forwards' }); } catch (e) {} }
  function quadroAura(E, t) {
    if (E.parou) return;
    requestAnimationFrame(function (tt) { quadroAura(E, tt); });
    const dt0 = (t - E.ult) / 1000; if (dt0 < 0.028) return;   // ~30 quadros por segundo
    const dt = Math.min(0.05, dt0); E.ult = t;
    if (!E.card.isConnected) { E.fora = (E.fora || 0) + dt; if (E.fora > 5) pararAura(E); return; }
    E.fora = 0;
    E.vis += ((E.saindo || E.pausa ? 0 : 1) - E.vis) * Math.min(1, dt * (E.saindo || E.pausa ? 7 : 3));
    if (E.saindo && E.vis < 0.02) { pararAura(E); return; }
    if (E.badge && !E.saindo) E.badge.style.opacity = E.vis > 0.98 ? '' : clamp(E.vis).toFixed(2);
    const g = E.g, v = E.vis, s = (t - E.t0) / 1000, bb = E.bb, fw = E.W * (bb.x1 - bb.x0), fh = E.H * (bb.y1 - bb.y0), fx0 = E.ox + E.W * bb.x0, fy0 = E.oy + E.H * bb.y0;
    g.clearRect(0, 0, E.cv.width, E.cv.height);
    if (v < 0.01) return;
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(0.32 * v * (0.75 + 0.25 * Math.sin(s * 1.8))); g.drawImage(E.halo, 0, 0); g.globalCompositeOperation = 'source-over';
    const cx = fx0 + fw / 2, cy = fy0 + fh * 0.94, rx = fw * 0.56, ry = fw * 0.085, ph = s * (E.calmo ? 0.55 : 1.15) + 1.2, sn = Math.sin(ph), frente = sn > 0, dir = sn > 0 ? -1 : 1, k = 0.82 + 0.18 * sn;
    const fin = { x: cx + rx * Math.cos(ph), y: cy + ry * sn }, hf = fw * 0.21 * k, lw = Math.max(1.2, fw * 0.007);
    if (!E.rUlt || s - E.rUlt > 0.3) { E.rUlt = s; E.rs.push({ x: fin.x, y: fin.y, t0: s, f: frente }); if (E.rs.length > 8) E.rs.shift(); }
    const ondas = (fr) => E.rs.forEach(function (r) { const u = (s - r.t0) / 1.4; if (u >= 1 || r.f !== fr) return; g.globalAlpha = v * 0.7 * (1 - u); g.beginPath(); g.ellipse(r.x, r.y, fw * (0.03 + 0.09 * u), fw * (0.008 + 0.02 * u), 0, 0, PI2); g.lineWidth = lw; g.strokeStyle = '#eafcff'; g.stroke(); });
    g.globalAlpha = v * 0.22; g.beginPath(); g.ellipse(cx, cy, rx * 1.02, ry * 1.06, 0, 0, PI2); g.fillStyle = 'rgb(' + LUZ + ')'; g.fill();   // a água
    g.globalAlpha = v; ondaAnel(g, cx, cy, rx, ry, Math.PI, PI2, s, lw); ondas(false);
    if (!frente) { g.globalAlpha = v; barbatana(g, fin.x, fin.y, hf, dir, s, k); }
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1; g.drawImage(E.sil, E.ox, E.oy); g.globalCompositeOperation = 'source-over';   // o que está atrás some atrás da carta
    g.globalAlpha = v; ondaAnel(g, cx, cy, rx, ry, 0, Math.PI, s, lw); ondas(true);
    if (frente) { g.globalAlpha = v; barbatana(g, fin.x, fin.y, hf, dir, s, k); }
    const ciclo = s % 5.5; if (ciclo < 0.55 && !E.calmo) { const o = { x: fx0 + fw * ARTE.olho.x, y: fy0 + fh * ARTE.olho.y }; g.globalAlpha = 1; kira(g, o.x, o.y, fw * 0.07 * Math.sin(Math.PI * ciclo / 0.55), v, s); }   // o olho vermelho piscando de vez em quando
    g.globalAlpha = 1;
  }

  /* ═════════ CENAS ═════════ */
  function regraDevora(n) { const r = (Efeitos.endrik && Efeitos.endrik.regra && Efeitos.endrik.regra.devora) || [1, 2]; return r.indexOf(Math.round(n)) >= 0; }
  function textoRegra() { const r = ((Efeitos.endrik && Efeitos.endrik.regra && Efeitos.endrik.regra.devora) || [1, 2]).slice().sort(); return r.length > 1 ? r.slice(0, -1).join(', ') + ' OU ' + r[r.length - 1] : String(r[0]); }
  function bolhasFundo(PT, P, dt, taxa, e) { if (Math.random() < taxa * dt) pt(PT, { f: 'bolha', x: rnd(0, P.W), y: P.H + 10, vx: rnd(-10, 10), vy: -rnd(50, 110) * e, s: rnd(2.5, 6) * e, rot: rnd(0, 6), life: rnd(2500, 4000) }); }
  function sombraTub(g, x, y, s, a) { if (a <= 0.01) return; g.save(); g.globalAlpha = a * 0.35; g.beginPath(); g.ellipse(x, y, s * 0.42, s * 0.07, 0, 0, PI2); g.fillStyle = '#020610'; g.fill(); g.restore(); }

  /* METAL SHARK: o tubarão sai da carta, morde, dispara o canhão e volta */
  function ataque(end, alvo, op, calmo) {
    const W = global.innerWidth, H = global.innerHeight, rE = caixaTela(end), rT = caixaTela(alvo), CE = centro(rE), CT = centro(rT), e = escDe(rE), et = escDe(rT);
    const O = pontoArte(end, ARTE.boca), T = { x: CT.x, y: CT.y - rT.height * 0.04 }, Ln = pontoArte(end, ARTE.lente);
    const dx = T.x - O.x, dy = T.y - O.y, Ld = Math.hypot(dx, dy) || 1, ux = dx / Ld, uy = dy / Ld, lado = ux >= 0 ? 1 : -1;
    const S = clamp(rE.width * 1.15, 120, 340);
    const mx = (O.x + T.x) / 2, my = (O.y + T.y) / 2; let qx = mx - dy * 0.2, qy = my + dx * 0.2; if (qy > my) { qx = mx + dy * 0.2; qy = my - dx * 0.2; }   // arco por cima
    const aTan = Math.atan2(T.y - qy, T.x - qx), aFim = poseHorizontal(aTan, 0.85), B = centroPelaBoca(T, aFim, S);
    const pos = u => { const v = 1 - u; return { x: v * v * O.x + 2 * v * u * qx + u * u * B.x, y: v * v * O.y + 2 * v * u * qy + u * u * B.y }; };
    const som = sonoriza(op), img = arteDe(end).img, sE = guarda(end), sT = guarda(alvo), fE = filtroBase(end), fT = filtroBase(alvo);
    const tL = calmo ? 460 : 680, V = 340, tHit = tL + V, tLaser = tHit + 100, tSac = tHit + 240, tVolta = tHit + 640, tChega = tVolta + 380, FIM = tChega + 520;
    const usaLaser = op.laser !== false, usaCut = op.cutin !== false && !calmo && img, titulo = op.titulo === false ? null : (op.titulo === true || op.titulo == null ? 'METAL SHARK!' : String(op.titulo));
    const fh = clamp(Math.min(W, H) * 0.085, 40, 64), fw = Math.min(W - 24, fh * 7.6), fy = clamp(Math.min(rE.top, rT.top) - fh * 0.85, fh * 0.75 + 6, H - fh), fx = (CE.x + CT.x) / 2;
    const bh = clamp(Math.min(W, H) * 0.22, 80, 190), by = clamp(Math.min(CE.y, CT.y) - Math.max(rE.height, rT.height) * 0.12, bh * 0.62 + 6, H - bh * 0.62 - 6);
    const PT = [], AN = [], RA = [], OLp = pontoArte(end, ARTE.olho);
    let tLanca = null, tNhac = null, tZap = null, tChegou = null, travou = null, numT = null, letras = null, lZap = null, flash = 0, oxT = 0, oyT = 0;
    const extraNhac = (g, tinta, fundo) => { g.fillStyle = tinta; estrelaDentada(g, T.x, T.y, 170 * et, 14, 0.2, 5, 0.36); g.fill(); const zz = rT.width * 0.62, n = 6; g.beginPath(); for (let i = 0; i <= n; i++) { const x = T.x - zz + i * 2 * zz / n, y = T.y + (i % 2 ? -1 : 1) * rT.height * 0.1; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.lineWidth = 12 * et; g.strokeStyle = fundo; g.lineJoin = 'miter'; g.stroke(); };
    const extraLanca = (g, tinta) => { g.fillStyle = tinta; estrelaDentada(g, O.x, O.y, 80 * e, 10, 0.1, 9, 0.4); g.fill(); };
    const ev = [
      { t: 0, fn: function (P) { som('sonar'); som('servo'); AN.push({ t0: P.t, x: Ln.x, y: Ln.y, r0: 10 * e, r1: Math.max(W, H) * 0.6, cor: CIANO, w: 3 * e, dur: 900, fino: true }); const E = estados.get(end); if (E) E.pausa = true; } },
      { t: 90, fn: function () { if (titulo) som('faixa'); } },
      { t: 170, fn: function () { if (usaCut) som('cutin'); } },
      { t: 240, fn: function (P) { som('carga'); AN.push({ t0: P.t, x: Ln.x, y: Ln.y, r0: 10 * e, r1: Math.max(W, H) * 0.5, cor: CIANO, w: 2.5 * e, dur: 800, fino: true }); } },
      { t: tL, fn: function (P) {   // lançamento
        tLanca = P.t; som('lanca'); som('voo', V / 1000 + 0.05); P.hit(60); P.impacto([['pos', 34]], O.x, O.y, extraLanca); P.tremor = Math.max(P.tremor, 5);
        respingo(PT, O.x, O.y, 18, 420, e, ux, uy); AN.push({ t0: P.t, x: O.x, y: O.y, r0: 12 * e, r1: 120 * e, cor: CIANO, w: 5 * e, dur: 380 });
        for (let i = 0; i < 6; i++) { const a = rnd(0, PI2), v = rnd(160, 380) * e; pt(PT, { f: 'caco', x: O.x, y: O.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120 * e, ay: 1200 * e, atr: 0.4, s: rnd(4, 7) * e, rot: rnd(0, 6), vr: rnd(-12, 12), life: rnd(500, 800), cor: i % 2 ? VERMELHO : '#ffd6dc' }); }
      } },
      { t: tL + V * 0.55, fn: function () { som('abre'); } },
      { t: tHit, fn: function (P) {   // a mordida
        tNhac = P.t; som('nhac'); P.hit(130); P.impacto([['pos', 44], ['neg', 44], ['inv', 34]], T.x, T.y, extraNhac); P.lento(520, 0.25, 130); P.tremor = 15; flash = 1;
        faiscasMetal(PT, T.x, T.y, 18, et); respingo(PT, T.x, T.y, 16, 520, et);
        for (let i = 0; i < 12; i++) { const a = rnd(0, PI2), v = rnd(260, 700) * et; pt(PT, { f: 'caco', x: T.x, y: T.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 260 * et, ay: 1500 * et, atr: 0.6, s: rnd(6, 11) * et, rot: rnd(0, 6), vr: rnd(-14, 14), life: rnd(700, 1000), cor: i % 3 ? '#2a2a3a' : '#ffffff' }); }
        AN.push({ t0: P.t, x: T.x, y: T.y, r0: 20 * et, r1: 230 * et, cor: CIANO, w: 8 * et, dur: 520 }, { t0: P.t + 80, x: T.x, y: T.y, r0: 20 * et, r1: 300 * et, cor: '#ffffff', w: 5 * et, dur: 620 });
        letras = letrasDe(P.g, 'NHAC!!', clamp(80 * et, 46, 120), 17);
        if (op.dano != null && op.dano !== false) numT = { t0: P.t + 120, txt: '−' + op.dano };
        if (op.onImpacto) { try { op.onImpacto(); } catch (x) { console.error(x); } }
      } },
      { t: tLaser, fn: function (P) { if (!usaLaser) return; tZap = P.t; som('laser'); P.tremor = Math.max(P.tremor, 9); AN.push({ t0: P.t, x: T.x, y: T.y, r0: 16 * et, r1: 200 * et, cor: '#b080ff', w: 7 * et, dur: 480 }); lZap = letrasDe(P.g, 'ZAAP!', clamp(48 * et, 30, 74), 23); for (let i = 0; i < 10; i++) { const a = aFim + rnd(-0.5, 0.5), v = rnd(300, 800) * et; pt(PT, { f: 'risco', x: T.x, y: T.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 3, s: rnd(2, 3.5) * et, life: rnd(200, 380), cor: i % 2 ? '#d8c4ff' : '#ffffff' }); } } },
      { t: tSac, fn: function () { som('chacoalha'); } },
      { t: tVolta, fn: function () { som('volta'); } },
      { t: tChega, fn: function (P) { tChegou = P.t; som('mergulho'); respingo(PT, O.x, O.y, 12, 300, e); AN.push({ t0: P.t, x: O.x, y: O.y, r0: 10 * e, r1: 90 * e, cor: CIANO, w: 4 * e, dur: 360 }); } }
    ];
    [190, 280, 350, 405].forEach(function (tb, i) { ev.push({ t: tb, fn: function () { som('bip', i); } }); });
    ev.push({ t: 450, fn: function (P) { travou = P.t; som('trava'); AN.push({ t0: P.t, x: T.x, y: T.y, r0: rT.width * 0.2, r1: rT.width * 0.9, cor: VERMELHO, w: 4 * et, dur: 380 }); } });
    function shark(t) {   // onde está o tubarão e como ele está
      if (tLanca == null || t < tL) return null;
      if (t < tHit) { const u = clamp((t - tL) / V), ue = Math.pow(u, 1.3), p = pos(ue), q = pos(Math.min(1, ue + 0.02)), aT = Math.atan2(q.y - p.y, q.x - p.x); let dA = aFim - aT; while (dA > Math.PI) dA -= PI2; while (dA < -Math.PI) dA += PI2; return { x: p.x, y: p.y, a: aT + dA * ease(clamp((u - 0.6) / 0.4)), k: lerp(0.45, 1, easeOut(clamp(u / 0.35))), boca: u < 0.86 ? 0.25 + 0.75 * ease(clamp((u - 0.45) / 0.38)) : 1 - ease((u - 0.86) / 0.14), jato: 1, lente: 0.55 + 0.25 * Math.sin(t / 40) }; }
      if (t < tVolta) { const s = t - tHit, sac = t > tSac ? Math.sin((t - tSac) / 360 * PI2 * 2) * 0.3 * (1 - clamp((t - tSac) / 400)) : 0, a = aFim + sac, c = centroPelaBoca({ x: T.x + oxT, y: T.y + oyT }, a, S); return { x: c.x, y: c.y, a: a, k: 1, boca: s < 0 ? 1 : 0, jato: 0.4, lente: tZap != null ? Math.max(0.2, 1 - (t - tZap) / 300) : 0.6 }; }
      if (t < tChega) { const u = ease(clamp((t - tVolta) / (tChega - tVolta))), x = lerp(B.x, O.x, u), y = lerp(B.y, O.y, u) - Math.sin(Math.PI * u) * S * 0.35, a = Math.atan2(O.y - B.y - Math.cos(Math.PI * u) * S * 0.6, O.x - B.x); return { x: x, y: y, a: a, k: lerp(1, 0.35, u), boca: 0.35 * (1 - u), jato: 1, lente: 0.3 }; }
      return null;
    }
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 420)) / 420)), prep = ease(clamp(t / tL)) * (1 - ease(clamp((t - tL) / 200)));
      flash = Math.max(0, flash - dt * 3.5);
      /* o Endrik: recua, brilha em ciano e dá o coice na saída do tubarão; balança quando ele volta */
      const kick = tLanca != null ? forma(t - tLanca, 25, 150) : 0, volta = tChegou != null ? forma(t - tChegou, 30, 220) : 0, tre = calmo ? 0 : 1.4 * prep * (t < tL ? 1 : 0);
      end.style.translate = (-ux * (8 * prep + 18 * kick) * e + rnd(-tre, tre)).toFixed(1) + 'px ' + (-uy * (8 * prep + 18 * kick) * e + rnd(-tre, tre) + 6 * volta * e).toFixed(1) + 'px';
      end.style.scale = String(1 + 0.04 * prep + 0.03 * kick + 0.05 * volta);
      const gl = Math.max(prep, kick, volta); end.style.filter = fE + 'drop-shadow(0 0 ' + (20 * gl).toFixed(1) + 'px rgba(' + LUZ + ',' + (0.95 * gl).toFixed(2) + ')) brightness(' + (1 + 0.2 * gl).toFixed(2) + ')';
      /* o alvo: arrancado pela mordida, sacudido e empurrado pelo raio */
      if (tNhac != null) {
        alvo.style.zIndex = '6';
        const s = t - tNhac, kb = forma(s, 30, 320), fl = forma(s, 8, 160), sac = t > tSac && t < tVolta ? Math.sin((t - tSac) / 360 * PI2 * 2) * (1 - clamp((t - tSac) / 400)) : 0, zap = tZap != null ? forma(t - tZap, 20, 260) : 0, solta = t > tVolta ? 1 - ease(clamp((t - tVolta) / 400)) : 1;
        oxT = (ux * 22 * kb + ux * 26 * zap) * et * solta + sac * 10 * et; oyT = (uy * 22 * kb + uy * 26 * zap) * et * solta - 8 * et * kb;
        alvo.style.translate = (oxT + (calmo ? 0 : rnd(-3, 3) * fl)).toFixed(1) + 'px ' + oyT.toFixed(1) + 'px';
        alvo.style.rotate = (lado * 7 * kb * solta + sac * 12).toFixed(2) + 'deg';
        alvo.style.filter = fT + 'brightness(' + (1 + 1.4 * fl + 0.6 * zap).toFixed(2) + ')' + (zap > 0.02 ? ' drop-shadow(0 0 ' + (18 * zap).toFixed(1) + 'px rgba(' + LILAS + ',' + (0.9 * zap).toFixed(2) + '))' : '') + (fl > 0.05 ? ' drop-shadow(0 0 ' + (14 * fl).toFixed(1) + 'px rgba(' + RUBI + ',' + (0.8 * fl).toFixed(2) + '))' : '');
      }
      /* fundo do mar: penumbra azul, bordas escuras, bolhas subindo */
      escurecer(g, P.W, P.H, 0.6 * ease(clamp(t / 260)) * sai, [{ x: CE.x, y: CE.y, rx: rE.width * 0.95, ry: rE.height * 0.82 }, { x: CT.x, y: CT.y, rx: rT.width * 0.95, ry: rT.height * 0.82 }]);
      vinheta(g, P.W, P.H, (0.4 * ease(clamp(t / 400)) + (tNhac != null ? 0.8 * forma(t - tNhac, 30, 500) : 0)) * sai);
      bolhasFundo(PT, P, dt, t < FIM - 500 ? 7 : 0, e);
      /* carga: linhas de velocidade convergindo para a boca da carta e ondas de sonar */
      if (t < tL + 40) { g.globalAlpha = (calmo ? 0.18 : 0.32) * clamp(t / 120); linhasVel(g, O.x, O.y, P.W, P.H, 38, (110 - 50 * prep) * e, 'rgba(210,245,255,1)', calmo ? 3 : t / 50 | 0, 1); g.globalAlpha = 1; }
      if (t < tL) { brilho(g, Ln.x, Ln.y, rE.width * (0.1 + 0.25 * prep), 0.5 + 0.5 * prep, LILAS); if (t > 200) kira(g, OLp.x, OLp.y, rE.width * 0.09 * Math.sin(Math.PI * clamp((t - 200) / 380)), 1, t / 300); }
      aneis(g, AN, t);
      /* mira travando no alvo */
      if (t > 150 && t < tHit + 120) {
        const u = clamp((t - 150) / 300), r = lerp(rT.width * 1.25, rT.width * 0.4, easeOut(u)), al = clamp((t - 150) / 120) * (t < tHit ? 1 : 1 - (t - tHit) / 120);
        mira(g, T.x + (calmo || travou ? 0 : Math.sin(t / 60) * 3 * et), T.y + (calmo || travou ? 0 : Math.cos(t / 80) * 3 * et), r, (1 - easeOut(u)) * 1.6, al, VERMELHO, true);
        if (travou != null) { const s = t - travou; colchetes(g, rT, 8 * et * (1 - easeOut(clamp(s / 160))) + 4, al, VERMELHO); if (s < 600) { g.globalAlpha = al * (1 - ease(clamp((s - 400) / 200))); textoM(g, 'ALVO TRAVADO', clamp(T.x, 80, P.W - 80), rT.bottom + 16 * et, clamp(16 * et, 12, 22), 0, '#ffffff', '#ffd0d6', VERMELHO); g.globalAlpha = 1; } }
      }
      /* cut-in e faixa */
      if (usaCut) cutin(g, P.W, P.H, by, bh, img, (t - 170) / 90, (t - (tL - 100)) / 90, t, lado, clamp((t - 240) / 360), t < 450 ? 'SONAR ...' : 'ALVO TRAVADO');
      if (titulo) faixa(g, P.W, fx, fy, fw, fh, titulo, op.dano != null && op.dano !== false ? 'ATK ' + op.dano : 'ATAQUE', (t - 90) / 170, (t - (tHit + 420)) / 200, ['#a8f1fa', '#1f9cc0', '#0b3550']);
      /* o tubarão: rastro d'água, gotas, bolhas, linhas de movimento */
      const Sh = shark(t);
      if (Sh) {
        const cauda = emTub(Sh.x, Sh.y, S * Sh.k, Sh.a, [-0.45, 0.02]);
        if (t < tHit || (t > tVolta && t < tChega)) { RA.push({ x: cauda.x, y: cauda.y }); if (RA.length > 14) RA.shift(); if (Math.random() < 0.6) pt(PT, { f: 'gota', x: Sh.x + rnd(-0.2, 0.2) * S * Sh.k, y: Sh.y + rnd(-0.05, 0.12) * S * Sh.k, vx: rnd(-60, 60), vy: rnd(-40, 30), ay: 900 * e, s: rnd(2.5, 5) * e, life: rnd(500, 800) }); if (Math.random() < 0.4) pt(PT, { f: 'bolha', x: cauda.x, y: cauda.y, vx: rnd(-30, 30), vy: -rnd(20, 70) * e, atr: 1.5, s: rnd(2.5, 6) * e, rot: rnd(0, 6), life: rnd(500, 900) }); }
        else if (RA.length) RA.shift();
        rastroAgua(g, RA, 16 * e * Sh.k, 0.85);
        if (t < tHit && !calmo) { const a = Sh.a, cs = Math.cos(a), sn = Math.sin(a), r = S * Sh.k * 0.4; g.save(); g.fillStyle = 'rgba(225,248,255,.75)'; for (let k = 0; k < 7; k++) { const o = (k - 3) * r * 0.32, l = (80 + ((k * 53) % 5) * 26) * e, bx = Sh.x - cs * r * 1.3 - sn * o, byy = Sh.y - sn * r * 1.3 + cs * o, w = 2 + (k % 3); g.beginPath(); g.moveTo(bx, byy); g.lineTo(bx - cs * l - sn * w, byy - sn * l + cs * w); g.lineTo(bx - cs * l + sn * w, byy - sn * l - cs * w); g.closePath(); g.fill(); } g.restore(); }
        if (usaLaser && tZap != null && t - tZap < 300) { const s = t - tZap, l = lenteTub(Sh), A = emTub(Sh.x, Sh.y, S, Sh.a, l), far = Math.hypot(P.W, P.H) * 1.2; laser(g, A, { x: A.x + Math.cos(Sh.a) * far, y: A.y + Math.sin(Sh.a) * far }, 22 * et * Math.sin(Math.PI * clamp(s / 300)) * (s < 60 ? s / 60 * 1.4 : 1), 1, s); brilho(g, A.x, A.y, 90 * et, 1 - s / 300, LILAS); }
        tubarao(g, Sh.x, Sh.y, S * Sh.k, Sh.a, { t: t, boca: Sh.boca, jato: Sh.jato, olho: 0.7, lente: Sh.lente, nado: t < tHit || t > tVolta ? 1 : 0.4 });
      }
      passoPt(PT, dt); desenharPt(g, PT);
      if (tLanca != null && t - tLanca < 380) { const s = t - tLanca, tam = clamp(40 * e, 28, 64); g.globalAlpha = s < 260 ? 1 : 1 - (s - 260) / 120; textoM(g, 'VRUUUM!', clamp(O.x - ux * 40 * e, 90, P.W - 90), Math.max(tam, O.y - 80 * e), tam * pop(s / 120), -0.18 * lado, '#ffffff', CIANO, '#1f6f9c'); g.globalAlpha = 1; }
      if (tNhac != null) {   // estrela de impacto, marcas de dente e NHAC!!
        const s = t - tNhac;
        if (s < 240) { const k = s < 70 ? lerp(0.3, 1.15, s / 70) : lerp(1.15, 0.9, (s - 70) / 170); g.save(); g.fillStyle = '#ffe45e'; estrelaDentada(g, T.x, T.y, 130 * et * k, 12, 0.2 + s / 400, 33, 0.4); g.lineJoin = 'round'; g.lineWidth = 6 * et; g.strokeStyle = TINTA; g.stroke(); g.fill(); g.fillStyle = '#fff'; estrelaDentada(g, T.x, T.y, 70 * et * k, 9, 0.5, 34, 0.45); g.fill(); g.restore(); }
        if (s < 160 && !calmo) { g.globalAlpha = 0.6 * (1 - s / 160); linhasVel(g, T.x, T.y, P.W, P.H, 52, Math.min(P.W, P.H) * 0.14, '#fff', 77, 1.2); g.globalAlpha = 1; }
        if (t > tVolta) mordida(g, CT.x + oxT, CT.y + oyT, rT.width * 0.42, (1 - ease(clamp((t - tVolta - 300) / 400))));
        desenharLetras(g, P, letras, T.x, Math.max(60, rT.top - 24 * et), s, clamp(80 * et, 46, 120), 3 * et, '#ffffff', CIANO, '#1f6f9c', 820);
        if (numT) numero(g, P, numT.txt, T.x + rT.width * 0.35, T.y - rT.height * 0.15, t - numT.t0, clamp(46 * et, 30, 70));
        if (flash > 0.01) brilho(g, T.x, T.y, 160 * et, flash, LUZ);
      }
      if (tZap != null && lZap) desenharLetras(g, P, lZap, T.x + Math.cos(aFim) * rT.width * 0.6, T.y + rT.height * 0.36, t - tZap, clamp(48 * et, 30, 74), 2 * et, '#ffffff', '#d8c4ff', '#5a2bb0', 520);
    }
    function limpar() { devolve(sE); devolve(sT); const E = estados.get(end); if (E) E.pausa = false; }
    return rodar(FIM, ev, desenhar, limpar, calmo, op);   // Patch da arena: signal, encerrar e pausado
  }

  /* DEVORADOR: derrotado, o Endrik solta o tubarão contra quem o eliminou (o dado decide) */
  function devorador(end, alvo, op, calmo) {
    const W = global.innerWidth, H = global.innerHeight, rE = caixaTela(end), CE = centro(rE), e = escDe(rE);
    const tem = !!(alvo && alvo.isConnected), rT = tem ? caixaTela(alvo) : null, CT = tem ? centro(rT) : null, et = tem ? escDe(rT) : e;
    const valor = tem ? (op.resultado >= 1 && op.resultado <= 6 ? Math.round(op.resultado) : 1 + Math.floor(Math.random() * 6)) : null, devora = tem && regraDevora(valor);
    const som = sonoriza(op), img = arteDe(end).img, sE = guarda(end), sT = tem ? guarda(alvo) : null, fE = filtroBase(end), fT = tem ? filtroBase(alvo) : '', op0E = end.style.opacity, op0T = tem ? alvo.style.opacity : '';
    const S = clamp(rE.width * 0.95, 110, 300), O = pontoArte(end, ARTE.boca), OL = pontoArte(end, ARTE.olho), Ln = pontoArte(end, ARTE.lente), RC = rachaduras(rE, 7);
    const T = tem ? { x: CT.x, y: CT.y - rT.height * 0.04 } : null, lado = tem ? (CT.x >= CE.x ? 1 : -1) : (CE.x < W / 2 ? 1 : -1);
    const dS = clamp(rE.width * 0.34, 34, 90), ladoZ = CE.x < W / 2 ? 1 : -1, zx0 = CE.x + ladoZ * (rE.width * 0.5 + dS * 1.35), Z = tem ? { x: clamp(zx0 >= dS * 1.3 && zx0 <= W - dS * 1.3 ? zx0 : CE.x - ladoZ * (rE.width * 0.5 + dS * 1.35), dS * 1.3, W - dS * 1.3), y: clamp(CE.y + rE.height * 0.1, dS * 1.6 + 60, H - dS * 2) } : null;   // o dado rola para o lado da carta dele
    const abaixo = tem && CT.y > CE.y + rE.height * 0.3, yC = rE.top - S * 0.16, yB = rE.bottom + S * 0.22, cabe = y => y >= S * 0.45 + 8 && y <= H - S * 0.4;   // o tubarão espera do lado da carta que dá para o alvo
    const Hv = { x: clamp(tem ? lerp(CE.x, CT.x, 0.1) : CE.x, S * 0.62, W - S * 0.62), y: clamp(abaixo ? (cabe(yB) ? yB : yC) : (cabe(yC) ? yC : yB), S * 0.45 + 8, H - S * 0.4) };
    const aReal = tem ? Math.atan2(T.y - Hv.y, T.x - Hv.x) : (lado > 0 ? 0 : Math.PI), aFace = poseHorizontal(aReal, 0.45), aBite = poseHorizontal(aReal, 0.6);
    const tO = 380, tCut = 470, tSai = calmo ? 760 : 1080, tHv = tSai + 520, tMira = tSai + 260, tLanca = tSai + 430, tPousa = tLanca + 820, tAtq = tPousa + 560, tPov = tAtq + 170, tSnap = tPov + 540, tFecha = tSnap + 70;
    const FIM = !tem ? tHv + 2000 : (devora ? tFecha + 2500 : tFecha + 2500);
    const usaCut = op.cutin !== false && !calmo && img, titulo = op.titulo === false ? null : (op.titulo === true || op.titulo == null ? 'DEVORADOR' : String(op.titulo));
    const fh = clamp(Math.min(W, H) * 0.085, 40, 64), fw = Math.min(W - 24, fh * 7.6), fy = tem ? clamp(Math.min(rE.top, rT.top) - fh * 0.85, fh * 0.75 + 6, H - fh) : (rE.bottom + fh * 0.8 < H - fh * 0.6 ? rE.bottom + fh * 0.8 : clamp(rE.top - fh * 1.6, fh * 0.75 + 6, H - fh)), fx = tem ? (CE.x + CT.x) / 2 : CE.x;
    const bh = clamp(Math.min(W, H) * 0.22, 80, 190), by = clamp(CE.y - rE.height * 0.12, bh * 0.62 + 6, H - bh * 0.62 - 6);
    const dd = tem ? (CT.x < W / 2 ? 1 : -1) : 1, desvio = tem ? clamp(rT.width * 1.25, 60, W * 0.4) * dd : 0;
    const PT = [], AN = [], RA = [];
    let tBurst = null, tDado = null, travou = null, tNhac = null, tPane = null, tQuebra = null, tSaiu = null, tDesv = null, letras = null, lS = null, lQ = null, flash = 0, mastigadas = [];
    const dado = tem ? criaDado({ x: CE.x, y: CE.y - rE.height * 0.1 }, Z, dS, valor, tLanca, tPousa - tLanca, function (nome, i, x, y) { som('quica', i); respingo(PT, x, y + dS * 0.5, 3, 140, e); }) : null;
    const extraBurst = (g, tinta) => { g.fillStyle = tinta; estrelaDentada(g, O.x, O.y, 140 * e, 13, 0.1, 9, 0.38); g.fill(); };
    const ry0 = tem ? clamp(rT.height * 0.64, 70, H * 0.42) : 0, rx0 = tem ? clamp(rT.width * 1.25, 90, W * 0.48) : 0;
    const extraNhac = (g, tinta, fundo) => { dentada(g, W, H, T.y, Math.max(10, Math.min(W, H) * 0.035), clamp(rT.width * 0.36, 38, 100), tinta, fundo); };
    const ev = [
      { t: 0, fn: function () { som('acorda'); desligarAura(end); } },
      { t: 90, fn: function () { if (titulo) som('faixa'); } },
      { t: 160, fn: function () { som('racha'); } },
      { t: tO, fn: function (P) { som('olho'); AN.push({ t0: P.t, x: OL.x, y: OL.y, r0: 6 * e, r1: 70 * e, cor: VERMELHO, w: 3 * e, dur: 420 }); } },
      { t: tCut, fn: function () { if (usaCut) som('cutin'); som('servo'); } },
      { t: tCut + 120, fn: function () { som('carga'); } },
      { t: tSai, fn: function (P) {   // o tubarão estoura para fora da carta
        tBurst = P.t; som('explode'); P.hit(90); P.impacto([['pos', 40], ['neg', 36]], O.x, O.y, extraBurst); P.tremor = 11; flash = 1;
        respingo(PT, O.x, O.y, 26, 560, e); AN.push({ t0: P.t, x: O.x, y: O.y, r0: 16 * e, r1: 200 * e, cor: CIANO, w: 7 * e, dur: 520 }, { t0: P.t + 70, x: O.x, y: O.y, r0: 16 * e, r1: 260 * e, cor: '#ffffff', w: 4 * e, dur: 600 });
        for (let i = 0; i < 14; i++) { const a = rnd(0, PI2), v = rnd(200, 520) * e; pt(PT, { f: 'caco', x: O.x + rnd(-0.3, 0.3) * rE.width, y: O.y + rnd(-0.2, 0.2) * rE.height, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 200 * e, ay: 1300 * e, atr: 0.4, s: rnd(5, 10) * e, rot: rnd(0, 6), vr: rnd(-12, 12), life: rnd(700, 1100), cor: i % 3 ? '#8b8f99' : VERMELHO }); }
        lS = letrasDe(P.g, 'SPLASH!!', clamp(64 * e, 40, 100), 31);
      } },
      { t: tSai + 380, fn: function () { if (!tem) som('duvida'); } }
    ];
    if (tem) {
      ev.push({ t: tMira, fn: function () { som('bip', 0); } }, { t: tMira + 120, fn: function () { som('bip', 1); } }, { t: tMira + 220, fn: function () { som('bip', 2); } });
      ev.push({ t: tMira + 330, fn: function (P) { travou = P.t; som('trava'); AN.push({ t0: P.t, x: T.x, y: T.y, r0: rT.width * 0.2, r1: rT.width * 0.9, cor: VERMELHO, w: 4 * et, dur: 380 }); } });
      ev.push({ t: tLanca, fn: function () { som('lancaDado'); } });
      ev.push({ t: tPousa, fn: function (P) {
        tDado = P.t; som(devora ? 'sucesso' : 'falha'); AN.push({ t0: P.t, x: Z.x, y: Z.y, r0: dS * 0.6, r1: 360 * e, cor: devora ? VERMELHO : '#c9ced8', w: 5 * e, dur: 520 });
        if (devora) for (let i = 0; i < 12; i++) { const a = rnd(0, PI2), v = rnd(120, 420) * e; pt(PT, { f: 'faisca', cor: i % 2 ? '#fff' : '#ff8a96', x: Z.x, y: Z.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 3, s: rnd(6, 13) * e, rot: rnd(0, 1), life: rnd(300, 600) }); }
        if (op.onDado) { try { op.onDado({ resultado: valor, devora: devora }); } catch (x) { console.error(x); } }
      } });
      let tt = tSai + 300, gap = 420, k = 0; while (tt < tAtq - 80) { const kk = k++; ev.push({ t: tt, fn: function () { som('dun', kk); } }); gap = Math.max(130, gap * 0.8); tt += gap; }
      ev.push({ t: tAtq, fn: function () { som('dash'); } });
      ev.push({ t: tPov, fn: function () { som('bocarra'); } });
      if (!devora) ev.push({ t: tSnap - 150, fn: function (P) { tDesv = P.t; som('esquiva'); } });
      ev.push({ t: tFecha, fn: function (P) {
        tNhac = P.t;
        if (devora) {
          som('devora'); P.hit(150); P.impacto([['pos', 50], ['neg', 50], ['inv', 40]], T.x, T.y, extraNhac); P.lento(600, 0.25, 150); P.tremor = 18;
          alvo.style.opacity = '0'; faiscasMetal(PT, T.x, T.y, 16, et); respingo(PT, T.x, T.y, 14, 520, et);
          AN.push({ t0: P.t, x: T.x, y: T.y, r0: 20 * et, r1: 280 * et, cor: VERMELHO, w: 9 * et, dur: 560 }, { t0: P.t + 90, x: T.x, y: T.y, r0: 20 * et, r1: 340 * et, cor: '#ffffff', w: 5 * et, dur: 660 });
          letras = letrasDe(P.g, 'NHAC!!!', clamp(92 * et, 50, 130), 41);
        } else {
          som('vazio'); P.hit(70); P.impacto([['neg', 40]], T.x, T.y, extraNhac); P.tremor = 8;
          letras = letrasDe(P.g, 'NHAC!', clamp(60 * et, 38, 90), 43);
        }
        if (op.onImpacto) { try { op.onImpacto({ devorou: devora }); } catch (x) { console.error(x); } }
      } });
      if (devora) {
        [260, 470, 680].forEach(function (d, i) { ev.push({ t: tFecha + d, fn: function (P) { som('mastiga', i); mastigadas.push(P.t); const B = bocaAtual(P.t); for (let j = 0; j < 6; j++) { const a = rnd(-Math.PI, 0), v = rnd(140, 360) * et; pt(PT, { f: 'caco', x: B.x, y: B.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 1200 * et, atr: 0.4, s: rnd(5, 9) * et, rot: rnd(0, 6), vr: rnd(-12, 12), life: rnd(600, 900), cor: j % 3 ? '#ffffff' : (j % 2 ? VERMELHO : '#2a2a3a') }); } } }); });
        ev.push({ t: tFecha + 930, fn: function () { som('engole'); } });
        ev.push({ t: tFecha + 1180, fn: function (P) { tSaiu = P.t; som('sai'); } });
        ev.push({ t: tFecha + 1480, fn: function () { som('carimbo'); } });
      } else {
        ev.push({ t: tFecha + 330, fn: function () { som('duvida'); } });
        ev.push({ t: tFecha + 600, fn: function (P) { tPane = P.t; som('pane'); } });
        ev.push({ t: tFecha + 1120, fn: function (P) { tQuebra = P.t; som('desmancha'); P.hit(60); P.impacto([['pos', 30]], T.x, T.y, null); P.tremor = 10; const c = centroPelaBoca(T, aBite, S); sucata(PT, c.x, c.y, et, S); lQ = letrasDe(P.g, 'CLANK!', clamp(56 * et, 36, 86), 47); } });
        ev.push({ t: tFecha + 1520, fn: function () { som('carimbo'); } });
      }
    } else {
      ev.push({ t: tHv + 650, fn: function (P) { tPane = P.t; som('pane'); } });
      ev.push({ t: tHv + 1150, fn: function (P) { tQuebra = P.t; som('desmancha'); P.hit(60); P.impacto([['pos', 30]], Hv.x, Hv.y, null); P.tremor = 10; sucata(PT, Hv.x, Hv.y, e, S); lQ = letrasDe(P.g, 'CLANK!', clamp(56 * e, 36, 86), 47); } });
    }
    function bocaAtual(t) { const sh = shark(t); return sh ? emTub(sh.x, sh.y, S * sh.k, sh.a, BOCA_T) : (T || Hv); }
    function shark(t) {
      if (tBurst == null || t < tSai) return null;
      if (tQuebra != null && t >= tQuebra) return null;
      if (t < tHv) {   // sai da carta num arco e encara o alvo
        const u = clamp((t - tSai) / (tHv - tSai)), ue = easeOut(u), cx = lerp(O.x, Hv.x, 0.3), cy = Math.min(O.y, Hv.y) - S * 0.7, v = 1 - ue, p = { x: v * v * O.x + 2 * v * ue * cx + ue * ue * Hv.x, y: v * v * O.y + 2 * v * ue * cy + ue * ue * Hv.y };
        const ui = Math.min(1, ue + 0.03), vi = 1 - ui, q = { x: vi * vi * O.x + 2 * vi * ui * cx + ui * ui * Hv.x, y: vi * vi * O.y + 2 * vi * ui * cy + ui * ui * Hv.y }, aT = Math.atan2(q.y - p.y, q.x - p.x);
        let a = aT; if (u > 0.6) { let d = aFace - aT; while (d > Math.PI) d -= PI2; while (d < -Math.PI) d += PI2; a = aT + d * ease((u - 0.6) / 0.4); }
        return { x: p.x, y: p.y, a: a, k: lerp(0.3, 1, easeOut(clamp(u * 1.6))), boca: 0.7 * (1 - u) + 0.2, jato: 1, lente: 0.4, olho: 1 };
      }
      const s = (t - tHv) / 1000;
      if (!tem) {   // não acha ninguém: olha para os lados, engasga e vira sucata
        const olha = Math.sin(s * 5) > 0 ? 0 : Math.PI, pn = tPane != null ? t - tPane : -1, tr = pn > 0 && !calmo ? rnd(-1, 1) * 5 * e * clamp(pn / 300) : 0;
        return { x: Hv.x + tr, y: Hv.y + Math.sin(s * 3) * S * 0.04 + (pn > 0 ? pn * 0.02 * e : 0), a: olha + (pn > 0 ? rnd(-0.08, 0.08) : 0), k: 1, boca: 0.3, jato: pn > 0 ? (Math.random() < 0.5 ? 0.2 : 0.8) : 0.5, lente: 0.2, olho: 1, apagado: pn > 0 };
      }
      if (t < tAtq) return { x: Hv.x + Math.sin(s * 2.2) * S * 0.07, y: Hv.y + Math.sin(s * 4.4) * S * 0.045, a: aFace + Math.sin(s * 2.2) * 0.07, k: 1, boca: 0.2 + 0.45 * Math.max(0, Math.sin(s * 7)), jato: 0.6, lente: 0.5 + 0.3 * Math.sin(s * 9), olho: 1 };
      if (t < tPov + 140) {   // o bote
        const u = clamp((t - tAtq) / (tPov + 140 - tAtq)), ue = easeIn(u), B = centroPelaBoca(T, aBite, S), x = lerp(Hv.x, B.x, ue), y = lerp(Hv.y, B.y, ue);
        return { x: x, y: y, a: lerp(aFace, aBite, ease(u)), k: 1 + 0.6 * ue, boca: 0.3 + 0.7 * clamp(u * 1.5), jato: 1, lente: 0.9, olho: 1, sumir: clamp((t - tPov) / 140) };
      }
      if (t < tFecha + 120) return null;   // bocarra em primeira pessoa
      const c = centroPelaBoca(T, aBite, S), d = t - tFecha;
      if (devora) {
        let boca = 0; mastigadas.forEach(function (m) { boca = Math.max(boca, 0.4 * Math.sin(Math.PI * clamp((t - m) / 160))); });
        const gulp = forma(d - 930, 40, 160), sx = tSaiu != null ? t - tSaiu : -1;
        if (sx > 0) { const u = clamp(sx / 520), dir = c.x < W / 2 ? -1 : 1, ue = easeIn(u); return { x: c.x + dir * ue * (W * 0.7 + S), y: c.y - Math.sin(Math.PI * u) * S * 0.3 + ue * S * 0.2, a: dir > 0 ? -0.15 : Math.PI + 0.15, k: 1, boca: 0.2, jato: 1, lente: 0.3, olho: 1 }; }
        return { x: c.x, y: c.y - gulp * S * 0.04, a: aBite + Math.sin(d / 70) * 0.03, k: 1, boca: boca, jato: 0.4, lente: 0.3, olho: 1, esticar: -0.12 * gulp };
      }
      const pn = tPane != null ? t - tPane : -1, tr = pn > 0 && !calmo ? rnd(-1, 1) * (3 + 6 * clamp(pn / 500)) * et : 0, procura = d > 300 ? Math.sin((d - 300) / 90) * 0.25 : 0;
      return { x: c.x + tr, y: c.y + tr * 0.6, a: aBite + procura + (pn > 0 ? rnd(-0.06, 0.06) : 0), k: 1, boca: 0.1, jato: pn > 0 ? (Math.random() < 0.5 ? 0.1 : 0.9) : 0.4, lente: 0.2, olho: 1, apagado: pn > 0 };
    }
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 420)) / 420));
      flash = Math.max(0, flash - dt * 3);
      P.mono = 0.7 * ease(clamp(t / 400)) * (1 - ease(clamp((t - tSai - 200) / 600)));
      /* a carta do Endrik: racha, perde a cor, treme; estoura e some */
      const q = clamp(t / 520), b = tBurst != null ? forma(t - tBurst, 10, 180) : 0, some = clamp((t - tSai - 500) / 800);
      end.style.translate = (calmo || tBurst != null ? 0 : rnd(-2.5, 2.5) * q).toFixed(1) + 'px ' + (16 * e * ease(some)).toFixed(1) + 'px';
      end.style.filter = fE + 'grayscale(' + q.toFixed(2) + ') brightness(' + (1 - 0.2 * q + 1.6 * b - 0.3 * some).toFixed(2) + ')';
      end.style.opacity = String(1 - ease(some));
      if (tem && !devora) {   // o alvo escapa por um triz e volta
        const u = tDesv != null ? ease(clamp((t - tDesv) / 130)) : 0, volta = clamp((t - tFecha - 1150) / 420), x = desvio * u * (1 - ease(volta));
        alvo.style.translate = x.toFixed(1) + 'px 0px'; alvo.style.rotate = (dd * 8 * u * (1 - ease(volta))).toFixed(2) + 'deg'; if (u > 0) alvo.style.zIndex = '6';
      }
      if (tem && t > tPov && t < tFecha) { const m = clamp((t - tPov) / 200), sh = calmo ? 0 : 2.2 * m * et; if (devora || tDesv == null) { alvo.style.translate = rnd(-sh, sh).toFixed(1) + 'px ' + rnd(-sh, sh).toFixed(1) + 'px'; alvo.style.filter = fT + 'drop-shadow(0 0 ' + (10 * m).toFixed(1) + 'px rgba(' + RUBI + ',' + (0.8 * m).toFixed(2) + '))'; } }
      if (tem && !devora && t > tFecha) alvo.style.filter = fT;
      /* fundo do mar */
      escurecer(g, P.W, P.H, 0.55 * ease(clamp((t - tSai + 300) / 400)) * sai, tem ? [{ x: CT.x, y: CT.y, rx: rT.width * 0.95, ry: rT.height * 0.82 }, { x: Hv.x, y: Hv.y, rx: S * 0.8, ry: S * 0.6 }, { x: Z.x, y: Z.y, rx: dS * 2.4, ry: dS * 2.2 }] : [{ x: Hv.x, y: Hv.y, rx: S * 0.8, ry: S * 0.6 }]);
      vinheta(g, P.W, P.H, (0.35 * ease(clamp((t - tSai) / 400)) + (tNhac != null ? 0.8 * forma(t - tNhac, 30, 500) : 0)) * sai, devora && tNhac != null ? '150,20,40' : null);
      if (t > tSai) bolhasFundo(PT, P, dt, t < FIM - 500 ? 6 : 0, e);
      /* rachaduras e o olho vermelho acendendo na carta */
      desenharRachas(g, RC, clamp(t / 700), 0, Math.max(1.5, 2.4 * e), 1 - ease(some));
      if (t > tO && t < tSai + 80) { const u = t - tO; brilho(g, OL.x, OL.y, rE.width * 0.2, 0.7 + 0.3 * Math.sin(u / 60), RUBI); kira(g, OL.x, OL.y, rE.width * 0.12 * Math.sin(Math.PI * clamp(u / 420)), 1, u / 300); if (u > 200) brilho(g, Ln.x, Ln.y, rE.width * (0.1 + 0.15 * clamp((u - 200) / 400)), 0.8, LILAS); }
      aneis(g, AN, t);
      if (titulo) faixa(g, P.W, fx, fy, fw, fh, titulo, tem ? textoRegra() + ' NO DADO' : 'SEM ALVO', (t - 90) / 170, (t - (tem ? tPousa + 300 : tSai + 700)) / 200, ['#ff8a98', '#c8102e', '#4a0716']);
      if (usaCut) cutin(g, P.W, P.H, by, bh, img, (t - tCut) / 90, (t - (tSai - 90)) / 90, t, lado, clamp((t - tCut - 120) / 420), 'SISTEMA ONLINE', 0.4);
      /* mira no assassino */
      if (tem && t > tMira && t < tFecha) {
        const u = clamp((t - tMira) / 330), r = lerp(rT.width * 1.25, rT.width * 0.4, easeOut(u)), al = clamp((t - tMira) / 120) * (t < tPov ? 1 : 1 - clamp((t - tPov) / 120));
        mira(g, T.x, T.y, r, (1 - easeOut(u)) * 1.6, al, VERMELHO, true);
        if (travou != null) { colchetes(g, rT, 8 * et * (1 - easeOut(clamp((t - travou) / 160))) + 4, al, VERMELHO); const s = t - travou; if (s < 700) { g.globalAlpha = al * (1 - ease(clamp((s - 500) / 200))); textoM(g, 'ALVO TRAVADO', clamp(T.x, 80, P.W - 80), rT.bottom + 16 * et, clamp(16 * et, 12, 22), 0, '#ffffff', '#ffd0d6', VERMELHO); g.globalAlpha = 1; } }
      }
      /* o dado */
      if (tem && t >= tLanca) {
        const br = t >= tPousa ? (t < tAtq ? 0.6 + 0.4 * Math.sin((t - tPousa) / 70) : Math.max(0, 1 - (t - tAtq) / 400)) : 0, daA = 1 - ease(clamp((t - tAtq - 100) / 260));
        if (daA > 0.01) { g.save(); g.globalAlpha = daA; dado.desenhar(g, t, br, devora ? RUBI : '200,205,215'); g.restore(); }
        if (t < tPousa + 420) { const a = clamp((t - tLanca) / 150) * (1 - ease(clamp((t - tPousa - 220) / 200))); g.globalAlpha = a; textoM(g, textoRegra() + ' = DEVORA', clamp(Z.x, 90, P.W - 90), Z.y - dS * 1.45, clamp(17 * e, 12, 24), -0.04, '#ffffff', '#ffd0d6', VERMELHO); g.globalAlpha = 1; }
        if (tDado != null) { const s = t - tDado, a = daA * clamp(s / 120); g.globalAlpha = a; const tam = clamp(30 * e, 20, 44), mw = medir(g, devora ? 'DEVORA!' : 'FALHOU', tam) / 2 + 10; textoM(g, devora ? 'DEVORA!' : 'FALHOU', clamp(Z.x, mw, P.W - mw), Z.y + dS * 1.1, tam * pop(clamp(s / 180)), -0.05, devora ? '#ffffff' : '#eef0f4', devora ? '#ffd0d6' : '#b9bfca', devora ? VERMELHO : '#3a3f4a'); textoM(g, String(valor), Z.x + dS * 0.8, Z.y - dS * 0.75, clamp(34 * e, 22, 50) * pop(clamp((s - 60) / 160)), 0.1, '#ffffff', '#ffffff', devora ? VERMELHO : '#3a3f4a'); g.globalAlpha = 1; }
      }
      /* o tubarão */
      const Sh = shark(t);
      if (Sh) {
        const kS = S * Sh.k, cauda = emTub(Sh.x, Sh.y, kS, Sh.a, [-0.45, 0.02]), nadando = t < tHv || (t > tAtq && t < tPov + 140) || (tSaiu != null && t > tSaiu);
        if (nadando) { RA.push({ x: cauda.x, y: cauda.y }); if (RA.length > 14) RA.shift(); if (Math.random() < 0.5) pt(PT, { f: 'gota', x: Sh.x + rnd(-0.2, 0.2) * kS, y: Sh.y + rnd(-0.05, 0.12) * kS, vx: rnd(-60, 60), vy: rnd(-40, 30), ay: 900 * e, s: rnd(2.5, 5) * e, life: rnd(500, 800) }); }
        else if (RA.length) RA.shift();
        if (Math.random() < 0.25) pt(PT, { f: 'bolha', x: cauda.x, y: cauda.y, vx: rnd(-20, 20), vy: -rnd(20, 60) * e, atr: 1.5, s: rnd(2.5, 5.5) * e, rot: rnd(0, 6), life: rnd(500, 900) });
        if (Sh.apagado && Math.random() < 0.35) { const p = emTub(Sh.x, Sh.y, kS, Sh.a, [rnd(-0.3, 0.3), rnd(-0.15, 0.1)]); pt(PT, { f: 'fumaca', cor: Math.random() < 0.5 ? '#3a3f48' : '#5b616c', x: p.x, y: p.y, vx: rnd(-20, 20), vy: -rnd(30, 70) * e, atr: 1.2, s: rnd(8, 14) * e, life: rnd(600, 900) }); if (Math.random() < 0.4) faiscasMetal(PT, p.x, p.y, 3, e * 0.6); }
        rastroAgua(g, RA, 16 * e * Sh.k, 0.85 * (1 - (Sh.sumir || 0)));
        if (t > tAtq && t < tPov + 140 && !calmo) { g.globalAlpha = 0.4; linhasVel(g, T.x, T.y, P.W, P.H, 46, Math.min(P.W, P.H) * 0.16, '#e8faff', t / 50 | 0, 1.1); g.globalAlpha = 1; }
        if (t > tHv && t < tAtq) sombraTub(g, Sh.x, Sh.y + S * 0.42, S, 0.8);
        const desenhaTub = () => tubarao(g, Sh.x, Sh.y, kS, Sh.a, { t: t, boca: Sh.boca, jato: Sh.jato, olho: Sh.olho, lente: Sh.lente, apagado: Sh.apagado, esticar: Sh.esticar, nado: Sh.apagado ? 0.2 : 1 });
        if (Sh.sumir) isolado(g, 1 - Sh.sumir, Sh.x, Sh.y, kS * 0.75, kS * 0.55, desenhaTub); else desenhaTub();
      }
      passoPt(PT, dt); desenharPt(g, PT);
      if (flash > 0.01 && tBurst != null && t - tBurst < 600) brilho(g, O.x, O.y, 170 * e, flash, LUZ);
      if (tBurst != null && t - tBurst < 900) desenharLetras(g, P, lS, O.x, Math.max(60, rE.top - 10 * e), t - tBurst, clamp(64 * e, 40, 100), 3 * e, '#ffffff', CIANO, '#1f6f9c', 600);
      if (!tem && t > tSai + 380 && t < tHv + 650) { const s = t - tSai - 380; g.globalAlpha = 1 - ease(clamp((s - 900) / 300)); textoM(g, '?', Hv.x + S * 0.15, Hv.y - S * 0.42, clamp(48 * e, 32, 72) * pop(clamp(s / 160)), 0.15, '#ffffff', '#d9e6ee', '#1f6f9c'); g.globalAlpha = 1; }
      /* bocarra em primeira pessoa */
      if (tem && t > tPov && t < tFecha + 340) {
        const entra = (t - tPov) / 210, abre = t < tSnap ? 1 + (calmo ? 0 : 0.03 * Math.sin(t / 45)) : 1 - easeIn(clamp((t - tSnap) / 70)), solta = t > tFecha + 40 ? clamp((t - tFecha - 40) / 300) : 0;
        const ab = solta > 0 ? 0.12 * Math.sin(Math.PI * solta) : abre;
        isolado(g, 1 - ease(solta), P.W / 2, P.H / 2, P.W / 2 + 40, P.H / 2 + 40, function (c) { mandibulas(c, P.W, P.H, T.x, T.y, rx0, ry0, ab, entra, t); });
        if (t < tSnap) { const s = t - tPov - 160; if (s > 0 && (devora || tDesv == null)) { g.globalAlpha = 1 - ease(clamp((s - 300) / 100)); textoM(g, '!!', T.x + rT.width * 0.42, rT.top + rT.height * 0.12, clamp(40 * et, 26, 60) * pop(clamp(s / 140)), 0.2, '#ffffff', '#ffd0d6', VERMELHO); g.globalAlpha = 1; } }
        if (tDesv != null && t < tFecha + 200) { const s = t - tDesv, a = 1 - clamp(s / 300); g.save(); g.globalAlpha = a * 0.8; g.fillStyle = '#ffffff'; for (let k = 0; k < 6; k++) { const yy = rT.top + rT.height * (0.15 + k * 0.14), l = rT.width * (0.6 + 0.3 * ((k * 37) % 5) / 5); g.fillRect(dd > 0 ? CT.x - l * 0.2 : CT.x - l * 0.8, yy, l, 3 + (k % 2) * 2); } g.restore(); }
      }
      /* depois da mordida */
      if (tNhac != null) {
        const s = t - tNhac, B = bocaAtual(t), Sh0 = shark(t) || { x: B.x, y: B.y, a: aBite };
        if (s < 240 && devora) { const k = s < 70 ? lerp(0.3, 1.2, s / 70) : lerp(1.2, 0.9, (s - 70) / 170); g.save(); g.fillStyle = '#ff5a6e'; estrelaDentada(g, T.x, T.y, 150 * et * k, 13, 0.2 + s / 400, 35, 0.4); g.lineJoin = 'round'; g.lineWidth = 6 * et; g.strokeStyle = TINTA; g.stroke(); g.fill(); g.fillStyle = '#fff'; estrelaDentada(g, T.x, T.y, 80 * et * k, 9, 0.5, 36, 0.45); g.fill(); g.restore(); }
        desenharLetras(g, P, letras, T.x, Math.max(60, rT.top - 24 * et), s, devora ? clamp(92 * et, 50, 130) : clamp(60 * et, 38, 90), 3 * et, devora ? '#ffffff' : '#eef0f4', devora ? '#ffd0d6' : '#b9bfca', devora ? VERMELHO : '#3a3f4a', devora ? 700 : 520);
        if (devora) {
          mastigadas.forEach(function (m, i) { const u = t - m; if (u < 0 || u > 420) return; g.globalAlpha = 1 - ease(clamp((u - 260) / 160)); textoM(g, i === 2 ? 'CROC!' : 'NHAC', B.x + (i % 2 ? 1 : -1) * S * 0.28, B.y - S * (0.3 + 0.06 * i) - u * 0.05, clamp(30 * et, 20, 44) * pop(clamp(u / 120)), (i % 2 ? 0.2 : -0.2), '#ffffff', '#ffd0d6', VERMELHO); g.globalAlpha = 1; });
          if (s > 930 && s < 1450) { const u = s - 930; g.globalAlpha = 1 - ease(clamp((u - 350) / 170)); textoM(g, 'GULP!', B.x - S * 0.1, B.y - S * 0.42, clamp(34 * et, 22, 50) * pop(clamp(u / 140)), -0.12, '#ffffff', CIANO, '#1f6f9c'); g.globalAlpha = 1; }
          carimbar(g, P, CT.x, CT.y, s - 1480, 'DEVORADO!', clamp(40 * et, 26, 62), '#ffffff', '#ffd0d6', VERMELHO);
          if (s > 1000 && s < 1300) { const ol = emTub(Sh0.x, Sh0.y, S, Sh0.a, [0.335, -0.062]); kira(g, ol.x, ol.y, S * 0.08 * Math.sin(Math.PI * clamp((s - 1000) / 300)), 1, s / 300); }
        } else {
          if (s > 330 && s < 1000) { const u = s - 330; g.globalAlpha = 1 - ease(clamp((u - 520) / 150)); textoM(g, '?', B.x - S * 0.05, B.y - S * 0.42, clamp(46 * et, 30, 70) * pop(clamp(u / 160)), 0.15, '#ffffff', '#d9e6ee', '#1f6f9c'); g.globalAlpha = 1; }
          carimbar(g, P, CT.x + desvio * (1 - ease(clamp((s - 1150) / 420))), CT.y + rT.height * 0.16, s - 1520, 'ESCAPOU!', clamp(38 * et, 24, 58), '#ffffff', '#d9e6ee', '#1f6f9c');
        }
      }
      if (tQuebra != null && lQ) { const c = tem ? centroPelaBoca(T, aBite, S) : Hv; desenharLetras(g, P, lQ, c.x, c.y - S * 0.35, t - tQuebra, clamp(56 * et, 36, 86), 3 * et, '#ffffff', '#c9ced8', '#3a3f4a', 600); }
      if (!tem && tQuebra != null) carimbar(g, P, Hv.x, Hv.y + S * 0.2, t - tQuebra - 150, 'SEM ALVO', clamp(30 * e, 20, 46), '#ffffff', '#d9e6ee', '#3a3f4a');
    }
    function limpar() {
      devolve(sE); end.style.opacity = op.restaurar ? op0E : '0';
      if (tem) { devolve(sT); alvo.style.opacity = devora && !op.restaurar && !op.manterAlvo ? '0' : op0T; }
    }
    return rodar(FIM, ev, desenhar, limpar, calmo, op).then(function () { return { resultado: valor, devorou: devora }; });   // Patch da arena
  }

  /* ═════════ API ═════════ */
  function opcoes(op) { return Object.assign({ som: true, volume: 0.8, titulo: true, cutin: true }, op); }
  const calmoDe = op => op.calmo != null ? !!op.calmo : calmoSistema;
  const fimDe = op => function (r) { if (op.onFim) { try { op.onFim(r); } catch (e) { console.error(e); } } return r; };
  const En = Efeitos.endrik = {};
  En.regra = { devora: [1, 2] };
  En.devora = function (n) { return regraDevora(n); };
  En.ataque = En.metalShark = function (end, alvo, op) { op = opcoes(Object.assign({ dano: 250 }, op)); if (!end || !alvo) return Promise.resolve(); return carregaArtes([end, alvo]).then(function () { return ataque(end, alvo, op, calmoDe(op)); }).then(fimDe(op)); };   // Patch da arena: arte SVG carregada antes
  En.devorador = En.derrota = function (end, assassino, op) { op = opcoes(op); if (!end) return Promise.resolve({ resultado: null, devorou: false }); return carregaArtes([end, assassino]).then(function () { return devorador(end, assassino || null, op, calmoDe(op)); }).then(fimDe(op)); };   // Patch da arena
  En.aura = function (end, ligar, op) { if (ligar === false) { desligarAura(end); return Promise.resolve(); } return ligarAura(end, opcoes(op)).then(function () {}); };
  En.remover = function (carta) { desligarAura(carta, true); };
})(window);
