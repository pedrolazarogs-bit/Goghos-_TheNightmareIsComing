#!/usr/bin/env node
/*
 * Exporta o idle do Sam (js/sprites/sam_idle.js) em arquivos prontos para usar:
 *   assets/sam-idle/sam_idle_sheet.png                 sprite sheet 8 × 6 no tamanho original
 *   assets/sam-idle/sam_idle_sheet_half.png            a mesma folha com metade do tamanho
 *   assets/sam-idle/sam_idle_sheet.json                tamanho dos quadros, ordem, fps e pivô dos pés
 *   assets/sam-idle/sam_idle.webp | .gif               prévias animadas em loop, fundo transparente (exigem ffmpeg)
 *   assets/sam-idle/frames/sam_idle_00.png … 47.png    quadros soltos, somente com --quadros
 *
 * Uso: node scripts/export-sam-idle.js [escala=1] [--quadros] [--direita]
 * --direita gera os mesmos arquivos olhando para a direita, com o sufixo _direita
 * (o desenho é espelhado no vetor, então o "SAM" da luva continua legível).
 * Requer Playwright com Chromium. Sem ffmpeg, só as prévias animadas deixam de ser geradas.
 * Com Python + Pillow instalados, os PNGs são recomprimidos sem perda.
 */
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'assets', 'sam-idle');
const keepFrames = process.argv.includes('--quadros');
const right = process.argv.includes('--direita');
const sfx = right ? '_direita' : '';
const SamIdle = require(path.join(root, 'js', 'sprites', 'sam_idle.js'));

const COLS = 8;
const PAD = 6;

