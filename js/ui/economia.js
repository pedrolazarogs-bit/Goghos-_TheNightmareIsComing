/* GOGHOS · Configuração central da economia e da progressão (v1.0.0; Passe da Temporada 1 na v1.1.0).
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
     v1.1.0 · Troféus pela tabela do autor (TROFEUS, abaixo): o ganho e a perda dependem só do patamar de troféus de quem
       joga, não mais do desempenho. MVP +15% e SVP +5%; Ranked +35% de ganho e de perda. O teto do Casual (1.751) saiu:
       a tabela já freia a subida (no Mestre, +10 na vitória e −28 na derrota). Moedas e XP continuam pelo desempenho.
     v1.1.1 · Pedido do autor: a série não dá mais moedas (só XP e troféus). As moedas vêm das missões aleatórias
       (MISSOES, abaixo): 3 ativas, pagas no fim da série em que completam. O Casual passou a fechar com 2 vitórias.
   v1.2.0 · Pedido do autor: ranks do Ranked — Madeira, Ferro, Prata, Ouro, Rubi, Daly Master 1 e Daly Master 2
       (RANKS, abaixo), pelos pontos de Ranked que só as séries Ranked dão e tiram.

   Boosters de apoio (antes → agora): Booster de Apoio 100 → 150 (o primeiro continua grátis); Brilhante 250 → 400.
   Cosméticos: até a v0.99.13 não havia cosmético à venda (o menu só contava "Visuais"). O catálogo da v1.0.0 nasce caro,
   na faixa de preço de um personagem Comum a Mítico, para não competir com a coleção de personagens.

   v1.1.0 · Passe da Temporada 1 ("Sonho de Unicórnio", botão S1 do menu). Valores de balanceamento meus (PASSE, abaixo),
   até o autor mandar a tabela dele: Premium 2.400 moedas; 30 níveis; o nível sobe a cada 80 XP do Passe, e o XP do Passe
   é o mesmo XP da partida (com D = 50, uma vitória dá ~47 e uma derrota ~15). A trilha grátis devolve 1.600 moedas e a
   Premium 4.060, além de títulos e molduras exclusivos e cartas de apoio. Unicorn é a personagem da temporada: só chega
   pelo Passe Premium (nível 1, junto com a compra). Ela sai da compra direta, dos Boosters e das compras dos bots; quem
   já tinha a Unicorn continua com ela e recebe moedas no lugar dela. */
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
 'DD-X':'raro','Eletric':'raro','Unicorn':'raro',          // Unicorn: exclusiva do Passe da Temporada 1 (PASSE)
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
// v1.6.0 (pedido do autor: Boosters de apoio mais caros e chances mais proporcionais à raridade). Valores de
// balanceamento meus: Booster de Apoio 150 → 300 moedas e Brilhante 400 → 800. Cada raridade sai cerca de 2,5 vezes
// menos que a anterior: Apoio 45/35/16/4 → 60/27/10/3 (Comum/Rara/Épica/Lendária); Brilhante 85/15 → 90/10.
const BOOSTERS_APOIO={
 apoio:{id:'apoio',nome:'Booster de Apoio',preco:300,min:'comum',chances:{comum:60,raro:27,epico:10,lendario:3},frase:'Qualquer raridade. O primeiro é grátis.',primeiroGratis:true},
 brilhante:{id:'brilhante',nome:'Booster Brilhante',preco:800,min:'epico',chances:{epico:90,lendario:10},frase:'Só cartas Épicas ou Lendárias.'}
};
// v1.8.0 (pedido do autor) · Cartas ULTRA: liberam o Modo ULTRA do personagem na partida. Vêm do Booster ULTRA e podem
// chegar sem o personagem: nesse caso ficam na coleção, bloqueadas, até o personagem ser liberado. Por enquanto existe só
// a do Cavaleiro (arte do autor da v1.7.2).
const ULTRAS=[
 {id:'cavaleiro-ultra',personagem:'Cavaleiro',nome:'Cavaleiro ULTRA',arte:'assets/ultra-v172/cavaleiro-ultra.webp',vida:1220,ataque:100,velocidade:3,
  descricao:'Modo ULTRA do Cavaleiro: com 1 Fragmento Primordial, a armadura quebra, a vida sobe 500 (1220), o ataque fica 100 e a velocidade 3 até o fim da rodada; a cada 200 PV perdidos, +15 de ataque.'}
];
// Booster ULTRA: uma carta ULTRA que a conta ainda não tem (como os Boosters de personagem, sem repetidas); com todas na
// coleção, fica esgotado. Preço: valor de balanceamento meu, igual ao do Premium Booster (4.500), até o autor mandar a
// tabela dele (a carta só vale com um personagem Lendário e ainda gasta 1 Fragmento Primordial na partida).
const BOOSTERS_ULTRA={
 ultra:{id:'ultra',nome:'Booster ULTRA',preco:4500,frase:'Uma carta ULTRA que você ainda não tem.'}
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
 {id:'moldura-prisma',tipo:'moldura',nome:'Moldura Prisma',raridade:'lendario',preco:7500,filtro:'saturate(2.2) hue-rotate(140deg) brightness(1.1)',brilho:'#7dffe0',prisma:true},
 // v1.1.0: exclusivos do Passe da Temporada 1 (passe:'s1'). Não têm preço: não aparecem na Loja, só chegam pelo Passe.
 {id:'titulo-sonhador',tipo:'titulo',nome:'Sonhador',raridade:'raro',preco:null,passe:'s1',texto:'Sonhador'},
 {id:'titulo-arco-iris',tipo:'titulo',nome:'Arco-Íris Noturno',raridade:'epico',preco:null,passe:'s1',texto:'Arco-Íris Noturno'},
 {id:'titulo-unicornio',tipo:'titulo',nome:'Guardião do Unicórnio',raridade:'lendario',preco:null,passe:'s1',texto:'Guardião do Unicórnio'},
 {id:'moldura-nuvem',tipo:'moldura',nome:'Moldura de Nuvem',raridade:'raro',preco:null,passe:'s1',filtro:'saturate(.45) brightness(1.35) hue-rotate(190deg)',brilho:'#bfe3ff'},
 {id:'moldura-algodao',tipo:'moldura',nome:'Moldura Algodão-Doce',raridade:'epico',preco:null,passe:'s1',filtro:'sepia(1) saturate(3.4) hue-rotate(275deg) brightness(1.18)',brilho:'#ff9ad5'},
 {id:'moldura-arco-iris',tipo:'moldura',nome:'Moldura Arco-Íris',raridade:'lendario',preco:null,passe:'s1',filtro:'sepia(1) saturate(4) hue-rotate(300deg) brightness(1.12)',brilho:'#ffd1f4',prisma:true},
 // v1.9.0: exclusivos do pódio da Temporada 1 (podio:'s1'). Sem preço: só chegam como recompensa do 1º, 2º e 3º lugar
 // do Ranking no fim da temporada (PODIO, abaixo).
 {id:'titulo-campeao-s1',tipo:'titulo',nome:'Campeão da Temporada 1',raridade:'secreto',preco:null,podio:'s1',lugar:1,texto:'Campeão · Temporada 1'},
 {id:'titulo-vice-s1',tipo:'titulo',nome:'Vice-campeão da Temporada 1',raridade:'lendario',preco:null,podio:'s1',lugar:2,texto:'Vice-campeão · Temporada 1'},
 {id:'titulo-bronze-s1',tipo:'titulo',nome:'Pódio da Temporada 1',raridade:'mitico',preco:null,podio:'s1',lugar:3,texto:'3º lugar · Temporada 1'},
 {id:'moldura-campeao-s1',tipo:'moldura',nome:'Moldura do Campeão',raridade:'secreto',preco:null,podio:'s1',lugar:1,filtro:'sepia(1) saturate(4.6) hue-rotate(-12deg) brightness(1.2)',brilho:'#ffe066',prisma:true},
 {id:'moldura-prata-s1',tipo:'moldura',nome:'Moldura de Prata',raridade:'lendario',preco:null,podio:'s1',lugar:2,filtro:'grayscale(1) brightness(1.5) contrast(1.12)',brilho:'#e8f0ff',prisma:true},
 {id:'moldura-bronze-s1',tipo:'moldura',nome:'Moldura de Bronze',raridade:'mitico',preco:null,podio:'s1',lugar:3,filtro:'sepia(1) saturate(2.6) hue-rotate(-22deg) brightness(.98)',brilho:'#e8955a'}
];

