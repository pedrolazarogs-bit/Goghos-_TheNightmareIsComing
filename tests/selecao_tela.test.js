// v0.95.0: tela de seleção (banimento e escolha) refeita pela referência nova do autor (v0.97.0: apoio inicial, fonte e rostos;
// v0.98.0: artes inteiras nas vagas; v0.99.0: mais 17 artes inteiras, 26 de 31; v0.99.1: ponto de vista fechado nas artes inteiras).
// Céu com nuvens e chão xadrez pixelado, logo no topo, Líderes nos cantos com a aba LIDER, vagas em V numeradas pela
// ordem de escolha, VS holográfico, a vez em letras claras, 30 s por vez e a grade de faixas com BANNED nos banidos.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const tela=read('js/selecao/tela.js'),css=read('css/selecao.css'),arena=read('arena-batalha.html'),pkg0=read('scripts/package-arena-original.py');

// 30 s por vez, como o relógio da referência.
const S=require('../js/selecao/modelo.js');
assert.equal(S.TURN_MS,30000);
assert(tela.includes('<time id="sel-time">\'+Math.round(turnMs()/1000)+\'s</time>'),'o relógio mostra os segundos da vez');
assert(tela.includes("Math.round(S.TURN_MS/1000)+' s por vez.'"),'a fala de abertura diz o tempo da vez');

