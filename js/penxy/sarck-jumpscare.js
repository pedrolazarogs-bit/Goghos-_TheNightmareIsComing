/*!
 * Efeitos do SARCK (JS puro, sem áudio externo)
 *   Jumpscare ..... Efeitos.jumpscare(cartaSarck, cartaAtacante, opções)   passiva: quem o atacar (e não o matar) é eliminado
 *   Steel Jaw ..... Efeitos.mandibula(cartaSarck, cartaAlvo, opções)       só a mordida: boca de dentes brancos com presas, como na referência, sem o susto
 *
 *   // o inimigo atacou o Sarck e ele sobreviveu ao golpe:
 *   await Efeitos.jumpscare(sarck, atacante, { onImpacto: () => removerCarta(atacante) });
 *
 * Jumpscare: o mundo escurece enquanto ondas de som varrem o campo (ele é cego e ouve tudo), silêncio, e então o Sarck
 * salta na tela com um grito, mandíbulas de aço esmagam o atacante e a carta se despedaça.
 *
 * Opções: onImpacto() no instante da mordida · onFim() · som (true) · volume (0.8)
 *         matar (true): a carta alvo se despedaça e fica oculta · restaurar (false): reexibe a carta alvo no fim (útil em testes)
 * Retorna uma Promise resolvida no fim. O som só toca depois de um toque/clique do jogador.
 * Regra da passiva: se o golpe matar o Sarck, não chame o Jumpscare.
 */
