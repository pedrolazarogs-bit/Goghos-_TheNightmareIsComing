// v0.99.3: a caixa de descrição que abria ao clicar numa carta da arena (#card-info: nome, classe, números, efeitos e o link
// da ficha ilustrada) saiu do jogo, a pedido do autor. Clicar na carta continua selecionando-a e mirando o ataque.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const html=read('arena-batalha.html'),ui=read('js/penxy/interface.js'),hud=read('css/penxy-hud.css'),theme=read('css/arena-theme.css');
assert(!/id="card-info"|id="close-info"|Ver ficha ilustrada/.test(html),'a página não tem a caixa');
assert(!/\bdrawInfo\b|\binform\(|\bcloseInfo\b|\binspectedId\b|\$\('card-info'\)|\$\('close-info'\)/.test(ui),'a arena não abre a caixa');
assert(/function inspect\(id\)\{\n const c=state\.cards\.find\(c=>c\.id===id\);if\(!c\)return;\n selected=id;updateInspector\(\);\n\}/.test(ui),'o clique continua selecionando a carta');
assert(/\$\('battle-field'\)\.addEventListener\('click',e=>\{const el=e\.target\.closest\('\[data-battle-card\]'\);if\(el\)\{inspect\(el\.dataset\.battleCard\);\}\}\);/.test(ui));
assert(/if\(!choices\.length\)return;/.test(ui),'sem ações de habilidade, nada abre');
assert(!/inspect-selected|>Detalhes</.test(ui),'o painel do jogador não tem mais o botão Detalhes, que só abria a caixa');
assert(/CardTouch\.init\(\{inlineDetails:\(\)=>\{\},/.test(ui),'o CardTouch também não abre a janela de detalhes dele');
assert(!/#card-info|#close-info/.test(hud+theme),'sem estilos da caixa');
assert(/#support-offer\{position:absolute;/.test(hud)&&/:is\(#support-offer,#arena-tip\)/.test(theme)&&/\.single-player-arena #dialog-close\{display:grid/.test(theme),'os outros painéis mantêm o estilo');
console.log('PASS sem a caixa de descrição ao clicar nas cartas da arena.');
