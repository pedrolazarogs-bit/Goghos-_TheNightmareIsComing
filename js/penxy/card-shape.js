// Formato real da moldura das cartas (traçado da silhueta comum das cartas virgens, v0.66.0).
// Os efeitos usam este molde para contornar a carta em vez da caixa inteira do botão, que inclui a faixa de vida.
(function(root){
'use strict';
// Pontos normalizados (0–1) dentro da moldura pintada, a partir da ponta superior em sentido horário.
const POLY=Object.freeze([[0.5,0.0],[0.741,0.108],[0.869,0.101],[0.92,0.165],[0.999,0.213],[0.919,0.31],[0.919,0.5],[0.919,0.626],[0.975,0.69],[0.943,0.722],[0.981,0.823],[0.968,0.825],[0.865,0.818],[0.762,0.884],[0.693,0.878],[0.503,1.0],[0.489,0.996],[0.309,0.878],[0.237,0.884],[0.134,0.818],[0.02,0.824],[0.058,0.722],[0.025,0.69],[0.081,0.626],[0.081,0.5],[0.081,0.31],[0.002,0.212],[0.081,0.164],[0.131,0.101],[0.258,0.108]]);
// Moldura pintada dentro da arte 1536 × 2048.
const FRAME=Object.freeze({x:159,y:14,w:1218,h:2034,art:[1536,2048]});
function svgOf(el){
 if(!el)return null;
 if(el.matches?.('svg.original-card'))return el;
 return el.querySelector?.(':scope > svg.original-card')||el.querySelector?.('svg.original-card')||null;
}
/** Retângulo da moldura na janela (px da viewport). Sem carta desenhada, devolve a caixa do elemento. */
function bounds(target){
 const el=typeof target==='string'?document.querySelector(target):target;
 if(!el?.getBoundingClientRect)return null;
 const svg=svgOf(el),m=svg?.getScreenCTM?.();
 if(!m){const r=el.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height,cx:r.left+r.width/2,cy:r.top+r.height/2,el};}
 const a=new DOMPoint(FRAME.x,FRAME.y).matrixTransform(m),b=new DOMPoint(FRAME.x+FRAME.w,FRAME.y+FRAME.h).matrixTransform(m);
 const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y),w=Math.abs(b.x-a.x),h=Math.abs(b.y-a.y);
 return {x,y,w,h,cx:x+w/2,cy:y+h/2,el};
}
/**
 * v1.8.1: a moldura como um DOMRect (left, top, right, bottom, width, height, x, y), para os efeitos que mediam o botão
 * inteiro (com a faixa de vida). Fora de uma carta desenhada, devolve a caixa do próprio elemento.
 */