// v1.1.0 · Passe da Temporada 1. Nível 1 com 0 XP; cada nível seguinte custa xpPorNivel de XP do Passe (o XP da partida
// de quem joga). A trilha grátis é de todos; a Premium (precoPremium moedas) libera a outra trilha inteira, inclusive os
// níveis já alcançados. Tipos de recompensa: moedas (valor), cosmetico (id), apoio (id; se já for da coleção, vira
// senaoMoedas) e personagem (nome; idem). "personagem" é o exclusivo da temporada.
const PASSE={
 id:'s1',temporada:1,nome:'Sonho de Unicórnio',personagem:'Unicorn',
 precoPremium:2400,niveis:30,xpPorNivel:80,
 // v1.6.0 (pedido do autor): a temporada dura 15 dias, contados a partir do primeiro acesso da conta a ela. Encerrada,
 // o Passe não ganha mais XP, não vende o Premium e não paga missões; o que já foi alcançado ainda pode ser resgatado.
 duracaoDias:15,
 // v1.6.0 (pedido do autor): a cada 5 horas entram 3 missões novas do Passe (rotativas), além das da temporada. Elas
 // contam só as séries jogadas dentro da janela; uma completa e não resgatada é paga sozinha quando a janela vira.
 rotativas:{horas:5,quantidade:3,lista:[
  {id:'r-jogar-2',texto:'Jogue 2 séries',conta:'series',meta:2,xp:40},
  {id:'r-vencer-1',texto:'Vença 1 série',conta:'vitorias',meta:1,xp:50},
  {id:'r-unicorn-1',texto:'Série com a Unicorn',conta:'personagem',meta:1,xp:50},
  {id:'r-destaque-1',texto:'Seja MVP ou SVP',conta:'destaques',meta:1,xp:60},
  {id:'r-ranked-1',texto:'Jogue 1 série no Ranked',conta:'ranked',meta:1,xp:60},
  {id:'r-jogar-4',texto:'Jogue 4 séries',conta:'series',meta:4,xp:80},
  {id:'r-mvp-1',texto:'Seja MVP numa partida',conta:'mvp',meta:1,xp:80},
  {id:'r-vencer-2',texto:'Vença 2 séries',conta:'vitorias',meta:2,xp:90}
 ]},
 // Missões da temporada: contam as séries de quem joga e, completas, dão XP do Passe (resgate na aba Missões).
 // conta: series | vitorias | ranked | mvp (MVP) | destaques (MVP ou SVP) | personagem (séries com a personagem da temporada).
 missoes:[
  {id:'jogar-5',texto:'Jogue 5 séries',conta:'series',meta:5,xp:60},
  {id:'vencer-3',texto:'Vença 3 séries',conta:'vitorias',meta:3,xp:80},
  {id:'destaque-1',texto:'Seja MVP ou SVP de uma partida',conta:'destaques',meta:1,xp:60},
  {id:'unicorn-3',texto:'Jogue 3 séries com a Unicorn',conta:'personagem',meta:3,xp:100},
  {id:'jogar-15',texto:'Jogue 15 séries',conta:'series',meta:15,xp:120},
  {id:'ranked-3',texto:'Jogue 3 séries no Ranked',conta:'ranked',meta:3,xp:120},
  {id:'mvp-5',texto:'Seja MVP 5 vezes',conta:'mvp',meta:5,xp:150},
  {id:'vencer-10',texto:'Vença 10 séries',conta:'vitorias',meta:10,xp:160}
 ],
 gratis:[
  {nivel:1,tipo:'moedas',valor:100},{nivel:3,tipo:'moedas',valor:100},{nivel:5,tipo:'cosmetico',id:'titulo-sonhador'},
  {nivel:7,tipo:'moedas',valor:120},{nivel:9,tipo:'apoio',id:'brisa',senaoMoedas:150},{nivel:11,tipo:'moedas',valor:120},
  {nivel:13,tipo:'moedas',valor:150},{nivel:15,tipo:'cosmetico',id:'moldura-nuvem'},{nivel:17,tipo:'moedas',valor:150},
  {nivel:19,tipo:'apoio',id:'escudo-volatil',senaoMoedas:150},{nivel:21,tipo:'moedas',valor:180},{nivel:23,tipo:'moedas',valor:180},
  {nivel:25,tipo:'apoio',id:'papakill',senaoMoedas:300},{nivel:27,tipo:'moedas',valor:200},{nivel:30,tipo:'moedas',valor:300}
 ],
 premium:[
  {nivel:1,tipo:'personagem',nome:'Unicorn',senaoMoedas:1500},{nivel:2,tipo:'moedas',valor:100},{nivel:3,tipo:'moedas',valor:100},
  {nivel:4,tipo:'moedas',valor:120},{nivel:5,tipo:'apoio',id:'sortudo',senaoMoedas:250},{nivel:6,tipo:'cosmetico',id:'titulo-arco-iris'},
  {nivel:7,tipo:'moedas',valor:120},{nivel:8,tipo:'moedas',valor:120},{nivel:9,tipo:'moedas',valor:150},
  {nivel:10,tipo:'apoio',id:'recruta',senaoMoedas:300},{nivel:11,tipo:'moedas',valor:150},{nivel:12,tipo:'cosmetico',id:'moldura-algodao'},
  {nivel:13,tipo:'moedas',valor:150},{nivel:14,tipo:'moedas',valor:150},{nivel:15,tipo:'moedas',valor:180},
  {nivel:16,tipo:'moedas',valor:180},{nivel:17,tipo:'moedas',valor:180},{nivel:18,tipo:'moedas',valor:200},
  {nivel:19,tipo:'moedas',valor:200},{nivel:20,tipo:'cosmetico',id:'titulo-unicornio'},{nivel:21,tipo:'moedas',valor:200},
  {nivel:22,tipo:'apoio',id:'uma-maozinha',senaoMoedas:300},{nivel:23,tipo:'moedas',valor:220},{nivel:24,tipo:'moedas',valor:220},
  {nivel:25,tipo:'moedas',valor:220},{nivel:26,tipo:'moedas',valor:250},{nivel:27,tipo:'moedas',valor:250},
  {nivel:28,tipo:'moedas',valor:300},{nivel:29,tipo:'moedas',valor:300},{nivel:30,tipo:'cosmetico',id:'moldura-arco-iris'}
 ]
};

