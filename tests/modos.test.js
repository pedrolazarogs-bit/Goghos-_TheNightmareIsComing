// v0.89.0: tela de modos de jogo conforme a referência do autor (três painéis com arte e "Pular banimentos").
// v0.89.1: os extras do autor entram às vezes no lugar dos personagens dos painéis (sem mascotes voando).
// v0.89.2: sons de interação (js/selecao/modos-sons.js).
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const ctx={};ctx.window=ctx;ctx.globalThis=ctx;
vm.runInNewContext(read('js/selecao/modos.js'),ctx);
const G=ctx.GoghosModos;
for(const f of ['markup','ligar','sair','trocar','estado'])assert.equal(typeof G[f],'function','GoghosModos.'+f);
// Cópia no contexto do teste (os arrays do vm são de outro realm).
const M={markup:G.markup,PAINEIS:JSON.parse(JSON.stringify(G.PAINEIS)),EXTRAS:JSON.parse(JSON.stringify(G.EXTRAS))};
assert.equal(G.ESPIAS,undefined,'sem mascotes voando');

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
for(let i=1;i<M.PAINEIS.length;i++){const A=M.PAINEIS[i-1].forma,B=M.PAINEIS[i].forma;assert(B[0][0]>A[1][0]&&B[3][0]>A[2][0],'sem sobreposição '+i);}
assert.deepEqual(M.PAINEIS.map(p=>p.chars.map(c=>c.src)),[['mike.webp'],['sam.webp','nully.webp'],['demonio-roxo.webp','demonio-vermelho.webp']]);

// Extras: os cinco personagens enviados, cada um com lugar nos três painéis.
assert.deepEqual([...M.EXTRAS].sort(),['chama','eletric','pedra','petra','unicorn']);
for(const n of M.EXTRAS)for(const p of M.PAINEIS)assert(p.extras.some(e=>e.src===n+'.webp'),n+' pode entrar em '+p.modo);
for(const p of M.PAINEIS)for(const e of p.extras){assert(e.vaga>=0&&e.vaga<p.chars.length,'vaga válida: '+p.modo+' '+e.src);
 assert.equal(p.extras.filter(o=>o.vaga===e.vaga&&o.src===e.src).length,1,'sem repetição: '+p.modo+' '+e.src);}
// As artes vêm cortadas embaixo e à direita (a Petra também à esquerda). O corte tem de cair fora do recorte do painel:
// base abaixo da borda de baixo; à direita, além da borda inclinada na altura onde o corte começa; espelhadas (vagas da
// esquerda), além da borda esquerda no canto de baixo. Frações medidas nas artes: linha onde começa o corte da direita.
const CORTE={eletric:.308,unicorn:.388,petra:.55,pedra:.147};
const borda=(p,lado,y)=>{const [a,b,c,d]=p.forma;const [t,u]=lado==='d'?[b,c]:[a,d];return t[0]+(u[0]-t[0])*(y-t[1])/(u[1]-t[1]);};
for(const p of M.PAINEIS)for(const e of p.extras){
 const n=e.src.replace('.webp',''),fundo=p.forma[2][1],quem=p.modo+' · '+n;
 if(e.flutua){assert.equal(n,'chama');assert(e.y>p.forma[0][1]+150&&e.y+e.h<fundo,'o Chama flutua inteiro dentro do painel: '+quem);continue;}
 assert(e.y+e.h>=fundo+12,'base escondida: '+quem);
 if(e.vira)assert(e.x<=borda(p,'e',fundo)-8,'corte espelhado fora da borda esquerda: '+quem);
 else assert(e.x+e.w>=borda(p,'d',e.y+CORTE[n]*e.h)+8,'corte fora da borda direita: '+quem);
 if(n==='petra')assert(e.corte&&!e.vira,'a Petra esmaece o corte da esquerda');
}
// Vagas da esquerda (Nully e o demônio roxo) recebem os extras espelhados, olhando para o parceiro.
assert(M.PAINEIS[1].extras.filter(e=>e.vaga===1&&!e.flutua).every(e=>e.vira));
assert(M.PAINEIS[2].extras.filter(e=>e.vaga===0&&!e.flutua).every(e=>e.vira));

