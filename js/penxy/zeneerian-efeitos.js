/*!
 * Efeitos do ZENEERIAN, o Deus primordial (JS puro, sem áudio externo: tudo em canvas e Web Audio)
 *   Estilo mangá de luta em preto e branco, igual à arte dele: rabiscos de nanquim que fervem, retícula, linhas de velocidade,
 *   quadros de impacto, o mundo perdendo a cor quando ele age (só o vermelho das Dálias Vermelhas continua), letras "GOGOGO"
 *   de ameaça, cut-in dos cinco olhos, hit-stop, câmera lenta, tremor e coro sombrio no som.
 *
 *   Fragmento ..... Efeitos.zeneerian.fragmento(cartaFragmento, { n: 1 })      o jogador juntou um Fragmento Primordial (1/3, 2/3, 3/3)
 *   Invocação ..... Efeitos.zeneerian.invocar(zeneerian, { fragmentos: [f1, f2, f3] })   os 3 fragmentos se fundem, a estrela racha e ele sai do vazio
 *   Presença ...... Efeitos.zeneerian.presenca(zeneerian, [alvo1, alvo2], { dano: 100 })  o ataque: dano em área a cada turno, sem esquiva e sem parry
 *   I'M GOD ....... Efeitos.zeneerian.ignorar(zeneerian, cartaQueUsou, { nome: 'HIPNOSE' })  a habilidade de outro personagem é ignorada
 *   Aura .......... Efeitos.zeneerian.aura(zeneerian, true | false)            nanquim fervendo, pétalas e o selo enquanto ele estiver em campo
 *   Derrota ....... Efeitos.zeneerian.derrota(zeneerian)                       ele se desfaz em tinta e os 3 fragmentos voltam ao vazio
 *   Regras ........ Efeitos.zeneerian.regra = { fragmentos: 3, esquiva: false, parry: false } · Efeitos.zeneerian.podeInvocar(n)  (true com 3 ou mais)
 *
 * Integrado à arena GOGHOS v0.88.0: a cena congela na pausa (op.pausado), para se a partida for cancelada (op.signal/op.encerrar)
 *   e, como as cartas da arena são SVG, a aura e os pontos usam a camada da arte (Efeitos.zeneerian.hostDe, dada pela arena).
 * Opções gerais: som (true) · volume (0.8) · titulo (true, false ou um texto seu para a faixa) · cutin (true) · calmo (segue prefers-reduced-motion)
 *   onImpacto() · onFim() · olhos [{x,y}×5] (os cinco olhos, já calibrados na carta dele)
 * invocar: fragmentos (elementos das cartas de fragmento; sem eles, três fragmentos surgem de baixo da tela) · aura (true: liga a aura no fim)
 *   A carta do Zeneerian fica escondida até ele sair do vazio (a opacidade original volta no fim).
 * presenca: dano (número mostrado, ex.: 100) · reacoes ['esquiva' | 'parry' | null, ...] (um por alvo: mostra a tentativa falhando)
 *   onImpacto(alvo, i) é chamado em cada alvo, quando a onda chega nele
 * ignorar: nome (o nome da habilidade, ex.: 'HIPNOSE') · cor (a cor da habilidade, ex.: '#9a4dff'); sem carta de origem, a habilidade vem de fora da tela
 * derrota: restaurar (false: a carta fica oculta no fim, o jogo remove; true: reaparece, útil em testes) · onImpacto()
 * Os pontos são frações da moldura da carta; margens transparentes na imagem são descontadas sozinhas (quando dá para ler a imagem).
 * A aura fica dentro do elemento da carta: ele deve conter um <img> com a arte e não ter overflow:hidden.
 * Fonte dos textos: usa "German Beauty" se a página tiver essa fonte; senão, Arial Black/Impact. O som só toca depois de um toque/clique do jogador.
 */
