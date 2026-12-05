/*
 * Sam (GOGHOS) — idle animado em estilo RPG, desenhado em vetor.
 *
 * Personagem completado em corpo inteiro a partir das artes do autor: retrato do Sam,
 * carta (assets/characters-v047/Original-Base68_20261023101502.png) e ficha
 * (assets/arena/character-sheets/sam.webp). Mantém o cabelo azul em cúpula com a franja
 * sobre o olho, as orelhas longas (uma erguida com interior rosa, outra para trás),
 * os olhos em amêndoa sem pupila, o nariz rosa, os pelos cinza-marrom em forma de chama,
 * o cacho branco da bochecha e as luvas vermelhas com "SAM" no punho. O corpo, o calção
 * azul e as patas seguem a mesma paleta.
 *
 * SamIdle.render(t, opções) devolve o SVG completo do quadro no instante t ∈ [0, 1).
 * Um ciclo dura 2 s (SamIdle.FRAMES = 48 quadros a SamIdle.FPS = 24): dois quiques de
 * boxeador com os pés firmes, respiração, cabeça e luvas com atraso, orelhas, franja e
 * tufos com inércia e uma piscada. O fim do ciclo emenda no começo sem salto.
 *
 * Opções: shadow (false remove a sombra no chão), flip (true olha para a direita),
 * width/height (tamanho do <svg>), id (prefixo dos ids internos).
 * Fundo transparente. Sem dependências.
 */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const VIEW = { w: 640, h: 680 };
  const GROUND = 560;
  const OL = '#17111d';
  const LW = 3.4;

  const C = {
    fur: '#fcfbf1', furSh: '#aba6bf', furDeep: '#8a84a2', furFar: '#ebe9ea',
    tuft: '#c0b5ae', tuftMid: '#9d8f8a', tuftDk: '#5e5255',
    hair: '#80c4fe', hairMid: '#6f72d8', hairDk: '#4d5287', hairHi: '#c4e8ff',
    glove: '#f2566f', gloveSh: '#974c83', gloveHi: '#fff4f7', gloveLt: '#ff7d90',
    cuff: '#9b4f87', cuffSh: '#6d3466', cuffHi: '#bd6aa0',
    earIn: '#eea3a7', earInSh: '#b98a9e', earBack: '#a796ac', earBackSh: '#83728e',
    eye: '#f5efe0', eyeSh: '#ddd4c4',
    nose: '#f0a3a6', noseSh: '#c97f8f',
    brow: '#aaa2b8', browDk: '#7d7590',
  };

  /* ---------- utilidades ---------- */
  const n = (v) => Math.round(v * 100) / 100;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const P = (a) => ({ x: a[0], y: a[1], c: !!a[2] });
  let uid = 0;
  let pre = 's0_';
  let seq = 0;
  const nid = (p) => pre + p + (uid++);

  function curve(list, k, closed) {
    const ps = list.map((a) => (a.x === undefined ? P(a) : a));
    const t = (k === undefined ? 1 : k) / 6;
    const N = ps.length;
    const at = (i) => (closed ? ps[(i + N) % N] : ps[clamp(i, 0, N - 1)]);
    let d = `M${n(ps[0].x)},${n(ps[0].y)}`;
    const segs = closed ? N : N - 1;
    for (let i = 0; i < segs; i++) {
      const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
      const t1 = p1.c ? 0 : t, t2 = p2.c ? 0 : t;
      d += `C${n(p1.x + (p2.x - p0.x) * t1)},${n(p1.y + (p2.y - p0.y) * t1)} ` +
        `${n(p2.x - (p3.x - p1.x) * t2)},${n(p2.y - (p3.y - p1.y) * t2)} ${n(p2.x)},${n(p2.y)}`;
    }
    return closed ? d + 'Z' : d;
  }
  const closedPath = (l, k) => curve(l, k, true);
  const openPath = (l, k) => curve(l, k, false);

  /* deforma pontos como material macio: quanto mais longe da base, mais se desloca */
  function bend(list, base, tip, dx, dy, pow) {
    const vx = tip[0] - base[0], vy = tip[1] - base[1];
    const L2 = vx * vx + vy * vy;
    const e = pow || 2;
    return list.map((a) => {
      const s = clamp(((a[0] - base[0]) * vx + (a[1] - base[1]) * vy) / L2, 0, 1);
      const w = Math.pow(s, e);
      return [a[0] + dx * w, a[1] + dy * w, a[2]];
    });
  }

  function ik(a, c, l1, l2, sign) {
    const dx = c.x - a.x, dy = c.y - a.y;
    const d = clamp(Math.hypot(dx, dy), 1, l1 + l2 - 0.01);
    const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
    const ang = Math.atan2(dy, dx) + sign * Math.acos(cosA);
    return { x: a.x + l1 * Math.cos(ang), y: a.y + l1 * Math.sin(ang) };
  }

  function catmull(ctrl, samples) {
    const out = [];
    const N = ctrl.length;
    for (let i = 0; i < N - 1; i++) {
      const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(N - 1, i + 2)];
      for (let j = 0; j < samples; j++) {
        const t = j / samples, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y), s: (i + t) / (N - 1) });
      }
    }
    const last = ctrl[N - 1];
    out.push({ x: last.x, y: last.y, s: 1 });
    return out;
  }

  /* membro contínuo (sem emenda no joelho/cotovelo) a partir de uma linha central */
  function tube(ctrl, radius) {
    const c = catmull(ctrl, 10);
    const L = [], R = [];
    for (let i = 0; i < c.length; i++) {
      const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)];
      let tx = b.x - a.x, ty = b.y - a.y;
      const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const r = radius(c[i].s);
      L.push([c[i].x - ty * r, c[i].y + tx * r]);
      R.push([c[i].x + ty * r, c[i].y - tx * r]);
    }
    const cap = (p, from, r) => {
      const out = [];
      for (let k = 1; k < 6; k++) {
        const ang = from - Math.PI * k / 6;
        out.push([p.x + Math.cos(ang) * r, p.y + Math.sin(ang) * r]);
      }
      return out;
    };
    const e = c[c.length - 1], e0 = c[c.length - 2], s = c[0], s1 = c[1];
    const angE = Math.atan2(e.y - e0.y, e.x - e0.x);
    const angS = Math.atan2(s.y - s1.y, s.x - s1.x);
    const poly = [].concat(L, cap(e, angE + Math.PI / 2, radius(1)), R.slice().reverse(), cap(s, angS + Math.PI / 2, radius(0)));
    return closedPath(poly, 0.9);
  }

  /* sombreamento cel: área iluminada deslocada para cima/esquerda, sombra fica embaixo/direita */
  function cel(d, base, shade, dx, dy, extra) {
    const cid = nid('c');
    return `<clipPath id="${cid}"><path d="${d}"/></clipPath>` +
      `<path d="${d}" fill="${shade}"/>` +
      `<g clip-path="url(#${cid})"><path d="${d}" fill="${base}" transform="translate(${-dx},${-dy})"/>${extra || ''}</g>`;
  }
  function clipTo(d, inner) {
    const cid = nid('c');
    return `<clipPath id="${cid}"><path d="${d}"/></clipPath><g clip-path="url(#${cid})">${inner}</g>`;
  }
  const stroke = (d, w, col) => `<path d="${d}" fill="none" stroke="${col || OL}" stroke-width="${w || LW}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const fill = (d, col, extra) => `<path d="${d}" fill="${col}" ${extra || ''}/>`;
  const g = (tf, inner) => `<g transform="${tf}">${inner}</g>`;

  /* ---------- pelos em forma de chama (marca do Sam) ---------- */
  /* faixa de pelo com pontas em gancho; pontas para -y, gancho para +x */
  function flameShape(w, h, count, hook, seed) {
    const dir = hook >= 0 ? 1 : -1;
    const sg = w / (count - 0.1 * (count - 1));
    const half = w / 2;
    const top = [];
    for (let i = 0; i < count; i++) {
      const x0 = -half + i * sg * 0.9;
      const mid = 1 - Math.abs(i - (count - 1) / 2) / Math.max(1, count / 2);
      const tall = h * (0.66 + 0.22 * mid + 0.12 * Math.abs(Math.sin((i + 1) * 1.9 + (seed || 0))));
      const X = (u) => x0 + u * sg;
      const Y = (v) => -v * tall;
      if (i === 0) top.push([X(0.02), Y(0.08), 1]);
      top.push(
        [X(-0.04), Y(0.42)],
        [X(0.14), Y(0.8)],
        [X(0.44), Y(1.0)],
        [X(0.8), Y(0.94)],
        [X(1.04), Y(0.66), 1],
        [X(0.76), Y(0.72)],
        [X(0.6), Y(0.58)],
        [X(0.68), Y(0.4)],
        [X(0.88), Y(0.34), i < count - 1 ? 0 : 1]
      );
    }
    const pts = [[half * 0.9, h * 0.2], [0, h * 0.32], [-half * 0.9, h * 0.2], ...top];
    pts.push([half, -h * 0.02]);
    return dir > 0 ? pts : pts.map((a) => [-a[0], a[1], a[2]]);
  }
  function flame(tf, w, h, count, hook, seed, opts) {
    const o = opts || {};
    const dir = hook >= 0 ? 1 : -1;
    const shape = flameShape(w, h, count, hook, seed);
    const d = closedPath(shape, 0.95);
    const inner = closedPath(shape.map((a) => [a[0] * 0.8, a[1] * 0.42 + h * 0.2, a[2]]), 0.95);
    const dark = closedPath([[-w * 0.48, h * 0.24], [0, h * 0.4], [w * 0.48, h * 0.24], [w * 0.32, h * 0.1], [0, h * 0.18], [-w * 0.32, h * 0.1]]);
    const sg = w / (count - 0.1 * (count - 1));
    let curls = '';
    for (let i = 0; i < count; i++) {
      const x0 = -w / 2 + i * sg * 0.9;
      const mid = 1 - Math.abs(i - (count - 1) / 2) / Math.max(1, count / 2);
      const tall = h * (0.66 + 0.22 * mid + 0.12 * Math.abs(Math.sin((i + 1) * 1.9 + (seed || 0))));
      const X = (u) => dir * (x0 + u * sg);
      const Y = (v) => -v * tall;
      curls += stroke(`M${n(X(0.22))},${n(Y(0.06))} Q${n(X(0.2))},${n(Y(0.62))} ${n(X(0.56))},${n(Y(0.78))}`, o.curlW || 1.8, o.curl || C.tuftDk);
    }
    const body = cel(d, o.base || C.tuft, o.shade || C.tuftMid, 2.5 * dir, -3.5,
      fill(inner, o.mid || C.tuftMid, 'opacity="0.7"') + fill(dark, o.dark || C.tuftDk, 'opacity="0.5"') + curls);
    return g(tf, body + stroke(d, o.lw || 2.8));
  }

  /* ---------- luva ---------- */
  /* origem no punho; +x aponta para os nós dos dedos; polegar em +y */
  function glove(tf, opts) {
    const o = opts || {};
    const cuff = closedPath([[-22, -25], [-4, -28, 1], [12, -26], [15, 0], [12, 26], [-4, 28, 1], [-22, 25], [-24, 0]], 0.8);
    const fistD = closedPath([[4, -32], [26, -42], [54, -42], [76, -32], [88, -10], [88, 12], [78, 28], [56, 36], [28, 36], [8, 30], [2, 0]]);
    const thumbD = closedPath([[12, 8], [32, 12], [52, 12], [64, 20], [62, 34], [46, 43], [22, 41], [8, 30]]);
    let s = '';
    s += cel(cuff, C.cuff, C.cuffSh, 3, -4,
      fill('M-20,-16 Q-4,-19 11,-17 L11,-11 Q-4,-13 -20,-10Z', C.cuffHi, 'opacity="0.6"')) + stroke(cuff);
    if (o.label) {
      // "SAM" no punho, como na arte; no espelhamento a palavra é desvirada para continuar legível
      s += `<g transform="translate(-5 1) rotate(${o.labelRot || 90}) scale(${o.flip ? -1 : 1},1)"><text x="0" y="0" text-anchor="middle" dominant-baseline="central" ` +
        `font-family="German Beauty, Comic Sans MS, sans-serif" font-size="17" fill="#2c1530" ` +
        `stroke="#e58cb8" stroke-width="1.2" paint-order="stroke" letter-spacing="0.6">SAM</text></g>`;
    }
    s += cel(fistD, C.glove, C.gloveSh, 7, -10,
      fill(closedPath([[16, -28], [42, -38], [74, -27], [84, -6], [76, -14], [48, -27], [22, -21]]), C.gloveLt, 'opacity="0.6"'));
    s += stroke(fistD);
    s += stroke('M68,-32 Q77,-12 72,8', 2.2, C.gloveSh);
    s += cel(thumbD, C.glove, C.gloveSh, 5, -8) + stroke(thumbD);
    s += stroke('M20,18 Q38,22 54,20', 2.2, C.gloveSh);
    s += fill('M24,-30 Q46,-40 66,-32 Q46,-34 26,-26Z', C.gloveHi);
    s += `<ellipse cx="79" cy="-14" rx="4.6" ry="3.4" fill="${C.gloveHi}" transform="rotate(-35 79 -14)"/>`;
    s += fill('M30,33 Q44,38 55,34 Q44,35 32,31Z', C.gloveHi, 'opacity="0.85"');
    return g(tf, s);
  }

  /* ---------- pata ---------- */
  function paw(tf, heelUp, far) {
    const d = heelUp
      ? closedPath([[-14, -16], [10, -18], [24, -6], [18, 10], [-6, 13], [-34, 13], [-42, 4], [-32, -6]])
      : closedPath([[-6, -18], [16, -16], [26, -2], [20, 11], [-12, 13], [-44, 13], [-52, 4], [-42, -7], [-22, -12]]);
    let s = cel(d, far ? C.furFar : C.fur, far ? C.furDeep : C.furSh, 3, -6) + stroke(d);
    s += heelUp ? stroke('M-28,5 l3,7 M-17,5 l2,8', 2.2) : stroke('M-40,5 l3,8 M-29,5 l2,8', 2.2);
    return g(tf, s);
  }

  /* ---------- olhos ---------- */
  const EYES = {
    far: { A: [-90, -106], B: [-50, -48], top: [[-64, -104], [-46, -74]], bot: [[-88, -72], [-70, -50]], glint: 'M-62,-62 l4,-6' },
    near: { A: [-26, -54], B: [78, -84], top: [[-2, -82], [42, -98]], bot: [[2, -36], [52, -42]], glint: 'M-12,-52 l8,-3' },
  };
  function eye(which, blink) {
    const E = EYES[which];
    const b = clamp(blink || 0, 0, 1);
    const topB = E.top.map((p, i) => [lerp(p[0], E.bot[i][0], b * 0.85), lerp(p[1], E.bot[i][1] - 3, b)]);
    const outline = [[E.A[0], E.A[1], 1], ...topB, [E.B[0], E.B[1], 1], ...E.bot.slice().reverse()];
    const d = closedPath(outline);
    if (b > 0.9) {
      const lash = [[E.A[0], E.A[1]], ...E.bot.map((p) => [p[0], p[1] - 4]), [E.B[0], E.B[1]]];
      return stroke(openPath(lash), 3.4);
    }
    const lid = closedPath([[E.A[0], E.A[1], 1], ...topB, [E.B[0], E.B[1], 1], ...topB.slice().reverse().map((p) => [p[0] + 2, p[1] + 10])]);
    let s = clipTo(d, fill(d, C.eye) + fill(lid, C.eyeSh));
    s += stroke(d, 2.7);
    if (b < 0.4) s += stroke(E.glint, 2.2, '#ffffff');
    return s;
  }

  /* ---------- cabeça ---------- */
  function head(tf, st) {
    let s = '';
    const ue = st.earUp, se = st.earSide, hr = st.hair;

    // orelha lateral (aponta para trás)
    const sideBase = [104, -118], sideTip = [252, -174];
    const esO = closedPath(bend([[96, -156], [140, -186], [200, -196], [252, -174, 1], [210, -144], [160, -108], [112, -84]], sideBase, sideTip, se.dx, se.dy));
    const esI = closedPath(bend([[112, -144], [154, -166], [202, -176], [236, -170, 1], [198, -150], [156, -122], [118, -106]], sideBase, sideTip, se.dx, se.dy));
    s += cel(esO, C.fur, C.furSh, 4, -6) + stroke(esO);
    s += cel(esI, C.earBack, C.earBackSh, 2, -4) + stroke(esI, 2.2);
    s += flame('translate(134,-136) rotate(70) scale(1.05)', 46, 32, 3, 6, 1.2);

    // orelha de cima (interior rosa à mostra)
    const upBase = [28, -172], upTip = [124, -332];
    const euO = closedPath(bend([[-18, -172], [-14, -240], [30, -302], [124, -332, 1], [122, -270], [106, -206], [76, -160]], upBase, upTip, ue.dx, ue.dy));
    const euI = closedPath(bend([[2, -184], [8, -244], [46, -292], [110, -316, 1], [106, -262], [90, -212], [62, -178]], upBase, upTip, ue.dx, ue.dy));
    s += cel(euO, C.fur, C.furSh, -4, -6) + stroke(euO);
    s += cel(euI, C.earIn, C.earInSh, -3, -5) + stroke(euI, 2.4);
    s += stroke(openPath(bend([[36, -272], [52, -284]], upBase, upTip, ue.dx, ue.dy)), 2.2);
    s += stroke(openPath(bend([[84, -300], [98, -300]], upBase, upTip, ue.dx, ue.dy)), 2);
    s += flame('translate(40,-200) rotate(28) scale(1.1)', 52, 36, 3, 6, 0.3);

    // mecha branca no topo
    const spike = closedPath([[-50, -170], [-44, -208], [-32, -242, 1], [-22, -208], [-12, -172]]);
    s += cel(spike, C.fur, C.furSh, 3, -4) + stroke(spike);

    // cabelo (geometria; desenhado mais adiante)
    const hb = [-20, -120], ht = [118, -14];
    const H = (arr) => closedPath(bend(arr, hb, ht, hr.dx, hr.dy, 1.6));
    const edge = [[124, -10], [112, -2], [100, -22], [88, -52], [70, -76], [44, -92], [14, -100], [-12, -104], [-30, -112, 1], [-50, -118], [-76, -118], [-96, -110]];
    const hairD = H([[-110, -98, 1], [-112, -142], [-88, -188], [-36, -214], [30, -216], [92, -194], [128, -148], [140, -92], [134, -38], ...edge]);
    const hairMidD = H([[-30, -112, 1], [-6, -122], [36, -134], [80, -150], [118, -168], [146, -150], [140, -92], [134, -38], ...edge.slice(0, 7)]);
    const hairDkD = H([[104, -176], [132, -146], [142, -96], [136, -40], [118, -4, 1], [112, -40], [110, -88], [102, -134]]);
    // rosto
    const face = closedPath([[-36, 6], [-78, -6], [-106, -50], [-110, -102], [-82, -154], [-10, -178], [66, -166], [106, -122], [108, -62], [74, -16], [18, 6]]);
    s += cel(face, C.fur, C.furSh, 9, -10,
      `<path d="${hairD}" fill="${C.furSh}" opacity="0.55" transform="translate(5,9)"/>`);
    s += stroke(face, 3.6);

    // cacho da bochecha
    const curl = closedPath([[-104, -70], [-122, -80], [-130, -66], [-120, -54], [-128, -44, 1], [-112, -42], [-102, -50]]);
    s += cel(curl, C.fur, C.furSh, 2, -3) + stroke(curl, 2.8);
    s += stroke('M-120,-66 q-4,5 2,9', 2);

    // tufo do queixo
    const chinTuft = closedPath([[56, -14], [68, -8], [64, 2, 1], [76, -4], [84, -14, 1], [78, -24]]);
    s += cel(chinTuft, C.fur, C.furSh, 2, -3) + stroke(chinTuft, 2.4);

    s += eye('far', st.blink) + eye('near', st.blink);

    // nariz
    const nose = closedPath([[-48, -34], [-34, -38], [-30, -30], [-38, -24], [-46, -26]]);
    s += cel(nose, C.nose, C.noseSh, 1, -1.6) + stroke(nose, 2.4);
    s += `<ellipse cx="-41" cy="-33" rx="2.6" ry="1.5" fill="#fff" opacity=".9"/>`;

    const hairHiD = closedPath([[-92, -160], [-62, -196], [-10, -206], [-44, -190], [-74, -160]]);
    s += clipTo(hairD,
      fill(hairD, C.hair) + fill(hairMidD, C.hairMid) + fill(hairDkD, C.hairDk) +
      fill(hairHiD, C.hairHi, 'opacity="0.85"') +
      stroke(openPath(bend([[-40, -200], [-30, -170], [-26, -138]], hb, ht, hr.dx, hr.dy, 1.6)), 2.6, C.hairMid) +
      stroke(openPath(bend([[22, -206], [38, -176], [46, -146]], hb, ht, hr.dx, hr.dy, 1.6)), 2.6, C.hairMid) +
      stroke(openPath(bend([[78, -186], [96, -160], [104, -128]], hb, ht, hr.dx, hr.dy, 1.6)), 2.6, C.hairDk) +
      stroke(openPath(bend([[40, -112], [74, -102], [100, -80]], hb, ht, hr.dx, hr.dy, 1.6)), 2.4, C.hairDk));
    s += stroke(hairD, 3.6);
    // cacho branco no canto do olho de perto, sob a franja
    const curl2 = closedPath(bend([[74, -80], [92, -78], [102, -64], [96, -52, 1], [92, -62], [84, -64], [82, -56, 1], [74, -66]], hb, ht, hr.dx, hr.dy, 1.6));
    s += cel(curl2, C.fur, C.furSh, 1.5, -2) + stroke(curl2, 2.4);

    // tufo de sobrancelha saindo da franja (pelo cinza com cachos brancos)
    s += flame('translate(-40,-110) rotate(172)', 38, 30, 2, -7, 0.9,
      { base: C.brow, shade: C.browDk, mid: '#958ca6', dark: '#6d6580', curl: '#fcfbf1', curlW: 1.6, lw: 2.6 });
    return g(tf, s);
  }

  /* ---------- pose ---------- */
  function pose(t) {
    const b = (t * 2) % 1;
    const wave = (lag) => (1 - Math.cos(TAU * (b - lag))) / 2;
    const vel = (lag) => Math.sin(TAU * (b - lag));
    const swing = (lag) => -Math.cos(TAU * (b - lag));
    const breath = Math.sin(TAU * t);
    const bt = (t - 0.66) / 0.09;
    const blink = bt > 0 && bt < 1 ? Math.sin(Math.PI * bt) * 1.2 : 0;
    return {
      hipDrop: 10 * wave(0),
      chestDrop: 9.5 * wave(0.03),
      headDrop: 9 * wave(0.07),
      headRot: -1.8 * vel(0.12) + 0.7 * breath,
      gloveDrop: 8.5 * wave(0.09),
      pump: Math.sin(TAU * (b - 0.1)),
      pump2: Math.cos(TAU * (b - 0.1)),
      squash: wave(0),
      breath,
      // orelhas e franja: inércia — sobem no alto do quique e caem logo depois de aterrissar
      earUp: { dx: 6 * swing(0.19), dy: 11 * swing(0.19) },
      earSide: { dx: -2 * swing(0.23), dy: 14 * swing(0.23) },
      hair: { dx: 1 * swing(0.15), dy: 3.6 * swing(0.15) },
      tuft: swing(0.17),
      blink: clamp(blink, 0, 1),
    };
  }

  /* ---------- montagem ---------- */
  function render(t, opts) {
    const o = opts || {};
    uid = 0;
    pre = o.id || ('s' + (seq++ % 100000) + '_');
    const p = pose(((t % 1) + 1) % 1);
    let out = '';
    let shadow = '';

    if (o.shadow !== false) {
      shadow = `<ellipse cx="296" cy="${GROUND + 2}" rx="${n(118 + 6 * p.squash)}" ry="13" fill="#140f1c" opacity="${n(0.22 + 0.06 * p.squash)}"/>`;
    }

    const limbFlame = (a, b, t, w, h, count, hook, seed, wob) => {
      const x = lerp(a.x, b.x, t), y = lerp(a.y, b.y, t);
      const ang = Math.atan2(a.y - b.y, a.x - b.x) * 180 / Math.PI + 90 + (wob || 0);
      return flame(`translate(${n(x)},${n(y)}) rotate(${n(ang)})`, w, h, count, hook, seed);
    };

    const pelvis = { x: 298, y: 440 + p.hipDrop };
    const farHip = { x: pelvis.x + 22, y: pelvis.y };
    const farAnkle = { x: 366, y: 528 };
    const farKnee = ik(farHip, farAnkle, 56, 54, 1);
    const nearHip = { x: pelvis.x - 22, y: pelvis.y + 6 };
    const nearAnkle = { x: 228, y: 534 };
    const nearKnee = ik(nearHip, nearAnkle, 56, 54, 1);

    const legR = (s) => (s < 0.45 ? lerp(27, 18, s / 0.45) : s < 0.64 ? lerp(18, 20, (s - 0.45) / 0.19) : lerp(20, 14, (s - 0.64) / 0.36));
    const leg = (hip, knee, ankle, far) => {
      const d = tube([hip, knee, ankle], legR);
      return cel(d, far ? C.furFar : C.fur, far ? C.furDeep : C.furSh, 6, -5,
        stroke(`M${n(knee.x - 10)},${n(knee.y - 2)} q8,6 16,2`, 2, far ? C.furDeep : C.furSh)) + stroke(d);
    };

    // perna de trás (calcanhar levantado, na ponta do pé)
    out += leg(farHip, farKnee, farAnkle, true);
    out += paw(`translate(${farAnkle.x + 4},${farAnkle.y + 15}) rotate(-12) scale(1.12)`, true, true);
    out += limbFlame(farKnee, farAnkle, 0.8, 46, 30, 3, 6, 2.1, 3 * p.tuft);

    // braço de trás + luva alta junto ao rosto
    const farShoulder = { x: 252, y: 326 + p.chestDrop };
    const farWrist = { x: 176 + 0.8 * p.pump, y: 296 + p.gloveDrop };
    const farElbow = ik(farShoulder, farWrist, 46, 48, 1);
    const farArm = tube([farShoulder, farElbow, farWrist], (s) => (s < 0.5 ? lerp(15, 12.5, s / 0.5) : lerp(12.5, 12, (s - 0.5) / 0.5)));
    out += cel(farArm, C.furFar, C.furDeep, 4, -4) + stroke(farArm);
    out += limbFlame(farElbow, farWrist, 0.74, 40, 28, 3, -6, 0.7, 2 * p.tuft);
    out += glove(`translate(${n(farWrist.x)},${n(farWrist.y)}) rotate(-100) scale(1.2)`, { label: true, labelRot: 90, flip: !!o.flip });

    // perna da frente
    out += leg(nearHip, nearKnee, nearAnkle, false);
    out += paw(`translate(${nearAnkle.x - 2},${nearAnkle.y + 12}) scale(1.12)`, false, false);
    out += limbFlame(nearKnee, nearAnkle, 0.8, 48, 32, 3, 6, 0.4, 3 * p.tuft);

    // tronco + calção
    const sx = 1 + 0.012 * p.breath + 0.014 * p.squash, sy = 1 + 0.014 * p.breath - 0.018 * p.squash;
    const torsoD = closedPath([[244, 306], [232, 342], [238, 382], [252, 408], [298, 414], [342, 406], [358, 374], [360, 332], [346, 304], [298, 294]]);
    let torso = cel(torsoD, C.fur, C.furSh, 11, -8,
      stroke('M262,356 q8,10 6,24', 2.4, C.furSh) + stroke('M306,344 q6,12 2,26', 2.2, C.furSh)) + stroke(torsoD);
    const trunks = closedPath([[248, 398], [298, 404], [346, 396], [356, 424], [362, 458, 1], [334, 466], [310, 460], [300, 448, 1], [290, 462], [262, 470], [232, 462, 1], [238, 430]]);
    const band = closedPath([[248, 395], [298, 401], [346, 393], [350, 411], [300, 419], [246, 413]]);
    torso += cel(trunks, C.hair, C.hairMid, 10, -6,
      fill(closedPath([[344, 406], [356, 426], [362, 458], [338, 462], [346, 430]]), C.hairDk, 'opacity="0.9"') +
      fill(closedPath([[252, 420], [262, 414], [258, 450], [246, 456]]), C.hairHi, 'opacity="0.55"')) + stroke(trunks);
    torso += cel(band, C.hairMid, C.hairDk, 4, -3, stroke('M252,403 Q300,409 344,401', 2, '#a3a6f2')) + stroke(band);
    torso += stroke('M300,422 q2,14 0,24', 2.4, C.hairDk);
    torso += stroke('M236,457 Q262,466 290,458', 3, C.hairMid) + stroke('M312,457 Q336,463 360,453', 3, C.hairDk);
    const ty = pelvis.y - 30 + (p.chestDrop - p.hipDrop);
    out += g(`translate(${pelvis.x},${n(ty)}) scale(${n(sx)},${n(sy)}) translate(${-pelvis.x},${n(-ty)}) translate(0,${n(p.chestDrop)})`, torso);

    // tufo do peito
    const chest = closedPath([[260, 300], [314, 298], [326, 316], [312, 313], [308, 334, 1], [298, 318], [288, 338, 1], [280, 318], [264, 330, 1], [266, 314]]);
    out += g(`translate(0,${n(p.chestDrop)})`, cel(chest, C.tuft, C.tuftMid, 2, -4) + stroke(chest, 2.8) + stroke('M290,304 q-4,8 -2,16 M306,306 q2,8 0,14', 1.8, C.tuftDk));

    // cabeça
    out += head(`translate(292,${n(306 + p.headDrop)}) rotate(${n(p.headRot)})`, {
      earUp: p.earUp, earSide: p.earSide, hair: p.hair, blink: p.blink,
    });

    // braço da frente + luva diante do peito
    const nearShoulder = { x: 344, y: 328 + p.chestDrop };
    const nearWrist = { x: 308 + 3 * p.pump, y: 354 + p.gloveDrop - 1.5 * p.pump2 };
    const nearElbow = ik(nearShoulder, nearWrist, 48, 50, -1);
    const nearArm = tube([nearShoulder, nearElbow, nearWrist], (s) => (s < 0.5 ? lerp(17, 13.5, s / 0.5) : lerp(13.5, 12.5, (s - 0.5) / 0.5)));
    out += cel(nearArm, C.fur, C.furSh, 4, -5) + stroke(nearArm);
    out += limbFlame(nearElbow, nearWrist, 0.34, 48, 32, 3, 6, 2.6, 3 * p.tuft);
    out += glove(`translate(${n(nearWrist.x)},${n(nearWrist.y)}) rotate(${n(-160 + 2 * p.pump)}) scale(1.22)`, {});

    const sil = nid('sil');
    const filt = `<filter id="${sil}" x="-10%" y="-10%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="dilate" radius="${o.outline || 2.2}" result="d"/>` +
      `<feFlood flood-color="${OL}"/><feComposite in2="d" operator="in" result="o"/><feMerge><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
    const vb = o.viewBox || `0 0 ${VIEW.w} ${VIEW.h}`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${o.width || VIEW.w}" height="${o.height || VIEW.h}">` +
      `<defs>${filt}</defs><g transform="${o.flip ? `translate(${VIEW.w},0) scale(-1,1) ` : ''}translate(${o.dx === undefined ? -6 : o.dx},${o.dy === undefined ? 56 : o.dy})">${shadow}<g filter="url(#${sil})">${out}</g></g></svg>`;
  }

  const FPS = 24, FRAMES = 48;
  const api = { render, pose, VIEW, GROUND, FPS, FRAMES, COLORS: C };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SamIdle = api;
})(typeof window !== 'undefined' ? window : globalThis);
