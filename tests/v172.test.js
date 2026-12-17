// v1.7.2 (carta ULTRA do Cavaleiro enviada pelo autor): no ULTRA a carta troca, o ataque fica 100, a velocidade 3 (a arte
// traz 2; o autor corrigiu), a vida 1220, fôlego 0 e o escudo "-"; a cada 200 PV perdidos (abaixo dos 1220) ele ganha +15 de
// ataque, com a animação de aumento de ataque no estilo dos efeitos do Cavaleiro.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
globalThis.localStorage={getItem:()=>null,setItem(){},removeItem(){}};
globalThis.window=globalThis;
require('../js/penxy/profiles.js');
const M=require('../js/penxy/battle.js');
const id=name=>{const i=M.roster.indexOf(name);assert(i>=0,name);return i;};
const nova=()=>{const s=M.create(true);assert(M.start(s,0,{blue:['Cavaleiro','Mike','Elish','Zuri'].map(id),red:['Sam','Fonior','Petra','Barn'].map(id),player:'blue-0'}));
 for(const k of Object.keys(s.supports))s.supports[k]=[null,null,null];return s;};
const turn=(s,cid)=>{s.cursor=s.order.indexOf(cid);s.blockedTurn='';assert.equal(M.current(s).id,cid);};
const ultra=(s,hp)=>{const c=s.cards.find(x=>x.name==='Cavaleiro');turn(s,c.id);s.fragments.blue=1;s.fragments.void=2;if(hp)c.hp=hp;
 assert(M.useSkill(s,c.id,'ultra',c.id,5));return c;};

// Regra e carta.
assert.deepEqual({...M.ULTRA,card:undefined},{fragments:1,bonus:500,atk:100,speed:3,step:200,gain:15,card:undefined});
const perfil=M.deck[id('Cavaleiro')];
assert.deepEqual(perfil.ultraForm,{face:'assets/ultra-v172/cavaleiro-ultra.webp',maxHp:1220,baseAtk:100,speed:3,breath:0,cardBadge:'-',damageReduction:0});
assert(fs.existsSync(path.join(__dirname,'..','assets/ultra-v172/cavaleiro-ultra.webp')),'arte ULTRA nova');
assert.equal(perfil.face,'assets/cartas-virgens-v066/cavaleiro.webp','a carta normal continua a mesma');
assert.match(perfil.description,/o ataque fica 100 e a velocidade 3 até o fim da rodada; a cada 200 PV perdidos, \+15 de ataque\./);