(function (global) {
  'use strict';
  const Efeitos = global.Efeitos = global.Efeitos || {};
  // Arena: a carta é um botão com SVG; hostDe(carta) devolve a camada com um <img> da arte, posicionada sobre ela.
  const hostDe = c => { try { return (Efeitos.zeneerian && Efeitos.zeneerian.hostDe && Efeitos.zeneerian.hostDe(c)) || c; } catch (e) { return c; } };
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
  const TINTA = '#0b0a0c', PAPEL = '#f4f1ea', SANGUE = '#d4142a', VINHO = '#7a0616';
  const DALIA = ['#8e0718', '#c8102a', '#ea2a3c', '#ff5a64'];
  const ARCO = ['#c9b4ff', '#ffb3d1', '#ffd6a8', '#c8f7a8', '#a8e6ff'];   // o arco-íris pastel dos fragmentos
  const ARTE = { olhos: [{ x: 0.526, y: 0.249 }, { x: 0.407, y: 0.315 }, { x: 0.637, y: 0.315 }, { x: 0.403, y: 0.386 }, { x: 0.654, y: 0.386 }], boca: { x: 0.526, y: 0.46 }, estrela: { x: 0.715, y: 0.605 }, rostoCut: { x: 0.53, y: 0.33 } };   // pontos na arte do Zeneerian (frações da moldura): os cinco olhos, a boca, a estrela do I'M GOD e o centro do cut-in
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
    g.strokeText(s, o * 1.1, o * 1.2); g.fillStyle = sombra || SANGUE; g.fillText(s, o * 1.1, o * 1.2);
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
  function estrelaPrimordial(g, cx, cy, S, rot) {   // a estrela-raio dos Fragmentos Primordiais (só monta o caminho)
    const k = S / ESTRELA_F.w, P = p => { const x = (p[0] - ESTRELA_F.c.x) * k, y = (p[1] - ESTRELA_F.c.y) * k; return [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]; };
    g.beginPath(); ESTRELA_PTS.forEach((p, i) => { const q = P(p); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath();
    ESTRELA_TRI.forEach((p, i) => { const q = P(p); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath();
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
  function rabiscos(g, cx, cy, rx, ry, n, seed, lw, a, cor) {   // rabiscos de nanquim em volta (hachuras e voltinhas, como o cabelo dele)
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
  function anelTinta(g, x, y, R, w, seed, a) {   // onda de nanquim: faixa preta serrilhada com arranhões brancos
    if (a <= 0.01 || R < 2) return;
    const S = sr(seed), n = 90, ext = [], int = [];
    for (let i = 0; i < n; i++) { const an = i / n * PI2; ext.push([x + Math.cos(an) * (R + w * (0.3 + S() * 0.6)), y + Math.sin(an) * (R + w * (0.3 + S() * 0.6))]); int.push([x + Math.cos(an) * Math.max(0, R - w * (0.3 + S() * 0.6)), y + Math.sin(an) * Math.max(0, R - w * (0.3 + S() * 0.6))]); }
    g.save(); g.globalAlpha = clamp(a); g.beginPath(); ext.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath();
    for (let i = n - 1; i >= 0; i--) { const p = int[i]; i === n - 1 ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1]); } g.closePath();
    g.fillStyle = TINTA; g.fill('evenodd');
    g.strokeStyle = PAPEL; g.lineCap = 'round';
    for (let i = 0; i < 46; i++) { const an = S() * PI2, rr = R + (S() - 0.5) * w * 0.7, l = 0.04 + S() * 0.08; g.lineWidth = 1 + S() * 2; g.beginPath(); g.arc(x, y, Math.max(1, rr), an, an + l); g.stroke(); }
    g.restore();
  }
  function petala(g, x, y, s, rot, cor) {
    if (s < 1) return;
    g.save(); g.translate(x, y); g.rotate(rot); g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * 0.62, -s * 0.15, 0, s * 0.62); g.quadraticCurveTo(-s * 0.62, -s * 0.15, 0, -s); g.closePath();
    g.fillStyle = cor || DALIA[1]; g.fill(); g.lineWidth = Math.max(1, s * 0.15); g.strokeStyle = TINTA; g.stroke();
    g.beginPath(); g.moveTo(0, -s * 0.6); g.lineTo(0, s * 0.3); g.lineWidth = Math.max(0.6, s * 0.06); g.strokeStyle = 'rgba(40,0,6,.55)'; g.stroke(); g.restore();
  }
  function dalia(g, x, y, r, rot, abre) {   // a Dália Vermelha: camadas de pétalas pontudas com contorno de nanquim
    if (r < 2 || abre <= 0.01) return;
    g.save(); g.translate(x, y); g.rotate(rot); g.lineJoin = 'round';
    [[14, 1, DALIA[0]], [12, 0.8, DALIA[1]], [10, 0.6, DALIA[2]], [8, 0.4, DALIA[3]]].forEach(function (c, j) {
      const rr = r * c[1] * easeOut(clamp(abre * 1.3 - j * 0.12)); if (rr < 1) return; const w = rr * 0.3;
      for (let i = 0; i < c[0]; i++) { g.save(); g.rotate(i * PI2 / c[0] + j * 0.2); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w, -rr * 0.5, 0, -rr); g.quadraticCurveTo(-w, -rr * 0.5, 0, 0); g.fillStyle = c[2]; g.fill(); g.lineWidth = Math.max(1, r * 0.035); g.strokeStyle = TINTA; g.stroke(); g.restore(); }
    });
    g.beginPath(); g.arc(0, 0, r * 0.13 * clamp(abre * 2), 0, PI2); g.fillStyle = '#3a0010'; g.fill(); g.lineWidth = Math.max(1, r * 0.035); g.strokeStyle = TINTA; g.stroke();
    g.restore();
  }
  function olhar(g, pts, r, a, t) {   // os cinco olhos se acendem: brilho branco com rachaduras
    if (a <= 0.01) return;
    pts.forEach(function (p, k) {
      const rr = r * (k ? 1 : 0.8);
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a);
      const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr * 2.2); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.4, 'rgba(255,230,230,.45)'); gr.addColorStop(1, 'rgba(255,40,60,0)'); g.fillStyle = gr; g.fillRect(p.x - rr * 2.2, p.y - rr * 2.2, rr * 4.4, rr * 4.4);
      g.restore();
      g.save(); g.globalAlpha = clamp(a); g.strokeStyle = '#fff'; g.lineCap = 'round'; const S = sr(31 + k + ((t / 90) | 0));
      for (let i = 0; i < 5; i++) { const an = S() * PI2, l = rr * (0.8 + S() * 1.4); g.lineWidth = 1 + S() * 1.6; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + Math.cos(an) * l * 0.5 + (S() - 0.5) * 4, p.y + Math.sin(an) * l * 0.5); g.lineTo(p.x + Math.cos(an) * l, p.y + Math.sin(an) * l); g.stroke(); }
      g.restore();
    });
  }
  function fragmentoCarta(g, x, y, w, rot, img, brilho, t) {   // uma carta de Fragmento Primordial voando (usa a imagem dela, se tiver)
    const h = w * 1576 / 1002;
    g.save(); g.translate(x, y); g.rotate(rot);
    if (brilho > 0.01) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(brilho); g.shadowBlur = w * 0.35; ARCO.forEach((c, i) => { g.shadowColor = c; g.strokeStyle = c; g.lineWidth = 3; g.strokeRect(-w / 2 - 2 - i, -h / 2 - 2 - i, w + 4 + i * 2, h + 4 + i * 2); }); g.restore(); }
    if (img && img.naturalWidth) { try { g.drawImage(img, -w / 2, -h / 2, w, h); } catch (e) { img = null; } }
    if (!img || !img.naturalWidth) {
      const r = w * 0.06; g.beginPath(); g.moveTo(-w / 2 + r, -h / 2); g.arcTo(w / 2, -h / 2, w / 2, h / 2, r); g.arcTo(w / 2, h / 2, -w / 2, h / 2, r); g.arcTo(-w / 2, h / 2, -w / 2, -h / 2, r); g.arcTo(-w / 2, -h / 2, w / 2, -h / 2, r); g.closePath(); g.fillStyle = '#000'; g.fill();
      g.fillStyle = '#fff'; estrelaPrimordial(g, 0, -h * (0.5 - ESTRELA_F.c.y), w * ESTRELA_F.w, 0); g.fill();
      textoM(g, 'FRAGMENTO', 0, h * 0.26, w * 0.12, -0.02, ARCO, null, '#333', '#000');
    }
    if (brilho > 0.01) {   // reflexo holográfico passando
      g.save(); g.beginPath(); g.rect(-w / 2, -h / 2, w, h); g.clip(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5 * clamp(brilho);
      const fx = ((t / 700) % 1.6 - 0.3) * w * 2 - w, gr = g.createLinearGradient(fx - w * 0.5, -h / 2, fx + w * 0.5, h / 2);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); ARCO.forEach((c, i) => gr.addColorStop(0.3 + i * 0.1, c)); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-w / 2, -h / 2, w, h); g.restore();
    }
    g.restore();
  }
  function correntes(g, r, p, t, seed) {   // tentáculos de nanquim subindo e prendendo a carta (não dá para fugir)
    if (p <= 0.01) return;
    const S = sr(seed); g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    for (let k = 0; k < 3; k++) {
      const x0 = r.left + r.width * (0.18 + 0.32 * k + (S() - 0.5) * 0.1), y0 = r.top + r.height * 1.06, alt = r.height * (0.45 + S() * 0.35) * easeOut(p), lado = k === 1 ? (S() < 0.5 ? -1 : 1) : (k ? 1 : -1);
      const pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14; pts.push([x0 + Math.sin(u * 5 + t / 120 + k) * r.width * 0.06 + lado * u * u * r.width * 0.18, y0 - alt * u]); }
      [[9, TINTA], [3.2, PAPEL]].forEach(function (s, j) { g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.lineWidth = s[0] * (j ? 0.6 : 1) * clamp(r.width / 160, 0.6, 1.6); g.strokeStyle = s[1]; g.stroke(); });
      const f = pts[pts.length - 1]; g.beginPath(); g.arc(f[0], f[1], 5 * clamp(r.width / 160, 0.6, 1.6), 0, PI2); g.fillStyle = TINTA; g.fill();
    }
    g.restore();
  }
  function negado(g, x, y, s, tipo, u) {   // ícone da defesa que falhou: escudo rachado (parry) ou seta de esquiva cortada
    if (u <= 0.01 || s < 3) return;
    g.save(); g.translate(x, y); g.scale(pop(u), pop(u)); g.lineJoin = 'round'; g.lineCap = 'round';
    if (tipo === 'parry') {
      const ab = u > 0.5 ? (u - 0.5) * s * 0.5 : 0;
      [-1, 1].forEach(function (sg) { g.save(); g.translate(sg * ab, ab * 0.4); g.rotate(sg * ab * 0.02); g.beginPath(); g.moveTo(0, -s); g.lineTo(sg * s * 0.8, -s * 0.7); g.lineTo(sg * s * 0.7, s * 0.2); g.lineTo(0, s); g.lineTo(sg * 0.1 * s, s * 0.2); g.lineTo(-sg * 0.08 * s, -s * 0.2); g.closePath(); g.fillStyle = '#cfd3da'; g.fill(); g.lineWidth = s * 0.14; g.strokeStyle = TINTA; g.stroke(); g.restore(); });
    } else {
      g.beginPath(); g.moveTo(-s, 0); g.lineTo(s * 0.4, 0); g.moveTo(s * 0.05, -s * 0.45); g.lineTo(s * 0.55, 0); g.lineTo(s * 0.05, s * 0.45); g.lineWidth = s * 0.34; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = s * 0.16; g.strokeStyle = '#fff'; g.stroke();
      for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(-s * 1.1 - k * s * 0.3, -s * 0.35 + k * s * 0.35); g.lineTo(-s * 0.7 - k * s * 0.3, -s * 0.35 + k * s * 0.35); g.lineWidth = s * 0.1; g.strokeStyle = TINTA; g.stroke(); }
    }
    g.beginPath(); g.moveTo(-s * 0.9, -s * 0.9); g.lineTo(s * 0.9, s * 0.9); g.moveTo(s * 0.9, -s * 0.9); g.lineTo(-s * 0.9, s * 0.9); g.lineWidth = s * 0.34; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = s * 0.17; g.strokeStyle = SANGUE; g.stroke();
    g.restore();
  }

  /* ═════════ PARTÍCULAS ═════════ */
  function pt(L, o) { L.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, ay: 0, atr: 0, life: 900, age: 0, s: 8, rot: 0, vr: 0, cor: DALIA[1], f: 'petala' }, o)); }
  function passoPt(L, dt) {
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i]; p.age += dt * 1000; if (p.age >= p.life) { L.splice(i, 1); continue; }
      const d = Math.exp(-p.atr * dt); p.vx *= d; p.vy = p.vy * d + p.ay * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    }
  }
  function desenharPt(g, L, t) {
    for (const p of L) {
      const u = p.age / p.life, s = p.s * (u < 0.75 ? 1 : 1 - (u - 0.75) / 0.25);
      if (p.f === 'petala') petala(g, p.x + Math.sin(t / 200 + p.rot) * 3, p.y, s, p.rot, p.cor);
      else if (p.f === 'dalia') dalia(g, p.x, p.y, s, p.rot, clamp(p.age / 260) * (u < 0.8 ? 1 : 1 - (u - 0.8) / 0.2));
      else if (p.f === 'caco') { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.7, s * 0.3); g.lineTo(-s * 0.2, s * 0.8); g.lineTo(-s * 0.6, -s * 0.1); g.closePath(); g.fillStyle = p.cor; g.fill(); g.lineWidth = Math.max(1.2, s * 0.22); g.strokeStyle = TINTA; g.stroke(); g.restore(); }
      else if (p.f === 'tinta') { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.strokeStyle = TINTA; g.lineCap = 'round'; g.lineWidth = Math.max(1, s * 0.3); g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * 0.8, s, 0); g.stroke(); g.restore(); }
      else if (p.f === 'estrela') { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - u; g.shadowBlur = s * 0.8; g.shadowColor = ARCO[(p.rot * 10 | 0) % 5]; g.fillStyle = '#fff'; estrelaPrimordial(g, p.x, p.y, s * 2.4, p.rot); g.fill(); g.restore(); }
      else { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - u; g.fillStyle = p.cor; g.beginPath(); g.arc(p.x, p.y, s, 0, PI2); g.fill(); g.restore(); }
    }
  }
  function aneisT(g, A, t) { for (let i = A.length - 1; i >= 0; i--) { const a = A[i], u = (t - a.t0) / a.dur; if (u >= 1) { A.splice(i, 1); continue; } if (u < 0) continue; anelTinta(g, a.x, a.y, lerp(a.r0, a.r1, easeOut(u)), a.w * (1 - 0.6 * u), a.seed + ((t / 70) | 0), 1 - u * u); } }
  function petalas(PT, x, y, n, v, e, life) { for (let i = 0; i < n; i++) { const a = rnd(0, PI2), s = rnd(0.3, 1) * v; pt(PT, { f: 'petala', x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * 0.3, ay: 60 * e, atr: 1.6, s: rnd(6, 11) * e, rot: rnd(0, 6), vr: rnd(-6, 6), life: rnd(life * 0.7, life * 1.2), cor: DALIA[(i % 3) + 1] }); } }

  /* ═════════ PEÇAS DE MANGÁ ═════════ */
  function faixa(g, W, cx, cy, w, h, titulo, sub, u, sai) {   // faixa preta inclinada com fio branco e uma listra vermelha
    const e = easeOut(clamp(u)), o = clamp(sai) * clamp(sai); if (e <= 0.001 || o >= 0.999) return;
    cx = clamp(cx, w / 2 + 8, W - w / 2 - 8);
    const x = cx - (1 - e) * (cx + w) + o * (W - cx + w), sk = h * 0.42;
    g.save(); g.translate(x, cy); g.rotate(-0.06);
    if (e < 0.98 || o > 0) { g.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 6; i++) { const yy = -h * 0.42 + i * h * 0.17, l = w * (0.3 + 0.5 * ((i * 37) % 7) / 7); g.fillRect(-w / 2 - l - 10, yy, l, 3); } }
    const caminho = (dx, dy, k) => { g.beginPath(); g.moveTo(-w / 2 + sk + dx, -h / 2 * k + dy); g.lineTo(w / 2 + dx, -h / 2 * k + dy); g.lineTo(w / 2 - sk + dx, h / 2 * k + dy); g.lineTo(-w / 2 + dx, h / 2 * k + dy); g.closePath(); };
    caminho(h * 0.12, h * 0.14, 1); g.fillStyle = SANGUE; g.fill();
    caminho(0, 0, 1); g.fillStyle = TINTA; g.fill();
    g.save(); caminho(0, 0, 1); g.clip(); rabiscos(g, 0, 0, w * 0.5, h * 0.5, 30, 7, 2, 0.35, '#3a3a40'); g.fillStyle = SANGUE; g.beginPath(); g.moveTo(w * 0.22, -h / 2); g.lineTo(w * 0.3, -h / 2); g.lineTo(w * 0.3 - sk, h / 2); g.lineTo(w * 0.22 - sk, h / 2); g.closePath(); g.fill(); g.restore();
    caminho(0, 0, 1); g.lineJoin = 'round'; g.lineWidth = h * 0.05; g.strokeStyle = PAPEL; g.stroke();
    textoM(g, titulo, -sk * 0.1, sub ? -h * 0.1 : 0, h * (sub ? 0.48 : 0.58), 0, '#ffffff', '#d9d6cf', SANGUE);
    if (sub) textoM(g, sub, -sk * 0.25, h * 0.3, h * 0.2, 0, '#ffffff', '#ffd0d4', VINHO);
    g.restore();
  }
  function cutin(g, W, H, cy, bh, img, f, u, sai, t, lado, olhos, texto) {   // faixa do "corte" com os cinco olhos em close (preto e branco)
    const e = easeOut(clamp(u)), o = ease(clamp(sai)); if (e <= 0.001 || o >= 0.999) return;
    const desl = (1 - e) * -W * lado + o * W * lado;
    g.save(); g.translate(W / 2 + desl, cy); g.rotate(-0.07 * lado);
    const bw = Math.hypot(W, H) * 1.2;
    g.fillStyle = SANGUE; g.fillRect(-bw / 2, -bh / 2 - bh * 0.1, bw, bh * 1.2);
    g.save(); g.beginPath(); g.rect(-bw / 2, -bh / 2, bw, bh); g.clip();
    g.fillStyle = PAPEL; g.fillRect(-bw / 2, -bh / 2, bw, bh); linhasVel(g, 0, 0, bw, bh, 50, bh * 0.4, TINTA, 9 + ((t / 60) | 0), 1.2);
    if (img && img.naturalWidth) {
      const bb = caixaArte(img), iw = img.naturalWidth, ih = img.naturalHeight, fw = (bb.x1 - bb.x0) * iw, fh = (bb.y1 - bb.y0) * ih;
      const sh = fh * 0.26, sw = sh * 2.8, sx = clamp(bb.x0 * iw + f.x * fw - sw / 2, 0, Math.max(0, iw - sw)), sy = clamp(bb.y0 * ih + f.y * fh - sh / 2, 0, Math.max(0, ih - sh));
      const dh = bh * 1.1, dw = dh * sw / sh, dx = -dw / 2 + Math.sin(t / 250) * 5;
      try { g.drawImage(img, sx, sy, sw, sh, dx, -dh / 2, dw, dh); } catch (err) { /* imagem indisponível */ }
      (olhos || []).forEach(function (b, k) { const px = bb.x0 * iw + b.x * fw, py = bb.y0 * ih + b.y * fh; olhar(g, [{ x: dx + (px - sx) / sw * dw, y: -dh / 2 + (py - sy) / sh * dh }], bh * 0.09, 0.9 + 0.1 * Math.sin(t / 50 + k), t + k * 40); });
    }
    if (texto) textoM(g, texto, lado * W * 0.24, bh * 0.3, bh * 0.2, -0.06, '#ffffff', '#d9d6cf', SANGUE);
    g.restore(); g.restore();
  }
  function gogogo(g, r, t, a, e, seed) {   // as letras de ameaça em volta da carta
    if (a <= 0.01) return;
    const S = sr(seed), L = [[-0.75, -0.25], [-0.85, 0.15], [0.8, -0.35], [0.9, 0.05], [-0.7, 0.5], [0.75, 0.45]];
    L.forEach(function (q, i) { const x = r.left + r.width * (0.5 + q[0] * 0.62), y = r.top + r.height * (0.5 + q[1] * 0.62), tr = 2.2 * e; g.globalAlpha = clamp(a * clamp((t - i * 70) / 160)); textoM(g, i % 2 ? 'GO' : 'GO', x + rnd(-tr, tr), y + rnd(-tr, tr), (24 + S() * 12) * e, (S() - 0.5) * 0.6, '#ffffff', '#cfcac2', '#2a2a30'); g.globalAlpha = 1; });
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
      let filtro = null;   // P.mono (0..1): o mundo perde a cor na presença dele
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

  /* ═════════ SOM (vazio, coro sombrio e coração) ═════════ */
  let ac, bus, ruido;
  function audio(vol) {
    const C = global.AudioContext || global.webkitAudioContext;
    if (!C) return null;
    if (!ac) {
      ac = new C(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.25;
      const mestre = ac.createGain(), lim = ac.createWaveShaper(), cl = new Float32Array(2048); mestre.gain.value = 0.85; for (let i = 0; i < 2048; i++) cl[i] = Math.tanh(1.5 * (i / 1023.5 - 1)); lim.curve = cl;
      bus = ac.createGain(); bus.connect(comp); comp.connect(mestre); mestre.connect(lim); lim.connect(ac.destination);
      const n = Math.floor(ac.sampleRate * 3.4), ir = ac.createBuffer(2, n, ac.sampleRate);   // eco do vazio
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
  function coro(t, dur, fs, vol, atk) {   // coro sombrio: serras desafinadas passando por formantes de "ah"
    fs.forEach(function (f, i) { [-9, 0, 9].forEach(function (d) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d + i * 2; env(g, t, atk == null ? dur * 0.35 : atk, dur, vol / fs.length / 2.2); o.connect(g); [[700, 6], [1150, 8]].forEach(function (fm) { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = fm[0]; b.Q.value = fm[1]; g.connect(b); b.connect(bus); }); o.start(t); o.stop(t + dur + 0.02); }); });
  }
  function sino(t, f, vol, dur) { [1, 2.76, 5.4, 8.9].forEach(function (m, i) { if (f * m < 15000) tom(t, 'sine', f * m, f * m * 0.998, (dur || 1.4) / (1 + i * 0.7), vol / (1 + i * 0.9)); }); }
  function batida(t, vol) { tom(t, 'sine', 62, 38, 0.2, vol); tom(t + 0.2, 'sine', 55, 34, 0.24, vol * 0.8); sopro(t, 0.08, 300, 90, 0.8, vol * 0.4, 0.05, 'lowpass'); }
  function ronco(t, dur, vol) {   // "GOGOGO": ronco grave tremendo
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
    s.buffer = bufRuido(); s.loop = true; f.type = 'lowpass'; f.frequency.value = 160; env(g, t, dur * 0.3, dur, vol); l.frequency.value = 9; lg.gain.value = vol * 0.6; l.connect(lg); lg.connect(g.gain);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); l.start(t); s.stop(t + dur + 0.02); l.stop(t + dur + 0.02);
    tom(t, 'sawtooth', 43, 41, dur, vol * 0.35, [180, 120], dur * 0.3);
  }
  function estrondo(t, f) { tom(t, 'sine', 100, 26, 1.1, 0.7 * f); sopro(t, 0.8, 2400, 110, 0.7, 0.55 * f, 0.02, 'lowpass'); sopro(t + 0.05, 0.6, 6500, 2500, 0.8, 0.12 * f, 0.2, 'highpass'); }
  function vidro(t, vol) { for (let i = 0; i < 9; i++) { const f = rnd(2000, 6200); tom(t + i * 0.018, 'sine', f, f * 0.97, rnd(0.15, 0.5), vol * rnd(0.3, 0.7)); } sopro(t, 0.25, 5000, 2600, 0.8, vol * 1.6, 0.02, 'highpass'); }
  const Som = {
    fragmento(t, n) { const f = [1046.5, 1318.5, 1568][clamp((n || 1) - 1, 0, 2)]; sino(t, f, 0.16, 1.6); sino(t + 0.08, f * 1.5, 0.07, 1.2); sopro(t, 0.6, 2000, 7000, 0.7, 0.08, 0.3, 'highpass'); if (n >= 3) coro(t + 0.1, 1.6, [220, 261.6, 329.6, 440], 0.25); },
    abre(t) { batida(t, 0.55); batida(t + 0.9, 0.6); batida(t + 1.6, 0.65); coro(t + 0.2, 2.2, [55, 82.4, 98, 110], 0.32, 1.2); },   // o coração do vazio e o coro subindo
    chega(t, i) { sino(t, [880, 1046.5, 1318.5][i % 3], 0.1, 1.2); sopro(t, 0.2, 1500, 5000, 1, 0.08, 0.2, 'highpass'); },
    gira(t, d) { sopro(t, d, 300, 4200, 1.2, 0.25, 0.9); tom(t, 'sine', 220, 880, d, 0.12, null, d * 0.8); },
    funde(t) { vidro(t, 0.12); sino(t, 523.3, 0.18, 2); sopro(t, 0.8, 200, 3000, 0.7, 0.3, 0.95, 'lowpass'); },   // os fragmentos se fundem (vidro e um sopro ao contrário)
    racha(t) { estrondo(t, 1); vidro(t, 0.18); coro(t, 2.4, [55, 58.3, 82.4, 110, 116.5], 0.45, 0.02); tom(t, 'sawtooth', 55, 40, 1.8, 0.12, [600, 200]); },
    surge(t) { ronco(t, 2.2, 0.4); sopro(t, 1.4, 120, 900, 0.6, 0.2, 0.6, 'lowpass'); },
    deus(t) { tom(t, 'sine', 70, 30, 1.6, 0.6); coro(t, 2.2, [110, 130.8, 155.6, 220], 0.4, 0.01); [123, 251, 412, 606].forEach(function (f, i) { tom(t, 'sine', f, f * 0.99, 2.4 / (i + 1), 0.12 / (i + 1)); }); },   // "I'M GOD": coro, baque e gongo
    ameaca(t) { ronco(t, 1.2, 0.38); batida(t, 0.4); },
    faixa(t) { tom(t, 'sine', 150, 45, 0.25, 0.4); sopro(t, 0.16, 800, 3000, 0.9, 0.24, 0.05); },
    cutin(t) { [1760, 2640, 3520].forEach(function (f, i) { tom(t + i * 0.012, 'sine', f, f * 0.995, 0.5 / (i + 1), 0.07 / (i + 1)); }); sopro(t, 0.28, 1200, 6500, 0.8, 0.16, 0.25, 'highpass'); },
    pulso(t) { estrondo(t, 1); sopro(t, 0.7, 150, 2400, 0.8, 0.35, 0.05); coro(t, 1.4, [55, 82.4, 110], 0.3, 0.01); },
    golpe(t) { tom(t, 'sine', 150, 48, 0.3, 0.45); sopro(t, 0.12, 2500, 600, 0.9, 0.3, 0.03); tom(t, 'sine', 1900, 1850, 0.4, 0.04); },
    falha(t) { tom(t, 'square', 330, 160, 0.18, 0.06); vidro(t, 0.05); },
    magia(t) { tom(t, 'sine', 600, 1800, 0.45, 0.12, null, 0.05); tom(t, 'triangle', 900, 2700, 0.45, 0.05, null, 0.05); sopro(t, 0.45, 2000, 7000, 1, 0.12, 0.4, 'highpass'); },
    esmaga(t) { tom(t, 'sine', 420, 55, 0.45, 0.4); estrondo(t, 0.6); vidro(t, 0.12); },
    some(t) { sopro(t, 1.8, 3000, 300, 0.7, 0.3, 0.15); coro(t, 2, [110, 104, 82.4], 0.3, 0.1); tom(t, 'sine', 220, 55, 1.8, 0.15); }
  };
  function sonoriza(op) { return function (nome, a) { if (!op.som || !audio(op.volume)) return; try { Som[nome](ac.currentTime + 0.01, a); } catch (e) { console.error(e); } }; }

  /* ═════════ AURA (fica na carta enquanto ele estiver em campo) ═════════ */
  const auras = new WeakMap(), WB = 300;
  const SELO = '<svg viewBox="-50 -50 100 100" width="100%" height="100%" overflow="visible"><path d="M0 -46 L44 0 L0 46 L-44 0Z" fill="' + TINTA + '" stroke="' + PAPEL + '" stroke-width="5" stroke-linejoin="round"/>' +
    '<g stroke="' + PAPEL + '" stroke-width="6" stroke-linecap="round"><path d="M-22 -14 L-8 0 M-8 -14 L-22 0 M8 -14 L22 0 M22 -14 L8 0"/><path d="M-12 20 Q0 8 12 20" fill="none"/></g><circle cx="26" cy="26" r="11" fill="' + SANGUE + '" stroke="' + TINTA + '" stroke-width="4"/></svg>';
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
    const host = hostDe(card), img = imgDe(card);
    E = { card: card, img: img, vis: 0, saindo: false, ult: 0, t0: 0, ps: [], olhos: (op && op.olhos) || ARTE.olhos, calmo: op && op.calmo != null ? !!op.calmo : calmoSistema };
    auras.set(card, E);
    E.pronto = new Promise(function (resolve) {
      const montar = function () {
        if (E.parou) return resolve(E);
        const rc = host.getBoundingClientRect(), W = WB, H = Math.round(WB * (rc.width > 4 ? rc.height / rc.width : (img ? img.naturalHeight / img.naturalWidth : 1.67))), mx = Math.round(W * 0.24), mt = Math.round(H * 0.22), mb = Math.round(H * 0.08);
        Object.assign(E, { W: W, H: H, ox: mx, oy: mt, bb: caixaArte(img) });
        E.cv = tela(W + 2 * mx, H + mt + mb); E.g = E.cv.getContext('2d');
        if (global.getComputedStyle(host).position === 'static') host.style.position = 'relative';
        Object.assign(E.cv.style, { position: 'absolute', left: -mx / W * 100 + '%', top: -mt / H * 100 + '%', width: E.cv.width / W * 100 + '%', height: E.cv.height / H * 100 + '%', pointerEvents: 'none', zIndex: 3 });
        host.appendChild(E.cv);
        const c = contornoExterno(img, W, H); E.borda = c.pts;
        const gs = c.sil.getContext('2d'); gs.globalCompositeOperation = 'source-in'; gs.fillStyle = '#000'; gs.fillRect(0, 0, W, H);
        const h = tela(E.cv.width, E.cv.height), gh = h.getContext('2d');   // halo escuro (a presença pesando em volta)
        gh.shadowColor = 'rgba(10,0,4,1)'; gh.shadowBlur = 0.07 * W; gh.drawImage(c.sil, mx, mt); gh.drawImage(c.sil, mx, mt); gh.shadowBlur = 0; gh.globalCompositeOperation = 'destination-out'; gh.drawImage(c.sil, mx, mt);
        E.halo = h;
        const b = document.createElement('div'); b.innerHTML = SELO;
        Object.assign(b.style, { position: 'absolute', right: '-6%', top: '-1%', width: '23%', aspectRatio: '1', zIndex: 4, pointerEvents: 'none', filter: 'drop-shadow(0 0 5px rgba(212,20,42,.8))' });
        host.appendChild(b); E.badge = b;
        try { b.animate([{ transform: 'scale(.2) rotate(-60deg)' }, { transform: 'scale(1.3) rotate(8deg)', offset: 0.6 }, { transform: 'scale(1) rotate(0deg)' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.3,1)' }); } catch (e) { /* sem animação */ }
        requestAnimationFrame(function (tt) { E.ult = tt; E.t0 = tt; quadroAura(E, tt); });
        resolve(E);
      };
      if (!img || (img.complete && img.naturalWidth)) montar(); else img.addEventListener('load', montar, { once: true });
    });
    return E.pronto;
  }
  function pararAura(E) { E.parou = true; if (E.cv) E.cv.remove(); if (E.badge) E.badge.remove(); if (auras.get(E.card) === E) auras.delete(E.card); }
  function desligarAura(card, agora) { const E = auras.get(card); if (!E) return; if (agora) { pararAura(E); return; } E.saindo = true; if (E.badge) try { E.badge.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(1.4)' }], { duration: 300, fill: 'forwards' }); } catch (e) {} }
  function quadroAura(E, t) {
    if (E.parou) return;
    requestAnimationFrame(function (tt) { quadroAura(E, tt); });
    const dt0 = (t - E.ult) / 1000; if (dt0 < 0.028) return;
    const dt = Math.min(0.05, dt0); E.ult = t;
    if (!E.card.isConnected) { E.fora = (E.fora || 0) + dt; if (E.fora > 5) pararAura(E); return; }
    E.fora = 0;
    E.vis += ((E.saindo ? 0 : 1) - E.vis) * Math.min(1, dt * (E.saindo ? 7 : 3));
    if (E.saindo && E.vis < 0.02) { pararAura(E); return; }
    const g = E.g, v = E.vis, s = (t - E.t0) / 1000, pul = 0.75 + 0.25 * Math.sin(s * 2.4), ferve = E.calmo ? 1 : ((s * 9) | 0);   // o nanquim "ferve" ~9 vezes por segundo
    g.clearRect(0, 0, E.cv.width, E.cv.height);
    g.globalAlpha = clamp(0.8 * pul * v); g.drawImage(E.halo, 0, 0); g.globalAlpha = 1;
    const S = sr(1000 + ferve); g.save(); g.globalAlpha = v; g.strokeStyle = TINTA; g.lineCap = 'round';   // rabiscos de nanquim saindo da borda
    for (let i = 0; i < 44; i++) {
      const b = E.borda[(S() * E.borda.length) | 0], up = Math.max(0, -b.ny), l = (6 + S() * 16) * (1 + 1.2 * up), x = E.ox + b.x, y = E.oy + b.y, d = Math.atan2(b.ny - up * 0.6, b.nx) + (S() - 0.5) * 0.8;
      g.lineWidth = 1.4 + S() * 2.2; g.beginPath();
      if (S() < 0.22) g.arc(x + Math.cos(d) * l * 0.5, y + Math.sin(d) * l * 0.5, l * 0.32, d, d + 4.4);
      else { g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(d + 0.6) * l * 0.6, y + Math.sin(d + 0.6) * l * 0.6, x + Math.cos(d) * l, y + Math.sin(d) * l); }
      g.stroke();
    }
    g.restore();
    if (!E.saindo && (!E.pUlt || s - E.pUlt > 0.8)) { E.pUlt = s; const b = E.borda[(Math.random() * E.borda.length) | 0]; pt(E.ps, { f: 'petala', x: E.ox + b.x, y: E.oy + b.y, vx: b.nx * rnd(8, 20), vy: rnd(-12, 14), ay: 6, atr: 0.4, s: rnd(5, 8), rot: rnd(0, 6), vr: rnd(-2, 2), life: rnd(2200, 3200), cor: DALIA[1 + (Math.random() * 3 | 0)] }); }   // pétalas de dália flutuando
    passoPt(E.ps, dt); g.globalAlpha = v; desenharPt(g, E.ps, t); g.globalAlpha = 1;
    const ciclo = s % 3.2; if (ciclo < 0.35) { const a = Math.sin(Math.PI * ciclo / 0.35) * v; olhar(g, E.olhos.map(f => ({ x: E.ox + E.W * (E.bb.x0 + f.x * (E.bb.x1 - E.bb.x0)), y: E.oy + E.H * (E.bb.y0 + f.y * (E.bb.y1 - E.bb.y0)) })), E.W * 0.045, a, t); }   // os olhos piscam de vez em quando
  }

  /* ═════════ CENAS ═════════ */
  function carimbar(g, P, x, y, s, texto, tam, c1, c2, sombraC) {
    if (s <= 0) return; const u = clamp(s / 200), saiC = ease(clamp((s - 700) / 260)); if (saiC >= 1) return;
    const kk = u < 0.6 ? lerp(2.2, 0.92, ease(u / 0.6)) : lerp(0.92, 1, (u - 0.6) / 0.4);
    g.globalAlpha = 1 - saiC; textoM(g, texto, clamp(x, 130, P.W - 130), clamp(y, tam, P.H - tam), tam * kk, -0.08, c1 || '#ffffff', c2 || '#d9d6cf', sombraC || SANGUE); g.globalAlpha = 1;
  }

  /* FRAGMENTO: o jogador juntou um Fragmento Primordial */
  function fragmento(carta, op, calmo) {
    const r = caixaTela(carta), C = centro(r), e = escDe(r), n = clamp(op.n || 1, 1, 3), som = sonoriza(op), FIM = n >= 3 ? 1900 : 1400;
    const sC = guarda(carta), fC = filtroBase(carta), PT = [], E = { x: r.left + r.width * ESTRELA_F.c.x, y: r.top + r.height * ESTRELA_F.c.y };
    const ev = [{ t: 0, fn: function () { som('fragmento', n); for (let i = 0; i < 10; i++) { const a = rnd(0, PI2), v = rnd(120, 300) * e; pt(PT, { f: 'estrela', x: E.x, y: E.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 2.5, s: rnd(5, 9) * e, rot: rnd(0, 6), vr: rnd(-4, 4), life: rnd(600, 900) }); } if (n >= 3) petalas(PT, C.x, C.y, 18, 320 * e, e, 1200); } }];
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, pu = forma(t, 60, 500);
      carta.style.scale = String(1 + 0.08 * pu); carta.style.filter = fC + 'brightness(' + (1 + 0.5 * pu).toFixed(2) + ') drop-shadow(0 0 ' + (16 * pu).toFixed(1) + 'px rgba(255,255,255,.9))';
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(pu * 1.2); g.shadowBlur = 30 * e; g.shadowColor = ARCO[((t / 120) | 0) % 5]; g.fillStyle = '#fff'; estrelaPrimordial(g, E.x, E.y, r.width * ESTRELA_F.w * (1 + 0.15 * pu), Math.sin(t / 200) * 0.05); g.fill(); g.restore();   // a estrela do fragmento acende
      g.save(); g.beginPath(); g.rect(r.left, r.top, r.width, r.height); g.clip(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.55 * clamp(pu * 1.5);   // reflexo holográfico
      const fx = r.left + lerp(-0.6, 1.6, clamp(t / 700)) * r.width, gr = g.createLinearGradient(fx - r.width * 0.4, r.top, fx + r.width * 0.4, r.bottom); gr.addColorStop(0, 'rgba(255,255,255,0)'); ARCO.forEach((c, i) => gr.addColorStop(0.3 + i * 0.1, c)); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(r.left, r.top, r.width, r.height); g.restore();
      passoPt(PT, dt); desenharPt(g, PT, t);
      const tam = clamp(50 * e, 32, 72), sx = 1 - ease(clamp((t - (FIM - 380)) / 380));
      g.globalAlpha = sx; textoM(g, n + '/3', clamp(C.x, 60, P.W - 60), Math.max(tam, r.top - tam * 0.45), tam * Math.max(0.2, pop(t / 220)), -0.08, ARCO, null, '#2a2a30'); g.globalAlpha = 1;
      if (n >= 3 && t > 380) { g.globalAlpha = sx; textoM(g, 'PRONTO!', clamp(C.x, 80, P.W - 80), Math.min(P.H - tam * 0.6, r.bottom + tam * 0.4), tam * 0.7 * pop((t - 380) / 200), -0.05, '#ffffff', '#ffd0d4', SANGUE); textoM(g, 'UM DEUS PODE SER INVOCADO', clamp(C.x, 120, P.W - 120), Math.min(P.H - tam * 0.2, r.bottom + tam * 0.95), tam * 0.26 * pop((t - 480) / 200), -0.05, '#ffffff', '#d9d6cf', TINTA); g.globalAlpha = 1; }
    }
    return rodar(FIM, ev, desenhar, function () { devolve(sC); }, calmo, op);
  }

  /* INVOCAÇÃO: os três fragmentos se fundem, a estrela racha, o vazio se abre e ele sai */
  function invocar(zen, op, calmo) {
    const rz = caixaTela(zen), C = centro(rz), e = escDe(rz), W = global.innerWidth, H = global.innerHeight, som = sonoriza(op), img = imgDe(zen), lado = C.x < W / 2 ? 1 : -1;
    const sZ = guarda(zen), fZ = filtroBase(zen), op0 = zen.style.opacity, olhos = () => (op.olhos || ARTE.olhos).map(f => pontoArte(zen, f));
    const fr = (op.fragmentos || []).filter(Boolean).slice(0, 3), sF = fr.map(guarda);
    const ini = [0, 1, 2].map(function (i) {   // de onde cada fragmento sai
      if (fr[i]) { const b = caixaTela(fr[i]); return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, img: fr[i].querySelector('img') }; }
      return { x: W * (0.3 + 0.2 * i), y: H + 120, w: clamp(rz.width * 0.5, 60, 140), img: null };
    });
    const tG = 300, tF = 1350, tM = 1950, tR = 2200, tS = 2500, tV = 3250, tD = 3850, FIM = 5100;
    const rO = Math.max(rz.height * 0.55, 90), wF = clamp(rz.width * 0.42, 50, 120), PT = [], AN = [];
    let tRacha = null, tDeus = null, tAura = false;
    const titulo = op.titulo === false ? null : (op.titulo === true ? 'ZENEERIAN' : String(op.titulo));
    const fh = clamp(Math.min(W, H) * 0.09, 42, 68), fw = Math.min(W - 24, fh * 7.2), fy = clamp(rz.top - fh * 0.9, fh * 0.75 + 6, H - fh);
    const bh = clamp(Math.min(W, H) * 0.24, 86, 200), by = clamp(C.y - rz.height * 0.1, bh * 0.62 + 6, H - bh * 0.62 - 6);
    const usaCut = op.cutin !== false && !calmo && img;
    zen.style.opacity = '0'; fr.forEach(function (f) { f.style.opacity = '0'; });
    const extraRacha = (g, tinta) => { g.fillStyle = tinta; estrelaPrimordial(g, C.x, C.y, rO * 1.6, -0.1); g.fill(); };
    const extraDeus = (g, tinta) => { g.fillStyle = tinta; g.save(); g.translate(C.x, C.y); g.scale(1, 1.6); g.beginPath(); g.arc(0, 0, rz.width * 0.55, 0, PI2); g.restore(); g.fill(); };
    const ev = [
      { t: 0, fn: function () { som('abre'); } },
      { t: tG, fn: function () { som('chega', 0); } }, { t: tG + 250, fn: function () { som('chega', 1); } }, { t: tG + 500, fn: function () { som('chega', 2); } },
      { t: tF, fn: function () { som('gira', (tM - tF) / 1000); } },
      { t: tM, fn: function (P) { som('funde'); P.tremor = 4; AN.push({ t0: P.t, x: C.x, y: C.y, r0: 10, r1: rO * 1.4, w: 14 * e, seed: 3, dur: 420 }); } },
      { t: tR, fn: function (P) {   // a estrela racha e o vazio se abre
        tRacha = P.t; som('racha'); P.hit(140); P.impacto([['pos', 50], ['neg', 50], ['inv', 40]], C.x, C.y, extraRacha); P.lento(600, 0.3, 140); P.tremor = 14;
        AN.push({ t0: P.t, x: C.x, y: C.y, r0: 20 * e, r1: Math.hypot(W, H) * 0.7, w: 34 * e, seed: 11, dur: 900 }, { t0: P.t + 140, x: C.x, y: C.y, r0: 20 * e, r1: Math.hypot(W, H) * 0.5, w: 20 * e, seed: 23, dur: 800 });
        petalas(PT, C.x, C.y, 46, 620 * e, e, 1800);
        for (let i = 0; i < 5; i++) { const a = rnd(0, PI2), d = rnd(0.8, 1.3) * rz.width; pt(PT, { f: 'dalia', x: C.x + Math.cos(a) * d, y: C.y + Math.sin(a) * d * 0.8, vy: -10, s: rnd(20, 34) * e, rot: rnd(0, 6), vr: rnd(-0.6, 0.6), life: rnd(1500, 2100) }); }
        for (let i = 0; i < 18; i++) { const a = rnd(0, PI2), v = rnd(260, 700) * e; pt(PT, { f: 'caco', x: C.x, y: C.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 300, atr: 1, s: rnd(6, 12) * e, rot: rnd(0, 6), vr: rnd(-10, 10), life: rnd(700, 1100), cor: '#fff' }); }
      } },
      { t: tS, fn: function () { som('surge'); } },
      { t: tV, fn: function () { if (titulo) som('faixa'); } },
      { t: tV + 200, fn: function () { if (usaCut) som('cutin'); } },
      { t: tD, fn: function (P) {   // I'M GOD.
        tDeus = P.t; som('deus'); P.hit(110); P.impacto([['neg', 46], ['inv', 36]], C.x, C.y, extraDeus); P.tremor = 12;
        AN.push({ t0: P.t, x: C.x, y: C.y, r0: rz.width * 0.4, r1: Math.hypot(W, H) * 0.6, w: 26 * e, seed: 41, dur: 800 });
        petalas(PT, C.x, C.y - rz.height * 0.2, 24, 420 * e, e, 1600);
        if (op.onImpacto) { try { op.onImpacto(); } catch (x) { console.error(x); } }
      } },
      { t: tD + 500, fn: function () { if (op.aura !== false) { tAura = true; ligarAura(zen, op).catch(function (x) { console.error(x); }); } } }
    ];
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 600)) / 600));
      P.mono = ease(clamp(t / 600)) * (1 - ease(clamp((t - (FIM - 700)) / 700)));
      sombra(g, P.W, P.H, 0.8 * ease(clamp(t / 500)) * sai, t > tS ? [{ x: C.x, y: C.y, rx: rz.width * 1.0 * clamp((t - tS) / 500), ry: rz.height * 0.85 * clamp((t - tS) / 500) }] : []);
      if (t < tR + 200) { g.globalAlpha = 0.35 * clamp((t - tF) / 300); linhasVel(g, C.x, C.y, P.W, P.H, 50, rO * 1.2, '#fff', (t / 60) | 0, 1); g.globalAlpha = 1; }
      /* os fragmentos voam, orbitam, giram cada vez mais rápido e se fundem */
      if (t < tM + 60) {
        const giro = t < tF ? t / 900 : tF / 900 + Math.pow((t - tF) / 1000, 2) * 9, enc = t < tF ? 1 : 1 - ease(clamp((t - tF) / (tM - tF)));
        for (let i = 0; i < 3; i++) {
          const ch = clamp((t - tG - i * 250) / 520), a = -Math.PI / 2 + i * PI2 / 3 + giro, alvo = { x: C.x + Math.cos(a) * rO * enc, y: C.y + Math.sin(a) * rO * enc * 0.75 }, s = ini[i];
          const x = lerp(s.x, alvo.x, ease(ch)), y = lerp(s.y, alvo.y, ease(ch)) - Math.sin(Math.PI * ch) * 60, w = lerp(s.w, wF, ease(ch)) * (0.4 + 0.6 * enc), rot = (1 - ch) * (i - 1) * 0.6 + (t > tF ? giro * 2 : Math.sin(t / 300 + i) * 0.1);
          if (t > tF) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5; g.strokeStyle = ARCO[i * 2 % 5]; g.lineWidth = 6 * e; g.beginPath(); g.arc(C.x, C.y, rO * enc * 0.9, a - 0.8, a); g.stroke(); g.restore(); }
          fragmentoCarta(g, x, y, w, rot, s.img, 0.4 + 0.6 * ch, t + i * 300);
        }
        if (t > tG + 500) { const tam = clamp(46 * e, 30, 66); g.globalAlpha = 1 - ease(clamp((t - tF) / 300)); textoM(g, '3/3', clamp(C.x, 60, P.W - 60), Math.max(tam, C.y - rO - tam * 0.3), tam * pop((t - tG - 500) / 200), -0.06, ARCO, null, '#2a2a30'); g.globalAlpha = 1; }
      }
      /* a estrela primordial */
      if (t >= tM - 60 && t < tR + 240) {
        const u = clamp((t - tM + 60) / 300), k = t < tR ? pop(u) * (1 + 0.06 * Math.sin(t / 30)) : 1 + (t - tR) / 240 * 0.4, S = rO * 1.3 * k;
        g.save(); g.globalCompositeOperation = 'lighter'; g.shadowBlur = 40 * e; g.shadowColor = ARCO[((t / 80) | 0) % 5]; g.fillStyle = '#fff'; g.globalAlpha = t < tR ? 1 : 1 - (t - tR) / 240; estrelaPrimordial(g, C.x, C.y, S, -0.1); g.fill(); g.restore();
        if (t > tR - 180) {   // rachaduras
          const q = clamp((t - tR + 180) / 180), S2 = sr(77); g.save(); g.strokeStyle = TINTA; g.lineCap = 'round'; g.lineJoin = 'round'; g.globalAlpha = t < tR ? 1 : 1 - (t - tR) / 240;
          for (let i = 0; i < 7; i++) { const an = S2() * PI2, l = S * 0.5 * q * (0.6 + S2() * 0.6); g.lineWidth = 3 * e; g.beginPath(); g.moveTo(C.x, C.y); g.lineTo(C.x + Math.cos(an + 0.2) * l * 0.5, C.y + Math.sin(an + 0.2) * l * 0.5); g.lineTo(C.x + Math.cos(an) * l, C.y + Math.sin(an) * l); g.stroke(); }
          g.restore();
        }
      }
      /* o vazio: buraco de nanquim com borda rabiscada, e ele saindo de dentro */
      if (tRacha != null) {
        const s = t - tRacha, rv = rz.width * 0.8 * easeOut(clamp(s / 380)) * (1 - ease(clamp((t - tS - 350) / 750)) * 0.95);
        if (rv > 2) { g.save(); g.fillStyle = TINTA; g.beginPath(); const S3 = sr(5 + ((t / 70) | 0)); for (let i = 0; i < 40; i++) { const an = i / 40 * PI2, rr = rv * (0.88 + S3() * 0.25); g.lineTo(C.x + Math.cos(an) * rr, C.y + Math.sin(an) * rr * 1.25); } g.closePath(); g.fill(); g.restore(); rabiscos(g, C.x, C.y, rv * 1.05, rv * 1.3, 70, 9 + ((t / 70) | 0), 3 * e, 1); }
        const ap = clamp((t - tS) / (tV - tS));   // ele surge: silhueta preta que vai ganhando a arte
        if (img && img.naturalWidth && ap > 0) { const ri = img.getBoundingClientRect(); g.save(); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = ease(clamp(ap * 1.4)); try { g.drawImage(img, ri.left - P.sx, ri.top - P.sy, ri.width, ri.height); } catch (x) { /* imagem indisponível */ } g.restore(); }   // a carta aparece "por dentro" do vazio
        zen.style.opacity = String(ease(clamp(ap * 1.6)));
        zen.style.scale = String(ap < 0.7 ? lerp(0.55, 1.08, easeOut(ap / 0.7)) : lerp(1.08, 1, (ap - 0.7) / 0.3) + (tDeus != null ? 0.05 * forma(t - tDeus, 20, 260) : 0));
        zen.style.translate = '0px ' + ((1 - easeOut(ap)) * 30 * e).toFixed(1) + 'px';
        zen.style.filter = fZ + 'brightness(' + lerp(0, 1, ease(clamp((ap - 0.35) / 0.65))).toFixed(2) + ') contrast(' + (1 + 0.3 * (1 - ap)).toFixed(2) + ') drop-shadow(0 0 ' + (18 * ap).toFixed(1) + 'px rgba(0,0,0,.9))' + (tDeus != null ? ' drop-shadow(0 0 ' + (24 * forma(t - tDeus, 30, 500)).toFixed(1) + 'px rgba(212,20,42,.95))' : '');
        if (t > tS) rabiscos(g, C.x, C.y, rz.width * 0.62, rz.height * 0.56, 60, 17 + ((t / 90) | 0), 3 * e, clamp((t - tS) / 300) * sai);
        if (t > tV - 300) olhar(g, olhos(), 11 * e, Math.sin(Math.PI * clamp((t - tV + 300) / 700)) + (tDeus != null ? forma(t - tDeus, 20, 500) * 1.2 : 0), t);
        if (t > tS + 300) gogogo(g, rz, t - tS - 300, sai, e, 3);
      }
      aneisT(g, AN, t);
      passoPt(PT, dt); desenharPt(g, PT, t);
      if (usaCut) cutin(g, P.W, P.H, by, bh, img, op.cutinRosto || ARTE.rostoCut, (t - tV - 200) / 90, (t - (tD - 90)) / 90, t, lado, op.olhos || ARTE.olhos, null);
      if (titulo) faixa(g, P.W, C.x, fy, fw, fh, titulo, 'O DEUS PRIMORDIAL', (t - tV) / 180, (t - (FIM - 500)) / 220);
      if (tDeus != null) {   // I'M GOD.
        const s = t - tDeus, tam = clamp(Math.min(P.W, P.H) * 0.16, 54, 150), a = 1 - ease(clamp((s - 900) / 300)), tr = s < 500 && !calmo ? 4 : 0;
        if (a > 0) { g.globalAlpha = a; textoM(g, "I'M GOD.", P.W / 2 + rnd(-tr, tr), clamp(C.y + rz.height * 0.05, tam, P.H - tam) + rnd(-tr, tr), tam * Math.max(0.2, s < 120 ? lerp(2.2, 0.95, easeOut(s / 120)) : lerp(0.95, 1, clamp((s - 120) / 300))), -0.08, '#ffffff', '#d9d6cf', SANGUE); g.globalAlpha = 1; }
      }
    }
    function limpar() { devolve(sZ); zen.style.opacity = op0; sF.forEach(devolve); if (op.esconderFragmentos !== false) fr.forEach(function (f) { f.style.opacity = '0'; }); }
    return rodar(FIM, ev, desenhar, limpar, calmo, op);
  }

  /* PRESENÇA: o ataque dele — dano em área a cada turno, sem esquiva e sem parry */
  function presenca(zen, alvos, op, calmo) {
    alvos = (alvos || []).filter(Boolean);
    const rz = caixaTela(zen), C = centro(rz), e = escDe(rz), W = global.innerWidth, H = global.innerHeight, som = sonoriza(op), olhos = (op.olhos || ARTE.olhos).map(f => pontoArte(zen, f));
    const A = alvos.map(function (el, i) { const r = caixaTela(el), c = centro(r); return { el: el, r: r, c: c, e: escDe(r), d: Math.hypot(c.x - C.x, c.y - C.y), s: guarda(el), f: filtroBase(el), reacao: (op.reacoes || [])[i] || null, tH: null }; });
    const tP = 680, v = 1.7, dMax = A.reduce((m, a) => Math.max(m, a.d), 200);
    A.forEach(a => { a.th = tP + a.d / v; });
    const tFim = tP + dMax / v, FIM = tFim + 1350, PT = [], AN = [];
    const sZ = guarda(zen), fZ = filtroBase(zen);
    let tPulso = null, tCar = null;
    const titulo = op.titulo === false ? null : (op.titulo === true ? 'PRESENCE' : String(op.titulo));
    const topo = Math.min(rz.top, ...A.map(a => a.r.top)), fh = clamp(Math.min(W, H) * 0.085, 40, 64), fw = Math.min(W - 24, fh * 7.2), fy = clamp(topo - fh * 0.9, fh * 0.75 + 6, H - fh);
    const extra = (g, tinta) => { g.save(); g.strokeStyle = tinta; g.lineWidth = 26 * e; g.beginPath(); g.arc(C.x, C.y, rz.width * 0.7, 0, PI2); g.stroke(); g.fillStyle = tinta; estrelaDentada(g, C.x, C.y, rz.width * 0.5, 14, 0.2, 3, 0.5); g.fill(); g.restore(); };
    const ev = [
      { t: 0, fn: function () { som('ameaca'); } },
      { t: 150, fn: function () { if (titulo) som('faixa'); } },
      { t: tP, fn: function (P) { tPulso = P.t; som('pulso'); P.hit(80); P.impacto([['neg', 40], ['inv', 30]], C.x, C.y, extra); P.tremor = 10; AN.push({ t0: P.t, x: C.x, y: C.y, r0: rz.width * 0.4, r1: Math.hypot(W, H) * 1.1, w: 40 * e, seed: 7, dur: 1300 }, { t0: P.t + 120, x: C.x, y: C.y, r0: rz.width * 0.3, r1: Math.hypot(W, H) * 0.9, w: 22 * e, seed: 19, dur: 1300 }); petalas(PT, C.x, C.y, 24, 520 * e, e, 1500); } },
      { t: tFim + 280, fn: function (P) { tCar = P.t; } }
    ];
    A.forEach(function (a, i) {
      if (a.reacao) ev.push({ t: a.th - 260, fn: function () { som('falha'); } });
      ev.push({ t: a.th, fn: function (P) {
        a.tH = P.t; som('golpe'); P.tremor = Math.max(P.tremor, 6); if (i === 0) P.hit(60);
        petalas(PT, a.c.x, a.c.y, 14, 380 * a.e, a.e, 1100);
        pt(PT, { f: 'dalia', x: a.c.x + a.r.width * 0.3, y: a.r.top + a.r.height * 0.25, vy: -14, s: 22 * a.e, rot: rnd(0, 6), vr: 0.4, life: 1300 });
        for (let k = 0; k < 8; k++) { const an = rnd(0, PI2), vv = rnd(200, 480) * a.e; pt(PT, { f: 'tinta', x: a.c.x, y: a.c.y, vx: Math.cos(an) * vv, vy: Math.sin(an) * vv, atr: 2, s: rnd(8, 16) * a.e, rot: an, vr: rnd(-6, 6), life: rnd(400, 700) }); }
        if (op.onImpacto) { try { op.onImpacto(a.el, i); } catch (x) { console.error(x); } }
      } });
    });
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, c = clamp(t / tP), sai = 1 - ease(clamp((t - (FIM - 450)) / 450));
      P.mono = ease(clamp(t / 320)) * (1 - ease(clamp((t - (FIM - 500)) / 500)));
      const gl = ease(c) * (tPulso != null ? 1 - ease(clamp((t - tPulso) / 600)) * 0.6 : 1);
      zen.style.scale = String(1 + 0.05 * gl + (tPulso != null ? 0.04 * forma(t - tPulso, 20, 240) : 0));
      zen.style.filter = fZ + 'contrast(' + (1 + 0.3 * gl).toFixed(2) + ') drop-shadow(0 0 ' + (20 * gl).toFixed(1) + 'px rgba(0,0,0,.95)) drop-shadow(0 0 ' + (10 * gl).toFixed(1) + 'px rgba(212,20,42,.8))';
      A.forEach(function (a) {   // os alvos: presos pelos tentáculos, tentam se defender e levam o golpe
        let tx = 0, ty = 0, rot = 0, fil = '';
        if (a.reacao === 'esquiva' && t > a.th - 300 && t < a.th) { const u = clamp((t - a.th + 300) / 300); const dsl = Math.sin(Math.PI * Math.min(1, u * 1.3)) * 40 * a.e * (u < 0.75 ? 1 : 1 - (u - 0.75) / 0.25); tx += (a.c.x > C.x ? 1 : -1) * dsl; }
        if (a.tH != null) { const s = t - a.tH, kb = forma(s, 20, 240), fl = forma(s, 8, 160), inv = s < 70 && !calmo; tx += (a.c.x - C.x) / (a.d || 1) * 22 * a.e * kb + (calmo ? 0 : rnd(-3, 3) * fl); ty += (a.c.y - C.y) / (a.d || 1) * 22 * a.e * kb; rot = (a.c.x > C.x ? 1 : -1) * 5 * kb; fil = inv ? 'invert(1) grayscale(1) contrast(1.6)' : 'brightness(' + (1 + 0.9 * fl).toFixed(2) + ') grayscale(' + clamp(forma(s, 60, 900) * 1.4).toFixed(2) + ')'; }
        else if (t > 250) fil = 'brightness(' + (1 - 0.15 * clamp((t - 250) / 400)).toFixed(2) + ')';
        a.el.style.translate = tx.toFixed(1) + 'px ' + ty.toFixed(1) + 'px'; a.el.style.rotate = rot.toFixed(2) + 'deg'; a.el.style.filter = a.f + fil;
      });
      sombra(g, P.W, P.H, 0.62 * ease(clamp(t / 260)) * sai, [{ x: C.x, y: C.y, rx: rz.width * 0.95, ry: rz.height * 0.82 }].concat(A.map(a => ({ x: a.c.x, y: a.c.y, rx: a.r.width * 0.95, ry: a.r.height * 0.82 }))));
      if (t < tP + 40) { g.globalAlpha = (calmo ? 0.15 : 0.3) * c; linhasVel(g, C.x, C.y, P.W, P.H, 44, rz.width * 0.7, '#fff', calmo ? 3 : (t / 55) | 0, 1); g.globalAlpha = 1; }
      rabiscos(g, C.x, C.y, rz.width * (0.6 + 0.08 * gl), rz.height * (0.55 + 0.06 * gl), 50 + (40 * gl | 0), 100 + (calmo ? 0 : (t / 80) | 0), 3 * e, (0.4 + 0.6 * gl) * sai);
      olhar(g, olhos, 11 * e, 0.3 + 0.9 * gl, t);
      gogogo(g, rz, t, (1 - ease(clamp((t - tP - 600) / 400))) * sai, e, 5);
      if (titulo) faixa(g, P.W, (C.x + (A.length ? A.reduce((s, a) => s + a.c.x, 0) / A.length : C.x)) / 2, fy, fw, fh, titulo, 'DANO EM ÁREA · INEVITÁVEL', (t - 150) / 170, (t - (tFim + 500)) / 220);
      A.forEach(function (a, i) {   // tentáculos de nanquim prendendo cada alvo e o ícone da defesa que falhou
        const p = clamp((t - 280) / 360) * (a.tH != null ? 1 - ease(clamp((t - a.tH - 250) / 350)) : 1);
        correntes(g, a.r, p, t, 50 + i);
        if (a.reacao === 'parry' && t > a.th - 120 && t < a.th) { const u = (t - a.th + 120) / 120; g.save(); g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = 5 * a.e; g.globalAlpha = 1 - u; g.beginPath(); g.moveTo(a.c.x - a.r.width * 0.4, a.c.y - a.r.height * 0.2); g.lineTo(a.c.x + a.r.width * 0.4, a.c.y + a.r.height * 0.1); g.stroke(); g.restore(); }
        if (a.tH != null) { const s = t - a.tH, k = s < 60 ? lerp(0.3, 1.1, s / 60) : lerp(1.1, 0.85, clamp((s - 60) / 200)); if (s < 260) { g.save(); g.fillStyle = PAPEL; estrelaDentada(g, a.c.x, a.c.y, 80 * a.e * k, 12, s / 300, 13 + i, 0.4); g.lineJoin = 'round'; g.lineWidth = 6 * a.e; g.strokeStyle = TINTA; g.stroke(); g.fill(); g.fillStyle = SANGUE; estrelaDentada(g, a.c.x, a.c.y, 34 * a.e * k, 9, 0.3, 14 + i, 0.45); g.fill(); g.restore(); }
          negado(g, a.r.left + a.r.width * 0.12, a.r.top + a.r.height * 0.12, 16 * a.e, a.reacao === 'parry' ? 'parry' : 'esquiva', clamp(s / 220) * (1 - ease(clamp((s - 1000) / 300))));
          if (op.dano != null) { const q = s / 950; if (q > 0 && q < 1) { g.globalAlpha = q < 0.7 ? 1 : 1 - (q - 0.7) / 0.3; textoM(g, '−' + op.dano, clamp(a.c.x + a.r.width * 0.3, 60, P.W - 60), a.r.top + a.r.height * 0.3 - 50 * a.e * easeOut(q), clamp(52 * a.e, 30, 80) * Math.max(0.3, pop(q * 4)), 0.08, '#ffffff', '#d9d6cf', SANGUE); g.globalAlpha = 1; } }
          if (a.reacao && s > 120) { const lab = a.reacao === 'parry' ? 'PARRY QUEBRADO' : 'ESQUIVA FALHOU'; const tl = clamp(20 * a.e, 14, 30); carimbar(g, P, a.c.x, a.r.bottom + 14 * a.e + (i % 2) * tl * 1.25, s - 120, lab, tl, '#ffffff', '#d9d6cf', SANGUE); }
        }
      });
      aneisT(g, AN, t);
      passoPt(PT, dt); desenharPt(g, PT, t);
      if (tCar != null) { const mx = A.length ? A.reduce((s, a) => s + a.c.x, 0) / A.length : C.x, my = A.length ? A.reduce((s, a) => s + a.c.y, 0) / A.length : C.y; carimbar(g, P, mx, my + 10 * e, t - tCar, 'INEVITÁVEL!', clamp(40 * e, 28, 60)); }
    }
    function limpar() { devolve(sZ); A.forEach(a => devolve(a.s)); }
    return rodar(FIM, ev, desenhar, limpar, calmo, op);
  }

  /* I'M GOD: a habilidade de outro personagem bate na presença dele e é ignorada */
  function ignorar(zen, fonte, op, calmo) {
    const rz = caixaTela(zen), C = centro(rz), e = escDe(rz), W = global.innerWidth, H = global.innerHeight, som = sonoriza(op), olhos = (op.olhos || ARTE.olhos).map(f => pontoArte(zen, f));
    const rf = fonte ? caixaTela(fonte) : null, O = rf ? centro(rf) : { x: C.x < W / 2 ? W + 60 : -60, y: C.y - rz.height * 0.2 }, dx = C.x - O.x, dy = C.y - O.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    const B = { x: C.x - ux * rz.width * 0.78, y: C.y - uy * rz.width * 0.78 }, cor = op.cor || '#9a4dff', nome = op.nome ? String(op.nome).toUpperCase() : null;
    const tB = 520, FIM = tB + 1600, PT = [], AN = [];
    const sZ = guarda(zen), fZ = filtroBase(zen), sF = fonte ? guarda(fonte) : null, fF = fonte ? filtroBase(fonte) : '';
    let tBate = null;
    const extra = (g, tinta) => { g.save(); g.strokeStyle = tinta; g.lineWidth = 14 * e; g.beginPath(); g.arc(C.x, C.y, rz.width * 0.78, Math.atan2(-uy, -ux) - 1, Math.atan2(-uy, -ux) + 1); g.stroke(); g.fillStyle = tinta; estrelaDentada(g, B.x, B.y, 90 * e, 11, 0.3, 4, 0.4); g.fill(); g.restore(); };
    const ev = [
      { t: 0, fn: function () { som('magia'); } },
      { t: tB, fn: function (P) {
        tBate = P.t; som('esmaga'); P.hit(100); P.impacto([['pos', 40], ['neg', 40]], B.x, B.y, extra); P.tremor = 9;
        AN.push({ t0: P.t, x: B.x, y: B.y, r0: 10 * e, r1: 150 * e, w: 16 * e, seed: 5, dur: 500 });
        for (let i = 0; i < 16; i++) { const a = Math.atan2(-uy, -ux) + rnd(-1.4, 1.4), v = rnd(220, 560) * e; pt(PT, { f: 'caco', x: B.x, y: B.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 500, atr: 1.2, s: rnd(6, 11) * e, rot: rnd(0, 6), vr: rnd(-10, 10), life: rnd(600, 950), cor: ['#9a9a9a', '#cfcfcf', '#6a6a6a'][i % 3] }); }
        petalas(PT, B.x, B.y, 10, 300 * e, e, 1000);
        if (op.onImpacto) { try { op.onImpacto(); } catch (x) { console.error(x); } }
      } },
      { t: tB + 160, fn: function () { som('deus'); } }
    ];
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 420)) / 420));
      P.mono = (tBate != null ? 0.85 * (1 - ease(clamp((t - tBate - 900) / 500))) : 0.35 * clamp(t / 300));
      const gl = tBate != null ? forma(t - tBate, 20, 700) : 0;
      zen.style.filter = fZ + 'contrast(' + (1 + 0.3 * gl).toFixed(2) + ') drop-shadow(0 0 ' + (22 * gl).toFixed(1) + 'px rgba(212,20,42,.9))';
      zen.style.scale = String(1 + 0.05 * gl);
      if (fonte) { const dr = tBate != null ? forma(t - tBate, 60, 900) : 0, j = forma(t, 20, 200); fonte.style.filter = fF + 'grayscale(' + clamp(dr * 1.5).toFixed(2) + ') brightness(' + (1 + 0.4 * j - 0.25 * dr).toFixed(2) + ')'; fonte.style.translate = (-ux * 8 * j * e).toFixed(1) + 'px ' + (-uy * 8 * j * e).toFixed(1) + 'px'; }
      sombra(g, P.W, P.H, 0.5 * ease(clamp(t / 240)) * sai, [{ x: C.x, y: C.y, rx: rz.width * 0.95, ry: rz.height * 0.82 }].concat(rf ? [{ x: O.x, y: O.y, rx: rf.width * 0.95, ry: rf.height * 0.82 }] : []));
      /* a habilidade vindo: uma esfera colorida (a única cor além do vermelho) */
      if (tBate == null) {
        const u = clamp(t / tB), x = lerp(O.x, B.x, easeIn(u) * 0.5 + u * 0.5), y = lerp(O.y, B.y, easeIn(u) * 0.5 + u * 0.5) - Math.sin(Math.PI * u) * 30 * e, r = (14 + 6 * u) * e;
        g.save(); g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(x, y, 0, x, y, r * 3); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.3, cor); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r * 3, y - r * 3, r * 6, r * 6); g.restore();
        for (let k = 1; k <= 4; k++) { const uu = clamp(u - k * 0.05), xx = lerp(O.x, B.x, easeIn(uu) * 0.5 + uu * 0.5), yy = lerp(O.y, B.y, easeIn(uu) * 0.5 + uu * 0.5) - Math.sin(Math.PI * uu) * 30 * e; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.25 - k * 0.05; g.fillStyle = cor; g.beginPath(); g.arc(xx, yy, r * (1 - k * 0.12), 0, PI2); g.fill(); g.restore(); }
        g.beginPath(); g.arc(x, y, r, 0, PI2); g.fillStyle = cor; g.fill(); g.lineWidth = 3 * e; g.strokeStyle = TINTA; g.stroke();
        if (nome) { const tam = clamp(22 * e, 16, 32); textoM(g, nome, clamp(x, 70, P.W - 70), y - r - tam * 0.8, tam, -0.05, '#ffffff', '#eeeeee', cor); }
        if (u > 0.6) { const a = (u - 0.6) / 0.4; g.save(); g.globalAlpha = a; g.strokeStyle = TINTA; g.lineWidth = 6 * e; g.setLineDash([10 * e, 8 * e]); g.beginPath(); g.arc(C.x, C.y, rz.width * 0.78, Math.atan2(-uy, -ux) - 0.9, Math.atan2(-uy, -ux) + 0.9); g.stroke(); g.restore(); }   // a parede da presença aparecendo
      } else {
        const s = t - tBate;
        if (s < 300) { const k = 1 - s / 300, x = B.x, y = B.y, r = 22 * e * (1 + s / 200); g.save(); g.globalAlpha = k; g.beginPath(); g.arc(x, y, r, 0, PI2); g.fillStyle = '#8a8a8a'; g.fill(); g.lineWidth = 3 * e; g.strokeStyle = TINTA; g.stroke(); const S = sr(9); g.strokeStyle = TINTA; g.lineWidth = 2.5 * e; for (let i = 0; i < 6; i++) { const an = S() * PI2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(an) * r, y + Math.sin(an) * r); g.stroke(); } g.restore(); }   // a cor some e ela racha
        if (s < 520) { const q = clamp(s / 140) * (1 - ease(clamp((s - 300) / 220))), S2 = sr(21); g.save(); g.fillStyle = TINTA; for (let i = 0; i < 7; i++) { const an = Math.atan2(-uy, -ux) + (S2() - 0.5) * 2.2, l = (40 + S2() * 50) * e * q, bx = C.x + Math.cos(an) * rz.width * 0.6, by = C.y + Math.sin(an) * rz.width * 0.6, pp = an + Math.PI / 2, w = 7 * e; g.beginPath(); g.moveTo(bx + Math.cos(pp) * w, by + Math.sin(pp) * w); g.lineTo(bx + Math.cos(an) * l, by + Math.sin(an) * l); g.lineTo(bx - Math.cos(pp) * w, by - Math.sin(pp) * w); g.closePath(); g.fill(); } g.restore(); }   // espinhos de nanquim esmagando
        rabiscos(g, C.x, C.y, rz.width * 0.68, rz.height * 0.58, 50, 200 + (calmo ? 0 : (t / 80) | 0), 3 * e, (0.4 + 0.6 * gl) * sai);
        olhar(g, olhos, 11 * e, 0.2 + 1.1 * gl, t);
        const tam = clamp(Math.min(P.W, P.H) * 0.12, 44, 110), a = 1 - ease(clamp((s - 950) / 300)), tr = s < 400 && !calmo ? 3 : 0, x = clamp(C.x, tam * 2.2, P.W - tam * 2.2), y = clamp(rz.top - tam * 0.2, tam, P.H - tam * 1.6);
        if (s > 120 && a > 0) { const u = s - 120; g.globalAlpha = a; textoM(g, "I'M GOD.", x + rnd(-tr, tr), y + rnd(-tr, tr), tam * Math.max(0.2, u < 120 ? lerp(2, 0.95, easeOut(u / 120)) : 1), -0.08, '#ffffff', '#d9d6cf', SANGUE); textoM(g, (nome ? nome + ' ' : '') + 'IGNORADA', x, y + tam * 0.72, tam * 0.24, -0.08, '#ffffff', '#d9d6cf', TINTA); g.globalAlpha = 1; }
        if (fonte && s > 200) carimbar(g, P, O.x, rf.bottom + 14 * escDe(rf), s - 200, 'IGNORADO', clamp(24 * escDe(rf), 16, 36), '#ffffff', '#d9d6cf', TINTA);
      }
      aneisT(g, AN, t);
      passoPt(PT, dt); desenharPt(g, PT, t);
    }
    function limpar() { devolve(sZ); if (sF) devolve(sF); }
    return rodar(FIM, ev, desenhar, limpar, calmo, op);
  }

  /* DERROTA: ele se desfaz em nanquim e os três fragmentos voltam ao vazio */
  function derrota(zen, op, calmo) {
    const rz = caixaTela(zen), C = centro(rz), e = escDe(rz), som = sonoriza(op), FIM = 2400, PT = [], sZ = guarda(zen), fZ = filtroBase(zen), op0 = zen.style.opacity;
    let tQ = null;
    const ev = [
      { t: 0, fn: function () { som('esmaga'); } },
      { t: 500, fn: function (P) {
        tQ = P.t; som('some'); desligarAura(zen); P.tremor = 8;
        for (let i = 0; i < 70; i++) pt(PT, { f: 'tinta', x: rz.left + rnd(0.1, 0.9) * rz.width, y: rz.top + rnd(0.05, 0.95) * rz.height, vx: rnd(-40, 40), vy: -rnd(60, 220) * e, atr: 0.6, s: rnd(6, 16) * e, rot: rnd(0, 6), vr: rnd(-4, 4), life: rnd(900, 1700) });
        petalas(PT, C.x, C.y, 30, 260 * e, e, 1800);
        for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i - 1) * 0.9; pt(PT, { f: 'estrela', x: C.x, y: C.y, vx: Math.cos(a) * 420 * e, vy: Math.sin(a) * 420 * e, atr: 1.2, s: 16 * e, rot: i, vr: 3, life: 1300 }); }
        if (op.onImpacto) { try { op.onImpacto(); } catch (x) { console.error(x); } }
      } }
    ];
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt;
      P.mono = ease(clamp(t / 300)) * (1 - ease(clamp((t - 1700) / 600)));
      const q = clamp(t / 500), some = tQ != null ? clamp((t - tQ) / 900) : 0;
      zen.style.translate = (calmo ? 0 : rnd(-3, 3) * q * (1 - some)).toFixed(1) + 'px 0px';
      zen.style.filter = fZ + 'grayscale(1) contrast(' + (1 + 0.8 * q).toFixed(2) + ') brightness(' + (1 - 0.6 * some).toFixed(2) + ')';
      zen.style.opacity = String(1 - ease(some));
      if (t < tQ + 400 || tQ == null) {   // a carta racha
        const S = sr(3), a = 1 - ease(some); g.save(); g.globalAlpha = a; g.strokeStyle = TINTA; g.lineCap = 'round'; g.lineJoin = 'round';
        for (let i = 0; i < 9; i++) { const an = S() * PI2, l = Math.max(rz.width, rz.height) * 0.5 * q * (0.5 + S() * 0.5); g.lineWidth = 3.4 * e; g.beginPath(); g.moveTo(C.x, C.y - rz.height * 0.1); let x = C.x, y = C.y - rz.height * 0.1; for (let k = 1; k <= 4; k++) { x += Math.cos(an + (S() - 0.5) * 0.8) * l / 4; y += Math.sin(an + (S() - 0.5) * 0.8) * l / 4; g.lineTo(x, y); } g.stroke(); }
        g.restore();
      }
      passoPt(PT, dt); desenharPt(g, PT, t);
      if (tQ != null) { const s = t - tQ, tam = clamp(34 * e, 24, 52); g.globalAlpha = clamp(s / 300) * (1 - ease(clamp((s - 1200) / 400))); textoM(g, 'IMPOSSÍVEL...', clamp(C.x, 120, P.W - 120), Math.min(P.H - tam, rz.bottom + tam * 0.4), tam, -0.06, '#ffffff', '#d9d6cf', SANGUE); g.globalAlpha = 1; }
    }
    function limpar() { devolve(sZ); zen.style.opacity = op.restaurar ? op0 : '0'; if (op.restaurar) desligarAura(zen, true); }
    return rodar(FIM, ev, desenhar, limpar, calmo, op);
  }

  /* ═════════ API ═════════ */
  function opcoes(op) { return Object.assign({ som: true, volume: 0.8, titulo: true, cutin: true }, op); }
  const calmoDe = op => op.calmo != null ? !!op.calmo : calmoSistema;
  const fimDe = op => function () { if (op.onFim) { try { op.onFim(); } catch (e) { console.error(e); } } };
  const Z = Efeitos.zeneerian = {};
  Z.regra = { fragmentos: 3, esquiva: false, parry: false };
  Z.podeInvocar = function (n) { return (n | 0) >= Z.regra.fragmentos; };
  Z.fragmento = function (carta, op) { op = opcoes(op); return fragmento(carta, op, calmoDe(op)).then(fimDe(op)); };
  Z.invocar = function (zen, op) { op = opcoes(op); return invocar(zen, op, calmoDe(op)).then(fimDe(op)); };
  Z.presenca = function (zen, alvos, op) { op = opcoes(op); return presenca(zen, alvos, op, calmoDe(op)).then(fimDe(op)); };
  Z.ignorar = function (zen, fonte, op) { op = opcoes(op); return ignorar(zen, fonte, op, calmoDe(op)).then(fimDe(op)); };
  Z.derrota = function (zen, op) { op = opcoes(op); return derrota(zen, op, calmoDe(op)).then(fimDe(op)); };
  Z.aura = function (zen, ligar, op) { if (ligar === false) { desligarAura(zen); return Promise.resolve(); } return ligarAura(zen, opcoes(op)).then(function () {}); };
  Z.remover = function (zen) { desligarAura(zen, true); };
})(window);