// Artes: todas existem na pasta da versão.
const usadas=[...M.PAINEIS.flatMap(p=>[p.fundo.src,...p.chars.map(c=>c.src),...p.extras.map(e=>e.src)]),'estrelas.webp','cristais.webp'];
for(const f of new Set(usadas))assert(fs.existsSync(path.join(root,'assets/modos-v089',f)),'arte '+f);

// Markup: três botões com nome acessível; em cada vaga o personagem do painel em cena e os extras fora de cena.
const html=M.markup(false);
assert.equal((html.match(/<button type="button" class="modo" data-modo=/g)||[]).length,3);
for(const p of M.PAINEIS){assert(html.includes('data-modo="'+p.modo+'"'));assert(html.includes('aria-label="'+p.nome+'"'));}
const nExtras=M.PAINEIS.reduce((s,p)=>s+p.extras.length,0);
assert.equal((html.match(/class="modo-quem"/g)||[]).length,5+nExtras,'personagens e extras');
assert.equal((html.match(/data-estado="dentro"/g)||[]).length,5,'só os personagens do painel começam em cena');
assert.equal((html.match(/data-extra="1"/g)||[]).length,nExtras);
for(const q of ['mike','sam','nully','demonio-roxo','demonio-vermelho'])assert(html.includes('data-quem="'+q+'" data-estado="dentro"'),q);
assert(!/espia/.test(html),'sem mascotes');
assert(html.includes('class="sel-modo modos" role="dialog" aria-modal="true" aria-labelledby="modos-titulo"'));
assert(html.includes('id="modos-titulo">Modo de jogo<'));
// v1.0.0: no lugar de "Pular banimentos", a fila da partida. Casual (padrão, sem banimentos) ou Ranked (banimentos dos
// Líderes); o Ranked fica visível, mas trancado com o progresso, enquanto a conta não tem 1.200 troféus e 7 personagens (v1.2.1).
assert(!html.includes('sel-sem-bans')&&!html.includes('Pular banimentos'),'sem a caixa antiga');
assert(html.includes('<div class="modos-fila" role="radiogroup" aria-label="Fila da partida: Casual ou Ranked">'));
assert(html.includes('data-fila="casual" role="radio" aria-checked="true"')&&html.includes('data-fila="ranked" role="radio" aria-checked="false"'),'Casual por padrão');
assert(M.markup('ranked').includes('data-fila="ranked" role="radio" aria-checked="true"'),'Ranked quando pedido e liberado');
assert(!html.includes('modos-loja'),'a Loja saiu da tela de modos: fica no menu principal');
ctx.GoghosConta={ranked:()=>({ok:false,trofeus:900,precisaTrofeus:1200,personagens:7,precisaPersonagens:7,okTrofeus:false,okPersonagens:true})};
{const bloqueado=G.markup('ranked');
 assert(bloqueado.includes('data-fila="casual" role="radio" aria-checked="true"'),'sem os requisitos, o pedido de Ranked fica no Casual');
 assert(bloqueado.includes('data-fila="ranked" role="radio" aria-checked="false" aria-disabled="true"'),'Ranked visível e trancado');
 assert(bloqueado.includes('<span class="">Troféus: 900/1.200</span><span class="ok">Personagens desbloqueados: 7/7</span>'),'progresso dos dois requisitos');}
delete ctx.GoghosConta;
assert(html.includes('clip-path:polygon('),'face recortada no paralelogramo');
assert.equal(M.markup(false),html,'o markup não sorteia nada (o sorteio é ao ligar)');

