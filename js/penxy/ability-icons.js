// Estrelas de habilidade enviadas pelo autor (v0.66.0), por chave de habilidade de js/penxy/profiles.js.
// Sem estrela própria (Zédia), continua o recorte da carta.
(function(root){
'use strict';
const BASE='assets/icones-v066/habilidades/';
// Todas as habilidades da arena têm estrela própria, exceto a de Zédia, que ainda não tem carta.
const SKILLS=Object.freeze(['switch','sharpen','hunt','armor','air','shark','sleep','fish','book','aim','heal','soul','hypnosis','stone','kick','zuri','oni','rearguard','fire','protect','guitar','scare','katana','celestial','combo','electric','wear','immune']);
// Penxy não tem chave de habilidade no catálogo; a estrela é escolhida pelo nome.
const BY_NAME=Object.freeze({Penxy:'penxy'});
// Estrelas com nome de arquivo próprio (v0.72.0: Duelista do Sheriff verde).
const FILES=Object.freeze({duel:'sheriff-verde'});
// v1.12.0: estrela do VODU (Dabby Edy) enviada pelo autor, guardada com as outras artes dele.
const PATHS=Object.freeze({vodu:'assets/em-breve-v1100/dabby-edy-vodu.webp'});
function forCard(profile){
 if(!profile)return null;
 if(PATHS[profile.skill])return PATHS[profile.skill];
 const key=BY_NAME[profile.name]||FILES[profile.skill]||(SKILLS.includes(profile.skill)?profile.skill:null);
 return key?BASE+key+'.png':null;
}
root.GoghosAbilityIcons=Object.freeze({forCard,BASE});
})(globalThis);
