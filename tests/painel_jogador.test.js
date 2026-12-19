// v0.94.0: painel do jogador refeito pela referência — arte centralizada sobre a aura, barra de vida vermelha inclinada,
// faixa do dano, gema de velocidade e estrela da habilidade; vida crítica (pisca entre vermelho e verde) abaixo de 30%.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const M=require('../js/penxy/battle.js');

// ArenaArt (js/penxy/art.js) roda no navegador; aqui com o mesmo perfil da batalha.
const sandbox={GoghosBattleLab:M,globalThis:{}};
vm.runInNewContext(read('js/penxy/art.js')+';this.ArenaArt=ArenaArt;',sandbox);
const A=sandbox.ArenaArt;

// 1) Limite da vida crítica: menos de 30% da vida total (antes 15%).
assert.equal(A.CRITICAL_PCT,30,'limite de 30%');
const at=(hp,maxHp)=>A.isCritical({hp,maxHp});
assert.equal(at(29,100),true,'29% pisca');
assert.equal(at(30,100),false,'30% exatos ainda não pisca');
assert.equal(at(20,100),true,'20% pisca (antes do 15% já piscava)');
assert.equal(at(15,100),true);
assert.equal(at(100,100),false);
assert.equal(at(0,100),false,'derrotado não pisca');
assert.equal(at(1,100),true,'1 PV pisca');
// Vidas reais do jogo: o limite segue a vida total de cada personagem.
for(const name of ['Elish','Sarck','Penxy','Cavaleiro','Zuri']){
 const c=M.deck[M.roster.indexOf(name)],max=c.maxHp,edge=Math.ceil(max*0.3);
 assert.equal(at(edge,max),false,name+': '+edge+'/'+max+' (30% ou mais) não pisca');
 assert.equal(at(edge-1,max),true,name+': '+(edge-1)+'/'+max+' (menos de 30%) pisca');
}

// 2) Exemplo jogável: a Elish (450 PV) leva golpes de verdade numa batalha até ficar abaixo de 30% (135 PV).
{
 const idx=n=>M.roster.indexOf(n);
 const s=M.create();
 assert(M.start(s,0,{blue:['Elish','Cavaleiro','Zuri','Endrik'].map(idx),red:['Petra','Sam','DD-X','Unicorn'].map(idx),player:'blue-0'}));
 const elish=s.cards.find(c=>c.id==='blue-0');
 assert.equal(elish.maxHp,450);
 for(const c of s.cards){c.status=[];if(c.skill==='protect')c.link=null;}
 const real=Math.random;Math.random=()=>0.99;
 let clock=1,turns=0,seen=[];
 try{
  while(elish.hp>0&&turns<40){
   // O atacante mais fraco que alcança a Elish: golpes pequenos passam pela faixa dos 30%.
   const foe=s.cards.filter(c=>c.team==='red'&&c.hp&&c.atk).sort((a,b)=>a.atk-b.atk).find(c=>{s.cursor=s.order.indexOf(c.id);s.blockedTurn='';return s.cursor>=0&&!!M.attackTarget(s,c.id,elish.id,'bot');});
   if(!foe)break;
   s.cursor=s.order.indexOf(foe.id);s.blockedTurn='';
   const before=elish.hp;
   if(!M.attack(s,foe.id,elish.id,clock++,'bot',undefined,undefined,undefined,foe.role==='Mago'?1:0))break;
   turns++;
   if(elish.hp<before)seen.push([elish.hp,A.isCritical(elish)]);
  }
 }finally{Math.random=real;}
 assert(seen.length>=2,'a Elish levou golpes de verdade ('+seen.length+')');
 for(const [hp,critical] of seen)assert.equal(critical,hp>0&&hp*100<450*30,'Elish com '+hp+' PV: crítico só abaixo de 135');
 assert(seen.some(([hp,critical])=>hp>=135&&!critical),'acima de 30%: sem pisca');
 assert(seen.some(([hp,critical])=>hp>0&&hp<135&&critical),'abaixo de 30%: pisca ('+seen.map(x=>x[0]).join(' → ')+')');
}

