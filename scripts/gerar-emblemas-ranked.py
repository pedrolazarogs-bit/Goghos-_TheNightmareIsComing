# Gera os 7 emblemas do Ranked do GOGHOS em SVG (contorno preto, sombra chapada, brilhos diagonais, losango da Dalycoin).
import math,sys,os
OUT=sys.argv[1]
K='#000'  # tinta
def pts(p):return ' '.join(f'{x:.1f},{y:.1f}' for x,y in p)
def poly(p,fill,sw=12,extra=''):return f'<polygon points="{pts(p)}" fill="{fill}" stroke="{K}" stroke-width="{sw}" stroke-linejoin="round" {extra}/>'
def polyn(p,fill,extra=''):return f'<polygon points="{pts(p)}" fill="{fill}" {extra}/>'
def rot(p,a,c=(256,256)):
    a=math.radians(a);ca,sa=math.cos(a),math.sin(a);return [(c[0]+(x-c[0])*ca-(y-c[1])*sa,c[1]+(x-c[0])*sa+(y-c[1])*ca) for x,y in p]
def tr(p,dx,dy,s=1,c=(0,0)):return [(c[0]+(x-c[0])*s+dx,c[1]+(y-c[1])*s+dy) for x,y in p]
def mirror(p,cx=256):return [(2*cx-x,y) for x,y in p]
def head(glow=None):
    g=''
    if glow:
        g=f'<radialGradient id="glow"><stop offset="0" stop-color="{glow}" stop-opacity=".85"/><stop offset=".45" stop-color="{glow}" stop-opacity=".35"/><stop offset="1" stop-color="{glow}" stop-opacity="0"/></radialGradient>'
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">'
     '<defs><filter id="sombra" x="-10%" y="-10%" width="130%" height="130%"><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"/><feOffset dx="9" dy="13"/></filter>'+g+'</defs>'
     +(f'<circle cx="256" cy="256" r="250" fill="url(#glow)"/>' if glow else ''))
def wrap(body,glow=None,extra_top=''):
    return head(glow)+'<g id="b">'+body+'</g>'+extra_top+'</svg>'
def final(body,glow=None,front='',escala=1):
    # sombra chapada atrás (a mesma silhueta em preto, deslocada) + o desenho
    t=f' transform="translate(256 256) scale({escala}) translate(-256 -256)"' if escala!=1 else ''
    return head(glow)+f'<g{t}><g filter="url(#sombra)">{body}</g><g>{body}</g>{front}</g></svg>'
def glints(clip_id,shape_svg,strips,op=.42):
    s=f'<clipPath id="{clip_id}">{shape_svg}</clipPath><g clip-path="url(#{clip_id})" opacity="{op}">'
    for (x,w) in strips:
        s+=polyn([(x,40),(x+w,40),(x+w-260,520),(x-260,520)],'#fff')
    return s+'</g>'
def gem(cx,cy,s,c1,c2,c3,hi,sw=10,ang=0):
    # o losango da Dalycoin: inclinado, ponta longa para baixo
    T,R,B,L=(cx+20*s,cy-80*s),(cx+46*s,cy-18*s),(cx-28*s,cy+86*s),(cx-36*s,cy-2*s)
    P=[T,R,B,L];
    if ang:P=rot(P,ang,(cx,cy));T,R,B,L=P
    o=poly(P,c1,sw)
    o+=polyn([T,R,B],c2)                       # face da direita, mais escura
    m=((T[0]+B[0])/2,(T[1]+B[1])/2)
    o+=polyn([T,L,(L[0]*.4+m[0]*.6,L[1]*.4+m[1]*.6)],hi,'opacity=".9"')  # brilho de cima
    o+=polyn([B,(B[0]*.7+R[0]*.3,B[1]*.7+R[1]*.3),(B[0]*.75+T[0]*.25,B[1]*.75+T[1]*.25)],c3)  # fundo escuro
    o+=f'<polygon points="{pts(P)}" fill="none" stroke="{K}" stroke-width="{sw}" stroke-linejoin="round"/>'
    o+=f'<line x1="{T[0]:.1f}" y1="{T[1]:.1f}" x2="{B[0]:.1f}" y2="{B[1]:.1f}" stroke="{K}" stroke-width="{sw*.45:.1f}" stroke-linecap="round"/>'
    return o
