// v0.89.0: tela de modos de jogo conforme a referência do autor (três painéis com arte, mascotes e "Pular banimentos").
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const ctx={};ctx.window=ctx;ctx.globalThis=ctx;
vm.runInNewContext(read('js/selecao/modos.js'),ctx);
const G=ctx.GoghosModos;
assert(G&&typeof G.markup==='function'&&typeof G.ligar==='function'&&typeof G.sair==='function','GoghosModos exposto');
// Cópia no contexto do teste (os arrays do vm são de outro realm).
const M={markup:G.markup,PAINEIS:JSON.parse(JSON.stringify(G.PAINEIS)),ESPIAS:JSON.parse(JSON.stringify(G.ESPIAS))};

// Painéis: modos, títulos e subtítulos da referência; cada forma é um paralelogramo inclinado dentro do palco 1920 × 1080.
assert.deepEqual(M.PAINEIS.map(p=>[p.modo,p.titulo,p.sub]),[
 ['solo','1 Jogador','Batalhe em uma arena sozinho vs bots!'],
 ['mesmo','2 Jogadores Coop','Você e seu amigo em uma equipe vs bots!'],
 ['separados','2 Jogadores VS','Desafie seu amigo em uma batalha!']]);
for(const p of M.PAINEIS){
 assert.equal(p.forma.length,4,p.modo);
 const [a,b,c,d]=p.forma;
 assert(a[1]===b[1]&&c[1]===d[1]&&a[0]>d[0]&&b[0]>c[0],'paralelogramo inclinado: '+p.modo);
 for(const [x,y] of p.forma)assert(x>=0&&x<=1920&&y>=0&&y<=1080,'dentro da referência: '+p.modo);
}
// Os painéis não se sobrepõem: cada um começa depois do anterior, no alto e embaixo.
for(let i=1;i<M.PAINEIS.length;i++){const A=M.PAINEIS[i-1].forma,B=M.PAINEIS[i].forma;assert(B[0][0]>A[1][0]&&B[3][0]>A[2][0],'sem sobreposição '+i);}
// Personagens da referência em cada painel.
assert.deepEqual(M.PAINEIS.map(p=>p.chars.map(c=>c.src)),[['mike.webp'],['sam.webp','nully.webp'],['demonio-roxo.webp','demonio-vermelho.webp']]);

// Artes: todas existem na pasta da versão.
const usadas=[...M.PAINEIS.flatMap(p=>[p.fundo.src,...p.chars.map(c=>c.src)]),...M.ESPIAS.map(e=>e.src),'estrelas.webp','cristais.webp'];
for(const f of usadas)assert(fs.existsSync(path.join(root,'assets/modos-v089',f)),'arte '+f);
assert.equal(M.ESPIAS.length,5,'cinco mascotes');
for(const e of M.ESPIAS)assert(M.PAINEIS.some(p=>p.modo===e.de),'mascote responde a um painel: '+e.src);

// Markup: três botões com data-modo e nome acessível, a caixa "Pular banimentos" (marcada ou não) e o título oculto.
const html=M.markup(false);
assert.equal((html.match(/<button type="button" class="modo" data-modo=/g)||[]).length,3);
for(const p of M.PAINEIS){assert(html.includes('data-modo="'+p.modo+'"'));assert(html.includes('aria-label="'+p.nome+'"'));}
assert(html.includes('class="sel-modo modos" role="dialog" aria-modal="true" aria-labelledby="modos-titulo"'));
assert(html.includes('id="modos-titulo">Modo de jogo<'));
assert(html.includes('<input type="checkbox" id="sel-sem-bans">'),'desmarcada por padrão');
assert(M.markup(true).includes('<input type="checkbox" id="sel-sem-bans" checked>'),'marcada quando pedido');
assert(html.includes('Pular banimentos'));
assert(html.includes('clip-path:polygon('),'face recortada no paralelogramo');
// O markup é o mesmo a cada chamada (estrelas em posições fixas).
assert.equal(M.markup(false),html);

// Integração: a seleção usa a tela nova e a CSS própria; as chaves da versão no HTML da arena.
const tela=read('js/selecao/tela.js');
assert(tela.includes('root.GoghosModos.markup(semBans)'));
assert(tela.includes('root.GoghosModos.ligar(screen,'));
assert(tela.includes('root.GoghosModos.sair(screen)'));
const css=read('css/modos.css');
assert(/@media \(prefers-reduced-motion: ?reduce\)/.test(css),'respeita movimento reduzido');
for(const n of ['modo-respira','modos-balanca','modos-ceu','modos-pisca','modo-luz'])assert(css.includes('@keyframes '+n),'animação '+n);
assert(!read('css/selecao.css').includes('.sel-modo-opcoes'),'regras antigas da pergunta removidas');
const arena=read('arena-batalha.html');
for(const f of ['css/selecao.css?v=0.89.0','css/modos.css?v=0.89.0','js/selecao/modos.js?v=0.89.0','js/selecao/tela.js?v=0.89.0'])assert(arena.includes(f),f);
assert(arena.indexOf('js/selecao/modos.js')<arena.indexOf('js/selecao/tela.js'),'modos.js antes de tela.js');
assert(read('scripts/package-arena-original.py').includes("'css/modos.css'")&&read('scripts/package-arena-original.py').includes('modos-v089'),'ZIP leva a tela de modos');
console.log('ok modos: painéis da referência, artes, mascotes, markup acessível, integração e chaves v0.89.0');
