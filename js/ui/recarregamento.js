// Tela de recarregamento enviada pelo autor e transições em fade entre as telas do jogo.
// Carregue este arquivo como primeiro elemento do <body>: data-inicio="sempre" cobre a página desde o início;
// data-inicio="continuar" só cobre quando a página anterior saiu por GoghosRecarga.ir().
(function(root){
'use strict';
const KEY='goghos.recarga',ART='assets/recarregamento-v065/tela.png';
const FADE_IN=420,FADE_OUT=520,TIP_EVERY=4500;
const script=document.currentScript;
const testing=()=>root.GOGHOS_RECARGA_TESTE||{};
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const calm=()=>document.body?.classList.contains('reduced')||matchMedia('(prefers-reduced-motion: reduce)').matches;
// Dicas conferidas com as fichas atuais (js/penxy/profiles.js) e com as regras da arena.
const TIPS=[
 ['Mike é ótimo counter de ASSASSIN.','Mike'],
 ['Cavaleiro bloqueia 70% do dano dos ataques.','Cavaleiro'],
 ['Zeneerian ignora as habilidades dos outros personagens.','Zeneerian'],
 // v0.99.4: Zeneerian só entra na lista de nomes no desafio, então esta dica aparece só lá.
 ['No desafio, vença Zeneerian 1 vez e acabou; ele precisa de 3 e não recupera vida entre as rodadas.','Zeneerian'],
 ['A cada turno corrido, a Presença de Zeneerian tira 100 de cada um dos cinco.','Zeneerian'],
 ['Sarck elimina quem o atacar sem conseguir derrubá-lo.','Sarck'],
 ['Z-Zus recebe o dano no lugar do aliado que ele protege.','Z-Zus'],
 ['Eletric eletrocuta todos os oponentes em um só golpe: 200 de dano em cada um.','Eletric'],
 ['Zuri restaura a vida de todos os aliados uma vez por rodada.','Zuri'],
 ['Daztirry continua de pé por 4 turnos depois de um golpe fatal.','Daztirry'],
 ['Chama incendeia quem ataca e queima quem o ataca.','Chama'],
 ['Nully executa o alvo quando o dado mostra 6.','Nully'],
 ['Petra perde velocidade e força conforme se desgasta.','Petra'],
 ['P.ULLYS também acerta os vizinhos do alvo.','P.ULLYS'],
 ['Penxy leva um rival para dentro da mente e duela com ele.','Penxy'],
 ['Draktar causa 240 de dano contra a presa marcada.','Draktar'],
 ['Stally rola o dado antes da Voadora: com 1 ou 2 acerta (+80) e atordoa o alvo por 3 turnos corridos.','Stally'],
 ['Rayyb faz um rival dormir uma vez por rodada; ele só acorda com 1 ou 2 no dado.','Rayyb'],
 ['Enquanto Zédia vive, os aliados dela não caem, exceto Sarck.','Zédia'],
 ['Bana primeiro quem mais ameaça a sua equipe.',null,'selecao'],
 ['Na seleção, o seu Líder marca uma DICA na sua vez.',null,'selecao'],
 ['Cada vez na seleção dura 15 segundos.',null,'selecao'],
 ['Depois de usar um apoio, espere três turnos para usar outro.',null,'batalha'],
 ['As 3 cartas de apoio do seu deck começam na mão, descarregadas: Comum carrega em 5 turnos corridos, Rara em 7, Épica em 9 e Lendária em 12 (1 vez por partida).',null,'batalha'],
 ['Cada turno de batalha dura 25 segundos.',null,'batalha'],
 ['Casual: a primeira equipe com 2 vitórias vence a série. Ranked: 3 vitórias.',null,'batalha']
];
let el=null,visible=false,shownAt=0,tipTimer=null,fallback=null,context={};
function pickTip(previous){
 const names=context.nomes||[];
 let pool=TIPS.filter(t=>t[1]&&names.includes(t[1]));
 if(!pool.length)pool=TIPS.filter(t=>t[2]===context.contexto);
 if(!pool.length)pool=TIPS;
 const options=pool.length>1?pool.filter(t=>t[0]!==previous):pool;
 return options[Math.floor(Math.random()*options.length)][0];
}
function setTip(text){
 const p=el.querySelector('.recarga-dica p');
 p.textContent='Dica: '+text;
 p.dataset.dica=text;
 el.querySelector('.recarga-legenda p').textContent='Dica: '+text;
}
function fit(){if(el)el.style.setProperty('--recarga-escala',String(Math.min(innerWidth/1280,innerHeight/720)));}
function build(){
 const node=document.createElement('div');
 node.id='recarga';node.className='recarga';
 node.setAttribute('role','status');node.setAttribute('aria-live','polite');
 node.innerHTML='<div class="recarga-fundo" aria-hidden="true"></div><div class="recarga-palco"><img class="recarga-arte" src="'+ART+'" alt="">'+
  '<div class="recarga-dica"><p></p><span class="recarga-giro" aria-hidden="true"></span></div><span class="recarga-texto">Carregando</span></div>'+
  '<div class="recarga-legenda" aria-hidden="true"><p></p><span class="recarga-giro"></span></div>';
 return node;
}
function mostrar(options={}){
 context={contexto:options.contexto||context.contexto||'geral',nomes:options.nomes||[]};
 clearTimeout(fallback);fallback=null;
 if(!el){el=build();(document.body||document.documentElement).append(el);}
 fit();
 if(visible){setTip(pickTip());return Promise.resolve();}
 setTip(pickTip());
 visible=true;shownAt=performance.now();
 clearInterval(tipTimer);
 tipTimer=setInterval(()=>{
  const p=el?.querySelector('.recarga-dica p');if(!p)return;
  if(calm()){setTip(pickTip(p.dataset.dica));return;}
  p.animate([{opacity:1},{opacity:0}],{duration:180}).onfinish=()=>{if(!el)return;setTip(pickTip(p.dataset.dica));p.animate([{opacity:0},{opacity:1}],{duration:220});};
 },TIP_EVERY);
 el.classList.remove('saindo');
 el.classList.toggle('calmo',calm());
 if(options.instantaneo){el.classList.add('instantaneo','visivel');el.getBoundingClientRect();el.classList.remove('instantaneo');return Promise.resolve();}
 el.getBoundingClientRect();
 el.classList.add('visivel');
 return wait(calm()?150:FADE_IN);
}
function ocultar(){
 clearTimeout(fallback);fallback=null;
 if(!el||!visible)return Promise.resolve();
 visible=false;clearInterval(tipTimer);tipTimer=null;
 const node=el;
 node.classList.add('saindo');node.classList.remove('visivel');
 return wait(calm()?150:FADE_OUT).then(()=>{if(!visible&&el===node){node.remove();el=null;}});
}
function pageLoaded(){return document.readyState==='complete'?Promise.resolve():new Promise(resolve=>addEventListener('load',resolve,{once:true}));}
// Espera as imagens da próxima tela, as fontes e um tempo mínimo para a dica poder ser lida.
function carregar(urls=[],{minimo=1100,limite=8000}={}){
 clearTimeout(fallback);fallback=null;
 const start=visible?shownAt:performance.now(),least=testing().minimo??minimo;
 const images=[...new Set(urls.filter(Boolean))].map(src=>new Promise(resolve=>{const img=new Image();img.onload=img.onerror=resolve;img.src=src;}));
 const fonts=document.fonts?.ready?Promise.resolve(document.fonts.ready).catch(()=>{}):Promise.resolve();
 return Promise.race([Promise.all([...images,fonts,pageLoaded()]),wait(limite)]).then(()=>{
  const left=least-(performance.now()-start);
  return left>0?wait(left):undefined;
 });
}
function ir(url){
 try{sessionStorage.setItem(KEY,String(Date.now()));}catch{}
 return mostrar({contexto:'geral'}).then(()=>{root.location.assign(url);});
}
let pending=false;
try{const stamp=Number(sessionStorage.getItem(KEY));pending=!!stamp&&Date.now()-stamp<15000;sessionStorage.removeItem(KEY);}catch{}
const mode=script?.dataset.inicio;
if(mode==='sempre'||pending){
 mostrar({instantaneo:true,contexto:mode==='sempre'?'selecao':'geral'});
 // A página que usa data-inicio="sempre" revela a tela quando estiver pronta; esta é só uma rede de segurança.
 if(mode==='sempre')fallback=setTimeout(ocultar,15000);
 else carregar([],{minimo:800}).then(ocultar);
}
addEventListener('resize',fit);
// Voltar pelo histórico pode restaurar a página ainda coberta.
addEventListener('pageshow',event=>{if(event.persisted)ocultar();});
document.addEventListener('click',event=>{
 const link=event.target.closest?.('a[data-recarga]');
 if(!link||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||link.target==='_blank')return;
 event.preventDefault();ir(link.href);
});
root.GoghosRecarga=Object.freeze({mostrar,ocultar,carregar,ir,ativo:()=>visible,dicas:()=>TIPS.map(t=>t[0])});
})(globalThis);