def coin(face,shade,rim,rimd,r=158,cy=246,depth=24,ticks=True,id='c'):
    o=f'<circle cx="256" cy="{cy+depth}" r="{r}" fill="{rim}" stroke="{K}" stroke-width="14"/>'
    # marquinhas na borda (como a Dalycoin)
    if ticks:
        for a in range(200,341,14):
            ar=math.radians(a);x=256+math.cos(ar)*(r-6);y=cy+depth-math.sin(ar)*(r-6)*-1
            x1=256+math.cos(math.radians(a))*(r-4);y1=cy+depth+math.sin(math.radians(a))*-(r-4)
    for a in range(20,161,16):
        ar=math.radians(a);x=256+math.cos(ar)*(r-2);y=cy+math.sin(ar)*(r-2)+depth*.55
        o+=f'<line x1="{x:.1f}" y1="{y:.1f}" x2="{x:.1f}" y2="{y+depth*.55:.1f}" stroke="{rimd}" stroke-width="5" stroke-linecap="round"/>'
    o+=f'<circle cx="256" cy="{cy}" r="{r}" fill="{face}" stroke="{K}" stroke-width="14"/>'
    # sombra de cel na face (meia-lua de baixo à direita)
    o+=f'<clipPath id="{id}f"><circle cx="256" cy="{cy}" r="{r-7}"/></clipPath>'
    o+=f'<g clip-path="url(#{id}f)"><circle cx="{256-38}" cy="{cy-44}" r="{r+6}" fill="none" stroke="{shade}" stroke-width="52"/></g>'
    return o
def stars(n,cx,cy,s=1,fill='#ffe27a'):
    o=''
    gap=58*s;x0=cx-gap*(n-1)/2
    for i in range(n):
        x=x0+i*gap;p=[]
        for k in range(10):
            rr=(26 if k%2==0 else 11)*s;a=math.radians(-90+k*36)
            p.append((x+math.cos(a)*rr,cy+math.sin(a)*rr))
        o+=poly(p,fill,7)
    return o
def sparkle(x,y,r,c='#fff'):
    p=[(x,y-r),(x+r*.22,y-r*.22),(x+r,y),(x+r*.22,y+r*.22),(x,y+r),(x-r*.22,y+r*.22),(x-r,y),(x-r*.22,y-r*.22)]
    return polyn(p,c)

def madeira():
    face,shade,rim,rimd='#d99a5b','#b8763c','#8a5229','#5e3417'
    o=coin(face,shade,rim,rimd,id='md')
    # veios da madeira
    o+='<clipPath id="mdv"><circle cx="256" cy="246" r="150"/></clipPath><g clip-path="url(#mdv)" fill="none" stroke="#9a5f2c" stroke-width="6" stroke-linecap="round">'
    for i,y in enumerate([130,175,300,345,385]):
        o+=f'<path d="M80 {y} C 160 {y-30+i*6}, 240 {y+26}, 330 {y-8} S 430 {y+18}, 470 {y-6}"/>'
    o+='<ellipse cx="350" cy="320" rx="20" ry="11" stroke-width="5"/><ellipse cx="350" cy="320" rx="8" ry="4" stroke-width="4"/></g>'
    # anel entalhado
    o+='<circle cx="256" cy="246" r="118" fill="none" stroke="#7a4520" stroke-width="9"/><circle cx="256" cy="246" r="108" fill="none" stroke="#efb878" stroke-width="4" opacity=".7"/>'
    o+=gem(256,250,1.22,'#6d3a16','#4f280e','#2f1606','#a8662f')
    # rachadura
    o+=f'<polyline points="150,150 172,176 160,196 182,214" fill="none" stroke="{K}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>'
    o+=glints('mdg','<circle cx="256" cy="246" r="150"/>',[(300,26),(352,12)],.28)
    return final(o)