// Vagas em V: três por equipe, espelhadas no centro do palco de 1600 px, descendo em direção ao VS.
const V=Function('return '+tela.match(/const V_POS=Object\.freeze\((\{red:[^;]*\})\);/)[1])();
const W=Number(css.match(/\.sel-slot\{position:absolute;width:(\d+)px;height:104px;--S:60px/)[1]);
assert.equal(W,381);
assert.equal(V.red.length,3);assert.equal(V.blue.length,3);
for(let i=0;i<3;i++){
 assert.equal(V.red[i][1],V.blue[i][1],'mesma altura nas duas equipes');
 assert.equal(V.red[i][0],1600-(V.blue[i][0]+W),'vaga '+(i+1)+' espelhada');
 if(i){assert(V.red[i][0]>V.red[i-1][0]&&V.red[i][1]>V.red[i-1][1],'vermelho desce para a direita');
  assert(V.blue[i][0]<V.blue[i-1][0],'azul desce para a esquerda');}
}
// Paralelogramos: no vermelho a base corre para a direita (\), no azul para a esquerda (/).
assert(css.includes('.sel-slot[data-team=red]{--forma:polygon(0 0,calc(100% - var(--S)) 0,100% 100%,var(--S) 100%)'));
assert(css.includes('.sel-slot[data-team=blue]{--forma:polygon(var(--S) 0,100% 0,calc(100% - var(--S)) 100%,0 100%)'));
// A ordem das vagas segue a ordem sorteada de escolha (v0.93.0) e os números são só os dígitos.
assert(tela.includes("const ordem=S.position(st,id,'pick')??'',chip=box.querySelector('.sel-ordem');"));
assert(css.includes('.sel-slot.is-player .sel-ordem{color:var(--sel-gold)}'),'a posição do jogador em dourado');

// Elementos da referência.
for(const s of ['sel-ceu','sel-nuvens','<canvas class="sel-chao"','sel-logo','sel-leader-tag','>LIDER<','RED TEAM','BLUE TEAM','class="sel-vs"','id="sel-title"','id="sel-phase"','id="sel-timer"','sel-grid'])
 assert(tela.includes(s),'tela tem '+s);
assert(tela.includes("'assets/menu-v036/logo.webp'")||tela.includes('assets/menu-v036/logo.webp'),'logo do menu');
assert(tela.includes("'VEZ DE '+t.seat.name.toUpperCase()"),'VEZ DE BOT1, em maiúsculas e sem exclamação');
assert(!/sel-bans|sel-ban-slot/.test(tela)&&!/\.sel-bans|\.sel-ban-slot/.test(css),'sem as áreas de banidos nos cantos');
assert(tela.includes("status.type==='ban'?'BANNED'"),'faixa banida com BANNED');
assert(css.includes("content:'BANIR?'"),'a vaga da vez mostra o alvo do banimento');
assert(tela.includes("box.querySelector('.sel-carimbo').textContent='BANNED'"),'a vaga pisca o banido com BANNED');
// v0.96.0: o VS é a arte enviada pelo autor (as cores giram e um brilho passa por ela).
assert(fs.existsSync(path.join(__dirname,'..','assets/selecao-v096/vs.png')),'arte do VS no projeto');
assert(css.includes(".sel-vs:before{background:url('../assets/selecao-v096/vs.png') center/contain no-repeat;animation:sel-holo 7s linear infinite}"));
assert(css.includes("mask:url('../assets/selecao-v096/vs.png') center/contain no-repeat"),'o brilho só passa sobre as letras');
assert(css.includes('@keyframes sel-holo{to{filter:hue-rotate(360deg)}}')&&css.includes('@keyframes sel-vs-brilho{'));
assert(!css.includes('repeating-linear-gradient(120deg'),'o VS desenhado em CSS saiu');

// v0.97.0: apoio inicial. A gema começa vazia e recebe o apoio escolhido; quem joga escolhe entre os apoios que já
// funcionam na batalha (com carta), com a sugestão do Líder; os bots levam Na Moleira ou Escudo Volátil.
const supports=require('../js/lab/supports.js'),battle=require('../js/penxy/battle.js');
// v0.99.12: só os apoios desbloqueados na coleção (Boosters) entram na escolha. v1.0.0: a coleção fica na conta
// (js/ui/conta.js, com a versão dos dados: sem ela, o reset único deixaria só os dois apoios iniciais); aqui o perfil já
// tem o Escudo Volátil e o Papakill, além de Bandeide e Na Moleira (iniciais).
const perfil=apoios=>JSON.stringify({dataVersion:1,reset:'v1.0.0',ownedSupports:apoios});
const store={'goghos.sanctuary.v1':perfil(['escudo-volatil','papakill'])};
const localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];}};
const ctx={GoghosSelecao:S,GoghosSupports:supports,localStorage};ctx.globalThis=ctx;
for(const f of ['js/ui/economia.js','js/ui/conta.js','js/ui/placar.js','js/ui/pacotes-modelo.js'])vm.runInNewContext(read(f),ctx);
assert(ctx.GoghosPacotes&&ctx.GoghosPlacar&&ctx.GoghosConta,'conta, coleção e placar carregados');
vm.runInNewContext(tela,ctx);
const T=ctx.GoghosSelecaoTela;
{
 // v1.3.0: só as 3 do deck (sem deck salvo: as mais raras primeiro, no máximo 1 Lendária).
 assert.deepEqual(T.supportCatalog().map(c=>c.id),['bandeide','escudo-volatil','papakill'],'as três cartas do deck');
 // Conta nova: só os dois apoios iniciais (Bandeide e Na Moleira); cartas bloqueadas não entram na escolha.
 store['goghos.sanctuary.v1']=perfil([]);
 assert.deepEqual(T.supportCatalog().map(c=>c.id),['bandeide','na-moleira'],'dois apoios iniciais');
 assert.equal(T.suggestedSupport({name:'Sheriff',role:'Assassin',baseAtk:100}),'na-moleira','sugestão sempre desbloqueada');
 // Sem o Papakill na coleção, o Assassin recebe a sugestão seguinte que já está desbloqueada.
 store['goghos.sanctuary.v1']=perfil(['escudo-volatil']);
 assert.deepEqual(T.supportCatalog().map(c=>c.id),['bandeide','na-moleira','escudo-volatil']);
 assert.equal(T.suggestedSupport({name:'Penxy',role:'Assassin',baseAtk:140}),'na-moleira');
 // v1.3.0: deck salvo com Na Moleira, Escudo Volátil e Papakill (a Bandeide fica fora do deck).
 store['goghos.sanctuary.v1']=JSON.stringify({dataVersion:1,reset:'v1.0.0',ownedSupports:['escudo-volatil','papakill'],supportDeck:['na-moleira','escudo-volatil','papakill']});
 assert.deepEqual(T.supportCatalog().map(c=>c.id),['na-moleira','escudo-volatil','papakill'],'só as do deck');
 for(const c of T.supportCatalog())assert(fs.existsSync(path.join(__dirname,'..',c.card))&&fs.existsSync(path.join(__dirname,'..',c.icon)),c.id);
 const sug=(name,role,baseAtk=100)=>T.suggestedSupport({name,role,baseAtk}),bot=(name,role,baseAtk=100)=>T.botSupport({name,role,baseAtk});
 assert.equal(sug('Sheriff','Assassin'),'escudo-volatil');assert.equal(sug('Nully','Assassin'),'na-moleira');
 assert.equal(sug('Sam','Fighter'),'na-moleira','a Brisa da referência ainda não funciona: vale a classe');
 assert.equal(sug('Penxy','Assassin'),'papakill');assert.equal(sug('Elish','Suporte'),'na-moleira','Bandeide fora do deck: vale a Na Moleira');assert.equal(sug('Cavaleiro','Tank'),'escudo-volatil');
 assert.equal(sug('Chama','Mago'),'escudo-volatil');assert.equal(sug('Mike','Destroyer'),'na-moleira');
 assert.equal(bot('Penxy','Assassin'),'na-moleira','bot Assassin sem Papakill: Na Moleira');
 assert.equal(bot('Elish','Suporte'),'escudo-volatil','bot Suporte sem Bandeide: Escudo Volátil');
 assert.equal(bot('Linix','Fighter',null),'escudo-volatil','sem ataque impresso, o bot leva o escudo');
 for(const c of battle.deck){
  assert(T.supportCatalog().some(s=>s.id===T.suggestedSupport(c)),c.name+': sugestão que funciona');
  assert(['na-moleira','escudo-volatil'].includes(T.botSupport(c)),c.name+': o apoio do bot age sozinho');
  assert.equal(battle.startingSupportCard(T.botSupport(c))?.id,T.botSupport(c),c.name+': a batalha aceita o apoio do bot');
 }
 // A gema vazia na vaga, o passo do apoio depois de travar o personagem e o envio para a batalha.
 assert(tela.includes('const GEM=\'<span class="sel-gema vazia" data-apoio=""><img alt="" draggable="false" hidden><b aria-hidden="true">?</b></span>\';'));
 // v1.0.0: o bot leva um apoio da coleção da conta dele (placar), não um apoio qualquer.
 // v1.3.0: do deck do bot (as 3 cartas dele).
 // v1.5.0: ninguém leva apoio inicial (o deck já entra na mão da batalha); o passo do apoio não abre.
 // v1.7.0: depois do personagem, quem joga monta o deck de apoio da partida (as 3 do deck marcadas); os bots usam o deck deles.
 assert(!tela.includes('apoios[t.seat.id]=botSupport('));assert(tela.includes("opensSupport=picked&&how!=='tempo'&&needsDeckStep(t.seat);"));
 store['goghos.sanctuary.v1']=JSON.stringify({dataVersion:1,reset:'v1.0.0',ownedSupports:['escudo-volatil','papakill','brisa'],supportDeck:['brisa','escudo-volatil','papakill']});
 assert.equal(sug('Elish','Suporte'),'escudo-volatil','sem Bandeide nem Na Moleira no deck: a primeira carta do deck');
 store['goghos.sanctuary.v1']=JSON.stringify({dataVersion:1,reset:'v1.0.0',ownedSupports:['escudo-volatil','papakill'],supportDeck:['bandeide','escudo-volatil','papakill']});
 assert.equal(sug('Elish','Suporte'),'bandeide');
 store['goghos.sanctuary.v1']=JSON.stringify({dataVersion:1,reset:'v1.0.0',ownedSupports:['escudo-volatil','papakill'],supportDeck:['na-moleira','escudo-volatil','papakill']});
 for(const c of battle.deck)assert(['bandeide','na-moleira'].includes(T.botSupport(c,['bandeide','na-moleira'])),c.name+': bot com conta nova usa só os apoios iniciais');
 assert(!tela.includes("apoios[t.seat.id]=suggestedSupport(deck[index],startingCards);"),'v1.5.0: nem com o tempo esgotado entra apoio inicial');
 assert(tela.includes('if(opensSupport)openSupport(t.seat,index);else startStep();'));
 assert(tela.includes("if(apoioStep){if(now>=deadline)chooseSupport('tempo');"),'v1.7.0: o tempo completa o deck com as do deck da conta');
 assert(tela.includes('const supportMs=()=>testing().apoio??Math.round(turnMs()/2);'),'15 s para escolher o apoio');
 assert(tela.includes('options.onStart?.({...result,modo:st.mode,apoios:{...apoios},draft:'),'os apoios vão para a batalha');
 assert(!tela.includes("'Apoio inicial: ':'Apoio sugerido: '"),'v1.5.0: o detalhe não sugere apoio');
 assert(tela.includes("heading=ap?(st.mode==='solo'?'SEU DECK DE APOIO!':'DECK DO '+ap.seat.name.toUpperCase()+'!')"));
 for(const s of ['.sel-apoios{','.sel-apoio.is-selected{','.sel-apoio.is-hint .sel-apoio-dica{display:block}','.sel.sel-apoio-vez .sel-grid{opacity:0;','.sel-gema.vazia:before{','.sel-gema.escolhendo{','.sel-fx .sel-apoio-voo{'])assert(css.includes(s),s);
 for(const n of ['sel-gema-espera','sel-gema-nova','sel-apoio-entra','sel-apoio-sai'])assert(css.includes('@keyframes '+n+'{'),n);
 assert(!/partnerSupport|supportGem|Apoio parceiro/.test(tela),'o apoio parceiro deu lugar ao apoio inicial');
}
// v0.97.0: tudo na fonte do jogo (German Beauty): o "?" das vagas, a descrição do detalhe, os nomes das faixas da fila
// (o nome impresso na arte fica fora do recorte) e a seta de voltar (desenhada: a fonte não tem "←").
{
 assert(css.includes("font-family:'German Beauty',Georgia,serif"),'a seleção usa a German Beauty');
 assert(!/font:[^;}]*(system-ui|Arial|Segoe|sans-serif)/.test(css),'nenhum texto da seleção em outra fonte');
 assert(css.includes('.sel-arte-img[data-kind=faixa],.sel-art{clip-path:polygon(0 0,100% 0,100% 62.4%,0 76.6%)}'),'o nome impresso na faixa sai do recorte');
 assert(tela.includes('<img class="sel-art" src="\'+esc(c.queueArt)+\'" alt="" draggable="false"><b class="sel-name">\'+esc(c.name.toUpperCase())+\'</b>'),'nome do jogo na faixa');
 assert(tela.includes('<span class="seta-voltar" aria-hidden="true">←</span> '),'seta de voltar desenhada');
 assert(css.includes('.seta-voltar{display:inline-block;')&&css.includes('color:transparent'),'o caractere fica invisível; vale o desenho');
 assert(!tela.includes("sem-icone\">★"),'sem a estrela de texto');
 assert(arena.includes('<a href="" class="lab-back" data-recarga><span class="rotulo-voltar"><span class="seta-voltar" aria-hidden="true">←</span> Nova sessão</span></a>'));
 assert(read('js/penxy/interface.js').includes("back.innerHTML='<span class=\"rotulo-voltar\"><span class=\"seta-voltar\" aria-hidden=\"true\">←</span> Menu</span>';"),'seta e texto num item só no link inline-flex da batalha');
 assert(css.includes('.rotulo-voltar{white-space:nowrap}'));
}
// v0.98.0: as artes inteiras do autor saltam da vaga ao travar (v0.99.0: menos a que espia da borda, o Linix; o Eletric
// segue com o recorte da tela de modos);
// troféus do perfil; Fragmento nos deuses; estrela do menu; trilha do menu.
{
 const inteiras=Function('return '+tela.match(/const INTEIRAS=Object\.freeze\((\{[\s\S]*?\})\);/)[1])();
 const modos=Function('return '+tela.match(/const SALTO_MODOS=Object\.freeze\((\{[^;]*\})\);/)[1])();
 assert.deepEqual(Object.keys(modos).sort(),['Eletric']);
 for(const src of [...Object.values(inteiras).map(a=>a[0]),...Object.values(modos)])assert(fs.existsSync(path.join(__dirname,'..',src)),src);
 assert(tela.includes("const a=INTEIRAS[deck[index].name],src=a?(a[3]==='espia'?null:a[0]):SALTO_MODOS[deck[index].name];"),'quem tem arte inteira salta com ela, menos a que espia');
 assert.deepEqual(Object.entries(inteiras).filter(([,a])=>a[3]).map(([n,a])=>n+':'+a[3]),['Linix:espia'],'só o Linix espia da borda');
 assert(tela.includes('popCutout(box,index);')&&tela.includes("img.className='sel-salto'")&&tela.includes('if(!src||calm())return;'));
 assert(css.includes('@keyframes sel-salto{')&&css.includes('.sel-fx .sel-salto[data-team=red]{--luz:#ff4d63}'));
 // v0.99.12: as plaquinhas mostram os troféus do placar — do jogador 1 e de cada bot (apelidos sorteados).
 const standings=ctx.GoghosPlacar.standings();
 assert(standings.some(r=>r.id==='player'&&r.human&&Number.isFinite(r.trophies)),'jogador no placar');
 assert(standings.filter(r=>!r.human).length>=8&&standings.every(r=>Number.isFinite(r.trophies)),'bots com troféus');
 assert(tela.includes("const trophies=new Map(root.GoghosPlacar.standings().map(profile=>[profile.id,profile.trophies]));"));
 assert(tela.includes("const balance=trophies.get(seat.human===1?'player':seat.botId);"));
 assert(tela.includes("if(balance!==undefined||seat.human===2)nameTag.dataset.trofeus=balance===undefined?'—':String(balance);"));
 assert(!tela.includes('function savedTrophies'),'a leitura antiga do perfil deu lugar ao placar');
 assert(css.includes('.sel-seat-name[data-trofeus]:after{content:attr(data-trofeus)')&&css.includes("url('../assets/estatisticas-v090/trofeu.webp')"));
 assert(css.includes("url('../assets/arena/fragmento.webp')"),'Fragmento Primordial na faixa dos deuses');
 assert(css.includes("url('../assets/menu-v036/star.webp')")&&tela.includes("const holo=forma==='estrela'&&i%3===0;"),'estrela holográfica do menu nas faíscas');
 assert(tela.includes("root.GOGHOS?.Soundtrack?.setContext('menu');"),'trilha do menu na seleção');
}
// v0.97.0: o rosto de cada personagem enquadrado na vaga e na vaga do Líder: medido nas artes (centro e altura), com a
// mesma altura para todos, no meio da parte visível e sem passar da janela; a imagem cobre a janela de cima a baixo.
{
 const R=Function('return '+tela.match(/const ROSTOS=Object\.freeze\((\{[\s\S]*?\})\);/)[1])();
 const J=Function('return '+tela.match(/const JANELA=Object\.freeze\((\{[^\n]*\})\);/)[1])();
 const ART=Function('return '+tela.match(/const ART=Object\.freeze\((\{[\s\S]*?\})\);/)[1])();
 assert.deepEqual(Object.keys(R).sort(),battle.deck.map(c=>c.name).sort(),'um rosto medido para cada personagem');
 const num=s=>parseFloat(s);
 for(const c of battle.deck)for(const leader of [false,true]){
  const a=T.faceArt(c,leader),win=J[leader?'lider':'vaga'],img=ART[a.kind],r=R[c.name];
  const expected=/turn-order-v050\//.test(c.queueArt||'')?'faixa':c.face?'virgem':/characters-v047\//.test(c.image)?'antiga':'virgem';
  assert.equal(a.kind,expected,c.name);
  const w=num(a.width),h=w*img.h/img.w,left=num(a.left),top=num(a.top);
  const faceX=left+r[0]/100*w,faceY=top+r[1]/100*h,faceH=r[2]/100*h;
  assert(Math.abs(faceH-win.rosto)<0.5,c.name+': altura do rosto '+faceH);
  assert(Math.abs(faceY-win.cy)<0.5,c.name+': rosto na altura do meio');
  assert(faceX>=win.cx-0.5&&faceX<=win.direita-win.rosto*.46+0.5,c.name+(leader?' (Líder)':'')+': rosto dentro da parte visível ('+faceX+')');
  assert(top<=0&&top+h>=win.h,c.name+': a imagem cobre a janela');
  assert(/%$/.test(a.mx)&&Math.abs(num(a.mx)-faceX/win.w*100)<0.3,c.name+': o holofote acompanha o rosto');
 }
 assert(tela.includes('<span class="sel-arte\'+(inteira?\' inteira\':\'\')+\'"\'+(a&&!inteira?\' style="--mx:\'+a.mx+\'"\':\'\')+\'>\''),'holofote no rosto (não na arte inteira)');
 assert(css.includes('.sel-arte{--holofote:radial-gradient(ellipse 50% 98% at var(--mx,45%) 48%,#000 54%,#0000 100%);'));
 assert(!/ART_Y|SLOT_ASPECT|LEADER_ASPECT/.test(tela),'o recorte antigo saiu');
 assert.equal(T.faceArt({name:'Sem arte'},false),null);
}
// v0.98.0: artes inteiras nas vagas. As enviadas pelo autor (sem fundo, recortadas na área visível, no máximo 640 px
// de altura) entram na vaga e no Líder sem o holofote. Quem não tem arte inteira segue com o rosto.
// v0.99.0: 26 de 31 (11 em selecao-v098 e 17 em selecao-v099).
// v0.99.1: ponto de vista fechado. A cabeça de cada arte (centro, topo e queixo medidos na imagem) tem a mesma altura em
// todas, o topo perto do alto da janela e o centro no meio da parte visível; o corpo desce para fora da moldura. A arte
// nunca fica mais baixa que a janela, a base dela (o corte do corpo) fica abaixo da janela e o lado cortado reto some aos
// poucos.
{
 const inteiras=Function('return '+tela.match(/const INTEIRAS=Object\.freeze\((\{[\s\S]*?\})\);/)[1])();
 const cabecas=Function('return '+tela.match(/const CABECAS=Object\.freeze\((\{[\s\S]*?\})\);/)[1])();
 const cortes=Function('return '+tela.match(/const CORTES=Object\.freeze\((\{[^\n]*\})\);/)[1])();
 const J=Function('return '+tela.match(/const JANELA=Object\.freeze\((\{[^\n]*\})\);/)[1])();
 assert(!/const PONTA=|CANTO=/.test(tela),'o enquadramento da figura toda (ponta estreita) saiu');
 assert.deepEqual([J.vaga.cabeca,J.vaga.testa,J.lider.cabeca,J.lider.testa],[62,10,66,9],'altura e topo da cabeça');
 const V098=['Chama','Daztirry','Mike','Nully','Penxy','Sam','Sarck','Unicorn','Zuri'];
 const V099=['Barn','Cavaleiro','DD-X','Dashow Only','Elish','Endrik','Fonior','Jonh','Linix','P.ULLYS','Petra','Rayvilin','Rayyb','Sheriff','Stally','Striker','Vaglar'];
 // v1.12.0: + a arte inteira do Dabby Edy (enviada na v1.10.0, em assets/em-breve-v1100), só do Multiplayer local.
 const V1100=['Dabby Edy'];
 assert.deepEqual(Object.keys(inteiras).sort(),[...V098,...V099,...V1100].sort(),'as 27 artes do autor');
 assert.deepEqual(battle.deck.map(c=>c.name).filter(n=>!inteiras[n]).sort(),['Draktar','Eletric','Z-Zus','Zeneerian','Zédia'],'só 5 seguem com o rosto');
 assert(!fs.existsSync(path.join(__dirname,'..','assets/selecao-v098/jonh.webp'))&&!fs.existsSync(path.join(__dirname,'..','assets/selecao-v098/rayvilin.webp')),'as artes antigas de Jonh e Rayvilin saíram');
 // Tamanho gravado = tamanho real do WebP (cabeçalho VP8X, VP8L ou VP8).
 const webpSize=f=>{const b=fs.readFileSync(path.join(__dirname,'..',f));assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');
  const kind=b.toString('ascii',12,16);
  if(kind==='VP8X')return [1+b.readUIntLE(24,3),1+b.readUIntLE(27,3)];
  if(kind==='VP8L'){const v=b.readUInt32LE(21);return [1+(v&0x3fff),1+((v>>14)&0x3fff)];}
  return [b.readUInt16LE(26)&0x3fff,b.readUInt16LE(28)&0x3fff];};
 assert.deepEqual(Object.keys(cabecas).sort(),Object.keys(inteiras).sort(),'cabeça medida nas 27 artes');
 for(const [n,v] of Object.entries(cortes)){assert(inteiras[n],n);assert(['L','R','LR','RR'].includes(v),n+': '+v);}
 assert.deepEqual(Object.keys(cortes).sort(),['Cavaleiro','Elish','Linix','Mike','Penxy','Petra','Sam','Striker','Unicorn','Zuri'],'lados cortados retos');
 for(const [name,[src,w,h]] of Object.entries(inteiras)){
  assert.match(src,V098.includes(name)?/^assets\/selecao-v098\/[a-z]+\.webp$/:V1100.includes(name)?/^assets\/em-breve-v1100\/[a-z-]+\.webp$/:/^assets\/selecao-v099\/[a-z]+\.webp$/,name);
  assert.deepEqual(webpSize(src),[w,h],name+': tamanho gravado');
  assert(h<=640,name+': no máximo 640 px de altura');
  const c=battle.deck.find(x=>x.name===name);assert(c,name+' está no baralho');
  const [x,t,q]=cabecas[name];assert(x>0&&x<100&&t>=0&&q>t&&q<=100,name+': cabeça medida dentro da imagem');
  for(const leader of [false,true]){
   const a=T.wholeArt(c,leader),win=J[leader?'lider':'vaga'],num=parseFloat,onde=name+(leader?' (Líder)':'');
   assert.equal(a.kind,'inteira');assert.equal(a.src,src);assert.equal(a.corte,cortes[name]||'',onde+': lado cortado');
   const left=num(a.left),top=num(a.top),aw=num(a.width),ah=num(a.height);
   assert(Math.abs(aw/ah-w/h)<0.01,onde+': proporção da arte');
   assert(ah>=win.h+3.95,onde+': a arte nunca fica mais baixa que a janela');
   assert(top+ah>=win.h+2.9,onde+': a base da arte fica abaixo da janela');
   const alto=top+t/100*ah,queixo=top+q/100*ah,cabeca=queixo-alto;
   assert(cabeca>=win.cabeca-0.11,onde+': cabeça no tamanho do ponto de vista fechado');
   if(ah>win.h+4.05)assert(Math.abs(cabeca-win.cabeca)<0.11,onde+': todas as cabeças com a mesma altura');
   assert(alto>=win.testa-0.11&&queixo<=win.h,onde+': a cabeça inteira fica na altura da janela');
   if(top>win.h+3-ah+0.11)assert(Math.abs(alto-win.testa)<0.11,onde+': topo da cabeça no alto da janela');
   assert(Math.abs(left+x/100*aw-win.cx)<0.11,onde+': cabeça no meio da parte visível');
   const html=T.slotContent(c,leader);
   assert(html.includes('<span class="sel-arte inteira"><img class="sel-arte-img" data-kind="inteira"'+(cortes[name]?' data-corte="'+cortes[name]+'"':'')+' src="'+src+'"'),onde+': a vaga usa a arte inteira');
   assert(!html.includes('--mx'),onde+': sem holofote');
  }
 }
 // Antes a figura toda cabia na janela; agora quem foi desenhado de corpo inteiro aparece de perto (arte bem maior que a janela).
 for(const n of ['Vaglar','Stally','Rayyb','Endrik','Petra','Zuri'])assert(parseFloat(T.wholeArt(battle.deck.find(c=>c.name===n),false).height)>=1.65*J.vaga.h,n+': de perto');
 // Quem não tem arte inteira segue com o rosto enquadrado e o holofote.
 for(const c of battle.deck.filter(c=>!inteiras[c.name])){
  assert.equal(T.wholeArt(c,false),null,c.name);
  assert(T.slotContent(c,false).includes('<span class="sel-arte" style="--mx:'),c.name+': rosto com holofote');
 }
 assert(css.includes('.sel-arte.inteira{-webkit-mask-image:none;mask-image:none}'),'arte inteira sem o holofote');
 assert(css.includes('.sel-arte.inteira:after{background:linear-gradient(#0000 70%,#0007)}'),'sem escurecer a esquerda');
 for(const [v,m] of [['L','linear-gradient(90deg,#0000,#000 16%)'],['R','linear-gradient(270deg,#0000,#000 16%)'],['LR','linear-gradient(90deg,#0000,#000 16% 84%,#0000)'],['RR','linear-gradient(270deg,#0000 3%,#000 34%)']])
  assert(css.includes('.sel-arte-img[data-corte='+v+']{-webkit-mask-image:'+m+';mask-image:'+m+'}'),'lado cortado '+v+' some aos poucos');
 assert(pkg0.includes("'selecao-v098'")&&pkg0.includes("'selecao-v099'"),'ZIP leva as artes inteiras');
}
// v0.99.0: o modo escolhido antes do fim do fade da recarga não faz a primeira vez recomeçar e apagar o que o jogador já
// marcou (a marcação continua; um apoio aberto segue aberto com o relógio cheio).
{
 const go=tela.match(/ function go\(\)\{[\s\S]*?\n \}\n/)[0];
 assert(go.includes('if(apoioStep){deadline=clock()+supportMs();render();return;}'),'apoio aberto segue aberto');
 assert(go.includes('const kept=selected;')&&go.includes('if(kept!==null&&playerTurn()&&S.optionsFor(st).includes(kept)){selected=kept;render();}'),'a marcação continua (v1.0.1: se ainda for uma opção da vez)');
 assert(go.indexOf('const kept=selected;')<go.indexOf('startStep();'),'guarda a marcação antes de recomeçar a vez');
}
// Efeitos e animações, com movimento reduzido desligando tudo.
for(const n of ['sel-ceu','sel-nuvens','sel-logo-flutua','sel-holo','sel-vs-brilho','sel-gema-brilho','sel-salto','sel-vs-respira','sel-vs-pronto','sel-varre','sel-numero','sel-interroga','sel-flash','sel-arte-entra','sel-salta','sel-estrela-gira','sel-fita','sel-nome','sel-carimbo','sel-slam-ban','sel-particula','sel-onda','sel-pressa','sel-entra-esq','sel-entra-dir','sel-vs-entra','sel-faixa-entra'])
 assert(css.includes('@keyframes '+n+'{'),'animação '+n);