// Recompensas por série: XP = base + por·D, arredondado. Os troféus vêm da tabela TROFEUS (v1.1.0).
// v1.1.1 (pedido do autor): as partidas não dão mais moedas; as moedas vêm das missões aleatórias (MISSOES, abaixo).
const RECOMPENSAS={
 casual:{
  vitoria:{xp:[25,.45]},
  derrota:{xp:[5,.2]},
  tetoTrofeus:0                 // 0 = sem teto (a v1.0.0 parava o Casual em 1.751)
 },
 ranked:{
  vitoria:{xp:[25,.45]},
  derrota:{xp:[5,.2]}
 }
};
// v1.1.1 · Missões aleatórias (a fonte de moedas das partidas). Ficam 3 ativas; o que cada série soma entra nelas no fim
// da série e, quando uma completa, as moedas vão direto para a conta e outra missão é sorteada no lugar (nunca uma que já
// está ativa nem a que acabou de sair). A conta nova começa com as 3 iniciais. conta: o que a série soma — series (1),
// vitorias (1 se venceu), abates, dano, destaques (1 se foi MVP ou SVP) e tierA (1 se terminou com Tier A ou melhor).
// Os bots não veem missões: a cada série, cada uma das 3 missões deles completa com chanceBot e paga as moedas dela.
// Balanceamento (não é tabela do autor): cerca de 60 moedas por série em média, perto das moedas por série da v1.1.0.
// v1.6.0 (pedido do autor): no máximo 3 missões de moedas a cada 2 horas. A cada janela de 2 horas saem 3 missões
// sorteadas; a que completa paga na hora e fica marcada como concluída até a janela virar (não entra outra no lugar).
// Recompensas de 15 a 100 moedas, proporcionais à dificuldade (valores meus, pela meta de cada uma).
const MISSOES={
 ativas:3,
 horas:2,
 iniciais:['jogar-1','vencer-1','abates-3'],
 chanceBot:.35,
 lista:[
  {id:'jogar-1',texto:'Jogue 1 série',conta:'series',meta:1,moedas:15},
  {id:'jogar-2',texto:'Jogue 2 séries',conta:'series',meta:2,moedas:30},
  {id:'abates-3',texto:'Faça 3 abates',conta:'abates',meta:3,moedas:30},
  {id:'dano-1500',texto:'Cause 1.500 de dano',conta:'dano',meta:1500,moedas:30},
  {id:'vencer-1',texto:'Vença 1 série',conta:'vitorias',meta:1,moedas:35},
  {id:'destaque-1',texto:'Seja MVP ou SVP de uma série',conta:'destaques',meta:1,moedas:50},
  {id:'tier-a',texto:'Termine uma série com Tier A ou melhor',conta:'tierA',meta:1,moedas:50},
  {id:'jogar-4',texto:'Jogue 4 séries',conta:'series',meta:4,moedas:60},
  {id:'abates-8',texto:'Faça 8 abates',conta:'abates',meta:8,moedas:70},
  {id:'dano-4000',texto:'Cause 4.000 de dano',conta:'dano',meta:4000,moedas:70},
  {id:'vencer-3',texto:'Vença 3 séries',conta:'vitorias',meta:3,moedas:100}
 ]
};
// v1.1.0 · Tabela de troféus do autor: troféus ganhos (vitória) e perdidos (derrota) em cada partida, pelo patamar de
// troféus de quem joga antes da partida. Nos limites da tabela ("0 a 150", "150 a 300"…), o número do limite já é do
// patamar de cima (150 troféus = Lutador).
//   MVP (o melhor da equipe vencedora): +15% de troféus na vitória.
//   SVP (o melhor da equipe derrotada): +5%, ou seja, perde 5% menos troféus na derrota.
//   Ranked: +35% de ganho e de perda (depois do MVP/SVP). Arredondamento no fim.
const TROFEUS={
 patamares:[
  {id:'iniciante',nome:'Iniciante',min:0,vitoria:30,derrota:2},
  {id:'lutador',nome:'Lutador',min:150,vitoria:28,derrota:10},
  {id:'habilidoso',nome:'Habilidoso',min:300,vitoria:24,derrota:18},
  {id:'pro',nome:'Pro',min:600,vitoria:18,derrota:24},
  {id:'mestre',nome:'Mestre',min:1200,vitoria:10,derrota:28},
  {id:'intocavel',nome:'Intocável',min:2400,vitoria:2,derrota:30}
 ],
 mvp:.15,svp:.05,ranked:.35
};

