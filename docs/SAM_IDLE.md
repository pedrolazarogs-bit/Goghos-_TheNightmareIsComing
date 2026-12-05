# Sam — idle animado (estilo RPG)

Prévia: abra **sam-idle.html**. O Sam aparece de corpo inteiro na guarda de boxeador, com fundo transparente.

## Personagem

O corpo inteiro foi completado a partir do retrato enviado, da carta (`assets/characters-v047/Original-Base68_20261023101502.png`) e da ficha (`assets/arena/character-sheets/sam.webp`). Os traços das artes foram mantidos:

- cabelo azul em cúpula, com a franja sobre o olho de perto e a mecha branca no topo;
- orelhas longas: uma erguida com o interior rosa e a outra para trás, ambas com tufos na base;
- olhos em amêndoa sem pupila, nariz rosa, tufo cinza da sobrancelha e cacho branco na bochecha;
- pelos cinza-marrom em forma de chama nos punhos, nos tornozelos e nas orelhas, e tufo no peito;
- luvas vermelhas com brilho e **SAM** escrito no punho.

O calção azul, as pernas e as patas são acréscimos, porque não aparecem nas artes. Eles seguem a mesma paleta e o mesmo traço. O Sam olha para a esquerda, como no retrato.

## Animação

O loop tem 48 quadros a 24 fps (2 s) e emenda no começo sem salto. Os pés ficam firmes no chão. O corpo faz dois quiques de boxeador, e os joelhos dobram a cada um. A cabeça e as luvas acompanham com um pequeno atraso. As orelhas, a franja e os tufos balançam por inércia. O peito respira, e o Sam pisca uma vez por ciclo.

## Arquivos

| Arquivo | Conteúdo |
| --- | --- |
| `assets/sam-idle/sam_idle_sheet.png` | sprite sheet 8 × 6, quadros de 455 × 630 px |
| `assets/sam-idle/sam_idle_sheet_half.png` | a mesma folha com metade do tamanho |
| `assets/sam-idle/sam_idle_sheet.json` | tamanho dos quadros, ordem, fps e pivô dos pés |
| `assets/sam-idle/sam_idle.webp` | animação em loop com transparência suave |
| `assets/sam-idle/sam_idle.gif` | animação em loop, com transparência simples e sem a sombra no chão |
| `js/sprites/sam_idle.js` | desenho vetorial ao vivo: `SamIdle.render(t, { flip, shadow })` |

Para gerar tudo de novo, rode `node scripts/export-sam-idle.js`. A opção `--direita` exporta a versão que olha para a direita, com o "SAM" legível. A opção `--quadros` também grava os PNGs soltos. O script precisa do Playwright com Chromium; o ffmpeg é necessário só para o WebP e o GIF.

A animação ainda não foi ligada à arena nem ao menu.
