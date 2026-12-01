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
function clipPolygon(){return 'polygon('+POLY.map(([x,y])=>(x*100).toFixed(1)+'% '+(y*100).toFixed(1)+'%').join(',')+')';}
root.GoghosCardShape=Object.freeze({POLY,FRAME,bounds,layoutBox,path,svgPath,clipPolygon});
})(globalThis);