assert(css.includes('body.reduced .sel *,body.reduced .sel *:before,body.reduced .sel *:after{animation:none!important;transition:none!important}'));
assert(css.includes('@media (prefers-reduced-motion:reduce){.sel *,.sel *:before,.sel *:after{animation:none!important;transition:none!important}}'));
assert(tela.includes('function banFlash(box,index){\n  if(calm())return;'),'sem o piscar do banido com movimento reduzido');

// Sons da seleção: sintetizados no mesmo módulo da tela de modos, tocados nos momentos certos.
{
 const c={GOGHOS:{PresentationFX:{getPreferences:()=>({muted:false,volume:.38})}}};c.window=c;c.globalThis=c;
 vm.runInNewContext(read('js/selecao/modos-sons.js'),c);
 for(const n of ['sel-passar','sel-marcar','sel-escolher','sel-banir','sel-vez','sel-tique','sel-pronto'])assert([...c.GoghosModosSons.SONS].includes(n),'som '+n);
 for(const n of ['sel-tique','sel-vez','sel-pronto','sel-banir','sel-escolher','sel-marcar'])assert(tela.includes("som('"+n+"'"),'a tela toca '+n);
}

// Chaves da versão e o ZIP com o logo, a trilha do menu e o VS.
for(const f of ['css/selecao.css?v=1.12.0','js/selecao/modelo.js?v=1.12.0','js/selecao/tela.js?v=1.12.0','js/selecao/modos-sons.js?v=0.99.2','Arena 4×4 · v1.0.0'])assert(arena.includes(f),f);
const pkg=read('scripts/package-arena-original.py');
assert(pkg.includes("['bg.jpg','trophy.webp','star.webp','german_beauty.ttf','logo.webp','menu.mp3']"),'ZIP leva o logo e a trilha do menu');
assert(pkg.includes("'selecao-v096'"),'ZIP leva a arte do VS');
console.log('PASS v0.95.0–v0.99.1: seleção pela referência (V numerado, Líderes, VS do autor, apoio inicial na gema, 26 artes inteiras do autor nas vagas, de perto (cabeça e ombros, lados cortados somem aos poucos), rosto enquadrado nos outros 5, tudo na German Beauty, recortes saltando, troféus, BANNED na grade, 30 s por vez, efeitos, sons e trilha).');
