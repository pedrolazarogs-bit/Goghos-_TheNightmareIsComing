/* GOGHOS · Sons da tela de modos (v0.89.2). Sintetizados na hora (Web Audio), sem arquivos de áudio.
   passar   — mouse entra num painel: sininho com um sopro de brilho (tom diferente em cada painel);
   foco     — setas do teclado passam o foco: toque curto;
   escolher — clique num modo: batida grave, sopro e estrelinhas, com a melodia de cada modo (1 Jogador: arpejo;
              Coop: arpejo em dueto; VS: acorde de choque com tinido metálico);
   caixa    — "Pular banimentos": dois toques subindo (marcou) ou descendo (desmarcou);
   troca    — um extra entra no lugar de um personagem: puf de brilho, estrelinhas e um "boing" leve (baixinho).
   sel-*    — v0.95.0, tela de seleção: apontar (sel-passar), marcar (sel-marcar), travar a escolha (sel-escolher), banir
              (sel-banir), a vez do jogador (sel-vez), os últimos 5 segundos (sel-tique) e equipes prontas (sel-pronto).
   Segue as preferências de som do jogo (mudo e volume em GOGHOS.PresentationFX). O navegador só libera o áudio depois
   do primeiro clique ou tecla na página; antes disso os sons não tocam. */
(function(root){
'use strict';
let ac=null,mestre=null,medidor=null,ruidoBuf=null,liberado=false;
const ultimo={};const tocados=[];
const agora=()=>root.performance?.now?.()??Date.now();
function preferencias(){
 try{const p=root.GOGHOS?.PresentationFX?.getPreferences?.();if(p)return {mudo:!!p.muted||!(p.volume>0),volume:+p.volume};}catch{}
 return {mudo:false,volume:.38};
}
// Cria o contexto na primeira interação (clique ou tecla): só assim o navegador deixa tocar.
function liberar(event){
 if(event&&event.isTrusted===false)return;
 liberado=true;
 try{
  if(!ac){const C=root.AudioContext||root.webkitAudioContext;if(!C)return;ac=new C();
   mestre=ac.createGain();const comp=ac.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;
   medidor=ac.createAnalyser();medidor.fftSize=1024;mestre.connect(comp);comp.connect(medidor);medidor.connect(ac.destination);
   ruidoBuf=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const d=ruidoBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;}
  if(ac.state==='suspended')ac.resume()?.catch(()=>{});
 }catch{ac=null;}
}
if(root.document){root.document.addEventListener('pointerdown',liberar,{capture:true,passive:true});root.document.addEventListener('keydown',liberar,{capture:true,passive:true});}

// Peças: tom com deslize de frequência, sino (parciais desafinados) e ruído filtrado.
function env(g,t,pico,ataque,dur){g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,pico),t+ataque);g.gain.exponentialRampToValueAtTime(.0001,t+dur);}
function tom(t,{f,f2=f,tipo='sine',dur=.2,ganho=.1,ataque=.008,filtro=0}){
 const o=ac.createOscillator(),g=ac.createGain();o.type=tipo;o.frequency.setValueAtTime(f,t);if(f2!==f)o.frequency.exponentialRampToValueAtTime(f2,t+dur*.9);
 env(g,t,ganho,ataque,dur);let ultimoNo=o;
 if(filtro){const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=filtro;o.connect(lp);ultimoNo=lp;}
 ultimoNo.connect(g);g.connect(mestre);o.start(t);o.stop(t+dur+.03);
}
function sino(t,f,dur,ganho){const teto=ac.sampleRate*.45;   // parciais acima do limite do áudio ficam de fora
 for(const [k,d,g,at] of [[1,1,1,.004],[2.76,.55,.35,.003],[5.4,.3,.12,.002]])if(f*k<teto)tom(t,{f:f*k,dur:dur*d,ganho:ganho*g,ataque:at});}
