// v1.8.1 (pedido do autor): "Agora você vai rever alguns efeitos das habilidades, porque algumas, como a do John
// principalmente, elas não estão coerentes contornando a carta corretamente, nem o desenho da guitarra está muito grande.
// Então tente balancear melhor e colocar conforme a carta, coerente."
//  · Jonh: mede a moldura pintada (sem a faixa de vida), guitarra no tamanho da carta, guitarra cravada dentro da moldura
//    e virada para o lado livre, aura na silhueta e atrás das cartas da frente, selo -65% na borda livre.
//  · Cura padrão: a luz sobe dentro da silhueta da carta.
//  · Dez efeitos que mediam o botão inteiro passam a medir a moldura (GoghosCardShape.rect).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

// ---------- GoghosCardShape.rect / clip ----------
{
 class DOMPoint{constructor(x,y){this.x=x;this.y=y;}matrixTransform(m){return {x:m.a*this.x+m.e,y:m.d*this.y+m.f};}}
 const ctx={DOMPoint,console};ctx.globalThis=ctx;ctx.window=ctx;vm.createContext(ctx);
 vm.runInContext(read('js/penxy/card-shape.js'),ctx,{filename:'card-shape.js'});
 const S=ctx.GoghosCardShape;
 assert.equal(typeof S.rect,'function');assert.equal(typeof S.clip,'function');
 // Carta desenhada: arte 1536×2048 em escala 0,1 a partir de (100, 50); o botão é maior (inclui a faixa de vida).
 const svg={matches:s=>s==='svg.original-card',getScreenCTM:()=>({a:0.1,d:0.1,e:100,f:50})};
 const card={querySelector:s=>s.includes('svg.original-card')?svg:null,getBoundingClientRect:()=>({left:90,top:40,right:270,bottom:320,width:180,height:280,x:90,y:40})};
 const r=S.rect(card),F=S.FRAME;
 const near=(a,b,m)=>assert(Math.abs(a-b)<1e-9,m+': '+a+' ≠ '+b);
 near(r.left,100+F.x*0.1,'left');near(r.top,50+F.y*0.1,'top');near(r.width,F.w*0.1,'width');near(r.height,F.h*0.1,'height');
 near(r.right,r.left+r.width,'right');near(r.bottom,r.top+r.height,'bottom');
 assert(r.height<card.getBoundingClientRect().height,'a moldura é menor que o botão com a faixa de vida');
 // Fora de uma carta desenhada, devolve a caixa do próprio elemento e não recorta nada.
 const solto={querySelector:()=>null,getBoundingClientRect:()=>({left:1,top:2,right:11,bottom:22,width:10,height:20})};
 assert.equal(S.rect(solto).width,10);
 const chamadas=[];const g=new Proxy({},{get:(_,k)=>(...a)=>chamadas.push(k)});
 assert.equal(S.clip(g,solto),false);assert.equal(chamadas.length,0);
 assert.equal(S.clip(g,card,2),true);assert(chamadas.includes('clip'),'recorta na silhueta');
 assert(chamadas.filter(k=>k==='lineTo').length>=S.POLY.length-1,'traça o polígono da moldura');
}

