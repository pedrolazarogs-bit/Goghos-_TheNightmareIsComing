/* GOGHOS · Configuração central da economia e da progressão (v1.0.0).
   Todos os preços, recompensas, chances e requisitos do jogo ficam aqui. Os outros módulos (conta, loja, boosters,
   estatísticas, ranking e bots) só leem estes valores; para rebalancear, mude este arquivo.

   Preços dos personagens e dos Boosters de personagem: tabela enviada pelo autor (v1.0.0).
     Comum 700 · Raro 1.500 · Épico 3.500 · Mítico 6.500 · Lendário 12.500 · Secreto 30.000
     Basic 1.000 (Comum–Épico) · Premium 4.500 (Raro–Lendário) · Ultimate 10.000 (Épico–Secreto), com as chances da tabela.
   PENDENTE (aguardando o autor): a regra de compensação
   por personagem repetido (por enquanto o Booster só traz personagens ainda bloqueados, como o Booster de apoio).

   Recompensas por partida (antes → agora). D = desempenho de 0 a 100 da tela de estatísticas.
     v0.90.0–v0.99.13 (uma regra só):
       vitória  moedas 60 + 0,9·D · XP 25 + 0,45·D · troféus +(20 + D/5)
       derrota  moedas 20 + 0,5·D · XP 5 + 0,2·D  · troféus −(45 − D/3)
     v1.0.0 · Casual (o caminho até o Ranked: perde pouco troféu na derrota):
       vitória  moedas 45 + 0,6·D  · XP 25 + 0,45·D · troféus +(30 + D/4)
       derrota  moedas 15 + 0,35·D · XP 5 + 0,2·D  · troféus −max(2, 12 − D/10)
       Teto: o Casual leva os troféus no máximo até 1.751 (o necessário para o Ranked); acima disso, só o Ranked mexe nos
       troféus (sem o teto, o Casual inflaria o ranking, porque perde pouco na derrota).
     v1.0.0 · Ranked (competitivo: troféus simétricos e 25% a mais de moedas):
       vitória  moedas (45 + 0,6·D)·1,25  · XP 25 + 0,45·D · troféus +(20 + D/5)
       derrota  moedas (15 + 0,35·D)·1,25 · XP 5 + 0,2·D  · troféus −(34 − D/5)
     Com D = 50: vitória Casual +75 moedas (antes +105); derrota Casual +33 moedas (antes +45).

   Boosters de apoio (antes → agora): Booster de Apoio 100 → 150 (o primeiro continua grátis); Brilhante 250 → 400.
   Cosméticos: até a v0.99.13 não havia cosmético à venda (o menu só contava "Visuais"). O catálogo da v1.0.0 nasce caro,
   na faixa de preço de um personagem Comum a Mítico, para não competir com a coleção de personagens. */
