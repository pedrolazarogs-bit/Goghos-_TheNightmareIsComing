// Desktop battle rules transcribed from the character sheets. Art is resolved separately.
(function(root){
'use strict';
const rows=[
 ['Penxy','Assombração','Assassin',undefined,'Leva um oponente a outra dimensão. A fila de velocidade continua e os dois só podem atacar um ao outro. O duelo termina com a queda de um dos dois. Se Penxy vencer, escolhe outro alvo.'],
 ['Mike','Retaguarda','Destroyer','rearguard','Anula o dano dos ataques de Assassin.'],
 ['Unicorn','Estrela Celeste','Suporte','celestial','Uma vez por rodada, fortalece outro aliado até o fim da rodada: +90 PV atuais e máximos, +35 de dano e +1 VEL, até 9. Pode atacar depois de conceder a estrela.'],
 ['Zeneerian',"I'm God",'Assassin','immune','Deus primordial: só entra na batalha quando um jogador junta os 3 Fragmentos Primordiais. Presença: o ataque é a própria habilidade e não depende da vez dele. A cada turno corrido, todos os oponentes sofrem 100 de dano, sem esquiva e sem Parry. Tributos: Parry (escudo 5.5: de 1 a 5 no d6, bloqueia o ataque), esquiva de Assassin e ataque crítico (1 ou 2 no d6: +15 em cada oponente). Ignora os efeitos das habilidades de outros personagens.'],
 ['Sheriff · roxo','Na Mira','Destroyer','aim','Entra em campo camuflado. Só atacantes com velocidade igual ou menor que a dele conseguem mirá-lo. Zeneerian ignora a camuflagem. Se for o último vivo da equipe, Striker fica visível para qualquer atacante.','Striker'],
 ['Vaglar · preto','Escrita Mortal','Mago','book','Ao entrar em campo, escolhe e marca um rival. Na sua vez, executa o alvo marcado e marca outro para a próxima vez. Se receber dois ataques consecutivos, o livro elimina Vaglar.','Vaglar'],
 ['Linx','Afiação 5','Fighter','sharpen','As garras causam 45% da vida máxima do alvo.','Linix'],
 ['Draktar','Caça-clisma','Assassin','hunt','Duble Blade causa dois cortes de 70 no mesmo alvo, com defesa separada para cada um. Ao entrar em campo, marca automaticamente uma presa aleatória. Contra ela, causa 240 de dano e tem prioridade na fila. Se a presa cair, a marca passa para outro rival disponível.'],
 ['Elish','Def ou Atk?','Suporte','heal','Atk: ataca um oponente. Def: gasta a ação para curar um aliado pelo valor do ataque básico.'],
 ['Daztirry','Adrenalina Oni','Fighter','oni','Ao sofrer dano fatal, Daztirry permanece imortal por 4 turnos corridos após o turno de ativação e recebe +30 ATQ durante esse período. Ao fim da imortalidade, vira pó.'],
 ['Zuri','Cura Vitalícia','Suporte','zuri','Ataca com a Espada Primordial (90). Uma vez por rodada, pode restaurar completamente a vida de todos os aliados vivos.'],
 ['Rawlin','Estátua','Fighter','stone','Ao entrar em campo, escolhe um rival para tentar petrificá-lo com 1–3 no d6. Na sua vez, despedaça a estátua e tenta petrificar outro rival para a próxima vez. Sem estátua, pode atacar com Oxtail (110) e escolher quem vai tentar petrificar. Um aliado pode libertar a vítima com 1–3 no d6.','Rayvilin'],
 ['Sarck','Jumpscare','Assassin','scare','Se sobreviver ao dano inimigo, elimina o agressor. Dano letal elimina Sarck antes do Jumpscare, mesmo com efeitos aliados que normalmente o deixariam com 1 PV. A carta não tem iniciativa numérica.'],
 ['Zédia','Imortal','Suporte','immortal','Deusa primordial: só entra na batalha quando um jogador junta os 3 Fragmentos Primordiais. Enquanto Zédia estiver viva, seus aliados, exceto Sarck, não podem ser eliminados (VIVA!: ficam com 1 PV). Ela é imune a eliminação instantânea.'],
 ['Fomor','Alma Tomada','Mago','soul','Cada aliado ou rival eliminado concede a Fonior +40 PV atuais e máximos e +5 ATQ por alma.','Fonior'],
 ['Rayyb','Soninho','Suporte','sleep','Uma vez por rodada, faz um rival dormir. Na vez dele, o adormecido rola o d6: com 1 ou 2 acorda e joga; senão, perde a vez.'],
 ['Dashow Only','Player 2','Tank','switch','Na própria vez, troca de lugar com o WOHS, a segunda forma (Assassin, 160 PV, 130 ATQ com o Heart Attack, 7 VEL). Cada forma tem a própria vida; a que sai recupera 15 PV a cada turno corrido, até a vida máxima da carta dela. Se a forma em campo cair, a outra assume o lugar, mas perde a troca.'],
 ['Z-Zus','Meu Herói','Tank','protect','Uma vez por rodada, escolhe um aliado e recebe o dano no lugar dele. Pode atacar depois de escolher. Seu escudo reduz o dano recebido em 20%.'],
 ['P.ULLYS','Ataque Aéreo','Destroyer','air','O míssil causa 300 de dano ao alvo e 60 ao vizinho vivo de cada lado.'],
 ['Eletric','3000W','Mago','electric','Passivo · Dano em área: eletrocuta todos os oponentes em um só golpe.'],
 ['Sam','Mega Combo','Fighter','combo','Role um d6 por golpe. Cada face inédita gera um soco de 40 de dano, com defesa separada. A primeira repetição encerra o combo. Máximo de 6 socos.'],
 ['Endrik','Devorador','Destroyer','shark','Ao cair, o tubarão elimina quem derrotou Endrik se o dado mostrar 1 ou 2.'],
 ['Jonh','Rebelde','Fighter','guitar','Crava a guitarra no alvo. Ela causa 30 de dano por turno corrido e reduz em 65% o dano dos ataques do alvo. Jonh pode recuperar a guitarra ou recuperar e atacar na mesma ação.'],
 ['Barn','Hipnose','Suporte','hypnosis','Barn hipnotiza um oponente e nenhum dos dois age. Na própria vez, o alvo sofre 160 de dano fixo e continua hipnotizado. Barn pode manter a hipnose, trocar de alvo ou encerrá-la.'],
 ['Nully','Corte Preciso','Assassin','katana','Rola o d6: de 1 a 5, o corte causa 50 × o dado (50, 100, 150, 200 ou 250 de dano). Com 6, executa o alvo.'],
 ['Chama','Esquentadinho','Mago','fire','Ao atacar, incendeia o rival por 6 pulsos de 50. Ao sofrer um ataque, queima o agressor por 3 pulsos de 35.'],
 ['Vaglar · azul','Voadora','Fighter','kick','O segundo ataque, a Voadora, causa +80 de dano. Antes do golpe, rola o d6: com 1 ou 2 acerta e atordoa o alvo por 3 turnos corridos; de 3 a 6 erra (sem dano e sem atordoamento).','Stally'],
 ['Petra','Desgaste','Destroyer','wear','Com 180 PV ou mais, tem 7 VEL e 300 ATQ. De 100 a 179, tem 4 VEL e 190 ATQ. Abaixo de 100, tem 2 VEL e 70 ATQ.'],
 ['DD-X','Cardume','Fighter','fish','1 vez por rodada: lança quatro peixes de 70 de dano cada no mesmo alvo, com defesa separada.'],
 ['Cavaleiro','Impenetrável','Tank','armor','Sua armadura celestial bloqueia 70% do dano dos ataques. Modo ULTRA (em teste): na vez dele, gastando 1 Fragmento Primordial, a armadura quebra (sem os 70%), a vida sobe 500 (720 → 1220), o ataque fica 100 e a velocidade 3 até o fim da rodada; a cada 200 PV perdidos, +15 de ataque.'],
 ['Sheriff · verde','Duelista','Assassin','duel','I Magnum: rola um d6; com 1, 2 ou 3 o alvo é eliminado na hora e com 4, 5 ou 6 o tiro passa raspando. Duelista: quem ataca o Sheriff rola um d6; com 1, 2 ou 3 o ataque acerta e com 4, 5 ou 6 o Sheriff saca primeiro e elimina o atacante.','Sheriff'],
 // v1.12.0 (pedido do autor: "Deixe Dabby Edy disponível também no multiplayer"): ficha do autor (habilidade VODU, Passivo).
 // Só entra no Multiplayer local (2 Jogadores Coop e VS); no resto do jogo continua "Em breve".
 ['Dabby Edy','VODU','Suporte','vodu','Crava seu alfinete vodu em um oponente, redirecionando a ele 80% de todo o dano que receber. Sempre que o alvo marcado morrer, poderá escolher um novo oponente.']
];
// v1.12.0: personagens que só entram no Multiplayer local (deck(characters,{multiplayer:true})). Sem a opção, o baralho é
// o de sempre (coleções, Loja, DECK, bots e placar não os veem).
const MULTIPLAYER_ONLY=Object.freeze(['Dabby Edy']);
const absent={
 'Zédia':{maxHp:650,baseAtk:null,hits:1,speed:5,attackName:'—'},
 'Dashow Only':{maxHp:720,baseAtk:150,hits:1,speed:2,breath:0,attackName:'Lazer Descharge'},
 'Petra':{maxHp:220,baseAtk:300,hits:1,speed:7,breath:2,attackName:'Lazer Descharge'},
 // v1.12.0 · números da carta do autor (dabby-edy-carta.webp): VEL 7, fôlego 1, 50 de ataque no "1 Pin" e 350 de vida.
 'Dabby Edy':{maxHp:350,baseAtk:50,hits:1,speed:7,breath:1,attackName:'1 Pin',
  image:'assets/em-breve-v1100/dabby-edy-inteira.webp',portrait:null,queueArt:'assets/em-breve-v1100/dabby-edy-inteira.webp'}
};
const revised={
 'Jonh':{maxHp:580,baseAtk:120,speed:3,breath:4,cardBadge:4},
 'Nully':{maxHp:230,baseAtk:50,breath:2,cardRank:1,attackMark:'!'},
 'Endrik':{speed:6,breath:1},
 'Barn':{maxHp:240,baseAtk:160,speed:4,breath:0,cardBadge:3},
 'Dashow Only':{damageReduction:0.05},
 // v1.4.0 · carta nova da Stally enviada pelo autor: 3 VEL, fôlego 4, escudo de Parry 4, 90 de ataque (Kick) e 530 de vida.
 'Vaglar · azul':{image:'assets/arena/stally.webp',maxHp:530,baseAtk:90,speed:3,breath:4,cardBadge:4},
 'DD-X':{maxHp:530,baseAtk:75,breath:4,cardBadge:3,fishDamage:70,fishHits:4},
 'Draktar':{maxHp:220,speed:9,breath:1,huntDamage:240},
 'P.ULLYS':{areaDamage:60},
 'Fomor':{image:'assets/arena/fonior.webp',maxHp:170,baseAtk:200,speed:4,breath:0},
 'Cavaleiro':{maxHp:720,baseAtk:130,speed:2,breath:5,damageReduction:0.7,sheet:'cavaleiro'},
 'Unicorn':{maxHp:390,baseAtk:50,speed:7,breath:2,cardBadge:1,sheet:'unicorn'},
 'Sam':{maxHp:500,baseAtk:40,hits:1,speed:3,breath:3,attackName:'Punch',cardBadge:5,sheet:'sam'},
 'Linx':{maxHp:570,baseAtk:null,speed:3,breath:3,cardBadge:1,sheet:'linix'},
 'Vaglar · preto':{cardBadge:3,maxHp:230,baseAtk:null,hits:1,breath:12,speed:4,attackName:'Cursed Book'},
 'Z-Zus':{maxHp:870,baseAtk:190,speed:1,breath:4,damageReduction:0.2,sheet:'z-zus'},
 'Penxy':{maxHp:230,baseAtk:140,speed:9,breath:2,sheet:'penxy'},
 // v0.90.1 · ficha do autor: 5 VEL, fôlego 1, mana 3 (Mago), 200 ATK (3000w) e 200 de vida.
 'Eletric':{maxHp:200,baseAtk:200,hits:1,speed:5,breath:1,attackName:'3000w',sheet:'eletric'},
 'Rawlin':{cardBadge:2,maxHp:630,baseAtk:110,speed:3,attackName:'Oxtail'},
 'Zuri':{maxHp:460,baseAtk:90,speed:7,breath:12,attackName:'Primordial Sword'},
 'Daztirry':{cardBadge:3,maxHp:540,baseAtk:150,speed:3},
 'Elish':{maxHp:450,baseAtk:100,speed:7},
 'Petra':{image:'assets/arena/petra.webp',sheet:'petra'},
 'Chama':{image:'assets/arena/chama.webp',maxHp:190,baseAtk:50,hits:6,speed:5,breath:1,cardBadge:3,sheet:'chama'},
 // v0.88.0: cartas dos deuses enviadas pelo autor (versão virgem: o jogo escreve os valores, como nas outras cartas virgens).
 // Zeneerian: 7 VEL, 100 de ataque (Presence), 999 de vida, fôlego 12 e o escudo 5.5. Zédia: sem velocidade ("-"), sem ataque
 // ("- | Nothing"), 999 de vida e fôlego 0.
 'Zeneerian':{face:'assets/arena/deuses/zeneerian-virgem.webp',image:'assets/arena/deuses/zeneerian.webp',portrait:'assets/arena/deuses/zeneerian.webp',queueArt:'assets/arena/deuses/zeneerian.webp',
  maxHp:999,baseAtk:100,hits:1,speed:7,breath:12,attackName:'Presence',cardBadge:'5.5'},
 'Zédia':{face:'assets/arena/deuses/zedia-virgem.webp',image:'assets/arena/deuses/zedia.webp',portrait:'assets/arena/deuses/zedia.webp',queueArt:'assets/arena/deuses/zedia.webp',
  maxHp:999,baseAtk:null,hits:1,speed:null,breath:0,attackName:'Nothing'},
 'Sarck':{image:'assets/arena/sarck.webp',maxHp:260,baseAtk:null,speed:null,breath:0,attackName:'Steel Jaw',sheet:'sarck'},
 // v1.12.0: carta virgem do Dabby Edy (o jogo escreve os valores). redirect: parte do dano recebido que vai para o marcado.
 'Dabby Edy':{face:'assets/em-breve-v1100/dabby-edy-virgem.webp',redirect:0.8,multiplayerOnly:true}
};
// Cartas virgens enviadas pelo autor (v0.66.0): a moldura já traz os ícones; o jogo escreve os valores.
const faces={'Nully':'nully','Jonh':'jonh','Barn':'barn','Unicorn':'unicorn','Sam':'sam','Sarck':'sarck','Mike':'mike','Penxy':'penxy','Sheriff · roxo':'striker','Vaglar · preto':'vaglar-preto','Linx':'linix',
 'Draktar':'draktar','Elish':'elish','Daztirry':'daztirry','Zuri':'zuri','Rawlin':'rayvilin','Fomor':'fonior','Dashow Only':'dashow-only','Z-Zus':'z-zus','P.ULLYS':'pullys',
 'Eletric':'eletric','Endrik':'endrik','Chama':'chama','Petra':'petra','DD-X':'dd-x','Cavaleiro':'cavaleiro','Sheriff · verde':'sheriff-verde'};
// Segunda forma (v0.74.0): carta do WOHS enviada pelo autor. Não entra na seleção; só aparece pela troca do Dashow Only.
// Valores impressos na carta: 160 de vida, 130 de ataque (I Heart Attack), 7 de velocidade, fôlego 10 e losango de Assassin.
// Nome, nome do ataque e fôlego vêm impressos na arte; velocidade, ataque e vida são escritos pelo jogo.
const secondForms={'Dashow Only':{name:'WOHS',role:'Assassin',maxHp:160,baseAtk:130,hits:1,speed:7,breath:10,attackName:'Heart Attack',damageReduction:0,
 face:'assets/cartas-virgens-v066/wohs.webp',image:'assets/cartas-virgens-v066/wohs.webp',portrait:'assets/cartas-virgens-v066/wohs.webp',queueArt:null,sheet:null,printed:['name','attackName','breath']}};
// Modo ULTRA (v1.7.2): carta ULTRA do Cavaleiro enviada pelo autor (arte nova, sem números). Valores da carta: 100 de ataque
// (| Scalibur), 1220 de vida, fôlego 0 e o escudo "-" (sem a redução de 70%); velocidade 3 (a arte traz 2, o autor
// corrigiu). Só aparece no ULTRA; o jogo escreve os valores (o ataque sobe +15 a cada 200 PV perdidos).
const ultraForms={'Cavaleiro':{face:'assets/ultra-v172/cavaleiro-ultra.webp',maxHp:1220,baseAtk:100,speed:3,breath:0,cardBadge:'-',damageReduction:0}};
function deck(characters,{multiplayer=false}={}){
 const names=['Unicorn','Sam','Sarck','Nully','Mike','Penxy',...rows.map(row=>row[0])].filter(name=>multiplayer||!MULTIPLAYER_ONLY.includes(name));
 return [...new Set(names)].map(source=>{
  const index=characters.findIndex(c=>c.name===source),base=characters[index]||absent[source];
  const [,title,role,skill,description,alias]=rows.find(row=>row[0]===source)||[];
  const face=faces[source]?'assets/cartas-virgens-v066/'+faces[source]+'.webp':(revised[source]?.face||null);
  return {...base,...revised[source],face,index,name:alias||source,title,role:role||({Unicorn:'Suporte',Mike:'Destroyer',Penxy:'Assassin'})[source],skill,description,...(secondForms[source]?{secondForm:secondForms[source]}:{}),...(ultraForms[source]?{ultraForm:ultraForms[source]}:{})};
 });
}
if(typeof module!=='undefined'&&module.exports)module.exports=deck;else root.GoghosProfileDeck=deck;
})(globalThis);