// Integração: a seleção usa a tela nova e a CSS própria; as chaves da versão no HTML da arena.
const tela=read('js/selecao/tela.js');
assert(tela.includes('root.GoghosModos.markup(fila)'));
assert(tela.includes('root.GoghosModos.ligar(screen,'));
assert(tela.includes('root.GoghosModos.sair(screen)'));
const css=read('css/modos.css');
assert(/@media \(prefers-reduced-motion: ?reduce\)/.test(css),'respeita movimento reduzido');
for(const n of ['modo-respira','modos-ceu','modos-pisca','modo-luz','modo-quem-entra','modo-quem-sai','modos-flutua'])assert(css.includes('@keyframes '+n),'animação '+n);
assert(!/\.espia|modos-balanca|modos-espia/.test(css),'regras dos mascotes removidas');
assert(css.includes('.modo-char.vira{scale:-1 1}'),'extras espelhados');
assert(!read('css/selecao.css').includes('.sel-modo-opcoes'),'regras antigas da pergunta removidas');
const arena=read('arena-batalha.html');
for(const f of ['css/selecao.css?v=1.12.0','css/modos.css?v=1.11.0','js/selecao/modos-sons.js?v=0.99.2','js/selecao/modos.js?v=1.11.0','js/selecao/tela.js?v=1.12.0'])assert(arena.includes(f),f);
assert(arena.indexOf('js/selecao/modos-sons.js')<arena.indexOf('js/selecao/modos.js')&&arena.indexOf('js/selecao/modos.js')<arena.indexOf('js/selecao/tela.js'),'sons, modos e tela, nessa ordem');
assert(read('scripts/package-arena-original.py').includes("'css/modos.css'")&&read('scripts/package-arena-original.py').includes('modos-v089'),'ZIP leva a tela de modos');

// Sons (v0.89.2): sintetizados, sem arquivos; seguem as preferências do jogo; sem áudio liberado, nada toca.
const sons=read('js/selecao/modos-sons.js');
{
 const c={GOGHOS:{PresentationFX:{getPreferences:()=>({muted:false,volume:.38})}}};c.window=c;c.globalThis=c;
 vm.runInNewContext(sons,c);const S=c.GoghosModosSons;
 assert.deepEqual([...S.SONS].sort(),['caixa','escolher','foco','passar','passar-caixa','sel-banir','sel-escolher','sel-marcar','sel-passar','sel-pronto','sel-tique','sel-vez','troca']);
 assert.equal(S.tocar('passar',{modo:'solo'}),false,'sem clique ou tecla antes, o navegador não deixa tocar');
 assert.equal(S.tocar('inexistente'),false);
 assert.deepEqual(JSON.parse(JSON.stringify(S.estado())),{liberado:false,contexto:'nenhum',tocados:[]});
 assert.equal(S.pico(),0);
}
assert(/getPreferences/.test(sons)&&/muted/.test(sons)&&/volume/.test(sons),'usa mudo e volume das preferências do jogo');
assert(!/new Audio\(|\.mp3|\.wav|\.ogg/.test(sons),'sem arquivos de áudio');
assert(/addEventListener\('pointerdown',liberar/.test(sons)&&/addEventListener\('keydown',liberar/.test(sons),'libera o áudio no primeiro clique ou tecla');
const modosJs=read('js/selecao/modos.js');
for(const [n,onde] of [['passar','pointerenter'],['escolher','click'],['foco','para.focus()'],['caixa','aria-checked'],['passar-caixa',"b.addEventListener('pointerenter'"],['troca','puf(v,novo)']]){
 assert(modosJs.includes("som('"+n+"'"),'som '+n);
 const i=modosJs.indexOf("som('"+n+"'");assert(modosJs.lastIndexOf(onde,i)>i-260,'som '+n+' perto de '+onde);
}
assert(modosJs.includes('root.GoghosModosSons?.tocar('),'sem o módulo de sons, a tela funciona em silêncio');
console.log('ok modos: painéis da referência, extras no lugar dos personagens com o corte escondido, fila Casual/Ranked (v1.0.0), markup, sons e integração');
