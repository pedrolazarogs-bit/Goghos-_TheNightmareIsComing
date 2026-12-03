/*!
 * Integrado à arena GOGHOS v0.87.0: pausa/cancelamento da partida, camada de arte da carta (Efeitos.hipnose.hostDe) e dano fixo de 120.
 * Efeitos do BARN, o hipnotizador do circo macabro de JOKER (JS puro, sem áudio externo: tudo em canvas e Web Audio)
 *   Estilo anime/mangá de luta com cara de picadeiro: holofote e listras de lona, faixa de circo com o nome do poder,
 *   cut-in dos olhos listrados ("OLHE NOS MEUS OLHOS..."), a gema espiral da testa acendendo, espirais hipnóticas,
 *   hit-stop, câmera lenta, quadros de impacto com espiral de mangá, tela psicodélica e caixinha de música macabra no som.
 *
 *   HIPNOSE (passiva · controle): o Barn hipnotiza um oponente e nenhum dos dois age. Ele pode trocar a hipnose no próprio
 *   turno, e o oponente hipnotizado leva dano fixo a cada turno do Barn.
 *
 *   await Efeitos.hipnose(barn, inimigo, { onImpacto: () => travar(barn, inimigo) });   // hipnotiza (se já houver outro alvo, faz a troca)
 *   await Efeitos.hipnose.trocar(barn, alvoAntigo, alvoNovo);                         // troca a hipnose (só no turno do Barn — a regra fica com o jogo)
 *   await Efeitos.hipnose.dano(barn, alvo, { dano: 160, onImpacto: () => aplicarDano(160) });   // turno do Barn: dano fixo no hipnotizado (alias: .tick)
 *   await Efeitos.hipnose.libertar(alvo, { barn });                                  // a hipnose acaba (ex.: o Barn saiu da batalha): o alvo acorda
 *   Efeitos.hipnose.alvo(barn)            // quem o Barn está hipnotizando agora (elemento) ou null
 *   Efeitos.hipnose.hipnotizado(carta)    // true enquanto a carta estiver hipnotizada
 *   Efeitos.hipnose.remover(carta)        // tira os efeitos persistentes na hora, sem animação
 *
 * Opções gerais: som (true) · volume (0.8) · titulo (true, false ou um texto seu para a faixa) · cutin (true) · calmo (segue prefers-reduced-motion)
 *   gema {x,y} e olhos [{x,y},{x,y}]: pontos na arte do Barn (já calibrados na carta dele) · rosto {x,y}: onde a espiral acerta no alvo
 *   (padrão 0.64, 0.36, o rosto na maioria das cartas) · onImpacto() · onFim() · dano (número mostrado no .dano, ex.: 160)
 * Os pontos são frações da moldura da carta; se a imagem tiver margens transparentes, o script desconta sozinho (quando consegue ler a imagem).
 * Os efeitos persistentes (alvo hipnotizado, Barn concentrado) ficam dentro do elemento da carta: ele deve conter um <img> com a arte e não ter overflow:hidden.
 * Fonte dos textos: usa "German Beauty" se a página tiver essa fonte; senão, Arial Black/Impact. O som só toca depois de um toque/clique do jogador.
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
  const forma = (s, a, b) => s < 0 ? 0 : (1 - Math.exp(-s / a)) * Math.exp(-s / b);   // sobe rápido e decai
  const sr = seed => { let s = (seed | 0) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; }; };
  const tela = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };

  const FONTE = '"German Beauty","Arial Black",Impact,sans-serif';
  const TINTA = '#170a14';
  const ROSA = '#ff4a64', CREME = '#fdf6e3', CORAL = '#ff6f5a', LILAS = '#c39bff', ROXO = '#6a2fd6', OURO = '#f5d78e', NOITE = '#3a2d44';
  const GEMA = ['#ffb347', '#ff7ab8', '#9a4dff'];
  const ARTE = { gema: { x: 0.608, y: 0.256 }, olhos: [{ x: 0.526, y: 0.369 }, { x: 0.777, y: 0.354 }], estrela: { x: 0.715, y: 0.603 }, rostoCut: { x: 0.65, y: 0.33 } };   // pontos na arte do Barn (frações da moldura da carta): gema da testa, olhos listrados, estrela da Hipnose e o centro do cut-in
  const ROSTO = { x: 0.64, y: 0.36 };   // onde fica o rosto na maioria das cartas do jogo (o alvo da espiral)
  try { if (document.fonts) document.fonts.load('40px "German Beauty"'); } catch (e) { /* sem a API de fontes */ }

  /* ═════════ ONDE FICA CADA PONTO DA ARTE ═════════ */
  // Arena (v0.87.0): Efeitos.hipnose.hostDe(carta) devolve a camada sobre a arte pintada (com um <img> da arte);
  // sem ela, usa a própria carta, como no exemplo original.
  const hostDe = c => { try { return (Efeitos.hipnose && Efeitos.hipnose.hostDe && Efeitos.hipnose.hostDe(c)) || c; } catch (e) { return c; } };
  const imgDe = c => hostDe(c).querySelector('img');
  const caixas = new Map();
  function caixaArte(img) {   // a moldura dentro da imagem (desconta margens transparentes, se der para ler a imagem)
    if (!img || !img.naturalWidth) return { x0: 0, y0: 0, x1: 1, y1: 1 };
    const k = img.currentSrc || img.src; if (caixas.has(k)) return caixas.get(k);
    let bb = { x0: 0, y0: 0, x1: 1, y1: 1 };
    try {
      const w = 120, h = Math.max(1, Math.round(120 * img.naturalHeight / img.naturalWidth)), c = tela(w, h), g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 > x0 && y1 > y0) bb = { x0: x0 / w, y0: y0 / h, x1: (x1 + 1) / w, y1: (y1 + 1) / h };
    } catch (e) { /* imagem de outra origem: assume que a moldura ocupa a imagem toda */ }
    caixas.set(k, bb); return bb;
  }
  function pontoArte(card, f) {   // ponto da arte na tela (coordenadas da janela)
    const img = imgDe(card), r = (img || card).getBoundingClientRect(), bb = caixaArte(img);
    return { x: r.left + r.width * (bb.x0 + f.x * (bb.x1 - bb.x0)), y: r.top + r.height * (bb.y0 + f.y * (bb.y1 - bb.y0)) };
  }
  const centro = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  const escDe = r => clamp(Math.sqrt(r.width * r.height) / 260, 0.5, 1.6);
  const filtroBase = el => { const f = global.getComputedStyle(el).filter; return !f || f === 'none' ? '' : f + ' '; };
  function guarda(el) { return { el: el, translate: el.style.translate, rotate: el.style.rotate, scale: el.style.scale, filter: el.style.filter }; }
  function devolve(s) { ['translate', 'rotate', 'scale', 'filter'].forEach(function (k) { s.el.style[k] = s[k]; }); }

  /* ═════════ DESENHO ═════════ */
  let RASC = null;
  function isolado(g, a, cx, cy, hw, hh, fn) {   // transparência "de grupo": desenha num rascunho e aplica o alfa de uma vez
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
  function textoM(g, s, x, y, tam, rot, c1, c2, sombra) {   // letra de mangá: contorno grosso, degradê e bloco de sombra colorido
    if (tam < 3) return;
    const a = g.globalAlpha;
    if (a < 0.99) {
      const hw = medir(g, s, tam) / 2 + tam * 0.6, hh = tam * 1.1, sn = Math.abs(Math.sin(rot || 0));
      g.save(); g.globalAlpha = 1; isolado(g, a, x, y, hw + hh * sn, hh + hw * sn, c => textoM(c, s, x, y, tam, rot, c1, c2, sombra)); g.restore(); return;
    }
    const o = tam * 0.075;
    g.save(); g.translate(x, y); g.rotate(rot || 0);
    g.font = tam + 'px ' + FONTE; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.miterLimit = 2; g.lineWidth = tam * 0.2; g.strokeStyle = TINTA;
    g.strokeText(s, o * 2.2, o * 2.4); g.fillStyle = TINTA; g.fillText(s, o * 2.2, o * 2.4);
    g.strokeText(s, o * 1.1, o * 1.2); g.fillStyle = sombra || ROXO; g.fillText(s, o * 1.1, o * 1.2);
    g.strokeText(s, 0, 0);
    const gr = g.createLinearGradient(0, -tam * 0.45, 0, tam * 0.45); gr.addColorStop(0, c1 || '#ffffff'); gr.addColorStop(1, c2 || '#ffb8dc');
    g.fillStyle = gr; g.fillText(s, 0, 0);
    g.restore();
  }
  function linhasVel(g, fx, fy, W, H, n, r0, cor, seed, esp) {   // linhas de velocidade de mangá convergindo para (fx,fy)
    const R = sr(seed), rmax = Math.hypot(W, H) * 1.1; g.fillStyle = cor;
    for (let i = 0; i < n; i++) {
      const a = R() * PI2, w = (0.004 + R() * 0.012) * (esp || 1), ri = r0 * (0.8 + R() * 0.9);
      g.beginPath(); g.moveTo(fx + Math.cos(a) * ri, fy + Math.sin(a) * ri); g.lineTo(fx + Math.cos(a - w) * rmax, fy + Math.sin(a - w) * rmax); g.lineTo(fx + Math.cos(a + w) * rmax, fy + Math.sin(a + w) * rmax); g.closePath(); g.fill();
    }
  }
  function estrelaDentada(g, x, y, R, n, rot, seed, ri) {   // estrela de impacto (só monta o caminho)
    const r = sr(seed); g.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, rr = i % 2 ? R * (ri || 0.42) : R * (0.72 + r() * 0.5); i ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath();
  }
  function estrela5(g, x, y, r, rot, cor) {   // estrelinha de 5 pontas com contorno (as estrelas de tontura)
    if (r < 1) return;
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.beginPath();
    for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.46 : r, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g.closePath(); g.lineJoin = 'round'; g.lineWidth = Math.max(1.4, r * 0.26); g.strokeStyle = TINTA; g.stroke(); g.fillStyle = cor; g.fill(); g.restore();
  }
  function faisca4(g, x, y, r, cor, rot) {   // brilho de 4 pontas com contorno
    if (r < 1) return;
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.beginPath();
    g.moveTo(0, -r); g.lineTo(r * 0.24, -r * 0.24); g.lineTo(r, 0); g.lineTo(r * 0.24, r * 0.24); g.lineTo(0, r); g.lineTo(-r * 0.24, r * 0.24); g.lineTo(-r, 0); g.lineTo(-r * 0.24, -r * 0.24); g.closePath();
    g.lineJoin = 'round'; g.lineWidth = Math.max(1.5, r * 0.22); g.strokeStyle = TINTA; g.stroke(); g.fillStyle = cor; g.fill(); g.restore();
  }
  function kira(g, x, y, r, a, rot, cor) {   // brilho de estrela (na gema e nos olhos)
    if (a <= 0.01 || r < 1) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a);
    const gr = g.createRadialGradient(x, y, 0, x, y, r * 1.8); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.4, 'rgba(' + (cor || '255,140,210') + ',.5)'); gr.addColorStop(1, 'rgba(160,80,255,0)'); g.fillStyle = gr; g.fillRect(x - r * 1.8, y - r * 1.8, r * 3.6, r * 3.6);
    g.globalCompositeOperation = 'source-over'; faisca4(g, x, y, r, '#fff', rot || 0); g.restore();
  }
  function espiral(g, x, y, R, rot, c1, c2, voltas, borda) {   // o disco hipnótico: espiral de duas cores (com contorno de nanquim)
    if (R < 2) return;
    g.save(); g.translate(x, y); g.rotate(rot);
    g.beginPath(); g.arc(0, 0, R, 0, PI2); g.fillStyle = c1; g.fill();
    g.save(); g.clip(); g.beginPath();
    const n = Math.ceil(voltas * 36); for (let i = 0; i <= n; i++) { const th = i / n * voltas * PI2, r = R * 1.08 * i / n; i ? g.lineTo(Math.cos(th) * r, Math.sin(th) * r) : g.moveTo(0, 0); }
    g.lineWidth = R / voltas * 0.54; g.strokeStyle = c2; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); g.restore();
    if (borda) { g.beginPath(); g.arc(0, 0, R, 0, PI2); g.lineWidth = borda; g.strokeStyle = TINTA; g.stroke(); }
    g.restore();
  }
  function escurecer(g, W, H, a, buracos) {   // escurece a tela deixando "holofotes" sobre as cartas
    if (a <= 0.01) return;
    g.save(); g.globalAlpha = a; g.fillStyle = '#0d0612'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1;
    for (const b of buracos) {
      g.save(); g.translate(b.x, b.y); g.scale(b.rx, b.ry);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.7, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore();
    }
    g.restore();
  }
  function lona(g, cx, cy, W, H, a, rot) {   // listras de lona de circo saindo do Barn (só por cima da penumbra)
    if (a <= 0.01) return;
    const R = Math.hypot(W, H), n = 18;
    g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = a;
    for (let i = 0; i < n; i++) { const a0 = rot + i * PI2 / n; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, a0, a0 + PI2 / n * 0.5); g.closePath(); g.fillStyle = i % 2 ? 'rgba(255,74,100,.55)' : 'rgba(253,246,227,.28)'; g.fill(); }
    g.restore();
  }
  function vinheta(g, W, H, a, cor) {
    if (a <= 0.01) return;
    const R = Math.hypot(W, H) / 2, gr = g.createRadialGradient(W / 2, H / 2, R * 0.45, W / 2, H / 2, R * 1.05);
    gr.addColorStop(0, 'rgba(' + cor + ',0)'); gr.addColorStop(0.7, 'rgba(' + cor + ',' + (0.35 * a).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(20,0,30,' + (0.75 * a).toFixed(3) + ')');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  function anelT(g, x, y, r, cor, w) { if (r < 1 || w < 0.3) return; g.beginPath(); g.arc(x, y, r, 0, PI2); g.lineWidth = w * 2; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = w; g.strokeStyle = cor; g.stroke(); }
  const arco = (t, k) => 'hsl(' + ((280 + 60 * Math.sin(t / 260 + k) + k * 40) % 360).toFixed(0) + ',95%,68%)';   // cores psicodélicas (rosa, lilás, laranja)
  function fio(g, A, B, t, a, w, curva) {   // o fio hipnótico entre a gema e o alvo (energia correndo)
    if (a <= 0.01) return;
    const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1, px = -dy / L, py = dx / L, k = (curva || 0.12) * L * Math.sin(t / 300);
    const cx = mx + px * k, cy = my + py * k;
    g.save(); g.globalAlpha = clamp(a); g.lineCap = 'round';
    const caminho = () => { g.beginPath(); g.moveTo(A.x, A.y); g.quadraticCurveTo(cx, cy, B.x, B.y); };
    caminho(); g.lineWidth = w * 2.2; g.strokeStyle = TINTA; g.stroke();
    const gr = g.createLinearGradient(A.x, A.y, B.x, B.y); gr.addColorStop(0, GEMA[0]); gr.addColorStop(0.5, GEMA[1]); gr.addColorStop(1, GEMA[2]);
    caminho(); g.lineWidth = w; g.strokeStyle = gr; g.stroke();
    caminho(); g.setLineDash([w * 1.4, w * 3]); g.lineDashOffset = -t / 12; g.lineWidth = w * 0.45; g.strokeStyle = '#fff'; g.stroke(); g.setLineDash([]);
    g.restore();
  }

  /* ═════════ PARTÍCULAS ═════════ */
  function pt(L, o) { L.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, ay: 0, atr: 0, life: 600, age: 0, s: 4, rot: 0, vr: 0, cor: '#fff', f: 'estrela' }, o)); }
  function passoPt(L, dt) {
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i]; p.age += dt * 1000; if (p.age >= p.life) { L.splice(i, 1); continue; }
      const d = Math.exp(-p.atr * dt); p.vx *= d; p.vy = p.vy * d + p.ay * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    }
  }
  function desenharPt(g, L) {
    for (const p of L) {
      const u = p.age / p.life, s = p.s * (u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3);
      if (p.f === 'estrela') estrela5(g, p.x, p.y, s, p.rot, p.cor);
      else if (p.f === 'faisca') faisca4(g, p.x, p.y, s, p.cor, p.rot);
      else if (p.f === 'caco') {   // pedaço de espiral quebrada
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.beginPath(); g.moveTo(-s, -s * 0.5); g.quadraticCurveTo(0, -s * 1.2, s, -s * 0.4); g.lineTo(s * 0.6, s * 0.5); g.quadraticCurveTo(0, 0, -s * 0.7, s * 0.4); g.closePath();
        g.lineJoin = 'round'; g.lineWidth = Math.max(1.4, s * 0.25); g.strokeStyle = TINTA; g.stroke(); g.fillStyle = p.cor; g.fill(); g.restore();
      }
      else { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - u; g.fillStyle = p.cor; g.beginPath(); g.arc(p.x, p.y, s, 0, PI2); g.fill(); g.restore(); }
    }
  }
  function aneis(g, A, t) {
    for (let i = A.length - 1; i >= 0; i--) {
      const a = A[i], u = (t - a.t0) / a.dur; if (u >= 1) { A.splice(i, 1); continue; } if (u < 0) continue;
      const r = a.dentro ? lerp(a.r0, a.r1, easeIn(u)) : lerp(a.r0, a.r1, easeOut(u));
      anelT(g, a.x, a.y, r, a.cor === 'arco' ? arco(t, i) : a.cor, a.w * (a.dentro ? 0.4 + 0.6 * u : 1 - 0.7 * u));
    }
  }

  /* ═════════ PEÇAS DE ANIME / CIRCO ═════════ */
  function faixa(g, W, cx, cy, w, h, titulo, sub, u, sai) {   // faixa de circo: listrada, inclinada, com moldura preta e estrelas
    const e = easeOut(clamp(u)), o = clamp(sai) * clamp(sai); if (e <= 0.001 || o >= 0.999) return;
    cx = clamp(cx, w / 2 + 8, W - w / 2 - 8);
    const x = cx - (1 - e) * (cx + w) + o * (W - cx + w), sk = h * 0.42;
    g.save(); g.translate(x, cy); g.rotate(-0.06);
    if (e < 0.98 || o > 0) { g.fillStyle = 'rgba(255,220,240,.75)'; for (let i = 0; i < 6; i++) { const yy = -h * 0.42 + i * h * 0.17, l = w * (0.3 + 0.5 * ((i * 37) % 7) / 7); g.fillRect(-w / 2 - l - 10, yy, l, 3); } }
    const caminho = (dx, dy, k) => { g.beginPath(); g.moveTo(-w / 2 + sk + dx, -h / 2 * k + dy); g.lineTo(w / 2 + dx, -h / 2 * k + dy); g.lineTo(w / 2 - sk + dx, h / 2 * k + dy); g.lineTo(-w / 2 + dx, h / 2 * k + dy); g.closePath(); };
    caminho(h * 0.12, h * 0.14, 1); g.fillStyle = TINTA; g.fill();
    caminho(0, 0, 1); g.fillStyle = ROSA; g.fill();
    g.save(); caminho(0, 0, 1); g.clip(); g.fillStyle = CREME;   // listras de lona
    for (let i = -8; i < 14; i++) { const xx = -w / 2 + i * h * 0.55; g.beginPath(); g.moveTo(xx, -h / 2); g.lineTo(xx + h * 0.27, -h / 2); g.lineTo(xx + h * 0.27 - sk, h / 2); g.lineTo(xx - sk, h / 2); g.closePath(); g.globalAlpha = 0.28; g.fill(); }
    g.globalAlpha = 1; g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(-w / 2, -h / 2, w, h * 0.28);
    g.restore();
    caminho(0, 0, 1); g.lineJoin = 'round'; g.lineWidth = h * 0.09; g.strokeStyle = TINTA; g.stroke();
    caminho(0, 0, 0.78); g.lineWidth = h * 0.025; g.strokeStyle = OURO; g.stroke();
    estrela5(g, -w / 2 + sk * 0.9, -h * 0.02, h * 0.2, 0.2, OURO); estrela5(g, w / 2 - sk * 0.9, -h * 0.02, h * 0.2, -0.2, OURO);
    textoM(g, titulo, -sk * 0.1, sub ? -h * 0.1 : 0, h * (sub ? 0.48 : 0.58), 0, '#ffffff', '#ffe0ef', ROXO);
    if (sub) textoM(g, sub, -sk * 0.25, h * 0.3, h * 0.2, 0, CREME, OURO, ROXO);
    g.restore();
  }
  function cutin(g, W, H, cy, bh, img, f, u, sai, t, lado, frase, tFrase, brilhos) {   // faixa do "corte" com os olhos listrados e a gema (OLHE NOS MEUS OLHOS...)
    const e = easeOut(clamp(u)), o = ease(clamp(sai)); if (e <= 0.001 || o >= 0.999) return;
    const desl = (1 - e) * -W * lado + o * W * lado;
    g.save(); g.translate(W / 2 + desl, cy); g.rotate(-0.07 * lado);
    const bw = Math.hypot(W, H) * 1.2;
    g.fillStyle = TINTA; g.fillRect(-bw / 2, -bh / 2 - bh * 0.09, bw, bh * 1.18);
    g.save(); g.beginPath(); g.rect(-bw / 2, -bh / 2, bw, bh); g.clip();
    const gr = g.createLinearGradient(-bw / 2, 0, bw / 2, 0); gr.addColorStop(0, '#2a0f48'); gr.addColorStop(0.5, ROXO); gr.addColorStop(1, ROSA); g.fillStyle = gr; g.fillRect(-bw / 2, -bh / 2, bw, bh);
    g.globalAlpha = 0.35; espiral(g, lado * bw * 0.18, 0, bh * 1.6, t / 160, 'rgba(0,0,0,0)', '#ffb8dc', 5, 0); g.globalAlpha = 1;   // espiral girando no fundo
    if (img && img.naturalWidth) {
      const bb = caixaArte(img), iw = img.naturalWidth, ih = img.naturalHeight, fw = (bb.x1 - bb.x0) * iw, fh = (bb.y1 - bb.y0) * ih;
      const sh = fh * 0.24, sw = sh * 2.9, sx = clamp(bb.x0 * iw + f.x * fw - sw / 2, 0, Math.max(0, iw - sw)), sy = clamp(bb.y0 * ih + f.y * fh - sh / 2, 0, Math.max(0, ih - sh));
      const dh = bh * 1.12, dw = dh * sw / sh, dx = -lado * bw * 0.04 - dw / 2 + Math.sin(t / 300) * 6;
      try { g.drawImage(img, sx, sy, sw, sh, dx, -dh / 2, dw, dh); } catch (err) { /* imagem indisponível */ }
      const vg = g.createLinearGradient(dx, 0, dx + dw, 0); vg.addColorStop(0, 'rgba(42,15,72,.95)'); vg.addColorStop(0.16, 'rgba(42,15,72,0)'); vg.addColorStop(0.84, 'rgba(255,74,100,0)'); vg.addColorStop(1, 'rgba(255,74,100,.95)');
      g.fillStyle = vg; g.fillRect(dx - 1, -bh / 2, dw + 2, bh);
      (brilhos || []).forEach(function (b, k) { const px = bb.x0 * iw + b.x * fw, py = bb.y0 * ih + b.y * fh; kira(g, dx + (px - sx) / sw * dw, -dh / 2 + (py - sy) / sh * dh, bh * b.r * (0.75 + 0.25 * Math.sin(t / 60 + k)), 1, t / 300 + k, k ? '255,255,255' : null); });   // a gema e os olhos brilhando no close
    }
    if (frase && t > tFrase) { const n = Math.min(frase.length, ((t - tFrase) / 17) | 0), s = frase.slice(0, n), tam = bh * 0.15, x = clamp(bw * 0.0 + lado * W * 0.18, -W / 2 + 140, W / 2 - 140); textoM(g, s, x, bh * 0.34, tam, 0, '#ffffff', '#ffd1ea', ROXO); }
    g.restore();
    g.fillStyle = OURO; g.fillRect(-bw / 2, -bh / 2 - 3, bw, 3); g.fillRect(-bw / 2, bh / 2, bw, 3);
    g.restore();
  }
  function quadroImpacto(P, im) {   // quadros de impacto: espiral de mangá em preto e branco, ou a tela em negativo
    const g = P.g, W = P.W, H = P.H, R = Math.hypot(W, H);
    g.save();
    if (im.tipo === 'inv') { espiral(g, im.fx, im.fy, R, im.seed % 7, '#ffffff', '#000000', 7, 0); }
    else {
      const pos = im.tipo === 'pos', fundo = pos ? '#fff' : TINTA, tinta = pos ? TINTA : '#fff';
      espiral(g, im.fx, im.fy, R, im.seed % 7, fundo, tinta, 8, 0);
      g.globalAlpha = 0.9; linhasVel(g, im.fx, im.fy, W, H, 40, Math.min(W, H) * 0.08, fundo, im.seed, 1.2); g.globalAlpha = 1;
      if (im.extra) im.extra(g, tinta, fundo);
    }
    g.restore();
  }

  /* ═════════ MOTOR DE CENA ═════════ */
  function rodar(FIM, evs, desenhar, limpar, calmo, op) {
    op = op || {};   // linha do tempo + hit-stop + câmera lenta + quadros de impacto + tela psicodélica
    return new Promise(function (resolve) {
      const W = global.innerWidth, H = global.innerHeight, dpr = Math.min(global.devicePixelRatio || 1, 2);
      const cv = document.createElement('canvas'); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99999 });
      document.body.appendChild(cv);
      const g = cv.getContext('2d'), P = { g: g, cv: cv, W: W, H: H, t: 0, r: 0, dt: 0, hs: 0, tremor: 0, sx: 0, sy: 0, imps: [], calmo: calmo, l0: 0, l1: 0, lf: 1, psico: 0 };
      P.hit = function (ms) { if (!calmo) P.hs = Math.max(P.hs, ms); };
      P.lento = function (ms, f, atraso) { if (!calmo) { P.l0 = P.r + (atraso || 0); P.l1 = P.l0 + ms; P.lf = f; } };
      P.impacto = function (seq, fx, fy, extra) { let a = P.r; seq.forEach(function (s) { P.imps.push({ tipo: s[0], r0: a, r1: a + s[1], fx: fx, fy: fy, extra: extra, seed: (Math.random() * 1e6) | 0 }); a += s[1]; }); };
      let filtro = null;   // P.psico (0..1): a página por baixo fica psicodélica (cores girando), como se o jogador também fosse hipnotizado
      function pintaTela() {
        const v = clamp(P.psico || 0);
        if (v > 0.01 && !filtro) { filtro = document.createElement('div'); Object.assign(filtro.style, { position: 'fixed', left: '0', top: '0', width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99998 }); document.body.appendChild(filtro); }
        if (!filtro) return;
        const hue = calmo ? 0 : Math.sin(P.r / 170) * 40 * v;
        const f = v > 0.01 ? 'hue-rotate(' + hue.toFixed(1) + 'deg) saturate(' + (1 + 0.9 * v).toFixed(3) + ') contrast(' + (1 + 0.1 * v).toFixed(3) + ')' : 'none';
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

  /* ═════════ SOM (circo macabro e hipnose) ═════════ */
  let ac, bus, ruido;
  function audio(vol) {
    const C = global.AudioContext || global.webkitAudioContext;
    if (!C) return null;
    if (!ac) {
      ac = new C(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -15; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.22;
      const mestre = ac.createGain(), lim = ac.createWaveShaper(), cl = new Float32Array(2048); mestre.gain.value = 0.85; for (let i = 0; i < 2048; i++) cl[i] = Math.tanh(1.5 * (i / 1023.5 - 1)); lim.curve = cl;   // limitador suave: nunca estoura
      bus = ac.createGain(); bus.connect(comp); comp.connect(mestre); mestre.connect(lim); lim.connect(ac.destination);
      const n = Math.floor(ac.sampleRate * 2.2), ir = ac.createBuffer(2, n, ac.sampleRate);   // eco de lona de circo vazia
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.8); }
      const cv = ac.createConvolver(); cv.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.3; bus.connect(cv); cv.connect(wet); wet.connect(comp);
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
  function vibra(t, dur, f0, f1, vol, taxa, prof, tipo, atk) {   // tom com vibrato (teremim hipnótico)
    const o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain();
    o.type = tipo || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    l.frequency.value = taxa; lg.gain.value = prof; l.connect(lg); lg.connect(o.frequency);
    env(g, t, atk == null ? dur * 0.3 : atk, dur, vol); o.connect(g); g.connect(bus); o.start(t); l.start(t); o.stop(t + dur + 0.02); l.stop(t + dur + 0.02);
  }
  function orgao(t, dur, fs, vol, lp) { fs.forEach(function (f, i) { [-6, 6].forEach(function (d) { const o = ac.createOscillator(), g = ac.createGain(), fl = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d + i; fl.type = 'lowpass'; fl.frequency.value = lp || 1400; env(g, t, Math.min(0.08, dur * 0.2), dur, vol / fs.length); o.connect(fl); fl.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.02); }); }); }   // órgão de circo desafinado
  function caixinha(t, f, vol, dur) { [1, 2, 3.01, 4.2].forEach(function (m, i) { tom(t, 'sine', f * m, f * m, (dur || 1.2) / (1 + i * 0.7), vol / (1 + i * 1.2)); }); }   // caixinha de música
  function rufar(t, dur, vol) { for (let x = 0; x < dur; x += lerp(0.07, 0.025, x / dur)) sopro(t + x, 0.05, 1800, 900, 0.9, vol * (0.4 + 0.6 * x / dur), 0.05); }   // rufar de tambor acelerando
  const Som = {
    abre(t) { rufar(t, 0.7, 0.32); orgao(t + 0.05, 1.3, [130.8, 155.6, 185, 246.9], 0.28, 1100); tom(t, 'sine', 55, 48, 1.2, 0.3); sopro(t + 0.7, 0.5, 6000, 3000, 0.7, 0.16, 0.05, 'highpass'); },   // tambor + acorde do órgão do circo macabro
    faixa(t) { tom(t, 'sine', 170, 48, 0.2, 0.4); sopro(t, 0.14, 900, 3200, 0.9, 0.26, 0.05); caixinha(t + 0.04, 1318.5, 0.08, 0.6); },
    cutin(t) { [1760, 2640, 3520].forEach(function (f, i) { tom(t + i * 0.012, 'sine', f, f * 0.995, 0.5 / (i + 1), 0.08 / (i + 1)); }); sopro(t, 0.28, 1200, 6500, 0.8, 0.18, 0.25, 'highpass'); },
    olhe(t) { vibra(t, 1.0, 523, 392, 0.15, 6.5, 14, 'sine', 0.25); vibra(t + 0.02, 1.0, 784, 588, 0.05, 6.5, 20, 'triangle', 0.25); },   // teremim: "olhe nos meus olhos..."
    anel(t, i) { const f = 620 - (i || 0) * 40; vibra(t, 0.4, f, f * 0.7, 0.06, 9, 18, 'sine', 0.02); },
    lanca(t) { sopro(t, 0.4, 400, 3600, 1.2, 0.4, 0.15); vibra(t, 0.42, 300, 1250, 0.18, 11, 40, 'sine', 0.05); vibra(t, 0.42, 450, 1870, 0.07, 11, 60, 'triangle', 0.05); tom(t, 'sine', 140, 60, 0.3, 0.4); },
    hit(t) {   // VWOOOM: baque, acorde e um sino estranho
      tom(t, 'sine', 95, 38, 0.9, 0.65); sopro(t, 0.6, 1800, 140, 0.7, 0.4, 0.02, 'lowpass');
      orgao(t, 1.1, [146.8, 174.6, 207.7, 277.2], 0.3, 1600); vibra(t, 1.3, 880, 660, 0.09, 5, 30, 'sine', 0.01);
      [1, 2.76, 5.4].forEach(function (m, i) { tom(t, 'sine', 740 * m, 740 * m * 0.99, 1.4 / (i + 1), 0.08 / (i + 1)); });
    },
    caixinha(t) { [1318.5, 1046.5, 880, 1046.5].forEach(function (f, i) { caixinha(t + i * 0.16, f, 0.11, 0.9); }); },   // musiquinha de caixinha em tom menor
    estalo(t) { sopro(t, 0.05, 5000, 3000, 0.8, 0.5, 0.02, 'highpass'); tom(t, 'square', 1800, 900, 0.03, 0.08); sopro(t + 0.01, 0.12, 1500, 800, 2, 0.12, 0.05); },   // estalo de dedos
    acorda(t) { for (let i = 0; i < 6; i++) { const f = rnd(2200, 4800); tom(t + i * 0.025, 'sine', f, f * 0.97, 0.18, 0.06); } tom(t + 0.05, 'sine', 300, 620, 0.12, 0.18); tom(t + 0.17, 'sine', 620, 420, 0.14, 0.12); sopro(t, 0.12, 4000, 2000, 1, 0.2, 0.02, 'highpass'); },
    converge(t) { sopro(t, 0.45, 3600, 500, 1.1, 0.32, 0.9); vibra(t, 0.45, 1200, 320, 0.13, 13, 50, 'sine', 0.4); },
    crush(t) { tom(t, 'sine', 120, 34, 0.7, 0.75); sopro(t, 0.4, 2200, 160, 0.7, 0.45, 0.02, 'lowpass'); for (let i = 0; i < 5; i++) { const f = rnd(1800, 4200); tom(t + i * 0.02, 'sine', f, f * 0.98, 0.3, 0.07); } vibra(t, 0.6, 330, 165, 0.12, 15, 25, 'sawtooth', 0.01); },
    some(t) { vibra(t, 0.6, 700, 1400, 0.07, 8, 30, 'sine', 0.05); }
  };
  function sonoriza(op) { return function (nome, a) { if (!op.som || !audio(op.volume)) return; try { Som[nome](ac.currentTime + 0.01, a); } catch (e) { console.error(e); } }; }

  /* ═════════ ESTADOS QUE FICAM NA CARTA (alvo hipnotizado · Barn concentrado) ═════════ */
  const estados = new WeakMap(), WB = 300;
  const SELO_ALVO = '<svg viewBox="-50 -50 100 100" width="100%" height="100%" overflow="visible"><circle r="44" fill="' + ROXO + '" stroke="' + TINTA + '" stroke-width="9"/><g class="gira"><path d="M0 0 C 6 -8 16 -2 14 8 C 12 20 -6 24 -16 14 C -28 2 -22 -20 -6 -28 C 12 -36 34 -24 36 -4" fill="none" stroke="#ffb8dc" stroke-width="8" stroke-linecap="round"/></g><circle r="44" fill="none" stroke="' + OURO + '" stroke-width="3" opacity=".8"/></svg>';
  const SELO_BARN = '<svg viewBox="-50 -50 100 100" width="100%" height="100%" overflow="visible"><path d="M-44 0 Q0 -40 44 0 Q0 40 -44 0Z" fill="' + CREME + '" stroke="' + TINTA + '" stroke-width="8" stroke-linejoin="round"/><circle r="17" fill="' + GEMA[2] + '" stroke="' + TINTA + '" stroke-width="6"/><g class="gira"><path d="M0 0 C 3 -4 8 -1 7 4 C 6 10 -3 12 -8 7 C -14 1 -11 -10 -3 -14" fill="none" stroke="' + GEMA[0] + '" stroke-width="4" stroke-linecap="round"/></g></svg>';
  function montarEstado(card, tipo, op) {
    let E = estados.get(card);
    if (E && !E.saindo && E.tipo === tipo) { if (op && op.rosto) E.rosto = op.rosto; return E.pronto; }
    if (E) parar(E);
    const host = hostDe(card), img = imgDe(card);
    E = { card: card, img: img, tipo: tipo, vis: 0, saindo: false, ult: 0, t0: 0, zs: [], rosto: (op && op.rosto) || ROSTO, gema: (op && op.gema) || ARTE.gema, calmo: op && op.calmo != null ? !!op.calmo : calmoSistema };
    estados.set(card, E);
    E.pronto = new Promise(function (resolve) {
      const montar = function () {
        if (E.parou) return resolve(E);
        const rc = host.getBoundingClientRect(), W = WB, H = Math.round(WB * (rc.width > 4 ? rc.height / rc.width : (img ? img.naturalHeight / img.naturalWidth : 1.67))), mx = Math.round(W * 0.26), mt = Math.round(H * 0.3), mb = Math.round(H * 0.06);
        Object.assign(E, { W: W, H: H, ox: mx, oy: mt, bb: caixaArte(img) });
        E.cv = tela(W + 2 * mx, H + mt + mb); E.g = E.cv.getContext('2d');
        if (global.getComputedStyle(host).position === 'static') host.style.position = 'relative';
        Object.assign(E.cv.style, { position: 'absolute', left: -mx / W * 100 + '%', top: -mt / H * 100 + '%', width: E.cv.width / W * 100 + '%', height: E.cv.height / H * 100 + '%', pointerEvents: 'none', zIndex: 3 });
        host.appendChild(E.cv);
        const s = tela(W, H), gs = s.getContext('2d');   // silhueta da carta (para o tom e o halo)
        if (img) gs.drawImage(img, 0, 0, W, H); else { gs.fillStyle = '#000'; gs.fillRect(0, 0, W, H); }
        gs.globalCompositeOperation = 'source-in'; gs.fillStyle = tipo === 'alvo' ? 'rgb(150,70,255)' : 'rgb(255,90,170)'; gs.fillRect(0, 0, W, H);
        E.sil = s;
        const h = tela(E.cv.width, E.cv.height), gh = h.getContext('2d');
        gh.shadowColor = tipo === 'alvo' ? 'rgb(170,90,255)' : 'rgb(255,110,190)'; gh.shadowBlur = 0.08 * W; gh.drawImage(s, mx, mt); gh.shadowBlur = 0; gh.globalCompositeOperation = 'destination-out'; gh.drawImage(s, mx, mt);
        E.halo = h;
        const b = document.createElement('div'); b.innerHTML = tipo === 'alvo' ? SELO_ALVO : SELO_BARN;   // selo no canto
        Object.assign(b.style, { position: 'absolute', right: '-5%', top: tipo === 'alvo' ? '3%' : '-2%', width: tipo === 'alvo' ? '22%' : '24%', aspectRatio: '1', zIndex: 4, pointerEvents: 'none', filter: 'drop-shadow(0 0 6px rgba(200,120,255,.9))' });
        host.appendChild(b); E.badge = b;
        try { b.animate([{ transform: 'scale(.2) rotate(-90deg)' }, { transform: 'scale(1.3) rotate(10deg)', offset: 0.6 }, { transform: 'scale(1) rotate(0deg)' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.3,1)' }); } catch (e) { /* sem animação */ }
        const gi = b.querySelector('.gira'); if (gi && !E.calmo) { try { gi.style.transformOrigin = '0px 0px'; gi.style.transformBox = 'view-box'; E.giro = gi.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: tipo === 'alvo' ? 1800 : 2600, iterations: Infinity }); } catch (e) { /* sem animação */ } }
        requestAnimationFrame(function (tt) { E.ult = tt; E.t0 = tt; quadroEstado(E, tt); });
        resolve(E);
      };
      if (!img || (img.complete && img.naturalWidth)) montar(); else img.addEventListener('load', montar, { once: true });
    });
    return E.pronto;
  }
  function parar(E) { E.parou = true; if (E.cv) E.cv.remove(); if (E.badge) E.badge.remove(); if (E.giro) try { E.giro.cancel(); } catch (e) {} if (estados.get(E.card) === E) estados.delete(E.card); }
  function tirarEstado(card, agora) { const E = estados.get(card); if (!E) return; if (agora) { parar(E); return; } E.saindo = true; if (E.badge) try { E.badge.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.4) rotate(40deg)', opacity: 0 }], { duration: 300, fill: 'forwards' }); } catch (e) {} }
  function pontoE(E, f) { const bb = E.bb; return { x: E.ox + E.W * (bb.x0 + f.x * (bb.x1 - bb.x0)), y: E.oy + E.H * (bb.y0 + f.y * (bb.y1 - bb.y0)) }; }
  function quadroEstado(E, t) {
    if (E.parou) return;
    requestAnimationFrame(function (tt) { quadroEstado(E, tt); });
    const dt0 = (t - E.ult) / 1000; if (dt0 < 0.028) return;   // ~30 quadros por segundo
    const dt = Math.min(0.05, dt0); E.ult = t;
    if (!E.card.isConnected) { E.fora = (E.fora || 0) + dt; if (E.fora > 5) parar(E); return; }
    E.fora = 0;
    E.vis += ((E.saindo ? 0 : 1) - E.vis) * Math.min(1, dt * (E.saindo ? 7 : 4));
    if (E.saindo && E.vis < 0.02) { parar(E); return; }
    const g = E.g, v = E.vis, s = (t - E.t0) / 1000, pul = 0.75 + 0.25 * Math.sin(s * 3.2);
    g.clearRect(0, 0, E.cv.width, E.cv.height);
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(0.75 * pul * v); g.drawImage(E.halo, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    if (E.tipo === 'alvo') {
      g.globalAlpha = 0.14 * v; g.drawImage(E.sil, E.ox, E.oy); g.globalAlpha = 1;   // a carta fica arroxeada
      const R0 = pontoE(E, E.rosto), R = E.W * 0.26 * (0.95 + 0.05 * Math.sin(s * 2));
      isolado(g, 0.3 * v, R0.x, R0.y, R * 1.1, R * 1.1, function (c) { espiral(c, R0.x, R0.y, R, E.calmo ? 0 : s * 2.4, 'rgba(255,184,220,.0)', '#ff8fd0', 4, 0); });   // a espiral girando no rosto
      const cx = E.ox + E.W / 2, cy = E.oy + E.H * (E.bb.y0 + 0.02 * (E.bb.y1 - E.bb.y0)) - E.H * 0.03, rx = E.W * 0.3, ry = E.H * 0.045;   // estrelinhas de tontura girando em cima da carta
      const est = [];
      for (let k = 0; k < 3; k++) { const a = (E.calmo ? 0.6 : s * 2.6) + k * PI2 / 3, z = Math.sin(a); est.push({ x: cx + Math.cos(a) * rx, y: cy + z * ry, z: z, k: k }); }
      est.sort((a, b) => a.z - b.z).forEach(function (p) { g.globalAlpha = v; estrela5(g, p.x, p.y, E.W * (0.045 + 0.015 * p.z), s * 3 + p.k, p.k === 1 ? '#ffe27a' : (p.k ? '#ffb8dc' : CREME)); g.globalAlpha = 1; });
      if (!E.saindo && (!E.zUlt || s - E.zUlt > 1.1)) { E.zUlt = s; E.zs.push({ s0: s, x: E.ox + E.W * 0.82, y: E.oy + E.H * 0.16 }); }   // "Z" subindo
      for (let i = E.zs.length - 1; i >= 0; i--) {
        const z = E.zs[i], u = (s - z.s0) / 2.2; if (u >= 1) { E.zs.splice(i, 1); continue; }
        g.globalAlpha = v * (u < 0.15 ? u / 0.15 : u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1);
        textoM(g, 'Z', z.x + Math.sin(u * 7) * E.W * 0.04 + u * E.W * 0.12, z.y - u * E.H * 0.3, E.W * (0.07 + 0.08 * u), -0.25, '#ffffff', LILAS, ROXO); g.globalAlpha = 1;
      }
    } else {
      const G = pontoE(E, E.gema), r = E.W * 0.12 * (0.9 + 0.2 * pul);   // a gema da testa pulsando
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(0.8 * v * pul);
      const gr = g.createRadialGradient(G.x, G.y, 0, G.x, G.y, r * 2); gr.addColorStop(0, 'rgba(255,240,255,.95)'); gr.addColorStop(0.35, 'rgba(255,120,200,.55)'); gr.addColorStop(1, 'rgba(150,70,255,0)'); g.fillStyle = gr; g.fillRect(G.x - r * 2, G.y - r * 2, r * 4, r * 4); g.restore();
      g.globalAlpha = v; faisca4(g, G.x + r * 0.4, G.y - r * 0.4, r * 0.45 * pul, '#fff', s * 1.5); g.globalAlpha = 1;
      for (let k = 0; k < 2; k++) { const a = (E.calmo ? 0 : s * 1.8) + k * Math.PI; g.save(); g.globalAlpha = 0.8 * v; g.lineCap = 'round'; g.lineWidth = E.W * 0.012; g.strokeStyle = k ? '#ffb8dc' : LILAS; g.beginPath(); g.arc(G.x, G.y, r * 1.6, a, a + 1.2); g.stroke(); g.restore(); }   // dois arcos girando em volta da gema
    }
  }
  const vinculo = new WeakMap();   // barn → alvo
  function ligar(barn, alvo, op) {
    const antigo = vinculo.get(barn); if (antigo && antigo !== alvo) { const Ea = estados.get(antigo); if (Ea && Ea.barn === barn) tirarEstado(antigo); }
    vinculo.set(barn, alvo);
    return Promise.all([montarEstado(alvo, 'alvo', op), montarEstado(barn, 'barn', op)]).then(function (r) { r[0].barn = barn; return r; });
  }

  /* ═════════ CENAS ═════════ */
  function preparo(barn, alvo, op) {   // o que todas as cenas usam
    const rb = barn.getBoundingClientRect(), ra = alvo.getBoundingClientRect(), W = global.innerWidth, H = global.innerHeight;
    const G = pontoArte(barn, op.gema || ARTE.gema), F = pontoArte(alvo, op.rosto || ROSTO), olhos = (op.olhos || ARTE.olhos).map(f => pontoArte(barn, f));
    const dx = F.x - G.x, dy = F.y - G.y, L = Math.hypot(dx, dy) || 1;
    return { rb: rb, ra: ra, W: W, H: H, G: G, F: F, olhos: olhos, CB: centro(rb), CA: centro(ra), L: L, ux: dx / L, uy: dy / L, eb: escDe(rb), ea: escDe(ra), lado: dx >= 0 ? 1 : -1 };
  }
  function carimbar(g, P, x, y, s, texto, tam, c1, c2) {   // texto carimbado (desce grande e assenta)
    if (s <= 0) return; const u = clamp(s / 200), saiC = ease(clamp((s - 620) / 260)); if (saiC >= 1) return;
    const kk = u < 0.6 ? lerp(2.2, 0.92, ease(u / 0.6)) : lerp(0.92, 1, (u - 0.6) / 0.4);
    g.globalAlpha = 1 - saiC; textoM(g, texto, clamp(x, 130, P.W - 130), Math.min(P.H - tam, y), tam * kk, -0.08, c1 || '#ffffff', c2 || '#ffb8dc', ROXO); g.globalAlpha = 1;
  }
  function espiralGigante(g, x, y, s, R, a) {   // a espiral que toma o rosto do alvo: abre, gira e "afunda" na mente
    const k = s < 220 ? easeOut(s / 220) : s < 700 ? 1 : lerp(1, 0.25, ease((s - 700) / 400)), al = a * (s < 700 ? 0.92 : 0.92 * (1 - ease((s - 700) / 420)));
    if (k <= 0.01 || al <= 0.01) return;
    isolado(g, al, x, y, R * k * 1.1, R * k * 1.1, function (c) { espiral(c, x, y, R * k, s / 70, CREME, ROXO, 5, Math.max(3, R * 0.05)); c.beginPath(); c.arc(x, y, R * k * 0.12, 0, PI2); c.fillStyle = ROSA; c.fill(); });
  }

  /* HIPNOSE: o Barn hipnotiza o alvo */
  function inicio(barn, alvo, op, calmo) {
    const Q = preparo(barn, alvo, op), som = sonoriza(op), img = imgDe(barn);
    const tL = calmo ? 520 : 820, V = 360, tHit = tL + V, FIM = tHit + 1320, tEstado = tHit + 280;
    const sB = guarda(barn), sA = guarda(alvo), fB = filtroBase(barn), fA = filtroBase(alvo);
    const PT = [], AN = [], ondas = [];
    let tLanca = null, tBoom = null, tCar = null, seedV = 1;
    const titulo = op.titulo === false ? null : (op.titulo === true ? 'HIPNOSE!' : String(op.titulo));
    const fh = clamp(Math.min(Q.W, Q.H) * 0.085, 40, 64), fw = Math.min(Q.W - 24, fh * 7), fy = clamp(Math.min(Q.rb.top, Q.ra.top) - fh * 0.85, fh * 0.75 + 6, Q.H - fh);
    const bh = clamp(Math.min(Q.W, Q.H) * 0.24, 86, 200), by = clamp(Math.min(Q.CB.y, Q.CA.y) - Math.max(Q.rb.height, Q.ra.height) * 0.12, bh * 0.62 + 6, Q.H - bh * 0.62 - 6);
    const usaCut = op.cutin !== false && !calmo && img, R = Math.max(Q.ra.width * 0.62, 70);
    const extra = (g, tinta) => { g.save(); g.lineCap = 'round'; g.lineWidth = 12 * Q.eb; g.strokeStyle = tinta; g.beginPath(); g.moveTo(Q.G.x, Q.G.y); g.lineTo(Q.F.x, Q.F.y); g.stroke(); g.fillStyle = tinta; estrelaDentada(g, Q.F.x, Q.F.y, 120 * Q.ea, 12, 0.2, 5, 0.4); g.fill(); g.restore(); };
    const ev = [
      { t: 0, fn: function () { som('abre'); } },
      { t: 90, fn: function () { if (titulo) som('faixa'); } },
      { t: 140, fn: function () { if (usaCut) som('cutin'); } },
      { t: 300, fn: function () { som('olhe'); } },
      { t: tL, fn: function (P) {
        tLanca = P.t; som('lanca'); P.hit(60); P.impacto([['pos', 32]], Q.G.x, Q.G.y, null); P.tremor = Math.max(P.tremor, 3);
        AN.push({ t0: P.t, x: Q.G.x, y: Q.G.y, r0: 10 * Q.eb, r1: 120 * Q.eb, cor: 'arco', w: 5 * Q.eb, dur: 380 });
        for (let i = 0; i < 8; i++) { const a = rnd(0, PI2), v = rnd(140, 320) * Q.eb; pt(PT, { f: 'faisca', x: Q.G.x, y: Q.G.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 3, s: rnd(7, 12) * Q.eb, rot: rnd(0, 1), life: 420, cor: i % 2 ? '#ffb8dc' : '#fff' }); }
      } },
      { t: tHit, fn: function (P) {
        tBoom = P.t; som('hit'); P.hit(120); P.impacto([['pos', 46], ['neg', 46], ['inv', 36]], Q.F.x, Q.F.y, extra); P.lento(520, 0.3, 120); P.tremor = 10;
        AN.push({ t0: P.t, x: Q.F.x, y: Q.F.y, r0: 20 * Q.ea, r1: 220 * Q.ea, cor: 'arco', w: 7 * Q.ea, dur: 560 }, { t0: P.t + 90, x: Q.F.x, y: Q.F.y, r0: 20 * Q.ea, r1: 290 * Q.ea, cor: '#ffb8dc', w: 5 * Q.ea, dur: 640 }, { t0: P.t + 180, x: Q.F.x, y: Q.F.y, r0: 20 * Q.ea, r1: 240 * Q.ea, cor: '#fff', w: 4 * Q.ea, dur: 520 });
        for (let i = 0; i < 16; i++) { const a = rnd(0, PI2), v = rnd(200, 560) * Q.ea; pt(PT, { f: i % 3 ? 'estrela' : 'faisca', x: Q.F.x, y: Q.F.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, ay: 500, atr: 2.2, s: rnd(7, 13) * Q.ea, rot: rnd(0, 6), vr: rnd(-8, 8), life: rnd(600, 950), cor: ['#ffe27a', '#ffb8dc', CREME, LILAS][i % 4] }); }
        if (op.onImpacto) { try { op.onImpacto(); } catch (e) { console.error(e); } }
      } },
      { t: tEstado, fn: function (P) { tCar = P.t; som('caixinha'); ligar(barn, alvo, op).catch(function (e) { console.error(e); }); } }
    ];
    for (let k = 0; k < 5; k++) ev.push({ t: 420 + k * 90, fn: function (P) { som('anel', k); AN.push({ t0: P.t, x: Q.G.x, y: Q.G.y, r0: 8 * Q.eb, r1: (90 + k * 14) * Q.eb, cor: 'arco', w: 4 * Q.eb, dur: 520 }); } });

    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, c = clamp(t / tL), sai = 1 - ease(clamp((t - (FIM - 420)) / 420));
      P.psico = (tBoom != null ? forma(t - tBoom, 60, 650) : 0) * (calmo ? 0.3 : 1) + 0.25 * ease(c) * (1 - (tBoom != null ? 1 : 0));
      /* o Barn se inclina, a gema acende e ele "projeta" a hipnose */
      const prep = ease(clamp((t - 280) / (tL - 280))) * (1 - ease(clamp((t - tL - 80) / 300))), rc = tLanca != null ? forma(t - tLanca, 25, 160) : 0;
      barn.style.translate = (Q.ux * (8 * prep + 14 * rc) * Q.eb).toFixed(1) + 'px ' + (Q.uy * (8 * prep + 14 * rc) * Q.eb).toFixed(1) + 'px';
      barn.style.scale = String(1 + 0.05 * prep + 0.03 * rc);
      const gl = Math.max(prep, rc); barn.style.filter = fB + 'drop-shadow(0 0 ' + (20 * gl).toFixed(1) + 'px rgba(255,110,200,' + (0.95 * gl).toFixed(2) + ')) brightness(' + (1 + 0.2 * gl).toFixed(2) + ')';
      /* o alvo: leva o choque, depois balança tonto com as cores girando */
      if (tBoom != null) {
        const s = t - tBoom, kb = forma(s, 25, 260), dz = Math.exp(-s / 1400), fl = forma(s, 8, 150);
        alvo.style.translate = (Q.ux * 22 * Q.ea * kb + (calmo ? 0 : rnd(-2.5, 2.5) * fl)).toFixed(1) + 'px ' + (Q.uy * 22 * Q.ea * kb).toFixed(1) + 'px';
        alvo.style.rotate = (calmo ? 0 : Math.sin(s / 170) * 5 * dz * clamp(s / 200)).toFixed(2) + 'deg';
        alvo.style.filter = fA + 'brightness(' + (1 + 1.3 * fl).toFixed(2) + ') hue-rotate(' + (calmo ? 0 : Math.sin(s / 120) * 70 * dz).toFixed(1) + 'deg) saturate(' + (1 + 0.6 * dz).toFixed(2) + ')';
      }
      /* penumbra, holofotes e lona de circo */
      escurecer(g, P.W, P.H, 0.62 * ease(clamp(t / 260)) * sai, [{ x: Q.CB.x, y: Q.CB.y, rx: Q.rb.width * 0.95, ry: Q.rb.height * 0.82 }, { x: Q.CA.x, y: Q.CA.y, rx: Q.ra.width * 0.95, ry: Q.ra.height * 0.82 }]);
      lona(g, Q.CB.x, Q.CB.y, P.W, P.H, 0.5 * ease(clamp(t / 400)) * sai, calmo ? 0 : t / 3500);
      vinheta(g, P.W, P.H, (0.4 * c + (tBoom != null ? 0.8 * forma(t - tBoom, 40, 600) : 0)) * sai, '140,40,220');
      if (t < tL + 40) { seedV = calmo ? 3 : t / 55 | 0; g.globalAlpha = (calmo ? 0.15 : 0.3) * clamp((t - 200) / 200); linhasVel(g, Q.G.x, Q.G.y, P.W, P.H, 36, (100 - 40 * c) * Q.eb, '#ffd6ec', seedV, 1); g.globalAlpha = 1; }
      if (titulo) faixa(g, P.W, (Q.CB.x + Q.CA.x) / 2, fy, fw, fh, titulo, 'PASSIVA · CONTROLE', (t - 90) / 170, (t - (tHit + 420)) / 200);
      /* a gema e os olhos */
      kira(g, Q.G.x, Q.G.y, (10 + 22 * c) * Q.eb * (0.9 + 0.1 * Math.sin(t / 40)), 0.3 + 0.7 * c, t / 300);
      if (t > 300 && t < tL + 200) Q.olhos.forEach(function (o, k) { kira(g, o.x, o.y, 11 * Q.eb * Math.sin(Math.PI * clamp((t - 300 - k * 60) / 380)), 1, 0.4, '255,255,255'); });
      aneis(g, AN, t);
      if (usaCut) { const gm = op.gema || ARTE.gema, ol = op.olhos || ARTE.olhos, kb = clamp((t - 300) / 300); cutin(g, P.W, P.H, by, bh, img, op.cutinRosto || ARTE.rostoCut, (t - 140) / 90, (t - (tL - 110)) / 90, t, Q.lado, 'OLHE NOS MEUS OLHOS...', 300, [{ x: gm.x, y: gm.y, r: 0.1 + 0.12 * kb }, { x: ol[0].x, y: ol[0].y, r: 0.07 * kb }, { x: ol[1].x, y: ol[1].y, r: 0.07 * kb }]); }
      /* o fio hipnótico e o disco espiral viajando até o rosto do alvo */
      if (tLanca != null && t < tHit) {
        const u = clamp((t - tLanca) / V), ue = easeIn(u) * 0.6 + u * 0.4, px = -Q.uy, py = Q.ux, wob = Math.sin(u * Math.PI * 3) * 22 * Q.eb * (1 - u);
        const D = { x: lerp(Q.G.x, Q.F.x, ue) + px * wob, y: lerp(Q.G.y, Q.F.y, ue) + py * wob };
        if (!ondas.ult || t - ondas.ult > 40) { ondas.ult = t; ondas.push({ t0: t, x: D.x, y: D.y }); }
        fio(g, Q.G, D, t, 1, 5 * Q.eb, 0.05);
        for (let i = ondas.length - 1; i >= 0; i--) { const o = ondas[i], s = (t - o.t0) / 320; if (s >= 1) { ondas.splice(i, 1); continue; } g.save(); g.globalAlpha = 1 - s; g.translate(o.x, o.y); g.rotate(Math.atan2(Q.uy, Q.ux)); g.beginPath(); g.ellipse(0, 0, (6 + 10 * s) * Q.eb, (16 + 40 * s) * Q.eb, 0, 0, PI2); g.lineWidth = 6 * Q.eb; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = 3 * Q.eb; g.strokeStyle = arco(t, i); g.stroke(); g.restore(); }
        espiral(g, D.x, D.y, (22 + 10 * u) * Q.eb, t / 45, CREME, ROXO, 3.5, 3 * Q.eb);
      }
      if (tBoom != null) {
        const s = t - tBoom;
        fio(g, Q.G, Q.F, t, (1 - ease(clamp((t - (FIM - 600)) / 400))) * 0.9, 4 * Q.eb, 0.1);
        if (s < 260) { const k = s < 70 ? lerp(0.3, 1.15, s / 70) : lerp(1.15, 0.9, (s - 70) / 190); g.save(); g.fillStyle = '#ffe27a'; estrelaDentada(g, Q.F.x, Q.F.y, 125 * Q.ea * k, 12, 0.2 + s / 400, 33, 0.4); g.lineJoin = 'round'; g.lineWidth = 6 * Q.ea; g.strokeStyle = TINTA; g.stroke(); g.fill(); g.restore(); }
        espiralGigante(g, Q.F.x, Q.F.y, s, R, 1);
        if (s < 160 && !calmo) { g.globalAlpha = 0.55 * (1 - s / 160); linhasVel(g, Q.F.x, Q.F.y, P.W, P.H, 50, Math.min(P.W, P.H) * 0.14, '#fff', 77, 1.2); g.globalAlpha = 1; }
        if (s < 900) { const tam = clamp(52 * Q.ea, 34, 82), a3 = 1 - ease(clamp((s - 640) / 260)), qx = -Q.uy, qy = Q.ux, sg = qy > 0 ? -1 : 1; g.globalAlpha = a3; textoM(g, 'VWOOOM!', clamp(Q.F.x + qx * sg * 90 * Q.ea, 130, P.W - 130), Math.max(tam, Q.ra.top - tam * 0.2), tam * Math.max(0.2, pop(s / 160)), -0.12 * Q.lado, '#ffffff', '#ffb8dc', ROXO); g.globalAlpha = 1; }
      }
      passoPt(PT, dt); desenharPt(g, PT);
      if (tCar != null) { const s = t - tCar - 100; carimbar(g, P, Q.CA.x, Q.ra.bottom + 16 * Q.ea, s, 'HIPNOTIZADO!', clamp(32 * Q.ea, 22, 50)); carimbar(g, P, Q.CB.x, Q.rb.bottom + 14 * Q.eb, s - 140, 'CONCENTRADO', clamp(22 * Q.eb, 16, 34), CREME, OURO); }
    }
    function limpar() { devolve(sB); devolve(sA); }
    return rodar(FIM, ev, desenhar, limpar, calmo, op);
  }

  /* TROCA: a hipnose sai de um oponente e pula para outro */
  function trocar(barn, antigo, novo, op, calmo) {
    const Q = preparo(barn, novo, op), F0 = pontoArte(antigo, op.rostoAntigo || (estados.get(antigo) && estados.get(antigo).rosto) || ROSTO), r0 = antigo.getBoundingClientRect(), C0 = centro(r0), e0 = escDe(r0), som = sonoriza(op);
    const tW = 260, tV0 = 380, V = 440, tHit = tV0 + V, FIM = tHit + 1180, tEstado = tHit + 220;
    const sB = guarda(barn), sA = guarda(novo), s0 = guarda(antigo), fB = filtroBase(barn), fA = filtroBase(novo), f0 = filtroBase(antigo);
    const PT = [], AN = [], ondas = [];
    let tAc = null, tBoom = null, tCar = null, tEst = null;
    const titulo = op.titulo === false ? null : (op.titulo === true ? 'TROCA!' : String(op.titulo));
    const fh = clamp(Math.min(Q.W, Q.H) * 0.08, 38, 60), fw = Math.min(Q.W - 24, fh * 7.4), fy = clamp(Math.min(Q.rb.top, Q.ra.top, r0.top) - fh * 0.85, fh * 0.75 + 6, Q.H - fh), R = Math.max(Q.ra.width * 0.62, 70);
    const mx = (F0.x + Q.F.x) / 2, my = (F0.y + Q.F.y) / 2 - Math.max(80, Math.abs(Q.F.x - F0.x) * 0.35);   // a espiral pula em arco
    const voo = u => { const v = 1 - u; return { x: v * v * F0.x + 2 * v * u * mx + u * u * Q.F.x, y: v * v * F0.y + 2 * v * u * my + u * u * Q.F.y }; };
    const extra = (g, tinta) => { g.fillStyle = tinta; estrelaDentada(g, Q.F.x, Q.F.y, 110 * Q.ea, 12, 0.2, 5, 0.4); g.fill(); };
    const ev = [
      { t: 0, fn: function (P) { som('estalo'); tEst = P.t; if (titulo) som('faixa'); } },
      { t: tW, fn: function (P) {   // o antigo acorda
        tAc = P.t; som('acorda'); tirarEstado(antigo); P.tremor = Math.max(P.tremor, 4);
        for (let i = 0; i < 10; i++) { const a = rnd(0, PI2), v = rnd(160, 420) * e0; pt(PT, { f: i % 2 ? 'caco' : 'estrela', x: F0.x, y: F0.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 140, ay: 700, atr: 1.5, s: rnd(7, 12) * e0, rot: rnd(0, 6), vr: rnd(-10, 10), life: rnd(600, 900), cor: [ROXO, '#ffb8dc', CREME, '#ffe27a'][i % 4] }); }
      } },
      { t: tV0, fn: function () { som('lanca'); } },
      { t: tHit, fn: function (P) {
        tBoom = P.t; som('hit'); P.hit(90); P.impacto([['pos', 40], ['neg', 40]], Q.F.x, Q.F.y, extra); P.lento(380, 0.35, 90); P.tremor = 8;
        AN.push({ t0: P.t, x: Q.F.x, y: Q.F.y, r0: 20 * Q.ea, r1: 200 * Q.ea, cor: 'arco', w: 6 * Q.ea, dur: 520 }, { t0: P.t + 90, x: Q.F.x, y: Q.F.y, r0: 20 * Q.ea, r1: 260 * Q.ea, cor: '#ffb8dc', w: 4 * Q.ea, dur: 600 });
        for (let i = 0; i < 12; i++) { const a = rnd(0, PI2), v = rnd(200, 520) * Q.ea; pt(PT, { f: i % 3 ? 'estrela' : 'faisca', x: Q.F.x, y: Q.F.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, ay: 500, atr: 2.2, s: rnd(7, 12) * Q.ea, rot: rnd(0, 6), vr: rnd(-8, 8), life: rnd(600, 900), cor: ['#ffe27a', '#ffb8dc', CREME, LILAS][i % 4] }); }
        if (op.onImpacto) { try { op.onImpacto(); } catch (e) { console.error(e); } }
      } },
      { t: tEstado, fn: function (P) { tCar = P.t; som('caixinha'); ligar(barn, novo, op).catch(function (e) { console.error(e); }); } }
    ];
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 420)) / 420));
      P.psico = (tBoom != null ? forma(t - tBoom, 60, 550) : 0) * (calmo ? 0.3 : 1);
      const gl = forma(t, 60, 500) + (tBoom != null ? forma(t - tBoom, 30, 300) : 0);
      barn.style.filter = fB + 'drop-shadow(0 0 ' + (18 * gl).toFixed(1) + 'px rgba(255,110,200,' + clamp(0.95 * gl).toFixed(2) + '))';
      barn.style.scale = String(1 + 0.04 * forma(t, 40, 200));
      if (tAc != null) { const s = t - tAc, j = forma(s, 15, 180); antigo.style.translate = '0px ' + (-16 * e0 * j).toFixed(1) + 'px'; antigo.style.rotate = (calmo ? 0 : Math.sin(s / 30) * 4 * j).toFixed(2) + 'deg'; antigo.style.filter = f0 + 'brightness(' + (1 + 0.6 * j).toFixed(2) + ')'; }
      if (tBoom != null) {
        const s = t - tBoom, kb = forma(s, 25, 240), dz = Math.exp(-s / 1300), fl = forma(s, 8, 150);
        novo.style.translate = (Q.ux * 18 * Q.ea * kb).toFixed(1) + 'px ' + (Q.uy * 18 * Q.ea * kb).toFixed(1) + 'px';
        novo.style.rotate = (calmo ? 0 : Math.sin(s / 170) * 5 * dz * clamp(s / 200)).toFixed(2) + 'deg';
        novo.style.filter = fA + 'brightness(' + (1 + 1.2 * fl).toFixed(2) + ') hue-rotate(' + (calmo ? 0 : Math.sin(s / 120) * 70 * dz).toFixed(1) + 'deg) saturate(' + (1 + 0.6 * dz).toFixed(2) + ')';
      }
      escurecer(g, P.W, P.H, 0.55 * ease(clamp(t / 220)) * sai, [{ x: Q.CB.x, y: Q.CB.y, rx: Q.rb.width * 0.95, ry: Q.rb.height * 0.82 }, { x: Q.CA.x, y: Q.CA.y, rx: Q.ra.width * 0.95, ry: Q.ra.height * 0.82 }, { x: C0.x, y: C0.y, rx: r0.width * 0.95, ry: r0.height * 0.82 }]);
      lona(g, Q.CB.x, Q.CB.y, P.W, P.H, 0.4 * ease(clamp(t / 300)) * sai, calmo ? 0 : t / 3500);
      vinheta(g, P.W, P.H, (0.3 + (tBoom != null ? 0.7 * forma(t - tBoom, 40, 500) : 0)) * sai, '140,40,220');
      if (titulo) faixa(g, P.W, (Q.CB.x + Q.CA.x) / 2, fy, fw, fh, titulo, 'A HIPNOSE MUDA DE ALVO', (t - 40) / 170, (t - (tHit + 420)) / 200);
      kira(g, Q.G.x, Q.G.y, 26 * Q.eb * (0.4 + gl * 0.6), clamp(gl), t / 300);
      if (tEst != null && t - tEst < 420) { const s = t - tEst, tam = clamp(34 * Q.eb, 24, 52); g.globalAlpha = s < 300 ? 1 : 1 - (s - 300) / 120; textoM(g, 'SNAP!', clamp(Q.rb.left + Q.rb.width * (Q.lado > 0 ? 0.1 : 0.9), 70, P.W - 70), Q.rb.top + Q.rb.height * 0.12, tam * pop(s / 140), -0.2 * Q.lado, '#ffffff', OURO, ROXO); g.globalAlpha = 1; }
      aneis(g, AN, t);
      /* a espiral sai do rosto do antigo e voa em arco até o novo */
      if (tAc != null && t < tHit) {
        const s = t - tAc;
        if (t < tV0) { const k = 1 - ease(clamp(s / 120)) * 0.5; espiral(g, F0.x, F0.y, 30 * e0 * k, t / 50, CREME, ROXO, 3.5, 3 * e0); }
        else {
          const u = clamp((t - tV0) / V), ue = ease(u), D = voo(ue);
          if (!ondas.ult || t - ondas.ult > 40) { ondas.ult = t; ondas.push({ t0: t, x: D.x, y: D.y }); }
          fio(g, Q.G, D, t, 1, 5 * Q.eb, 0.05);
          for (let i = ondas.length - 1; i >= 0; i--) { const o = ondas[i], q = (t - o.t0) / 320; if (q >= 1) { ondas.splice(i, 1); continue; } g.save(); g.globalAlpha = 1 - q; g.beginPath(); g.arc(o.x, o.y, (10 + 30 * q) * Q.eb, 0, PI2); g.lineWidth = 5 * Q.eb; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = 2.6 * Q.eb; g.strokeStyle = arco(t, i); g.stroke(); g.restore(); }
          espiral(g, D.x, D.y, lerp(18, 30, u) * Q.eb, t / 40, CREME, ROXO, 3.5, 3 * Q.eb);
        }
        if (s < 700) { const tam = clamp(34 * e0, 24, 52); g.globalAlpha = 1 - ease(clamp((s - 480) / 220)); textoM(g, '!?', C0.x + r0.width * 0.3, r0.top + r0.height * 0.05, tam * pop(s / 150), 0.15, '#ffffff', '#ffe27a', ROSA); g.globalAlpha = 1; }
      }
      if (tBoom != null) {
        const s = t - tBoom;
        fio(g, Q.G, Q.F, t, (1 - ease(clamp((t - (FIM - 600)) / 400))) * 0.9, 4 * Q.eb, 0.1);
        if (s < 240) { const k = s < 70 ? lerp(0.3, 1.1, s / 70) : lerp(1.1, 0.9, (s - 70) / 170); g.save(); g.fillStyle = '#ffe27a'; estrelaDentada(g, Q.F.x, Q.F.y, 110 * Q.ea * k, 12, 0.2 + s / 400, 35, 0.4); g.lineJoin = 'round'; g.lineWidth = 6 * Q.ea; g.strokeStyle = TINTA; g.stroke(); g.fill(); g.restore(); }
        espiralGigante(g, Q.F.x, Q.F.y, s, R, 1);
      }
      passoPt(PT, dt); desenharPt(g, PT);
      if (tCar != null) carimbar(g, P, Q.CA.x, Q.ra.bottom + 16 * Q.ea, t - tCar - 100, 'HIPNOTIZADO!', clamp(32 * Q.ea, 22, 50));
    }
    function limpar() { devolve(sB); devolve(sA); devolve(s0); }
    return rodar(FIM, ev, desenhar, limpar, calmo, op);
  }

  /* DANO FIXO: a cada turno do Barn, a mente do hipnotizado é esmagada */
  function dano(barn, alvo, op, calmo) {
    const Q = preparo(barn, alvo, op), som = sonoriza(op), tC = 460, FIM = tC + 1080;
    const sB = guarda(barn), sA = guarda(alvo), fB = filtroBase(barn), fA = filtroBase(alvo);
    const PT = [], AN = [];
    let tCr = null, numDano = null;
    const extra = (g, tinta) => { g.fillStyle = tinta; estrelaDentada(g, Q.F.x, Q.F.y, 120 * Q.ea, 14, 0.1, 9, 0.38); g.fill(); };
    const ev = [
      { t: 0, fn: function () { som('converge'); } },
      { t: tC, fn: function (P) {
        tCr = P.t; som('crush'); P.hit(90); P.impacto([['neg', 42], ['inv', 30]], Q.F.x, Q.F.y, extra); P.tremor = 9;
        AN.push({ t0: P.t, x: Q.F.x, y: Q.F.y, r0: 16 * Q.ea, r1: 170 * Q.ea, cor: '#ffb8dc', w: 6 * Q.ea, dur: 460 });
        for (let i = 0; i < 12; i++) { const a = rnd(0, PI2), v = rnd(220, 560) * Q.ea; pt(PT, { f: i % 2 ? 'caco' : 'faisca', x: Q.F.x, y: Q.F.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, ay: 800, atr: 1.4, s: rnd(6, 11) * Q.ea, rot: rnd(0, 6), vr: rnd(-12, 12), life: rnd(500, 800), cor: [ROXO, '#ffb8dc', CREME][i % 3] }); }
        if (op.dano != null) numDano = { t0: P.t + 60, txt: '−' + op.dano };
        if (op.onImpacto) { try { op.onImpacto(); } catch (e) { console.error(e); } }
      } }
    ];
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, c = clamp(t / tC), sai = 1 - ease(clamp((t - (FIM - 360)) / 360));
      P.psico = (tCr != null ? forma(t - tCr, 40, 420) : 0.2 * c) * (calmo ? 0.3 : 1);
      const gl = ease(c) * (tCr != null ? 1 - ease(clamp((t - tCr) / 400)) : 1);
      barn.style.filter = fB + 'drop-shadow(0 0 ' + (20 * gl).toFixed(1) + 'px rgba(255,110,200,' + (0.95 * gl).toFixed(2) + '))';
      barn.style.translate = (Q.ux * 6 * Q.eb * gl).toFixed(1) + 'px ' + (Q.uy * 6 * Q.eb * gl).toFixed(1) + 'px';
      if (tCr != null) {
        const s = t - tCr, kb = forma(s, 20, 220), inv = s < 80 && !calmo, fl = forma(s, 8, 160);
        alvo.style.translate = (Q.ux * 16 * Q.ea * kb + (calmo ? 0 : rnd(-3, 3) * fl)).toFixed(1) + 'px ' + (Q.uy * 16 * Q.ea * kb).toFixed(1) + 'px';
        alvo.style.scale = String(1 - 0.05 * kb);
        alvo.style.filter = fA + (inv ? 'invert(1) hue-rotate(180deg)' : 'brightness(' + (1 + 0.8 * fl).toFixed(2) + ') hue-rotate(' + (calmo ? 0 : Math.sin(s / 90) * 60 * Math.exp(-s / 600)).toFixed(1) + 'deg)');
      } else alvo.style.filter = fA + 'brightness(' + (1 + 0.25 * c).toFixed(2) + ')';
      escurecer(g, P.W, P.H, 0.5 * ease(clamp(t / 200)) * sai, [{ x: Q.CB.x, y: Q.CB.y, rx: Q.rb.width * 0.95, ry: Q.rb.height * 0.82 }, { x: Q.CA.x, y: Q.CA.y, rx: Q.ra.width * 0.95, ry: Q.ra.height * 0.82 }]);
      vinheta(g, P.W, P.H, (0.3 * c + (tCr != null ? 0.8 * forma(t - tCr, 30, 400) : 0)) * sai, '140,40,220');
      kira(g, Q.G.x, Q.G.y, (14 + 18 * c) * Q.eb, 0.4 + 0.6 * gl, t / 200);
      fio(g, Q.G, Q.F, t * (tCr == null ? 3 : 1), (tCr == null ? c : 1 - ease(clamp((t - tCr) / 500))) * 0.95, (3 + 3 * c) * Q.eb, 0.06);
      if (t < tC) {   // anéis se fechando no alvo (a mente sendo apertada)
        for (let k = 0; k < 4; k++) { const u = ((t / tC) * 1.4 + k / 4) % 1, r = lerp(240, 10, easeIn(u)) * Q.ea; anelT(g, Q.F.x, Q.F.y, r, arco(t, k), (2 + 5 * u) * Q.ea); }
        isolado(g, 0.5 + 0.5 * c, Q.F.x, Q.F.y, 40 * Q.ea, 40 * Q.ea, function (cx) { espiral(cx, Q.F.x, Q.F.y, (16 + 20 * c) * Q.ea, t / (60 - 40 * c), CREME, ROXO, 3.5, 3 * Q.ea); });
      }
      aneis(g, AN, t);
      if (tCr != null) {
        const s = t - tCr;
        if (s < 240) { const k = s < 60 ? lerp(0.3, 1.15, s / 60) : lerp(1.15, 0.85, (s - 60) / 180); g.save(); g.fillStyle = '#ffb8dc'; estrelaDentada(g, Q.F.x, Q.F.y, 110 * Q.ea * k, 14, s / 300, 41, 0.38); g.lineJoin = 'round'; g.lineWidth = 6 * Q.ea; g.strokeStyle = TINTA; g.stroke(); g.fill(); g.fillStyle = '#fff'; estrelaDentada(g, Q.F.x, Q.F.y, 55 * Q.ea * k, 9, 0.4, 42, 0.45); g.fill(); g.restore(); }
        if (s < 820) { const tam = clamp(50 * Q.ea, 32, 78), a3 = 1 - ease(clamp((s - 560) / 260)), qx = -Q.uy, qy = Q.ux, sg = qy > 0 ? -1 : 1; g.globalAlpha = a3; textoM(g, 'ZWOOM!', clamp(Q.F.x + qx * sg * 80 * Q.ea, 120, P.W - 120), Math.max(tam, Q.ra.top + tam * 0.1), tam * Math.max(0.2, pop(s / 150)), -0.1 * Q.lado, '#ffffff', '#ffb8dc', ROXO); g.globalAlpha = 1; }
      }
      passoPt(PT, dt); desenharPt(g, PT);
      if (numDano) { const s = (t - numDano.t0) / 950; if (s > 0 && s < 1) { g.globalAlpha = s < 0.7 ? 1 : 1 - (s - 0.7) / 0.3; textoM(g, numDano.txt, clamp(Q.F.x + Q.ra.width * 0.35, 80, P.W - 80), Q.F.y - Q.ra.height * 0.05 - 54 * Q.ea * easeOut(s), clamp(56 * Q.ea, 34, 84) * Math.max(0.3, pop(s * 4)), 0.08, '#ffffff', '#ffb8dc', ROXO); g.globalAlpha = 1; } }
    }
    function limpar() { devolve(sB); devolve(sA); }
    return rodar(FIM, ev, desenhar, limpar, calmo, op);
  }

  /* LIBERTAR: o alvo acorda (a espiral se quebra e as estrelinhas fogem) */
  function libertar(alvo, op, calmo) {
    const E = estados.get(alvo), ra = alvo.getBoundingClientRect(), F = pontoArte(alvo, op.rosto || (E && E.rosto) || ROSTO), ea = escDe(ra), som = sonoriza(op), FIM = 950;
    const sA = guarda(alvo), fA = filtroBase(alvo), PT = [];
    let tAc = null;
    const ev = [{ t: 60, fn: function (P) {
      tAc = P.t; som('acorda'); tirarEstado(alvo); if (op.barn) { tirarEstado(op.barn); if (vinculo.get(op.barn) === alvo) vinculo.delete(op.barn); } else if (E && E.barn && vinculo.get(E.barn) === alvo) { vinculo.delete(E.barn); tirarEstado(E.barn); }
      P.tremor = Math.max(P.tremor, 4);
      for (let i = 0; i < 14; i++) { const a = rnd(0, PI2), v = rnd(160, 460) * ea; pt(PT, { f: i % 2 ? 'caco' : 'estrela', x: F.x, y: F.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, ay: 750, atr: 1.4, s: rnd(7, 12) * ea, rot: rnd(0, 6), vr: rnd(-10, 10), life: rnd(600, 880), cor: [ROXO, '#ffb8dc', CREME, '#ffe27a'][i % 4] }); }
    } }];
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt;
      if (tAc != null) {
        const s = t - tAc, j = forma(s, 15, 200);
        alvo.style.translate = '0px ' + (-18 * ea * j).toFixed(1) + 'px'; alvo.style.rotate = (calmo ? 0 : Math.sin(s / 30) * 4 * j).toFixed(2) + 'deg'; alvo.style.filter = fA + 'brightness(' + (1 + 0.6 * j).toFixed(2) + ')';
        if (s < 140) espiral(g, F.x, F.y, 34 * ea * (1 + s / 140), t / 40, CREME, ROXO, 3.5, 3 * ea);
        if (s < 760) { const tam = clamp(38 * ea, 26, 58); g.globalAlpha = 1 - ease(clamp((s - 520) / 240)); textoM(g, '!?', clamp(F.x + ra.width * 0.2, 40, P.W - 40), ra.top + ra.height * 0.06, tam * pop(s / 150), 0.15, '#ffffff', '#ffe27a', ROSA); g.globalAlpha = 1; }
      }
      passoPt(PT, dt); desenharPt(g, PT);
    }
    function limpar() { devolve(sA); }
    return rodar(FIM, ev, desenhar, limpar, calmo, op);
  }

  /* ═════════ API ═════════ */
  function opcoes(op) { return Object.assign({ som: true, volume: 0.8, titulo: true, cutin: true }, op); }
  const calmoDe = op => op.calmo != null ? !!op.calmo : calmoSistema;
  const fimDe = op => function () { if (op.onFim) { try { op.onFim(); } catch (e) { console.error(e); } } };
  Efeitos.hipnose = function (barn, alvo, op) {
    op = opcoes(op);
    const atual = vinculo.get(barn);
    if (atual && atual !== alvo && atual.isConnected && estados.has(atual)) return trocar(barn, atual, alvo, op, calmoDe(op)).then(fimDe(op));
    return inicio(barn, alvo, op, calmoDe(op)).then(fimDe(op));
  };
  Efeitos.hipnose.trocar = function (barn, antigo, novo, op) { op = opcoes(op); return trocar(barn, antigo, novo, op, calmoDe(op)).then(fimDe(op)); };
  Efeitos.hipnose.dano = Efeitos.hipnose.tick = function (barn, alvo, op) { op = opcoes(op); alvo = alvo || vinculo.get(barn); if (!alvo) return Promise.resolve(); return dano(barn, alvo, op, calmoDe(op)).then(fimDe(op)); };
  Efeitos.hipnose.libertar = function (alvo, op) { op = opcoes(op); return libertar(alvo, op, calmoDe(op)).then(fimDe(op)); };
  Efeitos.hipnose.alvo = function (barn) { const a = vinculo.get(barn); return a && estados.has(a) && !estados.get(a).saindo ? a : null; };
  Efeitos.hipnose.hipnotizado = function (carta) { const E = estados.get(carta); return !!(E && E.tipo === 'alvo' && !E.saindo); };
  Efeitos.hipnose.remover = function (carta) {
    const E = estados.get(carta);
    if (E && E.tipo === 'barn') { const a = vinculo.get(carta); if (a) tirarEstado(a, true); vinculo.delete(carta); }
    if (E && E.tipo === 'alvo' && E.barn && vinculo.get(E.barn) === carta) { vinculo.delete(E.barn); tirarEstado(E.barn, true); }
    tirarEstado(carta, true);
  };
})(window);
