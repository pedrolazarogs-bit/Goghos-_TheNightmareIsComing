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
// VS holográfico em arco-íris que corre.
assert(css.includes('repeating-linear-gradient(120deg,#ff7fd1 0,#ffe066 52px,#7dffa8 104px,#6fe0ff 156px,#b98cff 208px,#ff7fd1 259.8px)'));
assert(css.includes('@keyframes sel-holo{to{background-position:300px 0}}'));

// Gema da velocidade: rápida (7+), média (4 a 6), lenta (até 3) e sem velocidade.
{
 const src=tela.match(/function speedGem\(c\)\{[\s\S]*?\n\}/)[0];
 const gem=Function('esc',src+';return speedGem;')(String);
 const tier=v=>gem({speed:v}).match(/data-vel="(\w+)"/)[1];
 assert.equal(tier(9),'rapida');assert.equal(tier(7),'rapida');assert.equal(tier(6),'media');assert.equal(tier(4),'media');
 assert.equal(tier(3),'lenta');assert.equal(tier(0),'lenta');assert.equal(tier(null),'nula');
 assert(gem({speed:null}).includes('<b>—</b>'));assert(gem({speed:8}).includes('<b>8</b>'));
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
for(const n of ['sel-ceu','sel-nuvens','sel-logo-flutua','sel-holo','sel-vs-respira','sel-vs-pronto','sel-varre','sel-numero','sel-interroga','sel-flash','sel-arte-entra','sel-salta','sel-estrela-gira','sel-fita','sel-nome','sel-carimbo','sel-slam-ban','sel-particula','sel-onda','sel-pressa','sel-entra-esq','sel-entra-dir','sel-vs-entra','sel-faixa-entra'])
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

// Chaves da versão e o ZIP com o logo.
for(const f of ['css/selecao.css?v=0.95.0','js/selecao/modelo.js?v=0.95.0','js/selecao/tela.js?v=0.95.0','js/selecao/modos-sons.js?v=0.95.0','Arena 4×4 · v0.95.0'])assert(arena.includes(f),f);
assert(/\['bg\.jpg','trophy\.webp','star\.webp','german_beauty\.ttf','logo\.webp'\]/.test(read('scripts/package-arena-original.py')),'ZIP leva o logo');
console.log('PASS v0.95.0: seleção pela referência nova (V numerado, Líderes, VS holográfico, BANNED na grade, 30 s por vez, efeitos e sons).');
