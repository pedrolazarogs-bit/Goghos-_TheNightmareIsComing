/* Integrado à arena GOGHOS (v0.67.0): cancelamento e pausa da arena no motor de cena e posições pela moldura real da carta (GoghosCardShape). */
/*!
 * Efeitos do DAZTIRRY (JS puro, sem áudio externo, tudo desenhado em canvas e sintetizado com Web Audio)
 *   Espeto do Medo ... Efeitos.espetoDoMedo(cartaDaztirry, cartaAlvo, opções)   ataque "Skewer of fear" (150)
 *   Adrenalina Oni ... Efeitos.adrenalinaOni(cartaDaztirry, opções)             passiva: ao ser derrotado fica imortal por 3 turnos e causa +30
 *
 *   const res = await Efeitos.espetoDoMedo(daztirry, inimigo, { dano: 150, onImpacto: (x) => aplicarDano(x.dano) });
 *   // res = { dano }          com a Adrenalina ativa:  { oni: true }  (dano padrão 180, fogo e laranja no lugar do vermelho)
 *
 *   const r = await Efeitos.adrenalinaOni(daztirry, { turnos: 3, bonus: 30 });
 *   // r = { turnos, bonus, aura }   a aura continua acesa na carta durante a imortalidade:
 *   r.aura.turno(2);      // um turno passou: restam 2 (uma gema se quebra)       r.aura.turno(0) encerra a imortalidade
 *   r.aura.bloquear();    // tentaram eliminá-lo e não conseguiram (IMORTAL!)      r.aura.parar() remove tudo na hora
 *   Efeitos.adrenalinaOni.aura(carta, { turnos: 3 })   // só a aura, sem a cena (ex.: restaurar um jogo salvo)
 *
 *   Morte (vira pó e o vento leva): acontece sozinha quando a aura chega a turno(0); `await r.aura.fim` espera até acabar e devolve { restaurar }.
 *   Também dá para chamar direto:  const m = await Efeitos.morteDoDaztirry(carta, { vento: 'direita' });   // 'esquerda' | 'direita' | ângulo em rad
 *   A carta fica escondida depois (visibility:hidden); m.restaurar() traz de volta.  { manter: false } já devolve a carta no fim.
 *   Para virar pó, a carta precisa ter a arte em <img> (como a do Daztirry). Use { morte: false } na habilidade para desligar a morte automática.
 *
 * Opções (ataque): dano (150, só o número exibido; o cálculo real é do seu jogo) · oni (false) · titulo (true: faixa "ESPETO DO MEDO")
 *   onImpacto({dano}) quando o espeto acerta · onFim() · som (true) · volume (0.8) · calmo (segue prefers-reduced-motion)
 * Opções (habilidade): turnos (3) · bonus (30) · aura (true) · titulo (true) · onDespertar({turnos, bonus}) na explosão · onFim() · som · volume · calmo
 *
 * Use com <script src="daztirry-efeitos.js"></script> (ou cole no seu código). Compartilha o namespace `Efeitos` com o script do Sam.
 * O espeto aponta sozinho para o alvo (esquerda, direita, cima ou baixo). Com a Adrenalina ativa, use { oni: true } no ataque.
 * As cartas usam as propriedades CSS translate/scale/rotate/filter durante o efeito (como no Sam) e voltam ao normal no fim.
 * O som só toca depois de um toque/clique do jogador (regra dos navegadores).
 *
 * Versão 3 (mesma API): câmera lenta e mundo em preto e branco no golpe (só o vermelho fica), o espeto atravessa a carta e sai do outro lado,
 *   o alvo perde a cor, sua frio e ouve "ZAWA"; na Adrenalina, monitor cardíaco que volta a bater, faixas de cinema, coluna de fogo e chifres de fogo
 *   que continuam na aura (aura.turno(n) mostra quantos turnos faltam, aura.bloquear() racha a barreira e ela se fecha);
 *   na morte, a borda que se desfaz fica em brasa e os olhos são a última coisa a sumir, levados pelo vento como duas brasas.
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
  const pop = u => { const c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };   // entra com um leve exagero
  const sr = seed => { let s = (seed | 0) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; }; };   // aleatório repetível
  const OLHOS = [[0.493, 0.357], [0.674, 0.351]];   // posição dos olhos na arte da carta (fração da largura/altura)

  /* ---------------- DESENHO ---------------- */
  function texto(g, s, x, y, tam, rot, fill, stroke, sk) {
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.transform(1, 0, sk || 0, 1, 0, 0);
    g.font = '900 ' + tam + 'px "Arial Black",Impact,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.miterLimit = 2;
    g.lineWidth = tam * 0.2; g.strokeStyle = stroke; g.strokeText(s, 0, 0); g.fillStyle = fill; g.fillText(s, 0, 0); g.restore();
  }
  function faisca(g, x, y, r, cor) {   // brilho de 4 pontas
    const k = r * 0.14; g.save(); g.fillStyle = cor; g.beginPath(); g.moveTo(x, y - r);
    g.quadraticCurveTo(x + k, y - k, x + r, y); g.quadraticCurveTo(x + k, y + k, x, y + r); g.quadraticCurveTo(x - k, y + k, x - r, y); g.quadraticCurveTo(x - k, y - k, x, y - r);
    g.fill(); g.restore();
  }
  function gema(g, x, y, r, rot, alfa, brilho) {   // cristal vermelho (as gemas do peito e as que flutuam ao redor dele)
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.globalAlpha = alfa == null ? 1 : alfa;
    if (brilho) { g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(0, 0, 0, 0, 0, r * 3.4); gr.addColorStop(0, 'rgba(255,60,90,' + (0.55 * brilho).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,60,90,0)'); g.fillStyle = gr; g.fillRect(-r * 3.4, -r * 3.4, r * 6.8, r * 6.8); g.globalCompositeOperation = 'source-over'; }
    g.lineJoin = 'round'; g.lineWidth = Math.max(1.5, r * 0.24); g.strokeStyle = '#2a0a14';
    g.beginPath(); g.moveTo(0, -r * 1.4); g.lineTo(r * 0.8, -r * 0.1); g.lineTo(0, r * 1.4); g.lineTo(-r * 0.8, -r * 0.1); g.closePath();
    const gr2 = g.createLinearGradient(-r, -r, r, r); gr2.addColorStop(0, '#ff7088'); gr2.addColorStop(0.5, '#e0203f'); gr2.addColorStop(1, '#8f0f2a'); g.fillStyle = gr2; g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,175,190,.55)'; g.beginPath(); g.moveTo(0, -r * 1.02); g.lineTo(r * 0.46, -r * 0.1); g.lineTo(0, r * 0.2); g.lineTo(-r * 0.42, -r * 0.14); g.closePath(); g.fill();
    faisca(g, -r * 0.28, -r * 0.5, r * 0.6, '#fff'); g.restore();
  }
  function olhoFurioso(g, x, y, w, h, ab, pulso, lado, sem) {   // olho vermelho rachado de pupila laranja (como o do Daztirry)
    if (ab < 0.03) return;
    const R = sr(sem || 7), hh = h * ab;
    g.save(); g.translate(x, y); g.scale(lado, 1);
    g.globalCompositeOperation = 'lighter';
    let gr = g.createRadialGradient(0, 0, 0, 0, 0, w * 1.15); gr.addColorStop(0, 'rgba(255,50,70,' + (0.35 + 0.4 * pulso).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,50,70,0)');
    g.fillStyle = gr; g.fillRect(-w * 1.2, -w * 1.2, w * 2.4, w * 2.4);
    g.globalCompositeOperation = 'source-over'; g.lineJoin = 'round';
    const caminho = () => { g.beginPath(); g.moveTo(-w / 2, -hh * 0.05); g.quadraticCurveTo(-w * 0.12, -hh * 1.05, w / 2, hh * 0.32); g.quadraticCurveTo(w * 0.04, hh * 0.9, -w / 2, -hh * 0.05); g.closePath(); };
    g.save(); caminho(); g.clip();
    gr = g.createRadialGradient(w * 0.05, 0, 0, w * 0.05, 0, w * 0.62); gr.addColorStop(0, '#ff5a4a'); gr.addColorStop(0.6, '#d6203c'); gr.addColorStop(1, '#6b0a1e');
    g.fillStyle = gr; g.fillRect(-w, -h * 1.2, w * 2, h * 2.4);
    g.strokeStyle = 'rgba(50,0,12,.8)'; g.lineWidth = Math.max(1, w * 0.02); g.lineCap = 'round';
    for (let i = 0; i < 12; i++) {   // veias
      const a = R() * PI2, r0 = w * (0.26 + R() * 0.14), r1 = w * (0.5 + R() * 0.2), ax = w * 0.05;
      g.beginPath(); g.moveTo(ax + Math.cos(a) * r0, Math.sin(a) * r0 * 0.7);
      g.quadraticCurveTo(ax + Math.cos(a + 0.35) * (r0 + r1) / 2, Math.sin(a + 0.35) * (r0 + r1) / 2 * 0.7, ax + Math.cos(a + 0.1) * r1, Math.sin(a + 0.1) * r1 * 0.7); g.stroke();
    }
    g.fillStyle = '#ff9d1c'; g.beginPath(); g.ellipse(w * 0.05, hh * 0.04, w * 0.14, hh * 0.46, 0, 0, PI2); g.fill();
    g.fillStyle = '#1a0408'; g.beginPath(); g.ellipse(w * 0.05, hh * 0.04, w * 0.035, hh * 0.38, 0, 0, PI2); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, -hh * 0.2, w * 0.03, hh * 0.1, 0, 0, PI2); g.fill();
    g.restore();
    caminho(); g.lineWidth = Math.max(2, w * 0.07); g.strokeStyle = '#0d0407'; g.stroke();
    g.restore();
  }
  function estrelaOni(g, x, y, R, rot, alfa, brilho) {   // o ícone da Adrenalina Oni: estrela creme com olhos amarelos furiosos
    g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = alfa; g.lineJoin = 'round'; g.lineCap = 'round';
    const star = (r, ri) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? ri : r; i ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); };
    if (brilho) { g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(0, 0, R * 0.3, 0, 0, R * 2.2); gr.addColorStop(0, 'rgba(255,150,50,' + (0.6 * brilho).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,60,40,0)'); g.fillStyle = gr; g.fillRect(-R * 2.2, -R * 2.2, R * 4.4, R * 4.4); g.globalCompositeOperation = 'source-over'; }
    star(R, R * 0.58); g.lineWidth = R * 0.2; g.strokeStyle = '#e8b894'; g.stroke(); g.fillStyle = '#f5dfa8'; g.fill();
    star(R * 0.8, R * 0.46); g.fillStyle = '#2a2433'; g.fill();
    for (const s of [-1, 1]) {
      g.save(); g.translate(s * R * 0.27, R * 0.1); g.rotate(-s * 0.5);
      g.fillStyle = '#f7d56a'; g.beginPath(); g.ellipse(0, 0, R * 0.22, R * 0.13, 0, 0, PI2); g.fill();
      g.strokeStyle = '#6b3a1a'; g.lineWidth = R * 0.03; g.beginPath(); g.moveTo(-R * 0.1, -R * 0.05); g.lineTo(R * 0.02, R * 0.04); g.moveTo(R * 0.04, -R * 0.07); g.lineTo(R * 0.12, 0); g.stroke();
      g.fillStyle = '#2a2433'; g.beginPath(); g.ellipse(-s * R * 0.02, 0, R * 0.05, R * 0.1, 0, 0, PI2); g.fill(); g.restore();
    }
    g.strokeStyle = '#f5dfa8'; g.lineWidth = R * 0.045;
    g.beginPath(); g.arc(R * 0.06, -R * 0.22, R * 0.1, 3.5, 5.2); g.stroke(); g.beginPath(); g.arc(R * 0.06, -R * 0.22, R * 0.1, 0.3, 2.0); g.stroke();   // marcas de raiva
    g.restore();
  }
  function desenhaEspeto(g, x, y, ang, len, w, alfa, oni) {   // o espeto: lâmina cinza, guarda em chifres de creme e uma gema vermelha no cabo (a ponta fica em x,y)
    if (alfa <= 0.01 || w <= 0.5) return;
    g.save(); g.translate(x, y); g.rotate(ang); g.globalAlpha = alfa; g.lineJoin = 'round';
    g.globalCompositeOperation = 'lighter';
    let gr = g.createLinearGradient(-len * 1.7, 0, 0, 0); gr.addColorStop(0, oni ? 'rgba(255,130,20,0)' : 'rgba(255,40,70,0)'); gr.addColorStop(1, oni ? 'rgba(255,160,40,.55)' : 'rgba(255,40,70,.5)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, -w * 0.5); g.lineTo(-len * 1.7, -w * 1.5); g.lineTo(-len * 1.7, w * 1.5); g.lineTo(0, w * 0.5); g.closePath(); g.fill();
    g.globalCompositeOperation = 'source-over';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(-len * 0.16, -w * 0.5); g.lineTo(-len * 0.72, -w * 0.36); g.lineTo(-len * 0.72, w * 0.36); g.lineTo(-len * 0.16, w * 0.5); g.closePath();
    gr = g.createLinearGradient(0, -w * 0.5, 0, w * 0.5); gr.addColorStop(0, '#d9d4e4'); gr.addColorStop(0.46, '#8d8a99'); gr.addColorStop(0.54, '#4a4356'); gr.addColorStop(1, '#2a2333');
    g.fillStyle = gr; g.fill(); g.lineWidth = w * 0.13; g.strokeStyle = '#0d0710'; g.stroke();
    g.strokeStyle = oni ? '#ffb02e' : '#ff3550'; g.lineWidth = w * 0.1; g.lineCap = 'round'; g.beginPath(); g.moveTo(-len * 0.07, 0); g.lineTo(-len * 0.7, 0); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = w * 0.05; g.beginPath(); g.moveTo(-len * 0.14, -w * 0.3); g.lineTo(-len * 0.6, -w * 0.24); g.stroke();
    g.fillStyle = '#f5dfa8'; g.strokeStyle = '#0d0710'; g.lineWidth = w * 0.1;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(-len * 0.72, s * w * 0.15); g.quadraticCurveTo(-len * 0.66, s * w * 1.0, -len * 0.82, s * w * 1.05); g.quadraticCurveTo(-len * 0.75, s * w * 0.55, -len * 0.8, s * w * 0.2); g.closePath(); g.fill(); g.stroke(); }
    g.fillStyle = '#2a2333'; g.beginPath(); g.rect(-len * 1.0, -w * 0.15, len * 0.2, w * 0.3); g.fill(); g.stroke();
    gema(g, -len * 1.03, 0, w * 0.3, Math.PI / 2, 1, 1);
    g.restore();
  }
  // Arena GOGHOS: caixa da moldura pintada da carta (sem a faixa de vida), no formato de getBoundingClientRect.
  function caixa(el) {
    const f = global.GoghosCardShape && global.GoghosCardShape.bounds(el);
    if (!f) return el.getBoundingClientRect();
    return { left: f.x, top: f.y, width: f.w, height: f.h, right: f.x + f.w, bottom: f.y + f.h, x: f.x, y: f.y };
  }
  function hexCarta(g, cx, cy, w, h, k, junta) {   // contorno da carta (para recortar rachaduras e desenhar a barreira); junta = soma ao caminho atual
    if (global.GoghosCardShape) {   // arena: contorno real da moldura; w × h é a caixa da moldura
      const P0 = global.GoghosCardShape.POLY, kk = k || 1;
      if (!junta) g.beginPath();
      P0.forEach(function (p, i) { const x = cx + (p[0] - 0.5) * w * kk, y = cy + (p[1] - 0.5) * h * kk; i ? g.lineTo(x, y) : g.moveTo(x, y); });
      g.closePath(); return;
    }
    const hx = w * 0.485 * k, hy = h * 0.5 * k;
    if (!junta) g.beginPath(); g.moveTo(cx, cy - hy); g.lineTo(cx + hx, cy - hy * 0.8); g.lineTo(cx + hx, cy + hy * 0.8); g.lineTo(cx, cy + hy); g.lineTo(cx - hx, cy + hy * 0.8); g.lineTo(cx - hx, cy - hy * 0.8); g.closePath();
  }
  function escudo(g, cx, cy, w, h, a, cor, t, k) {   // barreira de imortalidade
    if (a <= 0.01) return;
    k = k || 1; g.save(); g.globalAlpha = clamp(a); g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round';
    hexCarta(g, cx, cy, w * 1.06, h * 1.04, k);
    const gr = g.createRadialGradient(cx, cy, h * 0.25, cx, cy, h * 0.62 * k); gr.addColorStop(0, 'rgba(255,90,40,0)'); gr.addColorStop(1, 'rgba(255,130,50,.42)'); g.fillStyle = gr; g.fill();
    g.strokeStyle = cor; g.lineWidth = 3; g.stroke();
    hexCarta(g, cx, cy, w * 1.06, h * 1.04, k * 0.94); g.lineWidth = 1.2; g.globalAlpha = clamp(a) * 0.5; g.stroke();
    g.save(); g.globalAlpha = clamp(a); hexCarta(g, cx, cy, w * 1.06, h * 1.04, k); g.clip();
    const bx = lerp(-w * 0.9, w * 0.9, (t / 1500) % 1), lg = g.createLinearGradient(cx + bx - w * 0.25, cy - h * 0.5, cx + bx + w * 0.25, cy + h * 0.5);
    lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,225,170,.5)'); lg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = lg; g.fillRect(cx - w, cy - h, w * 2, h * 2);
    g.restore(); g.restore();
  }
  function linhasVel(g, fx, fy, W, H, n, r0, cor, seed, esp) {   // linhas de velocidade de mangá convergindo para (fx,fy)
    const R = sr(seed), rmax = Math.hypot(W, H) * 1.1; g.fillStyle = cor;
    for (let i = 0; i < n; i++) {
      const a = R() * PI2, w = (0.004 + R() * 0.012) * (esp || 1), ri = r0 * (0.8 + R() * 0.9);
      g.beginPath(); g.moveTo(fx + Math.cos(a) * ri, fy + Math.sin(a) * ri); g.lineTo(fx + Math.cos(a - w) * rmax, fy + Math.sin(a - w) * rmax); g.lineTo(fx + Math.cos(a + w) * rmax, fy + Math.sin(a + w) * rmax); g.closePath(); g.fill();
    }
  }
  function estrelaImpacto(g, x, y, R, n, rot, seed) {   // estrela dentada de impacto (só monta o caminho)
    const r = sr(seed); g.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, rr = i % 2 ? R * 0.34 : R * (0.75 + r() * 0.5); i ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath();
  }
  function gerarRachaduras(x, y, R, n, seed) {   // rachaduras ramificadas: lista de linhas quebradas
    const r = sr(seed), L = [];
    function ramo(px, py, ang, len, prof) {
      const pts = [[px, py]], seg = Math.max(3, (len / 14) | 0); let a = ang, p = [px, py];
      for (let i = 0; i < seg; i++) {
        a += (r() - 0.5) * 0.9; const l = len / seg * (0.7 + r() * 0.6); p = [p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l]; pts.push(p);
        if (prof < 2 && r() < 0.3) ramo(p[0], p[1], a + (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.7), len * 0.45 * (0.6 + r() * 0.5), prof + 1);
      }
      L.push(pts);
    }
    for (let i = 0; i < n; i++) ramo(x, y, i / n * PI2 + r() * 0.5, R * (0.6 + r() * 0.6), 0);
    return L;
  }
  function desenharRachaduras(g, L, u, esp, c1, c2) {   // u = quanto das rachaduras já abriu (0..1)
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {
      g.strokeStyle = pass ? c2 : c1; g.lineWidth = pass ? esp : esp * 2.6;
      g.beginPath();
      for (const pts of L) {
        const m = (pts.length - 1) * clamp(u), k = Math.floor(m); g.moveTo(pts[0][0], pts[0][1]);
        for (let j = 1; j <= k && j < pts.length; j++) g.lineTo(pts[j][0], pts[j][1]);
        if (k < pts.length - 1) { const f = m - k; g.lineTo(lerp(pts[k][0], pts[k + 1][0], f), lerp(pts[k][1], pts[k + 1][1], f)); }
      }
      g.stroke();
    }
    g.restore();
  }
  function escurecer(g, W, H, a, buracos) {   // escurece a tela deixando "holofotes" sobre as cartas
    if (a <= 0.01) return;
    g.save(); g.globalAlpha = a; g.fillStyle = '#08030d'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1;
    for (const b of buracos) {
      g.save(); g.translate(b.x, b.y); g.scale(b.rx, b.ry);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.72, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore();
    }
    g.restore();
  }
  function vinheta(g, W, H, cx, cy, rin, rout, cor, a) {   // bordas coloridas ("cor" = 'r,g,b')
    if (a <= 0.01) return;
    const gr = g.createRadialGradient(cx, cy, rin, cx, cy, rout); gr.addColorStop(0, 'rgba(' + cor + ',0)'); gr.addColorStop(1, 'rgba(' + cor + ',' + a.toFixed(3) + ')');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  function faixa(g, cx, cy, w, h, titulo, sub, u, sai) {   // faixa de título estilo anime (creme + roxo, como os rótulos da carta)
    const e = easeOut(clamp(u)), o = ease(clamp(sai || 0));
    if (e <= 0.01 || o >= 0.99) return;
    g.save(); g.translate(cx + (1 - e) * w * 1.1 - o * w * 1.1, cy); g.rotate(-0.07); g.lineJoin = 'round';
    const seta = () => { g.beginPath(); g.moveTo(-w / 2, -h / 2); g.lineTo(w / 2 - h * 0.45, -h / 2); g.lineTo(w / 2, 0); g.lineTo(w / 2 - h * 0.45, h / 2); g.lineTo(-w / 2, h / 2); g.closePath(); };
    g.save(); g.translate(h * 0.1, h * 0.12); seta(); g.fillStyle = '#3a3342'; g.fill(); g.restore();
    seta(); g.fillStyle = '#f5dfa8'; g.fill(); g.lineWidth = h * 0.09; g.strokeStyle = '#e8b894'; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = h * (sub ? 0.5 : 0.6); g.font = '900 ' + fs + 'px "Arial Black",Impact,sans-serif';
    const mw = w - h * 1.1; while (g.measureText(titulo).width > mw && fs > 8) { fs *= 0.94; g.font = '900 ' + fs + 'px "Arial Black",Impact,sans-serif'; }
    g.fillStyle = '#3a3342'; g.fillText(titulo, -h * 0.12, sub ? -h * 0.1 : 0);
    if (sub) { g.font = '800 ' + (h * 0.22) + 'px "Arial Black",Impact,sans-serif'; g.fillStyle = '#7b5a86'; g.fillText(sub, -h * 0.12, h * 0.27); }
    g.restore();
  }
  function gota(g, x, y, s, a, rot) {   // gota de suor de anime (o alvo com medo)
    if (a <= 0.01 || s <= 0.5) return;
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.globalAlpha = clamp(a); g.lineJoin = 'round';
    g.beginPath(); g.moveTo(0, -s * 1.6); g.bezierCurveTo(s * 0.3, -s * 0.85, s, -s * 0.15, s, s * 0.35); g.arc(0, s * 0.35, s, 0, Math.PI); g.bezierCurveTo(-s, -s * 0.15, -s * 0.3, -s * 0.85, 0, -s * 1.6); g.closePath();
    const gr = g.createLinearGradient(0, -s * 1.6, 0, s * 1.35); gr.addColorStop(0, '#e4f6ff'); gr.addColorStop(1, '#5aaeff'); g.fillStyle = gr; g.fill();
    g.lineWidth = Math.max(1.2, s * 0.22); g.strokeStyle = '#13324f'; g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-s * 0.38, s * 0.2, s * 0.17, s * 0.32, 0.3, 0, PI2); g.fill();
    g.restore();
  }
  function barras(g, W, H, a) {   // faixas pretas de cinema (em cima e embaixo)
    if (a <= 0.01) return;
    const h = Math.min(H * 0.11, 70) * ease(clamp(a)); g.fillStyle = '#050208';
    g.fillRect(-40, -40, W + 80, h + 40); g.fillRect(-40, H - h, W + 80, h + 40);
  }
  function pontaChifre(c, s, a, t) {   // base, curva e ponta de um chifre de fogo (s = -1 esquerda, 1 direita)
    const bx = c.cx + s * c.w * 0.26, by = c.cy - c.h * 0.43, L = c.h * 0.3 * a, wob = Math.sin(t / 90 + s) * c.w * 0.014 + Math.sin(t / 37 + s * 2) * c.w * 0.007;
    return { bx: bx, by: by, qx: bx + s * c.w * 0.24 * a, qy: by - L * 0.3, x: bx + s * c.w * 0.12 * a + wob, y: by - L, bw: c.w * 0.075 * (0.55 + 0.45 * Math.min(1, a)) };
  }
  function chifres(g, c, a, t) {   // os chifres do Oni, feitos de fogo, saindo do topo da carta
    if (a <= 0.01) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round';
    for (const s of [-1, 1]) {
      const p = pontaChifre(c, s, a, t), fl = 0.85 + 0.15 * Math.sin(t / 45 + s * 3);
      for (let k = 0; k < 2; k++) {   // halo largo e núcleo
        const e = k ? 0.6 : 1.5, al = (k ? 0.95 : 0.35) * Math.min(1, a) * fl;
        const gr = g.createLinearGradient(p.bx, p.by, p.x, p.y);
        gr.addColorStop(0, 'rgba(255,245,215,' + al.toFixed(3) + ')'); gr.addColorStop(0.35, 'rgba(255,170,60,' + (al * 0.9).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,50,30,' + (al * 0.15).toFixed(3) + ')');
        g.fillStyle = gr; g.beginPath(); g.moveTo(p.bx - p.bw * e, p.by + 3);
        g.quadraticCurveTo(p.qx - p.bw * 0.7 * e, p.qy - p.bw * 0.3 * e, p.x, p.y);
        g.quadraticCurveTo(p.qx + p.bw * 0.7 * e, p.qy + p.bw * 0.5 * e, p.bx + p.bw * e, p.by + 3); g.closePath(); g.fill();
      }
    }
    g.restore();
  }
  function pilar(g, c, u, t) {   // coluna de fogo que sobe da carta no despertar (u = 0..1 da vida dela)
    if (u >= 1 || u < 0) return;
    const a = Math.pow(1 - u, 1.4), y0 = c.cy + c.h * 0.3, topo = -60, N = 22;
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 2; k++) {
      const wid = c.w * lerp(0.7, 0.36, easeOut(u)) * (k ? 0.4 : 1), al = a * (k ? 0.5 : 0.38);
      const gr = g.createLinearGradient(0, y0, 0, topo); gr.addColorStop(0, 'rgba(255,' + (k ? 235 : 150) + ',' + (k ? 190 : 60) + ',' + al.toFixed(3) + ')'); gr.addColorStop(0.35, 'rgba(255,120,40,' + (al * 0.8).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,50,30,0)');
      g.fillStyle = gr; g.beginPath();
      for (let i = 0; i <= N; i++) { const q = i / N, y = lerp(y0, topo, q), hw = wid * (1 - 0.4 * q) * (1 + 0.16 * Math.sin(y * 0.045 + t * 0.025 + k)); i ? g.lineTo(c.cx + hw, y) : g.moveTo(c.cx + hw, y); }
      for (let i = N; i >= 0; i--) { const q = i / N, y = lerp(y0, topo, q), hw = wid * (1 - 0.4 * q) * (1 + 0.16 * Math.sin(y * 0.05 - t * 0.03 + 2 + k)); g.lineTo(c.cx - hw, y); }
      g.closePath(); g.fill();
    }
    g.restore();
  }
  function olhosBrilho(g, c, ei, pulso, fecha) {   // os olhos vermelhos do Daztirry acesos sobre a arte (fecha = 0..1 piscando até sumir)
    const f = 1 - clamp(fecha || 0);
    if (ei <= 0.02 || f <= 0.02) return;
    g.save(); g.globalCompositeOperation = 'lighter';
    OLHOS.forEach(function (e, k) {
      const ex = c.cx + (e[0] - 0.5) * c.w, ey = c.cy + (e[1] - 0.5) * c.h, gr = g.createRadialGradient(ex, ey, 0, ex, ey, c.w * 0.2 * (0.8 + 0.5 * ei));
      gr.addColorStop(0, 'rgba(255,50,70,' + clamp(0.55 * ei * (0.4 + 0.6 * f)).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,50,70,0)'); g.fillStyle = gr; g.fillRect(ex - c.w * 0.3, ey - c.w * 0.3, c.w * 0.6, c.w * 0.6);
      g.fillStyle = 'rgba(255,95,75,' + clamp(0.55 * ei).toFixed(3) + ')'; g.beginPath(); g.ellipse(ex, ey, c.w * 0.085, c.w * 0.04 * f, k ? -0.3 : 0.3, 0, PI2); g.fill();
      if (ei > 1) { g.fillStyle = 'rgba(255,225,200,' + clamp((ei - 1) * 2.5).toFixed(3) + ')'; g.beginPath(); g.ellipse(ex, ey, c.w * 0.04, c.w * 0.016 * f, k ? -0.3 : 0.3, 0, PI2); g.fill(); }
      if (pulso > 0.3) faisca(g, ex, ey, c.w * 0.11 * pulso * f, '#fff');
    });
    g.restore();
  }

  /* ---------------- PARTÍCULAS ---------------- */
  function corFogo(u, a) { u = clamp(u); return 'rgba(255,' + Math.round(lerp(205, 35, Math.pow(u, 0.75))) + ',' + Math.round(lerp(80, 10, Math.min(1, u * 2))) + ',' + clamp(a).toFixed(3) + ')'; }
  function pt(L, o) { L.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, atr: 0, life: 600, age: 0, s: 6, fim: 0, rot: 0, vr: 0, cor: '#fff', f: 'ponto', add: true, a: 1, tx: null, ty: null, k: 0, len: 0.05 }, o)); }
  function passoPt(L, dt) {
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i]; p.age += dt * 1000;
      if (p.age >= p.life) { L.splice(i, 1); continue; }
      if (p.tx !== null) { const k = Math.min(1, p.k * dt); p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; }
      p.vx += p.ax * dt; p.vy += p.ay * dt; const d = Math.exp(-p.atr * dt); p.vx *= d; p.vy *= d;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    }
  }
  function desenharPt(g, L) {
    for (const p of L) {
      const u = p.age / p.life, s = Math.max(0.1, p.s * lerp(1, p.fim, u)), al = clamp(p.a * (1 - u));
      g.globalCompositeOperation = p.add ? 'lighter' : 'source-over';
      if (p.f === 'chama') { g.save(); g.translate(p.x, p.y); g.scale(0.8, 1.45); const gr = g.createRadialGradient(0, 0, 0, 0, 0, s); gr.addColorStop(0, corFogo(u * 0.5, al * 0.8)); gr.addColorStop(0.55, corFogo(u, al * 0.4)); gr.addColorStop(1, corFogo(u, 0)); g.fillStyle = gr; g.fillRect(-s, -s, s * 2, s * 2); g.restore(); }
      else if (p.f === 'fumaca') { g.fillStyle = p.cor.replace('A', (al * 0.55).toFixed(3)); g.beginPath(); g.arc(p.x, p.y, s, 0, PI2); g.fill(); }
      else if (p.f === 'risco') { g.globalAlpha = al; g.strokeStyle = p.cor; g.lineWidth = s; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * p.len, p.y - p.vy * p.len); g.stroke(); g.globalAlpha = 1; }
      else if (p.f === 'caco') {
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = al; g.fillStyle = p.cor; g.strokeStyle = '#2a0a14'; g.lineWidth = Math.max(1, s * 0.2); g.lineJoin = 'round';
        g.beginPath(); g.moveTo(0, -s * 1.3); g.lineTo(s * 0.6, 0); g.lineTo(0, s * 0.8); g.lineTo(-s * 0.6, 0); g.closePath(); g.fill(); if (p.add === false) g.stroke(); g.restore();
      }
      else if (p.f === 'gema') gema(g, p.x, p.y, s, p.rot, al, 0.5);
      else if (p.f === 'faisca') { g.globalAlpha = al; faisca(g, p.x, p.y, s, p.cor); g.globalAlpha = 1; }
      else { g.globalAlpha = al; g.fillStyle = p.cor; g.beginPath(); g.arc(p.x, p.y, s, 0, PI2); g.fill(); g.globalAlpha = 1; }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  function anel(A, x, y, vr, cor, lw, a, r0) { A.push({ x: x, y: y, r: r0 || 8, vr: vr, cor: cor, lw: lw, a: a == null ? 1 : a }); }
  function passoAneis(g, A, dt) {
    for (let i = A.length - 1; i >= 0; i--) {
      const r = A[i]; r.r += r.vr * dt; r.a -= dt * 2.4; if (r.a <= 0) { A.splice(i, 1); continue; }
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(r.a); g.strokeStyle = r.cor; g.lineWidth = r.lw * Math.max(0.3, r.a); g.beginPath(); g.arc(r.x, r.y, r.r, 0, PI2); g.stroke();
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  function chamas(L, c, taxa, dt, esc) {   // chamas subindo pelas bordas da carta
    let n = taxa * dt; n = Math.floor(n) + (Math.random() < n - Math.floor(n) ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const q = Math.random(); let x, y;
      if (q < 0.4) { x = c.cx + rnd(-0.5, 0.5) * c.w; y = c.cy + c.h * 0.48; }
      else if (q < 0.6) { x = c.cx - c.w * 0.5 + rnd(0, 0.06) * c.w; y = c.cy + rnd(-0.4, 0.5) * c.h; }
      else if (q < 0.8) { x = c.cx + c.w * 0.5 - rnd(0, 0.06) * c.w; y = c.cy + rnd(-0.4, 0.5) * c.h; }
      else { x = c.cx + rnd(-0.45, 0.45) * c.w; y = c.cy - c.h * 0.46; }
      if (Math.random() < 0.82) pt(L, { f: 'chama', x: x, y: y, vx: rnd(-18, 18) * esc, vy: -rnd(60, 170) * esc, ay: -50 * esc, atr: 0.7, s: rnd(8, 18) * esc, fim: 0.1, life: rnd(520, 980) });
      else pt(L, { f: 'ponto', cor: '#ffc15a', x: x, y: y, vx: rnd(-40, 40) * esc, vy: -rnd(90, 230) * esc, atr: 0.5, s: rnd(1.2, 2.6) * esc, fim: 0.3, life: rnd(700, 1200) });
    }
  }
  function gemaOrb(c, i, n, fase, kick) {   // órbita das gemas (um anel inclinado em volta da carta)
    const th = fase + i * PI2 / n, z = Math.sin(th);
    return { x: c.cx + Math.cos(th) * c.w * (0.68 + 0.5 * kick), y: c.cy + c.h * 0.08 + z * c.h * (0.12 + 0.1 * kick), z: z };
  }
  function chamasChifre(L, c, a, dt, esc, t) {   // fagulhas e labaredas soltando das pontas dos chifres
    if (a <= 0.05 || dt <= 0) return;
    for (const s of [-1, 1]) {
      let n = 34 * a * dt; n = Math.floor(n) + (Math.random() < n - Math.floor(n) ? 1 : 0);
      const p = pontaChifre(c, s, a, t);
      for (let i = 0; i < n; i++) {
        const u = Math.random() * 0.5, x = lerp(p.x, p.bx, u), y = lerp(p.y, p.by, u);
        pt(L, Math.random() < 0.75 ? { f: 'chama', x: x, y: y, vx: s * rnd(0, 30) * esc, vy: -rnd(60, 150) * esc, ay: -40 * esc, atr: 0.8, s: rnd(5, 11) * esc, fim: 0.1, life: rnd(350, 650) }
          : { f: 'ponto', cor: '#ffd35a', x: x, y: y, vx: rnd(-30, 30) * esc, vy: -rnd(90, 200) * esc, atr: 0.5, s: rnd(1, 2.2) * esc, fim: 0.3, life: rnd(500, 900) });
      }
    }
  }
  function estadoOni(g, c, esc, t, fase, gm, escudoA, kick, calor, A, chifre) {   // o "estado Oni": calor, chifres de fogo, barreira e gemas orbitando (usado na cena e na aura)
    if (calor > 0.01) {
      g.save(); g.globalCompositeOperation = 'lighter';
      const gr = g.createRadialGradient(c.cx, c.cy + c.h * 0.1, c.h * 0.1, c.cx, c.cy + c.h * 0.1, c.h * 0.85); gr.addColorStop(0, 'rgba(255,110,40,' + (0.26 * calor * (0.85 + 0.15 * Math.sin(t / 70))).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,60,30,0)');
      g.fillStyle = gr; g.fillRect(c.cx - c.w * 1.4, c.cy - c.h, c.w * 2.8, c.h * 2); g.restore();
    }
    chifres(g, c, chifre || 0, t);
    escudo(g, c.cx, c.cy, c.w, c.h, escudoA * (0.85 + 0.15 * Math.sin(t / 130)), '#ffb060', t);
    const n = gm.length, gr0 = Math.max(6, c.w * 0.06);
    for (let i = 0; i < n; i++) {
      const m = gm[i]; if (!m.vivo) continue;
      const o = gemaOrb(c, i, n, fase, kick), q = pop(clamp((t - m.t0) / 280));
      gema(g, o.x, o.y, gr0 * (0.85 + 0.22 * o.z) * q, Math.sin(t / 400 + i) * 0.25, 0.7 + 0.3 * (o.z + 1) / 2, 0.9);
    }
  }

  /* ---------------- SOM (Web Audio, tudo sintetizado) ---------------- */
  let ac, bus, volAtual = 0.8, ruido;
  function audio(vol) {
    const C = global.AudioContext || global.webkitAudioContext;
    if (!C) return null;
    if (!ac) {
      ac = new C(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.2;
      const mestre = ac.createGain(), lim = ac.createWaveShaper(), cl = new Float32Array(2048); mestre.gain.value = 0.85; for (let i = 0; i < 2048; i++) cl[i] = Math.tanh(1.5 * (i / 1023.5 - 1)); lim.curve = cl;   // limitador suave: nunca estoura
      bus = ac.createGain(); bus.connect(comp); comp.connect(mestre); mestre.connect(lim); lim.connect(ac.destination);
      const n = Math.floor(ac.sampleRate * 1.6), ir = ac.createBuffer(2, n, ac.sampleRate);   // eco curto (câmara)
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
      const cv = ac.createConvolver(); cv.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.22; bus.connect(cv); cv.connect(wet); wet.connect(comp);
    }
    if (ac.state === 'suspended') { try { const p = ac.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
    volAtual = vol == null ? 0.8 : vol; bus.gain.value = volAtual;
    return ac;
  }
  function env(g, t, atk, dur, vol) { atk = Math.max(0.001, Math.min(atk, dur * 0.9)); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  function bufRuido() { if (!ruido) { const n = (ac.sampleRate * 2) | 0; ruido = ac.createBuffer(1, n, ac.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; } return ruido; }
  function sopro(t, dur, f0, f1, q, vol, atk, tipo) {   // ruído filtrado com varredura
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = bufRuido(); s.loop = true; f.type = tipo || 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, dur * (atk == null ? 0.3 : atk), dur, vol);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  function tom(t, tipo, f0, f1, dur, vol, lp) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, 0.005, dur, vol); o.connect(g);
    if (lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(lp[0], t); f.frequency.exponentialRampToValueAtTime(lp[1], t + dur); g.connect(f); f.connect(bus); } else g.connect(bus);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function onda(t, dur, f0, f1, vol, tipo, lp0, lp1) {   // cresce até quase o fim (para carga e tensão)
    const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    f.type = 'lowpass'; f.frequency.setValueAtTime(lp0, t); f.frequency.exponentialRampToValueAtTime(lp1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + dur * 0.92); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.02);
  }
  function cristal(t, f, vol, dur) { dur = dur || 1.1; [1, 2.756, 5.404].forEach(function (m, i) { if (f * m < 15000) tom(t, 'sine', f * m, f * m, dur / (1 + i * 0.8), vol / (1 + i * 0.7)); }); }
  function estrondo(t, f0, dur, vol) { tom(t, 'sine', f0, 28, dur, vol); sopro(t, dur * 0.6, 3000, 150, 0.7, vol * 0.6, 0.05, 'lowpass'); }
  function curvaDist(k) { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = (3 + k) * x * 20 * (Math.PI / 180) / (Math.PI + k * Math.abs(x)); } return c; }
  function rugido(t, dur, vol) {   // grunhido distorcido com tremolo
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), ws = ac.createWaveShaper(), lp = ac.createBiquadFilter(), tr = ac.createGain(), g = ac.createGain(), am = ac.createOscillator(), amg = ac.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; o1.frequency.setValueAtTime(96, t); o1.frequency.exponentialRampToValueAtTime(46, t + dur); o2.frequency.setValueAtTime(99, t); o2.frequency.exponentialRampToValueAtTime(48, t + dur);
    ws.curve = curvaDist(40); lp.type = 'lowpass'; lp.Q.value = 4; lp.frequency.setValueAtTime(500, t); lp.frequency.exponentialRampToValueAtTime(2200, t + dur * 0.3); lp.frequency.exponentialRampToValueAtTime(400, t + dur);
    tr.gain.value = 0.65; am.frequency.value = 32; amg.gain.value = 0.35; am.connect(amg); amg.connect(tr.gain);
    env(g, t, 0.05, dur, vol); o1.connect(ws); o2.connect(ws); ws.connect(lp); lp.connect(tr); tr.connect(g); g.connect(bus);
    o1.start(t); o2.start(t); am.start(t); o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05); am.stop(t + dur + 0.05);
  }
  function fogo(t, dur, vol, freq) {   // crepitar de fogo (ou de poeira, com freq alta)
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = bufRuido(); s.loop = true; f.type = 'bandpass'; f.frequency.value = freq || 2200; f.Q.value = 0.6; g.gain.setValueAtTime(0.0001, t);
    for (let x = 0; x < dur; x += 0.028) g.gain.setValueAtTime(Math.max(0.0001, Math.pow(Math.random(), 2.2) * vol * (1 - x / dur * 0.7)), t + x);
    g.gain.setValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  function ventania(t, dur, vol) {   // vento com rajadas
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = bufRuido(); s.loop = true; f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(500, t); g.gain.setValueAtTime(0.0001, t);
    for (let x = 0; x < dur; x += 0.18) { const u = x / dur, e = Math.sin(Math.PI * Math.min(1, u * 1.15)), raj = 0.55 + 0.45 * Math.random(); g.gain.linearRampToValueAtTime(Math.max(0.0001, vol * e * raj), t + x + 0.18); f.frequency.linearRampToValueAtTime(rnd(450, 1700), t + x + 0.18); }
    g.gain.linearRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  function murmurio(t, dur, freq, vol, am) {   // "zawa zawa": ruído que treme (tensão, medo no ar)
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), tr = ac.createGain(), o = ac.createOscillator(), og = ac.createGain();
    s.buffer = bufRuido(); s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 3; tr.gain.value = 0.5; o.frequency.value = am; og.gain.value = 0.5;
    o.connect(og); og.connect(tr.gain); env(g, t, dur * 0.4, dur, vol); s.connect(f); f.connect(tr); tr.connect(g); g.connect(bus);
    s.start(t, Math.random()); o.start(t); s.stop(t + dur + 0.02); o.stop(t + dur + 0.02);
  }
  function duck(t, dur, resto) {   // "silêncio" antes do golpe: abaixa tudo por um instante
    bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(volAtual, t); bus.gain.linearRampToValueAtTime(volAtual * resto, t + 0.015);
    bus.gain.setValueAtTime(volAtual * resto, t + dur); bus.gain.linearRampToValueAtTime(volAtual, t + dur + 0.03);
  }
  const Som = {
    // — Espeto do Medo —
    medo: function (t) { onda(t, 1.2, 50, 44, 0.32, 'sine', 400, 200); sopro(t + 0.05, 1.0, 900, 2600, 5, 0.12, 0.5); sopro(t + 0.25, 0.9, 2400, 1000, 6, 0.08, 0.5); },
    olhos: function (t) { sopro(t, 0.32, 200, 1800, 2, 0.26, 0.5); tom(t, 'triangle', 180, 70, 0.3, 0.35); },
    faixa: function (t) { sopro(t, 0.28, 300, 3200, 1.2, 0.3, 0.6); tom(t + 0.22, 'square', 520, 520, 0.05, 0.06); },
    carga: function (t, dur) { onda(t, dur, 70, 640, 0.22, 'sawtooth', 250, 4200); sopro(t, dur, 500, 7000, 1.4, 0.3, 0.9); for (let k = 0; k < 9; k++) cristal(t + dur * Math.pow(k / 9, 0.7), 1200 + rnd(0, 1800), 0.05 + 0.08 * k / 9, 0.5); },
    silencio: function (t) { duck(t, 0.09, 0.12); },
    lanca: function (t) { sopro(t, 0.16, 1400, 9000, 3, 0.5, 0.15); sopro(t, 0.18, 400, 2600, 1, 0.4, 0.2); tom(t, 'sawtooth', 180, 1500, 0.16, 0.18, [600, 5000]); },
    perfura: function (t) {
      sopro(t, 0.03, 6000, 6000, 0.5, 0.8, 0.3, 'highpass'); estrondo(t, 150, 0.55, 0.95); sopro(t, 0.22, 2600, 900, 1.2, 0.55, 0.05); tom(t, 'sawtooth', 320, 70, 0.22, 0.35, [3000, 300]);
      for (let k = 0; k < 7; k++) cristal(t + 0.02 + k * 0.025 + rnd(0, 0.02), 1800 + rnd(0, 3500), 0.1, 0.35);
      tom(t + 0.1, 'sine', 3100, 3100, 0.7, 0.03);
    },
    dano: function (t) { tom(t, 'triangle', 330, 150, 0.5, 0.3); sopro(t, 0.35, 1800, 300, 0.8, 0.2, 0.1); },
    puxa: function (t) { sopro(t, 0.22, 800, 5200, 2, 0.35, 0.3); tom(t, 'sine', 300, 110, 0.2, 0.4); tom(t + 0.16, 'sine', 90, 35, 0.3, 0.6); sopro(t + 0.16, 0.3, 2500, 200, 0.7, 0.35, 0.05, 'lowpass'); },
    quebra: function (t) { for (let k = 0; k < 6; k++) cristal(t + k * 0.02, 1600 + rnd(0, 3000), 0.1, 0.4); tom(t, 'sine', 120, 50, 0.3, 0.35); sopro(t, 0.15, 5000, 1500, 1, 0.25, 0.1); },
    zawa: function (t) { murmurio(t, 1.1, 420, 0.2, 11); murmurio(t + 0.12, 0.9, 760, 0.1, 7); },
    gota: function (t) { tom(t, 'sine', 700, 1500, 0.09, 0.11); tom(t + 0.05, 'sine', 1500, 2300, 0.06, 0.04); },
    panico: function (t) { tom(t, 'sine', 58, 40, 0.16, 0.42); tom(t + 0.19, 'sine', 62, 42, 0.14, 0.3); },
    saida: function (t) { sopro(t, 0.3, 4200, 900, 0.9, 0.32, 0.03); for (let k = 0; k < 4; k++) cristal(t + 0.01 + k * 0.03, 2000 + rnd(0, 3000), 0.06, 0.3); },
    lento: function (t) { sopro(t, 0.75, 2600, 160, 0.8, 0.3, 0.1, 'lowpass'); tom(t, 'sine', 190, 46, 0.8, 0.28); },
    // — Adrenalina Oni —
    queda: function (t) { tom(t, 'sine', 90, 35, 0.5, 0.7); sopro(t, 0.3, 800, 100, 0.7, 0.4, 0.05, 'lowpass'); tom(t + 0.05, 'sine', 2800, 2800, 1.3, 0.03); },
    batida: function (t, i) { const v = 0.7 + 0.12 * i; tom(t, 'sine', 68, 38, 0.2, v); sopro(t, 0.12, 300, 90, 0.7, v * 0.5, 0.1, 'lowpass'); tom(t + 0.17, 'sine', 82, 44, 0.18, v * 0.7); sopro(t + 0.17, 0.1, 260, 90, 0.7, v * 0.35, 0.1, 'lowpass'); cristal(t + 0.03, 520 * Math.pow(1.26, i), 0.12, 0.7); },
    tensao: function (t, dur) { onda(t, dur, 40, 58, 0.25, 'sawtooth', 160, 420); },
    inspira: function (t, dur) { sopro(t, dur, 200, 6000, 1.5, 0.45, 0.9); onda(t, dur, 60, 900, 0.22, 'sawtooth', 300, 5000); },
    explode: function (t) {
      sopro(t, 0.04, 5000, 5000, 0.5, 0.8, 0.3, 'highpass'); estrondo(t, 110, 1.2, 1.0); rugido(t, 1.4, 0.5); sopro(t, 0.8, 3500, 150, 0.7, 0.8, 0.04, 'lowpass'); fogo(t + 0.05, 2.0, 0.35);
      [110, 165, 220].forEach(function (f) { tom(t, 'sawtooth', f, f * 0.97, 1.6, 0.12, [2400, 300]); });
      for (let k = 0; k < 8; k++) cristal(t + 0.03 + k * 0.04, 1500 + rnd(0, 3500), 0.1, 0.5);
    },
    estrela: function (t) { cristal(t, 1318, 0.22, 1.0); cristal(t + 0.07, 1976, 0.14, 0.8); },
    faixaOni: function (t) { sopro(t, 0.28, 400, 3500, 1.2, 0.35, 0.6); },
    mais30: function (t) { cristal(t, 880, 0.2, 0.7); cristal(t + 0.09, 1320, 0.2, 0.9); tom(t, 'sine', 140, 60, 0.3, 0.3); },
    escudo: function (t) { tom(t, 'sine', 200, 800, 0.4, 0.22); cristal(t + 0.1, 1800, 0.12, 0.8); sopro(t, 0.4, 600, 4500, 2, 0.18, 0.6); },
    monitor: function (t, dur) { tom(t, 'sine', 988, 988, dur, 0.045); tom(t, 'sine', 1976, 1976, dur, 0.01); },   // linha reta do monitor cardíaco
    bip: function (t) { tom(t, 'sine', 988, 988, 0.09, 0.06); },
    pilar: function (t) { sopro(t, 0.9, 300, 2600, 0.8, 0.3, 0.2); fogo(t, 1.1, 0.22, 1500); },
    chifres: function (t) { fogo(t, 0.55, 0.16, 3200); tom(t, 'sawtooth', 90, 180, 0.4, 0.05, [400, 1600]); },
    bloqueia: function (t) { sopro(t, 0.25, 3200, 2800, 8, 0.4, 0.02); tom(t, 'triangle', 1250, 900, 0.22, 0.3); tom(t, 'sine', 140, 60, 0.2, 0.5); cristal(t + 0.01, 1500, 0.15, 0.7); [1200, 1600, 2100].forEach(function (f, i) { cristal(t + 0.22 + i * 0.05, f, 0.05, 0.4); }); },
    olhosFecham: function (t) { tom(t, 'sine', 1318, 880, 0.25, 0.05); sopro(t, 0.18, 2500, 700, 2, 0.08, 0.2); },
    brasa: function (t) { cristal(t, 2637, 0.05, 0.8); },
    ultima: function (t) { tom(t, 'sine', 62, 36, 0.35, 0.8); sopro(t, 0.2, 280, 80, 0.7, 0.45, 0.1, 'lowpass'); tom(t + 0.32, 'sine', 70, 40, 0.3, 0.55); tom(t + 0.5, 'sine', 110, 40, 1.4, 0.25); },
    estala: function (t) { sopro(t, 0.05, 6500, 2500, 2, 0.35, 0.05); cristal(t, 2200 + rnd(0, 1500), 0.08, 0.3); },
    poeira: function (t, dur) { fogo(t, dur, 0.22, 5200); },
    vento: function (t, dur) { ventania(t, dur, 0.5); ventania(t + 0.2, dur - 0.2, 0.25); tom(t, 'sine', 330, 82, 1.8, 0.14); },
    memoria: function (t) { [1568, 1175, 784, 523].forEach(function (f, i) { cristal(t + i * 0.22, f, 0.1, 1.4); }); },
    fimAura: function (t) { for (let k = 0; k < 8; k++) cristal(t + k * 0.03, 1400 + rnd(0, 3500), 0.1, 0.5); tom(t, 'sine', 100, 30, 0.9, 0.6); sopro(t, 0.6, 2500, 120, 0.8, 0.4, 0.05, 'lowpass'); }
  };
  function sonoriza(op) {   // devolve a função que toca um som (ou nada, se o som estiver desligado)
    const ligado = op.som !== false && !!audio(op.volume);
    return function (nome, a, b) { if (!ligado) return; try { Som[nome](ac.currentTime + 0.01, a, b); } catch (e) { console.error(e); } };
  }

  /* ---------------- MOTOR DE CENA ---------------- */
  function quadroImpacto(P, im) {   // quadros de impacto: tela toda em preto/branco ou invertida, com linhas de mangá
    const g = P.g, W = P.W, H = P.H, R = Math.hypot(W, H);
    g.save();
    if (im.tipo === 'inv') { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); linhasVel(g, im.fx, im.fy, W, H, 54, R * 0.05, '#000', im.seed, 1.3); }
    else {
      const pos = im.tipo === 'pos'; g.fillStyle = pos ? '#fff' : '#0b0408'; g.fillRect(0, 0, W, H);
      linhasVel(g, im.fx, im.fy, W, H, 80, R * 0.04, pos ? '#0b0408' : '#fff', im.seed, 1.5);
      if (im.extra) im.extra(g, im.tipo);
    }
    g.restore();
  }
  function rodar(FIM, evs, desenhar, limpar, calmo, op) {   // op: opções da arena (signal, encerrar, pausado)
    op = op || {};   // linha do tempo + hit-stop + câmera lenta + quadros de impacto + tela em preto e branco
    return new Promise(function (resolve) {
      const W = global.innerWidth, H = global.innerHeight, dpr = Math.min(global.devicePixelRatio || 1, 2);
      const cv = document.createElement('canvas'); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99999 });
      document.body.appendChild(cv);
      const g = cv.getContext('2d'), P = { g: g, cv: cv, W: W, H: H, t: 0, r: 0, dt: 0, hs: 0, tremor: 0, sx: 0, sy: 0, imps: [], calmo: calmo, l0: 0, l1: 0, lf: 1, cinza: 0 };
      P.hit = function (ms) { if (!calmo) P.hs = Math.max(P.hs, ms); };
      P.lento = function (ms, f, atraso) { if (!calmo) { P.l0 = P.r + (atraso || 0); P.l1 = P.l0 + ms; P.lf = f; } };   // câmera lenta que volta ao normal suavemente
      P.impacto = function (seq, fx, fy, extra) { let a = P.r; seq.forEach(function (s) { P.imps.push({ tipo: s[0], r0: a, r1: a + s[1], fx: fx, fy: fy, extra: extra, seed: (Math.random() * 1e6) | 0 }); a += s[1]; }); };
      let tela = null;   // P.cinza (0..1): deixa a página em preto e branco por baixo dos efeitos (só o vermelho do golpe continua colorido)
      function pintaTela() {
        const v = clamp(P.cinza || 0);
        if (v > 0.01 && !tela) { tela = document.createElement('div'); Object.assign(tela.style, { position: 'fixed', left: '0', top: '0', width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99998 }); document.body.appendChild(tela); }
        if (!tela) return;
        const f = v > 0.01 ? 'grayscale(' + v.toFixed(3) + ') contrast(' + (1 + 0.3 * v).toFixed(3) + ') brightness(' + (1 - 0.12 * v).toFixed(3) + ')' : 'none';
        if (f !== tela._f) { tela._f = f; tela.style.backdropFilter = f; tela.style.webkitBackdropFilter = f; }
      }
      evs.sort(function (a, b) { return a.t - b.t; });
      let pi = 0, ult = performance.now(), mb = 'normal';
      function quadro(agora) {
        if (op.signal?.aborted || op.encerrar?.()) { try { limpar(P); } catch (e) { console.error(e); } cv.remove(); resolve(); return; }   // arena: ação cancelada ou efeitos desligados
        if (op.pausado?.()) { ult = agora; global.requestAnimationFrame(quadro); return; }   // arena: pausa, janela aberta ou aba oculta
        const real = Math.min(0.05, Math.max(0, (agora - ult) / 1000)); ult = agora; P.r += real * 1000;
        let dt = real; if (P.hs > 0) { P.hs -= real * 1000; dt = 0; } else if (P.r >= P.l0 && P.r < P.l1) dt = real * lerp(P.lf, 1, ease((P.r - P.l0) / (P.l1 - P.l0)));
        P.dt = dt; P.t += dt * 1000;
        try { while (pi < evs.length && P.t >= evs[pi].t) evs[pi++].fn(P); } catch (e) { console.error(e); }
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
        P.tremor = Math.max(0, P.tremor - real * 36); P.sx = calmo ? 0 : rnd(-P.tremor, P.tremor); P.sy = calmo ? 0 : rnd(-P.tremor, P.tremor);
        const im = calmo ? null : P.imps.find(function (i) { return P.r >= i.r0 && P.r < i.r1; }); let m = 'normal';
        try {
          if (im) { m = im.tipo === 'inv' ? 'difference' : 'normal'; quadroImpacto(P, im); }
          else { g.save(); g.translate(P.sx, P.sy); desenhar(P); g.restore(); }
        } catch (e) { console.error(e); }
        if (m !== mb) { cv.style.mixBlendMode = m; mb = m; }
        try { pintaTela(); } catch (e) {}
        if (P.t < FIM) global.requestAnimationFrame(quadro);
        else { try { limpar(P); } catch (e) { console.error(e); } cv.remove(); if (tela) tela.remove(); resolve(); }
      }
      global.requestAnimationFrame(quadro);
    });
  }
  function clonar(el, r, filtro) {   // cópia da carta para os rastros (imagens-fantasma)
    try {
      const c = el.cloneNode(true); c.removeAttribute('id'); c.querySelectorAll('[id]').forEach(function (n) { n.removeAttribute('id'); });
      Object.assign(c.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: '0', pointerEvents: 'none', zIndex: 99996, filter: filtro, opacity: '0', translate: 'none', scale: 'none', rotate: 'none', transition: 'none' });
      document.body.appendChild(c); return c;
    } catch (e) { return null; }
  }
  const filtroBase = el => { const f = global.getComputedStyle(el).filter; return !f || f === 'none' ? '' : f + ' '; };

  /* ---------------- ATAQUE: ESPETO DO MEDO ---------------- */
  function espetoDoMedo(origem, alvo, op) {
    op = Object.assign({ som: true, volume: 0.8, titulo: true, oni: false }, op);
    if (!origem || !alvo) return Promise.resolve(null);
    const calmo = op.calmo != null ? !!op.calmo : calmoSistema, oni = !!op.oni, dano = op.dano != null ? op.dano : (oni ? 180 : 150), snd = sonoriza(op);
    const c1 = oni ? '255,150,30' : '255,40,70', corG = oni ? '#ffb02e' : '#ff3550';
    const ro = origem.getBoundingClientRect(), rt = alvo.getBoundingClientRect(), W = global.innerWidth, H = global.innerHeight;
    const S = { x: ro.left + ro.width / 2, y: ro.top + ro.height / 2 }, T = { x: rt.left + rt.width / 2, y: rt.top + rt.height / 2 };
    const dx = T.x - S.x, dy = T.y - S.y, dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist, px = -uy, py = ux, ang = Math.atan2(uy, ux);
    const qx = py > 0 ? -px : px, qy = py > 0 ? -py : py;   // perpendicular ao golpe apontando para cima (onde ficam as onomatopeias)
    const esc = clamp(Math.sqrt(rt.width * rt.height) / 260, 0.5, 1.6), eb = clamp(esc, 0.8, 1.4);
    const ext = Math.abs(ux) * ro.width / 2 + Math.abs(uy) * ro.height / 2, extT = Math.abs(ux) * rt.width / 2 + Math.abs(uy) * rt.height / 2;
    const reach = clamp(dist * 0.42, 30 * esc, dist * 0.75), rec = clamp(dist * 0.1, 12, 40 * esc), pierce = 0.1 * Math.sqrt(rt.width * rt.height), tailOff = ext * 0.35;
    const lenC = Math.max(dist + pierce - reach - tailOff, 110 * esc), sw = 30 * esc;
    const E = { x: T.x - ux * extT * 0.4, y: T.y - uy * extT * 0.4 };   // onde a ponta entra na carta
    const X = { x: T.x + ux * extT * 0.95, y: T.y + uy * extT * 0.95 }, Lx = extT * 1.15;   // por onde a ponta sai (atravessa a carta) e quanto o espeto cresce no golpe
    const T_OLHO = 140, T_CARGA = 520, T_SIL = 1180, T_AV = 1260, T_IMP = 1410, T_DMG = T_IMP + 160, T_PUXA = 1960, FIM = 2900;
    const off = t => t < T_AV ? -rec * ease(clamp(t / 450)) : t < T_IMP ? lerp(-rec, reach, Math.pow((t - T_AV) / (T_IMP - T_AV), 2.2)) : t < T_PUXA ? reach : reach * (1 - ease(clamp((t - T_PUXA) / 420)));
    const xl = t => t < T_AV ? 0 : t < T_IMP ? Lx * Math.pow((t - T_AV) / (T_IMP - T_AV), 2.2) : t < T_PUXA ? Lx : Lx * (1 - ease(clamp((t - T_PUXA) / 380)));

    const bfO = filtroBase(origem), bfA = filtroBase(alvo), pos0 = origem.style.position, z0 = origem.style.zIndex, fO0 = origem.style.filter, fA0 = alvo.style.filter;
    if (global.getComputedStyle(origem).position === 'static') origem.style.position = 'relative';
    origem.style.zIndex = 99997;

    let L = [], LF = [], aneis = [], pops = [], fant = [], gotas = [], gT = -999, kb = 0, tilt = 0, flash = 0, rach = null, cur = { C: S, tail: S, tip: S };
    const gemasO = [0, 1, 2].map(i => ({ a0: i * 2.094 + 0.6 }));

    const extra = function (g, tipo) {   // o que aparece dentro dos quadros de impacto
      const pos = tipo === 'pos', cc = pos ? '#0b0408' : '#fff', ce = pos ? '#d6203c' : '#fff';
      g.fillStyle = ce; estrelaImpacto(g, E.x, E.y, 105 * esc, 12, 0.3, 5); g.fill(); estrelaImpacto(g, X.x, X.y, 62 * esc, 9, 0.1, 9); g.fill();
      g.strokeStyle = cc; g.lineCap = 'round'; g.lineWidth = sw * 0.55; g.beginPath(); g.moveTo(cur.tail.x, cur.tail.y); g.lineTo(cur.tip.x, cur.tip.y); g.stroke();
      g.lineWidth = sw * 0.14; g.beginPath(); g.moveTo(cur.tail.x - ux * 220 * esc, cur.tail.y - uy * 220 * esc); g.lineTo(cur.tip.x + ux * 120 * esc, cur.tip.y + uy * 120 * esc); g.stroke();
    };
    const ev = [
      { t: 0, fn: () => snd('medo') },
      { t: T_OLHO, fn: () => snd('olhos') },
      { t: 200, fn: () => { if (op.titulo !== false) snd('faixa'); } },
      { t: T_CARGA, fn: () => snd('carga', (T_SIL - T_CARGA) / 1000) },
      { t: 480, fn: () => snd('zawa') },
      { t: 650, fn: () => snd('panico') }, { t: 960, fn: () => snd('panico') },
      { t: 430, fn: P => { gotas.push({ t0: P.t, s: 1, k: 0 }); snd('gota'); } },
      { t: 740, fn: P => { gotas.push({ t0: P.t, s: -1, k: 1 }); snd('gota'); } },
      { t: 1020, fn: P => { gotas.push({ t0: P.t, s: 1, k: 2 }); snd('gota'); } },
      { t: 560, fn: P => pops.push({ t0: P.t, x: clamp(T.x + (rt.width * 0.5 + 6 * esc) * (ux < -0.3 ? -1 : 1), 34 * esc, W - 34 * esc), y: T.y + rt.height * 0.06, txt: 'ZAWA', tam: 22 * esc, rot: 0.22, fill: '#3a1a50', stroke: '#f5dfa8', life: 760, rise: 8 * esc, sk: 0.2 }) },
      { t: 860, fn: P => pops.push({ t0: P.t, x: clamp(T.x + (rt.width * 0.5 - 4 * esc) * (ux < -0.3 ? -1 : 1), 34 * esc, W - 34 * esc), y: T.y + rt.height * 0.26, txt: 'ZAWA', tam: 20 * esc, rot: -0.18, fill: '#3a1a50', stroke: '#f5dfa8', life: 700, rise: 8 * esc, sk: -0.2 }) },
      { t: T_SIL, fn: () => snd('silencio') },
      { t: T_AV, fn: () => { snd('lanca'); anel(aneis, cur.tail.x, cur.tail.y, 520 * esc, '#fff', 4 * esc, 0.9); for (let i = 0; i < 18; i++) pt(L, { f: 'risco', cor: i % 2 ? '#fff' : corG, x: cur.tail.x, y: cur.tail.y, vx: rnd(-1, 1) * 500 * esc, vy: rnd(-1, 1) * 500 * esc, s: 2.4, life: 260, len: 0.06 }); } },
      { t: T_IMP, fn: P => {
        snd('perfura'); snd('saida'); P.hit(130); P.lento(480, 0.28, 130); P.impacto([['pos', 45], ['neg', 45], ['inv', 40]], E.x, E.y, extra);
        anel(aneis, X.x, X.y, 380 * esc, corG, 4 * esc, 0.85, 4);   // a ponta sai do outro lado da carta
        for (let i = 0; i < 16; i++) { const a = ang + rnd(-0.6, 0.6), v = rnd(400, 1200) * esc; pt(L, { f: 'risco', cor: i % 2 ? '#fff' : corG, x: X.x, y: X.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 2.4, s: 2.4 * esc, life: rnd(260, 460), len: 0.04 }); }
        for (let i = 0; i < 12; i++) { const a = ang + rnd(-0.75, 0.75), v = rnd(220, 700) * esc; pt(L, { f: 'caco', add: false, cor: Math.random() < 0.7 ? '#d6203c' : '#f5dfa8', x: X.x, y: X.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80 * esc, ay: 900 * esc, atr: 0.6, s: rnd(3, 7) * esc, fim: 0.6, rot: rnd(0, PI2), vr: rnd(-12, 12), life: rnd(500, 900) }); }
        if (oni) for (let i = 0; i < 12; i++) pt(L, { f: 'chama', x: X.x, y: X.y, vx: Math.cos(ang) * rnd(80, 300) * esc, vy: Math.sin(ang) * rnd(80, 300) * esc - rnd(60, 200) * esc, ay: -60, atr: 1.2, s: rnd(8, 18) * esc, fim: 0.1, life: rnd(400, 800) });
        P.tremor = 17; kb = 30 * esc; tilt = (Math.random() < 0.5 ? -1 : 1) * 5; flash = 1;
        anel(aneis, E.x, E.y, 900 * esc, '#fff', 9 * esc, 1); anel(aneis, E.x, E.y, 520 * esc, corG, 6 * esc, 0.9, 4);
        for (let i = 0; i < 26; i++) { const a = rnd(0, PI2), v = rnd(180, 760) * esc; pt(L, { f: 'caco', add: false, cor: Math.random() < 0.7 ? '#d6203c' : '#f5dfa8', x: E.x, y: E.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120 * esc, ay: 900 * esc, atr: 0.6, s: rnd(4, 9) * esc, fim: 0.7, rot: rnd(0, PI2), vr: rnd(-12, 12), life: rnd(500, 1000) }); }
        for (let i = 0; i < 36; i++) { const a = rnd(0, PI2), v = rnd(500, 1400) * esc; pt(L, { f: 'risco', cor: i % 3 ? '#ffd35a' : '#fff', x: E.x, y: E.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 2.2, s: 2.6 * esc, life: rnd(260, 480), len: 0.035 }); }
        for (let i = 0; i < 8; i++) pt(LF, { f: 'fumaca', add: false, cor: 'rgba(44,14,66,A)', x: E.x + rnd(-14, 14) * esc, y: E.y + rnd(-14, 14) * esc, vx: rnd(-60, 60) * esc, vy: -rnd(40, 90) * esc, atr: 1.2, s: rnd(10, 20) * esc, fim: 2, life: rnd(600, 1000) });
        if (oni) for (let i = 0; i < 24; i++) pt(L, { f: 'chama', x: E.x + rnd(-20, 20) * esc, y: E.y, vx: rnd(-120, 120) * esc, vy: -rnd(100, 340) * esc, ay: -60, atr: 1, s: rnd(10, 24) * esc, fim: 0.1, life: rnd(500, 900) });
        rach = { L: gerarRachaduras(0, 0, rt.height * 0.6, 9, (Math.random() * 1e6) | 0), t0: P.t };
        pops.push({ t0: P.t, x: clamp(E.x - ux * 24 * esc + qx * 56 * esc, 70 * esc, W - 70 * esc), y: Math.max(36 * esc, E.y + qy * 56 * esc - 26 * esc), txt: 'ZUK!', tam: 62 * esc, rot: -0.18, fill: '#fff2cf', stroke: '#b3122b', life: 460, rise: 0, sk: -0.15 });
      } },
      { t: T_IMP + 1, fn: () => snd('lento') },
      { t: T_DMG, fn: () => {
        // arena (v1.0.0): onImpacto devolve o dano real; com 0 (esquiva, Parry, golpe anulado) não há número de dano
        let real = dano; if (op.onImpacto) { try { const r = op.onImpacto({ dano: dano }); if (Number.isFinite(r)) real = r; } catch (x) { console.error(x); } }
        if (real > 0) { snd('dano'); pops.push({ t0: T_DMG, x: clamp(T.x + ux * rt.width * 0.2, 60 * esc, W - 60 * esc), y: T.y + rt.height * 0.16, txt: '-' + real, tam: 58 * esc, rot: 0, fill: '#fff', stroke: '#c0152f', life: 1300, rise: 46 * esc }); }
      } },
      { t: T_PUXA, fn: P => { snd('puxa'); P.tremor = 8; kb = -16 * esc; tilt = -3; pops.push({ t0: T_PUXA, x: E.x - qx * 50 * esc, y: E.y - qy * 50 * esc, txt: 'SHUUK', tam: 34 * esc, rot: 0.2, fill: '#fff2cf', stroke: '#3a3342', life: 520, rise: 0, sk: 0.15 }); } },
      { t: T_PUXA + 150, fn: P => { kb = 40 * esc; tilt = 6; flash = 0.8; P.tremor = 10; anel(aneis, E.x, E.y, 420 * esc, corG, 5 * esc, 0.8); for (let i = 0; i < 10; i++) pt(LF, { f: 'fumaca', add: false, cor: 'rgba(44,14,66,A)', x: E.x, y: E.y, vx: rnd(-90, 90) * esc, vy: rnd(-90, 20) * esc, atr: 1.5, s: rnd(8, 18) * esc, fim: 2, life: rnd(500, 900) }); } },
      { t: T_PUXA + 420, fn: () => { snd('quebra'); for (let i = 0; i < 18; i++) { const u = Math.random(); pt(L, { f: 'caco', add: false, cor: '#d6203c', x: lerp(cur.tail.x, cur.tip.x, u), y: lerp(cur.tail.y, cur.tip.y, u), vx: rnd(-160, 160) * esc, vy: rnd(-220, 60) * esc, ay: 700 * esc, atr: 0.6, s: rnd(3, 7) * esc, fim: 0.5, rot: rnd(0, PI2), vr: rnd(-10, 10), life: rnd(500, 900) }); } } }
    ];

    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt;
      const o = off(t), ch = ease(clamp((t - T_CARGA) / 640)), jt = (t >= T_CARGA && t < T_SIL && !calmo) ? 1.5 + 3.5 * ch : 0, jx = rnd(-jt, jt), jy = rnd(-jt, jt);
      const C = { x: S.x + ux * o + jx, y: S.y + uy * o + jy }, tail = { x: C.x + ux * tailOff, y: C.y + uy * tailOff };
      const mat = ease(clamp((t - T_CARGA) / 480)), len = lenC * lerp(0.6, 1, mat) + xl(t), tip = { x: tail.x + ux * len, y: tail.y + uy * len };
      cur = { C: C, tail: tail, tip: tip };
      const volta = 1 - ease(clamp((t - T_PUXA) / 400));
      origem.style.translate = (ux * o + jx) + 'px ' + (uy * o + jy) + 'px';
      origem.style.scale = String(1 + 0.07 * ch * (t < T_PUXA ? 1 : volta));
      origem.style.filter = ch > 0.02 ? bfO + 'drop-shadow(0 0 ' + (4 + 14 * ch).toFixed(1) + 'px rgba(' + c1 + ',' + (0.35 + 0.55 * ch).toFixed(2) + '))' : fO0;

      // reação do alvo
      kb *= Math.exp(-dt * 7); tilt *= Math.exp(-dt * 6); flash = Math.max(0, flash - dt * 4);
      const medo = ease(clamp((t - 250) / 500)) * (t < T_IMP ? 1 : clamp(1 - (t - T_IMP) / 180)), shiv = calmo ? 0 : medo * 1.6 * esc;
      const kx = ux * kb + rnd(-shiv, shiv), ky = uy * kb + rnd(-shiv, shiv), tx = ux * kb, ty = uy * kb;
      alvo.style.translate = kx + 'px ' + ky + 'px'; alvo.style.rotate = tilt.toFixed(2) + 'deg'; alvo.style.scale = (1 - 0.045 * medo).toFixed(4);   // o medo tira a cor do alvo e ele se encolhe
      alvo.style.filter = flash > 0.02 || medo > 0.02 ? bfA + (medo > 0.02 ? 'grayscale(' + (0.6 * medo).toFixed(3) + ') brightness(' + (1 - 0.18 * medo).toFixed(3) + ') ' : '') + (flash > 0.02 ? 'brightness(' + (1 + flash * 1.4).toFixed(2) + ') saturate(' + (1 + flash).toFixed(2) + ')' : '') : fA0;
      P.cinza = t >= T_IMP ? (t < T_IMP + 140 ? 1 : 1 - ease(clamp((t - T_IMP - 140) / 260))) * (calmo ? 0.6 : 1) : 0;   // o golpe congela o mundo em preto e branco; só o vermelho fica

      // escuridão com holofotes, borda vermelha
      const esq = ease(clamp(t / 500)) * (t < T_IMP ? 1 : 1 - ease(clamp((t - T_IMP - 200) / 900))) * 0.72;
      escurecer(g, W, H, esq, [{ x: C.x, y: C.y, rx: ro.width * 0.85, ry: ro.height * 0.8 }, { x: T.x + tx, y: T.y + ty, rx: rt.width * 0.85, ry: rt.height * 0.8 }]);
      vinheta(g, W, H, (S.x + T.x) / 2, (S.y + T.y) / 2, Math.max(dist, 200) * 0.7, Math.hypot(W, H) * 0.62, c1, (0.18 + 0.3 * ch) * (t < T_IMP ? ease(clamp(t / 500)) : 1 - ease(clamp((t - T_IMP) / 700))));

      // linhas de medo caindo sobre o alvo
      if (medo > 0.02) {
        g.save(); g.lineCap = 'round';
        for (let i = 0; i < 7; i++) {
          const f = (Math.sin(i * 12.9) + 1) / 2, xx = rt.left + tx + rt.width * (0.08 + 0.84 * i / 6) + Math.sin(t / 90 + i * 1.7) * 2, l = rt.height * (0.22 + 0.24 * f) * medo, y0 = rt.top + ty - 4;
          const gr = g.createLinearGradient(0, y0, 0, y0 + l); gr.addColorStop(0, 'rgba(58,18,90,.85)'); gr.addColorStop(1, 'rgba(58,18,90,0)'); g.strokeStyle = gr; g.lineWidth = (7 + 5 * f) * esc; g.beginPath(); g.moveTo(xx, y0); g.lineTo(xx, y0 + l); g.stroke();
        }
        g.restore();
      }
      // gotas de suor de medo
      for (let i = gotas.length - 1; i >= 0; i--) {
        const d = gotas[i], u = (t - d.t0) / 760; if (u >= 1 || t >= T_IMP) { gotas.splice(i, 1); continue; }
        gota(g, T.x + tx + d.s * rt.width * (0.36 - 0.04 * d.k), rt.top + ty + rt.height * (0.1 + 0.05 * d.k) + 16 * esc * easeOut(u), 9 * esc * pop(clamp(u * 5)), u > 0.7 ? (1 - u) / 0.3 : 1, d.s * 0.35);
      }
      // olhos vermelhos que observam o alvo
      const eA =clamp((t - T_OLHO) / 300) * (t < T_AV ? 1 : clamp(1 - (t - T_AV) / 140));
      if (eA > 0.02) {
        const ew = rt.width * 0.4, eh = ew * 0.62, exx = rt.width * 0.23, ey = T.y - rt.height * 0.12 + ty, ab = pop(clamp((t - T_OLHO) / 280)) * (1 + 0.18 * ch), pl = 0.5 + 0.5 * Math.sin(t / 90);
        g.globalAlpha = eA; olhoFurioso(g, T.x + tx - exx, ey, ew, eh, ab, pl, 1, 11); olhoFurioso(g, T.x + tx + exx, ey, ew, eh, ab, pl, -1, 23); g.globalAlpha = 1;
      }
      // cristais que alimentam o espeto
      if (t >= T_CARGA && t < T_SIL && dt > 0) {
        const q = 2 + (Math.random() < 0.5 ? 1 : 0);
        for (let i = 0; i < q; i++) { const a = rnd(0, PI2), d = rnd(90, 200) * esc, x = tail.x + Math.cos(a) * d, y = tail.y + Math.sin(a) * d; pt(L, i ? { f: 'ponto', cor: 'rgb(' + c1 + ')', x: x, y: y, tx: tail.x, ty: tail.y, k: 6, s: rnd(2, 4) * esc, fim: 0.4, life: 380 } : { f: 'caco', add: false, cor: oni ? '#ff8a1e' : '#d6203c', x: x, y: y, tx: tail.x, ty: tail.y, k: 6, s: rnd(4, 7) * esc, fim: 0.5, rot: rnd(0, PI2), vr: 8, life: 380 }); }
      }
      if (t > 100 && t < T_AV + 30) {
        for (let i = 0; i < 3; i++) {
          const a = gemasO[i].a0 + t * 0.003, orb = { x: C.x + Math.cos(a) * ro.width * 0.62, y: C.y + Math.sin(a) * ro.height * 0.22 - ro.height * 0.05 }, sg = ease(clamp((t - (T_SIL - 260)) / 260));
          gema(g, lerp(orb.x, tail.x, sg), lerp(orb.y, tail.y, sg), ro.width * 0.05 * (1 - 0.5 * sg) * pop(clamp((t - 100 - i * 80) / 250)), a * 0.5, 1, 0.8 + sg);
        }
      }
      // linhas de velocidade, fantasmas e rastros no avanço
      if (t >= T_AV && t < T_IMP) {
        const k = clamp((t - T_AV) / (T_IMP - T_AV)), sd = ((t / 45) | 0) + 1;
        g.globalAlpha = 0.5 + 0.4 * k; linhasVel(g, E.x, E.y, W, H, 40, Math.min(W, H) * 0.1, 'rgba(255,255,255,.9)', sd, 1); linhasVel(g, E.x, E.y, W, H, 26, Math.min(W, H) * 0.12, 'rgba(' + c1 + ',.8)', sd + 77, 1.2); g.globalAlpha = 1;
        if (dt > 0) for (let i = 0; i < 4; i++) pt(L, { f: 'risco', cor: i % 2 ? '#fff' : corG, x: tail.x + px * rnd(-70, 70) * esc, y: tail.y + py * rnd(-70, 70) * esc, vx: -ux * 500, vy: -uy * 500, s: 2.2 * esc, life: 200, len: 0.16 });
      }
      if (t >= T_AV && t < T_IMP + 40 && t - gT > 26) { gT = t; const el = clonar(origem, ro, 'sepia(1) saturate(' + (oni ? 6 : 5) + ') hue-rotate(' + (oni ? -10 : -35) + 'deg) brightness(.95)'); if (el) fant.push({ el: el, t0: t, x: ux * o, y: uy * o }); }
      for (let i = fant.length - 1; i >= 0; i--) { const f = fant[i], u = (t - f.t0) / 260; if (u >= 1) { f.el.remove(); fant.splice(i, 1); } else { f.el.style.translate = f.x + 'px ' + f.y + 'px'; f.el.style.opacity = (0.5 * (1 - u)).toFixed(2); } }

      passoPt(LF, dt); desenharPt(g, LF);
      // o espeto
      const aE = clamp((t - T_CARGA) / 300) * (1 - ease(clamp((t - T_PUXA - 250) / 270)));
      if (aE > 0.01) {
        if (ch > 0 && t < T_AV) { g.save(); g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, 60 * esc); gr.addColorStop(0, 'rgba(' + c1 + ',' + (0.6 * ch).toFixed(2) + ')'); gr.addColorStop(1, 'rgba(' + c1 + ',0)'); g.fillStyle = gr; g.fillRect(tip.x - 60 * esc, tip.y - 60 * esc, 120 * esc, 120 * esc); g.restore(); }
        const vib = t > T_IMP && t < T_PUXA ? Math.sin((t - T_IMP) * 0.09) * 3.5 * Math.exp(-(t - T_IMP) / 280) : 0;
        desenhaEspeto(g, tip.x + px * vib, tip.y + py * vib, ang, len, sw * (0.6 + 0.4 * mat), aE, oni);
      }
      // rachaduras na carta do alvo
      if (rach) {
        const u = clamp((t - rach.t0) / 260), al = 1 - ease(clamp((t - T_PUXA - 100) / 700));
        if (al > 0.02) { g.save(); g.globalAlpha = al; g.beginPath(); g.rect(rt.left + tx, rt.top + ty, rt.width, rt.height); g.clip(); g.translate(E.x + tx, E.y + ty); g.globalCompositeOperation = 'lighter'; desenharRachaduras(g, rach.L, u, 2 * esc, 'rgba(' + c1 + ',.55)', '#ffe2d0'); g.restore(); }
      }
      passoPt(L, dt); desenharPt(g, L);
      passoAneis(g, aneis, dt);
      for (let i = pops.length - 1; i >= 0; i--) {   // onomatopeias e dano
        const p = pops[i], u = (t - p.t0) / p.life; if (u > 1) { pops.splice(i, 1); continue; } if (u < 0) continue;
        g.globalAlpha = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1; texto(g, p.txt, p.x, p.y - p.rise * easeOut(u), p.tam * Math.max(0.3, pop(clamp(u * 6))), p.rot, p.fill, p.stroke, p.sk); g.globalAlpha = 1;
      }
      if (op.titulo !== false && t > 200 && t < 1250) {   // nome do ataque
        const bw = clamp(dist * 0.9 + 200, 320, W * 0.92) * eb / 1.0, bh = 58 * eb;
        faixa(g, clamp((S.x + T.x) / 2, bw / 2, W - bw / 2), Math.max(bh * 0.8, Math.min(ro.top, rt.top) - 28 * eb), Math.min(bw, W * 0.94), bh, 'ESPETO DO MEDO', 'SKEWER OF FEAR', (t - 200) / 260, (t - 980) / 240);
      }
    }
    function limpar() {
      fant.forEach(f => f.el.remove());
      origem.style.translate = ''; origem.style.scale = ''; origem.style.filter = fO0; origem.style.zIndex = z0; origem.style.position = pos0;
      alvo.style.translate = ''; alvo.style.rotate = ''; alvo.style.scale = ''; alvo.style.filter = fA0;
      if (op.onFim) { try { op.onFim(); } catch (x) { console.error(x); } }
    }
    return rodar(FIM, ev, desenhar, limpar, calmo, op).then(() => ({ dano: dano, oni: oni }));
  }
  Efeitos.espetoDoMedo = espetoDoMedo;

  /* ---------------- HABILIDADE: ADRENALINA ONI ---------------- */
  function caminhoEstrela(g, x, y, r, ri, rot) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = rot - Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? ri : r; i ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); }
  function desenharPops(g, pops, t) {   // textos que pulam, sobem e somem
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i], u = (t - p.t0) / p.life; if (u > 1) { pops.splice(i, 1); continue; } if (u < 0) continue;
      g.globalAlpha = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1; texto(g, p.txt, p.x, p.y - (p.rise || 0) * easeOut(u), p.tam * Math.max(0.3, pop(clamp(u * 6))), p.rot || 0, p.fill, p.stroke, p.sk); g.globalAlpha = 1;
    }
  }

  function adrenalinaOni(origem, op) {
    op = Object.assign({ som: true, volume: 0.8, turnos: 3, bonus: 30, aura: true, titulo: true }, op);
    if (!origem) return Promise.resolve(null);
    const calmo = op.calmo != null ? !!op.calmo : calmoSistema, snd = sonoriza(op);
    const ro = caixa(origem), W = global.innerWidth, H = global.innerHeight, C0 = { x: ro.left + ro.width / 2, y: ro.top + ro.height / 2 };
    const esc = clamp(Math.sqrt(ro.width * ro.height) / 260, 0.5, 1.6), eb = clamp(esc, 0.8, 1.4), nT = clamp(op.turnos | 0, 1, 6), bonus = op.bonus;
    const Tb = []; { let a = 600, d = 520; for (let i = 0; i < nT; i++) { Tb.push(a); a += d; d *= 0.88; } }   // batimentos: um por turno de imortalidade, cada vez mais rápidos
    const T_INSP = Tb[nT - 1] + 380, T_EXP = T_INSP + 340, FIM = T_EXP + 2150;
    const bfO = filtroBase(origem), pos0 = origem.style.position, z0 = origem.style.zIndex, fO0 = origem.style.filter;
    if (global.getComputedStyle(origem).position === 'static') origem.style.position = 'relative';
    origem.style.zIndex = 99997;

    let L = [], aneis = [], pops = [], kick = 0, fase = 0, flashC = 0, cc = { x: C0.x, y: C0.y }, auraCtl = null;
    const gm = Array.from({ length: nT }, () => ({ vivo: false, t0: 1e9 })), veias = gerarRachaduras(0, 0, ro.height * 0.6, 7, 4242);
    const R = ro.width * 0.4, sx = clamp(C0.x, R + 6, W - R - 6), sy = Math.max(R * 1.05 + 6, ro.top - R * 0.55);   // onde aparece a estrela da habilidade

    const extra = function (g, tipo) {   // dentro dos quadros de impacto: a estrela de olhos furiosos em silhueta
      const pos = tipo === 'pos'; g.fillStyle = pos ? '#0b0408' : '#fff'; caminhoEstrela(g, cc.x, cc.y - ro.height * 0.05, ro.width * 0.95, ro.width * 0.55, 0.1); g.fill();
      g.fillStyle = pos ? '#d6203c' : '#0b0408';
      for (const s of [-1, 1]) { g.save(); g.translate(cc.x + s * ro.width * 0.24, cc.y - ro.height * 0.02); g.rotate(-s * 0.5); g.beginPath(); g.ellipse(0, 0, ro.width * 0.2, ro.width * 0.11, 0, 0, PI2); g.fill(); g.restore(); }
    };
    const ev = [{ t: 0, fn: () => snd('queda') }, { t: 120, fn: () => snd('monitor', (Tb[0] - 200) / 1000) }, { t: Tb[0] - 60, fn: () => snd('tensao', (T_INSP - Tb[0] + 60) / 1000) }];
    Tb.forEach(function (tb, i) {
      ev.push({ t: tb, fn: P => {
        snd('batida', i); snd('bip'); gm[i].vivo = true; gm[i].t0 = P.t; P.tremor = Math.max(P.tremor, 3 + 2 * i); kick = Math.max(kick, 0.25);
        anel(aneis, cc.x, cc.y, (300 + 70 * i) * esc, '#ff3550', 5 * esc, 0.8, ro.height * 0.18);
        pops.push({ t0: P.t, x: clamp(cc.x + (i % 2 ? 1 : -1) * ro.width * 0.72, 70, W - 70), y: cc.y - ro.height * (0.3 - 0.1 * (i % 3)), txt: 'DOKUN', tam: (30 + 7 * i) * esc, rot: (i % 2 ? 1 : -1) * 0.2, fill: '#fff2cf', stroke: '#7a0f26', life: 560, rise: 14 * esc });
      } });
    });
    ev.push({ t: T_INSP, fn: () => snd('inspira', (T_EXP - T_INSP) / 1000) });
    ev.push({ t: T_EXP - 100, fn: () => snd('silencio') });
    ev.push({ t: T_EXP, fn: P => {
      snd('explode'); snd('pilar'); P.hit(150); P.lento(560, 0.3, 150); P.impacto([['pos', 45], ['neg', 45], ['inv', 45]], cc.x, cc.y, extra); P.tremor = 24; flashC = 1; kick = 1;
      for (let i = 0; i < 16; i++) { const a = -Math.PI / 2 + rnd(-1.1, 1.1), v = rnd(260, 700) * esc; pt(L, { f: 'caco', add: false, cor: Math.random() < 0.6 ? '#5a4a6a' : '#8d8a99', x: cc.x + rnd(-0.45, 0.45) * ro.width, y: cc.y + ro.height * 0.48, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ay: 1100 * esc, atr: 0.4, s: rnd(3, 7) * esc, fim: 0.8, rot: rnd(0, PI2), vr: rnd(-10, 10), life: rnd(700, 1100) }); }   // o chão racha e solta pedras
      anel(aneis, cc.x, cc.y, 1100 * esc, '#fff', 12 * esc, 1, 10); anel(aneis, cc.x, cc.y, 700 * esc, '#ffb23a', 8 * esc, 0.95, 6); anel(aneis, cc.x, cc.y, 420 * esc, '#ff3550', 5 * esc, 0.9, 4);
      for (let i = 0; i < 90; i++) { const a = rnd(0, PI2), v = rnd(200, 760) * esc; pt(L, { f: 'chama', x: cc.x + Math.cos(a) * ro.width * 0.3, y: cc.y + Math.sin(a) * ro.height * 0.3, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 150 * esc, ay: -70 * esc, atr: 2, s: rnd(10, 24) * esc, fim: 0.1, life: rnd(700, 1300) }); }
      for (let i = 0; i < 26; i++) { const a = rnd(0, PI2), v = rnd(250, 800) * esc; pt(L, { f: 'caco', add: false, cor: Math.random() < 0.7 ? '#d6203c' : '#f5dfa8', x: cc.x, y: cc.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 150 * esc, ay: 800 * esc, atr: 0.7, s: rnd(4, 9) * esc, fim: 0.7, rot: rnd(0, PI2), vr: rnd(-12, 12), life: rnd(600, 1100) }); }
      for (let i = 0; i < 60; i++) { const a = rnd(0, PI2), v = rnd(100, 500) * esc; pt(L, { f: 'ponto', cor: '#ffc15a', x: cc.x, y: cc.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80 * esc, ay: -40 * esc, atr: 1, s: rnd(1.5, 3.2) * esc, fim: 0.3, life: rnd(900, 1800) }); }
      for (const s of [-1, 1]) pops.push({ t0: P.t, x: clamp(cc.x + s * ro.width * 0.66, 24, W - 24), y: cc.y, txt: 'GOGOGOGO', tam: 40 * esc, rot: s * 1.5, fill: '#fff2cf', stroke: '#b3122b', life: 1000, rise: 0 });
      if (op.onDespertar) { try { op.onDespertar({ turnos: nT, bonus: bonus }); } catch (x) { console.error(x); } }
    } });
    ev.push({ t: T_EXP + 90, fn: () => snd('estrela') }, { t: T_EXP + 110, fn: () => snd('escudo') }, { t: T_EXP + 70, fn: () => snd('chifres') });
    ev.push({ t: T_EXP + 380, fn: () => { if (op.titulo !== false) snd('faixaOni'); } });
    ev.push({ t: T_EXP + 800, fn: P => {
      snd('mais30');
      pops.push({ t0: P.t, x: cc.x, y: cc.y + ro.height * 0.22, txt: '+' + bonus + ' DANO', tam: 50 * esc, rot: -0.06, fill: '#ffd35a', stroke: '#b3122b', life: 1300, rise: 30 * esc, sk: -0.1 });
      pops.push({ t0: P.t + 150, x: cc.x, y: cc.y + ro.height * 0.36, txt: 'IMORTAL · ' + nT + ' TURNOS', tam: 24 * esc, rot: 0, fill: '#fff2cf', stroke: '#3a3342', life: 1200, rise: 16 * esc });
    } });

    // monitor cardíaco: linha reta (derrotado) e um pico a cada batida; na inspiração, dispara
    const VEL = W / 1500, JAN = 1250;
    function ecgY(s) {
      let y = 0;
      for (let i = 0; i < nT; i++) {
        const d = s - Tb[i], A = ro.height * (0.1 + 0.06 * i / Math.max(1, nT - 1));
        if (d > -140 && d < -70) y -= A * 0.12 * Math.sin((d + 140) / 70 * Math.PI);
        else if (d >= -14 && d < 0) y += A * 0.18 * (d + 14) / 14;
        else if (d >= 0 && d < 16) y += lerp(A * 0.18, -A, d / 16);
        else if (d >= 16 && d < 36) y += lerp(-A, A * 0.38, (d - 16) / 20);
        else if (d >= 36 && d < 50) y += lerp(A * 0.38, 0, (d - 36) / 14);
        else if (d >= 140 && d < 260) y -= A * 0.25 * Math.sin((d - 140) / 120 * Math.PI);
      }
      if (s > T_INSP) { const k = ease(clamp((s - T_INSP) / (T_EXP - T_INSP))); y += ro.height * 0.09 * k * (Math.sin(s * 0.11) * 0.7 + Math.sin(s * 0.037 + 1) * 0.5); }
      return y;
    }
    function monitor(g, c, a, t) {
      if (a <= 0.01) return;
      const base = c.cy + c.h * 0.02, pts = [];
      for (let s = Math.max(0, t - JAN); ; s += 8) { const s2 = Math.min(s, t); pts.push([((s2 * VEL) % (W + 60)) - 30, base + ecgY(s2), (s2 - (t - JAN)) / JAN]); if (s2 >= t) break; }
      if (pts.length < 2) return;
      g.save(); g.beginPath(); g.rect(-40, -40, W + 80, H + 80); hexCarta(g, c.cx, c.cy, c.w * 1.04, c.h * 1.03, 1, true); g.clip('evenodd');   // passa "por trás" da carta
      g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round'; g.lineCap = 'round';
      for (let pass = 0; pass < 2; pass++) {
        g.lineWidth = (pass ? 2.2 : 8) * esc;
        for (let i = 1; i < pts.length; i += 4) {
          const al = a * Math.pow(pts[i][2], 1.4); if (al < 0.02) continue;
          g.strokeStyle = pass ? 'rgba(255,220,210,' + al.toFixed(3) + ')' : 'rgba(255,40,70,' + (0.35 * al).toFixed(3) + ')';
          g.beginPath(); g.moveTo(pts[i - 1][0], pts[i - 1][1]);
          for (let j = i; j < Math.min(pts.length, i + 4); j++) { if (pts[j][0] < pts[j - 1][0]) g.moveTo(pts[j][0], pts[j][1]); else g.lineTo(pts[j][0], pts[j][1]); }
          g.stroke();
        }
      }
      const h = pts[pts.length - 1], gr = g.createRadialGradient(h[0], h[1], 0, h[0], h[1], 16 * esc);
      gr.addColorStop(0, 'rgba(255,240,230,' + a.toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,40,70,0)'); g.fillStyle = gr; g.fillRect(h[0] - 16 * esc, h[1] - 16 * esc, 32 * esc, 32 * esc);
      g.restore();
    }

    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt;
      let nb = 0, nbS = 0; for (let i = 0; i < nT; i++) { if (t >= Tb[i]) nb++; nbS += ease(clamp((t - Tb[i]) / 260)); }
      const pulso = (nb && t < T_INSP) ? Math.exp(-(t - Tb[nb - 1]) / 130) : 0, prog = ease(clamp((t - Tb[0]) / (T_EXP - Tb[0]))), insp = ease(clamp((t - T_INSP) / (T_EXP - T_INSP)));
      const post = t >= T_EXP, tp = t - T_EXP;
      // a carta: derrotada e cinza -> volta a cor a cada batida -> explode em brilho
      const cinza = post ? 0 : clamp(1 - 0.85 * nbS / nT - 0.15 * insp, 0, 1);
      const brilho = post ? 1 + 1.7 * Math.exp(-tp / 300) : 0.55 + 0.3 * nbS / nT + 0.4 * insp + 0.15 * pulso, satur = post ? 1 + 0.5 * Math.exp(-tp / 400) : 1;
      const slump = post ? 0 : 1 - prog, tc = calmo || post ? 0 : (0.4 + 2.6 * insp) + 1.4 * pulso, jx = rnd(-tc, tc), jy = rnd(-tc, tc), dy = 7 * esc * slump;
      const esc2 = post ? 1 + 0.18 * Math.exp(-tp / 220) + 0.035 * (1 - ease(clamp((t - (FIM - 500)) / 500))) : 0.965 + 0.035 * prog + 0.05 * pulso * (1 + 0.35 * nb) - 0.04 * insp;
      origem.style.translate = jx + 'px ' + (dy + jy) + 'px'; origem.style.scale = esc2.toFixed(4); origem.style.rotate = (-3 * slump).toFixed(2) + 'deg';
      origem.style.filter = bfO + 'grayscale(' + cinza.toFixed(3) + ') brightness(' + brilho.toFixed(3) + ') saturate(' + satur.toFixed(2) + ')' + (post ? ' drop-shadow(0 0 ' + (10 + 14 * Math.exp(-tp / 500)).toFixed(1) + 'px rgba(255,70,30,.85))' : '');
      cc = { x: C0.x + jx, y: C0.y + dy + jy };
      const c = { cx: cc.x, cy: cc.y, w: ro.width * esc2, h: ro.height * esc2 };

      // escuridão com holofote e pulsos vermelhos
      const esq = post ? lerp(0.5, 0, ease(clamp(tp / (FIM - T_EXP)))) : ease(clamp(t / 420)) * (0.8 + 0.12 * insp);
      escurecer(g, W, H, esq, [{ x: c.cx, y: c.cy, rx: ro.width * 0.9, ry: ro.height * 0.85 }]);
      vinheta(g, W, H, c.cx, c.cy, Math.min(W, H) * 0.2, Math.hypot(W, H) * 0.6, '200,20,40', clamp(0.45 * pulso + 0.25 * insp));
      monitor(g, c, ease(clamp(t / 300)) * (post ? Math.max(0, 1 - tp / 320) : 1), t);
      // veias de adrenalina se espalhando pela carta
      if (t >= Tb[0] && tp < 500) {
        g.save(); hexCarta(g, c.cx, c.cy, c.w, c.h, 1); g.clip(); g.translate(c.cx, c.cy + c.h * 0.05); g.globalCompositeOperation = 'lighter'; g.globalAlpha = (post ? 1 - ease(clamp(tp / 500)) : 1) * (0.7 + 0.3 * pulso);
        desenharRachaduras(g, veias, ease(clamp(nbS / nT)), 1.6 * esc, 'rgba(255,40,60,.5)', '#ffd9c0'); g.restore();
      }
      // olhos brilhando no meio da carta cinza
      const ei = t < Tb[0] ? 0 : post ? lerp(1, 0.55, ease(clamp(tp / 1600))) : clamp(0.18 + 0.55 * nbS / nT + 0.35 * pulso + 0.3 * insp, 0, 1.2);
      olhosBrilho(g, c, ei, pulso, 0);
      // inspiração: tudo é puxado para o centro
      if (t >= T_INSP && !post) {
        if (dt > 0) for (let i = 0; i < 5; i++) { const a = rnd(0, PI2), d = rnd(c.h * 0.6, c.h * 1.3), x = c.cx + Math.cos(a) * d, y = c.cy + Math.sin(a) * d; pt(L, i % 2 ? { f: 'ponto', cor: '#ff8a3a', x: x, y: y, tx: c.cx, ty: c.cy, k: 5 + 8 * insp, s: rnd(2, 4) * esc, fim: 0.4, life: 330 } : { f: 'caco', add: false, cor: '#d6203c', x: x, y: y, tx: c.cx, ty: c.cy, k: 5 + 8 * insp, s: rnd(4, 7) * esc, fim: 0.5, rot: rnd(0, PI2), vr: 9, life: 330 }); }
        g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(255,200,150,' + (0.8 * (1 - insp * 0.5)).toFixed(2) + ')'; g.lineWidth = 3;
        for (let k = 0; k < 2; k++) { const u = (insp * 1.4 + k * 0.4) % 1; g.beginPath(); g.arc(c.cx, c.cy, lerp(c.h * 1.1, c.h * 0.12, u * u), 0, PI2); g.stroke(); }
        const gr = g.createRadialGradient(c.cx, c.cy, 0, c.cx, c.cy, c.h * 0.4 * insp + 1); gr.addColorStop(0, 'rgba(255,230,190,' + (0.8 * insp).toFixed(2) + ')'); gr.addColorStop(1, 'rgba(255,90,40,0)'); g.fillStyle = gr; g.fillRect(c.cx - c.h, c.cy - c.h, c.h * 2, c.h * 2); g.restore();
      }
      // depois da explosão: chamas, linhas de poder, barreira
      const ch = post ? pop(clamp((tp - 60) / 320)) : 0;
      if (post && dt > 0) {
        chamas(L, c, lerp(200, 70, ease(clamp(tp / 1600))), dt, esc); chamasChifre(L, c, ch, dt, esc, t);
        if (tp < 1000) for (let i = 0; i < 4; i++) pt(L, { f: 'risco', cor: i % 2 ? '#ffd35a' : '#ff6a1a', x: c.cx + rnd(-0.7, 0.7) * c.w, y: c.cy + c.h * rnd(0.1, 0.6), vy: -rnd(500, 1100) * esc, s: rnd(1.4, 3) * esc, a: 0.7, life: rnd(350, 600), len: 0.14 });
      }
      const escA = post ? (tp < 300 ? tp / 300 : lerp(0.95, 0.3, ease(clamp((tp - 300) / 1200)))) : 0;
      fase += dt * (post ? 1.9 : 1.2 + 1.5 * insp); const kk = kick; kick = Math.max(0, kick - dt * 1.6);
      if (post) {
        pilar(g, c, tp / 800, t);   // coluna de fogo
        for (let k = 0; k < 2; k++) {   // onda de choque no chão
          const q = (tp - k * 140) / 650; if (q < 0 || q >= 1) continue; const u = easeOut(q);
          g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(255,' + (k ? 120 : 190) + ',70,' + (0.9 * (1 - q)).toFixed(3) + ')'; g.lineWidth = (7 * (1 - u) + 1) * esc;
          g.beginPath(); g.ellipse(c.cx, c.cy + c.h * 0.5, lerp(c.w * 0.4, c.w * 2.3, u), lerp(c.w * 0.1, c.w * 0.45, u), 0, 0, PI2); g.stroke(); g.restore();
        }
      }
      if (tp >= 0 && tp < 400) escudo(g, c.cx, c.cy, c.w, c.h, 1 - tp / 400, '#fff', t, lerp(1.7, 1, easeOut(tp / 400)));
      estadoOni(g, c, esc, t, fase, gm, escA, kk, post ? 1 : 0.25 * insp, aneis, ch);
      passoPt(L, dt); desenharPt(g, L); passoAneis(g, aneis, dt);
      if (flashC > 0) { g.fillStyle = 'rgba(255,240,210,' + (0.3 * flashC).toFixed(3) + ')'; g.fillRect(0, 0, W, H); flashC = Math.max(0, flashC - dt * 4.5); }
      barras(g, W, H, post ? 1 - ease(clamp(tp / 260)) : ease(clamp((t - 120) / 500)));   // enquadramento de cinema até o despertar
      desenharPops(g, pops, t);
      // estrela da habilidade e faixa com o nome
      if (post && tp > 90 && tp < 1150) {
        const u = (tp - 90) / 1000, q = pop(clamp(u * 5)), grow = 1 + 0.5 * clamp((u - 0.55) / 0.45);
        estrelaOni(g, sx, sy, R * q * grow, (1 - clamp(u * 5)) * 0.8, u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4, 1);
      }
      if (post && op.titulo !== false) { const bw = Math.min(W * 0.94, Math.max(ro.width * 1.9, 320 * eb)), bh = 58 * eb; faixa(g, clamp(C0.x, bw / 2, W - bw / 2), sy + R * 1.15 + bh * 0.5, bw, bh, 'ADRENALINA ONI', 'IMORTAL POR ' + nT + ' TURNOS', (tp - 380) / 260, (tp - (FIM - T_EXP - 600)) / 240); }
    }
    function limpar() {
      origem.style.translate = ''; origem.style.scale = ''; origem.style.rotate = ''; origem.style.filter = fO0; origem.style.zIndex = z0; origem.style.position = pos0;
      if (op.aura !== false && !op.signal?.aborted && !op.encerrar?.()) auraCtl = aura(origem, { turnos: nT, fase: fase, som: op.som, volume: op.volume, morte: op.morte, calmo: calmo });
      if (op.onFim) { try { op.onFim(); } catch (x) { console.error(x); } }
    }
    return rodar(FIM, ev, desenhar, limpar, calmo, op).then(() => ({ turnos: nT, bonus: bonus, aura: auraCtl }));
  }

  /* ---------------- AURA DA IMORTALIDADE (fica acesa durante os turnos) ---------------- */
  function aura(carta, op) {
    op = Object.assign({ som: true, volume: 0.8, turnos: 3, fase: 0, morte: true }, op);
    const snd = sonoriza(op), n0 = clamp(op.turnos | 0, 1, 6), bf = filtroBase(carta), f0 = carta.style.filter;
    const cv = document.createElement('canvas'), g = cv.getContext('2d');
    Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', pointerEvents: 'none', zIndex: 99990 });
    document.body.appendChild(cv);
    let W = 0, H = 0, dpr = 1;
    const gm = Array.from({ length: n0 }, () => ({ vivo: true, t0: -1e9 }));
    let L = [], aneis = [], pops = [], vivo = true, t = 0, fase = op.fase || 0, ult = performance.now(), fim = null, bloq = 0, kick = 0, cL = null, esc = 1, resolverFim, trinca = null;
    const promFim = new Promise(function (r) { resolverFim = r; });
    function parar(valor) { if (!vivo) return; vivo = false; carta.style.filter = f0; cv.remove(); resolverFim(valor); }
    function quebra(i) {   // uma gema se quebra: passou um turno
      if (!cL) return; const o = gemaOrb(cL, i, n0, fase, kick);
      for (let k = 0; k < 12; k++) pt(L, { f: 'caco', add: false, cor: '#d6203c', x: o.x, y: o.y, vx: rnd(-220, 220) * esc, vy: rnd(-260, 60) * esc, ay: 700 * esc, atr: 0.6, s: rnd(3, 7) * esc, fim: 0.5, rot: rnd(0, PI2), vr: rnd(-10, 10), life: rnd(500, 900) });
      anel(aneis, o.x, o.y, 260 * esc, '#ff3550', 4 * esc, 0.9); snd('quebra');
    }
    function quadro(agora) {
      if (!vivo) return;
      const dt = Math.min(0.05, Math.max(0, (agora - ult) / 1000)); ult = agora; t += dt * 1000;
      if (!carta.isConnected) { parar(); return; }
      if (W !== global.innerWidth || H !== global.innerHeight) { W = global.innerWidth; H = global.innerHeight; dpr = Math.min(global.devicePixelRatio || 1, 2); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; }
      const r = caixa(carta), c = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height }; cL = c; esc = clamp(Math.sqrt(r.width * r.height) / 260, 0.5, 1.6);
      const sai = fim ? clamp((t - fim.t0) / 700) : 0, ramp = clamp(t / 600) * (1 - sai);
      fase += dt * 1.9; kick = Math.max(0, kick - dt * 1.6); bloq = Math.max(0, bloq - dt * 2.2);
      if (r.width > 0) { chamas(L, c, 70 * (0.4 + 0.6 * ramp) * (1 - sai), dt, esc); chamasChifre(L, c, ramp * 0.9, dt * 0.6, esc, t); }
      passoPt(L, dt);
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      g.save(); if (global.GoghosCardShape) global.GoghosCardShape.behind(g, carta);   // arena: a aura fica atrás das cartas da frente
      estadoOni(g, c, esc, t, fase, gm, (0.3 + 0.7 * bloq) * (1 - sai), kick, ramp, aneis, ramp * 0.9);
      if (trinca) {   // a barreira racha com o golpe e se fecha de novo
        const u = (t - trinca.t0) / 650;
        if (u >= 1) trinca = null;
        else {
          const abre = ease(clamp(u * 5)) * (1 - ease(clamp((u - 0.4) / 0.6)));
          g.save(); hexCarta(g, c.cx, c.cy, c.w * 1.06, c.h * 1.04, 1); g.clip(); g.translate(trinca.x, trinca.y); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(1.4 - u);
          desenharRachaduras(g, trinca.L, abre, 1.8 * esc, 'rgba(255,150,60,.6)', '#fff4dc'); g.restore();
        }
      }
      desenharPt(g, L); passoAneis(g, aneis, dt); desenharPops(g, pops, t);
      g.restore();
      carta.style.filter = sai < 0.98 ? bf + (bloq > 0.02 ? 'brightness(' + (1 + 0.55 * bloq).toFixed(3) + ') ' : '') + 'drop-shadow(0 0 ' + (10 + 4 * Math.sin(t / 160) + 14 * bloq).toFixed(1) + 'px rgba(255,70,30,' + (0.8 * (1 - sai)).toFixed(2) + '))' : f0;
      if (fim && sai >= 1) { parar(op.morte !== false ? morteDoDaztirry(carta, { som: op.som, volume: op.volume, calmo: op.calmo }) : undefined); return; }
      global.requestAnimationFrame(quadro);
    }
    function terminar() {   // fim da imortalidade
      if (fim || !vivo) return; fim = { t0: t }; snd('fimAura');
      if (cL) for (const s of [-1, 1]) {   // os chifres se desfazem
        const p = pontaChifre(cL, s, 0.9, t);
        for (let i = 0; i < 9; i++) { const u = Math.random(), x = lerp(p.x, p.bx, u), y = lerp(p.y, p.by, u); pt(L, i % 3 ? { f: 'chama', x: x, y: y, vx: s * rnd(20, 90) * esc, vy: -rnd(20, 120) * esc, atr: 1.2, s: rnd(6, 12) * esc, fim: 0.1, life: rnd(400, 700) } : { f: 'caco', add: false, cor: '#3a3342', x: x, y: y, vx: s * rnd(40, 160) * esc, vy: -rnd(60, 180) * esc, ay: 800 * esc, atr: 0.5, s: rnd(3, 6) * esc, fim: 0.6, rot: rnd(0, PI2), vr: rnd(-10, 10), life: rnd(600, 900) }); }
      }
      if (cL) { anel(aneis, cL.cx, cL.cy, 500 * esc, '#7a0f26', 8 * esc, 0.9, 10); for (let i = 0; i < 14; i++) pt(L,{ f: 'fumaca', add: false, cor: 'rgba(44,14,66,A)', x: cL.cx + rnd(-0.5, 0.5) * cL.w, y: cL.cy + rnd(-0.4, 0.5) * cL.h, vx: rnd(-40, 40) * esc, vy: -rnd(30, 90) * esc, atr: 1, s: rnd(9, 18) * esc, fim: 2, life: rnd(600, 1000) }); }
    }
    const api = {
      turno: function (restantes) {
        restantes = clamp(restantes | 0, 0, n0); let mudou = false;
        gm.forEach(function (m, i) { if (i >= restantes && m.vivo) { m.vivo = false; quebra(i); mudou = true; } });
        if (restantes <= 0) terminar();
        else if (mudou && cL && vivo && !fim) pops.push({ t0: t + 120, x: cL.cx, y: cL.cy - cL.h * 0.5 - 14 * esc, txt: restantes + (restantes === 1 ? ' TURNO' : ' TURNOS'), tam: 22 * esc, rot: -0.05, fill: '#fff2cf', stroke: '#7a0f26', life: 950, rise: 18 * esc });   // quanto ainda falta
        return api;
      },
      bloquear: function () {   // tentaram eliminar o Daztirry e não conseguiram
        if (!vivo || fim || !cL) return api;
        trinca = { L: gerarRachaduras(0, 0, cL.h * 0.55, 8, (Math.random() * 1e6) | 0), t0: t, x: cL.cx + rnd(-0.15, 0.15) * cL.w, y: cL.cy - cL.h * 0.05 };
        bloq = 1; kick = Math.max(kick, 0.3); snd('bloqueia'); anel(aneis, cL.cx, cL.cy, 700 * esc, '#ffb060', 6 * esc, 1, cL.h * 0.3);
        for (let i = 0; i < 16; i++) { const a = rnd(0, PI2), v = rnd(300, 900) * esc; pt(L, { f: 'risco', cor: i % 2 ? '#fff' : '#ffb02e', x: cL.cx + Math.cos(a) * cL.w * 0.5, y: cL.cy + Math.sin(a) * cL.h * 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 2, s: 2.4 * esc, life: rnd(250, 450), len: 0.04 }); }
        pops.push({ t0: t, x: cL.cx, y: cL.cy - cL.h * 0.1, txt: 'IMORTAL!', tam: 40 * esc, rot: -0.08, fill: '#fff2cf', stroke: '#b3122b', life: 800, rise: 24 * esc, sk: -0.1 });
        return api;
      },
      parar: function () { parar(); return api; },   // remove a aura na hora (sem a morte)
      get ativo() { return vivo; },
      fim: promFim
    };
    global.requestAnimationFrame(quadro);
    return api;
  }

  /* ---------------- MORTE: VIRA PÓ E O VENTO LEVA ---------------- */
  function pixelar(carta, ro) {   // lê a arte (<img>) da carta; sem imagem legível, usa o contorno hexagonal da carta
    const dpr = Math.min(global.devicePixelRatio || 1, 2), bw = Math.max(1, Math.round(ro.width * dpr)), bh = Math.max(1, Math.round(ro.height * dpr));
    let base = document.createElement('canvas'); base.width = bw; base.height = bh; let b = base.getContext('2d', { willReadFrequently: true });
    const imgs = carta.tagName === 'IMG' ? [carta] : Array.from(carta.querySelectorAll('img, .original-card image')); let desenhou = false, dados = null;
    imgs.forEach(function (im) { if (im.href?.baseVal || (im.complete && im.naturalWidth > 0)) { const r = im.getBoundingClientRect(); try { b.drawImage(im, (r.left - ro.left) * dpr, (r.top - ro.top) * dpr, r.width * dpr, r.height * dpr); desenhou = true; } catch (e) {} } });
    if (desenhou) { try { dados = b.getImageData(0, 0, bw, bh); } catch (e) { dados = null; } }
    if (!dados) {   // imagem de outra origem (canvas "contaminado") ou sem imagem: recomeça num canvas limpo
      base = document.createElement('canvas'); base.width = bw; base.height = bh; b = base.getContext('2d', { willReadFrequently: true }); hexCarta(b, bw / 2, bh / 2, bw * 0.96, bh * 0.96, 1); const gr = b.createLinearGradient(0, 0, 0, bh); gr.addColorStop(0, '#5a4a6a'); gr.addColorStop(1, '#2a2433');
      b.fillStyle = gr; b.fill(); b.lineWidth = bw * 0.03; b.strokeStyle = '#8d8a99'; b.stroke(); dados = b.getImageData(0, 0, bw, bh);
    }
    return { base: base, b: b, dados: dados, dpr: dpr, bw: bw, bh: bh };
  }
  function morteDoDaztirry(carta, op) {
    op = Object.assign({ som: true, volume: 0.8, manter: true }, op);
    if (!carta) return Promise.resolve(null);
    const calmo = op.calmo != null ? !!op.calmo : calmoSistema, snd = sonoriza(op), ro = carta.getBoundingClientRect(), W = global.innerWidth, H = global.innerHeight, C0 = { x: ro.left + ro.width / 2, y: ro.top + ro.height / 2 };
    const F0 = caixa(carta), esc = clamp(Math.sqrt(ro.width * ro.height) / 260, 0.5, 1.6), vis0 = carta.style.visibility, fO0 = carta.style.filter, bfO = filtroBase(carta);
    const ang = typeof op.vento === 'number' ? op.vento : op.vento === 'esquerda' ? Math.PI - 0.2 : op.vento === 'direita' ? -0.2 : (C0.x < W / 2 ? -0.2 : Math.PI - 0.2);   // o vento sopra para onde a carta tem mais espaço
    const wx = Math.cos(ang), wy = Math.sin(ang), px = pixelar(carta, ro), d = px.dados.data, dpr = px.dpr;
    const step = clamp(Math.sqrt(ro.width * ro.height / (calmo ? 2600 : 5200)), 3, 8), nx = Math.ceil(ro.width / step), ny = Math.ceil(ro.height / step);
    const Lw = Math.abs(wx) * ro.width + Math.abs(wy) * ro.height, TSW = 1400, T_C = 1000, cel = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {   // cada célula da arte vira um grão de pó
      const cx = (i + 0.5) * step, cy = (j + 0.5) * step, k = (Math.min(px.bh - 1, Math.floor(cy * dpr)) * px.bw + Math.min(px.bw - 1, Math.floor(cx * dpr))) * 4;
      if (d[k + 3] < 12) continue;
      const r = d[k], g = d[k + 1], bl = d[k + 2], l = Math.round((0.2126 * r + 0.7152 * g + 0.0722 * bl) * 0.6), dd = (cx - ro.width / 2) * wx + (cy - ro.height / 2) * wy;
      const la = Math.min(255, Math.round(75 + l * 1.15));   // cinza de cinza: mais claro que a carta, para o pó aparecer no escuro
      cel.push({ x: cx, y: cy, cor: 'rgb(' + la + ',' + la + ',' + la + ')', cor0: 'rgb(' + r + ',' + g + ',' + bl + ')', vivo: r > 150 && g < 100 && bl < 110,
        t: T_C + clamp((dd + Lw / 2) / Lw) * TSW * 0.8 + rnd(0, TSW * 0.35) + Math.sin(cx * 0.09) * Math.cos(cy * 0.07) * 120 });   // a frente de poeira avança contra o vento
    }
    for (let k = 0; k < d.length; k += 4) { const l = (0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]) * 0.6; d[k] = d[k + 1] = d[k + 2] = l; }   // o que resta da carta vira cinza
    px.b.putImageData(px.dados, 0, 0);
    cel.sort(function (a, b) { return a.t - b.t; });
    const FIM = Math.ceil((cel.length ? cel[cel.length - 1].t : T_C) + 1800), veias = gerarRachaduras(0, 0, ro.height * 0.62, 9, 777), T_MEM = FIM - 900;
    // os olhos são a última coisa a sumir: ficam acesos até a poeira passar por eles, piscam e viram duas brasas que o vento leva
    const T_FECHA = Math.min(T_MEM - 650, Math.max.apply(null, OLHOS.map(function (e) { const dd = (e[0] - 0.5) * ro.width * wx + (e[1] - 0.5) * ro.height * wy; return T_C + clamp((dd + Lw / 2) / Lw) * TSW * 0.8 + TSW * 0.18; })) + 380);
    let L = [], PS = [], ci = 0, flash = 0, esfarelando = false, brasas = null;
    const ev = [{ t: 0, fn: () => snd('ultima') }, { t: 300, fn: () => snd('estala') }, { t: 470, fn: () => snd('estala') }, { t: 640, fn: () => snd('estala') }, { t: 790, fn: () => snd('estala') }, { t: T_C - 40, fn: () => snd('silencio') },
      { t: T_C, fn: P => { P.hit(90); flash = 1; esfarelando = true; carta.style.visibility = 'hidden'; carta.style.translate = ''; snd('poeira', (FIM - T_C) / 1000); snd('vento', (FIM - T_C) / 1000); } },
      { t: T_FECHA, fn: () => snd('olhosFecham') },
      { t: T_FECHA + 170, fn: () => { brasas = OLHOS.map(function (e, k) { return { x: ro.left + e[0] * ro.width, y: ro.top + e[1] * ro.height, vx: wx * 60, vy: wy * 60 - 20, ph: k * 2.1, vivo: true }; }); } },
      { t: T_MEM, fn: () => {
        snd('memoria'); snd('brasa');
        if (brasas) brasas.forEach(function (b) { if (!b.vivo) return; b.vivo = false; for (let i = 0; i < 6; i++) { const a = rnd(0, PI2), v = rnd(30, 110) * esc; pt(L, { f: i ? 'ponto' : 'faisca', cor: i ? '#ff9a7a' : '#fff', x: b.x, y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 2, s: i ? rnd(1, 2) * esc : 9 * esc, fim: 0.2, life: rnd(400, 700) }); } });
      } }];

    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt;
      if (t < T_C) {   // últimos instantes: a carta vira cinza e treme
        const ga = ease(clamp((t - 100) / 700)), tr = calmo ? 0 : (t > 250 ? 1.6 * Math.min(1, (t - 250) / 400) * (1 - ga * 0.5) : 0.4);
        carta.style.translate = rnd(-tr, tr) + 'px ' + rnd(-tr, tr) + 'px'; carta.style.filter = bfO + 'grayscale(' + ga.toFixed(3) + ') brightness(' + (1 - 0.4 * ga).toFixed(3) + ')';
      }
      const escA = ease(clamp(t / 600)) * (t < FIM - 900 ? 1 : 1 - ease(clamp((t - (FIM - 900)) / 700))) * 0.55;
      escurecer(g, W, H, escA, [{ x: C0.x, y: C0.y, rx: ro.width * 0.9, ry: ro.height * 0.85 }]);
      if (esfarelando) {
        while (ci < cel.length && cel[ci].t <= t) {   // solta os grãos: apaga a célula da carta e cria a partícula
          const c = cel[ci++], q = Math.floor((c.x - step / 2) * dpr), w = Math.ceil(step * dpr) + 1; px.b.clearRect(q, Math.floor((c.y - step / 2) * dpr), w, w);
          PS.push({ x: ro.left + c.x, y: ro.top + c.y, vx: wx * rnd(30, 140) + rnd(-40, 40), vy: wy * rnd(30, 140) + rnd(-70, 10), s: step * rnd(0.8, 1.25), cor: c.vivo ? c.cor0 : c.cor, ember: c.vivo || Math.random() < 0.05, vivo: c.vivo, age: 0, life: rnd(800, 1700), ph: rnd(0, PI2), f: rnd(0.6, 1.4) });
          if (Math.random() < 0.04) pt(L, { f: 'ponto', cor: '#ff9a3a', x: ro.left + c.x, y: ro.top + c.y, vx: wx * rnd(80, 260) + rnd(-60, 60), vy: wy * rnd(80, 260) - rnd(10, 90), ax: wx * 500, ay: wy * 500 - 60, atr: 0.5, s: rnd(1.2, 2.6) * esc, fim: 0.3, life: rnd(700, 1400) });
          if (c.vivo && Math.random() < 0.5) pt(L, { f: 'caco', add: false, cor: '#d6203c', x: ro.left + c.x, y: ro.top + c.y, vx: wx * rnd(100, 300), vy: wy * rnd(100, 300) - rnd(0, 120), ax: wx * 400, ay: wy * 400 + 120, atr: 0.4, s: rnd(3, 5) * esc, fim: 0.5, rot: rnd(0, PI2), vr: rnd(-8, 8), life: rnd(800, 1500) });
        }
        if (ci < cel.length) g.drawImage(px.base, ro.left, ro.top, ro.width, ro.height);   // o que ainda não virou pó
      }
      if (t > 250 && t < T_C + 450) {   // rachaduras de luz
        const u = ease(clamp((t - 250) / 650)), al = (t < T_C ? 1 : 1 - (t - T_C) / 450) * (0.75 + 0.25 * Math.sin(t / 60));
        g.save(); hexCarta(g, F0.left + F0.width / 2, F0.top + F0.height / 2, F0.width, F0.height, 1); g.clip(); g.translate(C0.x, C0.y + ro.height * 0.05); g.globalCompositeOperation = 'lighter'; g.globalAlpha = al;
        desenharRachaduras(g, veias, u, 2 * esc, 'rgba(255,40,60,.55)', '#ffe2d0'); g.restore();
      }
      if (t >= T_C && dt > 0 && t < FIM - 1200) for (let i = 0; i < 2; i++) {   // linhas de vento
        const dist = rnd(120, 420), off = rnd(-1, 1) * ro.height * 0.9, v = rnd(1100, 2000);
        pt(L, { f: 'risco', cor: 'rgb(255,235,215)', x: C0.x - wx * dist - wy * off, y: C0.y - wy * dist + wx * off, vx: wx * v, vy: wy * v, s: rnd(1, 2.4), a: 0.28, life: rnd(420, 760), len: rnd(0.07, 0.12) });
      }
      // o pó, levado pelo vento com rajadas e turbulência
      const k = Math.min(1, 1.7 * dt);
      for (let i = PS.length - 1; i >= 0; i--) {
        const p = PS[i]; p.age += dt * 1000; if (p.age >= p.life) { PS[i] = PS[PS.length - 1]; PS.pop(); continue; }
        const tt = p.age / 1000, vmax = 620 * esc * p.f, tur = Math.sin(tt * 5.5 + p.ph) * 190 * esc * p.f;
        p.vx += (wx * vmax - wy * tur - p.vx) * k; p.vy += (wy * vmax + wx * tur - 90 * esc * p.f - p.vy) * k; p.x += p.vx * dt; p.y += p.vy * dt;
      }
      for (let pass = 0; pass < 2; pass++) {
        g.globalCompositeOperation = pass ? 'lighter' : 'source-over'; g.globalAlpha = 1;
        for (const p of PS) {
          const u = p.age / p.life, s = p.s * (1 - 0.65 * u * u), al = u < 0.5 ? 1 : Math.max(0, 1 - Math.pow((u - 0.5) / 0.5, 1.3));
          if (!pass) { if (p.ember) continue; g.globalAlpha = al; g.fillStyle = p.cor; g.fillRect(p.x - s / 2, p.y - s / 2, s + Math.abs(p.vx) * 0.012, s + Math.abs(p.vy) * 0.012); }
          else if (p.ember) { g.fillStyle = 'rgba(255,' + Math.round(lerp(p.vivo ? 90 : 160, 40, u)) + ',35,' + (al * 0.5).toFixed(2) + ')'; g.beginPath(); g.arc(p.x, p.y, s * 0.95, 0, PI2); g.fill(); }
          else if (p.age < 200) { const q = 1 - p.age / 200; g.fillStyle = 'rgba(255,' + Math.round(90 + 70 * q) + ',50,' + (0.3 * q * q).toFixed(3) + ')'; g.fillRect(p.x - s * 0.7, p.y - s * 0.7, s * 1.4, s * 1.4); }   // borda em brasa onde a carta está se desfazendo
        }
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      // os olhos ainda acesos (ficam por último) e as duas brasas
      const ei = t < 120 ? 0 : t < T_C ? 0.35 + 0.75 * ease(clamp((t - 120) / 800)) : 1.15 + 0.1 * Math.sin(t / 70);
      olhosBrilho(g, { cx: C0.x, cy: C0.y, w: ro.width, h: ro.height }, ei, 0, ease(clamp((t - T_FECHA) / 170)));
      if (brasas) {
        g.save(); g.globalCompositeOperation = 'lighter';
        for (const b of brasas) {
          if (!b.vivo) continue;
          const vm = 260 * esc, tur = Math.sin(t / 260 + b.ph) * 90 * esc, k2 = Math.min(1, 1.2 * dt);
          b.vx += (wx * vm - wy * tur - b.vx) * k2; b.vy += (wy * vm + wx * tur - 50 * esc - b.vy) * k2; b.x += b.vx * dt; b.y += b.vy * dt;
          const q = clamp(1 - (t - T_FECHA - 170) / Math.max(400, T_MEM - T_FECHA - 170)) * 0.6 + 0.4, r = 14 * esc * q, gr = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
          gr.addColorStop(0, 'rgba(255,230,210,.95)'); gr.addColorStop(0.3, 'rgba(255,70,80,.75)'); gr.addColorStop(1, 'rgba(255,40,60,0)'); g.fillStyle = gr; g.fillRect(b.x - r, b.y - r, r * 2, r * 2);
          if (dt > 0 && Math.random() < 0.5) pt(L, { f: 'ponto', cor: '#ff6a6a', x: b.x, y: b.y, vx: -b.vx * 0.1, vy: -b.vy * 0.1, s: rnd(1, 2) * esc, fim: 0.2, life: rnd(250, 450) });
        }
        g.restore();
      }
      if (t > T_MEM && t < T_MEM + 850) {   // um último contorno de luz onde ele estava
        const u = (t - T_MEM) / 850;
        g.save(); g.globalCompositeOperation = 'lighter'; hexCarta(g, F0.left + F0.width / 2, F0.top + F0.height / 2 - 18 * esc * easeOut(u), F0.width, F0.height, 1 + 0.06 * easeOut(u));
        g.strokeStyle = 'rgba(255,225,210,' + (0.4 * (1 - u)).toFixed(3) + ')'; g.lineWidth = 2 * esc; g.stroke(); g.restore();
      }
      passoPt(L, dt); desenharPt(g, L);
      if (flash > 0) { g.fillStyle = 'rgba(255,235,220,' + (0.22 * flash).toFixed(3) + ')'; g.fillRect(0, 0, W, H); flash = Math.max(0, flash - dt * 4); }
    }
    function limpar() {
      carta.style.translate = ''; carta.style.filter = fO0; carta.style.visibility = op.manter !== false ? 'hidden' : vis0;
      if (op.onFim) { try { op.onFim(); } catch (x) { console.error(x); } }
    }
    return rodar(FIM, ev, desenhar, limpar, calmo, op).then(() => ({ restaurar: function () { carta.style.visibility = vis0; carta.style.filter = fO0; carta.style.translate = ''; } }));
  }
  Efeitos.adrenalinaOni = adrenalinaOni;
  Efeitos.morteDoDaztirry = morteDoDaztirry;
  Efeitos.adrenalinaOni.aura = aura;
})(window);