// ---------- Jonh ----------
{
 const src=read('js/penxy/john-fx.js');
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const fn=nome=>{const m=src.match(new RegExp('const '+nome+' = \\(r\\) => (clamp\\([^;]+\\));'));assert(m,nome);return new Function('clamp','r','return '+m[1]).bind(null,clamp);};
 const sizeIn=fn('sizeIn'),sizeOn=fn('sizeOn');
 // Carta medida na arena: moldura 120×200 (red-1) e 180×300 (blue-0). Antes a guitarra media ~204 px numa moldura de 200.
 for(const h of [200,300]){
  const r={h};
  assert(sizeIn(r)<=h*0.4+1e-9,'na mão: até 40% da moldura');
  assert(sizeOn(r)<=h*0.5+1e-9,'cravada: até metade da moldura');
 }
 assert(sizeOn({h:200})<204/2,'guitarra cravada bem menor que a de antes');
 assert.match(src,/function rectOf\(t\)[\s\S]{0,400}GoghosCardShape/,'mede a moldura pela GoghosCardShape');
 assert.match(src,/shaped: !!\(f && f\.w\),[\s\S]{0,120}box: \{/,'marca a moldura e guarda a caixa do botão');
 assert.match(src,/stuck: \{ x: 0\.4, y: 0\.64 \}/,'ponto de cravar dentro da moldura');
 assert.match(src,/function stuckDir\(r\)[^\n]*freeSide/,'a guitarra aponta para o lado livre');
 assert.match(src,/function behindFront\(g, r\)[^\n]*behind\(/,'efeito atrás das cartas da frente');
 assert.match(src,/function cardPath\(g, r, pad\)[\s\S]{0,200}GoghosCardShape\.path/,'aura na silhueta da carta');
 assert.match(src,/function badgeAt\(/,'selo na borda livre');
 assert.match(src,/function artOf\(r\)[\s\S]{0,300}image\.card-art/,'fantasmas e falhas usam a arte da carta (SVG)');
 assert.match(src,/version: '1\.1\.0'/);
}

// ---------- Cura padrão e efeitos genéricos ----------
{
 const cura=read('js/penxy/efeito-cura-v0.1.0.js');
 assert.match(cura,/FORMA\(\)\.rect\(el\)/,'cura mede a moldura');
 assert.match(cura,/FORMA\(\)\.clip\(g, alvo, 2\)/,'a luz fica dentro da silhueta');
 assert.match(cura,/FORMA\(\)\.behind\(g, alvo\)/,'a luz fica atrás das cartas da frente');
 for(const f of ['efeito-zuri-v0.1.0','petra-laser','efeito-eletric-v0.1.0','efeito-linix-v0.1.1','efeito-sam-v0.1.1','efeito-striker','fonior-fx','pullys-fx','fighter-parry','sarck-jumpscare']){
  const s=read('js/penxy/'+f+'.js');
  assert.match(s,/const caixaCarta = el => \(global\.GoghosCardShape && global\.GoghosCardShape\.rect\(el\)\) \|\| el\.getBoundingClientRect\(\);/,f);
  assert((s.match(/caixaCarta\(/g)||[]).length>=1,f+' usa a moldura');
 }
}

// ---------- Versão e cache ----------
{
 assert.match(read('js/config.js'),/version:'1\.(8\.([1-9]|\d{2,})|9\.\d+|[1-9]\d\.\d+)'/);
 assert.match(JSON.parse(read('package.json')).version,/^1\.(8\.([1-9]|\d{2,})|9\.\d+|[1-9]\d\.\d+)$/);
 const h=read('arena-batalha.html');
 for(const f of ['card-shape.js?v=1.8.1','john-fx.js?v=1.8.1','efeito-cura-v0.1.0.js?v=1.8.1','efeito-zuri-v0.1.0.js?v=1.8.1','petra-laser.js?v=1.8.1','efeito-eletric-v0.1.0.js?v=1.8.1','efeito-linix-v0.1.1.js?v=1.8.1','efeito-sam-v0.1.1.js?v=1.8.1','efeito-striker.js?v=1.8.1','fonior-fx.js?v=1.8.1','pullys-fx.js?v=1.8.1','fighter-parry.js?v=1.8.1','sarck-jumpscare.js?v=1.8.1'])
  assert(h.includes('js/penxy/'+f),f);
 // card-shape antes dos efeitos que o usam.
 assert(h.indexOf('card-shape.js')<h.indexOf('john-fx.js')&&h.indexOf('card-shape.js')<h.indexOf('efeito-cura-v0.1.0.js'));
}
console.log('PASS v1.8.1: Jonh na moldura (guitarra no tamanho da carta, cravada dentro, aura na silhueta, atrás das cartas da frente), cura na silhueta e 10 efeitos medindo a moldura.');
