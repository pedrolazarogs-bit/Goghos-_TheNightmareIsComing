// Original support cards and HUD icons. Unclear effects remain pending.
// v0.91.0: raridade pela cor da carta, como nas medalhas do projeto: Azul = Comum, Verde = Raro, Roxa = Épico,
// Holográfica = Lendário (a Máscara ainda não tem carta).
(function(root){
'use strict';
const cards=[
  {
    "id": "bandeide",
    "rarity": "comum",
    "name": "Bandeide",
    "description": "Cure um aliado em um piscar de olhos. +70.",
    "effect": "heal",
    "pending": "",
    "icon": "assets/supports-v051/bandeide-icon.png",
    "card": "assets/supports-v051/bandeide-card.png"
  },
  {
    "id": "na-moleira",
    "rarity": "comum",
    "name": "Na Moleira",
    "description": "O próximo ataque causa 50 pontos de dano a mais.",
    "effect": "boost",
    "pending": "",
    "icon": "assets/supports-v051/na-moleira-icon.png",
    "card": "assets/supports-v051/na-moleira-card.png"
  },
  {
    "id": "escudo-volatil",
    "rarity": "raro",
    "name": "Escudo Volátil",
    "description": "O próximo ataque bloqueia 80 pontos de dano.",
    "effect": "guard",
    "pending": "",
    "icon": "assets/supports-v051/escudo-volatil-icon.png",
    "card": "assets/supports-v051/escudo-volatil-card.png"
  },
  {
    "id": "papakill",
    "rarity": "lendario",
    "name": "Papakill",
    "description": "Se o oponente estiver com menos de 40 pontos de saúde, o mesmo é eliminado instantaneamente.",
    "effect": "execute",
    "pending": "",
    "icon": "assets/supports-v051/papakill-icon.png",
    "card": "assets/supports-v051/papakill-card.png"
  },
  {
    "id": "brisa",
    "rarity": "raro",
    "name": "Brisa",
    "description": "Escolha um aliado. Sempre que outro aliado cair nesta rodada, ele recupera até 30 PV.",
    "effect": "brisa",
    "pending": "",
    "icon": "assets/supports-v051/brisa-icon.png",
    "card": "assets/supports-v051/brisa-card.png"
  },
  {
    "id": "sortudo",
    "rarity": "epico",
    "name": "Sortudo",
    "description": "Nas próximas duas vezes do seu personagem, role duas vezes quando ele tiver que jogar dados e use o resultado mais favorável.",
    "effect": "lucky",
    "pending": "",
    "icon": "assets/supports-v051/sortudo-icon.png",
    "card": "assets/supports-v051/sortudo-card.png"
  },
  {
    "id": "uma-maozinha",
    "rarity": "lendario",
    "name": "Uma mãozinha",
    "description": "O aliado vivo com menos PV atuais copia os PV atuais do aliado vivo com mais vida.",
    "effect": "copy-life",
    "pending": "",
    "icon": "assets/supports-v051/uma-maozinha-icon.png",
    "card": "assets/supports-v051/uma-maozinha-card.png"
  },
  {
    "id": "ultima-chance",
    "rarity": "lendario",
    "name": "Última chance",
    "description": "Escolha um aliado abaixo de 100 PV. Nesta rodada, ele causa +50 de dano nos ataques enquanto estiver abaixo de 100 PV.",
    "effect": "last-chance",
    "pending": "",
    "icon": "assets/supports-v051/ultima-chance-icon.png",
    "card": "assets/supports-v051/ultima-chance-card.png"
  },
  {
    "id": "recruta",
    "rarity": "lendario",
    "name": "Recruta",
    "description": "Recruta um aliado aleatório entre os personagens liberados na conta de quem usa (pode repetir quem já está na partida) para lutar nesta rodada.",
    "effect": "recruit",
    "pending": "",
    "icon": "assets/supports-v051/recruta-icon.png",
    "card": "assets/supports-v051/recruta-card.png"
  },
  {
    "id": "mascara",
    "rarity": null,
    "name": "Máscara",
    "description": "Carta completa ainda não recebida.",
    "effect": null,
    "pending": "Faltam a carta completa, o nome oficial e as regras deste ícone.",
    "icon": "assets/supports-v051/mascara-icon.png",
    "card": null
  }
];
cards.forEach(Object.freeze);Object.freeze(cards);
if(typeof module!=='undefined'&&module.exports)module.exports=cards;else root.GoghosSupports=cards;
})(globalThis);
