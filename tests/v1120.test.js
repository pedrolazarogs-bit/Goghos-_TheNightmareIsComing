// v1.12.0 (pedido do autor): "Deixe Babby Edy disponivel tbm no multiplayer".
//  · Dabby Edy entra na arena só no Multiplayer local (2 Jogadores Coop e VS), com a ficha do autor da v1.10.0:
//    Suporte, 350 de vida, 50 de ataque (1 Pin), velocidade 7, fôlego 1, VODU passivo.
//  · VODU: crava o alfinete num oponente e 80% de todo o dano que o Dabby recebe vai para o marcado; quando o marcado
//    morre, ele escolhe um novo oponente (quem joga escolhe na tela; o bot, o de mais vida).
//  · No 1 Jogador, no Desafio, na Loja, no DECK e no Recruta fora do Multiplayer local ele continua Em breve.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const memoria={};
globalThis.localStorage={getItem:k=>memoria[k]??null,setItem:(k,v)=>{memoria[k]=String(v);},removeItem:k=>{delete memoria[k];}};
const M=require('../js/penxy/battle.js'),buildDeck=require('../js/penxy/profiles.js'),S=require('../js/selecao/modelo.js');
const D=M.roster.indexOf('Dabby Edy'),idx=n=>M.roster.indexOf(n);
const card=(s,id)=>s.cards.find(c=>c.id===id);
const marcados=s=>s.cards.filter(c=>c.status.some(e=>e.type==='vodu')).map(c=>c.id);
// Coloca a carta na vez (sem rolar o resto do turno).
function vez(s,id){s.order=[id,...s.order.filter(x=>x!==id)];s.cursor=0;s.pendingTurn=null;}

// ---------- Baralho: só a arena (Multiplayer local) traz o Dabby ----------
{
 const chars=require('../js/lab/characters.js');
 const base=buildDeck(chars.characters||chars),arena=buildDeck(chars.characters||chars,{multiplayer:true});
 assert.equal(base.length,31,'baralho de sempre (placar, catálogo) sem o Dabby');
 assert(!base.some(c=>c.name==='Dabby Edy'));
 assert.equal(arena.length,32);assert.equal(M.deck.length,32);assert.equal(D,31,'Dabby no fim do baralho da arena');
 const d=M.deck[D];
 assert.deepEqual([d.role,d.skill,d.maxHp,d.baseAtk,d.hits,d.speed,d.breath,d.attackName,d.redirect,d.multiplayerOnly],
  ['Suporte','vodu',350,50,1,7,1,'1 Pin',0.8,true],'números impressos na carta do autor');
 assert.equal(d.face,'assets/em-breve-v1100/dabby-edy-virgem.webp');
 assert.match(d.description,/alfinete vodu.*80% de todo o dano.*alvo marcado morrer.*novo oponente/);
 for(const f of ['dabby-edy-virgem.webp','dabby-edy-inteira.webp','dabby-edy-vodu.webp','dabby-edy-carta.webp'])assert(fs.existsSync(path.join(__dirname,'..','assets/em-breve-v1100',f)),f);
}

// ---------- Início: só no Multiplayer local ----------
{
 const lineup={blue:[D,1,2,3],red:[4,5,7,8]};
 assert.equal(M.start(M.create(),0,{...lineup,player:'blue-0'}),false,'1 Jogador recusa o Dabby');
 assert.equal(M.start(M.create(),0,D),false,'escolha solta do Dabby no 1 Jogador');
 assert.equal(M.start(M.create(),0,{blue:[0,1,2,3],red:[D,5,7,8],player:'blue-0'}),false,'nem como rival bot no 1 Jogador');
 for(const player2 of ['blue-1','red-0']){
  const s=M.create();assert(M.start(s,0,{...lineup,player:'blue-0',player2}),'Multiplayer local aceita ('+player2+')');
  assert(s.local,'partida local');
 }
 // Sorteios do 1 Jogador nunca trazem o Dabby.
 for(let i=0;i<40;i++){const s=M.create();assert(M.start(s,0,i%31));assert(![...s.lineups.blue,...s.lineups.red].includes(D),'sorteio sem o Dabby');}
}

// ---------- VODU: quem joga escolhe o alvo; o bot crava no de mais vida ----------
{
 const s=M.create();
 assert(M.start(s,0,{blue:[D,1,2,3],red:[4,5,idx('Striker'),8],player:'blue-0',player2:'red-0'}));
 const p=M.targetPrompt(s);
 assert(p&&p.source.id==='blue-0'&&p.kind==='vodu','o Jogador 1 escolhe onde cravar o alfinete');
 assert(!p.targets.some(c=>c.team==='blue'),'só oponentes');
 assert(M.chooseTarget(s,'blue-0','red-1',1));
 assert.deepEqual(marcados(s),['red-1']);
 assert(s.events.some(e=>/Dabby Edy · VODU → /.test(e.text)));
 assert.equal(M.targetPrompt(s),null);
 // Bot Dabby (o outro lado) crava no rival de mais vida.
 const t=M.create();
 assert(M.start(t,0,{blue:[0,1,2,3],red:[D,5,7,8],player:'blue-0',player2:'blue-1'}));
 const alvo=marcados(t)[0],vivos=t.cards.filter(c=>c.team==='blue');
 assert.equal(card(t,alvo).hp,Math.max(...vivos.map(c=>c.hp)),'bot crava no oponente com mais vida');
}