(async () => {
  const scale = Number(process.argv.slice(2).find((a) => !a.startsWith('--')) || 1);
  const N = SamIdle.FRAMES;
  const { w: VW, h: VH } = SamIdle.VIEW;
  fs.mkdirSync(outDir, { recursive: true });

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: scale });
  // página temporária em file:// para o Chromium aceitar a fonte e o script locais
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'sam-idle-'));
  const url = (rel) => 'file://' + path.join(root, rel);
  fs.writeFileSync(path.join(tmp, 'export.html'), `<!doctype html><html><head><meta charset="utf-8">
    <style>@font-face{font-family:'German Beauty';src:url('${url('assets/intro-v036/german_beauty.ttf')}')}
    html,body{margin:0;background:transparent}</style>
    <script src="${url('js/sprites/sam_idle.js')}"></script></head><body><div id="w"></div>
    <span style="font-family:'German Beauty';position:absolute;left:-99px">SAM</span></body></html>`);
  await page.goto('file://' + path.join(tmp, 'export.html'));
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => document.fonts.load("17px 'German Beauty'"));

  const shots = [];
  for (let i = 0; i < N; i++) {
    await page.evaluate(([t, flip]) => { document.getElementById('w').innerHTML = window.SamIdle.render(t, { id: 'q_', flip }); }, [i / N, right]);
    const buf = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: VW, height: VH } });
    shots.push(buf.toString('base64'));
  }

  // recorte comum a todos os quadros (o personagem não "pula" dentro da folha) e montagem
  const result = await page.evaluate(async ({ shots, COLS, PAD }) => {
    const load = (b64) => new Promise((ok, err) => { const im = new Image(); im.onload = () => ok(im); im.onerror = err; im.src = 'data:image/png;base64,' + b64; });
    const ims = await Promise.all(shots.map(load));
    const W = ims[0].width, H = ims[0].height;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const cx = cv.getContext('2d');
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (const im of ims) {
      cx.clearRect(0, 0, W, H); cx.drawImage(im, 0, 0);
      const a = cx.getImageData(0, 0, W, H).data;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (a[(y * W + x) * 4 + 3] > 2) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
    }
    x0 = Math.max(0, x0 - PAD); y0 = Math.max(0, y0 - PAD); x1 = Math.min(W - 1, x1 + PAD); y1 = Math.min(H - 1, y1 + PAD);
    const fw = x1 - x0 + 1, fh = y1 - y0 + 1;
    const rows = Math.ceil(ims.length / COLS);
    const frames = [];
    const sheet = document.createElement('canvas'); sheet.width = fw * COLS; sheet.height = fh * rows;
    const sx = sheet.getContext('2d');
    const one = document.createElement('canvas'); one.width = fw; one.height = fh;
    const ox = one.getContext('2d');
    ims.forEach((im, i) => {
      ox.clearRect(0, 0, fw, fh); ox.drawImage(im, x0, y0, fw, fh, 0, 0, fw, fh);
      frames.push(one.toDataURL('image/png').split(',')[1]);
      sx.drawImage(one, (i % COLS) * fw, Math.floor(i / COLS) * fh);
    });
    const half = document.createElement('canvas');
    half.width = Math.round(sheet.width / 2); half.height = Math.round(sheet.height / 2);
    const hx = half.getContext('2d'); hx.imageSmoothingQuality = 'high';
    hx.drawImage(sheet, 0, 0, half.width, half.height);
    return { x0, y0, fw, fh, rows, frames, sheet: sheet.toDataURL('image/png').split(',')[1], half: half.toDataURL('image/png').split(',')[1] };
  }, { shots, COLS, PAD });
  await browser.close();
  const framesDir = keepFrames ? path.join(outDir, 'frames' + sfx) : path.join(tmp, 'frames');
  fs.rmSync(framesDir, { recursive: true, force: true });
  fs.mkdirSync(framesDir, { recursive: true });

  result.frames.forEach((b64, i) => fs.writeFileSync(path.join(framesDir, `sam_idle_${String(i).padStart(2, '0')}.png`), Buffer.from(b64, 'base64')));
  fs.writeFileSync(path.join(outDir, `sam_idle_sheet${sfx}.png`), Buffer.from(result.sheet, 'base64'));
  fs.writeFileSync(path.join(outDir, `sam_idle_sheet${sfx}_half.png`), Buffer.from(result.half, 'base64'));

  // pivô: centro da sombra no chão, onde os pés pousam (mesma posição em todos os quadros)
  const groundX = (right ? SamIdle.VIEW.w - (296 - 6) : 296 - 6) * scale - result.x0;
  const groundY = (SamIdle.GROUND + 56) * scale - result.y0;
  const meta = {
    name: 'Sam — idle',
    image: `sam_idle_sheet${sfx}.png`,
    imageHalf: `sam_idle_sheet${sfx}_half.png`,
    frameWidth: result.fw,
    frameHeight: result.fh,
    columns: COLS,
    rows: result.rows,
    frames: N,
    fps: SamIdle.FPS,
    loop: true,
    durationMs: Math.round((N / SamIdle.FPS) * 1000),
    facing: right ? 'right' : 'left',
    pivot: { x: Math.round(groundX), y: Math.round(groundY), note: 'centro dos pés no chão, em pixels do quadro' },
    order: 'da esquerda para a direita, de cima para baixo',
    source: 'js/sprites/sam_idle.js',
  };
  fs.writeFileSync(path.join(outDir, `sam_idle_sheet${sfx}.json`), JSON.stringify(meta, null, 2) + '\n');

  // prévias animadas
  const pattern = path.join(framesDir, 'sam_idle_%02d.png');
  const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
  try {
    ff(['-framerate', String(SamIdle.FPS), '-i', pattern, '-c:v', 'libwebp_anim', '-lossless', '0', '-quality', '92', '-loop', '0', path.join(outDir, `sam_idle${sfx}.webp`)]);
    ff(['-framerate', String(SamIdle.FPS), '-i', pattern, '-filter_complex',
      '[0:v]split[a][b];[a]palettegen=reserve_transparent=1:stats_mode=full[p];[b][p]paletteuse=dither=none:alpha_threshold=96',
      '-loop', '0', path.join(outDir, `sam_idle${sfx}.gif`)]);
  } catch (e) {
    console.warn('ffmpeg indisponível ou com erro: as prévias animadas não foram geradas.');
  }
  const pngs = [`sam_idle_sheet${sfx}.png`, `sam_idle_sheet${sfx}_half.png`].map((f) => path.join(outDir, f));
  if (keepFrames) fs.readdirSync(framesDir).forEach((f) => pngs.push(path.join(framesDir, f)));
  try {
    execFileSync('python3', ['-c', 'import sys\nfrom PIL import Image\nfor f in sys.argv[1:]:\n    Image.open(f).save(f, optimize=True)', ...pngs], { stdio: 'inherit' });
  } catch (e) {
    console.warn('Pillow indisponível: PNGs mantidos com a compressão do navegador.');
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`Sam idle${right ? ' (olhando para a direita)' : ''}: ${N} quadros de ${result.fw}×${result.fh} px, folha ${COLS}×${result.rows}, ${SamIdle.FPS} fps → ${path.relative(root, outDir)}`);
})().catch((e) => { console.error(e); process.exit(1); });