// 3) Arte do painel: recorte (sem fundo) quando existe; senão a janela da arte da carta virgem (sem números impressos).
const ui=read('js/penxy/interface.js');
const block=ui.slice(ui.indexOf('const HERO_CUTOUTS='),ui.indexOf('function heroMarkup('));
assert(block.length>0,'HERO_CUTOUTS e heroArt na interface');
const hero=new Function('M',block+';return {HERO_CUTOUTS,HERO_JANELAS,HERO_PADRAO,HERO_CAIXA,heroWindow,heroArt};')(M);
const cut=hero.HERO_CUTOUTS;
assert.equal(cut.Penxy.src,'assets/estatisticas-v090/penxy.webp','Penxy recortado (a imagem antiga era a carta com números)');
assert.equal(cut.Sarck.src,'assets/menu-v036/character-2.webp','Sarck: a mesma arte da referência');
for(const [name,a] of Object.entries(cut)){
 assert(M.roster.includes(name),name+' está no elenco');
 assert(fs.existsSync(path.join(root,a.src)),a.src+' existe');
 for(const k of ['h','r','b'])assert(Number.isFinite(a[k]),name+': '+k);
 assert(a.h>=240&&a.h<=420,name+': altura dentro do painel');
}
for(const name of M.roster){
 const c={name,art:M.roster.indexOf(name),team:'blue'},a=hero.heroArt(c);
 assert(['recorte','janela'].includes(a.kind),name+' tem arte no painel ('+a.kind+')');
 assert(fs.existsSync(path.join(root,a.src)),name+': '+a.src);
 if(a.kind==='janela')assert(!/characters-v047/.test(a.src)||!M.profile(c).face,name+': usa a carta virgem quando existe');
}
// v1.12.1: janela por arte, dentro da área limpa da carta virgem (x 305–765, y 215–648): sem o losango do topo, o cristal
// da direita, a faixa creme e a estrela. Elish usa a janela padrão (385, 215, largura 380).
const elishArt=hero.heroArt({name:'Elish',art:M.roster.indexOf('Elish')});
assert.equal(elishArt.kind,'janela');
assert.equal(elishArt.src,'assets/cartas-virgens-v066/elish.webp');
assert.deepEqual([elishArt.size,elishArt.x,elishArt.y],['252.63%','66.38%','25.38%']);
assert.equal(hero.HERO_CAIXA,246/216,'proporção da arte na janela do painel (236 × 266 menos 10 px de borda)');
for(const [src,j] of Object.entries(hero.HERO_JANELAS)){
 assert(fs.existsSync(path.join(root,src)),src+' existe');
 const w=hero.heroWindow(src,true);
 if(j.length===3){
  assert(w.x>=305&&w.x+w.w<=765&&w.y>=215&&w.y+w.h<=648.5,src+': janela dentro da área limpa da carta virgem');
 }else assert(w.x>=0&&w.y>=0&&w.x+w.w<=w.iw&&w.y+w.h<=w.ih,src+': janela dentro da imagem');
 assert(w.w>=280,src+': rosto sem ampliar demais ('+w.w+' px)');
}
{
 const d=hero.HERO_PADRAO.virgem;assert(d[0]>=305&&d[0]+d[2]<=765&&d[1]>=215&&d[1]+d[2]*hero.HERO_CAIXA<=648.5,'janela padrão dentro da área limpa');
}
assert.equal(hero.heroArt({name:'Rayyb',art:M.roster.indexOf('Rayyb')}).src,M.profile({name:'Rayyb',art:M.roster.indexOf('Rayyb')}).image,'sem carta virgem: a carta antiga, só a janela da arte');

// 4) Painel: vida (barra e coração), faixa do dano, gema de velocidade, pulso de golpe/cura e estado crítico.
for(const s of ['function heroMarkup(c)','function heroPulse(root,kind)','function heroCount(el,to)',
 "syncSupportBadges(portrait.querySelector('.hero-apoios'),c,'left');",'<div class="stat-speed" role="img"><b></b></div>',
 "inspectorRoot.classList.toggle('is-critical',ArenaArt.isCritical(c));","heroPulse(inspectorRoot,c.hp<before?'hero-dano':'hero-cura')",
 "gem.hidden=speed===null||speed===undefined;"])assert(ui.includes(s),s);
