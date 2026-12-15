/* GOGHOS · Catálogo de personagens da coleção (v1.0.0), usado pela Loja e pelo DECK.
   Junta a ficha de batalha (GoghosProfileDeck: vida, ataque, golpes, velocidade, fôlego, classe e habilidade) com a
   raridade e o preço da economia (GoghosEconomia/GoghosConta) e a arte de cada um: a arte inteira da seleção quando
   existe e, se não, a carta virgem. Os números exibidos saem da mesma ficha que o combate usa.
   Os tributos de classe são os do motor (js/penxy/battle.js): Parry do Fighter, esquiva do Assassin, +15 do Destroyer,
   cura do Suporte, mana do Mago e redução de dano do Tank. */
(function(root){
'use strict';
const isNode=typeof module!=='undefined'&&module.exports;
const req=(nome,caminho)=>root[nome]||(isNode?require(caminho):null);
// Mesmas artes inteiras da tela de seleção (js/selecao/tela.js). Draktar, Z-Zus e Eletric ainda não têm: usam a carta.
const INTEIRAS=Object.freeze({
 Sam:'assets/selecao-v098/sam.webp',Zuri:'assets/selecao-v098/zuri.webp',Mike:'assets/selecao-v098/mike.webp',Unicorn:'assets/selecao-v098/unicorn.webp',
 Nully:'assets/selecao-v098/nully.webp',Sarck:'assets/selecao-v098/sarck.webp',Penxy:'assets/selecao-v098/penxy.webp',Daztirry:'assets/selecao-v098/daztirry.webp',
 Chama:'assets/selecao-v098/chama.webp',Petra:'assets/selecao-v099/petra.webp',Barn:'assets/selecao-v099/barn.webp',Sheriff:'assets/selecao-v099/sheriff.webp',
 Striker:'assets/selecao-v099/striker.webp',Rayvilin:'assets/selecao-v099/rayvilin.webp',Jonh:'assets/selecao-v099/jonh.webp',Elish:'assets/selecao-v099/elish.webp',
 Fonior:'assets/selecao-v099/fonior.webp','DD-X':'assets/selecao-v099/ddx.webp',Cavaleiro:'assets/selecao-v099/cavaleiro.webp','P.ULLYS':'assets/selecao-v099/pullys.webp',
 Linix:'assets/selecao-v099/linix.webp',Vaglar:'assets/selecao-v099/vaglar.webp',Stally:'assets/selecao-v099/stally.webp',Rayyb:'assets/selecao-v099/rayyb.webp',
 'Dashow Only':'assets/selecao-v099/dashow.webp',Endrik:'assets/selecao-v099/endrik.webp'
});
const CLASSES=Object.freeze(['Fighter','Assassin','Destroyer','Tank','Suporte','Mago']);
function tributos(c){
 const lista=[];
 if(c.role==='Fighter'){const n=Number(c.cardBadge);lista.push(n?'Parry: bloqueia o golpe com 1–'+n+' no d6, no máximo 3 vezes seguidas; no golpe seguinte a postura quebra e ele sofre o dano, depois volta a defender. O Destroyer ignora o Parry.':'Parry: sem escudo impresso na carta, não bloqueia.');}
 if(c.role==='Assassin'&&c.skill!=='duel')lista.push('Esquiva: mais rápido que o atacante, esquiva com d6 até a vantagem de VEL (6 ou mais é automática). Não esquiva de Mago.');
 if(c.skill==='duel')lista.push('Duelista no lugar da esquiva: quem o ataca rola o d6; com 4, 5 ou 6 o Sheriff saca primeiro.');
 if(c.role==='Destroyer')lista.push('Fúria: ao atacar, com 1 ou 2 no d6 o golpe causa +15 de dano. Ignora o Parry.');
 if(c.role==='Suporte')lista.push('A cada dois turnos corridos, recupera 7% da vida máxima.');
 if(c.role==='Mago')lista.push('Mana: até 3, +1 a cada dois turnos corridos. O ataque gasta 1; cada mana extra dá +10%.');
 if(c.damageReduction)lista.push('Escudo: reduz o dano recebido em '+Math.round(c.damageReduction*100)+'%.');
 return lista;
}
let cache=null;
function personagens(){
 if(cache)return cache;
 const C=req('GoghosConta','./conta'),chars=req('GoghosCharacters','../lab/characters'),deckDe=req('GoghosProfileDeck','../penxy/profiles');
 if(!C||!chars||!deckDe)return [];
 const E=req('GoghosEconomia','./economia'),ordem=C.RARIDADES.map(r=>r.id);
 cache=Object.freeze(deckDe(chars).filter(c=>C.colecionavel(c.name)).map(c=>Object.freeze({
  nome:c.name,classe:c.role,habilidade:c.title||'',descricao:c.description||'',ataqueNome:c.attackName||'',
  vida:c.maxHp,ataque:c.baseAtk,golpes:c.hits||1,velocidade:c.speed,folego:c.breath,
  carta:c.face||c.image||null,arte:INTEIRAS[c.name]||c.face||c.image||null,inteira:!!INTEIRAS[c.name],
  raridade:C.raridade(c.name),preco:C.precoPersonagem(c.name),inicial:E.INICIAL.personagens.includes(c.name),
  tributos:Object.freeze(tributos(c))
 })).sort((a,b)=>ordem.indexOf(a.raridade)-ordem.indexOf(b.raridade)||a.nome.localeCompare(b.nome,'pt-BR')));
 return cache;
}
const porNome=nome=>personagens().find(c=>c.nome===nome)||null;
// v1.10.0 · Em breve: personagens anunciados pelo autor. Aparecem na seleção, na Loja e no DECK com a carta, a arte e a
// ficha enviadas (números conferidos na carta: VEL 7, Fôlego 1, 50 Atk no "1 Pin", 350 Life), mas ainda não entram na
// coleção, na compra direta, nos Boosters nem no combate: sem preço e sem botão de compra. Os efeitos dele já estão em
// js/penxy/dabby-efeitos.js (do autor), à espera da entrada no combate.
const EM_BREVE=Object.freeze([Object.freeze({
 nome:'Dabby Edy',classe:'Suporte',habilidade:'VODU',habilidadeTipo:'Passivo',ataqueNome:'1 Pin',
 descricao:'Crava seu alfinete vodu em um oponente, redirecionando a ele 80% de todo o dano que receber. Sempre que o alvo marcado morrer, poderá escolher um novo oponente.',
 historia:'Após ser brutalmente torturado e assassinado por THUZI, DABBY EDY teve sua alma aprisionada em um boneco vodu. Consumido pelo ódio e pela sede de vingança, agora persegue seu assassino ao lado de SALLY SUNC, por onde quer que ele vá. Somente a morte de THUZI poderá romper sua maldição e libertar sua alma.',
 vida:350,ataque:50,golpes:1,velocidade:7,folego:1,redireciona:0.8,
 info:Object.freeze(['Mecânica++','Suporte+']),dicas:Object.freeze(['Bom contra oponentes com alto HP']),dificuldade:'Average',
 carta:'assets/em-breve-v1100/dabby-edy-carta.webp',virgem:'assets/em-breve-v1100/dabby-edy-virgem.webp',
 arte:'assets/em-breve-v1100/dabby-edy-inteira.webp',estrela:'assets/em-breve-v1100/dabby-edy-vodu.webp',inteira:true,
 emBreve:true,raridade:null,preco:null,inicial:false,tributos:Object.freeze(tributos({role:'Suporte'}))
})]);
const emBreve=()=>EM_BREVE;
const emBreveDe=nome=>EM_BREVE.find(c=>c.nome===nome)||null;
const ataqueTexto=c=>c.ataque===null||c.ataque===undefined?'—':c.golpes>1?c.golpes+'×'+c.ataque:String(c.ataque);
const api=Object.freeze({personagens,porNome,ataqueTexto,CLASSES,INTEIRAS,EM_BREVE,emBreve,emBreveDe});
if(isNode)module.exports=api;else root.GoghosCatalogo=api;
})(globalThis);
