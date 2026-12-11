const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const context={GOGHOS:{},localStorage:{getItem:()=>null,setItem(){throw Error('O menu não pode alterar o progresso');}}};
vm.createContext(context);
for(const file of ['js/config.js','js/ui/cosmos_menu.js','js/ui/presentation_fx.js'])vm.runInContext(read(file),context);
const G=context.GOGHOS,html=G.CosmosMenu.html(),index=read('index.html');
assert.equal(G.CONFIG.version,JSON.parse(read('package.json')).version);
// v1.0.0: os atalhos do menu funcionam (cada um abre a própria tela), então são botões de verdade;
// v1.1.0: entram o Passe da Temporada 1 (botão S1) e o atalho Personagens (DECK na aba de personagens).
// O resto do menu continua sem botão, link ou favorito.
assert.deepEqual([...html.matchAll(/<button type="button" class="cosmos-decor cosmos-shortcut cosmos-(\w+)[^"]*" style="[^"]*" aria-label="([^"]+)">/g)].map(m=>[m[1],m[2]]),
 [['passe','Passe da Temporada 1 · nível 1'],['personagens','Personagens'],['shop','Loja'],['deck','Deck'],['ranked','Ranking']]);
assert.equal((html.match(/<button\b/g)||[]).length,5);
assert.doesNotMatch(html,/data-cosmos-favorite|aria-haspopup|Favorito|Toque ou clique para trocar/);
assert.doesNotMatch(html,/<a\b|data-act=|role="button"|tabindex="0"/);
for(const label of ['Loja','Deck','Ranked','Play','GOGHOS','Sonho de Unicórnio','Personagens'])assert(html.includes(label));
for(const file of ['js/core/battle.js','js/core/arena_five.js','js/ui/arena_five.js','js/ui/shop.js','js/ui/visual_shell.js','js/ui/sanctuary.js','js/ui/ui.js','js/data/characters.js'])assert(!fs.existsSync(path.join(root,file)),file+' não deve acompanhar esta edição');
for(const match of index.matchAll(/(?:src|href)="([^"]+)"/g))assert(fs.existsSync(path.join(root,match[1].split('?')[0])),match[1]);
assert.doesNotMatch(read('js/ui/menu_shell.js'),/data-act|location\.|pushState|VictoryPresenter|addEventListener/);
context.localStorage.getItem=key=>key==='goghos.menu-favorite.v036'?'sam':null;
assert.match(G.CosmosMenu.html(),/character-0.webp/);
assert(!fs.existsSync(path.join(root,'js/ui/favorite_picker.js')));
console.log('OK menu sem seleção nem favorito; só os atalhos Passe S1, Personagens, Loja, DECK e Ranking são botões; arte fixa');
const assets=JSON.parse(read('tests/fixtures/presentation-assets.json'));
for(const asset of assets){
 const bytes=fs.readFileSync(path.join(root,asset.path));
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),asset.sha256,asset.path+' deve preservar o recurso original');
}
assert.equal(assets.filter(asset=>asset.path.endsWith('.mp3')).length,11);
console.log('OK todos os áudios e recursos originais de abertura, menu e vitória preservados');
const prefs=G.PresentationFX.normalizePreferences({volume:5,musicVolume:-3,motion:'reduced'});
assert.equal(prefs.volume,1);assert.equal(prefs.musicVolume,0);assert.equal(prefs.motion,'reduced');
assert.equal(G.PresentationFX.normalizePreferences({motion:false}).motion,'reduced');
assert.equal(G.PresentationFX.normalizePreferences(null).volume,.38);
assert.equal(G.PresentationFX.interaction(),false);
console.log('OK preferências e áudio funcionam sem dependências de partida');