def ferro():
    face,shade,rim,rimd='#a7b0bf','#7f899b','#535b6b','#2e3440'
    o=coin(face,shade,rim,rimd,id='fe')
    o+='<circle cx="256" cy="246" r="116" fill="#8e98aa" stroke="#000" stroke-width="9"/>'
    o+='<clipPath id="fei"><circle cx="256" cy="246" r="110"/></clipPath><g clip-path="url(#fei)"><circle cx="230" cy="214" r="124" fill="none" stroke="#6f7a8d" stroke-width="36"/></g>'
    for k in range(8):
        a=math.radians(22.5+k*45);x=256+math.cos(a)*137;y=246+math.sin(a)*137
        o+=f'<circle cx="{x:.1f}" cy="{y:.1f}" r="11" fill="#d2d8e2" stroke="#000" stroke-width="6"/><circle cx="{x-3:.1f}" cy="{y-3:.1f}" r="3.5" fill="#fff"/>'
    o+=gem(256,250,1.18,'#b5463f','#83292d','#4a1418','#e8857a')
    o+='<g stroke="#5c6576" stroke-width="4" stroke-linecap="round"><line x1="180" y1="300" x2="214" y2="286"/><line x1="320" y1="182" x2="342" y2="168"/><line x1="300" y1="320" x2="330" y2="314"/></g>'
    o+=glints('feg','<circle cx="256" cy="246" r="150"/>',[(290,30),(344,14)],.38)
    return final(o)
def prata():
    face,shade,rim,rimd='#e6ecf4','#aab6ca','#7b88a0','#4c566b'
    # crista de cima (duas pontas, como um escudo)
    crest=[(256,40),(300,88),(360,60),(352,122),(160,122),(152,60),(212,88)]
    o=poly(crest,'#c9d3e2',12)+polyn([(256,58),(286,96),(226,96)],'#fff','opacity=".8"')
    o+=coin(face,shade,rim,rimd,r=150,cy=262,id='pr')
    o+='<circle cx="256" cy="262" r="112" fill="none" stroke="#8f9cb3" stroke-width="9"/>'
    # cravos de prata em losango em volta do anel
    for k in range(8):
        an=math.radians(k*45);x=256+math.cos(an)*128;y=262+math.sin(an)*128
        o+=poly([(x,y-11),(x+8,y),(x,y+11),(x-8,y)],'#ffffff',5)
    o+=gem(256,264,1.16,'#bfeaff','#7fc4ee','#3f86c0','#ffffff')
    o+=glints('prg','<circle cx="256" cy="262" r="142"/>',[(300,30),(350,14)],.5)
    return final(o,glow='#dfe8ff',front=sparkle(372,150,16)+sparkle(140,330,10))
def ouro():
    face,shade,rim,rimd='#ffe680','#f4b83c','#e5862c','#a84f17'
    crown=[(256,22),(292,92),(350,46),(356,124),(156,124),(162,46),(220,92)]
    o=poly(crown,'#ffd84a',12)+polyn([(256,44),(282,98),(230,98)],'#fff7c4','opacity=".9"')
    o+=f'<circle cx="256" cy="66" r="12" fill="#cc575a" stroke="{K}" stroke-width="6"/>'
    o+=coin(face,shade,rim,rimd,r=152,cy=266,id='ou')
    o+='<circle cx="256" cy="266" r="114" fill="none" stroke="#d68a22" stroke-width="9"/><circle cx="256" cy="266" r="104" fill="none" stroke="#fff6c2" stroke-width="4"/>'
    o+=gem(256,268,1.18,'#cc575a','#b22e4a','#6e1530','#ff9b8f')
    o+=glints('oug','<circle cx="256" cy="266" r="144"/>',[(296,32),(350,14)],.55)
    return final(o,glow='#ffcf4a',front=sparkle(384,170,18)+sparkle(126,312,12)+sparkle(330,110,9))
