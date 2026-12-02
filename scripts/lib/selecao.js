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
  if(!s||!s.turn)return {done:true};
  return s.turn.seat.controller==='player'?{type:s.turn.type,step:s.step}:false;
 },null,{timeout:60000,polling:50});
 return handle.jsonValue();
}
// Bane o primeiro disponível (preservando o personagem desejado) e escolhe o desejado, se ainda estiver livre.
// modo (v0.81.0): 'solo', 'mesmo' ou 'separados'; com dois jogadores, o teste escolhe pelos dois lugares.
async function concluirSelecao(page,{personagem=null,iniciar=true,modo='solo'}={}){
 await page.locator('#selecao').waitFor();
 const pergunta=page.locator('.sel-modo [data-modo="'+modo+'"]');
 if(await pergunta.count())await pergunta.click();
 else if(modo!=='solo')await page.evaluate(m=>window.GoghosSelecaoTela.escolherModo?.(m),modo);
 for(;;){
  const turn=await vezDoJogador(page);
  if(turn.done)break;
  const free=page.locator('.sel-pick[data-status=""]');
  // personagem pode ser uma lista (2 jogadores): cada escolha usa o primeiro nome da lista ainda livre.
  let target=null;
  for(const name of turn.type==='pick'&&personagem?[].concat(personagem):[]){const t=page.locator('.sel-pick[data-status=""][aria-label^="'+name+', "]');if(await t.count()){target=t;break;}}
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
// Os testes de efeitos montam as equipes por conta própria e usam a lista antiga.
function lista(url){const address=new URL(url);address.searchParams.set('selecao','lista');return address.href;}
module.exports={executablePath,acelerarSelecao,concluirSelecao,lista};