// Conta nova: 0 moedas, 0 troféus, os 3 personagens e as 2 cartas de apoio iniciais.
const INICIAL={personagens:['Mike','Stally','Elish'],apoios:['bandeide','na-moleira']};
// Ranked: pelo menos 1.200 troféus (v1.2.1, pedido do autor; antes, acima de 1.750) e 7 personagens, ao mesmo tempo.
// Banimentos só no Ranked: 2 por Líder.
const RANKED={trofeus:1200,personagens:7,banimentosPorLider:2};
// v1.2.0 · Ranks do Ranked (nomes e ordem do autor; os emblemas são desenho próprio, em assets/ranked-v120/).
// Só as séries Ranked mexem nos pontos de Ranked: vitória +30 e derrota −20; o MVP ganha +5 e o SVP perde 5 a menos.
// Os pontos não ficam negativos e o rank sobe ou cai com eles. Pontos e limites são balanceamento (não vieram de tabela).
const RANKS={pontos:{vitoria:30,derrota:20,mvp:5,svp:5},lista:[
 {id:'madeira',nome:'Madeira',min:0,cor:'#d99a5b',icone:'assets/ranked-v120/madeira.svg'},
 {id:'ferro',nome:'Ferro',min:150,cor:'#a7b0bf',icone:'assets/ranked-v120/ferro.svg'},
 {id:'prata',nome:'Prata',min:350,cor:'#e6ecf4',icone:'assets/ranked-v120/prata.svg'},
 {id:'ouro',nome:'Ouro',min:600,cor:'#ffd84a',icone:'assets/ranked-v120/ouro.svg'},
 {id:'rubi',nome:'Rubi',min:900,cor:'#ff3d63',icone:'assets/ranked-v120/rubi.svg'},
 {id:'daly-master-1',nome:'Daly Master 1',min:1300,cor:'#c35cff',icone:'assets/ranked-v120/daly-master-1.svg'},
 {id:'daly-master-2',nome:'Daly Master 2',min:1800,cor:'#ff9ad5',icone:'assets/ranked-v120/daly-master-2.svg'}]};