def rubi():
    c=(256,262)
    outer=rot([(256,40),(456,262),(256,486),(56,262)],-6,c)
    inner=rot([(256,96),(400,262),(256,430),(112,262)],-6,c)
    # espinhos de rubi saindo por cima (como chifres)
    spikeL=rot([(150,170),(98,58),(196,128)],-6,c);spikeR=mirror(spikeL,256+6)
    o=poly(spikeL,'#ff4d6d',10)+polyn(tr(spikeL,0,0),'#ff4d6d')+polyn([spikeL[0],spikeL[1],((spikeL[0][0]+spikeL[2][0])/2,(spikeL[0][1]+spikeL[2][1])/2)],'#b3123f')
    o+=poly(spikeR,'#ff4d6d',10)+polyn([spikeR[1],spikeR[2],((spikeR[0][0]+spikeR[2][0])/2,(spikeR[0][1]+spikeR[2][1])/2)],'#ffb0bf')
    o+=poly(outer,'#ffd84a',14)
    # sombra de cel na moldura
    o+=polyn([outer[1],outer[2],inner[2],inner[1]],'#e0902a')+polyn([outer[2],outer[3],inner[3],inner[2]],'#f0b53a')
    o+=polyn([outer[0],outer[3],inner[3],inner[0]],'#fff3b0')
    o+=f'<polygon points="{pts(outer)}" fill="none" stroke="{K}" stroke-width="14" stroke-linejoin="round"/>'
    # rubi lapidado
    o+=poly(inner,'#ff3d63',11)
    t=rot([(256,150),(352,262),(256,374),(160,262)],-6,c)   # mesa
    for i in range(4):
        a,b=inner[i],inner[(i+1)%4];ta,tb=t[i],t[(i+1)%4]
        col=['#ff7b93','#c0143f','#8e0d33','#ff5574'][i]
        o+=polyn([a,b,tb,ta],col)
    o+=polyn(t,'#ff2d55')+polyn([t[0],t[3],((t[0][0]+t[2][0])/2,(t[0][1]+t[2][1])/2)],'#ff9fb2','opacity=".85"')
    o+=f'<polygon points="{pts(inner)}" fill="none" stroke="{K}" stroke-width="11" stroke-linejoin="round"/>'
    o+=f'<polygon points="{pts(t)}" fill="none" stroke="{K}" stroke-width="6" stroke-linejoin="round"/>'
    for i in range(4):o+=f'<line x1="{inner[i][0]:.1f}" y1="{inner[i][1]:.1f}" x2="{t[i][0]:.1f}" y2="{t[i][1]:.1f}" stroke="{K}" stroke-width="5"/>'
    # rebites de ouro nas pontas
    for p in outer:
        q=(p[0]*.86+c[0]*.14,p[1]*.86+c[1]*.14)
        o+=f'<circle cx="{q[0]:.1f}" cy="{q[1]:.1f}" r="10" fill="#cc575a" stroke="{K}" stroke-width="5"/>'
    o+=glints('rug',f'<polygon points="{pts(inner)}"/>',[(300,24),(344,10)],.45)
    return final(o,glow='#ff3d63',front=sparkle(392,150,18)+sparkle(118,370,12))
def asa(lado,penas,cores,base_y=250,escala=1.0,x0=150):
    # asa angulosa: lâminas pontudas em leque (ângulo, comprimento, largura), da de baixo para a de cima
    o=''
    for i,(dy,ang,ln,w) in enumerate(penas):
        a=math.radians(ang);d=(-math.cos(a),-math.sin(a));n=(-d[1],d[0])
        r0=(x0,base_y+dy);tip=(r0[0]+d[0]*ln*escala,r0[1]+d[1]*ln*escala)
        A=(r0[0]+n[0]*w/2,r0[1]+n[1]*w/2);C=(r0[0]-n[0]*w/2+18,r0[1]-n[1]*w/2)
        D=(r0[0]+d[0]*ln*.66-n[0]*w*.32,r0[1]+d[1]*ln*.66-n[1]*w*.32)
        p=[A,tip,D,C]
        if lado>0:p=mirror(p)
        col=cores[i%len(cores)]
        o+=poly(p,col,10)
        hi=[p[0],p[1],((p[0][0]+p[3][0])/2,(p[0][1]+p[3][1])/2)]
        o+=polyn(hi,'#fff','opacity=".35"')
        o+=f'<polygon points="{pts(p)}" fill="none" stroke="{K}" stroke-width="10" stroke-linejoin="round"/>'
    return o
