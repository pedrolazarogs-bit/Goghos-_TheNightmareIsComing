// v0.95.0: tela de seleção (banimento e escolha) refeita pela referência nova do autor.
// Céu com nuvens e chão xadrez pixelado, logo no topo, Líderes nos cantos com a aba LIDER, vagas em V numeradas pela
// ordem de escolha, VS holográfico, a vez em letras claras, 30 s por vez e a grade de faixas com BANNED nos banidos.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const tela=read('js/selecao/tela.js'),css=read('css/selecao.css'),arena=read('arena-batalha.html');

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
assert(tela.includes("const ordem=S.position(st,id,'pick'),chip=box.querySelector('.sel-ordem');"));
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

// v0.96.0: a gema é o ícone do apoio parceiro (cartas de apoio do projeto): Sam, Sheriff e Nully como na referência; os
// outros pela classe, entre os apoios que já funcionam.
{
 const pick=re=>tela.match(re)[0];
 const code=[pick(/const esc=[^\n]*;/),pick(/const APOIO_REFERENCIA=[^\n]*;/),pick(/const APOIO_CLASSE=[^\n]*;/),pick(/function partnerSupport\(c\)\{[\s\S]*?\n\}/),pick(/function supportGem\(c\)\{[\s\S]*?\n\}/)].join('\n');
 const supports=require('../js/lab/supports.js');
 const api=Function('root',code+';return {partnerSupport,supportGem};')({GoghosSupports:supports});
 const id=(name,role)=>api.partnerSupport({name,role}).id;
 assert.equal(id('Sam','Fighter'),'brisa');assert.equal(id('Sheriff','Assassin'),'escudo-volatil');assert.equal(id('Nully','Assassin'),'na-moleira');
 assert.equal(id('Cavaleiro','Tank'),'escudo-volatil');assert.equal(id('Jonh','Fighter'),'na-moleira');assert.equal(id('Mike','Destroyer'),'na-moleira');
 assert.equal(id('Penxy','Assassin'),'papakill');assert.equal(id('Elish','Suporte'),'bandeide');assert.equal(id('Chama','Mago'),'escudo-volatil');
 const working=new Set(supports.filter(c=>c.effect).map(c=>c.id));
 for(const role of ['Tank','Fighter','Destroyer','Assassin','Suporte','Mago'])assert(working.has(id('Qualquer',role)),role+': apoio que já funciona na batalha');
 const brisa=api.partnerSupport({name:'Sam',role:'Fighter'});
 assert.equal(brisa.name,'Brisa');assert.match(brisa.description,/\+30/);
 assert.equal(api.supportGem({name:'Sam',role:'Fighter'}),'<span class="sel-gema" data-apoio="brisa"><img src="assets/supports-v051/brisa-icon.png" alt="" draggable="false"></span>');
 for(const c of supports)if(['brisa','escudo-volatil','na-moleira','papakill','bandeide'].includes(c.id))assert(fs.existsSync(path.join(__dirname,'..',c.icon)),c.icon);
 assert(tela.includes('<p class="sel-info-apoio"><img src="\'+esc(apoio.icon)+\'" alt=""><span><b>Apoio parceiro: \'+esc(apoio.name)+\'</b> \'+esc(apoio.description)+\'</span></p>'),'detalhes mostram o apoio parceiro');
 assert(!/function speedGem|data-vel=/.test(tela),'a gema de velocidade saiu');
}
// Recortes que já existem saltam da vaga ao travar; troféus do perfil; Fragmento nos deuses; estrela do menu; trilha do menu.
{
 const map=Function('return '+tela.match(/const RECORTES=Object\.freeze\((\{[\s\S]*?\})\);/)[1])();
 assert.deepEqual(Object.keys(map).sort(),['Chama','Eletric','Mike','Nully','Penxy','Petra','Sam','Sarck','Unicorn']);
 for(const src of Object.values(map))assert(fs.existsSync(path.join(__dirname,'..',src)),src);
 assert(tela.includes('popCutout(box,index);')&&tela.includes("img.className='sel-salto'")&&tela.includes('if(!src||calm())return;'));
 assert(css.includes('@keyframes sel-salto{')&&css.includes('.sel-fx .sel-salto[data-team=red]{--luz:#ff4d63}'));
 const trophies=Function('root',tela.match(/function savedTrophies\(\)\{[\s\S]*?\n\}/)[0]+';return savedTrophies;');
 const store=v=>({localStorage:{getItem:()=>v===undefined?null:JSON.stringify(v)}});
 assert.equal(trophies(store())(),null,'sem perfil, sem troféus');
 assert.equal(trophies(store({coins:180,matches:0}))(),null,'perfil sem partidas');
 assert.equal(trophies(store({coins:420,matches:6,trophies:137}))(),137);
 assert.equal(trophies(store({matches:2,trophies:0}))(),0);
 assert.equal(trophies({localStorage:{getItem:()=>{throw new Error('bloqueado');}}})(),null,'armazenamento bloqueado');
 assert(tela.includes("if(seat.controller==='player'&&seat.human===1&&trophies!==null)nameTag.dataset.trofeus=trophies;"));
 assert(css.includes('.sel-seat-name[data-trofeus]:after{content:attr(data-trofeus)')&&css.includes("url('../assets/estatisticas-v090/trofeu.webp')"));
 assert(css.includes("url('../assets/arena/fragmento.webp')"),'Fragmento Primordial na faixa dos deuses');
 assert(css.includes("url('../assets/menu-v036/star.webp')")&&tela.includes("const holo=forma==='estrela'&&i%3===0;"),'estrela holográfica do menu nas faíscas');
 assert(tela.includes("root.GOGHOS?.Soundtrack?.setContext('menu');"),'trilha do menu na seleção');
}
// Recortes da arte: dentro da imagem, com o ajuste vertical por personagem.
{
 const pick=re=>tela.match(re)[0];
 const code=[pick(/const ART=Object\.freeze\(\{[\s\S]*?\}\);/),pick(/const ART_Y=Object\.freeze\([^\n]*\);/),pick(/const isFaixa=[^\n]*;/),pick(/function artOf\(c,aspect\)\{[\s\S]*?\n\}/)].join('\n');
 const artOf=Function(code+';return artOf;')();
 const num=s=>parseFloat(s);
 for(const [c,kind] of [[{name:'Penxy',queueArt:'assets/turn-order-v050/penxy.webp'},'faixa'],[{name:'X',face:'assets/x/face.webp'},'virgem'],[{name:'Y',image:'assets/characters-v047/y.png'},'antiga'],[{name:'Z',image:'assets/z.png'},'virgem']])
  for(const aspect of [1.44,2.1,0.9]){
   const a=artOf(c,aspect);
   assert.equal(a.kind,kind,c.name);
   assert(num(a.size)>100,'amplia a imagem');
   for(const v of [a.x,a.y])assert(num(v)>=0&&num(v)<=100,c.name+' '+aspect+' recorte dentro da imagem: '+v);
  }
 assert.notEqual(artOf({name:'Penxy',queueArt:'assets/turn-order-v050/penxy.webp'},1.44).y,artOf({name:'Outro',queueArt:'assets/turn-order-v050/outro.webp'},1.44).y,'ajuste vertical da Penxy');
 assert.equal(artOf({name:'Sem arte'},1.44),null);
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
for(const f of ['css/selecao.css?v=0.96.0','js/selecao/modelo.js?v=0.95.0','js/selecao/tela.js?v=0.96.0','js/selecao/modos-sons.js?v=0.95.0','Arena 4×4 · v0.96.0'])assert(arena.includes(f),f);
const pkg=read('scripts/package-arena-original.py');
assert(pkg.includes("['bg.jpg','trophy.webp','star.webp','german_beauty.ttf','logo.webp','menu.mp3']"),'ZIP leva o logo e a trilha do menu');
assert(pkg.includes("'selecao-v096'"),'ZIP leva a arte do VS');
console.log('PASS v0.95.0/v0.96.0: seleção pela referência (V numerado, Líderes, VS do autor, apoio parceiro na gema, recortes saltando, troféus, BANNED na grade, 30 s por vez, efeitos, sons e trilha).');
