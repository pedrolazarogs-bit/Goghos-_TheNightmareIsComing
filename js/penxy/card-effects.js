// Bind the supplied effects to the real artwork and to confirmed combat events.
const ArenaCardEffects=(()=>{
 const E=window.Efeitos,layers=new Map();
 const sound=()=>{const p=GOGHOS.PresentationFX.getPreferences();return {som:!p.muted&&p.volume>0,volume:p.volume};};
 const fallback='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1536 2048"><path fill="#241e32" d="M768 60 1290 365V1570L768 1980 246 1570V365Z"/></svg>');
 function remove(button){
  const layer=layers.get(button);if(!layer)return;
  E.queimar.remover(layer.burn);E.desgaste.remover(layer.art);
  layer.frame.remove();layer.burn.remove();layers.delete(button);
 }
 function prepare(card,button){
  let layer=layers.get(button);
  if(!layer){
   const frame=document.createElement('span'),art=document.createElement('span'),img=new Image();
   frame.className='card-fx-frame'+(button.querySelector('.revised-face')?' cropped':'');
   frame.setAttribute('aria-hidden','true');art.className='card-fx-art';img.alt='';
   const profile=GoghosBattleLab.profile?.(card)||GoghosBattleLab.deck[card.art];
   img.src=profile.face||profile.image||fallback;
   art.append(img);frame.append(art);button.append(frame);
   // v0.86.0: a queimadura tem camada própria, do tamanho exato da moldura pintada e com a silhueta dela,
   // para o fogo contornar a carta por igual (a arte do personagem não tem o formato da moldura).
   const burn=document.createElement('span'),shape=new Image();
   burn.className='card-fx-burn';burn.setAttribute('aria-hidden','true');shape.alt='';shape.src=silhouette();
   burn.append(shape);button.append(burn);
   layer={frame,art,burn,turns:0,level:0};layers.set(button,layer);
  }
  placeBurn(layer.burn,button);
  return layer;
 }
 // Silhueta da moldura (GoghosCardShape) em PNG, na proporção da moldura: o contorno que o fogo segue.
 let shapeUrl=null;
 function silhouette(){
  if(shapeUrl)return shapeUrl;
  const S=window.GoghosCardShape,W=360,H=Math.round(W*S.FRAME.h/S.FRAME.w),c=document.createElement('canvas');
  c.width=W;c.height=H;const g=c.getContext('2d');
  S.path(g,{x:2,y:2,w:W-4,h:H-4});g.fillStyle='#fff';g.fill();
  return shapeUrl=c.toDataURL('image/png');
 }
 function placeBurn(burn,button){
  const W=button.offsetWidth,H=button.offsetHeight;if(!W||!H)return;
  const b=GoghosCardShape.layoutBox(button);
  Object.assign(burn.style,{left:b.left/W*100+'%',top:b.top/H*100+'%',width:b.width/W*100+'%',height:b.height/H*100+'%'});
 }
 // Chama v3: o cut-in mostra o rosto do Chama; as cartas da arena são SVG, então a arte vai pré-carregada aqui.
 let chamaArt=null;
 function chamaFace(){
  if(!chamaArt){const c=GoghosBattleLab.deck.find(card=>card.name==='Chama');chamaArt=new Image();chamaArt.decoding='async';chamaArt.src=c?.face||c?.image||fallback;}
  return chamaArt;
 }
 if(document.readyState==='loading')addEventListener('DOMContentLoaded',chamaFace,{once:true});else chamaFace();
 function fireball(source,target,victim,options){
  return E.bolaDeFogo(source,target,{
   ...options,acumular:true,ponto:{x:0.72,y:0.42},mira:{x:0.5,y:0.42},imagem:chamaFace(),rosto:{x:0.6,y:0.34},
   arteOrigem:source.querySelector('.original-card image:not(.card-health image)'),
   arteAlvo:target.querySelector('.original-card image:not(.card-health image)')||target,
   alvoQueima(turns){
    const layer=prepare(victim,target);
    layer.turns+=turns;
    return layer.burn;
   }
  });
 }
 function sync(card,button,visible,busy){
  if(!visible||!card.hp){remove(button);return;}
  const turns=card.status.find(effect=>effect.type==='burn')?.turns||0;
  const level=card.skill==='wear'?GoghosBattleLab.wearLevel(card.hp):0;
  if(!level&&!turns&&!layers.has(button))return;
  const layer=prepare(card,button);
  if(level!==layer.level){layer.level=level;E.desgaste(layer.art,level,sound());}
  if(!busy&&turns!==layer.turns){
   layer.turns=turns;
   if(turns)E.queimar(layer.burn,{...sound(),turnos:turns,acumular:false});
   else E.queimar.apagar(layer.burn);
  }
 }
 function pulse(hit,button){
  const layer=layers.get(button);
  if(!layer)return;
  if(hit.burn&&layer.turns){
   layer.turns--;E.queimar.tick(layer.burn,{...sound(),dano:hit.damage,numero:hit.target===hit.recipient});
  }
  if(hit.damage&&layer.level)E.desgaste.golpe(layer.art,sound());
 }
 // Barn (v0.87.0): camada exatamente sobre a arte pintada da carta, com um <img> da mesma arte.
 // Os efeitos da Hipnose medem a gema, os olhos e o rosto nela e prendem ali os estados persistentes.
 const artHosts=new Map();
 function artHost(button){
  const svg=button?.querySelector?.('svg.original-card'),art=svg?.querySelector('image:not(.card-health image)');
  if(!art)return null;
  let host=artHosts.get(button);
  if(!host||!host.isConnected){
   host=document.createElement('span');host.className='card-fx-host';host.setAttribute('aria-hidden','true');
   const img=new Image();img.alt='';host.append(img);button.append(host);artHosts.set(button,host);
  }
  const img=host.firstChild,src=art.getAttribute('href')||art.getAttribute('xlink:href')||'';
  if(img.getAttribute('src')!==src)img.src=src;
  const W=button.offsetWidth,H=button.offsetHeight,vb=svg.viewBox.baseVal,VW=vb?.width||1536,VH=vb?.height||2230;
  if(W&&H){
   const k=Math.min(W/VW,H/VH),ox=(W-VW*k)/2,oy=H-VH*k,num=n=>Number(art.getAttribute(n))||0;
   const x=ox+num('x')*k,y=oy+num('y')*k,w=(num('width')||VW)*k,h=(num('height')||VH)*k;
   Object.assign(host.style,{left:x/W*100+'%',top:y/H*100+'%',width:w/W*100+'%',height:h/H*100+'%'});
  }
  return host;
 }
 function clear(){for(const button of layers.keys())remove(button);for(const [button,host] of artHosts){window.Efeitos?.hipnose?.remover(button);host.remove();}artHosts.clear();}
 return {sound,fireball,sync,pulse,clear,remove,artHost};
})();
