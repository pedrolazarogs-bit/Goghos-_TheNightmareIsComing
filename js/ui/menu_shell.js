// A abertura obrigatória termina no menu; Play abre a arena em sua própria página.
// v1.1.1: quem volta de uma partida (botão Menu da tela de estatísticas ou da comemoração) chega com ?volta=1 e vai
// direto ao menu, sem repetir a abertura; abrir o jogo (ou recarregar a página) continua passando pela abertura.
(function(G){
'use strict';
const app=document.getElementById('app');
G.PresentationFX.init();
G.Soundtrack.init();
app.innerHTML=G.CosmosMenu.html();
const busca=new URLSearchParams(globalThis.location?.search||'');
if(busca.get('volta')==='1'){
 // Tira o ?volta=1 do endereço: recarregar a página mostra a abertura de novo.
 busca.delete('volta');
 try{const url=new URL(globalThis.location?.href);url.search=busca.toString();globalThis.history?.replaceState?.(globalThis.history.state,'',url);}catch{}
 G.Soundtrack.setContext('menu');
 G.CosmosMenu.mount(app);
 app.querySelector('.cosmos-menu')?.focus?.({preventScroll:true});
}else G.IntroPresenter.open({onClose:()=>G.CosmosMenu.mount(app)});
})(globalThis.GOGHOS);
