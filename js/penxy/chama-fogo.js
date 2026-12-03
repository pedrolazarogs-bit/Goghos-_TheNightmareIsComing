/*!
 * Efeitos do CHAMA · v3.1 (integrado à arena GOGHOS v0.85.0: pausa/cancelamento, moldura da carta, camada da queimadura e cut-in com a arte)
 * Efeitos do CHAMA · v3.1 (JS puro, sem áudio externo: tudo desenhado em canvas e sintetizado com Web Audio)
 *   Encenação de anime/mangá de luta: linhas de velocidade, cut-in do personagem, faixa com o nome do golpe, hit-stop,
 *   câmera lenta, quadros de impacto em preto e branco/negativo, onomatopeias e tremor.
 *   O fogo é o da animação original (luzes macias somadas, línguas de fogo esticadas para cima), e a queimadura
 *   contorna a carta inteira: as chamas nascem em toda a borda externa da arte e o miolo da carta continua à vista.
 *
 *   Fire Ball ........ Efeitos.bolaDeFogo(cartaOrigem, cartaAlvo, opções)   ataque: 50×6
 *   Esquentadinho .... Efeitos.queimar(carta, opções)                        passiva: dano contínuo por turno
 *
 *   await Efeitos.bolaDeFogo(chama, inimigo, { onImpacto: () => aplicarDano() });        // bola de fogo; acende o alvo por 6 turnos (50×6)
 *   await Efeitos.bolaDeFogo(chama, atacante, { tipo: 'revide' });                       // inimigo atacou o Chama: ele esquenta e solta um jato de chamas que queima o atacante por 3 turnos (35×3)
 *   await Efeitos.queimar.tick(carta, { dano: 50 });                                     // passou 1 turno: o fogo explode, número "−50", gasta 1 turno; apaga no último
 *   Efeitos.queimar(carta, { turnos: 6 });  Efeitos.queimar.apagar(carta);               // acender / apagar manualmente
 *   Efeitos.queimar.turnos(carta)                                                        // quantos turnos faltam (0 = não está queimando)
 *   Se a carta já está queimando, os turnos SOMAM (6 restantes + 3 do revide = 9). Use { acumular: false } para reiniciar a contagem.
 *
 * bolaDeFogo — opções: tipo 'ataque' | 'revide' · ponto {x,y} de onde sai o fogo na carta de origem, fração 0–1 (padrão 0.7, 0.45)
 *   mira {x,y} onde acerta no alvo (padrão 0.5, 0.45) · queimar nº de turnos que o alvo queima (padrão 6 no ataque, 3 no revide; 0 = não acende)
 *   onImpacto() · onFim() · som (true) · volume (0.8). Retorna Promise resolvida no fim.
 *   Novas (opcionais): dano (número mostrado no impacto, ex.: 50) · titulo (true, false ou um texto seu para a faixa)
 *   cutin (true: faixa com o rosto do Chama durante a carga; precisa de um <img> na carta) · rosto {x,y} centro do rosto na arte (padrão 0.5, 0.32)
 *   calmo (true/false; sem isso segue prefers-reduced-motion: sem hit-stop, câmera lenta, quadros piscando nem tremor)
 * queimar — opções: turnos (6) · acumular (true: soma aos turnos que faltam; false: substitui) · som · volume.
 *   tick: dano (número mostrado), numero (true), som. tick retorna Promise<boolean> (true = ainda queimando).
 * Requisitos de queimar: o elemento contém um <img> com a arte da carta (PNG/WebP com fundo transparente) e sem overflow:hidden.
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
  const pop = u => { u = clamp(u); const c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
  const forma = (s, a, b) => s < 0 ? 0 : (1 - Math.exp(-s / a)) * Math.exp(-s / b);   // sobe rápido e decai
  const sr = seed => { let s = (seed | 0) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return (s >>> 0) / 4294967296; }; };
  const tela = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };

  const FONTE = '"German Beauty","Arial Black",Impact,sans-serif';
  const TINTA = '#170806';                                         // nanquim (contorno)
  const FOGO = ['#c8160e', '#ff6a10', '#ffc12e', '#fff3c4'];      // vermelho, laranja, amarelo, miolo quase branco
  try { if (document.fonts) document.fonts.load('40px "German Beauty"'); } catch (e) { /* sem a API de fontes */ }

  /* ═════════ DESENHO BÁSICO ═════════ */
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
      const hw = medir(g, s, tam) / 2 + tam * 0.6, hh = tam * 1.1;
      g.save(); g.globalAlpha = 1; isolado(g, a, x, y, hw + hh * Math.abs(Math.sin(rot || 0)), hh + hw * Math.abs(Math.sin(rot || 0)), c => textoM(c, s, x, y, tam, rot, c1, c2, sombra)); g.restore(); return;
    }
    const o = tam * 0.075;
    g.save(); g.translate(x, y); g.rotate(rot || 0);
    g.font = tam + 'px ' + FONTE; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.miterLimit = 2; g.lineWidth = tam * 0.2; g.strokeStyle = TINTA;
    g.strokeText(s, o * 2.2, o * 2.4); g.fillStyle = TINTA; g.fillText(s, o * 2.2, o * 2.4);
    g.strokeText(s, o * 1.1, o * 1.2); g.fillStyle = sombra || FOGO[0]; g.fillText(s, o * 1.1, o * 1.2);
    g.strokeText(s, 0, 0);
    const gr = g.createLinearGradient(0, -tam * 0.45, 0, tam * 0.45); gr.addColorStop(0, c1 || '#fff6b0'); gr.addColorStop(1, c2 || '#ff9a1f');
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
  function linhasParalelas(g, ux, uy, W, H, n, cor, seed, fase) {   // linhas de movimento paralelas (a tela "corre" na direção do golpe)
    const R = sr(seed), px = -uy, py = ux, D = Math.hypot(W, H); g.fillStyle = cor;
    for (let i = 0; i < n; i++) {
      const o = (R() - 0.5) * D, c = ((R() + fase) % 1) * D * 1.6 - D * 0.3, l = D * (0.12 + R() * 0.3), w = 1 + R() * 3.5;
      const x0 = W / 2 + px * o + ux * (c - D / 2), y0 = H / 2 + py * o + uy * (c - D / 2);
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 - ux * l + px * w, y0 - uy * l + py * w); g.lineTo(x0 - ux * l - px * w, y0 - uy * l - py * w); g.closePath(); g.fill();
    }
  }
  function estrela(g, x, y, R, n, rot, seed, ri) {   // estrela dentada de impacto (só monta o caminho)
    const r = sr(seed); g.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, rr = i % 2 ? R * (ri || 0.42) : R * (0.72 + r() * 0.5); i ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath();
  }
  function escurecer(g, W, H, a, buracos) {   // escurece a tela deixando "holofotes" sobre as cartas
    if (a <= 0.01) return;
    g.save(); g.globalAlpha = a; g.fillStyle = '#0c0607'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1;
    for (const b of buracos) {
      g.save(); g.translate(b.x, b.y); g.scale(b.rx, b.ry);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.7, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore();
    }
    g.restore();
  }
  function vinheta(g, W, H, a) {   // bordas em brasa
    if (a <= 0.01) return;
    const R = Math.hypot(W, H) / 2, gr = g.createRadialGradient(W / 2, H / 2, R * 0.45, W / 2, H / 2, R * 1.05);
    gr.addColorStop(0, 'rgba(255,70,10,0)'); gr.addColorStop(0.7, 'rgba(230,40,10,' + (0.35 * a).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(120,10,5,' + (0.75 * a).toFixed(3) + ')');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  function faisca4(g, x, y, r, cor, rot) {   // estrelinha de 4 pontas com contorno
    if (r < 1) return;
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.beginPath();
    g.moveTo(0, -r); g.lineTo(r * 0.24, -r * 0.24); g.lineTo(r, 0); g.lineTo(r * 0.24, r * 0.24); g.lineTo(0, r); g.lineTo(-r * 0.24, r * 0.24); g.lineTo(-r, 0); g.lineTo(-r * 0.24, -r * 0.24); g.closePath();
    g.lineJoin = 'round'; g.lineWidth = Math.max(1.5, r * 0.22); g.strokeStyle = TINTA; g.stroke(); g.fillStyle = cor; g.fill(); g.restore();
  }
  function anelT(g, x, y, r, cor, w) { if (r < 1 || w < 0.3) return; g.beginPath(); g.arc(x, y, r, 0, PI2); g.lineWidth = w * 2; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = w; g.strokeStyle = cor; g.stroke(); }

  /* ═════════ FOGO (o mesmo da animação original: luzes macias somadas, línguas esticadas para cima) ═════════ */
  let SPR;
  function sprites() {   // bolas de luz pré-desenhadas: amarelo, laranja, vermelho, fumaça
    if (SPR) return SPR;
    SPR = ['255,235,140', '255,130,30', '190,45,20', '44,38,42'].map(function (c) {
      const k = tela(64, 64), g = k.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(' + c + ',1)'); gr.addColorStop(0.4, 'rgba(' + c + ',0.55)'); gr.addColorStop(1, 'rgba(' + c + ',0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return k;
    });
    return SPR;
  }
  // k: 0 chama (muda de cor com a idade) · 1 brasa · 2 fumaça. Anda, desenha e descarta as que acabaram.
  function particulas(g, ps, dt) {
    const S = sprites();
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.v -= dt; p.r += p.vr * dt;
      if (p.v <= 0) { ps.splice(i, 1); continue; }
      const r = Math.max(0.5, p.r), u = 1 - p.v / p.m, a = Math.max(0, p.v / p.m);
      if (p.k === 2) { g.globalCompositeOperation = 'source-over'; g.globalAlpha = a * 0.35; g.drawImage(S[3], p.x - r, p.y - r, r * 2, r * 2); }
      else if (p.k === 1) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(S[0], p.x - r, p.y - r, r * 2, r * 2); }
      else { g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * 0.9; g.drawImage(S[u < 0.2 ? 0 : u < 0.55 ? 1 : 2], p.x - r * 0.75, p.y - r * 1.9, r * 1.5, r * 2.6); }   // língua de fogo: esticada para cima
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  const fogo = (ps, x, y, vx, vy, v, r) => ps.push({ x: x, y: y, vx: vx, vy: vy, g: 0, v: v, m: v, r: r, vr: -r * 0.8 / v, k: 0 });
  const brasa = (ps, x, y, vx, vy, v, r, g) => ps.push({ x: x, y: y, vx: vx, vy: vy, g: g, v: v, m: v, r: r, vr: 0, k: 1 });
  const fumaca = (ps, x, y, r) => ps.push({ x: x, y: y, vx: rnd(-12, 12), vy: -rnd(30, 70), g: 0, v: 1.1, m: 1.1, r: r, vr: 22, k: 2 });
  function bola(g, x, y, r, ang, t, k) {   // bola de fogo com borda tremulando
    g.save(); g.translate(x, y); g.rotate(ang); g.scale(k, 1); g.globalCompositeOperation = 'lighter';
    [[1.7, '255,70,10', 0.35], [1.25, '255,140,30', 0.6], [0.8, '255,215,100', 0.9], [0.42, '255,255,230', 1]].forEach(function (c, j) {
      g.fillStyle = 'rgba(' + c[1] + ',' + c[2] + ')'; if (j === 0) { g.shadowColor = '#ff6a00'; g.shadowBlur = 24; } else g.shadowBlur = 0;
      g.beginPath();
      for (let i = 0; i <= 24; i++) {
        const th = i / 24 * 6.283, w = 1 + 0.12 * Math.sin(th * 5 + t / 55 + j) + 0.08 * Math.sin(th * 3 - t / 37);
        i ? g.lineTo(Math.cos(th) * r * c[0] * w, Math.sin(th) * r * c[0] * w) : g.moveTo(Math.cos(th) * r * c[0] * w, Math.sin(th) * r * c[0] * w);
      }
      g.fill();
    });
    g.restore();
  }
  function clarao(g, x, y, flash, R, ex, dt) {   // o clarão e a onda de calor da explosão (como na animação original)
    const S = sprites();
    g.save(); g.globalCompositeOperation = 'lighter';
    if (flash > 0) { const r = R * (1.2 - flash * 0.3); g.globalAlpha = clamp(flash); g.drawImage(S[1], x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2); g.drawImage(S[0], x - r, y - r, r * 2, r * 2); }
    for (let i = ex.length - 1; i >= 0; i--) { const e = ex[i]; e.r += e.vr * dt; e.a -= dt * 2.4; if (e.a <= 0) { ex.splice(i, 1); continue; } g.globalAlpha = clamp(e.a * 0.8); g.drawImage(S[1], x - e.r, y - e.r, e.r * 2, e.r * 2); }
    g.restore();
  }
  function brilho(g, x, y, r, a, cor) {   // luz aditiva (ar quente)
    if (a <= 0.01 || r < 1) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a);
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(' + (cor || '255,190,80') + ',.85)'); gr.addColorStop(0.45, 'rgba(' + (cor || '255,120,30') + ',.35)'); gr.addColorStop(1, 'rgba(255,60,10,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
  }
  function cunha(g, O, T, w0, w1, cor) {   // silhueta do jato (nos quadros de impacto)
    const dx = T.x - O.x, dy = T.y - O.y, L = Math.hypot(dx, dy) || 1, px = -dy / L, py = dx / L;
    g.beginPath(); g.moveTo(O.x + px * w0, O.y + py * w0); g.lineTo(T.x + px * w1, T.y + py * w1); g.arc(T.x, T.y, w1, Math.atan2(py, px), Math.atan2(-py, -px), true); g.lineTo(O.x - px * w0, O.y - py * w0); g.closePath(); g.fillStyle = cor; g.fill();
  }

  /* ═════════ PARTÍCULAS SIMPLES (brasas, riscos, cacos) ═════════ */
  function pt(L, o) { L.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, ay: 0, atr: 0, life: 600, age: 0, s: 4, rot: 0, vr: 0, cor: '#ffd23f', f: 'brasa', len: 0.04 }, o)); }
  function passoPt(L, dt) {
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i]; p.age += dt * 1000; if (p.age >= p.life) { L.splice(i, 1); continue; }
      const d = Math.exp(-p.atr * dt); p.vx *= d; p.vy = p.vy * d + p.ay * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    }
  }
  function desenharPt(g, L) {
    for (const p of L) {
      const u = p.age / p.life, al = u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4;
      if (p.f === 'risco') { g.globalCompositeOperation = 'lighter'; g.globalAlpha = al; g.strokeStyle = p.cor; g.lineWidth = p.s; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * p.len, p.y - p.vy * p.len); g.stroke(); }
      else if (p.f === 'caco') {
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; const s = p.s * (1 - u * 0.5);
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.8, s * 0.2); g.lineTo(-s * 0.15, s * 0.9); g.lineTo(-s * 0.75, -s * 0.1); g.closePath();
        g.lineJoin = 'round'; g.lineWidth = Math.max(1.5, s * 0.3); g.strokeStyle = TINTA; g.stroke(); g.fillStyle = p.cor; g.fill(); g.restore();
      }
      else if (p.f === 'faisca') { g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; faisca4(g, p.x, p.y, p.s * (1 - u * 0.6), p.cor, p.rot); }
      else { g.globalCompositeOperation = 'lighter'; g.globalAlpha = al; const s = p.s * (1 - 0.5 * u); g.fillStyle = p.cor; g.beginPath(); g.arc(p.x, p.y, s, 0, PI2); g.fill(); g.globalAlpha = al * 0.35; g.beginPath(); g.arc(p.x, p.y, s * 2.4, 0, PI2); g.fill(); }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  function aneis(g, A, t) {
    for (let i = A.length - 1; i >= 0; i--) {
      const a = A[i], u = (t - a.t0) / a.dur; if (u >= 1) { A.splice(i, 1); continue; } if (u < 0) continue;
      anelT(g, a.x, a.y, lerp(a.r0, a.r1, easeOut(u)), a.cor, a.w * (1 - 0.7 * u));
    }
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
  function cutin(g, W, H, cy, bh, img, rosto, u, sai, t, lado) {   // faixa do "corte" com o rosto do personagem (clássico de anime antes do golpe)
    const e = easeOut(clamp(u)), o = ease(clamp(sai)); if (e <= 0.001 || o >= 0.999) return;
    const desl = (1 - e) * -W * lado + o * W * lado;
    g.save(); g.translate(W / 2 + desl, cy); g.rotate(-0.07 * lado);
    const bw = Math.hypot(W, H) * 1.2;
    g.fillStyle = TINTA; g.fillRect(-bw / 2, -bh / 2 - bh * 0.09, bw, bh * 1.18);
    g.save(); g.beginPath(); g.rect(-bw / 2, -bh / 2, bw, bh); g.clip();
    const gr = g.createLinearGradient(-bw / 2, 0, bw / 2, 0); gr.addColorStop(0, '#7a0d08'); gr.addColorStop(0.45, '#ff5a12'); gr.addColorStop(1, '#ffc23a'); g.fillStyle = gr; g.fillRect(-bw / 2, -bh / 2, bw, bh);
    const R = sr(11); g.fillStyle = 'rgba(255,245,220,.55)';   // riscos correndo
    for (let i = 0; i < 26; i++) { const yy = (R() - 0.5) * bh, l = 60 + R() * 260, xx = ((R() * bw + t * (1.2 + R())) % (bw + l)) - bw / 2 - l; g.fillRect(xx, yy, l, 1 + R() * 3); }
    if (img && img.naturalWidth) {   // o rosto ampliado
      const iw = img.naturalWidth, ih = img.naturalHeight, sh = ih * 0.26, sw = sh * 2.1, sx = clamp(iw * rosto.x - sw / 2, 0, Math.max(0, iw - sw)), sy = clamp(ih * rosto.y - sh / 2, 0, Math.max(0, ih - sh));
      const dh = bh * 1.12, dw = dh * sw / sh, dx = -lado * bw * 0.06 - dw / 2 + Math.sin(t / 300) * 6 - lado * (t % 2000) * 0.012;
      try { g.drawImage(img, sx, sy, sw, sh, dx, -dh / 2, dw, dh); } catch (err) { /* imagem indisponível */ }
      const vg = g.createLinearGradient(dx, 0, dx + dw, 0); vg.addColorStop(0, 'rgba(122,13,8,.95)'); vg.addColorStop(0.18, 'rgba(122,13,8,0)'); vg.addColorStop(0.82, 'rgba(255,120,30,0)'); vg.addColorStop(1, 'rgba(255,150,40,.95)');
      g.fillStyle = vg; g.fillRect(dx - 1, -bh / 2, dw + 2, bh);
    }
    g.restore();
    g.fillStyle = '#fff'; g.fillRect(-bw / 2, -bh / 2 - 3, bw, 3); g.fillRect(-bw / 2, bh / 2, bw, 3);
    g.restore();
  }
  function veia(g, x, y, r, rot) {   // a "veia de raiva" do mangá
    if (r < 2) return;
    g.save(); g.translate(x, y); g.rotate(rot || 0); g.lineCap = 'round'; g.lineJoin = 'round';
    const pedaco = () => { g.beginPath(); for (let k = 0; k < 4; k++) { const c = Math.cos(k * Math.PI / 2), s = Math.sin(k * Math.PI / 2), P = (a, b) => [a * c - b * s, a * s + b * c]; const p0 = P(r * 0.2, -r * 0.95), p1 = P(r * 0.2, -r * 0.2), p2 = P(r * 0.95, -r * 0.2); g.moveTo(p0[0], p0[1]); g.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1]); } };
    pedaco(); g.lineWidth = r * 0.5; g.strokeStyle = TINTA; g.stroke(); g.lineWidth = r * 0.26; g.strokeStyle = '#ff2a2a'; g.stroke();
    g.restore();
  }
  function quadroImpacto(P, im) {   // quadros de impacto: chapado em preto e branco, ou a tela em negativo
    const g = P.g, W = P.W, H = P.H, m = Math.min(W, H);
    g.save();
    if (im.tipo === 'inv') { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); linhasVel(g, im.fx, im.fy, W, H, 64, m * 0.07, '#000', im.seed, 1.4); }
    else {
      const pos = im.tipo === 'pos', fundo = pos ? '#fff' : TINTA, tinta = pos ? TINTA : '#fff';
      g.fillStyle = fundo; g.fillRect(0, 0, W, H); linhasVel(g, im.fx, im.fy, W, H, 96, m * 0.06, tinta, im.seed, 1.6);
      if (im.extra) im.extra(g, tinta, fundo);
    }
    g.restore();
  }

  /* ═════════ MOTOR DE CENA ═════════ */
  function rodar(FIM, evs, desenhar, limpar, calmo, op) {
    op = op || {};   // linha do tempo + hit-stop + câmera lenta + quadros de impacto + tela aquecida
    return new Promise(function (resolve) {
      const W = global.innerWidth, H = global.innerHeight, dpr = Math.min(global.devicePixelRatio || 1, 2);
      const cv = document.createElement('canvas'); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      Object.assign(cv.style, { position: 'fixed', left: '0', top: '0', width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99999 });
      document.body.appendChild(cv);
      const g = cv.getContext('2d'), P = { g: g, cv: cv, W: W, H: H, t: 0, r: 0, dt: 0, hs: 0, tremor: 0, sx: 0, sy: 0, imps: [], calmo: calmo, l0: 0, l1: 0, lf: 1, calor: 0 };
      P.hit = function (ms) { if (!calmo) P.hs = Math.max(P.hs, ms); };
      P.lento = function (ms, f, atraso) { if (!calmo) { P.l0 = P.r + (atraso || 0); P.l1 = P.l0 + ms; P.lf = f; } };
      P.impacto = function (seq, fx, fy, extra) { let a = P.r; seq.forEach(function (s) { P.imps.push({ tipo: s[0], r0: a, r1: a + s[1], fx: fx, fy: fy, extra: extra, seed: (Math.random() * 1e6) | 0 }); a += s[1]; }); };
      let filtro = null;   // P.calor (0..1): a página por baixo fica quente e saturada, como no clarão de uma explosão
      function pintaTela() {
        const v = clamp(P.calor || 0);
        if (v > 0.01 && !filtro) { filtro = document.createElement('div'); Object.assign(filtro.style, { position: 'fixed', left: '0', top: '0', width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99998 }); document.body.appendChild(filtro); }
        if (!filtro) return;
        const f = v > 0.01 ? 'sepia(' + (0.45 * v).toFixed(3) + ') saturate(' + (1 + 0.9 * v).toFixed(3) + ') hue-rotate(' + (-12 * v).toFixed(1) + 'deg) contrast(' + (1 + 0.15 * v).toFixed(3) + ')' : 'none';
        if (f !== filtro._f) { filtro._f = f; filtro.style.backdropFilter = f; filtro.style.webkitBackdropFilter = f; }
      }
      evs.sort(function (a, b) { return a.t - b.t; });
      let pi = 0, ult = performance.now(), mb = 'normal';
      function quadro(agora) {
        if ((op.signal && op.signal.aborted) || (op.encerrar && op.encerrar())) { try { limpar(P); } catch (e) { console.error(e); } cv.remove(); if (filtro) filtro.remove(); resolve(); return; }   // arena: partida cancelada
        if (op.pausado && op.pausado()) { ult = agora; global.requestAnimationFrame(quadro); return; }   // arena: pausa congela o golpe
        const real = Math.min(0.05, Math.max(0, (agora - ult) / 1000)); ult = agora; P.r += real * 1000;
        let dt = real; if (P.hs > 0) { P.hs -= real * 1000; dt = 0; } else if (P.r >= P.l0 && P.r < P.l1) dt = real * lerp(P.lf, 1, ease((P.r - P.l0) / (P.l1 - P.l0)));
        P.dt = dt; P.t += dt * 1000; P.real = real;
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
  const filtroBase = el => { const f = global.getComputedStyle(el).filter; return !f || f === 'none' ? '' : f + ' '; };
  const centro = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  const fracao = (r, f) => ({ x: r.left + r.width * f.x, y: r.top + r.height * f.y });
  const escDe = r => clamp(Math.sqrt(r.width * r.height) / 260, 0.5, 1.6);
  function guarda(el) { return { el: el, translate: el.style.translate, rotate: el.style.rotate, scale: el.style.scale, filter: el.style.filter, zIndex: el.style.zIndex }; }
  function devolve(s) { ['translate', 'rotate', 'scale', 'filter', 'zIndex'].forEach(function (k) { s.el.style[k] = s[k]; }); }

  /* ═════════ SOM ═════════ */
  let ac, bus, ruido;
  function audio(vol) {
    const C = global.AudioContext || global.webkitAudioContext;
    if (!C) return null;
    if (!ac) {
      ac = new C(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -15; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.22;
      const mestre = ac.createGain(), lim = ac.createWaveShaper(), cl = new Float32Array(2048); mestre.gain.value = 0.85; for (let i = 0; i < 2048; i++) cl[i] = Math.tanh(1.5 * (i / 1023.5 - 1)); lim.curve = cl;   // limitador suave: nunca estoura
      bus = ac.createGain(); bus.connect(comp); comp.connect(mestre); mestre.connect(lim); lim.connect(ac.destination);
      const n = Math.floor(ac.sampleRate * 1.6), ir = ac.createBuffer(2, n, ac.sampleRate);   // eco de arena
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
      const cv = ac.createConvolver(); cv.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.2; bus.connect(cv); cv.connect(wet); wet.connect(comp);
    }
    if (ac.state === 'suspended') { try { const p = ac.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) { /* aguardando um toque */ } }
    bus.gain.value = vol == null ? 0.8 : vol;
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
  function crepita(t, dur, vol, freq) {   // lenha estalando (faíscas)
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = bufRuido(); s.loop = true; f.type = 'bandpass'; f.frequency.value = freq || 2400; f.Q.value = 0.7; g.gain.setValueAtTime(0.0001, t);
    for (let x = 0; x < dur; x += 0.024) g.gain.setValueAtTime(Math.max(0.0001, Math.pow(Math.random(), 2.6) * vol * (1 - x / dur * 0.6)), t + x);
    g.gain.setValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  function rugido(t, dur, vol, f0, f1, atk) { sopro(t, dur, f0, f1, 0.7, vol, atk); sopro(t, dur, f0 * 0.45, f1 * 0.45, 0.6, vol * 0.7, atk, 'lowpass'); }   // rugido do fogo
  function explosao(t, f) {
    tom(t, 'sine', 125, 26, 0.95, 0.7 * f + 0.1);                        // estrondo grave
    tom(t, 'triangle', 70, 30, 0.6, 0.35 * f);
    sopro(t, 0.75, 2800, 130, 0.7, 0.8 * f + 0.1, 0.02, 'lowpass');       // ronco
    crepita(t + 0.03, 0.9 * f + 0.2, 0.45 * f + 0.1, 1800);               // estilhaços e brasas
    sopro(t + 0.08, 0.8, 7000, 2600, 0.8, 0.13 * f, 0.25, 'highpass');    // chiado
  }
  const Som = {
    carga(t) { rugido(t, 0.6, 0.3, 160, 1500, 0.92); tom(t, 'sine', 65, 240, 0.6, 0.28); crepita(t, 0.6, 0.3, 2600); sopro(t, 0.58, 300, 2600, 2.5, 0.12, 0.95); },   // o fogo sendo sugado e juntando
    faixa(t) { tom(t, 'sine', 170, 48, 0.2, 0.42); sopro(t, 0.14, 900, 3200, 0.9, 0.28, 0.05); tom(t + 0.01, 'square', 660, 660, 0.05, 0.04); },
    cutin(t) { [1760, 2640, 3520].forEach(function (f, i) { tom(t + i * 0.012, 'sine', f, f * 0.995, 0.5 / (i + 1), 0.08 / (i + 1)); }); sopro(t, 0.28, 1200, 6500, 0.8, 0.2, 0.25, 'highpass'); },
    lanca(t) { sopro(t, 0.34, 380, 3400, 1.1, 0.55, 0.1); tom(t, 'sine', 150, 48, 0.32, 0.6); sopro(t, 0.26, 2200, 500, 0.7, 0.3, 0.02, 'lowpass'); crepita(t, 0.32, 0.3, 3200); },
    voo(t, d) { rugido(t, d, 0.24, 520, 1300, 0.6); },
    boom(t) { explosao(t, 1); tom(t, 'sine', 52, 28, 1.5, 0.3); sopro(t + 0.06, 1.7, 900, 110, 0.6, 0.32, 0.05, 'lowpass'); crepita(t + 0.25, 1.3, 0.3, 1600); },
    raiva(t) {   // ele esquenta: rosnado, apito de chaleira e o "pop" da veia
      tom(t, 'sawtooth', 115, 78, 0.38, 0.17, [1000, 280]); tom(t + 0.02, 'square', 58, 46, 0.34, 0.1, [520, 180]);
      tom(t + 0.05, 'square', 1240, 1240, 0.05, 0.05); tom(t + 0.12, 'square', 1480, 1480, 0.05, 0.045);
      sopro(t + 0.08, 0.55, 5200, 2600, 1.4, 0.2, 0.15, 'bandpass');
    },
    vapor(t) { sopro(t, 0.38, 6500, 3200, 0.9, 0.17, 0.05, 'highpass'); },
    jato(t, d) { sopro(t, 0.16, 200, 1300, 0.8, 0.5, 0.1, 'lowpass'); rugido(t + 0.03, d, 0.5, 340, 950, 0.12); crepita(t, d, 0.35, 2600); tom(t, 'sawtooth', 72, 60, d, 0.08, [420, 300]); },
    contato(t) { explosao(t, 0.5); },
    acende(t) { sopro(t, 0.55, 170, 1700, 0.7, 0.45, 0.12, 'lowpass'); tom(t, 'sine', 70, 165, 0.4, 0.34); crepita(t, 1.0, 0.3, 2200); },
    soma(t) { sopro(t, 0.35, 240, 1900, 0.7, 0.35, 0.15, 'lowpass'); tom(t, 'sine', 90, 210, 0.25, 0.25); },
    tick(t) { sopro(t, 0.42, 4600, 1400, 0.8, 0.22, 0.08, 'highpass'); tom(t, 'sine', 175, 52, 0.22, 0.36); crepita(t, 0.38, 0.32, 2600); sopro(t, 0.26, 300, 1300, 0.7, 0.26, 0.1, 'lowpass'); },
    apagar(t) { sopro(t, 1.0, 6500, 2200, 0.6, 0.28, 0.06, 'highpass'); tom(t, 'sine', 95, 40, 0.45, 0.22); }
  };
  function sonoriza(op) {   // devolve a função que toca um som (ou nada, se o som estiver desligado)
    return function (nome, a) { if (!op.som || !audio(op.volume)) return; try { Som[nome](ac.currentTime + 0.01, a); } catch (e) { console.error(e); } };
  }

  /* ═════════ FIRE BALL ═════════ */
  Efeitos.bolaDeFogo = function (origem, alvo, op) {
    op = Object.assign({ tipo: 'ataque', som: true, volume: 0.8, ponto: { x: 0.7, y: 0.45 }, mira: { x: 0.5, y: 0.45 }, titulo: true, cutin: true, rosto: { x: 0.5, y: 0.32 } }, op);
    const calmo = op.calmo != null ? !!op.calmo : calmoSistema, turnos = op.queimar != null ? op.queimar : (op.tipo === 'revide' ? 3 : 6);
    const fim = function () { if (op.onFim) { try { op.onFim(); } catch (e) { console.error(e); } } };
    return (op.tipo === 'revide' ? revide : ataque)(origem, alvo, op, calmo, turnos).then(fim);
  };

  function ataque(origem, alvo, op, calmo, turnos) {
    const ro = (op.arteOrigem || origem).getBoundingClientRect(), rt = (op.arteAlvo || alvo).getBoundingClientRect(), W = global.innerWidth, H = global.innerHeight;
    const O = fracao(ro, op.ponto), T = fracao(rt, op.mira), CO = centro(ro), CT = centro(rt);
    const dx = T.x - O.x, dy = T.y - O.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, esc = escDe(ro), et = escDe(rt);
    const mx = (O.x + T.x) / 2, my = (O.y + T.y) / 2; let cx = mx - dy * 0.2, cy = my + dx * 0.2; if (cy > my) { cx = mx + dy * 0.2; cy = my - dx * 0.2; }   // trajetória em arco, curvando para cima
    const pos = u => { const v = 1 - u; return { x: v * v * O.x + 2 * v * u * cx + u * u * T.x, y: v * v * O.y + 2 * v * u * cy + u * u * T.y }; };
    const som = sonoriza(op), img = op.imagem || origem.querySelector('img');
    const tC = calmo ? 420 : 600, V = 290, tHit = tC + V, FIM = tHit + 1200, tAcende = tHit + 240;
    const sO = guarda(origem), sT = guarda(alvo), fO = filtroBase(origem), fT = filtroBase(alvo);
    const F = [], PT = [], AN = [], EX = [], letras = [];   // F: fogo, brasas e fumaça · PT: cacos e faíscas de mangá
    let tLanca = null, tBoom = null, carimbo = null, rastro = [], seedV = 1, numDano = null, flash = 0, acc = 0;
    const lado = ux >= 0 ? 1 : -1, titulo = op.titulo === false ? null : (op.titulo === true ? 'FIRE BALL!' : String(op.titulo));
    const fh = clamp(Math.min(W, H) * 0.085, 40, 64), fw = Math.min(W - 24, fh * 7.4), fy = clamp(Math.min(ro.top, rt.top) - fh * 0.85, fh * 0.75 + 6, H - fh), fx = (CO.x + CT.x) / 2;
    const bh = clamp(Math.min(W, H) * 0.22, 80, 190), by = clamp(Math.min(CO.y, CT.y) - Math.max(ro.height, rt.height) * 0.12, bh * 0.62 + 6, H - bh * 0.62 - 6);
    const usaCut = op.cutin !== false && !calmo && img;
    const boomTxt = 'BOOOM!!', tamB = clamp(78 * et, 46, 120);
    let wB = 0;
    const extraBoom = (g, tinta) => { g.fillStyle = tinta; estrela(g, T.x, T.y, 150 * et, 13, 0.2, 5, 0.38); g.fill(); g.lineCap = 'round'; g.lineWidth = 10 * esc; g.strokeStyle = tinta; g.beginPath(); g.moveTo(O.x, O.y); g.quadraticCurveTo(cx, cy, T.x, T.y); g.stroke(); };
    const extraLanca = (g, tinta) => { g.fillStyle = tinta; estrela(g, O.x, O.y, 70 * esc, 9, 0.1, 9, 0.4); g.fill(); };
    const ev = [
      { t: 0, fn: function () { som('carga'); } },
      { t: 90, fn: function () { if (titulo) som('faixa'); } },
      { t: 170, fn: function () { if (usaCut) som('cutin'); } },
      { t: tC, fn: function (P) {   // lançamento
        tLanca = P.t; som('lanca'); som('voo', V / 1000); P.hit(70); P.impacto([['pos', 32]], O.x, O.y, extraLanca); P.tremor = Math.max(P.tremor, 4);
        AN.push({ t0: P.t, x: O.x, y: O.y, r0: 12 * esc, r1: 110 * esc, cor: '#ffd23f', w: 5 * esc, dur: 360 });
        for (let i = 0; i < 14; i++) { const a = Math.atan2(uy, ux) + rnd(-1.1, 1.1), v = rnd(160, 460) * esc; fogo(F, O.x, O.y, Math.cos(a) * v, Math.sin(a) * v, rnd(0.2, 0.34), rnd(9, 16) * esc); }
      } },
      { t: tHit, fn: function (P) {   // impacto
        tBoom = P.t; som('boom'); P.hit(130); P.impacto([['pos', 46], ['neg', 46], ['inv', 36]], T.x, T.y, extraBoom); P.lento(560, 0.25, 130); P.tremor = 15;
        flash = 1; EX.push({ r: 10 * et, vr: 420 * et, a: 1 }, { r: 10 * et, vr: 250 * et, a: 1.25 });
        for (let i = 0; i < 52; i++) { const a = rnd(0, PI2), v = rnd(120, 640) * et; brasa(F, T.x, T.y, Math.cos(a) * v, Math.sin(a) * v - 120, rnd(0.4, 1.0), rnd(2, 5.5) * et, 700); }
        for (let i = 0; i < 38; i++) { const a = rnd(0, PI2), v = rnd(80, 340) * et; fogo(F, T.x, T.y, Math.cos(a) * v, Math.sin(a) * v - 60, rnd(0.35, 0.7), rnd(14, 28) * et); }
        for (let i = 0; i < 10; i++) fumaca(F, T.x + rnd(-24, 24) * et, T.y + rnd(-12, 12) * et, rnd(16, 30) * et);
        for (let i = 0; i < 12; i++) { const a = rnd(0, PI2), v = rnd(300, 760) * et; pt(PT, { f: 'caco', x: T.x, y: T.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 300 * et, ay: 1500 * et, atr: 0.6, s: rnd(6, 11) * et, rot: rnd(0, 6), vr: rnd(-14, 14), life: rnd(700, 1000), cor: i % 3 ? '#3a2a2a' : '#ff8a2a' }); }
        for (let i = 0; i < 7; i++) pt(PT, { f: 'faisca', x: T.x + rnd(-1, 1) * rt.width * 0.7, y: T.y + rnd(-1, 1) * rt.height * 0.5, vy: -30, s: rnd(10, 18) * et, rot: rnd(0, 1), life: 520, cor: i % 2 ? '#fff3c4' : '#ffd23f' });
        AN.push({ t0: P.t, x: T.x, y: T.y, r0: 20 * et, r1: 230 * et, cor: '#ffd23f', w: 8 * et, dur: 520 }, { t0: P.t + 80, x: T.x, y: T.y, r0: 20 * et, r1: 300 * et, cor: '#ff5a12', w: 6 * et, dur: 640 }, { t0: P.t + 160, x: T.x, y: T.y, r0: 20 * et, r1: 250 * et, cor: '#fff', w: 4 * et, dur: 520 });
        const R = sr(17); let a2 = 0; wB = medir(P.g, boomTxt, tamB) * 1.04; for (let i = 0; i < boomTxt.length; i++) { const wl = medir(P.g, boomTxt[i], tamB); letras.push({ c: boomTxt[i], x: -wB / 2 + a2 + wl / 2, dy: (R() - 0.5) * tamB * 0.26, rot: (R() - 0.5) * 0.36, k: 0.92 + R() * 0.18, at: i * 32 }); a2 += wl * 1.04; }
        if (op.dano != null) numDano = { t0: P.t + 120, txt: '−' + op.dano };
        if (op.onImpacto) { try { op.onImpacto(); } catch (e) { console.error(e); } }
      } },
      { t: tAcende, fn: function (P) { if (turnos > 0) { Efeitos.queimar(op.alvoQueima ? op.alvoQueima(turnos) : alvo, { turnos: turnos, acumular: op.acumular !== false, som: op.som, volume: op.volume * 0.7 }).catch(function (e) { console.error(e); }); carimbo = { t0: P.t + 120 }; } } }
    ];

    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, c = clamp(t / tC), sai = 1 - ease(clamp((t - (FIM - 420)) / 420));
      if (tBoom != null) P.calor = forma(t - tBoom, 40, 520) * (calmo ? 0.4 : 1);
      /* o Chama se prepara: recua, treme de energia e brilha; dá o coice no lançamento */
      const rc = tLanca != null ? forma(t - tLanca, 25, 140) : 0, prep = ease(c) * (1 - ease(clamp((t - tC) / 220)));
      const tre = calmo ? 0 : 1.6 * c * (t < tC ? 1 : 0);
      origem.style.translate = (-ux * (10 * prep + 20 * rc) * esc + rnd(-tre, tre)).toFixed(1) + 'px ' + (-uy * (10 * prep + 20 * rc) * esc + rnd(-tre, tre)).toFixed(1) + 'px';
      origem.style.scale = String(1 + 0.05 * prep + 0.03 * rc);
      origem.style.rotate = (-lado * 3 * prep).toFixed(2) + 'deg';
      const gl = Math.max(prep, rc); origem.style.filter = fO + 'drop-shadow(0 0 ' + (22 * gl).toFixed(1) + 'px rgba(255,120,20,' + (0.95 * gl).toFixed(2) + ')) brightness(' + (1 + 0.25 * gl).toFixed(2) + ')';
      /* o alvo: é arremessado pela explosão, fica branco/laranja e depois chamuscado */
      if (tBoom != null) {
        const s = t - tBoom, kb = forma(s, 30, 300), fl = forma(s, 8, 160);
        alvo.style.translate = (ux * 34 * et * kb + (calmo ? 0 : rnd(-3, 3) * fl)).toFixed(1) + 'px ' + (uy * 34 * et * kb - 10 * et * kb).toFixed(1) + 'px';
        alvo.style.rotate = (lado * 8 * kb).toFixed(2) + 'deg';
        const ch = forma(s, 120, 700);
        alvo.style.filter = fT + 'brightness(' + (1 + 1.6 * fl - 0.25 * ch).toFixed(2) + ') sepia(' + (0.7 * ch).toFixed(2) + ') saturate(' + (1 + 0.8 * ch).toFixed(2) + ')';
      }
      /* penumbra, holofotes e bordas em brasa */
      escurecer(g, P.W, P.H, 0.58 * ease(clamp(t / 240)) * sai, [{ x: CO.x, y: CO.y, rx: ro.width * 0.95, ry: ro.height * 0.82 }, { x: CT.x, y: CT.y, rx: rt.width * 0.95, ry: rt.height * 0.82 }]);
      vinheta(g, P.W, P.H, (0.35 * c + (tBoom != null ? 0.9 * forma(t - tBoom, 30, 500) : 0)) * sai);
      /* carga: linhas de velocidade convergindo para o Chama */
      if (t < tC + 40) { seedV = calmo ? 3 : t / 50 | 0; g.globalAlpha = (calmo ? 0.2 : 0.36) * clamp(t / 120); linhasVel(g, O.x, O.y, P.W, P.H, 38, (110 - 50 * c) * esc, 'rgba(255,235,210,1)', seedV, 1); g.globalAlpha = 1; }
      /* cut-in com o rosto */
      if (usaCut) cutin(g, P.W, P.H, by, bh, img, op.rosto, (t - 170) / 90, (t - (tC - 110)) / 90, t, lado);
      /* faixa com o nome do golpe */
      if (titulo) faixa(g, P.W, fx, fy, fw, fh, titulo, turnos > 0 ? 'QUEIMA ' + turnos + ' TURNOS' : 'ATAQUE', (t - 90) / 170, (t - (tHit + 380)) / 200, ['#ffb22e', '#e8360f', '#a3120a']);
      if (t < tC) {
        /* carga: o fogo se concentra na saída (chamas subindo da bola e brasas sugadas para dentro) */
        const r = lerp(6, 30, Math.pow(c, 1.4)) * esc;
        acc += dt * 60 * (1 + c * 3);
        while (acc >= 1) { acc -= 1; fogo(F, O.x + rnd(-1, 1) * r, O.y + rnd(-0.5, 0.5) * r, rnd(-20, 20), rnd(-120, -50), 0.4, rnd(7, 14) * esc * (0.5 + c)); }
        if (Math.random() < c * dt * 60) { const a = rnd(0, PI2), d = rnd(50, 90) * esc; brasa(F, O.x + Math.cos(a) * d, O.y + Math.sin(a) * d, -Math.cos(a) * d / 0.15, -Math.sin(a) * d / 0.15, 0.15, 3 * esc, 0); }
        g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.shadowColor = '#ff6a00'; g.shadowBlur = 14 * esc;   // dois arcos de fogo girando em volta
        for (let k = 0; k < 2; k++) { const rr = r * (1.9 - 0.4 * c) + k * 8 * esc, a0 = t / (k ? -90 : 70) + k; g.globalAlpha = 0.85 * c; g.lineWidth = 4 * esc; g.strokeStyle = k ? 'rgb(255,140,30)' : 'rgb(255,215,100)'; g.beginPath(); g.arc(O.x, O.y, rr, a0, a0 + 2.2); g.stroke(); g.beginPath(); g.arc(O.x, O.y, rr, a0 + Math.PI, a0 + Math.PI + 1.6); g.stroke(); }
        g.restore();
        particulas(g, F, dt);
        bola(g, O.x, O.y, r, 0, t, 1);
        if (t > 150) {   // "FWOOO" tremendo
          const k = Math.min(5, ((t - 150) / 70) | 0), s = 'FWOOO'.slice(0, k), tam = clamp(30 * esc, 22, 46), qx = -uy, qy = ux, sgn = qy > 0 ? -1 : 1;
          textoM(g, s, O.x + qx * sgn * 70 * esc - ux * 30 * esc + rnd(-1.5, 1.5), O.y + qy * sgn * 70 * esc - uy * 20 + rnd(-1.5, 1.5), tam, -0.15 * lado, '#fff6c8', '#ffb02e');
        }
      } else if (t < tHit) {
        /* o voo: bola esticada, rastro de chamas, linhas de movimento e imagens fantasma */
        const u = clamp((t - tC) / V), ue = Math.pow(u, 1.25), p = pos(ue), q = pos(Math.min(1, ue + 0.03)), a = Math.atan2(q.y - p.y, q.x - p.x), r = 30 * esc;
        rastro.push({ x: p.x, y: p.y }); if (rastro.length > 6) rastro.shift();
        acc += dt * 200;
        while (acc >= 1) { acc -= 1; fogo(F, p.x + rnd(-6, 6) * esc, p.y + rnd(-6, 6) * esc, -Math.cos(a) * rnd(20, 80) + rnd(-30, 30), -Math.sin(a) * rnd(20, 80) + rnd(-30, 30), rnd(0.3, 0.5), rnd(10, 18) * esc); }
        g.save(); g.fillStyle = 'rgba(255,240,215,.8)';   // linhas de movimento atrás da bola
        for (let k = 0; k < 7; k++) { const o = (k - 3) * r * 0.42, l = (90 + ((k * 53) % 5) * 26) * esc, bx = p.x - Math.cos(a) * r * 1.6 - Math.sin(a) * o, byy = p.y - Math.sin(a) * r * 1.6 + Math.cos(a) * o, w = 2 + (k % 3); g.beginPath(); g.moveTo(bx, byy); g.lineTo(bx - Math.cos(a) * l - Math.sin(a) * w, byy - Math.sin(a) * l + Math.cos(a) * w); g.lineTo(bx - Math.cos(a) * l + Math.sin(a) * w, byy - Math.sin(a) * l - Math.cos(a) * w); g.closePath(); g.fill(); }
        g.restore();
        rastro.forEach(function (o, k) { if (k < rastro.length - 1) brilho(g, o.x, o.y, r * 2.2, 0.12 + 0.07 * k); });
        particulas(g, F, dt);
        bola(g, p.x, p.y, r, a, t, 1.5);
      } else {
        /* explosão: clarão, onda de calor e uma coluna de fogo que sobe do alvo por um instante */
        const s = t - tBoom;
        if (s < 480) { acc += dt * 130 * (1 - s / 480); while (acc >= 1) { acc -= 1; fogo(F, T.x + rnd(-34, 34) * et, T.y + rnd(-24, 24) * et, rnd(-40, 40), -rnd(80, 220) * et, rnd(0.4, 0.7), rnd(14, 26) * et * (1 - s / 480 * 0.5)); } }
        flash = Math.max(0, flash - dt * 3.5);
        clarao(g, T.x, T.y, flash, 150 * et, EX, dt);
        particulas(g, F, dt);
      }
      if (tLanca != null && t - tLanca < 220) {   // FWOOSH! no lançamento
        const s = t - tLanca, tam = clamp(44 * esc, 30, 70);
        g.globalAlpha = s < 150 ? 1 : 1 - (s - 150) / 70; textoM(g, 'FWOOSH!', O.x - ux * 40 * esc, O.y - 70 * esc, tam * pop(s / 120), -0.2 * lado, '#fff6c8', '#ff9a1f'); g.globalAlpha = 1;
        if (s < 120) { g.save(); g.fillStyle = '#fff3c4'; estrela(g, O.x, O.y, 46 * esc * (1 - s / 120 * 0.5), 8, s / 50, 21, 0.45); g.lineWidth = 3 * esc; g.strokeStyle = TINTA; g.lineJoin = 'round'; g.stroke(); g.fill(); g.restore(); }
      }
      if (tBoom != null) {   // estrela de impacto e linhas de velocidade rápidas logo depois da explosão
        const s = t - tBoom;
        if (s < 240) { const k = s < 70 ? lerp(0.3, 1.15, s / 70) : lerp(1.15, 0.9, (s - 70) / 170); g.save(); g.fillStyle = '#ffe45e'; estrela(g, T.x, T.y, 130 * et * k, 12, 0.2 + s / 400, 33, 0.4); g.lineJoin = 'round'; g.lineWidth = 6 * et; g.strokeStyle = TINTA; g.stroke(); g.fill(); g.fillStyle = '#fff'; estrela(g, T.x, T.y, 70 * et * k, 9, 0.5, 34, 0.45); g.fill(); g.restore(); }
        if (s < 160 && !calmo) { g.globalAlpha = 0.6 * (1 - s / 160); linhasVel(g, T.x, T.y, P.W, P.H, 52, Math.min(P.W, P.H) * 0.14, '#fff', 77, 1.2); g.globalAlpha = 1; }
      }
      passoPt(PT, dt); desenharPt(g, PT); aneis(g, AN, t);
      if (tBoom != null) {   // BOOOM!! letra por letra, tremendo
        const s = t - tBoom, saiB = ease(clamp((s - 760) / 300)), bx = clamp(T.x, wB / 2 + 12, P.W - wB / 2 - 12), byy = Math.max(tamB * 0.8, T.y - rt.height * 0.62);
        if (saiB < 1) { g.globalAlpha = 1 - saiB; letras.forEach(function (l) { const u = (s - l.at) / 150; if (u <= 0) return; const tr = s < 520 && !calmo ? 3 * et : 0; textoM(g, l.c, bx + l.x + rnd(-tr, tr), byy + l.dy - 30 * et * saiB + rnd(-tr, tr), tamB * l.k * Math.max(0.2, pop(u)), l.rot, '#fff6b0', '#ff7a12', '#c8160e'); }); g.globalAlpha = 1; }
      }
      if (numDano) { const s = (t - numDano.t0) / 900; if (s > 0 && s < 1) { g.globalAlpha = s < 0.7 ? 1 : 1 - (s - 0.7) / 0.3; textoM(g, numDano.txt, T.x + rt.width * 0.42, T.y - rt.height * 0.12 - 50 * et * easeOut(s), clamp(54 * et, 34, 80) * Math.max(0.3, pop(s * 4)), 0.08, '#ffffff', '#ffd23f', '#c8160e'); g.globalAlpha = 1; } }
      if (carimbo) {   // "EM CHAMAS!" carimbado no alvo
        const s = t - carimbo.t0, u = clamp(s / 200), saiC = ease(clamp((s - 560) / 260));
        if (s > 0 && saiC < 1) { g.globalAlpha = 1 - saiC; const tam = clamp(34 * et, 24, 54), kk = u < 0.6 ? lerp(2.2, 0.92, ease(u / 0.6)) : lerp(0.92, 1, (u - 0.6) / 0.4); textoM(g, 'EM CHAMAS! ×' + turnos, clamp(CT.x, 140, P.W - 140), Math.min(P.H - tam, rt.bottom + tam * 0.2), tam * kk, -0.08, '#ffffff', '#ffd23f', '#c8160e'); g.globalAlpha = 1; }
      }
    }
    function limpar() { devolve(sO); devolve(sT); }
    return rodar(FIM, ev, desenhar, limpar, calmo, op);
  }

  /* ═════════ ESQUENTADINHO: REVIDE (jato de chamas) ═════════ */
  function puff(L, o) { L.push(Object.assign({ vx: 0, vy: 0, atr: 3, age: 0, life: 600, R: 10, ay: -40 }, o)); }   // vapor (nuvenzinhas brancas de raiva)
  function revide(origem, alvo, op, calmo, turnos) {
    const ro = (op.arteOrigem || origem).getBoundingClientRect(), rt = (op.arteAlvo || alvo).getBoundingClientRect(), W = global.innerWidth, H = global.innerHeight;
    const O = fracao(ro, op.ponto), T = fracao(rt, op.mira), CO = centro(ro), CT = centro(rt);
    const dx = T.x - O.x, dy = T.y - O.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, ang = Math.atan2(dy, dx), esc = escDe(ro), et = escDe(rt), lw = Math.max(2, 3 * esc), lado = ux >= 0 ? 1 : -1;
    const som = sonoriza(op), sO = guarda(origem), sT = guarda(alvo), fO = filtroBase(origem), fT = filtroBase(alvo);
    const tJ = calmo ? 160 : 300, tC0 = tJ + 90, tJf = tJ + 380, FIM = tJf + 760, tAcende = tJf + 30;
    const F = [], NU = [], AN = [], EX = [];
    let tCont = null, tFim = null, tFogo = null, numDano = null, seedP = 1, flash = 0, acc = 0, accJ = 0;
    const titulo = op.titulo === false ? null : (op.titulo === true ? 'ESQUENTADINHO!' : String(op.titulo));
    const fh = clamp(Math.min(W, H) * 0.075, 36, 56), fw = Math.min(W - 24, fh * 8.6), fy = clamp(Math.min(ro.top, rt.top) - fh * 0.85, fh * 0.75 + 6, H - fh);
    const veiaP = { x: ro.left + ro.width * (lado > 0 ? 0.24 : 0.76), y: ro.top + ro.height * 0.14 };
    const extra = (g, tinta) => { g.fillStyle = tinta; estrela(g, T.x, T.y, 110 * et, 11, 0.3, 8, 0.4); g.fill(); cunha(g, O, T, 12 * esc, 46 * et, tinta); };
    const explodir = function (n, k) {   // estouro no alvo (como na animação original)
      flash = Math.max(flash, k); EX.push({ r: 10 * et, vr: 260 * et, a: 1 });
      for (let i = 0; i < n * 1.6; i++) { const a = rnd(0, PI2), v = rnd(120, 520) * et; brasa(F, T.x, T.y, Math.cos(a) * v, Math.sin(a) * v - 120, rnd(0.4, 0.9), rnd(2, 5) * et, 700); }
      for (let i = 0; i < n; i++) { const a = rnd(0, PI2), v = rnd(80, 300) * et; fogo(F, T.x, T.y, Math.cos(a) * v, Math.sin(a) * v - 60, rnd(0.35, 0.6), rnd(14, 24) * et); }
      for (let i = 0; i < n * 0.3; i++) fumaca(F, T.x + rnd(-20, 20) * et, T.y + rnd(-10, 10) * et, rnd(14, 26) * et);
    };
    const ev = [
      { t: 0, fn: function () { som('raiva'); } },
      { t: 60, fn: function () { if (titulo) som('faixa'); } },
      { t: 120, fn: function () { som('vapor'); for (let i = 0; i < 7; i++) puff(NU, { x: ro.left + ro.width * rnd(0.2, 0.8), y: ro.top + ro.height * rnd(0.04, 0.12), vx: rnd(-60, 60), vy: -rnd(160, 260) * esc, R: rnd(8, 14) * esc, life: rnd(420, 620), atr: 2.5, age: rnd(0, 80) }); } },
      { t: 230, fn: function () { for (let i = 0; i < 5; i++) puff(NU, { x: ro.left + ro.width * rnd(0.25, 0.75), y: ro.top + ro.height * 0.06, vx: rnd(-50, 50), vy: -rnd(180, 280) * esc, R: rnd(7, 12) * esc, life: rnd(380, 560), atr: 2.5 }); } },
      { t: tJ, fn: function (P) { som('jato', (tJf - tJ) / 1000 + 0.1); P.tremor = Math.max(P.tremor, 3); } },
      { t: tC0, fn: function (P) {
        tCont = P.t; som('contato'); P.hit(70); P.impacto([['pos', 32], ['neg', 32]], T.x, T.y, extra); P.tremor = 9;
        explodir(10, 0.9); AN.push({ t0: P.t, x: T.x, y: T.y, r0: 14 * et, r1: 150 * et, cor: '#ffd23f', w: 6 * et, dur: 420 });
        if (op.dano != null) numDano = { t0: P.t + 80, txt: '−' + op.dano };
        if (op.onImpacto) { try { op.onImpacto(); } catch (e) { console.error(e); } }
      } },
      { t: tJf, fn: function (P) { tFim = P.t; som('contato'); P.tremor = Math.max(P.tremor, 6); explodir(14, 1); } },
      { t: tAcende, fn: function (P) { if (turnos > 0) { tFogo = P.t; Efeitos.queimar(op.alvoQueima ? op.alvoQueima(turnos) : alvo, { turnos: turnos, acumular: op.acumular !== false, som: op.som, volume: op.volume * 0.7 }).catch(function (e) { console.error(e); }); } } }
    ];
    function desenhar(P) {
      const g = P.g, t = P.t, dt = P.dt, sai = 1 - ease(clamp((t - (FIM - 380)) / 380)), raiva = clamp(t / 120) * (1 - ease(clamp((t - tJf) / 300)));
      /* o Chama ferve de raiva: treme, fica vermelho, a veia salta e solta vapor */
      const tre = calmo ? 0 : 3 * raiva * (t < tJ ? 1 : 0.5), em = t >= tJ && t < tJf ? 1 : 0;
      origem.style.translate = (rnd(-tre, tre) - ux * 8 * esc * em).toFixed(1) + 'px ' + (rnd(-tre, tre) - uy * 8 * esc * em).toFixed(1) + 'px';
      origem.style.scale = String(1 + 0.05 * raiva);
      origem.style.filter = fO + 'drop-shadow(0 0 ' + (18 * raiva).toFixed(1) + 'px rgba(255,60,20,' + (0.9 * raiva).toFixed(2) + ')) sepia(' + (0.35 * raiva).toFixed(2) + ') saturate(' + (1 + 1.2 * raiva).toFixed(2) + ') hue-rotate(' + (-18 * raiva).toFixed(1) + 'deg)';
      if (tCont != null) {
        const s = t - tCont, kb = (t < tJf ? 0.6 + 0.4 * Math.sin(t / 25) : 0) * clamp(s / 60) + (tFim != null ? forma(t - tFim, 25, 240) : 0), ch = forma(s, 120, 900), fl = t < tJf ? 0.7 : forma(t - tFim, 8, 140);
        alvo.style.translate = (ux * 18 * et * kb + (calmo ? 0 : rnd(-2.5, 2.5) * (t < tJf ? 1 : 0))).toFixed(1) + 'px ' + (uy * 18 * et * kb).toFixed(1) + 'px';
        alvo.style.rotate = (lado * 5 * kb).toFixed(2) + 'deg';
        alvo.style.filter = fT + 'brightness(' + (1 + 0.9 * fl - 0.2 * ch).toFixed(2) + ') sepia(' + (0.65 * ch).toFixed(2) + ') saturate(' + (1 + 0.8 * ch).toFixed(2) + ')';
      }
      escurecer(g, P.W, P.H, 0.5 * ease(clamp(t / 200)) * sai, [{ x: CO.x, y: CO.y, rx: ro.width * 0.95, ry: ro.height * 0.82 }, { x: CT.x, y: CT.y, rx: rt.width * 0.95, ry: rt.height * 0.82 }]);
      vinheta(g, P.W, P.H, (0.55 * raiva + (tCont != null && t < tJf ? 0.4 : 0)) * sai);
      /* durante o jato a tela inteira "corre" na direção dele */
      if (t >= tJ && t < tJf + 80 && !calmo) { seedP = t / 45 | 0; g.globalAlpha = 0.45; linhasParalelas(g, ux, uy, P.W, P.H, 34, '#fff1dc', seedP, 0); g.globalAlpha = 1; }
      if (titulo) faixa(g, P.W, (CO.x + CT.x) / 2, fy, fw, fh, titulo, turnos > 0 ? 'REVIDE · QUEIMA ' + turnos + ' TURNOS' : 'REVIDE', (t - 60) / 160, (t - (tJf + 300)) / 200, ['#ff7a3a', '#c8160e', '#5a0806']);
      /* o vapor e a veia de raiva */
      for (let i = NU.length - 1; i >= 0; i--) { const p = NU[i]; p.age += dt * 1000; if (p.age >= p.life) { NU.splice(i, 1); continue; } const d = Math.exp(-p.atr * dt); p.vx *= d; p.vy = p.vy * d + p.ay * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      if (NU.length) { g.save(); NU.forEach(p => { const u = p.age / p.life, r = p.R * easeOut(clamp(p.age / 90)) * (1 - Math.pow(u, 1.6)) * (1 + 0.8 * u); if (r < 1) return; g.beginPath(); g.arc(p.x, p.y, r + lw, 0, PI2); g.fillStyle = TINTA; g.fill(); g.beginPath(); g.arc(p.x, p.y, r, 0, PI2); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(p.x - r * 0.25, p.y - r * 0.25, r * 0.45, 0, PI2); g.fillStyle = '#e6eef5'; g.fill(); }); g.restore(); }
      if (t < tJf + 250) { const kv = t < 140 ? pop(t / 140) : 1 + 0.12 * Math.sin(t / 45), av = 1 - ease(clamp((t - tJf) / 250)); g.globalAlpha = av; veia(g, veiaP.x, veiaP.y, 34 * esc * kv, 0.2); g.globalAlpha = 1; }
      if (t > 40 && t < tJ + 120) {   // "GRRR!"
        const tam = clamp(30 * esc, 22, 44), a2 = 1 - ease(clamp((t - tJ) / 120));
        g.globalAlpha = a2; textoM(g, 'GRRR!', clamp(ro.left + ro.width * (lado > 0 ? -0.05 : 1.05), 60, P.W - 60), ro.top + ro.height * 0.3, tam * pop((t - 40) / 160), -0.25 * lado, '#ffffff', '#ffb0a0', '#c8160e'); g.globalAlpha = 1;
      }
      if (t < tJ) {   // carga curtinha na boca
        const c = clamp(t / tJ), r = lerp(8, 20, c) * esc;
        acc += dt * 60 * (1 + c * 2);
        while (acc >= 1) { acc -= 1; fogo(F, O.x + rnd(-1, 1) * r, O.y + rnd(-0.5, 0.5) * r, rnd(-20, 20), rnd(-120, -50), 0.4, rnd(7, 14) * esc * (0.5 + c)); }
        particulas(g, F, dt); bola(g, O.x, O.y, r, 0, t, 1);
      } else {
        /* o jato de chamas (o mesmo da animação original, mais forte) e o fogo espirrando no alvo */
        if (t < tJf + 60) {
          accJ += dt * 560;
          while (accJ >= 1) { accJ -= 1; const sp = rnd(0.8, 1.3) * L / 0.26, pa = ang + rnd(-0.16, 0.16); fogo(F, O.x, O.y, Math.cos(pa) * sp, Math.sin(pa) * sp, rnd(0.22, 0.38), rnd(13, 24) * esc); }
          if (tCont != null) { acc += dt * 70; while (acc >= 1) { acc -= 1; const a = ang + Math.PI + rnd(-1.4, 1.4), v = rnd(150, 420) * et; fogo(F, T.x, T.y, Math.cos(a) * v * 0.6 + ux * 60, Math.sin(a) * v - 120, rnd(0.3, 0.5), rnd(12, 20) * et); } }
          brilho(g, (O.x + T.x) / 2, (O.y + T.y) / 2, L * 0.6, 0.3);
          brilho(g, O.x, O.y, 46 * esc, 0.8);
        }
        flash = Math.max(0, flash - dt * 5);
        clarao(g, T.x, T.y, flash, 80 * et, EX, dt);
        particulas(g, F, dt);
        if (t < tJf) { g.save(); g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,240,.85)'; for (let k = 0; k < 8; k++) { const s1 = ((t / 160 + k / 8) % 1) * clamp((t - tJ) / 90), s0 = Math.max(0, s1 - 0.09), o = Math.sin(k * 2.3) * lerp(10 * esc, 34 * et, s1) * 0.35; g.lineWidth = (2 + (k % 3)) * esc; g.beginPath(); g.moveTo(O.x + ux * L * s0 - uy * o, O.y + uy * L * s0 + ux * o); g.lineTo(O.x + ux * L * s1 - uy * o, O.y + uy * L * s1 + ux * o); g.stroke(); } g.restore(); }   // riscos de fluxo correndo no jato
        if (tCont != null && t < tJf) { g.save(); g.fillStyle = '#fff3c4'; estrela(g, T.x, T.y, (70 + 10 * Math.sin(t / 20)) * et, 10, t / 90, 61, 0.45); g.lineJoin = 'round'; g.lineWidth = 4 * et; g.strokeStyle = TINTA; g.stroke(); g.fill(); g.restore(); }
      }
      aneis(g, AN, t);
      if (tCont != null) {   // FWOOOM! ao lado do jato
        const s = t - tCont, a3 = 1 - ease(clamp((s - 620) / 260)), tam = clamp(46 * et, 30, 72), rot = Math.abs(ang) > Math.PI / 2 ? ang + Math.PI : ang;
        if (a3 > 0) { const qx = -uy, qy = ux, sg = qy > 0 ? -1 : 1, x = clamp((O.x + T.x) / 2 + qx * sg * 96 * et, 120, P.W - 120), y = Math.max(tam, (O.y + T.y) / 2 + qy * sg * 96 * et); g.globalAlpha = a3; textoM(g, 'FWOOOM!', x + (s < 400 && !calmo ? rnd(-2, 2) : 0), y, tam * Math.max(0.2, pop(s / 160)), rot * 0.6 - 0.08, '#fff6b0', '#ff7a12', '#c8160e'); g.globalAlpha = 1; }
      }
      if (numDano) { const s = (t - numDano.t0) / 900; if (s > 0 && s < 1) { g.globalAlpha = s < 0.7 ? 1 : 1 - (s - 0.7) / 0.3; textoM(g, numDano.txt, T.x + rt.width * 0.42, T.y - rt.height * 0.12 - 50 * et * easeOut(s), clamp(48 * et, 30, 72) * Math.max(0.3, pop(s * 4)), 0.08, '#ffffff', '#ffd23f', '#c8160e'); g.globalAlpha = 1; } }
      if (tFogo != null) { const s = t - tFogo - 100, u = clamp(s / 200), saiC = ease(clamp((s - 480) / 220)); if (s > 0 && saiC < 1) { g.globalAlpha = 1 - saiC; const tam = clamp(30 * et, 22, 48), kk = u < 0.6 ? lerp(2.2, 0.92, ease(u / 0.6)) : lerp(0.92, 1, (u - 0.6) / 0.4); textoM(g, 'QUEIMOU! ×' + turnos, clamp(CT.x, 120, P.W - 120), Math.min(P.H - tam, rt.bottom + tam * 0.2), tam * kk, -0.08, '#ffffff', '#ffd23f', '#c8160e'); g.globalAlpha = 1; } }
    }
    function limpar() { devolve(sO); devolve(sT); }
    return rodar(FIM, ev, desenhar, limpar, calmo, op);
  }

  /* ═════════ ESQUENTADINHO: QUEIMADURA (fica na carta enquanto durar, contornando a carta inteira) ═════════ */
  const mapa = new WeakMap();
  const WB = 360;   // largura de trabalho
  function hexBorda(W, H) {   // sem poder ler a imagem: o contorno hexagonal das cartas do jogo
    const V = [[W / 2, 0], [W, H * 0.1], [W, H * 0.9], [W / 2, H], [0, H * 0.9], [0, H * 0.1]], out = [];
    for (let i = 0; i < 6; i++) { const a = V[i], b = V[(i + 1) % 6], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); for (let s = 0; s < l; s += 3) out.push({ x: clamp(a[0] + dx * s / l, 0, W - 1), y: clamp(a[1] + dy * s / l, 0, H - 1), nx: dy / l, ny: -dx / l }); }
    return out;
  }
  function contorno(E) {   // a borda EXTERNA da arte (com a direção "para fora" de cada ponto), a silhueta, o halo de calor e o miolo protegido
    const W = E.W, H = E.H, s = tela(W, H), gs = s.getContext('2d');
    gs.drawImage(E.img, 0, 0, W, H);
    E.borda = [];
    try {
      const p = gs.getImageData(0, 0, W, H).data, Q = 2, gw = Math.ceil(W / Q), gh = Math.ceil(H / Q), cheio = new Uint8Array(gw * gh), fora = new Uint8Array(gw * gh), fila = [];
      for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) cheio[gy * gw + gx] = p[((gy * Q) * W + gx * Q) * 4 + 3] > 150 ? 1 : 0;
      const marca = (gx, gy) => { if (gx < 0 || gy < 0 || gx >= gw || gy >= gh) return; const i = gy * gw + gx; if (cheio[i] || fora[i]) return; fora[i] = 1; fila.push(i); };
      for (let gx = 0; gx < gw; gx++) { marca(gx, 0); marca(gx, gh - 1); }
      for (let gy = 0; gy < gh; gy++) { marca(0, gy); marca(gw - 1, gy); }
      for (let k = 0; k < fila.length; k++) { const i = fila[k], gx = i % gw, gy = (i / gw) | 0; marca(gx + 1, gy); marca(gx - 1, gy); marca(gx, gy + 1); marca(gx, gy - 1); }   // o lado de fora (buracos internos da arte não contam)
      const vazio = (gx, gy) => gx < 0 || gy < 0 || gx >= gw || gy >= gh || fora[gy * gw + gx] === 1;
      for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
        if (!cheio[gy * gw + gx]) continue;
        if (!vazio(gx + 1, gy) && !vazio(gx - 1, gy) && !vazio(gx, gy + 1) && !vazio(gx, gy - 1)) continue;
        let nx = 0, ny = 0; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (vazio(gx + dx, gy + dy)) { nx += dx; ny += dy; }
        const l = Math.hypot(nx, ny); if (l < 0.01) continue;
        E.borda.push({ x: gx * Q, y: gy * Q, nx: nx / l, ny: ny / l });
      }
    } catch (err) { /* imagem de outra origem (ex.: file://): usa o hexágono das cartas */ }
    if (E.borda.length < 20) E.borda = hexBorda(W, H);
    E.topo = E.borda.filter(b => b.ny < -0.35); if (!E.topo.length) E.topo = E.borda;
    const encolhe = (c, d, blur) => { const x = c.getContext('2d'); if (blur && 'filter' in x) x.filter = 'blur(' + Math.round(blur) + 'px)'; x.translate(E.ox + W / 2, E.oy + H / 2); x.scale(1 - 2 * d / W, 1 - 2 * d / H); x.drawImage(s, -W / 2, -H / 2); return c; };
    E.miolo = encolhe(tela(E.cv.width, E.cv.height), 0.11 * W, 0.04 * W);   // miolo: o fogo que entra na carta some, para a arte continuar à vista
    const faixa2 = tela(E.cv.width, E.cv.height), gf = faixa2.getContext('2d');   // faixa colada na borda, que fica em brasa
    gf.drawImage(s, E.ox, E.oy); gf.globalCompositeOperation = 'destination-out'; gf.drawImage(encolhe(tela(E.cv.width, E.cv.height), 0.045 * W, 0.012 * W), 0, 0);
    gf.globalCompositeOperation = 'source-in'; const gb = gf.createLinearGradient(0, E.oy, 0, E.oy + H); gb.addColorStop(0, 'rgb(255,200,90)'); gb.addColorStop(1, 'rgb(255,90,20)'); gf.fillStyle = gb; gf.fillRect(0, 0, faixa2.width, faixa2.height);
    E.brasa = faixa2;
    gs.globalCompositeOperation = 'source-in'; gs.fillStyle = 'rgb(255,110,30)'; gs.fillRect(0, 0, W, H);
    E.sil = s;
    const h = tela(E.cv.width, E.cv.height), gh2 = h.getContext('2d');
    gh2.shadowColor = 'rgb(255,120,30)'; gh2.shadowBlur = 0.09 * E.W; gh2.drawImage(s, E.ox, E.oy);
    gh2.shadowBlur = 0; gh2.globalCompositeOperation = 'destination-out'; gh2.drawImage(s, E.ox, E.oy);
    E.halo = h;
  }
  const BADGE = '<svg viewBox="0 0 48 54" width="100%" height="100%" overflow="visible"><path d="M24 2c4 9 15 14 15 30a15 15 0 0 1-30 0c0-8 4-11 7-15 0 6 3 8 5 8-1-8-1-15 3-23z" fill="#ff5a14" stroke="' + TINTA + '" stroke-width="3.6" stroke-linejoin="round"/>' +
    '<path d="M24 20c2 5 8 8 8 15a8 8 0 0 1-16 0c0-4 2-6 4-8 0 3 1 4 3 4-1-4 0-8 1-11z" fill="#ffc12e"/>' +
    '<text x="24" y="42" text-anchor="middle" font-size="19" fill="#fff" stroke="' + TINTA + '" stroke-width="3.4" paint-order="stroke" stroke-linejoin="round" font-family=\'"German Beauty","Arial Black",Impact,sans-serif\'>0</text></svg>';
  function emblema(E) {   // chama com o número de turnos restantes
    const b = document.createElement('div');
    b.innerHTML = BADGE;
    Object.assign(b.style, { position: 'absolute', right: '-6%', top: '2%', width: '24%', aspectRatio: '48 / 54', zIndex: 4, pointerEvents: 'none', display: 'none', filter: 'drop-shadow(0 0 6px rgba(255,110,20,.9))' });
    E.alvo.appendChild(b); E.badge = b; E.num = b.querySelector('text');
  }
  function poing(el, forte) { try { el.animate([{ transform: 'scale(' + (forte ? 0.3 : 0.7) + ') rotate(-12deg)' }, { transform: 'scale(' + (forte ? 1.35 : 1.25) + ') rotate(8deg)', offset: 0.55 }, { transform: 'scale(1) rotate(0deg)' }], { duration: forte ? 360 : 260, easing: 'cubic-bezier(.2,.8,.3,1)' }); } catch (e) { /* sem animação */ } }
  function parar(E) { E.parou = true; if (E.cv) E.cv.remove(); if (E.badge) E.badge.remove(); mapa.delete(E.alvo); }
  function numero(alvo, texto, tipo) {   // número flutuante no estilo mangá
    const r = alvo.getBoundingClientRect(), d = document.createElement('div'), cores = { dano: ['#ffe27a', '#c8160e'], soma: ['#fff3c4', '#ff6a10'], fumaca: ['#eef2f5', '#4a3c42'] }[tipo || 'dano'];
    d.textContent = texto;
    d.style.cssText = 'position:fixed;z-index:100000;pointer-events:none;white-space:nowrap;font:' + (tipo === 'fumaca' ? 26 : 40) + 'px/1 ' + FONTE + ';letter-spacing:1px;color:' + cores[0] + ';-webkit-text-stroke:5px ' + TINTA + ';paint-order:stroke fill;text-shadow:3px 4px 0 ' + cores[1] + ',4px 6px 0 ' + TINTA + ';left:' + (r.left + r.width / 2) + 'px;top:' + (r.top + r.height * 0.22) + 'px';
    document.body.appendChild(d);
    try { d.animate([{ transform: 'translate(-50%,0) scale(.3) rotate(-14deg)', opacity: 0 }, { transform: 'translate(-50%,-16px) scale(1.35) rotate(6deg)', opacity: 1, offset: 0.16 }, { transform: 'translate(-50%,-24px) scale(1) rotate(-3deg)', opacity: 1, offset: 0.4 }, { transform: 'translate(-50%,-78px) scale(.95) rotate(-3deg)', opacity: 0 }], { duration: 1000, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => d.remove(); }
    catch (e) { setTimeout(() => d.remove(), 1000); }
  }
  function nasce(E, forca) {   // uma língua de fogo saindo de um ponto qualquer do contorno, empurrada para fora e subindo
    const ni = E.turnos > 0 ? Math.max(0.3, E.turnos / E.total) : 0.3, b = E.borda[Math.random() * E.borda.length | 0], up = Math.max(0, -b.ny), k = forca || 1;
    const r = rnd(0.055, 0.1) * E.W * (0.55 + 0.45 * ni) * k * (0.8 + 0.2 * up), v = rnd(0.45, 0.85) * (0.75 + 0.25 * up);
    const vx = b.nx * rnd(12, 40) + rnd(-0.02, 0.02) * E.W, vy = -rnd(0.13, 0.3) * E.H * (0.5 + 0.5 * ni) * (0.45 + 0.55 * up) * k + b.ny * rnd(6, 24);
    const d0 = rnd(-6, 3);   // nasce encostada na borda (um pouco para dentro), para a moldura parecer pegando fogo
    fogo(E.ps, E.ox + b.x + b.nx * d0, E.oy + b.y + b.ny * d0 + r * 0.6, vx, vy, v, r);
  }
  function quadroQ(E, t) {
    if (E.parou) return;
    requestAnimationFrame(tt => quadroQ(E, tt));
    const dt0 = (t - E.ult) / 1000;
    if (dt0 < 0.028) return;   // ~30 quadros por segundo bastam e poupam bateria
    const dt = Math.min(0.05, dt0); E.ult = t;
    if (!E.alvo.isConnected) { E.fora = (E.fora || 0) + dt; if (E.fora > 5) parar(E); return; }
    E.fora = 0;
    const g = E.g, ni = E.turnos > 0 ? Math.max(0.3, E.turnos / E.total) : 0;   // intensidade cai conforme os turnos acabam
    E.vis += ((E.turnos > 0 ? 1 : 0) - E.vis) * Math.min(1, dt * 4);
    const pf = Math.max(0, 1 - (t - E.pulso) / 300), ac0 = Math.max(0, 1 - (t - E.acende) / 700);   // pulso do tick / chama acendendo
    g.clearRect(0, 0, E.cv.width, E.cv.height);
    if (E.turnos > 0) {
      const mult = (t - E.pulso < 280 ? 3 : 1) * (t - E.acende < 700 ? 3 : 1) * (calmoSistema ? 0.5 : 1);
      E.acc = (E.acc || 0) + (4 + 7 * ni) * mult * dt * 30;
      while (E.acc >= 1) { E.acc -= 1; nasce(E, pf > 0.1 || ac0 > 0.3 ? 1.3 : 1); }
      if (Math.random() < 0.4 * ni * mult) { const b = E.topo[Math.random() * E.topo.length | 0]; brasa(E.ps, E.ox + b.x, E.oy + b.y, rnd(-50, 50), -rnd(150, 320), rnd(1, 1.6), rnd(3, 6), 0); }
    }
    const fl = 0.7 + 0.3 * Math.sin(t / 90) * Math.sin(t / 37 + 1);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = Math.min(1, ni * fl * 0.9 * E.vis + pf * 0.6 + ac0 * 0.4); g.drawImage(E.halo, 0, 0);          // halo de calor em volta
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    particulas(g, E.ps, dt);                                                                                       // o fogo (igual ao da animação original)
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.72; g.drawImage(E.miolo, 0, 0);              // o que entrou no miolo da carta some: fica só a moldura de fogo
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, (0.45 * ni * fl + 0.5 * pf + 0.4 * ac0) * E.vis); g.drawImage(E.brasa, 0, 0);   // a borda em brasa
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, (0.12 * ni * fl + 0.3 * pf + 0.2 * ac0) * E.vis); g.drawImage(E.sil, E.ox, E.oy);   // a carta esquenta
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    if (E.turnos <= 0 && E.vis < 0.02 && !E.ps.length && (E.acendeu || t - E.criado > 3000)) parar(E);   // só desliga depois de ter acendido (ou se nunca acender)
  }
  function preparar(alvo) {
    let E = mapa.get(alvo);
    if (E) return E.pronto;
    const img = alvo.querySelector('img');
    if (!img) return Promise.reject(new Error('Efeitos.queimar: o elemento precisa conter um <img> com a arte da carta'));
    E = { alvo: alvo, img: img, ps: [], turnos: 0, total: 1, vis: 0, pulso: -1e9, acende: -1e9, ult: 0 };
    mapa.set(alvo, E);
    E.pronto = new Promise(function (resolve) {
      const montar = function () {
        const W = WB, H = Math.round(WB * img.naturalHeight / img.naturalWidth), mx = Math.round(W * 0.24), mt = Math.round(H * 0.3), mb = Math.round(H * 0.1);
        Object.assign(E, { W: W, H: H, ox: mx, oy: mt });
        E.cv = tela(W + 2 * mx, H + mt + mb); E.g = E.cv.getContext('2d');   // com folga em volta para as chamas
        if (global.getComputedStyle(alvo).position === 'static') alvo.style.position = 'relative';
        Object.assign(E.cv.style, { position: 'absolute', left: -mx / W * 100 + '%', top: -mt / H * 100 + '%', width: E.cv.width / W * 100 + '%', height: E.cv.height / H * 100 + '%', pointerEvents: 'none', zIndex: 3 });
        alvo.appendChild(E.cv);
        contorno(E); emblema(E);
        requestAnimationFrame(tt => { E.ult = tt; E.criado = tt; quadroQ(E, tt); });
        resolve(E);
      };
      img.complete && img.naturalWidth ? montar() : img.addEventListener('load', montar, { once: true });
    });
    return E.pronto;
  }
  function labaredas(E, n, forca) { for (let i = 0; i < n; i++) nasce(E, forca); }
  function fumacas(E, n) { for (let i = 0; i < n; i++) { const b = E.topo[Math.random() * E.topo.length | 0]; fumaca(E.ps, E.ox + b.x, E.oy + b.y, rnd(0.04, 0.07) * E.W); } }

  Efeitos.queimar = function (alvo, op) {
    op = Object.assign({ turnos: 6, acumular: true, som: true, volume: 0.8 }, op);
    return preparar(alvo).then(function (E) {
      const novo = E.turnos <= 0, add = Math.max(1, op.turnos | 0);
      E.turnos = novo || !op.acumular ? add : E.turnos + add;                                   // já queimando: soma os turnos (6 + 3 = 9)
      E.total = novo || !op.acumular ? E.turnos : Math.max(E.total, E.turnos);
      E.acende = performance.now(); E.acendeu = true; E.num.textContent = E.turnos; E.badge.style.display = '';
      labaredas(E, novo ? 30 : 16, 1.3);
      if (!novo && op.acumular) numero(alvo, '+' + add, 'soma');                                // mostra quantos turnos foram somados
      poing(E.badge, novo);
      if (op.som && audio(op.volume)) (novo ? Som.acende : Som.soma)(ac.currentTime + 0.01);
    });
  };
  Efeitos.queimar.tick = function (alvo, op) {
    op = Object.assign({ dano: 0, numero: true, som: true, volume: 0.8 }, op);
    const E = mapa.get(alvo);
    if (!E || E.turnos <= 0) return Promise.resolve(false);
    E.turnos--; E.pulso = performance.now(); E.num.textContent = E.turnos;
    labaredas(E, 22, 1.4); poing(E.badge, false);
    for (let i = 0; i < 12; i++) { const b = E.topo[Math.random() * E.topo.length | 0]; brasa(E.ps, E.ox + b.x, E.oy + b.y, rnd(-160, 160), -rnd(200, 420), rnd(0.5, 0.9), rnd(2.5, 4.5), 300); }
    if (!calmoSistema) { try { alvo.animate([{ translate: '0 0' }, { translate: '-5px 1px', offset: 0.15 }, { translate: '5px -1px', offset: 0.35 }, { translate: '-3px 0', offset: 0.6 }, { translate: '0 0' }], { duration: 300, composite: 'add' }); } catch (e) { /* sem animação */ } }
    if (op.numero && op.dano) numero(alvo, '−' + op.dano, 'dano');
    if (op.som && audio(op.volume)) Som.tick(ac.currentTime + 0.01);
    if (E.turnos <= 0) {   // acabou: o fogo apaga soltando fumaça
      E.badge.style.display = 'none';
      fumacas(E, 10);
      setTimeout(function () { if (op.numero) numero(alvo, 'PSSSH...', 'fumaca'); }, 260);
      if (op.som && ac) Som.apagar(ac.currentTime + 0.25);
    }
    return new Promise(r => setTimeout(() => r(E.turnos > 0), 450));
  };
  Efeitos.queimar.apagar = function (alvo) { const E = mapa.get(alvo); if (E) { if (E.turnos > 0) fumacas(E, 6); E.turnos = 0; E.badge.style.display = 'none'; } };
  Efeitos.queimar.remover = function (alvo) { const E = mapa.get(alvo); if (E) parar(E); };
  Efeitos.queimar.turnos = function (alvo) { const E = mapa.get(alvo); return E ? Math.max(0, E.turnos) : 0; };
})(window);