// Vida cheia: 720 → 1220, ataque 130 → 100, velocidade 2 → 3, carta ULTRA no perfil; a vez continua com ele.
{
 const s=nova(),c=ultra(s);
 assert.deepEqual([c.hp,c.maxHp,c.atk,c.baseAtk,c.speed,c.ultraSteps],[1220,1220,100,100,3,0]);
 assert.equal(M.current(s).id,c.id,'a vez continua');
 assert.equal(M.profile(c).face,'assets/ultra-v172/cavaleiro-ultra.webp');
 assert.equal(M.profile(c).breath,0);assert.equal(M.profile(c).cardBadge,'-');assert.equal(M.profile(c).damageReduction,0);
 assert.equal(M.effectiveSpeed(c),3);
 assert(s.events.some(e=>e.text.endsWith('a vida subiu de 720 para 1220 PV, o ataque ficou 100 e a velocidade 3')));
 // +15 a cada 200 PV abaixo dos 1220: 199 não dá; 200 dá +15; 400 dá +30 (uma faixa nova por vez).
 // Dano real, pelo motor (hit): Petra golpeia o Cavaleiro ULTRA (sem redução).
 const petra=s.cards.find(x=>x.name==='Petra');
 c.hp=1221-200;turn(s,petra.id);
 const antes=c.hp;assert(M.attack(s,petra.id,c.id,9,'bot'));
 assert(c.hp<antes);
 const steps=Math.floor((1220-c.hp)/200);
 assert.equal(c.ultraSteps,steps);assert.equal(c.atk,100+15*steps,'ataque com as faixas perdidas');
 assert(steps>=1);
 assert(s.events.some(e=>e.text==='Cavaleiro · ULTRA · '+(steps*200)+' PV perdidos: +'+(15*steps)+' de ataque (100 → '+(100+15*steps)+').'),'registro do ganho');
 // A cura não tira o bônus; só uma faixa nova (maior) dá mais.
 const atk=c.atk;c.hp=1220;turn(s,petra.id);assert(M.attack(s,petra.id,c.id,10,'bot'));
 assert.equal(c.atk,Math.max(atk,100+15*Math.floor((1220-c.hp)/200)),'o bônus não volta com cura');
}
// Entrando ferido: 400 → 900 de 1220 (320 perdidos) já dá +15 (ataque 115).
{
 const s=nova(),c=ultra(s,400);
 assert.deepEqual([c.hp,c.maxHp,c.atk,c.ultraSteps],[900,1220,115,1]);
 const s2=nova(),c2=ultra(s2,100);
 assert.deepEqual([c2.hp,c2.atk,c2.ultraSteps],[600,145,3],'620 perdidos: 3 faixas');
}
// Coletor do movimento: o ganho vai para a arena (ultraGains), com antes e depois.
{
 const s=nova(),c=ultra(s),petra=s.cards.find(x=>x.name==='Petra');
 c.hp=1030;turn(s,petra.id);
 const move=M.resolveHits(s,()=>M.attack(s,petra.id,c.id,9,'bot'));
 assert(move.result);assert.equal(move.ultraGains.length,1);
 const g=move.ultraGains[0];assert.deepEqual([g.id,g.before,g.gain,g.atk],[c.id,100,15*g.steps,100+15*g.steps]);
}
// A rodada nova volta à carta normal (130, velocidade 2, 720, com a armadura).
{
 const s=nova(),c=ultra(s);
 // Só a Petra (sem esquiva nem Parry) com 1 PV: a Scalibur fecha a rodada.
 for(const x of s.cards.filter(x=>x.team==='red'))x.hp=x.name==='Petra'?1:0;
 turn(s,c.id);
 assert(M.attack(s,c.id,s.cards.find(x=>x.name==='Petra').id,11,'player'));
 assert.equal(s.phase,'round-end','a rodada acabou');
 assert(M.continueRound(s,12));
 const k=s.cards.find(x=>x.name==='Cavaleiro');
 assert.deepEqual([!!k.ultra,k.atk,k.speed,k.maxHp],[false,130,2,720],'rodada nova: carta normal');
 assert.equal(M.profile(k).face,'assets/cartas-virgens-v066/cavaleiro.webp');
}
// Arena: a carta ULTRA no lugar da normal, a animação do ataque e a versão.
{
 const ui=read('js/penxy/interface.js'),html=read('arena-batalha.html'),fx=read('js/penxy/cavaleiro-forca.js');
 assert(ui.includes("const face=c.ultra&&c.hp?'ultra':'cavaleiro';"),'troca da carta');
 assert(ui.includes("await Efeitos.cavaleiroForca(card,{...effectOptions(signal),de:gain.before,para:gain.atk,ganho:gain.gain});"),'animação do ataque');
 assert(ui.includes('move?.stunTicks?.length||move?.ultraGains?.length||'),'ganho fora do ataque também é mostrado');
 assert(html.includes('js/penxy/cavaleiro-forca.js?v=1.7.2')&&html.indexOf('cavaleiro-forca.js')<html.indexOf('interface.js'));
 assert(/js\/penxy\/profiles\.js\?v=1\.([7-9]|[1-9]\d)\.\d+/.test(html),'cache js/penxy/profiles.js (1.7.2 ou mais nova)');
 assert(fx.includes('Efeitos.cavaleiroForca = forca;')&&fx.includes("const txt = '+' + ganho + ' ATK!'"));
 assert(/version:'1\.([7-9]|[1-9]\d)\.\d+'/.test(read('js/config.js')));
}
console.log('PASS v1.7.2: Cavaleiro ULTRA com a carta nova do autor (100 de ataque, velocidade 3, 1220, fôlego 0, escudo "-"), +15 de ataque a cada 200 PV perdidos (sem voltar com cura) e a animação do aumento de ataque.');
