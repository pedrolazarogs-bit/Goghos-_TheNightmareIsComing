// Cenário "Caverna do Trono" (v0.82.0; sorteado com o mapa de Cristais a cada série desde a v0.82.1): fundo original da arena inspirado na referência enviada pelo autor —
// caverna de estalactites, cascata de lava caindo num portal com chifres, trono no alto da escadaria.
// Tudo é desenhado em vetor (nítido em qualquer tela) com sementes fixas; as animações são CSS em loop
// (css/cenario-caverna.css) e param com "Movimento reduzido". Ocupa a faixa acima do horizonte (1600 × 500).
(function(root){
'use strict';
const W=1600,H=500,CX=800;
// Portal e trono no centro, no alto da escadaria que desce até o horizonte (y=500).
const PORTAL={x:CX,y:262,r:118};
function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const f=n=>Math.round(n*10)/10;
// Massa de estalactites (do teto) ou estalagmites (do chão): borda serrilhada de pontas de alturas variadas.
function spikes(r,{from,x0,x1,base,hMin,hMax,wMin,wMax,lean=0}){
 const up=from==='bottom',edge=up?H+20:-20;
 let d='M'+x0+' '+edge+'L'+x0+' '+base,x=x0;
 while(x<x1){
  const w=wMin+r()*(wMax-wMin),h=hMin+r()*(hMax-hMin),tip=x+w*(0.35+r()*0.3)+lean*h;
  const y=up?base-h:base+h,shoulder=up?base-h*0.25*r():base+h*0.25*r();
  d+='L'+f(x+w*0.18)+' '+f(shoulder)+'L'+f(tip)+' '+f(y)+'L'+f(x+w*0.82)+' '+f(shoulder)+'L'+f(Math.min(x1,x+w))+' '+f(base+(r()-0.5)*14);
  x+=w;
 }
 return d+'L'+x1+' '+edge+'Z';
}
// Pontas soltas (estalagmites isoladas, mais altas e finas).
function needles(r,{n,x0,x1,base,hMin,hMax,w}){
 let d='';
 for(let i=0;i<n;i++){const x=x0+r()*(x1-x0),h=hMin+r()*(hMax-hMin),ww=w*(0.6+r()*0.8),k=(r()-0.5)*h*0.12;
  d+='M'+f(x-ww/2)+' '+base+'L'+f(x-ww*0.12+k*0.4)+' '+f(base-h*0.6)+'L'+f(x+k)+' '+f(base-h)+'L'+f(x+ww*0.16+k*0.4)+' '+f(base-h*0.55)+'L'+f(x+ww/2)+' '+base+'Z';}
 return d;
}
// Desenha uma camada com contorno de luz da lava do lado que olha para o centro.
function layer(d,fill,rim,shift){
 return (rim?'<path class="cv-rim" d="'+d+'" fill="'+rim+'" transform="translate('+shift+' 0)"/>':'')+'<path d="'+d+'" fill="'+fill+'"/>';
}
// Escamas da cascata de lava (os "chevrons" claros que descem), repetidas a cada 46 px para o loop.
function scales(x0,x1,y0,y1,step=46){
 let d='';
 for(let y=y0,row=0;y<y1;y+=step,row++){
  const off=row%2?23:0;
  for(let x=x0-46+off;x<x1;x+=46)d+='M'+x+' '+y+'q11 15 23 15t23-15';
 }
 return d;
}
function horns(){
 const {x,y,r}=PORTAL;
 // Dois chifres curvos e afiados abraçando o portal, como uma lua crescente partida.
 const left='M'+f(x-r*0.9)+' '+f(y+r*0.62)+'C'+f(x-r*1.38)+' '+f(y+r*0.05)+' '+f(x-r*1.05)+' '+f(y-r*0.95)+' '+f(x-r*0.08)+' '+f(y-r*1.12)+
  'C'+f(x-r*0.78)+' '+f(y-r*0.78)+' '+f(x-r*1.06)+' '+f(y-r*0.05)+' '+f(x-r*0.74)+' '+f(y+r*0.56)+'Z';
 const right='M'+f(x+r*0.96)+' '+f(y+r*0.5)+'C'+f(x+r*1.32)+' '+f(y-r*0.12)+' '+f(x+r*1.02)+' '+f(y-r*1.02)+' '+f(x-r*0.25)+' '+f(y-r*1.3)+
  'C'+f(x+r*0.62)+' '+f(y-r*0.98)+' '+f(x+r*1.1)+' '+f(y-r*0.25)+' '+f(x+r*0.8)+' '+f(y+r*0.46)+'Z';
 return left+right;
}
// Espinhos que saem da base do portal para os lados (as "asas" escuras).
function wings(r){
 const {x,y,r:R}=PORTAL;let d='';
 for(const side of [-1,1])for(let i=0;i<9;i++){
  const a=(side<0?Math.PI:0)+side*(-0.5+i*0.13+(r()-0.5)*0.06),len=R*(0.75+r()*0.75),w=7+r()*7;
  const bx=x+side*R*0.55,by=y+R*0.62+i*2,tx=bx+Math.cos(a)*len*1.25,ty=by+Math.sin(a)*len*0.75-len*0.18;
  const nx=-Math.sin(a)*w,ny=Math.cos(a)*w;
  d+='M'+f(bx+nx)+' '+f(by+ny)+'Q'+f((bx+tx)/2+nx*0.4)+' '+f((by+ty)/2+ny*0.4-8)+' '+f(tx)+' '+f(ty)+'Q'+f((bx+tx)/2-nx*0.2)+' '+f((by+ty)/2-ny*0.2)+' '+f(bx-nx)+' '+f(by-ny)+'Z';
 }
 return d;
}
function throne(){
 const {x,y}=PORTAL,b=y+86;
 return 'M'+(x-17)+' '+b+'L'+(x-17)+' '+(b-20)+'L'+(x-12)+' '+(b-44)+'L'+(x-16)+' '+(b-66)+'L'+(x-8)+' '+(b-54)+'L'+(x-5)+' '+(b-78)+'L'+x+' '+(b-58)+
  'L'+(x+5)+' '+(b-78)+'L'+(x+8)+' '+(b-54)+'L'+(x+16)+' '+(b-66)+'L'+(x+12)+' '+(b-44)+'L'+(x+17)+' '+(b-20)+'L'+(x+17)+' '+b+'Z'+
  'M'+(x-26)+' '+b+'L'+(x-24)+' '+(b-14)+'L'+(x+24)+' '+(b-14)+'L'+(x+26)+' '+b+'Z';
}
// Escadaria do trono até o horizonte e as lajes rachadas que levam ao chão da arena.
function stairs(){
 const top=PORTAL.y+86,n=6;let out='';
 for(let i=0;i<n;i++){
  const y=top+i*11,w=58+i*16;
  out+='<path d="M'+(CX-w)+' '+(y+11)+'L'+(CX-w+4)+' '+y+'L'+(CX+w-4)+' '+y+'L'+(CX+w)+' '+(y+11)+'Z" fill="'+(i%2?'#3d4044':'#44474c')+'"/><path d="M'+(CX-w+4)+' '+y+'H'+(CX+w-4)+'" stroke="#6b6d72" stroke-width="2"/>';
 }
 return out;
}
function slabs(r){
 const y0=PORTAL.y+152;
 // Laje principal irregular que se abre em direção ao horizonte.
 const main='M'+(CX-150)+' '+y0+'L'+(CX+150)+' '+y0+'L'+(CX+238)+' '+(y0+18)+'L'+(CX+300)+' '+(y0+26)+'L'+(CX+420)+' '+(H+4)+'L'+(CX-430)+' '+(H+4)+'L'+(CX-300)+' '+(y0+30)+'L'+(CX-226)+' '+(y0+16)+'Z';
 let cracks='';
 for(let i=0;i<9;i++){let x=CX-320+r()*640,y=y0+14+r()*30,d='M'+f(x)+' '+f(y);for(let k=0;k<4;k++){x+=(r()-0.5)*70;y+=6+r()*10;d+='L'+f(x)+' '+f(y);}cracks+=d;}
 const side='M'+(CX-520)+' '+(y0+44)+'L'+(CX-430)+' '+(y0+36)+'L'+(CX-380)+' '+(H+4)+'L'+(CX-620)+' '+(H+4)+'Z'+
  'M'+(CX+430)+' '+(y0+40)+'L'+(CX+540)+' '+(y0+48)+'L'+(CX+640)+' '+(H+4)+'L'+(CX+380)+' '+(H+4)+'Z';
 return '<path d="'+side+'" fill="#2f3235"/><path d="'+main+'" fill="#4a4d52"/><path d="'+main+'" fill="url(#cv-slab-shade)"/>'+
  '<path d="M'+(CX-150)+' '+y0+'L'+(CX+150)+' '+y0+'L'+(CX+238)+' '+(y0+18)+'" stroke="#74777d" stroke-width="3" fill="none"/>'+
  '<path d="'+cracks+'" stroke="#2a2c30" stroke-width="2.5" fill="none" stroke-linejoin="round"/>';
}
function embers(r,n){
 let out='';
 for(let i=0;i<n;i++){
  const x=f(60+r()*(W-120)),s=f(1.2+r()*2.6),dur=f(6+r()*7),delay=f(-r()*dur),drift=f((r()-0.5)*120),rise=f(260+r()*240);
  out+='<circle class="cv-ember" cx="'+x+'" cy="'+(H+10)+'" r="'+s+'" style="--d:'+dur+'s;--dl:'+delay+'s;--x:'+drift+'px;--y:-'+rise+'px"/>';
 }
 return out;
}
// Gotas de lava pingando das pontas próximas à cascata.
function drips(r){
 let out='';
 for(const [x,y] of [[612,118],[660,150],[948,132],[1004,104],[560,86],[1052,160]]){
  const dur=f(2.6+r()*2.4),delay=f(-r()*dur);
  out+='<ellipse class="cv-drip" cx="'+x+'" cy="'+y+'" rx="2.6" ry="4.2" style="--d:'+dur+'s;--dl:'+delay+'s"/>';
 }
 return out;
}
function build(){
 const r=rng(20261202),{x:PX,y:PY,r:PR}=PORTAL;
 const fallTop=-20,fallBottom=PY,fall='M'+(CX-74)+' '+fallTop+'L'+(CX+78)+' '+fallTop+'C'+(CX+84)+' 90 '+(CX+96)+' 170 '+(CX+108)+' '+fallBottom+'L'+(CX-106)+' '+fallBottom+'C'+(CX-92)+' 170 '+(CX-82)+' 90 '+(CX-74)+' '+fallTop+'Z';
 // Camadas de rocha, do fundo (mais avermelhado pela névoa da lava) para a frente (quase preto).
 const back=spikes(r,{from:'top',x0:-20,x1:W+20,base:40,hMin:40,hMax:150,wMin:50,wMax:110});
 const backB=spikes(r,{from:'bottom',x0:-20,x1:W+20,base:440,hMin:60,hMax:210,wMin:60,wMax:120});
 const midL=spikes(r,{from:'top',x0:-20,x1:690,base:20,hMin:60,hMax:240,wMin:46,wMax:96,lean:0.04});
 const midR=spikes(r,{from:'top',x0:910,x1:W+20,base:20,hMin:60,hMax:240,wMin:46,wMax:96,lean:-0.04});
 const midBL=spikes(r,{from:'bottom',x0:-20,x1:600,base:470,hMin:90,hMax:300,wMin:50,wMax:100});
 const midBR=spikes(r,{from:'bottom',x0:1000,x1:W+20,base:470,hMin:90,hMax:300,wMin:50,wMax:100});
 const frontL=spikes(r,{from:'top',x0:-20,x1:420,base:-6,hMin:80,hMax:330,wMin:60,wMax:130,lean:0.06});
 const frontR=spikes(r,{from:'top',x0:1180,x1:W+20,base:-6,hMin:80,hMax:330,wMin:60,wMax:130,lean:-0.06});
 const needlesL=needles(r,{n:7,x0:20,x1:520,base:H+4,hMin:140,hMax:340,w:46});
 const needlesR=needles(r,{n:7,x0:1080,x1:1580,base:H+4,hMin:140,hMax:340,w:46});
 return '<svg class="cv-scene" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">'+
  '<defs>'+
   '<linearGradient id="cv-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#160b10"/><stop offset=".55" stop-color="#2d1216"/><stop offset="1" stop-color="#5a1c1a"/></linearGradient>'+
   '<radialGradient id="cv-haze" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#ff5a2a" stop-opacity=".55"/><stop offset=".45" stop-color="#c8322a" stop-opacity=".22"/><stop offset="1" stop-color="#c8322a" stop-opacity="0"/></radialGradient>'+
   '<radialGradient id="cv-corner" cx="0" cy="1" r="1"><stop offset="0" stop-color="#e8553a" stop-opacity=".55"/><stop offset=".5" stop-color="#c8322a" stop-opacity=".12"/><stop offset="1" stop-color="#c8322a" stop-opacity="0"/></radialGradient>'+
   '<linearGradient id="cv-lava" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff3b1f"/><stop offset=".55" stop-color="#ff6a2a"/><stop offset="1" stop-color="#ff9a4a"/></linearGradient>'+
   '<radialGradient id="cv-portal" cx=".5" cy=".46" r=".55"><stop offset="0" stop-color="#ffd27a"/><stop offset=".45" stop-color="#ff8a3a"/><stop offset=".85" stop-color="#ff4a22"/><stop offset="1" stop-color="#c8281a"/></radialGradient>'+
   '<linearGradient id="cv-slab-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6a2a" stop-opacity=".18"/><stop offset=".35" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>'+
   '<clipPath id="cv-lava-clip"><path d="'+fall+'"/><circle cx="'+PX+'" cy="'+PY+'" r="'+PR+'"/></clipPath>'+
  '</defs>'+
  '<rect width="'+W+'" height="'+H+'" fill="url(#cv-sky)"/>'+
  '<rect width="'+W+'" height="'+H+'" fill="url(#cv-corner)"/><rect width="'+W+'" height="'+H+'" fill="url(#cv-corner)" transform="translate('+W+' 0) scale(-1 1)"/>'+
  '<ellipse class="cv-haze" cx="'+CX+'" cy="'+(PY+20)+'" rx="620" ry="330" fill="url(#cv-haze)"/>'+
  // Fundo distante.
  layer(back,'#4a2a2e')+layer(backB,'#52282a')+
  // Cascata de lava e portal (com as escamas descendo em loop).
  '<g class="cv-lava-glow"><path d="'+fall+'" fill="#ff5a2a" opacity=".35" transform="translate(0 0) scale(1)"/></g>'+
  '<path d="'+fall+'" fill="url(#cv-lava)"/><circle cx="'+PX+'" cy="'+PY+'" r="'+PR+'" fill="url(#cv-portal)"/>'+
  '<g clip-path="url(#cv-lava-clip)"><g class="cv-flow"><path d="'+scales(CX-130,CX+130,-46,PY+PR+46)+'" stroke="#ffe0a6" stroke-width="5" stroke-linecap="round" fill="none" opacity=".75"/></g>'+
   '<g class="cv-flow cv-flow-slow"><path d="'+scales(CX-130,CX+130,-23,PY+PR+46)+'" stroke="#ffb35c" stroke-width="3" stroke-linecap="round" fill="none" opacity=".55"/></g>'+
   '<rect class="cv-shimmer" x="'+(CX-140)+'" y="-20" width="280" height="'+(PY+PR+40)+'" fill="#fff3d0"/></g>'+
  // Rochas do meio, com borda vermelha virada para a lava.
  layer(midL,'#3a3c41','#c8322a',5)+layer(midR,'#3a3c41','#c8322a',-5)+layer(midBL,'#34363a','#d8442e',6)+layer(midBR,'#34363a','#d8442e',-6)+
  // Portal: asas de espinhos, chifres, trono e escadaria.
  '<path d="'+wings(r)+'" fill="#161317"/>'+
  '<path d="'+horns()+'" fill="#141115"/><path d="'+horns()+'" fill="none" stroke="#ff6a3a" stroke-width="1.5" opacity=".45"/>'+
  stairs()+'<path d="'+throne()+'" fill="#141115"/>'+slabs(r)+
  // Frente: pontas escuras que emolduram a cena.
  layer(frontL,'#1d1c20','#a8302a',4)+layer(frontR,'#1d1c20','#a8302a',-4)+
  layer(needlesL,'#232226','#e0502f',3)+layer(needlesR,'#232226','#e0502f',-3)+
  '<g class="cv-drips">'+drips(r)+'</g><g class="cv-embers">'+embers(r,46)+'</g>'+
  '<rect class="cv-pulse" width="'+W+'" height="'+H+'" fill="url(#cv-haze)" opacity=".0"/>'+
 '</svg>';
}
function mount(sky=document.querySelector('.sky')){
 if(!sky||sky.querySelector('.cv-scene'))return false;
 sky.insertAdjacentHTML('afterbegin',build());
 return true;
}
// Mapas da batalha (v0.82.1): cada série sorteia um. "?mapa=caverna|cristais" fixa o mapa (testes e preferência).
const MAPAS=Object.freeze(['cristais','caverna']);
function escolher(random=Math.random,pedido=''){
 return MAPAS.includes(pedido)?pedido:MAPAS[Math.min(MAPAS.length-1,Math.floor(random()*MAPAS.length))];
}
function sortear(random=Math.random){
 const pedido=new URLSearchParams(location.search).get('mapa')||'';
 const mapa=escolher(random,pedido);
 if(mapa==='caverna')mount();
 document.body.classList.toggle('cenario-caverna',mapa==='caverna');
 document.body.dataset.mapa=mapa;
 return mapa;
}
const api=Object.freeze({build,mount,escolher,sortear,MAPAS,PORTAL});
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else{root.GoghosCenarioCaverna=api;root.GoghosMapas=api;if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>sortear());else sortear();}
})(typeof globalThis!=='undefined'?globalThis:this);
