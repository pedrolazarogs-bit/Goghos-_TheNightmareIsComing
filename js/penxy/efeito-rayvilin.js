/* Integrado à arena GOGHOS (v0.73.0): cancelamento e pausa da arena, mira na moldura pintada da carta (GoghosCardShape),
   estátua recortada na arte real da carta em SVG e promessas que sempre terminam (executar/remover). */
/*!
 * Efeitos da RAYVILIN, a Górgona (JS puro, sem áudio externo: tudo desenhado em canvas e sintetizado com Web Audio)
 *   Mitologia grega: templo com colunas jônicas e a grega dourada, quadros de impacto em estilo vaso de figuras negras,
 *   placa de mármore com o nome do golpe, cabeleira de serpentes, olhar petrificante, estátua de mármore, dado das Moiras,
 *   escudo de bronze de Perseu (com a coruja de Atena) quando o alvo resiste, lira e coro no som.
 *
 *   Oxtail ........ Efeitos.oxtail(cartaRayvilin, cartaAlvo, opções)       ataque (130): o açoite do rabo de serpente
 *   Estátua ....... Efeitos.estatua(cartaRayvilin, cartaAlvo, opções)      passiva: as Moiras lançam o dado; 1, 2 ou 3 petrifica o alvo em mármore
 *                   Efeitos.estatua.quebrar(cartaAlvo)                      um aliado quebra a maldição a tempo (rachaduras douradas, "LIBERTO!")
 *                   Efeitos.estatua.executar(cartaRayvilin, cartaAlvo)      não quebrou a tempo: o açoite inevitável despedaça a estátua
 *
 *   const r = await Efeitos.estatua(rayvilin, inimigo);            // { dado: 2, petrificado: true }   (4, 5 ou 6: o escudo de bronze devolve o olhar)
 *   if (r.petrificado) {                                           // o alvo vira estátua: sem agir
 *     await Efeitos.estatua.quebrar(inimigo);                      // …se um aliado conseguir quebrar antes do próximo turno
 *     // ou, no turno da Rayvilin:  await Efeitos.estatua.executar(rayvilin, inimigo);  // a carta é eliminada
 *   }
 *   Efeitos.estatua.rolar();    // { dado, petrificado } sorteado pela regra, se você quiser decidir antes e passar { dado }
 *   Efeitos.estatua.petrificado(carta)   // true enquanto a carta estiver em mármore
 *
 * Opções gerais: som (true) · volume (0.8) · titulo (true, ou um texto seu para a placa) · calmo (segue prefers-reduced-motion)
 *   mira {x,y}: onde acerta no alvo (frações 0–1 da carta). Os pontos de partida já vêm calibrados na arte da carta da Rayvilin:
 *   oxtail/executar: ponto (de onde sai o rabo; padrão a serpente enrolada) · estatua: olhos [{x,y},{x,y}] (padrão os dois olhos dela;
 *   passar ponto usa um olho só), icone {x,y} (a estrela da passiva, que acende; false desliga) e cobra {x,y} (o olho da serpente do ombro; false desliga)
 * oxtail: dano (número mostrado, ex.: 130) · onImpacto() · onFim()
 * estatua: dado (força um valor de 1 a 6; sem isso sorteia) · onDado({dado, petrificado}) · onImpacto({dado, petrificado}) · retorna Promise<{ dado, petrificado }>
 * executar: onImpacto() · restaurar (false: a carta fica oculta no fim, o jogo remove; true: reexibe, útil em testes)
 * A estátua usa a arte da carta (um <img> PNG/WebP com fundo transparente dentro do elemento) e preserva o desenho em mármore;
 *   sem <img>, a carta vira um bloco de mármore. O elemento do alvo não deve ter overflow:hidden.
 * Efeitos.estatua.remover(carta) limpa tudo (e reexibe a carta). O som só toca depois de um toque/clique do jogador.
 * Fonte das placas: usa "Cinzel" se a página tiver essa fonte (Google Fonts); senão, uma serifada clássica do sistema.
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
  const pop = u => { const c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
  const sr = seed => { let s = (seed | 0) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; }; };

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
  function escurecer(g, W, H, a, buracos) {   // escurece a tela deixando "holofotes" sobre as cartas
    if (a <= 0.01) return;
    g.save(); g.globalAlpha = a; g.fillStyle = '#06080f'; g.fillRect(0, 0, W, H);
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
  function brilhoKira(g, x, y, r, rot, a) {   // "kira": brilho de estrela (no distintivo e nos olhos)
    if (a <= 0.01 || r <= 0.5) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a);
    const gr = g.createRadialGradient(x, y, 0, x, y, r * 1.6); gr.addColorStop(0, 'rgba(255,250,225,.9)'); gr.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = gr; g.fillRect(x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2);
    g.translate(x, y); g.rotate(rot); faisca(g, 0, 0, r, '#fff'); g.rotate(Math.PI / 4); faisca(g, 0, 0, r * 0.45, '#fff8dc');
    g.restore();
  }


  /* ---------------- PARTÍCULAS ---------------- */
  function pt(L, o) { L.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, atr: 0, life: 600, age: 0, s: 6, fim: 0, rot: 0, vr: 0, cor: '#fff', f: 'ponto', add: true, a: 1, len: 0.05 }, o)); }
  function passoPt(L, dt) {
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i]; p.age += dt * 1000;
      if (p.age >= p.life) { L.splice(i, 1); continue; }
      p.vx += p.ax * dt; p.vy += p.ay * dt; const d = Math.exp(-p.atr * dt); p.vx *= d; p.vy *= d;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    }
  }
  function desenharPt(g, L) {
    for (const p of L) {
      const u = p.age / p.life, s = Math.max(0.1, p.s * lerp(1, p.fim, u)), al = clamp(p.a * (1 - u));
      g.globalCompositeOperation = p.add ? 'lighter' : 'source-over';
      if (p.f === 'risco') { g.globalAlpha = al; g.strokeStyle = p.cor; g.lineWidth = s; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * p.len, p.y - p.vy * p.len); g.stroke(); g.globalAlpha = 1; }
      else if (p.f === 'caco') {
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = al; g.fillStyle = p.cor; g.strokeStyle = 'rgba(10,6,20,.9)'; g.lineWidth = Math.max(1, s * 0.2); g.lineJoin = 'round';
        g.beginPath(); g.moveTo(0, -s * 1.3); g.lineTo(s * 0.6, 0); g.lineTo(0, s * 0.8); g.lineTo(-s * 0.6, 0); g.closePath(); g.fill(); if (p.add === false) g.stroke(); g.restore();
      }
      else if (p.f === 'gota') {   // gota de veneno, esticada na direção do movimento
        g.save(); g.translate(p.x, p.y); g.rotate(Math.atan2(p.vy, p.vx)); g.globalAlpha = al; g.fillStyle = p.cor; g.strokeStyle = 'rgba(20,40,10,.8)'; g.lineWidth = Math.max(1, s * 0.25);
        g.beginPath(); g.ellipse(0, 0, s * (1.2 + Math.min(1.5, Math.hypot(p.vx, p.vy) / 600)), s * 0.7, 0, 0, PI2); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(s * 0.3, -s * 0.2, s * 0.22, 0, PI2); g.fill(); g.restore();
      }
      else if (p.f === 'folha') {   // folha de oliveira
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = al; g.fillStyle = p.cor; g.beginPath(); g.ellipse(0, 0, s * 1.5, s * 0.45, 0, 0, PI2); g.fill();
        g.strokeStyle = 'rgba(40,60,20,.6)'; g.lineWidth = Math.max(0.8, s * 0.12); g.beginPath(); g.moveTo(-s * 1.4, 0); g.lineTo(s * 1.4, 0); g.stroke(); g.restore();
      }
      else if (p.f === 'faisca') { g.globalAlpha = al; faisca(g, p.x, p.y, s, p.cor); g.globalAlpha = 1; }
      else if (p.f === 'fumaca') {   // fumaça macia
        const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, s * 1.3); gr.addColorStop(0, p.cor.replace('A', (al * 0.62).toFixed(3))); gr.addColorStop(0.55, p.cor.replace('A', (al * 0.4).toFixed(3))); gr.addColorStop(1, p.cor.replace('A', '0'));
        g.fillStyle = gr; g.fillRect(p.x - s * 1.3, p.y - s * 1.3, s * 2.6, s * 2.6);
      }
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


  /* ---------------- O DADO (D6 em 3D) ---------------- */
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
      g.fillStyle = 'rgb(' + Math.round(DADO.face[0] * sh) + ',' + Math.round(DADO.face[1] * sh) + ',' + Math.round(DADO.face[2] * sh) + ')'; g.fill();
      g.lineWidth = Math.max(1.5, s * 0.075); g.strokeStyle = DADO.borda; g.stroke();
      const rp = h * (F.v === 1 ? 0.28 : 0.17);
      g.fillStyle = F.v === 1 ? DADO.um : DADO.pip;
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
      g.save(); g.fillStyle = 'rgba(30,16,8,' + (0.3 * (1 - 0.6 * alto) * Math.min(1, p * 3)).toFixed(3) + ')'; g.beginPath(); g.ellipse(x, Z.y + dS * 0.58, dS * 0.55 * (1 - 0.45 * alto), dS * 0.14 * (1 - 0.45 * alto), 0, 0, PI2); g.fill(); g.restore();   // sombra no chão
      dado3d(g, x, y, dS * k, R, brilho, cor);
    };
    return D;
  }
  function lugarDoDado(A, B, dS, W, H) {   // onde o dado para: no meio das cartas, um pouco acima da linha de tiro
    const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, dx = B.x - A.x, dy = B.y - A.y, l = Math.hypot(dx, dy) || 1;
    let qx = -dy / l, qy = dx / l; if (qy > 0) { qx = -qx; qy = -qy; }   // de preferência para cima
    if (Math.abs(qy) < 0.3 && (W / 2 - mx) * qx < 0) { qx = -qx; qy = -qy; }   // cartas uma em cima da outra: o dado vai para o lado com mais tela
    const k = dS * 2.2;
    return { x: clamp(mx + qx * k, dS * 1.2, W - dS * 1.2), y: clamp(my + qy * k, dS * 1.6 + 60, H - dS * 2) };
  }


  /* ---------------- SOM: BASE ---------------- */
  let ac, bus, volAtual = 0.8, ruido;
  function audio(vol) {
    const C = global.AudioContext || global.webkitAudioContext;
    if (!C) return null;
    if (!ac) {
      ac = new C(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.2;
      const mestre = ac.createGain(), lim = ac.createWaveShaper(), cl = new Float32Array(2048); mestre.gain.value = 0.85; for (let i = 0; i < 2048; i++) cl[i] = Math.tanh(1.5 * (i / 1023.5 - 1)); lim.curve = cl;   // limitador suave: nunca estoura
      bus = ac.createGain(); bus.connect(comp); comp.connect(mestre); mestre.connect(lim); lim.connect(ac.destination);
      const n = Math.floor(ac.sampleRate * 2.4), ir = ac.createBuffer(2, n, ac.sampleRate);   // eco de templo de pedra
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
      const cv = ac.createConvolver(); cv.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.26; bus.connect(cv); cv.connect(wet); wet.connect(comp);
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
  function cristal(t, f, vol, dur) { dur = dur || 1.1; [1, 2.756, 5.404].forEach(function (m, i) { if (f * m < 15000) tom(t, 'sine', f * m, f * m, dur / (1 + i * 0.8), vol / (1 + i * 0.7)); }); }
  function fogo(t, dur, vol, freq) {   // crepitar (faíscas)
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = bufRuido(); s.loop = true; f.type = 'bandpass'; f.frequency.value = freq || 2200; f.Q.value = 0.6; g.gain.setValueAtTime(0.0001, t);
    for (let x = 0; x < dur; x += 0.028) g.gain.setValueAtTime(Math.max(0.0001, Math.pow(Math.random(), 2.2) * vol * (1 - x / dur * 0.7)), t + x);
    g.gain.setValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  function duck(t, dur, resto) {   // "silêncio" antes do choque: abaixa tudo por um instante
    bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(volAtual, t); bus.gain.linearRampToValueAtTime(volAtual * resto, t + 0.015);
    bus.gain.setValueAtTime(volAtual * resto, t + dur); bus.gain.linearRampToValueAtTime(volAtual, t + dur + 0.03);
  }


  /* ---------------- MOTOR DE CENA ---------------- */
  function rodar(FIM, evs, desenhar, limpar, calmo, op) {   // linha do tempo + hit-stop + câmera lenta + quadros de impacto + tela em sépia
    op = op || {};   // arena: signal (ação cancelada), encerrar (efeitos desligados) e pausado (pausa, janela aberta, aba oculta)
    return new Promise(function (resolve) {
      const W = global.innerWidth, H = global.innerHeight, dpr = Math.min(global.devicePixelRatio || 1, 2);
      const cv = document.createElement('canvas'); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99999 });
      document.body.appendChild(cv);
      const g = cv.getContext('2d'), P = { g: g, cv: cv, W: W, H: H, t: 0, r: 0, dt: 0, hs: 0, tremor: 0, sx: 0, sy: 0, imps: [], calmo: calmo, l0: 0, l1: 0, lf: 1, sepia: 0 };
      P.hit = function (ms) { if (!calmo) P.hs = Math.max(P.hs, ms); };
      P.lento = function (ms, f, atraso) { if (!calmo) { P.l0 = P.r + (atraso || 0); P.l1 = P.l0 + ms; P.lf = f; } };
      P.impacto = function (seq, fx, fy, extra) { let a = P.r; seq.forEach(function (s) { P.imps.push({ tipo: s[0], r0: a, r1: a + s[1], fx: fx, fy: fy, extra: extra, seed: (Math.random() * 1e6) | 0 }); a += s[1]; }); };
      let tela = null;   // P.sepia (0..1): a página fica com cara de filme de faroeste por baixo dos efeitos
      function pintaTela() {
        const v = clamp(P.sepia || 0);
        if (v > 0.01 && !tela) { tela = document.createElement('div'); Object.assign(tela.style, { position: 'fixed', left: '0', top: '0', width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99998 }); document.body.appendChild(tela); }
        if (!tela) return;
        const f = v > 0.01 ? 'sepia(' + (0.85 * v).toFixed(3) + ') saturate(' + (1 - 0.2 * v).toFixed(3) + ') contrast(' + (1 + 0.12 * v).toFixed(3) + ')' : 'none';
        if (f !== tela._f) { tela._f = f; tela.style.backdropFilter = f; tela.style.webkitBackdropFilter = f; }
      }
      evs.sort(function (a, b) { return a.t - b.t; });
      let pi = 0, ult = performance.now(), mb = 'normal';
      function quadro(agora) {
        if (op.signal?.aborted || op.encerrar?.()) { try { limpar(P); } catch (e) { console.error(e); } cv.remove(); if (tela) tela.remove(); resolve(); return; }
        if (op.pausado?.()) { ult = agora; global.requestAnimationFrame(quadro); return; }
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
  const filtroBase = el => { const f = global.getComputedStyle(el).filter; return !f || f === 'none' ? '' : f + ' '; };
  const centro = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  const escDe = r => clamp(Math.sqrt(r.width * r.height) / 260, 0.5, 1.6);

  const FONTE = '"Cinzel","Trajan Pro","Cormorant SC","Times New Roman",Georgia,serif';
  const OURO = '255,205,90', VIOLETA = '122,77,255', LILAS = '201,184,255', ROSA = '255,95,160', AZUL = '#1d2440', TERRA = '#c8622e', NEGRO = '#170d08';
  const ESCAMA = { corpo: '#7a4dff', borda: '#24104f', ventre: 'rgba(214,200,255,.6)', escama: 'rgba(36,16,79,.38)', olho: '#ffd34a' };
  const DADO = { face: [250, 244, 230], borda: '#1d2440', pip: '#b8862a', um: '#b8862a' };   // dado de mármore com pontos dourados
  const ARTE = { olhos: [{ x: 0.574, y: 0.335 }, { x: 0.756, y: 0.33 }], cobra: { x: 0.407, y: 0.331 }, rabo: { x: 0.354, y: 0.436 }, icone: { x: 0.715, y: 0.613 } };   // pontos da arte da carta da Rayvilin (fração da largura/altura): os dois olhos, o olho da serpente do ombro, a serpente enrolada e o ícone da passiva

  /* ---------------- DESENHO GREGO ---------------- */
  function textoGrego(g, s, x, y, tam, fill, contorno, esp, rot) {   // letras romanas gravadas (Cinzel se a página tiver a fonte; senão, uma serifada clássica)
    g.save(); g.translate(x, y); if (rot) g.rotate(rot);
    g.font = '700 ' + tam + 'px ' + FONTE; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    try { g.letterSpacing = (esp == null ? tam * 0.1 : esp).toFixed(1) + 'px'; } catch (e) {}
    if (contorno) { g.lineWidth = tam * 0.16; g.strokeStyle = contorno; g.strokeText(s, 0, 0); }
    g.fillStyle = fill; g.fillText(s, 0, 0); g.restore();
  }
  function hexCarta(g, cx, cy, w, h, k, junta) {   // contorno hexagonal das cartas do jogo
    if (global.GoghosCardShape) {   // arena: o molde da moldura (GoghosCardShape.POLY), na caixa da moldura
      if (!junta) g.beginPath();
      global.GoghosCardShape.POLY.forEach(function (p, i) { const x = cx + (p[0] - 0.5) * w * k, y = cy + (p[1] - 0.5) * h * k; i ? g.lineTo(x, y) : g.moveTo(x, y); });
      g.closePath(); return;
    }
    const hx = w * 0.485 * k, hy = h * 0.5 * k;
    if (!junta) g.beginPath(); g.moveTo(cx, cy - hy); g.lineTo(cx + hx, cy - hy * 0.8); g.lineTo(cx + hx, cy + hy * 0.8); g.lineTo(cx, cy + hy); g.lineTo(cx - hx, cy + hy * 0.8); g.lineTo(cx - hx, cy - hy * 0.8); g.closePath();
  }
  function meandro(g, x0, y0, w, h, cor, fundo) {   // faixa com a grega (a chave grega dos vasos e templos)
    if (h < 2) return;
    g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
    if (fundo) { g.fillStyle = fundo; g.fillRect(x0, y0, w, h); }
    const u = h * 0.6, gd = u / 5, top = y0 + (h - u) / 2, lw = Math.max(1, gd * 0.85), passo = u * 1.15;
    g.strokeStyle = cor; g.lineWidth = lw; g.lineJoin = 'miter'; g.lineCap = 'square'; g.beginPath();
    g.moveTo(x0, y0 + lw); g.lineTo(x0 + w, y0 + lw); g.moveTo(x0, y0 + h - lw); g.lineTo(x0 + w, y0 + h - lw);
    const P = [[0, 5], [0, 0], [4, 0], [4, 4], [1, 4], [1, 1], [3, 1], [3, 3], [2, 3]];
    for (let x = x0; x < x0 + w; x += passo) {
      P.forEach((p, i) => { const px = x + p[0] * gd, py = top + p[1] * gd; i ? g.lineTo(px, py) : g.moveTo(px, py); });
      g.moveTo(x, top + 5 * gd); g.lineTo(x + passo, top + 5 * gd);
    }
    g.stroke(); g.restore();
  }
  function coluna(g, x, y0, y1, w, a) {   // coluna jônica de mármore
    if (a <= 0.01) return;
    const h = y1 - y0, cap = w * 0.6, base = w * 0.45;
    g.save(); g.globalAlpha = clamp(a);
    const gr = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); gr.addColorStop(0, '#8f887d'); gr.addColorStop(0.35, '#f5f0e6'); gr.addColorStop(0.62, '#ded7ca'); gr.addColorStop(1, '#726b61');
    g.fillStyle = gr; g.fillRect(x - w * 0.4, y0 + cap, w * 0.8, h - cap - base);
    g.strokeStyle = 'rgba(90,84,76,.42)'; g.lineWidth = Math.max(1, w * 0.035); g.beginPath();
    for (let i = 1; i < 6; i++) { const fx = x - w * 0.4 + w * 0.8 * i / 6; g.moveTo(fx, y0 + cap + 2); g.lineTo(fx, y1 - base - 2); } g.stroke();
    g.fillStyle = gr; g.fillRect(x - w * 0.62, y0 + cap * 0.4, w * 1.24, cap * 0.36); g.fillRect(x - w * 0.56, y0, w * 1.12, cap * 0.4);
    g.strokeStyle = '#6a635a'; g.lineWidth = Math.max(1, w * 0.05);
    for (const s of [-1, 1]) { g.beginPath(); for (let k = 0; k <= 40; k++) { const an = k / 40 * Math.PI * 3.2, r = w * 0.2 * (1 - k / 46), px = x + s * w * 0.56 + Math.cos(an) * r * s, py = y0 + cap * 0.66 + Math.sin(an) * r; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); }   // volutas
    g.fillStyle = gr; g.fillRect(x - w * 0.5, y1 - base, w, base * 0.45); g.fillRect(x - w * 0.6, y1 - base * 0.55, w * 1.2, base * 0.55);
    g.restore();
  }
  function templo(g, W, H, a, colunas) {   // a cena vira um templo: a grega em cima e embaixo e colunas nas laterais; devolve a altura das faixas
    if (a <= 0.01) return 0;
    const e = ease(clamp(a)), bh = Math.min(H * 0.07, 42) * e, cw = clamp(W * 0.075, 20, 56);
    meandro(g, -2, 0, W + 4, bh, 'rgba(' + OURO + ',.95)', AZUL); meandro(g, -2, H - bh, W + 4, bh, 'rgba(' + OURO + ',.95)', AZUL);
    if (colunas) { coluna(g, cw * 0.55 - cw * 1.6 * (1 - e), bh, H - bh, cw, e * 0.92); coluna(g, W - cw * 0.55 + cw * 1.6 * (1 - e), bh, H - bh, cw, e * 0.92); }
    return bh;
  }
  function placa(g, cx, cy, w, h, titulo, sub, u, sai) {   // placa de mármore com a grega dourada (o nome do golpe)
    const e = easeOut(clamp(u)), o = ease(clamp(sai || 0));
    if (e <= 0.01 || o >= 0.99) return;
    g.save(); g.translate(cx, cy); g.scale(lerp(0.12, 1, e), 1); g.globalAlpha = 1 - o;
    g.fillStyle = 'rgba(10,8,22,.45)'; g.fillRect(-w / 2 + h * 0.08, -h / 2 + h * 0.12, w, h);
    const gr = g.createLinearGradient(0, -h / 2, 0, h / 2); gr.addColorStop(0, '#fcf8ef'); gr.addColorStop(1, '#e2dbcc'); g.fillStyle = gr; g.fillRect(-w / 2, -h / 2, w, h);
    const R = sr(77); g.strokeStyle = 'rgba(125,130,150,.28)'; g.lineWidth = 1.2; g.beginPath();
    for (let i = 0; i < 5; i++) { let x = -w / 2 + R() * w, y = -h / 2; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (R() - 0.35) * w * 0.12; y += h / 5; g.lineTo(x, y); } } g.stroke();   // veios do mármore
    const bb = h * 0.2; meandro(g, -w / 2, -h / 2, w, bb, 'rgba(' + OURO + ',1)', AZUL); meandro(g, -w / 2, h / 2 - bb, w, bb, 'rgba(' + OURO + ',1)', AZUL);
    g.strokeStyle = '#b8862a'; g.lineWidth = Math.max(1.5, h * 0.035); g.strokeRect(-w / 2, -h / 2, w, h);
    let fs = h * (sub ? 0.38 : 0.44); g.font = '700 ' + fs + 'px ' + FONTE; try { g.letterSpacing = (fs * 0.12).toFixed(1) + 'px'; } catch (x) {}
    while (g.measureText(titulo).width > w * 0.86 && fs > 8) { fs *= 0.94; g.font = '700 ' + fs + 'px ' + FONTE; try { g.letterSpacing = (fs * 0.12).toFixed(1) + 'px'; } catch (x) {} }
    textoGrego(g, titulo, 1, (sub ? -h * 0.05 : 0) + 1, fs, 'rgba(255,255,255,.85)', null, fs * 0.12);   // gravado: luz embaixo
    textoGrego(g, titulo, 0, sub ? -h * 0.05 : 0, fs, AZUL, null, fs * 0.12);
    if (sub) textoGrego(g, sub, 0, h * 0.205, h * 0.14, '#8a6420', null, h * 0.025);
    g.restore();
  }
  function serpente(g, pts, w0, boca, ph, alfa) {   // serpente com escamas e ventre claro, afinando até a cabeça (boca 0..1 abre a mandíbula)
    const n = pts.length - 1; if (n < 3 || w0 < 1) return;
    const e = [], d = [], q = [];
    for (let i = 0; i <= n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)]; let tx = b.x - a.x, ty = b.y - a.y; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const w = w0 * (1 - 0.78 * Math.pow(i / n, 1.25)) / 2; q.push({ tx: tx, ty: ty, w: w });
      e.push({ x: pts[i].x - ty * w, y: pts[i].y + tx * w }); d.push({ x: pts[i].x + ty * w, y: pts[i].y - tx * w });
    }
    const corpo = () => { g.beginPath(); e.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); for (let i = n; i >= 0; i--) g.lineTo(d[i].x, d[i].y); g.closePath(); };
    const lw = Math.max(1.2, w0 * 0.14);
    g.save(); if (alfa != null) g.globalAlpha = clamp(alfa); g.lineJoin = 'round'; g.lineCap = 'round';
    corpo(); g.fillStyle = ESCAMA.corpo; g.fill();
    g.beginPath(); for (let i = 0; i <= n; i++) { const p = pts[i], k = q[i]; i ? g.lineTo(p.x + k.ty * k.w * 0.1, p.y - k.tx * k.w * 0.1) : g.moveTo(p.x + k.ty * k.w * 0.1, p.y - k.tx * k.w * 0.1); } for (let i = n; i >= 0; i--) g.lineTo(d[i].x, d[i].y); g.closePath(); g.fillStyle = ESCAMA.ventre; g.fill();   // ventre
    g.strokeStyle = ESCAMA.escama; g.lineWidth = Math.max(1, w0 * 0.06); g.beginPath();
    for (let i = 2; i < n - 2; i += 2) { const p = pts[i], k = q[i]; g.moveTo(lerp(p.x, e[i].x, 0.7), lerp(p.y, e[i].y, 0.7)); g.lineTo(p.x + k.tx * k.w * 0.55, p.y + k.ty * k.w * 0.55); g.lineTo(lerp(p.x, d[i].x, 0.7), lerp(p.y, d[i].y, 0.7)); }
    g.stroke();   // escamas em V
    corpo(); g.strokeStyle = ESCAMA.borda; g.lineWidth = lw; g.stroke();
    g.beginPath(); for (let i = 0; i < n; i++) { const p = pts[i], x = lerp(p.x, e[i].x, 0.5), y = lerp(p.y, e[i].y, 0.5); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.strokeStyle = 'rgba(232,222,255,.7)'; g.lineWidth = Math.max(1, w0 * 0.1); g.stroke();   // brilho
    // cabeça
    const p1 = pts[n], p0 = pts[n - 2], an = Math.atan2(p1.y - p0.y, p1.x - p0.x), r = w0 * 0.62, ab = clamp(boca || 0) * 0.6;
    g.translate(p1.x, p1.y); g.rotate(an); if (Math.cos(an) < 0) g.scale(1, -1);
    g.lineWidth = lw * 0.9; g.strokeStyle = ESCAMA.borda;
    if (ab > 0.04) {   // boca aberta: céu da boca, presas e língua bifurcada
      g.fillStyle = '#5a1030'; g.beginPath(); g.moveTo(-r * 0.2, 0); g.lineTo(r * 1.25, -r * 0.1); g.lineTo(r * 1.15, r * 0.25 + ab * r * 1.1); g.closePath(); g.fill();
      const lng = Math.sin(ph * 2.3) * r * 0.12; g.strokeStyle = '#ff3d6e'; g.lineWidth = Math.max(1, r * 0.12); g.beginPath(); g.moveTo(r * 0.6, r * 0.12); g.lineTo(r * 1.6, r * 0.12 + lng); g.lineTo(r * 1.9, lng - r * 0.08); g.moveTo(r * 1.6, r * 0.12 + lng); g.lineTo(r * 1.9, r * 0.3 + lng); g.stroke();
      g.strokeStyle = ESCAMA.borda; g.lineWidth = lw * 0.9;
    }
    g.save(); g.rotate(ab); g.beginPath(); g.moveTo(-r * 0.4, r * 0.05); g.quadraticCurveTo(r * 0.5, r * 0.62, r * 1.25, r * 0.16); g.lineTo(-r * 0.1, -r * 0.02); g.closePath(); g.fillStyle = ESCAMA.corpo; g.fill(); g.stroke();
    if (ab > 0.04) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(r * 1.05, r * 0.12); g.lineTo(r * 1.1, -r * 0.2); g.lineTo(r * 0.92, r * 0.1); g.fill(); } g.restore();
    g.save(); g.rotate(-ab * 0.35); g.beginPath(); g.ellipse(r * 0.28, -r * 0.12, r * 1.1, r * 0.6, 0, 0, PI2); g.fillStyle = ESCAMA.corpo; g.fill(); g.stroke();
    if (ab > 0.04) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(r * 1.08, r * 0.18); g.lineTo(r * 1.16, r * 0.62); g.lineTo(r * 0.94, r * 0.26); g.fill(); }
    g.fillStyle = ESCAMA.olho; g.beginPath(); g.ellipse(r * 0.5, -r * 0.3, r * 0.26, r * 0.2, 0, 0, PI2); g.fill(); g.fillStyle = '#1c1030'; g.fillRect(r * 0.48, -r * 0.47, r * 0.05, r * 0.34);
    g.restore(); g.restore();
  }
  function cabeleira(g, rr, t, cresc, alvo, bote, esc, W, H) {   // as serpentes da Górgona saem de trás da carta, ondulam e dão o bote na direção do alvo
    if (cresc <= 0.01) return;
    const cx = rr.left + rr.width / 2, cy = rr.top + rr.height / 2, N = 6;
    g.save(); g.beginPath(); g.rect(-60, -60, W + 120, H + 120); hexCarta(g, cx, cy, rr.width, rr.height, 0.99, true); g.clip('evenodd');
    for (let i = 0; i < N; i++) {
      const bx = rr.left + rr.width * (0.2 + 0.6 * i / (N - 1)), by = rr.top + rr.height * 0.13, a0 = -Math.PI / 2 + (i - (N - 1) / 2) * 0.34;
      const am = Math.atan2(alvo.y - by, alvo.x - bx), L = rr.height * (0.3 + 0.07 * ((i * 7) % 3)) * cresc * (1 + 0.35 * bote), M = 22, pts = [{ x: bx, y: by }];
      let x = bx, y = by;
      for (let k = 1; k <= M; k++) { const u = k / M, an = lerp(a0, am, bote * 0.9 * Math.min(1, u * 1.6)) + Math.sin(t / 170 + i * 1.7 + u * 4.2) * 0.38 * (1 - bote * 0.7) * u; x += Math.cos(an) * L / M; y += Math.sin(an) * L / M; pts.push({ x: x, y: y }); }
      const sib = 0.25 + 0.25 * Math.sin(t / 90 + i * 2.1);
      serpente(g, pts, rr.width * 0.075, Math.max(sib, bote), t / 60 + i, 1);
    }
    g.restore();
  }
  function escudoBronze(g, x, y, r, a, rot, t) {   // o escudo de bronze polido de Perseu (com a coruja de Atena)
    if (a <= 0.01 || r < 2) return;
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(0.84, 1); g.globalAlpha = clamp(a);
    let gr = g.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.08, 0, 0, r); gr.addColorStop(0, '#ffe6b0'); gr.addColorStop(0.45, '#d89a4a'); gr.addColorStop(1, '#7a4a1c');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, PI2); g.fill(); g.lineWidth = r * 0.08; g.strokeStyle = '#4a2a10'; g.stroke();
    g.lineWidth = r * 0.025; g.strokeStyle = 'rgba(74,42,16,.75)'; g.beginPath(); g.arc(0, 0, r * 0.78, 0, PI2); g.stroke();
    g.fillStyle = '#5a3412'; for (let i = 0; i < 12; i++) { const an = i / 12 * PI2; g.beginPath(); g.arc(Math.cos(an) * r * 0.89, Math.sin(an) * r * 0.89, r * 0.035, 0, PI2); g.fill(); }
    g.fillStyle = '#5a3412'; g.beginPath(); g.moveTo(-r * 0.36, -r * 0.3); g.lineTo(-r * 0.2, -r * 0.14); g.lineTo(-r * 0.4, -r * 0.08); g.closePath(); g.moveTo(r * 0.36, -r * 0.3); g.lineTo(r * 0.2, -r * 0.14); g.lineTo(r * 0.4, -r * 0.08); g.closePath(); g.fill();   // tufos da coruja
    for (const s of [-1, 1]) { g.fillStyle = '#5a3412'; g.beginPath(); g.arc(s * r * 0.19, -r * 0.02, r * 0.15, 0, PI2); g.fill(); g.fillStyle = '#ffe6a8'; g.beginPath(); g.arc(s * r * 0.19, -r * 0.02, r * 0.08, 0, PI2); g.fill(); g.fillStyle = '#2a1608'; g.beginPath(); g.arc(s * r * 0.19, -r * 0.02, r * 0.035, 0, PI2); g.fill(); }
    g.fillStyle = '#5a3412'; g.beginPath(); g.moveTo(-r * 0.06, r * 0.12); g.lineTo(r * 0.06, r * 0.12); g.lineTo(0, r * 0.28); g.closePath(); g.fill();
    g.beginPath(); g.arc(0, 0, r, 0, PI2); g.clip();
    const sx = ((t / 900) % 1) * r * 3 - r * 1.5; gr = g.createLinearGradient(sx - r * 0.3, -r, sx + r * 0.3, r); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,250,230,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-r, -r, r * 2, r * 2);   // brilho do bronze polido
    g.restore();
  }
  function raioOlhar(g, O, E, larg, a, t, esc) {   // o olhar da Górgona: cone dourado, núcleo rosa-dourado e anéis hipnóticos correndo
    if (a <= 0.01) return;
    const dx = E.x - O.x, dy = E.y - O.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, nx = -uy, ny = ux;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a);
    let gr = g.createLinearGradient(O.x, O.y, E.x, E.y); gr.addColorStop(0, 'rgba(' + OURO + ',.55)'); gr.addColorStop(1, 'rgba(' + ROSA + ',.12)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(O.x + nx * 3 * esc, O.y + ny * 3 * esc); g.lineTo(E.x + nx * larg, E.y + ny * larg); g.lineTo(E.x - nx * larg, E.y - ny * larg); g.lineTo(O.x - nx * 3 * esc, O.y - ny * 3 * esc); g.closePath(); g.fill();
    gr = g.createLinearGradient(O.x, O.y, E.x, E.y); gr.addColorStop(0, '#fff6c8'); gr.addColorStop(1, '#ff7ab8'); g.strokeStyle = gr; g.lineCap = 'round';
    g.lineWidth = 9 * esc; g.globalAlpha = clamp(a) * 0.45; g.beginPath(); g.moveTo(O.x, O.y); g.lineTo(E.x, E.y); g.stroke();
    g.lineWidth = 3 * esc; g.globalAlpha = clamp(a); g.stroke();
    const an = Math.atan2(uy, ux);
    for (let k = 0; k < 8; k++) { const s = ((t / 240) + k / 8) % 1, P = { x: O.x + dx * s, y: O.y + dy * s }; g.globalAlpha = clamp(a) * (1 - s * 0.45); g.strokeStyle = k % 2 ? 'rgb(' + OURO + ')' : 'rgb(' + ROSA + ')'; g.lineWidth = 2 * esc; g.beginPath(); g.ellipse(P.x, P.y, 3 * esc, (6 + larg * 0.8 * s), an, 0, PI2); g.stroke(); }
    g.restore();
  }
  function gorgoneionSVG() {   // o gorgoneion: medalhão dourado com a face da Górgona (marca de quem foi petrificado)
    let cobras = '';
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * PI2 - Math.PI / 2, c = Math.cos(a), s = Math.sin(a), x0 = 20 + c * 8.6, y0 = 21 + s * 8.6, x1 = 20 + c * 15, y1 = 21 + s * 15, mx = 20 + c * 11.8 - s * 2.4, my = 21 + s * 11.8 + c * 2.4;
      cobras += '<path d="M' + x0.toFixed(1) + ' ' + y0.toFixed(1) + 'Q' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + '"/>';
    }
    return '<svg viewBox="0 0 40 42" width="100%" height="100%" aria-hidden="true"><circle cx="20" cy="21" r="19" fill="#d9a93a" stroke="#5a3a10" stroke-width="1.6"/><circle cx="20" cy="21" r="16.5" fill="none" stroke="#8a6420" stroke-width="0.9" stroke-dasharray="2 1.4"/>'
      + '<g fill="none" stroke="#3b2a6e" stroke-width="2.3" stroke-linecap="round">' + cobras + '</g>'
      + '<circle cx="20" cy="21.5" r="8.4" fill="#6b4fd0" stroke="#24104f" stroke-width="1.2"/><ellipse cx="16.9" cy="20.6" rx="2.1" ry="1.5" fill="#ffd34a"/><ellipse cx="23.1" cy="20.6" rx="2.1" ry="1.5" fill="#ffd34a"/>'
      + '<rect x="16.6" y="19.2" width=".7" height="2.8" fill="#1c1030"/><rect x="22.8" y="19.2" width=".7" height="2.8" fill="#1c1030"/><path d="M17.3 25.4q2.7 1.6 5.4 0" stroke="#24104f" stroke-width="1.1" fill="none"/></svg>';
  }

  /* ---------------- MOTOR: QUADROS DE IMPACTO EM ESTILO VASO GREGO ---------------- */
  function quadroImpacto(P, im) {   // terracota com figuras negras (e o contrário), com a grega em cima e embaixo
    const g = P.g, W = P.W, H = P.H, R = Math.hypot(W, H), bh = Math.min(H * 0.07, 40);
    g.save();
    if (im.tipo === 'inv') { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); linhasVel(g, im.fx, im.fy, W, H, 54, R * 0.05, '#000', im.seed, 1.3); }
    else {
      const pos = im.tipo === 'pos', fundo = pos ? TERRA : NEGRO, fig = pos ? NEGRO : TERRA;
      g.fillStyle = fundo; g.fillRect(0, 0, W, H);
      linhasVel(g, im.fx, im.fy, W, H, 70, R * 0.05, fig, im.seed, 1.4);
      if (im.extra) im.extra(g, im.tipo, fig);
      meandro(g, -2, 0, W + 4, bh, fig, fundo); meandro(g, -2, H - bh, W + 4, bh, fig, fundo);
    }
    g.restore();
  }
  function guarda(el) {   // guarda transform/filtro/z da carta para devolver no fim (a visibilidade é cuidada à parte)
    const s = { t: el.style.translate, s: el.style.scale, r: el.style.rotate, f: el.style.filter, z: el.style.zIndex, p: el.style.position };
    if (global.getComputedStyle(el).position === 'static') el.style.position = 'relative'; el.style.zIndex = 99997;
    return function () { el.style.translate = s.t; el.style.scale = s.s; el.style.rotate = s.r; el.style.filter = s.f; el.style.zIndex = s.z; el.style.position = s.p; };
  }
  const fracao = (r, f) => ({ x: r.left + r.width * f.x, y: r.top + r.height * f.y });
  // Arena GOGHOS: caixa da moldura pintada da carta (sem a faixa de vida nem as margens transparentes do botão).
  function caixa(el) {
    const f = global.GoghosCardShape && global.GoghosCardShape.bounds(el);
    if (!f) return el.getBoundingClientRect();
    return { left: f.x, top: f.y, width: f.w, height: f.h, right: f.x + f.w, bottom: f.y + f.h, x: f.x, y: f.y };
  }

  /* ---------------- SOM (Web Audio, tudo sintetizado): lira, coro, serpentes, mármore e bronze ---------------- */
  const cordas = {};
  function corda(f, dur) {   // corda dedilhada de lira (Karplus-Strong), gerada uma vez por nota
    const k = Math.round(f) + ':' + dur; if (cordas[k]) return cordas[k];
    const sr = ac.sampleRate, n = Math.floor(sr * dur), b = ac.createBuffer(1, n, sr), d = b.getChannelData(0), p = Math.max(2, Math.round(sr / f));
    for (let i = 0; i < p; i++) d[i] = (Math.random() * 2 - 1) * 0.7;
    for (let i = 1; i < p; i++) d[i] = (d[i] + d[i - 1]) * 0.5;
    for (let i = p; i < n; i++) d[i] = 0.4985 * (d[i - p] + d[Math.max(0, i - p - 1)]);
    return (cordas[k] = b);
  }
  function lira(t, f, vol, dur) {
    dur = dur || 1.8; const s = ac.createBufferSource(), g = ac.createGain(), lp = ac.createBiquadFilter();
    s.buffer = corda(f, dur); lp.type = 'lowpass'; lp.frequency.value = 3800; g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(vol, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(lp); lp.connect(g); g.connect(bus); s.start(t); s.stop(t + dur + 0.02);
  }
  function arpejo(t, fs, passo, vol, dur) { fs.forEach(function (f, i) { lira(t + i * passo, f, vol, dur); }); }
  function coro(t, dur, fs, vol) {   // coro de vozes "ah" (serras desafinadas passando por formantes de vogal)
    const out = ac.createGain(), f1 = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), mix = ac.createGain();
    out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(vol, t + dur * 0.45); out.gain.setValueAtTime(vol, t + dur * 0.72); out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    f1.type = 'bandpass'; f1.frequency.value = 760; f1.Q.value = 4; f2.type = 'bandpass'; f2.frequency.value = 1150; f2.Q.value = 6;
    mix.connect(f1); mix.connect(f2); f1.connect(out); f2.connect(out); out.connect(bus);
    fs.forEach(function (f) { [-8, 8].forEach(function (c) { const o = ac.createOscillator(), lfo = ac.createOscillator(), lg = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = c + rnd(-3, 3); lfo.frequency.value = rnd(4.6, 5.6); lg.gain.value = f * 0.006; lfo.connect(lg); lg.connect(o.frequency); o.connect(mix); o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05); }); });
  }
  function sibilo(t, dur, vol) {   // serpentes sibilando (ruído agudo com chocalho)
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), tr = ac.createGain(), o = ac.createOscillator(), og = ac.createGain();
    s.buffer = bufRuido(); s.loop = true; f.type = 'bandpass'; f.frequency.setValueAtTime(5200, t); f.frequency.linearRampToValueAtTime(7200, t + dur); f.Q.value = 1.6;
    tr.gain.value = 0.6; o.frequency.value = 24; og.gain.value = 0.4; o.connect(og); og.connect(tr.gain);
    env(g, t, dur * 0.25, dur, vol); s.connect(f); f.connect(tr); tr.connect(g); g.connect(bus); s.start(t, Math.random()); o.start(t); s.stop(t + dur + 0.02); o.stop(t + dur + 0.02);
  }
  function bronze(t, vol) {   // escudo de bronze
    const f0 = 420 + rnd(-20, 20);
    [[1, 2.2, 1], [2.32, 1.6, 0.6], [3.18, 1.2, 0.45], [4.25, 0.9, 0.35], [5.6, 0.7, 0.25], [6.63, 0.5, 0.18]].forEach(function (p) { tom(t, 'sine', f0 * p[0], f0 * p[0], p[1], vol * p[2]); tom(t, 'sine', f0 * p[0] * 1.012, f0 * p[0] * 1.012, p[1] * 0.8, vol * p[2] * 0.5); });
    sopro(t, 0.04, 6000, 6000, 0.5, vol * 1.6, 0.1, 'highpass'); tom(t, 'sine', 160, 70, 0.3, vol * 1.2);
  }
  function rocha(t, dur, vol) {   // mármore se formando: rangido grave
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = bufRuido(); s.loop = true; f.type = 'lowpass'; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(140, t + dur); f.Q.value = 3; g.gain.setValueAtTime(0.0001, t);
    for (let x = 0; x < dur; x += 0.03) g.gain.setValueAtTime(Math.max(0.0001, (0.4 + 0.6 * Math.random()) * vol * Math.sin(Math.PI * Math.min(1, x / dur * 1.1))), t + x);
    g.gain.setValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.02);
    tom(t, 'sine', 62, 34, dur, vol * 0.9);
  }
  function estalos(t, dur, n, vol) { for (let k = 0; k < n; k++) sopro(t + rnd(0, dur), 0.025, rnd(700, 2600), rnd(300, 900), 2, vol * rnd(0.4, 1), 0.1); }
  const Som = {
    faixa: function (t) { arpejo(t, [293.7, 370, 440], 0.035, 0.22, 1.4); sopro(t, 0.3, 300, 3000, 1.2, 0.18, 0.6); },
    sibilo: function (t) { sibilo(t, 0.7, 0.2); },
    serpentes: function (t) { sibilo(t, 1.0, 0.22); sibilo(t + 0.25, 0.8, 0.14); estalos(t, 0.5, 6, 0.1); },
    arma: function (t) { sopro(t, 0.42, 250, 900, 1, 0.16, 0.85); fogo(t, 0.35, 0.06, 3200); },
    silencio: function (t) { duck(t, 0.07, 0.12); },
    chicoteia: function (t) { sopro(t, 0.1, 1500, 9000, 2, 0.55, 0.6); },
    estalo: function (t) {   // o chicote quebra a barreira do som
      sopro(t, 0.014, 7000, 7000, 0.6, 1.0, 0.1, 'highpass'); sopro(t, 0.06, 3600, 1400, 1, 0.6, 0.05); tom(t, 'sine', 1200, 300, 0.04, 0.3);
      tom(t, 'sine', 190, 48, 0.32, 0.7); sopro(t + 0.01, 0.16, 3000, 600, 0.8, 0.4, 0.05); for (let k = 0; k < 4; k++) cristal(t + 0.02 + k * 0.03, 2200 + rnd(0, 2400), 0.05, 0.35);
    },
    dano: function (t) { tom(t, 'triangle', 330, 150, 0.5, 0.3); sopro(t, 0.35, 1800, 300, 0.8, 0.2, 0.1); },
    templo: function (t) { coro(t, 2.0, [146.8, 220, 293.7], 0.32); tom(t, 'sine', 73.4, 70, 2.0, 0.2); },
    lanca: function (t) { sopro(t, 0.22, 600, 3600, 1.5, 0.2, 0.6); },
    quica: function (t, i) { const v = 0.5 / (1 + (i || 0) * 0.7); sopro(t, 0.05, 2200, 1400, 5, v * 0.55, 0.05); tom(t, 'sine', 760, 520, 0.08, v * 0.5); tom(t, 'triangle', 1500, 1100, 0.03, v * 0.2); },
    sentenca: function (t) { coro(t, 1.3, [110, 130.8, 164.8], 0.42); tom(t, 'sine', 55, 45, 0.9, 0.45); lira(t, 220, 0.25, 1.6); },
    poupado: function (t) { arpejo(t, [392, 493.9, 587.3], 0.06, 0.22, 1.2); },
    carga: function (t) { tom(t, 'sine', 300, 1200, 0.5, 0.12); sopro(t, 0.5, 800, 5000, 2, 0.16, 0.9); coro(t, 0.9, [220, 261.6, 329.6], 0.3); },
    olhar: function (t) { sopro(t, 0.45, 3000, 6500, 3, 0.18, 0.4); tom(t, 'sine', 1760, 1760, 0.4, 0.04); tom(t, 'sine', 2637, 2637, 0.3, 0.025); },
    petrifica: function (t) { rocha(t, 1.0, 0.55); estalos(t + 0.05, 0.8, 18, 0.45); sopro(t + 0.1, 0.5, 2000, 800, 0.8, 0.22, 0.3, 'highpass'); },
    escudoSurge: function (t) { sopro(t, 0.2, 800, 4000, 1.5, 0.2, 0.5); cristal(t + 0.1, 1568, 0.07, 0.8); },
    escudo: function (t) { bronze(t, 0.22); for (let k = 0; k < 5; k++) cristal(t + 0.02 + k * 0.03, 2400 + rnd(0, 2500), 0.05, 0.4); tom(t + 0.05, 'sine', 2600, 900, 0.3, 0.08); },
    rachaduras: function (t) { for (let k = 0; k < 14; k++) sopro(t + k * 0.03 + rnd(0, 0.02), 0.02, rnd(700, 2400), rnd(300, 900), 1.5, 0.22 + k * 0.025, 0.1); tom(t, 'sine', 300, 900, 0.45, 0.06); },
    explode: function (t, fatal) {
      tom(t, 'sine', 95, 28, fatal ? 0.7 : 0.5, fatal ? 0.95 : 0.75); sopro(t, 0.45, 2600, 180, 0.7, 0.65, 0.04, 'lowpass'); estalos(t, 0.6, 26, 0.55);
      for (let k = 0; k < 8; k++) tom(t + 0.05 + rnd(0, 0.55), 'sine', rnd(1600, 3600), rnd(1600, 3600), 0.06, 0.06);   // lascas de mármore caindo
    },
    liberto: function (t) { arpejo(t, [293.7, 349.2, 440, 587.3, 698.5, 880], 0.07, 0.22, 2.0); coro(t + 0.1, 1.4, [293.7, 370, 440], 0.22); },
    executa: function (t) { coro(t, 1.6, [98, 116.5, 146.8], 0.45); tom(t, 'sine', 60, 25, 0.9, 0.9); sopro(t, 0.6, 1800, 120, 0.7, 0.55, 0.04, 'lowpass'); }
  };
  function sonoriza(op) {   // devolve a função que toca um som (ou nada, se o som estiver desligado)
    const ligado = op.som !== false && !!audio(op.volume);
    return function (nome, a, b) { if (!ligado) return; try { Som[nome](ac.currentTime + 0.01, a, b); } catch (e) { console.error(e); } };
  }

  /* ---------------- OXTAIL: O AÇOITE DA GÓRGONA ---------------- */
  function rabada(origem, alvo, op, fatal) {   // fatal: o golpe inevitável da execução (despedaça a estátua, não empurra)
    const calmo = op.calmo != null ? !!op.calmo : calmoSistema, snd = sonoriza(op), nP = calmo ? 0.5 : 1;
    const ro = caixa(origem), rt = caixa(alvo), W = global.innerWidth, H = global.innerHeight;
    const O = fracao(ro, op.ponto), T = fracao(rt, op.mira), CT = centro(rt);
    const dx = T.x - O.x, dy = T.y - O.y, dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist, px = -uy, py = ux, qx = py > 0 ? -px : px, qy = py > 0 ? -py : py;
    const esc = escDe(ro), eb = clamp(esc, 0.8, 1.4), w0 = (fatal ? 24 : 17) * esc;
    const T_ARMA = 140, T_SIL = 560, T_CHIC = 600, T_IMP = 690, T_SEGURA = T_IMP + 200, T_VOLTA = T_SEGURA + 340, FIM = T_IMP + (fatal ? 1350 : 1150);
    const restO = guarda(origem), restA = guarda(alvo), bfO = filtroBase(origem), bfA = filtroBase(alvo);
    let L = [], LF = [], aneis = [], txt = [], fant = [], banner = false, kb = 0, flash = 0, tImp = null, recuo = 0;
    const caminho = function (prog, amp, ph) {
      const n = 40, Hd = { x: O.x + dx * prog, y: O.y + dy * prog }, a = [];
      for (let i = 0; i <= n; i++) { const u = i / n, o = amp * Math.sin(u * 9 - ph) * Math.sin(Math.PI * u); a.push({ x: O.x + (Hd.x - O.x) * u + px * o, y: O.y + (Hd.y - O.y) * u + py * o }); }
      return a;
    };
    const extra = function (g, tipo, cf) {   // no vaso: a silhueta do rabo atingindo o alvo
      g.fillStyle = cf; g.strokeStyle = cf; g.lineCap = 'round'; g.lineJoin = 'round';
      const pts = caminho(1, 10 * esc, 0); g.lineWidth = w0 * 0.9; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.stroke();
      estrelaImpacto(g, T.x, T.y, 115 * esc, 12, 0.3, 5); g.fill();
      if (fatal) for (let i = 0; i < 9; i++) { const a = i / 9 * PI2, r1 = rt.width * 0.5, r2 = rt.width * 0.78; g.beginPath(); g.moveTo(CT.x + Math.cos(a) * r1, CT.y + Math.sin(a) * r1 * 1.4); g.lineTo(CT.x + Math.cos(a + 0.18) * r2, CT.y + Math.sin(a + 0.18) * r2 * 1.4); g.lineTo(CT.x + Math.cos(a + 0.36) * r1, CT.y + Math.sin(a + 0.36) * r1 * 1.4); g.closePath(); g.fill(); }   // a estátua estilhaçando
    };
    const ev = [
      { t: 0, fn: () => snd('sibilo') },
      { t: 100, fn: () => { banner = true; if (op.titulo !== false) snd('faixa'); } },
      { t: T_ARMA, fn: () => snd('arma') },
      { t: T_SIL, fn: () => snd('silencio') },
      { t: T_CHIC, fn: () => snd('chicoteia') },
      { t: T_IMP, fn: P => {
        if (fatal) { snd('executa'); snd('estalo'); } else snd('estalo');
        P.hit(fatal ? 150 : 120); P.lento(fatal ? 520 : 380, 0.3, fatal ? 150 : 120); P.impacto([['pos', 40], ['neg', 40], ['inv', 30]], T.x, T.y, extra);
        P.tremor = fatal ? 16 : 11; kb = fatal ? 0 : 16 * esc; flash = 1; tImp = P.t; recuo = 1;
        anel(aneis, T.x, T.y, 1100 * esc, '#fff', 3 * esc, 1, 6 * esc);   // estrondo do chicote (barreira do som)
        anel(aneis, T.x, T.y, 700 * esc, 'rgb(' + OURO + ')', 6 * esc, 0.95, 4); anel(aneis, T.x, T.y, 420 * esc, 'rgb(' + LILAS + ')', 4 * esc, 0.9, 4);
        for (let i = 0; i < 34 * nP; i++) { const a = rnd(0, PI2), v = rnd(400, 1300) * esc; pt(L, { f: 'risco', cor: i % 3 ? 'rgb(' + OURO + ')' : '#fff', x: T.x, y: T.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 2.4, s: rnd(1.6, 3) * esc, life: rnd(240, 480), len: 0.035 }); }
        for (let i = 0; i < 14 * nP; i++) { const a = Math.atan2(uy, ux) + rnd(-1, 1), v = rnd(200, 600) * esc; pt(L, { f: 'gota', add: false, cor: '#7dff6a', x: T.x, y: T.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120 * esc, ay: 1000 * esc, atr: 0.5, s: rnd(3, 6) * esc, fim: 0.6, life: rnd(500, 850) }); }   // gotas de veneno
        for (let i = 0; i < 12 * nP; i++) { const a = rnd(0, PI2), v = rnd(180, 600) * esc; pt(L, { f: 'caco', add: false, cor: Math.random() < 0.6 ? ESCAMA.corpo : '#e9e2d4', x: T.x, y: T.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 100 * esc, ay: 900 * esc, atr: 0.6, s: rnd(3, 6) * esc, fim: 0.6, rot: rnd(0, PI2), vr: rnd(-12, 12), life: rnd(500, 900) }); }
        txt.push({ t0: P.t, x: clamp(T.x + qx * 70 * esc - ux * 40 * esc, 70 * esc, W - 70 * esc), y: clamp(T.y + qy * 70 * esc, 40 * esc, H - 40 * esc), txt: 'TSHAK!', tam: 56 * esc, rot: -0.16, fill: '#fff4d6', stroke: '#4b1a9e', life: 480, rise: 0, sk: -0.15 });
        if (op.dano && !fatal) txt.push({ t0: P.t + 120, x: clamp(CT.x + ux * rt.width * 0.15, 60 * esc, W - 60 * esc), y: CT.y + rt.height * 0.12, txt: '-' + op.dano, tam: 56 * esc, rot: 0, fill: '#fff', stroke: '#4b1a9e', life: 1200, rise: 46 * esc });
        if (fatal) txt.push({ t0: P.t + 160, grego: true, x: clamp(CT.x, 100 * esc, W - 100 * esc), y: CT.y - rt.height * 0.05, txt: 'DESPEDAÇADA', tam: 26 * esc, fill: '#fbf7ee', stroke: AZUL, life: 1300, rise: 30 * esc });
        if (op.onImpacto) { try { op.onImpacto(); } catch (x) { console.error(x); } }
      } }
    ];

    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, fimA = 1 - ease(clamp((t - (FIM - 450)) / 450)), a = ease(clamp(t / 400)) * fimA;
      kb *= Math.exp(-dt * 8); flash = Math.max(0, flash - dt * 5); recuo = Math.max(0, recuo - dt * 4);
      // Rayvilin: brilho violeta e um coice no golpe
      const gl = (0.3 + 0.5 * ease(clamp((t - T_ARMA) / 400))) * fimA, kick = -8 * esc * Math.sin(Math.PI * clamp(1 - recuo));
      origem.style.translate = (ux * kick * (recuo > 0 ? 1 : 0)).toFixed(1) + 'px ' + (uy * kick * (recuo > 0 ? 1 : 0)).toFixed(1) + 'px';
      origem.style.filter = bfO + 'drop-shadow(0 0 ' + (4 + 12 * gl).toFixed(1) + 'px rgba(' + VIOLETA + ',' + (0.35 + 0.5 * gl).toFixed(2) + '))';
      if (!fatal) {
        const tr = calmo ? 0 : P.tremor * 0.5; alvo.style.translate = (ux * kb + rnd(-tr, tr)).toFixed(1) + 'px ' + (uy * kb + rnd(-tr, tr)).toFixed(1) + 'px';
        alvo.style.filter = flash > 0.02 ? bfA + 'brightness(' + (1 + flash * (calmo ? 0.4 : 1)).toFixed(2) + ')' : '';
      }
      escurecer(g, W, H, 0.5 * a, [{ x: centro(ro).x, y: centro(ro).y, rx: ro.width * 0.9, ry: ro.height * 0.85 }, { x: CT.x, y: CT.y, rx: rt.width * 0.9, ry: rt.height * 0.85 }]);
      vinheta(g, W, H, (O.x + T.x) / 2, (O.y + T.y) / 2, Math.max(dist, 200) * 0.7, Math.hypot(W, H) * 0.62, VIOLETA, 0.3 * a);
      // o rabo de serpente
      let prog = null, amp = 0, boca = 0.5 + 0.2 * Math.sin(t / 80);
      if (t < T_ARMA) { prog = -0.05 * ease(t / T_ARMA); amp = 20 * esc * ease(t / T_ARMA); }
      else if (t < T_CHIC) { const u = ease((t - T_ARMA) / (T_CHIC - T_ARMA)); prog = lerp(-0.05, -0.3, u); amp = lerp(20, 46, u) * esc; }   // enrola para trás
      else if (t < T_IMP) { const u = (t - T_CHIC) / (T_IMP - T_CHIC); prog = -0.3 + 1.3 * (1 - Math.pow(1 - u, 3)); amp = 36 * esc * (1 - u); boca = 1; }   // a chicotada
      else if (t < T_SEGURA) { prog = 1; amp = 8 * esc * Math.sin((t - T_IMP) / 25) * Math.exp(-(t - T_IMP) / 90); boca = 0.9; }
      else if (t < T_VOLTA) { const u = (t - T_SEGURA) / (T_VOLTA - T_SEGURA); prog = 1 - 1.1 * ease(u); amp = 26 * esc * u; boca = 0.4; }
      if (prog !== null) {
        const pts = caminho(prog, amp, t / 55);
        if (t >= T_CHIC && t < T_IMP + 30 && dt > 0) { fant.push(pts); if (fant.length > 4) fant.shift(); }
        fant.forEach(function (f, i) { serpente(g, f, w0, 0.6, t / 50, 0.12 + 0.05 * i); });
        serpente(g, pts, w0, boca, t / 50, 1);
      }
      if (t > T_IMP + 140) fant.length = 0;
      if (flash > 0) { g.save(); g.globalCompositeOperation = 'lighter'; const r = (fatal ? 160 : 120) * esc, gr = g.createRadialGradient(T.x, T.y, 0, T.x, T.y, r); gr.addColorStop(0, 'rgba(255,255,255,' + flash.toFixed(3) + ')'); gr.addColorStop(0.4, 'rgba(' + OURO + ',' + (flash * 0.6).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + VIOLETA + ',0)'); g.fillStyle = gr; g.fillRect(T.x - r, T.y - r, r * 2, r * 2); g.restore(); }
      if (tImp != null && t - tImp < 150) { g.globalAlpha = 0.5 * (1 - (t - tImp) / 150); linhasVel(g, T.x, T.y, W, H, 46, Math.min(W, H) * 0.07, '#fff', 13, 1.1); g.globalAlpha = 1; }
      passoPt(LF, dt); desenharPt(g, LF); passoPt(L, dt); desenharPt(g, L); passoAneis(g, aneis, dt);
      const hb = templo(g, W, H, a, false);
      for (let i = txt.length - 1; i >= 0; i--) {
        const p = txt[i], u = (t - p.t0) / p.life; if (u > 1) { txt.splice(i, 1); continue; } if (u < 0) continue;
        g.globalAlpha = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1;
        if (p.grego) textoGrego(g, p.txt, p.x, p.y - p.rise * easeOut(u), p.tam * Math.max(0.3, pop(clamp(u * 5))), p.fill, p.stroke, p.tam * 0.14);
        else texto(g, p.txt, p.x, p.y - (p.rise || 0) * easeOut(u), p.tam * Math.max(0.3, pop(clamp(u * 6))), p.rot || 0, p.fill, p.stroke, p.sk);
        g.globalAlpha = 1;
      }
      if (op.titulo !== false && banner) {
        const u0 = t - 100, bw = clamp(dist * 0.85 + 180, 300, W * 0.9) * eb, bh2 = 60 * eb;
        placa(g, clamp((O.x + T.x) / 2, bw / 2 + 4, W - bw / 2 - 4), Math.max(bh2 * 0.7 + hb + 6, Math.min(ro.top, rt.top) - 22 * eb), Math.min(bw, W * 0.92), bh2,
          typeof op.titulo === 'string' ? op.titulo : 'OXTAIL', fatal ? 'A SENTENÇA DA GÓRGONA' : 'O AÇOITE DA GÓRGONA', u0 / 280, (u0 - 820) / 260);
      }
    }
    function limpar() { restO(); restA(); if (op.onFim) { try { op.onFim(); } catch (x) { console.error(x); } } }
    return rodar(FIM, ev, desenhar, limpar, calmo, op);
  }
  Efeitos.oxtail = function (origem, alvo, op) {
    if (!origem || !alvo) return Promise.resolve();
    return rabada(origem, alvo, Object.assign({ som: true, volume: 0.8, titulo: true, ponto: ARTE.rabo, mira: { x: 0.5, y: 0.45 } }, op), false);
  };

  /* ---------------- ESTÁTUA DE MÁRMORE PRESA NA CARTA ---------------- */
  const mapa = new WeakMap(), WB = 360;
  function tela(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; }
  function granulado(w, h, a, b) {
    const c = tela(w, h), g = c.getContext('2d'), d = g.createImageData(c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = rnd(a, b); d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0); return c;
  }
  function veios(g, W, H, s, n, cor, lw) {   // veios do mármore
    g.save(); g.strokeStyle = cor; g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const y0 = rnd(-0.1, 1.1) * H, x0 = rnd(-0.2, 0.2) * W; g.lineWidth = lw * rnd(0.6, 1.4) * s; g.beginPath(); g.moveTo(x0, y0);
      let x = x0, y = y0; for (let k = 0; k < 6; k++) { const nx = x + W * rnd(0.12, 0.26), ny = y + H * rnd(-0.12, 0.16); g.quadraticCurveTo((x + nx) / 2 + rnd(-12, 12) * s, (y + ny) / 2 + rnd(-14, 14) * s, nx, ny); x = nx; y = ny; }
      g.stroke();
    }
    g.restore();
  }
  function rachar(p, a, n, s, out, prof) {   // rachadura com ramificações
    const l = [p];
    for (let j = 0; j < n; j++) {
      a += (Math.random() - 0.5) * 1.1; p = { x: p.x + Math.cos(a) * rnd(7, 17) * s, y: p.y + Math.sin(a) * rnd(7, 17) * s }; l.push(p);
      if (prof < 2 && j > 1 && Math.random() < 0.22) rachar(p, a + (Math.random() < 0.5 ? 1 : -1) * rnd(0.5, 1.2), Math.max(3, n - j - 2), s, out, prof + 1);
    }
    out.push(l);
  }
  function mascara(E, g) {   // a forma da carta: a própria arte (PNG com fundo transparente) ou, sem imagem, o retângulo arredondado da carta
    if (E.img) { g.drawImage(E.img, 0, 0, E.W, E.H); return; }
    const r = E.W * 0.07; g.fillStyle = '#000'; g.beginPath(); g.moveTo(r, 0); g.lineTo(E.W - r, 0); g.quadraticCurveTo(E.W, 0, E.W, r); g.lineTo(E.W, E.H - r); g.quadraticCurveTo(E.W, E.H, E.W - r, E.H); g.lineTo(r, E.H); g.quadraticCurveTo(0, E.H, 0, E.H - r); g.lineTo(0, r); g.quadraticCurveTo(0, 0, r, 0); g.fill();
  }
  function fazerMarmore(E) {   // a carta vira uma estátua grega: mármore claro com veios, mantendo o desenho (sem ler pixels, funciona com qualquer imagem)
    const W = E.W, H = E.H, c = tela(W, H), g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#f7f2e8'); gr.addColorStop(0.55, '#ece6da'); gr.addColorStop(1, '#d8d1c3'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (E.img) { g.globalCompositeOperation = 'luminosity'; g.drawImage(E.img, 0, 0, W, H); g.globalCompositeOperation = 'screen'; g.fillStyle = 'rgba(128,122,114,.72)'; g.fillRect(0, 0, W, H); }
    g.globalCompositeOperation = 'multiply';
    g.globalAlpha = 0.45; g.drawImage(granulado(W / 6, H / 6, 205, 255), 0, 0, W, H); g.globalAlpha = 0.3; g.drawImage(granulado(W / 2, H / 2, 215, 255), 0, 0, W, H); g.globalAlpha = 1;
    veios(g, W, H, E.s, 6, 'rgba(105,114,138,.55)', 1.8); veios(g, W, H, E.s, 10, 'rgba(118,124,146,.3)', 0.8);
    const gv = g.createRadialGradient(W / 2, H * 0.45, H * 0.2, W / 2, H / 2, H * 0.65); gv.addColorStop(0, '#ffffff'); gv.addColorStop(1, '#a59d91'); g.fillStyle = gv; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-in'; mascara(E, g);
    E.pedra = c;
    const grande = []; for (let i = 0; i < 4; i++) rachar({ x: rnd(0.2, 0.8) * W, y: rnd(0.2, 0.75) * H }, rnd(0, PI2), 9 + (Math.random() * 7 | 0), E.s, grande, 0);
    E.rach = grande;   // rachaduras douradas que crescem quando um aliado quebra a maldição
  }
  function pecas(E) {   // a estátua vira 32 pedaços
    const W = E.W, H = E.H, c = { x: W * (0.5 + rnd(-0.08, 0.08)), y: H * (0.45 + rnd(-0.08, 0.08)) }, N = 16, per = [];
    for (let i = 0; i < N; i++) { const s = i / N * 4, side = Math.floor(s), f = s - side; per.push({ x: (side === 0 ? f * W : side === 1 ? W : side === 2 ? (1 - f) * W : 0) + rnd(-6, 6), y: (side === 0 ? 0 : side === 1 ? f * H : side === 2 ? H : (1 - f) * H) + rnd(-6, 6) }); }
    const out = [], mk = pts => { const m = { x: 0, y: 0 }; pts.forEach(p => { m.x += p.x / pts.length; m.y += p.y / pts.length; }); const d = Math.hypot(m.x - W / 2, m.y - H / 2) || 1, v = rnd(80, 240); return { pts: pts, c: m, vx: (m.x - W / 2) / d * v, vy: (m.y - H / 2) / d * v - 80, r: rnd(-3, 3), delay: rnd(0, 0.06), y: 0, vyq: 0, chao: false }; };
    for (let i = 0; i < N; i++) {
      const a = per[i], b = per[(i + 1) % N], a2 = { x: c.x + (a.x - c.x) * 0.55 + rnd(-8, 8), y: c.y + (a.y - c.y) * 0.55 + rnd(-8, 8) }, b2 = { x: c.x + (b.x - c.x) * 0.55 + rnd(-8, 8), y: c.y + (b.y - c.y) * 0.55 + rnd(-8, 8) };
      out.push(mk([c, a2, b2]), mk([a2, a, b, b2]));
    }
    return out;
  }
  function poeira(E, x, y, n, forte, ouro) {
    for (let i = 0; i < n; i++) E.ps.push({ x: E.ox + x + rnd(-8, 8), y: E.oy + y + rnd(-8, 8), vx: rnd(-40, 40) * (forte ? 2 : 1), vy: rnd(-60, 10) * (forte ? 1.5 : 1), g: forte ? 120 : 40, v: rnd(0.6, 1.2), m: 1.2, r: rnd(5, 12) * E.s * (forte ? 1.4 : 1), k: ouro ? 2 : Math.random() < 0.3 ? 1 : 0 });
  }
  function varrer(E, p) {   // o mármore avança pela carta a partir do lado da Rayvilin, com uma linha de poeira dourada na frente
    const W = E.W, H = E.H, d = E.dir, L = (Math.abs(d.x) * W + Math.abs(d.y) * H) / 2, C = { x: W / 2, y: H / 2 };
    const S0 = { x: C.x - d.x * L, y: C.y - d.y * L }, S1 = { x: C.x + d.x * L, y: C.y + d.y * L }, f = p * 1.12 - 0.06;
    const m = E.tmp.getContext('2d'); m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, W, H); m.drawImage(E.pedra, 0, 0);
    const a = clamp(f - 0.07), b = Math.max(a, clamp(f + 0.03)), gm = m.createLinearGradient(S0.x, S0.y, S1.x, S1.y);
    gm.addColorStop(0, 'rgba(0,0,0,1)'); gm.addColorStop(a, 'rgba(0,0,0,1)'); gm.addColorStop(b, 'rgba(0,0,0,0)'); gm.addColorStop(1, 'rgba(0,0,0,0)');
    m.globalCompositeOperation = 'destination-in'; m.fillStyle = gm; m.fillRect(0, 0, W, H);
    E.g.drawImage(E.tmp, E.ox, E.oy);
    const fp = { x: S0.x + (S1.x - S0.x) * clamp(f), y: S0.y + (S1.y - S0.y) * clamp(f) };
    E.g.save(); E.g.globalCompositeOperation = 'lighter'; E.g.translate(E.ox + fp.x, E.oy + fp.y); E.g.rotate(Math.atan2(d.y, d.x) + Math.PI / 2);
    const gl = E.g.createLinearGradient(0, -16 * E.s, 0, 16 * E.s); gl.addColorStop(0, 'rgba(255,205,90,0)'); gl.addColorStop(0.5, 'rgba(255,238,175,.85)'); gl.addColorStop(1, 'rgba(255,205,90,0)');
    E.g.fillStyle = gl; E.g.fillRect(-L * 1.6, -16 * E.s, L * 3.2, 32 * E.s); E.g.restore();
    for (let i = 0; i < 3; i++) poeira(E, fp.x + rnd(-0.3, 0.3) * (Math.abs(d.y) * W + Math.abs(d.x) * H), fp.y + rnd(-0.3, 0.3) * (Math.abs(d.x) * H + Math.abs(d.y) * W), 1, false, Math.random() < 0.5);
  }
  function quebrarFrame(E, a, dt) {   // libertação: rachaduras douradas e o mármore voa; execução: a estátua estoura e os pedaços caem no chão
    const g = E.g, fatal = E.estado === 'executando', TCR = fatal ? 0 : 450;
    if (a < TCR) {
      const p = a / TCR; g.drawImage(E.pedra, E.ox, E.oy);
      g.save(); g.translate(E.ox, E.oy); g.lineJoin = 'round'; g.lineCap = 'round';
      for (const l of E.rach) {
        const k = Math.max(1, Math.round((l.length - 1) * p)); g.beginPath(); for (let i = 0; i <= k; i++) i ? g.lineTo(l[i].x, l[i].y) : g.moveTo(l[i].x, l[i].y);
        g.globalCompositeOperation = 'source-over'; g.strokeStyle = 'rgba(70,45,15,.7)'; g.lineWidth = 5 * E.s; g.stroke();   // sulco escuro: a rachadura aparece no mármore claro
        g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(255,190,60,.95)'; g.lineWidth = 3 * E.s; g.stroke(); g.strokeStyle = '#fff8dc'; g.lineWidth = 1.2 * E.s; g.stroke();
        if (Math.random() < 0.3) poeira(E, l[k].x, l[k].y, 1, false, true);
      }
      g.restore();
      E.alvo.style.translate = E.calmo ? '' : rnd(-2, 2) * p + 'px ' + rnd(-2, 2) * p + 'px';
      return;
    }
    if (!E.pecas) {
      E.pecas = pecas(E); E.badge.style.display = 'none'; poeira(E, E.W / 2, E.H / 2, 16, true, !fatal); E.alvo.style.translate = '';
      if (fatal) { E.alvo.style.visibility = 'hidden'; E.cv.style.visibility = 'visible'; }   // a carta some; só os pedaços de mármore continuam
    }
    const b = (a - TCR) / 1000, chao = E.H + E.m * 0.55;
    for (const p of E.pecas) {
      const u = Math.max(0, b - p.delay); let x, y, rot, al;
      if (fatal) {   // caem com peso, quicam e viram entulho
        x = p.vx * 0.55 * Math.min(u, 0.7); y = p.vy * 0.4 * u + 900 * u * u; const fundo = chao - (p.c.y + 6);
        if (y > fundo) { y = fundo - Math.abs(Math.sin(u * 14)) * 10 * Math.exp(-u * 6); }
        rot = p.r * Math.min(u, 0.6); al = 1 - clamp((u - 1.0) / 0.45);
      } else { x = p.vx * u; y = p.vy * u + 400 * u * u; rot = p.r * u; al = 1 - clamp((u - 0.45) / 0.55); }
      if (al <= 0) continue;
      g.save(); g.globalAlpha = al; g.translate(E.ox + p.c.x + x, E.oy + p.c.y + y); g.rotate(rot); g.translate(-p.c.x, -p.c.y);
      g.beginPath(); p.pts.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.closePath();
      g.strokeStyle = 'rgba(60,56,52,.55)'; g.lineWidth = 2.2; g.stroke(); g.clip(); g.drawImage(E.pedra, 0, 0); g.restore();
    }
    if (b >= (fatal ? 1.5 : 1.1)) {
      E.estado = 'livre'; E.pecas = null; E.alvo.style.translate = '';
      if (E.fim) { const f = E.fim; E.fim = null; f(); }
    }
  }
  function quadroE(E, t) {
    if (E.parou) return;
    const dt = Math.min(0.05, Math.max(0, (t - E.ult) / 1000)); E.ult = t; const g = E.g, a = t - E.t0;
    g.clearRect(0, 0, E.cv.width, E.cv.height);
    if (E.estado === 'petrificando') {
      const p = ease(Math.min(1, a / 850));
      if (p >= 1) { E.estado = 'pedra'; E.badge.style.display = ''; if (E.aoPetrificar) { const f = E.aoPetrificar; E.aoPetrificar = null; f(); } try { E.badge.animate([{ transform: 'scale(.3) rotate(-30deg)' }, { transform: 'scale(1.25) rotate(6deg)', offset: 0.6 }, { transform: 'scale(1) rotate(0)' }], { duration: 380 }); } catch (e) { /* sem animação */ } g.drawImage(E.pedra, E.ox, E.oy); }
      else varrer(E, p);
    } else if (E.estado === 'pedra') g.drawImage(E.pedra, E.ox, E.oy);
    else if (E.estado === 'quebrando' || E.estado === 'executando') quebrarFrame(E, a, dt);
    E.ps = E.ps.filter(p => p.v > 0);
    for (const p of E.ps) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.v -= dt; p.r += 10 * dt; const al = Math.max(0, p.v / p.m);
      if (p.k === 2) { g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,215,120,' + (0.7 * al).toFixed(3) + ')'; g.beginPath(); g.arc(p.x, p.y, p.r * 0.22, 0, PI2); g.fill(); g.globalCompositeOperation = 'source-over'; }
      else { g.fillStyle = p.k ? 'rgba(236,230,220,' + (0.75 * al).toFixed(3) + ')' : 'rgba(175,168,160,' + (0.4 * al).toFixed(3) + ')'; g.beginPath(); g.arc(p.x, p.y, p.k ? p.r * 0.35 : p.r, 0, PI2); g.fill(); }
    }
    if ((E.estado === 'pedra' || E.estado === 'livre') && !E.ps.length) E.rodando = false;   // estátua parada não gasta bateria
    else requestAnimationFrame(tt => quadroE(E, tt));
  }
  function iniciar(E) { if (E.rodando) return; E.rodando = true; requestAnimationFrame(tt => { E.ult = tt; quadroE(E, tt); }); }
  // Arena GOGHOS: a arte da carta é um <image> dentro do SVG .original-card. Ela é desenhada numa tela do tamanho do
  // elemento, na posição em que aparece, para o mármore seguir o contorno real da carta (o fundo transparente fica de fora).
  function arteDoSvg(alvo) {
    const no = alvo.querySelector('svg.original-card image.card-art, svg.original-card image');
    const href = no && (no.getAttribute('href') || no.getAttribute('xlink:href'));
    if (!href) return Promise.reject(new Error('sem arte'));
    return new Promise(function (ok, falha) {
      const im = new Image();
      im.onload = function () {
        const r = alvo.getBoundingClientRect(), q = no.getBoundingClientRect(), W = WB, H = Math.round(WB * (r.height / Math.max(1, r.width)) || WB * 1.67);
        const sx = W / Math.max(1, r.width), sy = H / Math.max(1, r.height), c = tela(W, H);
        c.getContext('2d').drawImage(im, (q.left - r.left) * sx, (q.top - r.top) * sy, q.width * sx, q.height * sy);
        ok(c);
      };
      im.onerror = falha; im.src = href;
    });
  }
  function preparar(alvo, calmo) {
    let E = mapa.get(alvo);
    if (E) { E.calmo = calmo; return E.pronto; }
    // arena (v0.81.0): a carta é SVG; a <img> dentro dela é o emblema da habilidade, não a arte. Usar o emblema travava a
    // estátua quando ele ainda não tinha carregado (o 'load' não vinha e a partida ficava em "Ataque em andamento…").
    const img = alvo.tagName === 'IMG' ? null : alvo.querySelector('svg.original-card') ? null : alvo.querySelector('img');
    E = { alvo: alvo, img: img, estado: 'livre', ps: [], ult: 0, t0: 0, calmo: calmo, vis0: alvo.style.visibility };
    mapa.set(alvo, E);
    E.pronto = new Promise(function (resolve) {
      const montar = function () {
        if (E.parou) { resolve(E); return; }
        const fonte = E.img, r = alvo.getBoundingClientRect();
        const asp = fonte && fonte.naturalWidth ? fonte.naturalHeight / fonte.naturalWidth : fonte && fonte.width ? fonte.height / fonte.width : (r.height / Math.max(1, r.width)) || 1.67;
        const W = WB, H = Math.round(WB * asp), m = Math.round(W * 0.25);
        Object.assign(E, { W: W, H: H, ox: m, oy: m, m: m, s: W / 460 });
        E.cv = tela(W + 2 * m, H + 2 * m); E.g = E.cv.getContext('2d'); E.tmp = tela(W, H);
        if (global.getComputedStyle(alvo).position === 'static') alvo.style.position = 'relative';
        Object.assign(E.cv.style, { position: 'absolute', left: -m / W * 100 + '%', top: -m / H * 100 + '%', width: E.cv.width / W * 100 + '%', height: E.cv.height / H * 100 + '%', pointerEvents: 'none', zIndex: 3 });
        alvo.appendChild(E.cv);
        fazerMarmore(E);
        const b = document.createElement('div'); b.innerHTML = gorgoneionSVG();
        const lado = global.GoghosCardShape && global.GoghosCardShape.freeSide ? global.GoghosCardShape.freeSide(alvo) : 1;
        Object.assign(b.style, { position: 'absolute', [lado < 0 ? 'left' : 'right']: global.GoghosCardShape ? '-2%' : '-6%', top: global.GoghosCardShape ? '12%' : '3%', width: '24%', aspectRatio: '40 / 42', zIndex: 4, pointerEvents: 'none', display: 'none', filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.45))' });
        alvo.appendChild(b); E.badge = b;
        resolve(E);
      };
      let montou = false; const uma = function () { if (!montou) { montou = true; montar(); } };
      setTimeout(uma, 1500);   // arena: nunca espera para sempre pela arte; sem ela, vira um bloco de mármore
      if (img) { if (img.complete && img.naturalWidth) uma(); else { img.addEventListener('load', uma, { once: true }); img.addEventListener('error', uma, { once: true }); } }
      else arteDoSvg(alvo).then(function (c) { if (!montou) E.img = c; uma(); }, uma);   // arena: carta em SVG
    });
    return E.pronto;
  }
  function petrificar(E, dir) {   // devolve uma promessa que termina quando o mármore cobre a carta toda
    E.estado = 'petrificando'; E.t0 = performance.now(); E.dir = dir; E.pecas = null; iniciar(E);
    return new Promise(function (r) { let feito = false; const ok = () => { if (!feito) { feito = true; r(); } }; E.aoPetrificar = ok; setTimeout(ok, 2500); });
  }

  /* ---------------- ESTÁTUA: O DADO DAS MOIRAS E O OLHAR DA GÓRGONA ---------------- */
  function maldicao(origem, alvo, E, op, dd, ok) {
    const calmo = op.calmo != null ? !!op.calmo : calmoSistema, snd = sonoriza(op), nP = calmo ? 0.5 : 1;
    const ro = caixa(origem), rt = caixa(alvo), W = global.innerWidth, H = global.innerHeight;
    const OL = (op.ponto ? [op.ponto] : (op.olhos || ARTE.olhos)).map(f => fracao(ro, f)), O = { x: OL.reduce((a, p) => a + p.x, 0) / OL.length, y: OL.reduce((a, p) => a + p.y, 0) / OL.length }, T = fracao(rt, op.mira), C = centro(ro), CT = centro(rt);   // o olhar sai dos dois olhos
    const ICO = op.icone === false ? null : fracao(ro, op.icone || ARTE.icone), COB = op.cobra === false ? null : fracao(ro, op.cobra || ARTE.cobra), k2 = OL.length > 1 ? 0.62 : 1;
    const dx = T.x - O.x, dy = T.y - O.y, dist = Math.hypot(dx, dy) || 1, ux = dx / dist, uy = dy / dist, an = Math.atan2(uy, ux);
    const esc = escDe(ro), eb = clamp(esc, 0.8, 1.4), dS = clamp(ro.width * 0.34, 34, 90), Z = lugarDoDado(C, CT, dS, W, H);
    const extT = Math.abs(ux) * rt.width / 2 + Math.abs(uy) * rt.height / 2, SP = { x: CT.x - ux * extT * 0.85, y: CT.y - uy * extT * 0.85 + rt.height * 0.1 }, rE = rt.width * 0.4;
    const T_COBRAS = 220, T_LANCA = 640, T_POUSA = T_LANCA + 760, T_CARGA = T_POUSA + 160, T_ESC = T_POUSA + 420, T_OLHAR = T_POUSA + 660, T_ACERTA = T_OLHAR + 230, FIM = ok ? T_ACERTA + 1150 : T_ACERTA + 900;
    const restO = guarda(origem), restA = guarda(alvo), bfO = filtroBase(origem), bfA = filtroBase(alvo);
    let L = [], LF = [], aneis = [], txt = [], banner = false, tAcerta = null, flash = 0, pet = null, sacode = 0;
    const corRes = ok ? OURO : '214,150,70';
    const dado = criaDado({ x: C.x, y: ro.top + ro.height * 0.2 }, Z, dS, dd, T_LANCA, T_POUSA - T_LANCA, function (nome, i, x, y) {
      snd('quica', i); for (let k = 0; k < 4 * nP; k++) pt(LF, { f: 'fumaca', add: false, cor: 'rgba(235,228,215,A)', x: x + rnd(-0.4, 0.4) * dS, y: y + dS * 0.5, vx: rnd(-50, 50) * esc, vy: -rnd(10, 40) * esc, atr: 2, s: rnd(5, 9) * esc, fim: 2, life: rnd(350, 600) });
    });
    const extraOlhar = function (g, tipo, cf) {   // no vaso: o olhar e o alvo virando pedra
      g.fillStyle = cf; g.strokeStyle = cf; g.lineCap = 'round'; g.lineWidth = 6 * esc;
      OL.forEach(function (E0) { g.beginPath(); g.moveTo(E0.x, E0.y); g.lineTo(T.x, T.y); g.stroke(); g.beginPath(); g.ellipse(E0.x, E0.y, 10 * esc, 6 * esc, 0, 0, PI2); g.fill(); });
      hexCarta(g, CT.x, CT.y, rt.width * 1.05, rt.height * 1.04, 1); g.lineWidth = 5 * esc; g.stroke();
    };
    const extraEscudo = function (g, tipo, cf) { g.fillStyle = cf; g.strokeStyle = cf; g.lineWidth = 6 * esc; OL.forEach(function (E0) { g.beginPath(); g.moveTo(E0.x, E0.y); g.lineTo(SP.x, SP.y); g.stroke(); }); g.beginPath(); g.ellipse(SP.x, SP.y, rE * 0.84, rE, 0, 0, PI2); g.fill(); };
    const ev = [
      { t: 0, fn: () => snd('templo') },
      { t: 130, fn: () => { banner = true; if (op.titulo !== false) snd('faixa'); } },
      { t: T_COBRAS, fn: () => { snd('serpentes'); if (ICO) anel(aneis, ICO.x, ICO.y, 260 * esc, 'rgb(' + OURO + ')', 4 * esc, 0.9, ro.width * 0.12); } },
      { t: T_LANCA, fn: () => snd('lanca') },
      { t: T_POUSA, fn: P => {
        snd(ok ? 'sentenca' : 'poupado'); anel(aneis, Z.x, Z.y, 380 * esc, 'rgb(' + corRes + ')', 5 * esc, 0.9, dS * 0.6);
        for (let i = 0; i < 10 * nP; i++) { const a = rnd(0, PI2), v = rnd(120, 380) * esc; pt(L, { f: 'faisca', cor: i % 2 ? '#fff' : 'rgb(' + corRes + ')', x: Z.x, y: Z.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 3, s: rnd(6, 13) * esc, fim: 0.2, life: rnd(300, 600) }); }
        txt.push({ t0: P.t, grego: true, x: clamp(Z.x, 90 * esc, W - 90 * esc), y: Z.y + dS * 1.05, txt: ok ? 'PETRIFICADO' : 'RESISTIU', tam: 22 * esc, fill: ok ? '#ffe9a8' : '#ffd8a8', stroke: ok ? '#3a1f8a' : '#5a3412', life: FIM - T_POUSA - 250, rise: 0 });
        txt.push({ t0: P.t + 60, x: Z.x + dS * 0.78, y: Z.y - dS * 0.72, txt: String(dd), tam: 32 * esc, rot: 0.1, fill: '#fff', stroke: ok ? '#3a1f8a' : '#7a4a1c', life: FIM - T_POUSA - 300, rise: 0 });
        if (op.onDado) { try { op.onDado({ dado: dd, petrificado: ok }); } catch (x) { console.error(x); } }
      } },
      { t: T_CARGA, fn: () => snd('carga') },
      { t: T_OLHAR, fn: () => snd('olhar') },
      { t: T_ACERTA, fn: P => {
        tAcerta = P.t; flash = 1;
        if (ok) {
          snd('petrifica'); P.hit(110); P.lento(520, 0.35, 110); P.impacto([['neg', 46], ['pos', 36]], T.x, T.y, extraOlhar); P.tremor = 8;
          anel(aneis, CT.x, CT.y, 600 * esc, 'rgb(' + OURO + ')', 5 * esc, 1, rt.width * 0.3); anel(aneis, CT.x, CT.y, 360 * esc, '#f4efe4', 4 * esc, 0.9, rt.width * 0.3);
          pet = petrificar(E, { x: ux, y: uy });
          if (op.onImpacto) { try { op.onImpacto({ dado: dd, petrificado: true }); } catch (x) { console.error(x); } }
        } else {
          snd('escudo'); P.hit(80); P.impacto([['pos', 40]], SP.x, SP.y, extraEscudo); P.tremor = 6; sacode = 1;
          anel(aneis, SP.x, SP.y, 520 * esc, 'rgb(' + OURO + ')', 4 * esc, 1, rE * 0.6);
          for (let i = 0; i < 26 * nP; i++) { const a = an + Math.PI + rnd(-1.2, 1.2), v = rnd(300, 1000) * esc; pt(L, { f: 'risco', cor: i % 3 ? 'rgb(' + OURO + ')' : 'rgb(' + ROSA + ')', x: SP.x, y: SP.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, atr: 2.6, s: rnd(1.5, 2.8) * esc, life: rnd(220, 420), len: 0.04 }); }
          txt.push({ t0: P.t, x: clamp(SP.x, 70 * esc, W - 70 * esc), y: SP.y - rE * 1.25, txt: 'KLANG!', tam: 40 * esc, rot: -0.1, fill: '#ffe6b0', stroke: '#5a3412', life: 520, rise: 0, sk: -0.15 });
        }
      } }
    ];
    if (!ok) ev.push({ t: T_ESC, fn: () => snd('escudoSurge') });

    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, fimA = 1 - ease(clamp((t - (FIM - 450)) / 450)), a = ease(clamp(t / 500)) * fimA;
      flash = Math.max(0, flash - dt * 4); sacode = Math.max(0, sacode - dt * 3);
      const carga = t >= T_CARGA ? ease(clamp((t - T_CARGA) / (T_OLHAR - T_CARGA))) * (tAcerta == null ? 1 : Math.max(0, 1 - (t - tAcerta) / 350)) : 0;
      origem.style.filter = bfO + 'drop-shadow(0 0 ' + (5 + 14 * Math.max(carga, 0.3 * a)).toFixed(1) + 'px rgba(' + (carga > 0.2 ? OURO : VIOLETA) + ',' + (0.35 + 0.55 * Math.max(carga, 0.3 * a)).toFixed(2) + '))';
      origem.style.scale = String(1 + 0.04 * carga);
      if (!ok) { const s = calmo ? 0 : 3 * esc * sacode; alvo.style.translate = rnd(-s, s).toFixed(1) + 'px ' + rnd(-s, s).toFixed(1) + 'px'; }
      alvo.style.filter = flash > 0.02 && ok ? bfA + 'brightness(' + (1 + flash * (calmo ? 0.4 : 1.2)).toFixed(2) + ') saturate(' + (1 - 0.6 * flash).toFixed(2) + ')' : '';

      escurecer(g, W, H, 0.55 * a, [{ x: C.x, y: C.y, rx: ro.width * 0.95, ry: ro.height * 0.95 }, { x: CT.x, y: CT.y, rx: rt.width * 0.9, ry: rt.height * 0.85 }, { x: Z.x, y: Z.y, rx: dS * 2.4, ry: dS * 2.2 }]);
      vinheta(g, W, H, (C.x + CT.x) / 2, (C.y + CT.y) / 2, Math.max(dist, 200) * 0.6, Math.hypot(W, H) * 0.62, carga > 0.2 ? OURO : VIOLETA, 0.28 * a);
      // a cabeleira de serpentes
      const cresc = easeOut(clamp((t - T_COBRAS) / 450)) * fimA, bote = t >= T_OLHAR ? easeOut(clamp((t - T_OLHAR) / 160)) * (1 - ease(clamp((t - T_ACERTA - 380) / 420))) : 0.3 * carga;
      cabeleira(g, ro, t, cresc, ok ? T : SP, bote, esc, W, H);
      // o olho junta energia
      if (ICO && a > 0.01 && t >= T_COBRAS) {   // o ícone da passiva (a estrela com o olho) acende
        const al = ease(clamp((t - T_COBRAS) / 300)) * fimA * (0.6 + 0.4 * Math.sin(t / 90)), rr = ro.width * 0.24; g.save(); g.globalCompositeOperation = 'lighter';
        const gr = g.createRadialGradient(ICO.x, ICO.y, 0, ICO.x, ICO.y, rr); gr.addColorStop(0, 'rgba(' + OURO + ',' + (0.6 * al).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + OURO + ',0)'); g.fillStyle = gr; g.fillRect(ICO.x - rr, ICO.y - rr, rr * 2, rr * 2); g.restore();
      }
      if (COB && carga > 0.05) {   // a serpente do ombro também encara o alvo
        const rr = ro.width * 0.07 * (0.6 + 0.6 * carga); g.save(); g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(COB.x, COB.y, 0, COB.x, COB.y, rr); gr.addColorStop(0, 'rgba(255,90,90,' + (0.8 * carga).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,60,90,0)'); g.fillStyle = gr; g.fillRect(COB.x - rr, COB.y - rr, rr * 2, rr * 2); g.restore();
      }
      if (carga > 0.01) OL.forEach(function (E0, idx) {
        const r = (6 + 16 * carga) * esc * k2; g.save(); g.globalCompositeOperation = 'lighter';
        const gr = g.createRadialGradient(E0.x, E0.y, 0, E0.x, E0.y, r * 2.2); gr.addColorStop(0, 'rgba(255,248,200,1)'); gr.addColorStop(0.4, 'rgba(' + ROSA + ',.5)'); gr.addColorStop(1, 'rgba(' + ROSA + ',0)'); g.fillStyle = gr; g.fillRect(E0.x - r * 2.2, E0.y - r * 2.2, r * 4.4, r * 4.4);
        g.strokeStyle = 'rgba(' + OURO + ',.85)'; g.lineWidth = 1.6 * esc; for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(E0.x, E0.y, r * 1.7, r * 0.55, t / 200 + k * 1.05 + idx, 0, PI2); g.stroke(); }
        g.restore();
        if (dt > 0 && t < T_OLHAR) { const a2 = rnd(0, PI2), d2 = rnd(60, 140) * esc; pt(L, { f: 'ponto', cor: Math.random() < 0.5 ? 'rgb(' + OURO + ')' : 'rgb(' + ROSA + ')', x: E0.x + Math.cos(a2) * d2, y: E0.y + Math.sin(a2) * d2, vx: -Math.cos(a2) * d2 * 4, vy: -Math.sin(a2) * d2 * 4, atr: 0, s: rnd(1.2, 2.4) * esc, fim: 0.3, life: 240 }); }
      });
      if (t >= T_OLHAR - 40 && t < T_OLHAR + 300) OL.forEach(function (E0, idx) { brilhoKira(g, E0.x, E0.y, 26 * esc * Math.sin(Math.PI * clamp((t - T_OLHAR + 40 - idx * 40) / 340)), (t - T_OLHAR) / 300 + idx, 1); });
      // o escudo de Perseu (quando ela falha)
      if (!ok && t >= T_ESC) {
        const u = clamp((t - T_ESC) / 260), al = 1 - ease(clamp((t - (FIM - 600)) / 400));
        escudoBronze(g, SP.x + (calmo ? 0 : rnd(-1, 1) * 3 * esc * sacode), SP.y, rE * pop(u), al, -0.12 + an * 0.05, t);
      }
      // o olhar
      if (t >= T_OLHAR) {
        const fim2 = ok ? T : SP, h = clamp((t - T_OLHAR) / (T_ACERTA - T_OLHAR)), al = tAcerta == null ? 1 : Math.max(0, 1 - (t - tAcerta) / (ok ? 420 : 260));
        OL.forEach(function (E0) { raioOlhar(g, E0, { x: E0.x + (fim2.x - E0.x) * h, y: E0.y + (fim2.y - E0.y) * h }, rt.width * 0.3 * h * k2, al, t, esc); });
        if (!ok && tAcerta != null && t - tAcerta < 320) {   // o bronze devolve o olhar: o raio ricocheteia para cima e se desfaz
          const s = (t - tAcerta) / 320, ra = an + Math.PI + (Math.cos(an) >= 0 ? 0.9 : -0.9), Rf = { x: SP.x + Math.cos(ra) * 260 * esc * easeOut(s), y: SP.y + Math.sin(ra) * 260 * esc * easeOut(s) - 120 * esc * s };
          raioOlhar(g, SP, Rf, 18 * esc, 1 - s, t, esc);
        }
      }
      if (flash > 0 && ok) { g.save(); g.globalCompositeOperation = 'lighter'; const rr = 140 * esc, gr = g.createRadialGradient(CT.x, CT.y, 0, CT.x, CT.y, rr); gr.addColorStop(0, 'rgba(255,248,215,' + flash.toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + OURO + ',0)'); g.fillStyle = gr; g.fillRect(CT.x - rr, CT.y - rr, rr * 2, rr * 2); g.restore(); }
      // o dado das Moiras
      const br = t >= T_POUSA ? (0.6 + 0.4 * Math.sin((t - T_POUSA) / 70)) * (1 - ease(clamp((t - T_ACERTA) / 400))) : 0, daA = 1 - ease(clamp((t - (FIM - 500)) / 350));
      if (daA > 0.01) { g.save(); g.globalAlpha = daA; dado.desenhar(g, t, br, corRes); g.restore(); }
      passoPt(LF, dt); desenharPt(g, LF); passoPt(L, dt); desenharPt(g, L); passoAneis(g, aneis, dt);
      const hb = templo(g, W, H, a, true);
      for (let i = txt.length - 1; i >= 0; i--) {
        const p = txt[i], u = (t - p.t0) / p.life; if (u > 1) { txt.splice(i, 1); continue; } if (u < 0) continue;
        g.globalAlpha = u > 0.8 ? 1 - (u - 0.8) / 0.2 : 1;
        if (p.grego) textoGrego(g, p.txt, p.x, p.y, p.tam * Math.max(0.3, pop(clamp(u * 8))), p.fill, p.stroke, p.tam * 0.14);
        else texto(g, p.txt, p.x, p.y, p.tam * Math.max(0.3, pop(clamp(u * 8))), p.rot || 0, p.fill, p.stroke, p.sk);
        g.globalAlpha = 1;
      }
      if (op.titulo !== false && banner) {
        const u0 = t - 130, bw = clamp(dist * 0.85 + 200, 300, W * 0.9) * eb, bh2 = 60 * eb;
        placa(g, clamp((C.x + CT.x) / 2, bw / 2 + 4, W - bw / 2 - 4), Math.max(bh2 * 0.7 + hb + 6, Math.min(ro.top, rt.top) - 22 * eb), Math.min(bw, W * 0.92), bh2,
          typeof op.titulo === 'string' ? op.titulo : 'OLHAR DA GÓRGONA', 'AS MOIRAS LANÇAM O DADO', u0 / 280, (u0 - (T_LANCA - 260)) / 260);
      }
    }
    function limpar() { restO(); restA(); if (op.onFim) { try { op.onFim(); } catch (x) { console.error(x); } } }
    return rodar(FIM, ev, desenhar, limpar, calmo, op).then(() => (pet || Promise.resolve()).then(() => ({ dado: dd, petrificado: ok })));
  }

  function luzLibertacao(alvo, op) {   // um aliado quebra a maldição: luz dourada, folhas de oliveira e "LIBERTO!"
    const calmo = op.calmo != null ? !!op.calmo : calmoSistema, snd = sonoriza(op), nP = calmo ? 0.5 : 1;
    const rt = caixa(alvo), C = centro(rt), W = global.innerWidth, H = global.innerHeight, esc = escDe(rt), T_LUZ = 450, FIM = 1650;
    let L = [], aneis = [], txt = [], tLuz = null;
    const ev = [{ t: 0, fn: () => snd('rachaduras') },
      { t: T_LUZ, fn: P => {
        snd('explode', false); snd('liberto'); tLuz = P.t; P.tremor = 5;
        anel(aneis, C.x, C.y, 700 * esc, '#fff', 5 * esc, 1, rt.width * 0.3); anel(aneis, C.x, C.y, 440 * esc, 'rgb(' + OURO + ')', 4 * esc, 0.9, rt.width * 0.3);
        for (let i = 0; i < 16 * nP; i++) { const a = rnd(0, PI2), v = rnd(80, 300) * esc; pt(L, { f: 'folha', add: false, cor: i % 3 ? '#8faa4e' : '#b9c97a', x: C.x + rnd(-0.3, 0.3) * rt.width, y: C.y + rnd(-0.3, 0.3) * rt.height, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120 * esc, ay: 180 * esc, atr: 1.4, s: rnd(5, 9) * esc, fim: 0.8, rot: rnd(0, PI2), vr: rnd(-6, 6), life: rnd(900, 1400) }); }   // folhas de oliveira
        for (let i = 0; i < 24 * nP; i++) { const a = rnd(0, PI2), v = rnd(60, 360) * esc; pt(L, { f: i % 4 ? 'ponto' : 'faisca', cor: i % 2 ? 'rgb(' + OURO + ')' : '#fff', x: C.x, y: C.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60 * esc, atr: 1.2, s: i % 4 ? rnd(1.2, 2.6) * esc : rnd(8, 14) * esc, fim: 0.2, life: rnd(600, 1200) }); }
        txt.push({ t0: P.t + 80, x: clamp(C.x, 90 * esc, W - 90 * esc), y: C.y - rt.height * 0.05, txt: 'LIBERTO!', tam: 28 * esc, fill: '#fff8e0', stroke: '#8a6420', life: 1100, rise: 34 * esc });
      } }];
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt;
      if (t < T_LUZ) { const u = t / T_LUZ; g.save(); g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(C.x, C.y, 0, C.x, C.y, rt.height * 0.7); gr.addColorStop(0, 'rgba(' + OURO + ',' + (0.5 * u).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + OURO + ',0)'); g.fillStyle = gr; g.fillRect(C.x - rt.height, C.y - rt.height, rt.height * 2, rt.height * 2); g.restore(); }
      if (tLuz != null && t - tLuz < 900) {   // raios de luz girando
        const s = (t - tLuz) / 900, al = 1 - ease(s), R = rt.height * (0.6 + 0.6 * easeOut(s));
        g.save(); g.globalCompositeOperation = 'lighter'; g.translate(C.x, C.y); g.rotate(s * 0.6);
        for (let i = 0; i < 12; i++) { g.rotate(PI2 / 12); const gr = g.createLinearGradient(0, 0, R, 0); gr.addColorStop(0, 'rgba(255,240,190,' + (0.5 * al).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + OURO + ',0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.lineTo(R, -R * 0.07); g.lineTo(R, R * 0.07); g.closePath(); g.fill(); }
        g.restore();
      }
      passoPt(L, dt); desenharPt(g, L); passoAneis(g, aneis, dt);
      for (let i = txt.length - 1; i >= 0; i--) { const p = txt[i], u = (t - p.t0) / p.life; if (u > 1) { txt.splice(i, 1); continue; } if (u < 0) continue; g.globalAlpha = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1; textoGrego(g, p.txt, p.x, p.y - p.rise * easeOut(u), p.tam * Math.max(0.3, pop(clamp(u * 5))), p.fill, p.stroke, p.tam * 0.14); g.globalAlpha = 1; }
    }
    return rodar(FIM, ev, desenhar, function () {}, calmo, op);
  }

  Efeitos.estatua = function (origem, alvo, op) {
    op = Object.assign({ som: true, volume: 0.8, titulo: true, mira: { x: 0.5, y: 0.4 }, dado: null }, op);
    if (!origem || !alvo) return Promise.resolve(null);
    const calmo = op.calmo != null ? !!op.calmo : calmoSistema, dd = op.dado ? clamp(Math.round(op.dado), 1, 6) : 1 + Math.floor(Math.random() * 6);
    return preparar(alvo, calmo).then(E => maldicao(origem, alvo, E, op, dd, dd <= 3));
  };
  Efeitos.estatua.rolar = function () { const d = 1 + Math.floor(Math.random() * 6); return { dado: d, petrificado: d <= 3 }; };
  Efeitos.estatua.petrificado = alvo => { const E = mapa.get(alvo); return !!E && E.estado === 'pedra'; };
  Efeitos.estatua.quebrar = function (alvo, op) {   // um aliado quebra a maldição: rachaduras douradas, o mármore voa e a carta volta
    op = Object.assign({ som: true, volume: 0.8 }, op);
    const E = mapa.get(alvo);
    if (!E || E.estado !== 'pedra') return Promise.resolve(false);
    E.calmo = op.calmo != null ? !!op.calmo : calmoSistema; E.estado = 'quebrando'; E.t0 = performance.now(); E.pecas = null; iniciar(E);
    const pedra = new Promise(r => { E.fim = () => r(true); });
    return Promise.all([pedra, luzLibertacao(alvo, op)]).then(function () { if (op.onFim) { try { op.onFim(); } catch (x) { console.error(x); } } return true; });
  };
  Efeitos.estatua.executar = function (origem, alvo, op) {   // a maldição não foi desfeita: o açoite inevitável despedaça a estátua
    op = Object.assign({ som: true, volume: 0.8, titulo: true, ponto: ARTE.rabo, mira: { x: 0.5, y: 0.45 }, restaurar: false }, op);
    const E = mapa.get(alvo);
    if (!E || E.estado !== 'pedra') return Promise.resolve(false);
    let fim, bateu = false; const quebra = new Promise(r => { fim = r; });
    const chicote = rabada(origem, alvo, Object.assign({}, op, { onFim: null, onImpacto: function () {
      bateu = true;
      E.calmo = op.calmo != null ? !!op.calmo : calmoSistema; E.estado = 'executando'; E.t0 = performance.now(); E.pecas = null; E.fim = () => fim(true);
      try { Som.explode && sonoriza(op)('explode', true); } catch (x) {}
      iniciar(E); if (op.onImpacto) { try { op.onImpacto(); } catch (x) { console.error(x); } }
    } }), true).then(function () { if (!bateu) fim(false); });   // arena: cancelado antes do golpe, a estátua fica como está
    return Promise.all([chicote, quebra]).then(function () {
      if (op.restaurar) { alvo.style.visibility = E.vis0; E.cv.style.visibility = ''; }
      if (op.onFim) { try { op.onFim(); } catch (x) { console.error(x); } }
      return true;
    });
  };
  Efeitos.estatua.remover = function (alvo) {
    const E = mapa.get(alvo); if (!E) return;
    E.parou = true; [E.fim, E.aoPetrificar].forEach(function (f) { if (f) { try { f(); } catch (x) { console.error(x); } } }); E.fim = E.aoPetrificar = null;   // arena: ninguém fica esperando
    if (E.cv) E.cv.remove(); if (E.badge) E.badge.remove(); alvo.style.visibility = E.vis0 || ''; alvo.style.translate = ''; mapa.delete(alvo);
  };
})(typeof window !== 'undefined' ? window : this);