function rect(target){
 const el=typeof target==='string'?document.querySelector(target):target;
 if(!el?.getBoundingClientRect)return null;
 if(!svgOf(el))return el.getBoundingClientRect();
 const f=bounds(el);
 return {left:f.x,top:f.y,right:f.x+f.w,bottom:f.y+f.h,width:f.w,height:f.h,x:f.x,y:f.y};
}
/** Recorta o canvas na silhueta da carta (pad em px). Devolve false fora de uma carta desenhada (nada é recortado). */
function clip(g,target,pad=0){
 const el=typeof target==='string'?document.querySelector(target):target;
 if(!svgOf(el))return false;
 path(g,bounds(el),pad);g.clip();return true;
}
/** Caixa da moldura dentro do próprio elemento, em px de layout (sem transformações nem animações). */
function layoutBox(el){
 const svg=svgOf(el),W=el?.offsetWidth||0,H=el?.offsetHeight||0;
 if(!svg||!W||!H)return {left:0,top:0,width:W,height:H};
 const vb=svg.viewBox?.baseVal,VW=vb?.width||1536,VH=vb?.height||2048;
 const s=Math.min(W/VW,H/VH),ox=(W-VW*s)/2,oy=H-VH*s;
 return {left:ox+FRAME.x*s,top:oy+FRAME.y*s,width:FRAME.w*s,height:FRAME.h*s};
}
/** Traça o contorno da carta no canvas. pad afasta o contorno da borda em px; k escala em torno do centro. */
function path(g,r,pad=0,k=1){
 const sx=(r.w*k+pad*2)/r.w,sy=(r.h*k+pad*2)/r.h,cx=r.x+r.w/2,cy=r.y+r.h/2;
 g.beginPath();
 POLY.forEach(([px,py],i)=>{const x=cx+(r.x+px*r.w-cx)*sx,y=cy+(r.y+py*r.h-cy)*sy;i?g.lineTo(x,y):g.moveTo(x,y);});
 g.closePath();
}
/** Mesmo contorno como caminho SVG numa caixa w × h (para auras em SVG). */
function svgPath(w=100,h=167){return 'M'+POLY.map(([x,y])=>(x*w).toFixed(1)+' '+(y*h).toFixed(1)).join(' L')+' Z';}
// Cartas visíveis com a ordem de empilhamento (camada da equipe, camada da carta); recalculado no máximo uma vez por quadro.
let stackCache={t:-1,list:[]};
function stacked(){
 const now=performance.now();
 if(now-stackCache.t<12)return stackCache.list;
 const z=e=>+getComputedStyle(e).zIndex||0;
 stackCache={t:now,list:[...document.querySelectorAll('[data-battle-card]')].filter(e=>e.offsetParent!==null&&getComputedStyle(e).visibility!=='hidden')
  .map(e=>({el:e,z:[z(e.parentElement),z(e)],r:bounds(e)}))};
 return stackCache.list;
}
/** Cartas desenhadas à frente da carta do efeito (mesma regra de camadas do CSS) e próximas o bastante para cruzar o efeito. */
function occluders(target){
 const el=typeof target==='string'?document.querySelector(target):target,card=el?.closest?.('[data-battle-card]');
 if(!card)return [];
 const list=stacked(),me=list.find(c=>c.el===card);
 if(!me)return [];
 const m=me.r,near=c=>c.r.x<m.x+m.w*2&&c.r.x+c.r.w>m.x-m.w&&c.r.y<m.y+m.h*2&&c.r.y+c.r.h>m.y-m.h;
 return list.filter(c=>c!==me&&(c.z[0]>me.z[0]||c.z[0]===me.z[0]&&c.z[1]>me.z[1])&&near(c));
}
/**
 * Recorta o canvas para que o efeito de uma carta não pinte por cima das cartas à frente dela (perspectiva).
 * Chame dentro de save()/restore(), com o canvas em px da janela. Cobre a moldura e a faixa de vida de cada carta da frente.
 */
function behind(g,target){
 const list=occluders(target);
 for(const {r} of list){
  for(const shape of ['frame','ribbon']){
   g.beginPath();g.rect(-1e4,-1e4,3e4,3e4);
   if(shape==='frame')POLY.forEach(([px,py],i)=>{const x=r.x+px*r.w,y=r.y+py*r.h;i?g.lineTo(x,y):g.moveTo(x,y);});
   else{g.moveTo(r.x+r.w*.2,r.y+r.h*.95);g.lineTo(r.x+r.w*.86,r.y+r.h*.95);g.lineTo(r.x+r.w*.86,r.y+r.h*1.1);g.lineTo(r.x+r.w*.2,r.y+r.h*1.1);}
   g.closePath();g.clip('evenodd');
  }
 }
 return list.length>0;
}
/** Lado da carta que nenhuma carta da frente cobre: 1 = direita, -1 = esquerda, 0 = nada à frente. Para posicionar selos e escudos. */
function freeSide(target){
 const el=typeof target==='string'?document.querySelector(target):target,card=el?.closest?.('[data-battle-card]');
 const list=occluders(card);
 if(!list.length)return 0;
 const me=stacked().find(c=>c.el===card).r,cx=me.x+me.w/2;
 const near=list.reduce((a,b)=>Math.abs(b.r.x+b.r.w/2-cx)<Math.abs(a.r.x+a.r.w/2-cx)?b:a);
 return near.r.x+near.r.w/2>cx?-1:1;
}
function clipPolygon(){return 'polygon('+POLY.map(([x,y])=>(x*100).toFixed(1)+'% '+(y*100).toFixed(1)+'%').join(',')+')';}
root.GoghosCardShape=Object.freeze({POLY,FRAME,bounds,rect,clip,layoutBox,path,svgPath,clipPolygon,occluders,behind,freeSide});
})(globalThis);
