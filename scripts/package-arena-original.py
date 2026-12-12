"""Package the supplied arena and its original GOGHOS artwork for offline play."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json,re

root=Path(__file__).resolve().parents[1]
version=json.loads((root/'package.json').read_text())['version']
out=root/'downloads'/f'arena-original-v{version}.zip'
files=['laboratorio-chama.html','css/arena.css','css/arena-original.css','css/card_touch.css']
files += [p.relative_to(root).as_posix() for p in sorted((root/'js/arena').glob('*.js'))]
files += ['assets/menu-v036/'+name for name in ['bg.jpg','trophy.webp','star.webp','german_beauty.ttf','logo.webp','menu.mp3']+[f'character-{i}.webp' for i in range(5)]]
files += ['assets/card-touch-v044/'+n+'.png' for n in ['heart','sword','star']]
files += ['assets/scoreboard-v049/scoreboard.png']
files += ['assets/player-panel-v048/'+n+'.png' for n in ['damage','heart','health-bar','panel-base']]
for code,slug in re.findall(r"\['([0-9_]+)','([a-z]+)'",(root/'js/arena/art.js').read_text()):
    files += [f'assets/characters-v047/Original-Base{code}.png',f'assets/turn-order-v050/{slug}.png']
# Preserve the previous touch arena alongside the updated desktop implementation.
files += ['arena-toque.html','assets/arena/penxy.webp','assets/arena/mao-vazia.png',
          'assets/characters-v047/Original-Base68_20261023181416.png','assets/turn-order-v050/penxy.png']
files += [p.relative_to(root).as_posix() for p in sorted((root/'css').glob('penxy-*.css'))]
files += ['css/arena-theme.css','css/selecao.css','css/modos.css','css/arena-perspectiva.css','css/cenario-caverna.css','css/recarregamento.css','js/ui/recarregamento.js']
files += [p.relative_to(root).as_posix() for p in sorted((root/'assets/recarregamento-v065').glob('*'))]
for folder in ['cartas-virgens-v066','icones-v066','cenarios-v066','selecao-v096','selecao-v098','selecao-v099']:
    files += [p.relative_to(root).as_posix() for p in sorted((root/'assets'/folder).rglob('*')) if p.is_file()]
files += [p.relative_to(root).as_posix() for p in sorted((root/'js/selecao').glob('*.js'))]
files += [p.relative_to(root).as_posix() for p in sorted((root/'assets/modos-v089').glob('*.webp'))]   # v0.89.0: tela de modos
files += [p.relative_to(root).as_posix() for p in sorted((root/'css').glob('fx_*.css'))]
files += [p.relative_to(root).as_posix() for p in sorted((root/'js/penxy').glob('*.js'))]
files += [p.relative_to(root).as_posix() for p in sorted((root/'assets/arena/card-faces').glob('*.webp'))]
files += [p.relative_to(root).as_posix() for p in sorted((root/'assets/arena/character-sheets').glob('*.webp'))]
files += ['assets/arena/'+name+'.webp' for name in ('petra','chama','sarck','fonior','stally')]   # v1.4.0: carta nova da Stally
files += [p.relative_to(root).as_posix() for p in sorted((root/'assets/arena/deuses').glob('*.webp'))]+['assets/arena/fragmento.webp']   # v0.88.0: deuses e Fragmento Primordial
files += ['js/lab/'+name+'.js' for name in ['characters','supports','battle']]
files += [p.relative_to(root).as_posix() for p in sorted((root/'assets/supports-v051').glob('*.png'))]
files += ['js/ui/card_values.js','js/config.js','js/ui/presentation_fx.js','js/ui/soundtrack.js']
files += ['assets/arena/music/The_Last_Gambit.mp3','assets/arena/music/Final_Gambit.mp3']
# v0.90.0: tela de estatísticas do fim da partida (Penxy recortado, moeda, troféu e ícones de Tier).
files += ['css/estatisticas.css','js/ui/estatisticas.js']+[p.relative_to(root).as_posix() for p in sorted((root/'assets/estatisticas-v090').glob('*.webp'))]
for folder in ['characters-v047','turn-order-v050']:
    files += [p.relative_to(root).as_posix() for p in sorted((root/'assets'/folder).glob('*.png'))]
# v0.99.13: Ranking local (apelido, bots e Tiers) e Loja de Boosters (coleção de apoios), com a página própria da loja.
files += ['js/ui/placar.js','js/ui/pacotes-modelo.js','js/ui/rank.js','js/ui/loja.js','css/rank.css','css/loja.css','assets/menu-v036/shop.webp']
# v1.0.0: economia central, conta (reset único, coleção e compras) e catálogo de personagens da Loja; moldura dos cosméticos.
files += ['js/ui/economia.js','js/ui/conta.js','js/ui/catalogo.js','assets/menu-v036/frame.webp']
# v1.2.0: emblemas dos 7 ranks do Ranked (Ranking, escolha do modo e fim da série).
files += [p.relative_to(root).as_posix() for p in sorted((root/'assets/ranked-v120').glob('*.svg'))]
files = list(dict.fromkeys(files))
out.parent.mkdir(exist_ok=True)
with ZipFile(out,'w',ZIP_DEFLATED) as z:
    # No ZIP não há menu: o botão Menu da tela de estatísticas some e a comemoração volta para a batalha.
    z.writestr('batalha.html',(root/'arena-batalha.html').read_text().replace('href="arena-batalha.html"','href="batalha.html"').replace('data-menu="index.html?menu=1&amp;volta=1"','data-menu=""'))
    z.writestr('pacotes.html',(root/'pacotes.html').read_text().replace('href="arena-batalha.html"','href="batalha.html"').replace("'arena-batalha.html'","'batalha.html'"))
    z.writestr('vitoria.html',(root/'vitoria.html').read_text().replace("'arena-batalha.html'","'batalha.html'").replace('index.html?menu=1&amp;volta=1','batalha.html').replace('index.html?menu=1&volta=1','batalha.html'))
    for name in files:z.write(root/name,name)
    z.writestr('LEIA-ME.txt','GOGHOS v'+version+'\nExtraia a pasta inteira e abra batalha.html. Escolha Casual (sem banimentos) ou Ranked (1.200 troféus e 7 personagens; só os Líderes banem), escolha o seu personagem e clique em Iniciar batalha.\nNa partida saem só as 3 cartas de apoio do seu deck: cada uma 1 vez por rodada; a Lendária, 1 vez por partida (máx. 1 Lendária no deck). Aqui o deck se monta sozinho com as suas cartas; no jogo completo, troque no DECK.\nA Loja (personagens, Boosters e cosméticos) fica em pacotes.html.\n')
    # Confere se tudo o que as páginas carregam está no pacote.
    names=set(z.namelist())
    for page in ('batalha.html','pacotes.html'):
        for ref in re.findall(r'(?:src|href)="([^"#?]+)',z.read(page).decode()):
            if not re.match(r'(https?:|data:|mailto:)',ref) and ref.endswith(('.js','.css','.webp','.png','.jpg','.mp3','.ttf')):
                assert ref in names, page+': falta '+ref
print(out)

# Standalone download for testing Chama's original controls without the full arena.
with ZipFile(root/'downloads'/f'chama-v{version}.zip','w',ZIP_DEFLATED) as z:
    for name in ('laboratorio-chama.html','js/penxy/chama-fogo.js'):
        z.write(root/name,name)