// ---------- 80% do dano vai para o marcado; o Dabby leva o resto ----------
{
 const s=M.create();
 assert(M.start(s,0,{blue:[D,1,2,3],red:[idx('Mike'),5,7,8],player:'blue-0',player2:'red-0'}));
 assert(M.chooseTarget(s,'blue-0','red-1',1));
 const dabby=card(s,'blue-0'),mark=card(s,'red-1'),hp=mark.hp;
 vez(s,'red-0');
 const r=M.attack(s,'red-0','blue-0',5,'player');
 const total=r.damage+(hp-mark.hp);
 assert(total>0);
 assert.equal(hp-mark.hp,Math.round(total*0.8),'80% no marcado');
 assert.equal(350-dabby.hp,total-Math.round(total*0.8),'20% no Dabby');
 assert(s.events.some(e=>e.type==='VODU'&&/redirecionou \d+ de dano para /.test(e.text)));
 // O lance registra o redirecionamento para a arena animar.
 const u=M.create();
 assert(M.start(u,0,{blue:[D,1,2,3],red:[idx('Mike'),5,7,8],player:'blue-0',player2:'red-0'}));
 assert(M.chooseTarget(u,'blue-0','red-3',1),'Vaglar marcado (o Striker camuflado não pode)');vez(u,'red-0');
 const move=M.resolveHits(u,()=>M.attack(u,'red-0','blue-0',5,'player'));
 assert.equal(move.vodu.length>0,true,'move.vodu');
 const v=move.vodu[0];
 assert.deepEqual([v.source,v.target,v.from],['blue-0','red-3','red-0']);
 assert.equal(v.damage+v.suffered,v.total);
}

// ---------- O marcado morre: o alfinete volta e o Dabby escolhe outro ----------
{
 // Pelo próprio alfinete (quem joga escolhe; o anterior fica de fora quando há outro).
 const s=M.create();
 assert(M.start(s,0,{blue:[D,1,2,3],red:[idx('Mike'),5,7,8],player:'blue-0',player2:'red-0'}));
 assert(M.chooseTarget(s,'blue-0','red-1',1));
 const mark=card(s,'red-1');mark.hp=5;
 vez(s,'red-0');M.attack(s,'red-0','blue-0',5,'player');
 assert.equal(mark.hp,0,'o marcado caiu pelo alfinete');
 assert.deepEqual(marcados(s).filter(id=>card(s,id).hp),[],'sem alfinete em ninguém vivo');
 const p=M.targetPrompt(s);
 assert(p&&p.source.id==='blue-0'&&p.kind==='vodu','o Jogador 1 escolhe o novo oponente');
 assert(!p.targets.some(c=>c.id==='red-1'));
 assert(M.chooseTarget(s,'blue-0',p.targets[0].id,9));
 assert.deepEqual(marcados(s).filter(id=>card(s,id).hp),[p.targets[0].id]);
 // Por qualquer outro golpe: o bot Dabby crava na hora no de mais vida, depois do registro da queda.
 const t=M.create();
 assert(M.start(t,0,{blue:[idx('Elish'),idx('Petra'),idx('Zuri'),idx('Chama')],red:[D,idx('Mike'),7,8],player:'blue-0',player2:'blue-1'}));
 const antes=marcados(t)[0],alvo=card(t,antes);
 alvo.hp=1;vez(t,'red-1');
 assert(M.attack(t,'red-1',antes,3,'bot'));
 assert.equal(alvo.hp,0,'o marcado caiu pelo golpe do Mike');
 const novo=marcados(t).filter(id=>card(t,id).hp);
 assert.equal(novo.length,1,'novo alvo na hora');assert.notEqual(novo[0],antes);
 const vivos=t.cards.filter(c=>c.team==='blue'&&c.hp);
 assert.equal(card(t,novo[0]).hp,Math.max(...vivos.map(c=>c.hp)),'de novo o de mais vida');
 const textos=t.events.map(e=>e.text),queda=textos.findIndex(x=>x===alvo.name+' foi eliminado.'),nova=textos.findIndex(x=>/Dabby Edy · VODU → /.test(x));
 assert(queda>=0&&nova>=0&&nova<queda,'a nova marca vem depois da queda no registro');
}

