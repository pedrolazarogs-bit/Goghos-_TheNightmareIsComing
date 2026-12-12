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
const ataqueTexto=c=>c.ataque===null||c.ataque===undefined?'—':c.golpes>1?c.golpes+'×'+c.ataque:String(c.ataque);
const api=Object.freeze({personagens,porNome,ataqueTexto,CLASSES,INTEIRAS});
if(isNode)module.exports=api;else root.GoghosCatalogo=api;
})(globalThis);