(function (global) {
  'use strict';
  // Arena GOGHOS v1.8.1: mede a moldura pintada da carta (sem a faixa de vida), como os outros efeitos da arena.
  const caixaCarta = el => (global.GoghosCardShape && global.GoghosCardShape.rect(el)) || el.getBoundingClientRect();
  const Efeitos = global.Efeitos = global.Efeitos || {};
  const calmo = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const rnd = (a, b) => a + Math.random() * (b - a);

  /* ---------------- DESENHO ---------------- */
  // Dentes traçados da imagem de referência (736 × 736): fileira de cima e de baixo, com as presas longas e os dentes laterais.
  // Cada contorno é uma lista [x0, y0, x1, y1, ...].
  const DENTES = {"sup":[[100,182,96,185,90,193,89,199,89,211,104,236,114,242,118,248,123,249,126,245,127,234,111,186,109,184,105,182],[124,153,124,176,129,203,129,219,132,227,137,230,143,230,146,229,152,224,158,212,162,211,164,213,175,234,186,249,217,282,221,284,223,283,224,280,219,258,216,229,217,178,219,178,230,190,240,198,250,203,261,204,270,200,281,186,285,178,285,170,287,164,289,164,295,172,299,175,307,178,327,181,345,181,355,177,361,173,368,164,375,173,380,177,392,181,411,181,430,178,439,174,448,166,450,168,452,180,458,190,466,200,476,204,486,203,495,199,506,190,517,178,519,178,520,179,521,182,521,227,519,235,517,259,512,281,514,284,516,284,523,278,550,249,564,230,574,211,578,212,584,223,590,229,594,230,606,229,607,232,607,245,609,250,612,251,615,250,617,243,624,234,632,207,631,196,625,185,621,183,613,184,611,182,614,163,611,147,609,143,604,138,599,138,592,142,589,139,589,117,585,97,579,80,570,62,566,62,563,65,550,90,532,129,525,150,523,152,521,144,520,107,518,93,515,84,502,58,497,50,493,49,489,51,478,62,467,78,460,96,457,119,455,126,453,127,451,121,451,100,445,72,441,60,431,40,422,30,417,28,412,28,407,31,397,42,388,54,380,70,374,86,370,107,368,109,366,107,366,100,362,85,356,69,348,53,334,35,327,29,320,28,313,31,305,40,300,50,291,72,285,100,285,131,284,134,283,133,281,128,280,113,276,94,269,79,257,61,246,50,244,49,242,50,234,59,218,92,216,115,216,133,213,152,211,150,209,141,199,116,177,72,172,64,169,63,166,64,163,66,161,71,151,98,147,118,146,141,144,142,135,138,132,138,127,144]],"inf":[[520,501,516,502,513,504,510,515,511,538,516,553,516,564,518,577,518,586,516,600,517,614,515,620,517,622,520,621,526,612,533,608,536,605,552,558,553,549,553,532,552,525,546,511,542,508,531,507,524,502],[268,465,261,474,237,513,233,522,230,539,229,565,230,573,229,580,230,586,230,613,235,631,237,649,241,657,247,666,253,669,258,668,260,666,262,659,270,657,276,638,276,628,273,616,273,607,274,605,276,607,282,633,287,645,294,660,299,668,302,670,305,669,308,666,321,643,325,631,325,617,327,615,328,617,328,636,332,650,349,676,356,677,361,673,363,666,365,649,367,645,368,644,370,646,372,650,374,670,376,673,380,677,385,677,388,676,404,650,408,635,408,619,409,617,411,619,411,631,415,643,429,667,432,669,435,669,438,666,450,643,458,621,460,607,462,605,463,608,464,615,460,628,460,638,466,657,474,659,476,666,479,669,485,668,490,665,495,658,499,648,501,631,507,611,507,539,502,521,493,502,473,472,467,464,465,464,464,466,466,473,468,494,465,562,463,562,456,553,449,550,445,550,429,560,418,561,413,564,411,566,408,576,406,578,400,575,392,575,368,569,350,574,336,575,330,578,326,568,323,563,318,561,306,560,296,553,289,550,279,553,276,557,273,563,271,564,270,560,270,530,268,494,270,475,273,466,271,463],[138,463,134,470,128,499,128,510,133,523,137,530,142,534,147,533,153,527,155,527,157,546,160,553,170,570,174,574,177,574,179,572,182,563,183,562,184,563,201,611,203,613,211,618,216,627,220,628,221,626,220,618,221,609,218,586,221,565,221,556,225,544,226,522,224,511,220,507,216,506,212,507,204,513,200,512,197,504,186,486,178,469,176,467,173,466,169,467,166,469,163,475,160,476,143,463],[596,445,593,447,587,464,568,503,562,526,563,532,566,540,569,542,577,543,584,551,589,553,595,551,601,542,604,533,606,523,602,498,603,475,602,454,599,448]]};
  const BX = 360.5, BW = 543, BK = 205, BCY = 361;   // centro x da boca, largura, quanto cada fileira avança para fechar, centro vertical da boca fechada

  // D = distância de abertura em px (0 = fechada, dentes encaixados: as presas passam uma ao lado da outra)
  function mandibulas(g, cx, cy, Wj, D, esc) {
    const s = Wj / BW, Di = D / s, R = Wj * 0.55, ry = Math.max(0, D - 130 * s) + 70 * s;
    g.save(); g.translate(cx, cy); g.scale(1, ry / R);   // interior escuro da boca
    const gi = g.createRadialGradient(0, 0, 0, 0, 0, R); gi.addColorStop(0, 'rgba(6,2,14,.85)'); gi.addColorStop(1, 'rgba(6,2,14,0)');
    g.fillStyle = gi; g.fillRect(-R, -R, R * 2, R * 2); g.restore();
    [['sup', true], ['inf', false]].forEach(function (f) {
      const sup = f[1], d = sup ? BK - Di : -BK + Di;   // aberta: a de cima sobe e a de baixo desce
      const y0 = cy + ((sup ? 28 : 445) - BCY + d) * s, y1 = cy + ((sup ? 284 : 677) - BCY + d) * s;
      const gr = g.createLinearGradient(0, y0, 0, y1);   // branco puro na raiz, aço frio nas pontas
      gr.addColorStop(0, sup ? '#ffffff' : '#c3cddd'); gr.addColorStop(1, sup ? '#c3cddd' : '#ffffff');
      g.beginPath();
      DENTES[sup ? 'sup' : 'inf'].forEach(function (c) {
        for (let i = 0; i < c.length; i += 2) { const X = cx + (c[i] - BX) * s, Y = cy + (c[i + 1] - BCY + d) * s; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }
        g.closePath();
      });
      g.lineJoin = 'round'; g.fillStyle = gr; g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 14 * esc; g.fill('evenodd'); g.shadowBlur = 0;
      g.save(); g.clip('evenodd');                       // brilho de aço nas laterais
      const gh = g.createLinearGradient(cx - Wj / 2, 0, cx + Wj / 2, 0);
      gh.addColorStop(0, 'rgba(120,140,175,.5)'); gh.addColorStop(0.3, 'rgba(120,140,175,0)'); gh.addColorStop(0.7, 'rgba(120,140,175,0)'); gh.addColorStop(1, 'rgba(120,140,175,.5)');
      g.fillStyle = gh; g.fillRect(cx - Wj, cy - Wj * 2, Wj * 2, Wj * 4); g.restore();
      g.strokeStyle = '#0b0e16'; g.lineWidth = Math.max(2, 3.2 * esc); g.stroke();   // contorno escuro
    });
  }
  function estilhacar(alvo, r) {   // a carta se parte em 8 pedaços que voam
    const pts = [[0, 0], [50, 0], [100, 0], [100, 50], [100, 100], [50, 100], [0, 100], [0, 50]], cx = 50 + rnd(-8, 8), cy = 50 + rnd(-8, 8);
    for (let i = 0; i < 8; i++) {
      const a = pts[i], b = pts[(i + 1) % 8], mx = (cx + a[0] + b[0]) / 3, my = (cy + a[1] + b[1]) / 3;
      const c = alvo.cloneNode(true); c.removeAttribute('id'); c.removeAttribute('data-battle-card'); c.inert=true; c.setAttribute('aria-hidden','true'); c.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
      Object.assign(c.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: 0, boxSizing: 'border-box', pointerEvents: 'none', zIndex: 99998,
        transition: 'none', visibility: 'visible', transformOrigin: mx + '% ' + my + '%',
        clipPath: 'polygon(' + cx + '% ' + cy + '%,' + a[0] + '% ' + a[1] + '%,' + b[0] + '% ' + b[1] + '%)' });
      document.body.appendChild(c);
      const vx = (mx - 50) / 50 * r.width * 0.7 + rnd(-20, 20), vy = (my - 50) / 50 * r.height * 0.5 + 260;
      try { c.animate([{ translate: '0px 0px', rotate: '0deg', opacity: 1 }, { translate: vx + 'px ' + vy + 'px', rotate: rnd(-300, 300) + 'deg', opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' }); } catch (e) { /* sem animação */ }
      setTimeout(() => c.remove(), 950);
    }
  }

  function executar(origem, alvo, op, susto) {
    op = Object.assign({ som: true, volume: 0.8, matar: true, restaurar: false }, op);
    const TJ = susto ? 480 : 90, TI = TJ + 110, FIM = TI + 900;   // TJ: mandíbulas começam a descer · TI: mordida

    return new Promise(function (resolve) {
      const ro = caixaCarta(origem), rt = caixaCarta(alvo), W = global.innerWidth, H = global.innerHeight;
      const S = { x: ro.left + ro.width / 2, y: ro.top + ro.height / 2 }, T = { x: rt.left + rt.width / 2, y: rt.top + rt.height / 2 };
      const dx = T.x - S.x, dy = T.y - S.y, dist = Math.hypot(dx, dy) || 1, esc = Math.max(0.5, Math.min(1.6, Math.sqrt(rt.width * rt.height) / 260));
      const Wj = rt.width * 1.5, D0 = rt.height * 0.55 + 140 * (Wj / 543);   // largura das mandíbulas e distância de abertura

      const cv = document.createElement('canvas'), dpr = Math.min(global.devicePixelRatio || 1, 2);
      cv.width = W * dpr; cv.height = H * dpr;
      Object.assign(cv.style, { position: 'fixed', left: 0, top: 0, width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 99999 });
      document.body.appendChild(cv);
      const g = cv.getContext('2d'); g.scale(dpr, dpr);

      const pos0 = origem.style.position, z0 = origem.style.zIndex, vis0 = alvo.style.visibility;
      if (global.getComputedStyle(origem).position === 'static') origem.style.position = 'relative';
      origem.style.zIndex = 99997;   // o Sarck fica na frente de tudo ao saltar
      const cr = susto ? 330 : 10, lg = susto ? 410 : 90, ld = dx * 0.5 + 'px ' + dy * 0.5 + 'px';
      try {
        origem.animate([
          { translate: '0px 0px', scale: '1', offset: 0 },
          { translate: '0px 0px', scale: '0.95', offset: cr / FIM, easing: 'cubic-bezier(.1,.9,.2,1)' },   // agacha e ouve
          { translate: ld, scale: '1.35', offset: lg / FIM },                                            // salta
          { translate: ld, scale: '1.35', offset: (TI + 350) / FIM },
          { translate: '0px 0px', scale: '1', offset: 1 }], { duration: FIM, easing: 'ease-in-out' });
        alvo.animate([{ translate: '0px 0px', scale: '1' }, { translate: dx * 0.06 + 'px ' + dy * 0.06 + 'px', scale: '0.93', offset: 0.3 }, { translate: dx * 0.06 + 'px ' + dy * 0.06 + 'px', scale: '0.93' }], { duration: TI - lg + 20, delay: lg });   // o atacante recua assustado
      } catch (e) { /* sem suporte: segue sem o movimento das cartas */ }

      if (op.som && audio(op.volume)) somSarck(susto, TJ);

      let t = 0, ult = performance.now(), ps = [], bateu = false, tremor = 0, flashI = 0;

      function impacto() {
        bateu = true; tremor = calmo ? 0 : 14; flashI = 1;
        if (op.matar) { estilhacar(alvo, rt); alvo.style.visibility = 'hidden'; }
        for (let i = 0; i < 34; i++) { const a = (Math.random() < 0.5 ? 0 : Math.PI) + rnd(-0.6, 0.6), v = rnd(200, 800) * esc; ps.push({ x: T.x + rnd(-rt.width * 0.5, rt.width * 0.5), y: T.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 100, g: 600, v: rnd(0.25, 0.6), m: 0.6, k: 0 }); }   // faíscas de aço
        for (let i = 0; i < 9; i++) ps.push({ x: T.x + rnd(-rt.width * 0.5, rt.width * 0.5), y: T.y + rnd(-10, 10), vx: rnd(-60, 60), vy: -rnd(20, 80), g: 0, v: 1, m: 1, r: rnd(14, 28) * esc, k: 1 });   // poeira
        if (op.onImpacto) { try { op.onImpacto(); } catch (e) { console.error(e); } }
      }

      function quadro(agora) {
        if (op.signal?.aborted || op.encerrar?.()) { cv.remove(); origem.style.zIndex=z0; origem.style.position=pos0; alvo.style.visibility=vis0; resolve(); return; }
        if (op.pausado?.()) { ult=agora; requestAnimationFrame(quadro); return; }
        const dt = Math.min(0.05, Math.max(0, (agora - ult) / 1000)); ult = agora; t += dt * 1000;
        g.clearRect(0, 0, W, H);
        tremor = Math.max(0, tremor - dt * 28);
        g.save(); if (tremor > 0.3) g.translate(rnd(-tremor, tremor), rnd(-tremor, tremor));

        if (susto) {   // escurece nas bordas (visão de túnel)
          const dim = 0.7 * Math.min(1, t / 330) * (t < TI + 450 ? 1 : Math.max(0, 1 - (t - TI - 450) / 350));
          if (dim > 0.01) {
            const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.hypot(W, H) * 0.55);
            gr.addColorStop(0, 'rgba(5,0,12,0)'); gr.addColorStop(1, 'rgba(5,0,12,' + dim + ')'); g.fillStyle = gr; g.fillRect(-20, -20, W + 40, H + 40);
          }
          if (t < 330) for (let i = 0; i < 3; i++) {   // ondas de som: ele é cego, ouve tudo
            const u = (t - i * 90) / 330; if (u <= 0) continue;
            g.strokeStyle = 'rgba(205,175,255,' + 0.55 * (1 - u) + ')'; g.lineWidth = 2.5 * esc; g.beginPath(); g.arc(S.x, S.y, u * dist * 1.15, 0, 6.3); g.stroke();
          }
          const tf = t - 340;
          if (tf >= 0 && tf < 190) {   // o susto: clarão vermelho e branco, falhas na tela
            if (tf < 150) { g.fillStyle = 'rgba(255,40,50,' + 0.55 * (1 - tf / 150) + ')'; g.fillRect(-20, -20, W + 40, H + 40); }
            if (tf < 60) { g.fillStyle = 'rgba(255,255,255,' + 0.85 * (1 - tf / 60) + ')'; g.fillRect(-20, -20, W + 40, H + 40); }
            for (let i = 0; i < 7; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(190,120,255,.5)' : 'rgba(255,255,255,.45)'; g.fillRect(rnd(-20, W * 0.5), rnd(0, H), rnd(W * 0.3, W), rnd(2, 14)); }
          }
        }

        ps = ps.filter(p => p.v > 0);   // poeira fica atrás das mandíbulas
        for (const p of ps) {
          p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.v -= dt;
          if (p.k === 1) { p.r += 24 * dt; g.fillStyle = 'rgba(130,120,145,' + 0.3 * Math.max(0, p.v) + ')'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.3); g.fill(); }
        }

        if (t >= TJ) {   // mandíbulas descem, mordem e recuam
          const c = Math.min(1, (t - TJ) / 110), r = Math.max(0, Math.min(1, (t - TI - 260) / 260));
          const D = t < TI + 260 ? (1 - c * c * c) * D0 : r * r * D0;
          if (D < D0 - 1) mandibulas(g, T.x, T.y, Wj, D, esc);
        }
        if (!bateu && t >= TI) impacto();

        flashI = Math.max(0, flashI - dt * 6);
        if (flashI > 0) { const r = 140 * esc, gr = g.createRadialGradient(T.x, T.y, 0, T.x, T.y, r); gr.addColorStop(0, 'rgba(255,255,255,' + flashI + ')'); gr.addColorStop(1, 'rgba(180,200,255,0)'); g.fillStyle = gr; g.fillRect(T.x - r, T.y - r, r * 2, r * 2); }
        for (const p of ps) {   // faíscas de aço por cima das mandíbulas
          if (p.k === 1) continue;
          g.strokeStyle = Math.random() < 0.5 ? '#fff4c4' : '#c8d6ff'; g.globalAlpha = Math.max(0, p.v / p.m); g.lineWidth = 2 * esc; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); g.stroke(); g.globalAlpha = 1;
        }
        g.restore();

        if (t < FIM) requestAnimationFrame(quadro);
        else {
          cv.remove(); origem.style.zIndex = z0; origem.style.position = pos0;
          if (!op.matar || op.restaurar) alvo.style.visibility = vis0;
          if (op.onFim) { try { op.onFim(); } catch (e) { console.error(e); } }
          resolve();
        }
      }
      requestAnimationFrame(quadro);
    });
  }
  Efeitos.jumpscare = (origem, alvo, op) => executar(origem, alvo, op, true);
  Efeitos.mandibula = (origem, alvo, op) => executar(origem, alvo, op, false);

  /* ---------------- SOM (Web Audio, tudo sintetizado) ---------------- */
  let ac, bus;
  function audio(vol) {
    const C = global.AudioContext || global.webkitAudioContext;
    if (!C) return null;
    if (!ac) { ac = new C(); const comp = ac.createDynamicsCompressor(); bus = ac.createGain(); bus.connect(comp); comp.connect(ac.destination); }
    if (ac.state === 'suspended') ac.resume();
    bus.gain.value = vol;
    return ac;
  }
  function env(g, t, atk, dur, vol) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  function sopro(t, dur, f0, f1, q, vol, atk, tipo) {   // ruído filtrado com varredura
    const n = Math.ceil(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = b; f.type = tipo || 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, Math.max(0.001, dur * (atk || 0.3)), dur, vol);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t); s.stop(t + dur);
  }
  function tom(t, tipo, f0, f1, dur, vol, atk) {   // atk: fração da duração até o pico (pequena = ataque seco, ~1 = crescendo)
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, atk ? dur * atk : 0.01, dur, vol); o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur);
  }
  function somSarck(susto, TJ) {
    const t = ac.currentTime + 0.01, ti = t + (TJ + 110) / 1000;
    if (susto) {
      [0, 0.09, 0.18].forEach(function (d) { tom(t + d, 'sine', 1500, 1500, 0.3, 0.07); tom(t + d + 0.12, 'sine', 1500, 1500, 0.25, 0.035); });   // ondas de som (sonar) e seus ecos
      tom(t, 'sine', 50, 80, 0.33, 0.2, 0.95);                                                                                              // tensão subindo, depois um instante de silêncio
      const ts = t + 0.34;
      sopro(ts, 0.55, 3000, 1200, 0.5, 0.9, 0.02);                                                                                           // o grito: ruído + tons agudos desafinados
      tom(ts, 'sawtooth', 2000, 1300, 0.5, 0.3, 0.02); tom(ts, 'sawtooth', 2090, 1360, 0.5, 0.3, 0.02); tom(ts, 'square', 3100, 2000, 0.4, 0.15, 0.02);
      tom(ts, 'sine', 70, 28, 0.7, 1.0);                                                                                                     // estrondo grave junto com o grito
    }
    sopro(ti - 0.11, 0.11, 400, 2500, 1, 0.5, 0.8); sopro(ti - 0.12, 0.12, 2000, 6000, 6, 0.3, 0.5);   // mandíbulas descendo
    [1, 2.756, 5.404, 8.933].forEach(function (m, i) { tom(ti, 'sine', 420 * m, 420 * m, 1.2 / (1 + i * 0.7), 0.35 / (1 + i * 0.8)); });   // clangor de aço
    sopro(ti, 0.3, 900, 150, 0.8, 0.8, 0.05, 'lowpass');                                                                                       // esmagando
    tom(ti, 'sine', 100, 28, 0.5, 1.0);
    for (let k = 0; k < 20; k++) sopro(ti + rnd(0, 0.5), 0.015, rnd(1500, 5000), rnd(800, 2500), 1.5, rnd(0.2, 0.5), 0.1);                      // ossos e metal estalando
    for (let k = 0; k < 8; k++) tom(ti + 0.05 + rnd(0, 0.5), 'sine', rnd(2500, 5000), rnd(2500, 5000), 0.06, 0.08);                              // estilhaços tilintando
    sopro(ti + 0.3, 0.25, 3000, 800, 4, 0.2);                                                                                                  // mandíbulas rangendo ao abrir
  }
})(window);
