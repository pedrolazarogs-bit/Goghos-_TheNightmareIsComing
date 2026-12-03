"""Geometria das filas da arena (v0.73.0) para css/arena-perspectiva.css.

Modelo: as duas filas estão no mesmo chão, com um horizonte comum (topo do piso quadriculado). Cada fila converge
para um ponto de fuga nesse horizonte e as cartas ficam igualmente espaçadas no chão, então a escala segue
1/(1+i·K) e o topo e a base das molduras de cada fila caem em retas. A razão (base − horizonte) / altura é a mesma
nas duas equipes: a vermelha, menor, fica proporcionalmente mais perto do horizonte.

Uso: python3 scripts/perspectiva-filas.py            → imprime o CSS
     python3 scripts/perspectiva-filas.py --gravar   → substitui as linhas de geometria no CSS
"""
import re,sys
from pathlib import Path

HORIZONTE=485.0
K=(1/0.6-1)/3                      # a carta mais ao fundo tem 60% da altura da carta da frente
MOLDURA=dict(top=.1344,h=.7945)    # moldura dentro do botão (GoghosCardShape.FRAME); o botão tem proporção 0,6
# Carta da frente: centro x, base e altura da moldura; x3: centro da carta mais ao fundo (define o ponto de fuga).
AZUL=dict(x=135,base=660,altura=300,x3=455)
VERMELHA=dict(x=1194,altura=245,x3=925)

def fila(t):
    s3=1/(1+3*K);fuga=(t['x3']-t['x']*s3)/(1-s3)
    cartas=[]
    for i in range(5):                 # v0.88.0: a 5ª posição é a do deus primordial invocado (continua a fila)
        s=1/(1+i*K);cx=fuga+(t['x']-fuga)*s;base=HORIZONTE+(t['base']-HORIZONTE)*s;h=t['altura']*s
        H=h/MOLDURA['h'];W=.6*H
        cartas.append((i,cx-W/2,base-h-MOLDURA['top']*H,W,H))
    return cartas
def css(equipe,cartas):
    base=cartas[:4]                    # a caixa da equipe segue as 4 cartas da escalação; o deus fica no fundo da fila
    L=min(c[1] for c in base);T=min(c[2] for c in base)
    R=max(c[1]+c[3] for c in base);B=max(c[2]+c[4] for c in base)
    linhas=[f".single-player-arena .team.{equipe}{{left:{L:.1f}px;top:{T:.1f}px;width:{R-L:.1f}px;height:{B-T:.1f}px}}"]
    for i,x,y,W,H in cartas:
        linhas.append(f".single-player-arena .team.{equipe} .combat-card[data-depth=\"{i}\"]{{left:{x-L:.1f}px;top:{y-T:.1f}px;width:{W:.1f}px;height:{H:.1f}px;z-index:{14-i}}}")
    return linhas

VERMELHA['base']=HORIZONTE+(AZUL['base']-HORIZONTE)/AZUL['altura']*VERMELHA['altura']
novas=css('blue',fila(AZUL))+css('red',fila(VERMELHA))
if '--gravar' not in sys.argv:print('\n'.join(novas));sys.exit()
arquivo=Path(__file__).resolve().parents[1]/'css/arena-perspectiva.css';linhas=arquivo.read_text().split('\n')
pos=[i for i,l in enumerate(linhas) if re.match(r'\.single-player-arena \.team\.(blue|red)(\{| \.combat-card\[data-depth)',l)]
assert pos==list(range(pos[0],pos[0]+len(pos))) and len(pos) in (10,12),pos
linhas[pos[0]:pos[0]+len(pos)]=novas;arquivo.write_text('\n'.join(linhas));print(arquivo)