(function(root){
'use strict';
const deepFreeze=value=>{if(value&&typeof value==='object'&&!Object.isFrozen(value)){Object.freeze(value);for(const v of Object.values(value))deepFreeze(v);}return value;};

// Versão dos dados salvos. RESET_DADOS muda só quando a progressão precisa recomeçar do zero (como na v1.0.0); mudanças de
// formato futuras devem migrar os dados, sem apagar nada.
const DADOS={versao:1,reset:'v1.0.0'};

const RARIDADES_PERSONAGEM=[
 // v1.0.1: Inicial são os três personagens que toda conta já tem (Mike, Stally e Elish); não são vendidos nem sorteados.
 {id:'inicial',nome:'Inicial',cor:'#d9e1ee'},
 // Comum, Raro, Épico e Lendário com as mesmas cores das cartas de apoio (v0.99.13); Mítico e Secreto são novas.
 {id:'comum',nome:'Comum',cor:'#5aa8ff'},
 {id:'raro',nome:'Raro',cor:'#41e087'},
 {id:'epico',nome:'Épico',cor:'#b45cff'},
 {id:'mitico',nome:'Mítico',cor:'#ff4d6d'},
 {id:'lendario',nome:'Lendário',cor:'#ffd84a'},
 {id:'secreto',nome:'Secreto',cor:'#7dffe0'}
];
// Preço de compra direta de cada raridade (tabela do autor).
const PRECO_PERSONAGEM={comum:700,raro:1500,epico:3500,mitico:6500,lendario:12500,secreto:30000};
// Raridade de cada personagem colecionável (nomes da seleção): lista do autor (v1.0.1). Nenhum personagem é Comum
// nesta lista, então o Basic Booster sorteia entre Raro e Épico (as chances se redistribuem). Os deuses (Zeneerian e
// Zédia) não entram na coleção: só chegam à batalha pelos 3 Fragmentos Primordiais.
const RARIDADE_DE={
 'Mike':'inicial','Elish':'inicial','Stally':'inicial',
 'DD-X':'raro','Eletric':'raro','Unicorn':'raro',
 'Striker':'epico','Jonh':'epico',
 'Endrik':'mitico','Barn':'mitico','Chama':'mitico','Fonior':'mitico','Sheriff':'mitico','Draktar':'mitico',
 'P.ULLYS':'lendario','Rayyb':'lendario','Sam':'lendario','Linix':'lendario','Cavaleiro':'lendario','Petra':'lendario',
 'Rayvilin':'lendario','Nully':'lendario','Z-Zus':'lendario','Dashow Only':'lendario','Sarck':'lendario','Penxy':'lendario',
 'Zuri':'secreto','Daztirry':'secreto','Vaglar':'secreto'
};
// Boosters de personagem: um personagem por Booster, com as chances da tabela do autor (em %).
const BOOSTERS_PERSONAGEM={
 basic:{id:'basic',nome:'Basic Booster',preco:1000,chances:{comum:65,raro:30,epico:5},frase:'Comum até Épico.'},
 premium:{id:'premium',nome:'Premium Booster',preco:4500,chances:{raro:40,epico:35,mitico:20,lendario:5},frase:'Raro até Lendário.'},
 ultimate:{id:'ultimate',nome:'Ultimate Booster',preco:10000,chances:{epico:45,mitico:30,lendario:22,secreto:3},frase:'Épico até Secreto.'}
};
// PENDENTE: regra de compensação por personagem repetido. permitir:false → o Booster só sorteia personagens bloqueados
// (as chances são redistribuídas entre as raridades que ainda têm personagem para liberar). Com permitir:true, um
// repetido devolve "reembolso" moedas (0 até o autor definir).
const DUPLICADOS={permitir:false,reembolso:0};

// Boosters de cartas de apoio (o sistema da v0.99.13, com preços novos).
// v1.0.1 (balanceamento): chances FIXAS por Booster, em %. Antes (pesos 55/26/14/5) a chance se redistribuía entre as
// raridades que ainda tinham carta bloqueada; como as duas Comuns já vêm na conta e 4 das 7 cartas restantes são
// Lendárias, a conta nova via 11% de Lendária no de Apoio e 26% no Brilhante, e depois de 3 ou 4 pacotes só sobravam
// Lendárias (100%). Agora a raridade sorteada segue a tabela: se ainda houver carta bloqueada dela, vem uma nova; se
// não, vem uma carta repetida dessa raridade, que devolve moedas (REPETIDA_APOIO). O primeiro Booster (grátis) sempre
// traz uma carta nova.
const BOOSTERS_APOIO={
 apoio:{id:'apoio',nome:'Booster de Apoio',preco:150,min:'comum',chances:{comum:45,raro:35,epico:16,lendario:4},frase:'Qualquer raridade. O primeiro é grátis.',primeiroGratis:true},
 brilhante:{id:'brilhante',nome:'Booster Brilhante',preco:400,min:'epico',chances:{epico:85,lendario:15},frase:'Só cartas Épicas ou Lendárias.'}
};
// Moedas devolvidas por carta de apoio repetida, por raridade.
const REPETIDA_APOIO={comum:40,raro:60,epico:120,lendario:200};
// Pesos de referência das raridades de apoio (os do Booster de Apoio).
const PESOS_APOIO=BOOSTERS_APOIO.apoio.chances;

// Cosméticos: títulos (aparecem no perfil do menu e no Ranking) e molduras (o quadro do perfil e do retrato no Ranking).
// "Vigilante" e a moldura Clássica são de graça e já começam na conta.
const COSMETICOS=[
 {id:'titulo-vigilante',tipo:'titulo',nome:'Vigilante',raridade:'comum',preco:0,inicial:true,texto:'Vigilante'},
 {id:'titulo-cacador',tipo:'titulo',nome:'Caçador de Pesadelos',raridade:'raro',preco:900,texto:'Caçador de Pesadelos'},
 {id:'titulo-mestre',tipo:'titulo',nome:'Mestre dos Apoios',raridade:'epico',preco:1800,texto:'Mestre dos Apoios'},
 {id:'titulo-lenda',tipo:'titulo',nome:'Lenda da Arena',raridade:'lendario',preco:4200,texto:'Lenda da Arena'},
 {id:'moldura-classica',tipo:'moldura',nome:'Moldura Clássica',raridade:'comum',preco:0,inicial:true,filtro:'none',brilho:'#ffffff'},
 {id:'moldura-dourada',tipo:'moldura',nome:'Moldura Dourada',raridade:'raro',preco:1600,filtro:'sepia(1) saturate(3.2) brightness(1.08) hue-rotate(-8deg)',brilho:'#ffd34a'},
 {id:'moldura-sangue',tipo:'moldura',nome:'Moldura de Sangue',raridade:'epico',preco:2800,filtro:'sepia(1) saturate(5) hue-rotate(-40deg) brightness(.92)',brilho:'#ff3150'},
 {id:'moldura-abissal',tipo:'moldura',nome:'Moldura Abissal',raridade:'mitico',preco:4800,filtro:'sepia(1) saturate(4) hue-rotate(205deg) brightness(.9)',brilho:'#5d7bff'},
 {id:'moldura-prisma',tipo:'moldura',nome:'Moldura Prisma',raridade:'lendario',preco:7500,filtro:'saturate(2.2) hue-rotate(140deg) brightness(1.1)',brilho:'#7dffe0',prisma:true}
];

// Recompensas: base + por·D, arredondado. ranked.moedas multiplica as moedas do Casual.
const RECOMPENSAS={
 casual:{
  vitoria:{moedas:[45,.6],xp:[25,.45],trofeus:[30,.25]},
  derrota:{moedas:[15,.35],xp:[5,.2],trofeus:[-12,.1],trofeusMinimo:2},
  tetoTrofeus:1751
 },
 ranked:{
  vitoria:{moedas:[45,.6],xp:[25,.45],trofeus:[20,.2]},
  derrota:{moedas:[15,.35],xp:[5,.2],trofeus:[-34,.2],trofeusMinimo:0},
  multiplicadorMoedas:1.25
 }
};

// Conta nova: 0 moedas, 0 troféus, os 3 personagens e as 2 cartas de apoio iniciais.
const INICIAL={personagens:['Mike','Stally','Elish'],apoios:['bandeide','na-moleira']};
// Ranked: troféus acima de 1.750 e pelo menos 7 personagens, ao mesmo tempo. Banimentos só no Ranked: 2 por Líder.
const RANKED={trofeusAcimaDe:1750,personagens:7,banimentosPorLider:2};

// Bots: contas simuladas com a mesma regra de quem joga. Depois de cada série de quem joga, os bots que não estavam
// nela também jogam uma série simulada (a mesma tabela de recompensas), e todos gastam as moedas como um jogador faria.
const BOTS={
 serieDeFundo:true,
 historico:30,                 // eventos guardados por bot
 reservaMinima:0,              // moedas que o bot não gasta
 chanceVitoriaMin:.25,chanceVitoriaMax:.75
};

const api=deepFreeze({DADOS,RARIDADES_PERSONAGEM,PRECO_PERSONAGEM,RARIDADE_DE,BOOSTERS_PERSONAGEM,DUPLICADOS,BOOSTERS_APOIO,REPETIDA_APOIO,PESOS_APOIO,COSMETICOS,RECOMPENSAS,INICIAL,RANKED,BOTS});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GoghosEconomia=api;
})(globalThis);