def daly1():
    # asas por trás
    penas=[(62,-16,112,78),(26,8,142,84),(-10,30,162,88),(-46,52,160,84)]
    cores=['#ef8361','#f4b83c','#ffd84a','#fff0a6']
    o=asa(-1,penas,cores,x0=150)+asa(1,penas,cores,x0=150)
    c=(256,250)
    hexo=[(256+math.cos(math.radians(-90+k*60))*168,250+math.sin(math.radians(-90+k*60))*168) for k in range(6)]
    hexi=[(256+math.cos(math.radians(-90+k*60))*118,250+math.sin(math.radians(-90+k*60))*118) for k in range(6)]
    crest=[(256,30),(286,84),(256,70),(226,84)]
    o+=poly(crest,'#ff5fa8',9)
    o+=poly(hexo,'#ffd84a',14)
    for i,col in enumerate(['#fff3b0','#ffe27a','#e0902a','#d27a22','#f0b53a','#fff0a6']):
        o+=polyn([hexo[i],hexo[(i+1)%6],hexi[(i+1)%6],hexi[i]],col)
    o+=f'<polygon points="{pts(hexo)}" fill="none" stroke="{K}" stroke-width="14" stroke-linejoin="round"/>'
    o+=poly(hexi,'#2a0f45',11)
    o+=f'<clipPath id="d1i"><polygon points="{pts(hexi)}"/></clipPath><g clip-path="url(#d1i)"><circle cx="256" cy="250" r="96" fill="#4a1a78"/><circle cx="256" cy="250" r="60" fill="#6a2aa8" opacity=".8"/></g>'
    o+=gem(258,252,1.12,'#c35cff','#8a2be2','#4b0f80','#f2c4ff',sw=11)
    # olhos do troféu, discretos, gravados na moldura
    for side in (-1,1):
        e=[(256+side*150,212),(256+side*124,240),(256+side*150,232)]
        o+=polyn(e,'#000')
    o+=glints('d1g',f'<polygon points="{pts(hexo)}"/>',[(300,22),(340,10)],.35)
    # placa com 1 estrela
    plate=[(176,384),(336,384),(316,438),(196,438)]
    o+=poly(plate,'#8a2be2',11)+polyn([(176,384),(336,384),(330,400),(182,400)],'#b46cff')
    o+=f'<polygon points="{pts(plate)}" fill="none" stroke="{K}" stroke-width="11" stroke-linejoin="round"/>'
    o+=stars(1,256,410,.95)
    return final(o,glow='#b14cff',front=sparkle(400,120,20)+sparkle(110,360,13)+sparkle(330,64,10,'#ffd6f0'),escala=.84)