// ---------- Dabby fora: o alfinete sai do marcado ----------
{
 const s=M.create();
 assert(M.start(s,0,{blue:[D,1,2,3],red:[idx('Mike'),5,7,8],player:'blue-0',player2:'red-0'}));
 assert(M.chooseTarget(s,'blue-0','red-1',1));
 const dabby=card(s,'blue-0');dabby.hp=1;
 card(s,'red-1').hp=999;   // o marcado aguenta a parte dele
 vez(s,'red-0');M.attack(s,'red-0','blue-0',5,'player');
 assert.equal(dabby.hp,0,'Dabby caiu');
 assert.deepEqual(marcados(s),[],'o alfinete saiu com o Dabby');
}

// ---------- Recruta: o Dabby só vem no Multiplayer local ----------
{
 const b=read('js/penxy/battle.js');
 assert(b.includes("const excluded=new Set([...GOD_ARTS,...(s.local?[]:MULTIPLAYER_ARTS),"),'Recruta fora do local sem o Dabby');
 assert(b.includes('if(!(drafted&&!challenge&&choice.player2)&&[...lineups.blue,...lineups.red].some(n=>MULTIPLAYER_ARTS.includes(n)))return false;'));
}

// ---------- Seleção: EM BREVE fora do Multiplayer local ----------
{
 for(const mode of ['solo']){
  const s=S.create(M.deck,{mode,banimentos:false});
  assert.equal(S.statusOf(s,D).type,'soon',mode+': EM BREVE');
  assert(!S.available(s).includes(D));
 }
 const ch=S.create(M.deck,{mode:'desafio'});
 assert.equal(S.statusOf(ch,D)?.type,'soon','Desafio: EM BREVE');
 for(const mode of ['mesmo','separados']){
  const s=S.create(M.deck,{mode,banimentos:false});
  assert.equal(S.statusOf(s,D),null,mode+': livre');
  assert(S.available(s).includes(D),mode+': pode ser escolhido');
 }
 const tela=read('js/selecao/tela.js'),css=read('css/selecao.css');
 assert(tela.includes("'Dabby Edy':['assets/em-breve-v1100/dabby-edy-inteira.webp',516,640]"),'arte inteira na vaga');
 assert(tela.includes('só no Multiplayer local (2 Jogadores Coop e VS)'));
 assert(css.includes('.sel-pick[data-status=soon]'));
 assert(tela.includes("&&S.statusOf(st,index)?.type!=='soon';}"),'EM BREVE não é "bloqueado na coleção"');
 assert(tela.includes("' chega em breve! Por enquanto, só no Multiplayer local (2 Jogadores).'"),'o clique no 1 Jogador explica');
}

// ---------- Arena: estrela, efeitos do autor e cache ----------
{
 globalThis.window=globalThis;require('../js/penxy/ability-icons.js');
 assert.equal(globalThis.GoghosAbilityIcons.forCard({skill:'vodu',name:'Dabby Edy'}),'assets/em-breve-v1100/dabby-edy-vodu.webp');
 const ui=read('js/penxy/interface.js');
 assert(ui.includes('async function presentVodu(move,signal)')&&ui.includes('function syncVodu()'));
 assert(ui.includes("if(fullEffects()&&window.Efeitos?.dabby)for(const v of move.vodu||[])if(v.defeated)cardElement(v.target)?.classList.add('falling');"),'o marcado fica à vista até o alfinete chegar');
 assert(ui.includes("'VODU · '+source.name+' crava o alfinete em quem?'"));
 const fx=read('js/penxy/dabby-efeitos.js');
 for(const k of ['ataque','vodu','redirecionar','soltar','marcar','marcado','remover'])assert(new RegExp('\\b'+k+'\\b').test(fx),k);
 const html=read('arena-batalha.html');
 for(const f of ['js/penxy/battle.js?v=1.12.0','js/penxy/interface.js?v=1.12.1','js/penxy/profiles.js?v=1.12.0','js/penxy/ability-icons.js?v=1.12.0','js/penxy/dabby-efeitos.js?v=1.12.0','js/selecao/tela.js?v=1.12.0','js/selecao/modelo.js?v=1.12.0','css/selecao.css?v=1.12.0'])assert(html.includes(f),f);
 assert(html.indexOf('ddx-efeitos.js')<html.indexOf('dabby-efeitos.js')&&html.indexOf('dabby-efeitos.js')<html.indexOf('js/penxy/interface.js'));
 // v1.12.1: versões mais novas também valem (a config acompanha o package.json).
 const versao=JSON.parse(read('package.json')).version;
 assert.match(versao,/^1\.(1[2-9]|[2-9]\d)\.\d+$/);
 assert(read('js/config.js').includes("version:'"+versao+"'"));
}
console.log('PASS v1.12.0: Dabby Edy (VODU) jogável no Multiplayer local; Em breve no resto.');
