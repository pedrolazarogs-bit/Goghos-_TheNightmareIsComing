// Estrelas de habilidade enviadas pelo autor (v0.66.0), por chave de habilidade de js/penxy/profiles.js.
// Habilidades sem estrela avulsa continuam com o recorte da própria carta.
(function(root){
'use strict';
const BASE='assets/icones-v066/habilidades/';
const SKILLS=Object.freeze(['switch','sharpen','hunt','armor','air','shark','sleep','fish','book','aim','heal','soul','hypnosis','stone','kick','zuri','oni','rearguard','fire','protect','guitar','scare']);
// Penxy não tem chave de habilidade no catálogo; a estrela é escolhida pelo nome.
const BY_NAME=Object.freeze({Penxy:'penxy'});
function forCard(profile){
 if(!profile)return null;
 const key=BY_NAME[profile.name]||(SKILLS.includes(profile.skill)?profile.skill:null);
 return key?BASE+key+'.png':null;
}
root.GoghosAbilityIcons=Object.freeze({forCard,BASE});
})(globalThis);