assert(!ui.includes("assets/arena/penxy.webp'"),'o retrato não usa mais a carta do Penxy com números impressos');
// O número corre até o valor novo e, sem efeitos, troca na hora.
const count=new Function('fullEffects','requestAnimationFrame','cancelAnimationFrame','performance',ui.match(/function heroCount\(el,to\)\{[\s\S]*?\n\}/)[0]+';return heroCount;');
{
 const frames=[];let t=0;
 const el={dataset:{},textContent:''};
 const run=count(()=>true,f=>{frames.push(f);return frames.length;},()=>{},{now:()=>t});
 run(el,450);assert.equal(el.textContent,450,'primeiro valor direto');
 run(el,300);assert.equal(frames.length,1,'animação pedida');
 t=120;frames.shift()(t);assert(+el.textContent<450&&+el.textContent>300,'valor intermediário ('+el.textContent+')');
 t=2000;frames.shift()(t);assert.equal(el.textContent,300,'termina no valor certo');
 const still=count(()=>false,()=>{throw new Error('sem animação');},()=>{},{now:()=>0});
 const el2={dataset:{n:'200'},textContent:'200'};still(el2,120);assert.equal(el2.textContent,120,'sem efeitos: troca na hora');
}

// 5) CSS do painel: geometria, animações e movimento reduzido.
const css=read('css/penxy-painel.css');
for(const s of ['.painel-heroi{','.painel-heroi[data-team=red]{','.painel-heroi.is-critical{--aura:#ff2b45',
 '.painel-heroi .stat-life{left:106px;top:34px;width:354px;height:80px;','.painel-heroi .stat-speed{','.painel-heroi .hero-janela{',
 '.single-player-arena .action-slots [data-slot=ability]{left:1140px;top:730px;width:128px;height:128px;',
 '.painel-heroi.hero-entra .hero-arte{animation:hero-surge','.painel-heroi.hero-dano .hero-corpo{animation:hero-treme',
 '.painel-heroi.hero-cura .hero-corpo{animation:hero-cura-brilho','.painel-heroi .stat-life.life-critical{animation:hero-barra-critica .85s',
 '.painel-heroi.is-critical .stat-life img{animation-duration:.62s}','body.reduced .painel-heroi .hero-brilhos{display:none}'])assert(css.includes(s),s);
for(const k of ['hero-aura-respira','hero-aura-gira','hero-sobe','hero-flutua','hero-flutua-solto','hero-reflexo','hero-brilho-barra','hero-holo',
 'hero-nuvem','hero-surge','hero-pop','hero-alerta','hero-treme','hero-flash-dano','hero-barra-treme','hero-cura-brilho','hero-barra-cura','hero-barra-critica','hero-vazio-critico'])
 assert(css.includes('@keyframes '+k+'{'),'@keyframes '+k);
assert(/@media\(prefers-reduced-motion:reduce\)\{[\s\S]*\.painel-heroi \.hero-img[\s\S]*animation:none!important/.test(css),'sem movimento para quem reduz');
// O dano e a cura vêm depois do crítico (ganham dele enquanto duram).
assert(css.indexOf('.painel-heroi.hero-dano .hero-corpo')>css.indexOf('.painel-heroi.is-critical .hero-corpo'));
// O pisca vermelho/verde continua o mesmo (agora a partir de 30%).
const hud=read('css/penxy-hud.css');
assert(hud.includes('@keyframes critical-life-pulse{from{color:#ff384c}to{color:#48ec78}}'));

// 6) Página e pacote.
const arena=read('arena-batalha.html');
assert(arena.includes('<aside class="character-inspector painel-heroi" aria-label="Seu personagem">'));
assert(arena.indexOf('css/penxy-painel.css?v=0.94.0')>arena.indexOf('css/arena-theme.css'),'o painel novo vem depois do tema');
for(const f of ['js/penxy/interface.js?v=1.12.1','js/penxy/art.js?v=1.12.1'])assert(arena.includes(f),f);
assert(arena.includes('Arena 4×4 · v1.0.0'));
const pkg=read('scripts/package-arena-original.py');
for(const s of ["glob('penxy-*.css')","assets/estatisticas-v090","assets/modos-v089","f'character-{i}.webp' for i in range(5)"])assert(pkg.includes(s),'pacote: '+s);
console.log('ok painel do jogador: arte centralizada (recorte ou janela da carta virgem) com aura, barra, dano e velocidade; vida crítica abaixo de 30%');