function ruido(t,{dur=.2,ganho=.08,tipo='bandpass',f=2000,f2=f,q=1.2,ataque=.01}){
 const s=ac.createBufferSource(),fl=ac.createBiquadFilter(),g=ac.createGain();s.buffer=ruidoBuf;
 fl.type=tipo;fl.Q.value=q;fl.frequency.setValueAtTime(f,t);if(f2!==f)fl.frequency.exponentialRampToValueAtTime(f2,t+dur);
 env(g,t,ganho,ataque,dur);s.connect(fl);fl.connect(g);g.connect(mestre);s.start(t,Math.random()*.5);s.stop(t+dur+.03);
}
const NOTA={solo:1046.5,mesmo:1318.5,separados:1568,zeneerian:784};
const BRILHO=[2093,2349.3,2637,3136,3520,4186];
const sorteio=a=>a[Math.floor(Math.random()*a.length)];
const SONS={
 passar(t,{modo}){const f=NOTA[modo]||1175;sino(t,f,.42,.11);sino(t+.05,f*1.5,.34,.05);ruido(t,{dur:.2,ganho:.045,f:1600,f2:4200,q:.9});},
 foco(t,{modo}){const f=(NOTA[modo]||1175)/2;tom(t,{f,f2:f*1.06,tipo:'triangle',dur:.08,ganho:.08});sino(t+.02,f*2,.2,.035);},
 'passar-caixa'(t){tom(t,{f:1760,dur:.05,ganho:.03});},
 caixa(t,{marcada}){const [a,b]=marcada?[700,1050]:[700,470];ruido(t,{dur:.012,ganho:.08,tipo:'highpass',f:3000,ataque:.001});
  tom(t,{f:a,tipo:'triangle',dur:.06,ganho:.09});tom(t+.06,{f:b,tipo:'triangle',dur:.12,ganho:.09});},
 escolher(t,{modo}){
  tom(t,{f:150,f2:46,dur:.42,ganho:.34,ataque:.004});                       // batida grave
  ruido(t,{dur:.5,ganho:.13,tipo:'bandpass',f:3400,f2:500,q:.7,ataque:.02}); // sopro
  for(let i=0;i<7;i++)sino(t+.14+i*.055+Math.random()*.03,sorteio(BRILHO),.32,.028);
  if(modo==='mesmo'){
   [[523.3,659.3],[659.3,784],[784,1046.5],[1046.5,1318.5]].forEach(([a,b],i)=>{tom(t+i*.055,{f:a,tipo:'triangle',dur:.3,ganho:.075});tom(t+i*.055+.012,{f:b,tipo:'triangle',dur:.3,ganho:.06});});
   sino(t+.24,1318.5,.7,.07);sino(t+.25,1568,.7,.05);
  }else if(modo==='zeneerian'){
   // v0.99.2 · Desafio: Zeneerian: acorde menor grave e um sino que desce.
   for(const f of [73.4,87.3,110])tom(t,{f,tipo:'sawtooth',dur:.9,ganho:.06,filtro:900});
   [587.3,523.3,440,349.2].forEach((f,i)=>tom(t+.08+i*.07,{f,tipo:'triangle',dur:.34,ganho:.07}));
   sino(t+.36,293.7,1.1,.08);
  }else if(modo==='separados'){
   tom(t,{f:110,tipo:'sawtooth',dur:.38,ganho:.07,filtro:1400});tom(t,{f:164.8,tipo:'sawtooth',dur:.38,ganho:.06,filtro:1400});
   ruido(t+.02,{dur:.28,ganho:.1,tipo:'highpass',f:5200,ataque:.002});
   for(const f of [1380,2450,3710])tom(t+.02,{f,dur:.45,ganho:.035,ataque:.002});
   [440,523.3,659.3,880].forEach((f,i)=>tom(t+.06+i*.05,{f,tipo:'square',dur:.2,ganho:.03,filtro:2600}));
  }else{
   [523.3,659.3,784,1046.5].forEach((f,i)=>tom(t+i*.05,{f,tipo:'triangle',dur:.28,ganho:.1}));
   sino(t+.2,1046.5,.75,.08);
  }
 },
 troca(t){ruido(t,{dur:.24,ganho:.035,f:2400,f2:6200,q:1.4});tom(t,{f:380,f2:760,dur:.17,ganho:.04});
  for(let i=0;i<3;i++)sino(t+.06+i*.06,sorteio(BRILHO),.25,.018);},
 // v0.95.0 · Seleção: apontar uma faixa, marcar, travar a escolha, banir, a vez do jogador, os últimos segundos e equipes prontas.
 'sel-passar'(t){tom(t,{f:1320,f2:1480,tipo:'triangle',dur:.05,ganho:.035});},
 'sel-marcar'(t){tom(t,{f:660,f2:990,tipo:'triangle',dur:.09,ganho:.08});sino(t+.04,1760,.3,.045);},
 'sel-escolher'(t,{equipe}){
  tom(t,{f:180,f2:60,dur:.32,ganho:.28,ataque:.004});ruido(t,{dur:.32,ganho:.09,f:2600,f2:700,q:.8,ataque:.01});
  const base=equipe==='red'?[440,554.4,659.3,880]:[523.3,659.3,784,1046.5];
  base.forEach((f,i)=>tom(t+.04+i*.045,{f,tipo:'triangle',dur:.24,ganho:.075}));
  for(let i=0;i<4;i++)sino(t+.2+i*.05,sorteio(BRILHO),.3,.022);
 },
 'sel-banir'(t){
  tom(t,{f:120,f2:48,dur:.36,ganho:.32,ataque:.003});ruido(t,{dur:.07,ganho:.16,tipo:'highpass',f:2400,ataque:.001});
  tom(t+.02,{f:330,f2:150,tipo:'sawtooth',dur:.3,ganho:.05,filtro:1600});for(const f of [1180,1720])tom(t+.01,{f,dur:.3,ganho:.025,ataque:.002});
 },
 'sel-vez'(t){sino(t,1046.5,.45,.07);sino(t+.11,1568,.55,.06);},
 'sel-tique'(t,{resta}){const f=resta<=2?1480:1180;tom(t,{f,tipo:'square',dur:.04,ganho:.04,filtro:3200});},
 'sel-pronto'(t){
  tom(t,{f:130,f2:65,dur:.5,ganho:.3,ataque:.004});ruido(t,{dur:.6,ganho:.1,f:3200,f2:600,q:.7,ataque:.02});
  [523.3,659.3,784,1046.5,1318.5].forEach((f,i)=>tom(t+i*.06,{f,tipo:'triangle',dur:.4,ganho:.08}));
  sino(t+.3,1568,.9,.07);sino(t+.32,2093,.9,.05);
 }
};
const INTERVALO={passar:70,foco:40,'passar-caixa':90,troca:150,'sel-passar':60,'sel-tique':300};
// Toca um som da lista. Devolve true se tocou (som ligado, áudio liberado, página visível).
function tocar(nome,dados={}){
 const p=preferencias();
 if(p.mudo||!liberado||!SONS[nome]||root.document?.hidden)return false;
 const t0=agora();if(t0-(ultimo[nome]||-1e9)<(INTERVALO[nome]||0))return false;ultimo[nome]=t0;
 try{
  liberar();if(!ac)return false;
  mestre.gain.setValueAtTime(Math.min(1,p.volume*1.6),ac.currentTime);
  SONS[nome](ac.currentTime+.012,dados);
  tocados.push(nome);if(tocados.length>60)tocados.shift();
  return true;
 }catch(error){console.warn('Som da tela de modos',error);return false;}
}
// Para os testes: o que tocou e o pico do sinal na saída agora.
function estado(){return {liberado,contexto:ac?.state||'nenhum',tocados:[...tocados]};}
function pico(){if(!medidor)return 0;const d=new Float32Array(medidor.fftSize);medidor.getFloatTimeDomainData(d);let m=0;for(const v of d)m=Math.max(m,Math.abs(v));return m;}
root.GoghosModosSons=Object.freeze({tocar,estado,pico,SONS:Object.keys(SONS)});
})(typeof window!=='undefined'?window:globalThis);
