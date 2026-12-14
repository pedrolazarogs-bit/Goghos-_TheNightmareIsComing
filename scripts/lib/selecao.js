// Ajudantes dos testes de navegador: concluem a seleção pela interface, como o jogador faria.
const fs=require('node:fs');
const executablePath=process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
// Os bots pensam por pouco tempo nos testes. Deve ser chamado antes de abrir a página.
async function acelerarSelecao(page,ritmo={pensar:40}){
 await page.addInitScript(value=>{window.GOGHOS_SELECAO_TESTE=value;},ritmo);
}
async function vezDoJogador(page){
 const handle=await page.waitForFunction(()=>{
  const s=window.GoghosSelecaoTela?.snapshot();
  // v0.97.0: depois de travar o personagem, quem joga escolhe o apoio inicial.
  if(s?.apoio)return {type:'apoio',step:s.step,seat:s.apoio.seat,human:s.apoio.human,picked:s.apoio.picked};
  if(!s||!s.turn)return {done:true};
  return s.turn.seat.controller==='player'?{type:s.turn.type,step:s.step}:false;
 },null,{timeout:60000,polling:50});
 return handle.jsonValue();
}
// Bane o primeiro disponível (preservando o personagem desejado) e escolhe o desejado, se ainda estiver livre.
// modo (v0.81.0): 'solo', 'mesmo' ou 'separados'; com dois jogadores, o teste escolhe pelos dois lugares.
// apoio (v0.97.0): o apoio inicial (id, ou lista com um por jogador). v1.7.0: o passo monta o deck de apoio da partida (as 3
// do deck da conta já vêm marcadas); com apoio, as cartas pedidas entram no deck (no lugar das outras); sem ele, confirma.
async function escolherApoio(page,turn,apoio){
 const wanted=[].concat(apoio||[]);
 for(const id of wanted){
  const st=await page.evaluate(()=>window.GoghosSelecaoTela.snapshot().apoio);
  if(!st||st.picked.includes(id))continue;
  if(st.picked.length>=st.limite){const out=st.picked.find(x=>!wanted.includes(x));if(out)await page.locator('.sel-apoio[data-apoio="'+out+'"]').click();}
  await page.locator('.sel-apoio[data-apoio="'+id+'"]').click();
 }
 await page.locator('#sel-confirm').click();
 await page.waitForFunction(seat=>{const s=window.GoghosSelecaoTela?.snapshot();return !s||!s.apoio||s.apoio.seat!==seat;},turn.seat);
}
async function concluirSelecao(page,{personagem=null,iniciar=true,modo='solo',apoio=null}={}){
 await page.locator('#selecao').waitFor();
 const pergunta=page.locator('.sel-modo [data-modo="'+modo+'"]');
 if(await pergunta.count()&&await pergunta.isVisible())await pergunta.click();
 else if(modo!=='solo')await page.evaluate(m=>window.GoghosSelecaoTela.escolherModo?.(m),modo);
 for(;;){
  const turn=await vezDoJogador(page);
  if(turn.done)break;
  if(turn.type==='apoio'){await escolherApoio(page,turn,apoio);continue;}
  // v1.0.0: só os personagens que o lugar pode escolher agora (os bloqueados da coleção levam cadeado).
  const free=page.locator('.sel-pick.is-selectable');
  // personagem pode ser uma lista (2 jogadores): cada escolha usa o primeiro nome da lista ainda livre.
  let target=null;
  for(const name of turn.type==='pick'&&personagem?[].concat(personagem):[]){const t=page.locator('.sel-pick.is-selectable[aria-label^="'+name+', "]');if(await t.count()){target=t;break;}}
  if(!target||!await target.count()){
   const labels=await free.evaluateAll(list=>list.map(b=>b.getAttribute('aria-label')));
   const index=labels.findIndex(label=>!personagem||![].concat(personagem).some(name=>label.startsWith(name+', ')));
   target=free.nth(Math.max(0,index));
  }
  if(!await target.evaluate(b=>b.classList.contains('is-selected')))await target.click();
  await page.locator('#sel-confirm').click();
  await page.waitForFunction(step=>{const s=window.GoghosSelecaoTela?.snapshot();return !s||s.step>step;},turn.step);
 }
 const result=await page.evaluate(()=>window.GoghosSelecaoTela.snapshot());
 if(iniciar){
  await page.getByRole('button',{name:'Iniciar batalha',exact:true}).click();
  // A batalha começa depois do fade para a tela de recarregamento.
  await page.waitForFunction(()=>window.GoghosBattle?.snapshot().phase==='active'&&!document.querySelector('#recarga.visivel'),null,{timeout:30000});
 }
 return result;
}
// v1.0.0: conta com todos os personagens (e, com ranked, os requisitos do Ranked), para os testes que escolhem
// personagens fora dos três iniciais. Só grava se a página ainda não tiver conta (recarregar mantém o que o teste fez).
const TODOS=['Unicorn','Sam','Sarck','Nully','Mike','Penxy','Striker','Vaglar','Linix','Draktar','Elish','Daztirry','Zuri','Rayvilin','Fonior','Rayyb','Dashow Only','Z-Zus','P.ULLYS','Eletric','Endrik','Jonh','Barn','Chama','Stally','Petra','DD-X','Cavaleiro','Sheriff'];
async function contaCompleta(page,{ranked=false,extra={}}={}){
 await page.addInitScript(perfil=>{try{if(!localStorage.getItem('goghos.sanctuary.v1'))localStorage.setItem('goghos.sanctuary.v1',JSON.stringify(perfil));}catch{}},
  {dataVersion:1,reset:'v1.0.0',characters:TODOS,trophies:ranked?1800:0,...extra});
}
// Os testes de efeitos montam as equipes por conta própria e usam a lista antiga.
function lista(url){const address=new URL(url);address.searchParams.set('selecao','lista');return address.href;}
// v0.99.12: os bots recebem apelidos sorteados do placar (LuaTorta, CapuzRosa...). Mapa vaga → nome mostrado.
async function nomesDosBots(page){return page.evaluate(()=>Object.fromEntries(GoghosSelecaoTela.snapshot().seats.map(s=>[s.id,s.name])));}
module.exports={executablePath,acelerarSelecao,concluirSelecao,lista,nomesDosBots,contaCompleta,TODOS};