def daly2():
    penas=[(80,-24,120,76),(46,-2,156,82),(12,20,184,88),(-22,42,196,88),(-56,64,184,82)]
    cores=['#9ac8ff','#d6b3ff','#ff9ad5','#ffd6f0','#ffffff']
    o=asa(-1,penas,cores,x0=150)+asa(1,penas,cores,x0=150)
    # estrela de 8 pontas (moldura)
    st=[]
    for k in range(16):
        rr=190 if k%2==0 else 124;a=math.radians(-90+k*22.5)
        st.append((256+math.cos(a)*rr,252+math.sin(a)*rr))
    o+=poly(st,'#ffd84a',14)
    for k in range(16):
        a,b=st[k],st[(k+1)%16]
        col='#fff3b0' if k in (0,1,2,3,12,13,14,15) else ('#e0902a' if k in (5,6,7,8) else '#f0b53a')
        o+=polyn([a,b,(256,252)],col)
    o+=f'<polygon points="{pts(st)}" fill="none" stroke="{K}" stroke-width="14" stroke-linejoin="round"/>'
    # coroa
    crown=[(256,12),(286,64),(330,30),(328,96),(184,96),(182,30),(226,64)]
    o+=poly(crown,'#ffd84a',11)+polyn([(256,32),(276,70),(236,70)],'#fff7c4')
    o+=f'<polygon points="{pts(crown)}" fill="none" stroke="{K}" stroke-width="11" stroke-linejoin="round"/>'
    for x,y in [(256,78),(206,80),(306,80)]:o+=f'<circle cx="{x}" cy="{y}" r="9" fill="#ff5fa8" stroke="{K}" stroke-width="5"/>'
    # miolo: octógono com gema prismática (as cores do arco-íris do jogo)
    octo=[(256+math.cos(math.radians(-90+22.5+k*45))*112,252+math.sin(math.radians(-90+22.5+k*45))*112) for k in range(8)]
    o+=poly(octo,'#1b0b33',11)
    o+='<radialGradient id="pr2"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e9d8ff"/><stop offset="1" stop-color="#9ac8ff"/></radialGradient>'
    o+=f'<clipPath id="d2i"><polygon points="{pts(octo)}"/></clipPath><g clip-path="url(#d2i)"><circle cx="256" cy="252" r="104" fill="#3a1670"/></g>'
    # gema prismática: o losango da Dalycoin em facetas de arco-íris
    s=1.2;cx,cy=258,254
    T,R,B,L=(cx+20*s,cy-80*s),(cx+46*s,cy-18*s),(cx-28*s,cy+86*s),(cx-36*s,cy-2*s);M=(cx+2,cy+4)
    o+=poly([T,R,B,L],'url(#pr2)',11)
    for a,b,col in [(T,R,'#ffd6f0'),(R,B,'#9ac8ff'),(B,L,'#d6b3ff'),(L,T,'#ffffff')]:
        o+=polyn([a,b,M],col,'opacity=".85"')
    o+=polyn([T,L,((L[0]+M[0])/2,(L[1]+M[1])/2)],'#fff')
    o+=f'<polygon points="{pts([T,R,B,L])}" fill="none" stroke="{K}" stroke-width="11" stroke-linejoin="round"/>'
    for p in (T,R,B,L):o+=f'<line x1="{p[0]:.1f}" y1="{p[1]:.1f}" x2="{M[0]:.1f}" y2="{M[1]:.1f}" stroke="{K}" stroke-width="4"/>'
    # gemas rosa nas pontas laterais
    for k in (4,12):
        x,y=st[k];x=x*.9+256*.1;y=y*.9+252*.1
        o+=poly([(x,y-16),(x+12,y),(x,y+16),(x-12,y)],'#ff5fa8',6)
    o+=glints('d2g',f'<polygon points="{pts(st)}"/>',[(300,22),(338,10)],.32)
    # placa com 2 estrelas
    plate=[(160,392),(352,392),(330,450),(182,450)]
    o+=poly(plate,'#ff5fa8',11)+polyn([(160,392),(352,392),(346,409),(166,409)],'#ffa6d6')
    o+=f'<polygon points="{pts(plate)}" fill="none" stroke="{K}" stroke-width="11" stroke-linejoin="round"/>'
    o+=stars(2,256,420,.95)
    front=sparkle(420,110,24)+sparkle(92,150,14)+sparkle(404,380,12)+sparkle(120,400,16,'#ffd6f0')+sparkle(256,250,0)
    return final(o,glow='#ff8ad8',front=front,escala=.82)
for nome,fn in [('madeira',madeira),('ferro',ferro),('prata',prata),('ouro',ouro),('rubi',rubi),('daly-master-1',daly1),('daly-master-2',daly2)]:
    open(os.path.join(OUT,nome+'.svg'),'w').write(fn())
print('ok')