// v1.9.0 (pedido do autor: "uma recompensa generosa para os jogadores que terminarem a temporada nos pódios 1, 2 e 3").
// Valores de balanceamento meus, até o autor mandar a tabela dele. Quando a temporada do Passe termina (PASSE.duracaoDias
// a partir do primeiro acesso da conta), o Ranking fica congelado como estava (troféus, a mesma ordem da tela de Ranking)
// e os três primeiros — quem joga ou bot — ganham:
//   1º: 15.000 moedas + 1 Ultimate Booster grátis (Épico a Secreto) + título e moldura de Campeão (Secretos).
//   2º: 10.000 moedas + 1 Premium Booster grátis (Raro a Lendário) + título e moldura de Vice-campeão (Lendários).
//   3º:  7.000 moedas + 1 Premium Booster grátis + título e moldura de 3º lugar (Míticos).
// Para comparar: uma série dá cerca de 60 moedas pelas missões, e a trilha grátis inteira do Passe dá 1.600. Os 15.000 do
// 1º lugar pagam um personagem Lendário (12.500). O Booster grátis só traz personagem que a conta ainda não tem; com a
// coleção do Booster completa, vem o preço dele em moedas (senaoMoedas). Quem joga resgata no Ranking; o bot recebe na hora.
const PODIO={
 temporada:'s1',
 lugares:[
  {lugar:1,nome:'Campeão',medalha:'#ffd84a',moedas:15000,booster:'ultimate',cosmeticos:['titulo-campeao-s1','moldura-campeao-s1']},
  {lugar:2,nome:'Vice-campeão',medalha:'#dfe7f2',moedas:10000,booster:'premium',cosmeticos:['titulo-vice-s1','moldura-prata-s1']},
  {lugar:3,nome:'3º lugar',medalha:'#e8955a',moedas:7000,booster:'premium',cosmeticos:['titulo-bronze-s1','moldura-bronze-s1']}
 ]
};

// Bots: contas simuladas com a mesma regra de quem joga. Depois de cada série de quem joga, os bots que não estavam
// nela também jogam uma série simulada (a mesma tabela de recompensas), e todos gastam as moedas como um jogador faria.
const BOTS={
 serieDeFundo:true,
 historico:30,                 // eventos guardados por bot
 reservaMinima:0,              // moedas que o bot não gasta
 chanceVitoriaMin:.25,chanceVitoriaMax:.75
};

const api=deepFreeze({DADOS,RARIDADES_PERSONAGEM,PRECO_PERSONAGEM,RARIDADE_DE,BOOSTERS_PERSONAGEM,DUPLICADOS,BOOSTERS_APOIO,ULTRAS,BOOSTERS_ULTRA,REPETIDA_APOIO,PESOS_APOIO,COSMETICOS,PASSE,RECOMPENSAS,MISSOES,TROFEUS,INICIAL,RANKED,RANKS,PODIO,BOTS});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GoghosEconomia=api;
})(globalThis);
