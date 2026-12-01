// Sobreposição dos efeitos na perspectiva (v0.71.0): marcas persistentes de uma carta de trás não podem pintar
// por cima das cartas que estão à frente dela. Mede pixel a pixel, com e sem as camadas de efeito.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {executablePath,lista}=require('./lib/selecao');
const arena=process.env.ARENA_URL||'http://127.0.0.1:8000/arena-batalha.html';
const lineup={blue:['Sam','Elish','Penxy','Zuri'],red:['Cavaleiro','Endrik','Petra','DD-X']};
// Cada caso põe um efeito persistente na carta de trás (posição 2) da equipe indicada.
const cases=[
 ['Aura da Penxy','blue',t=>PenxyFX.aura(t,{sound:false})],
 ['Aura da Penxy','red',t=>PenxyFX.aura(t,{sound:false})],
 ['Presa do Draktar','blue',(t,o)=>DraktarFX.hunt(o,t)],
 ['Presa do Draktar','red',(t,o)=>DraktarFX.hunt(o,t)],
 ['Livro do Vaglar','blue',(t,o)=>VaglarFX.curse(o,t)],
 ['Livro do Vaglar','red',(t,o)=>VaglarFX.curse(o,t)],
 ['Estrela Celeste da Unicorn','blue',t=>UnicornFX.showAura(t)],
 ['Lentidão da Assombração','red',t=>PenxyFX.slow(t,{sound:false})],
 ['Proteção do Z-Zus','blue',(t,o,mate)=>ZzusFX.hero.bind(mate,t,{instant:true,label:'♥'})],
 ['Proteção do Z-Zus','red',(t,o,mate)=>ZzusFX.hero.bind(mate,t,{instant:true,label:'♥'})],
 ['Estrela Celeste da Unicorn','red',t=>UnicornFX.showAura(t)],
 ['Adrenalina Oni','blue',t=>Efeitos.adrenalinaOni.aura(t,{turnos:4,som:false})],
 ['Adrenalina Oni','red',t=>Efeitos.adrenalinaOni.aura(t,{turnos:4,som:false})]
];
(async()=>{
 const browser=await chromium.launch({executablePath,args:['--no-sandbox']});
 const failures=[];
 try{
  for(const [name,team,apply] of cases){
   const page=await browser.newPage({viewport:{width:1600,height:900}});
   const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await page.route(/\/js\/penxy\/battle\.js(\?|$)/,async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+`
;(()=>{const m=window.GoghosBattleLab,idx=n=>m.roster.indexOf(n);window.GoghosBattleLab={...m,start(s,now){return m.start(s,now,{blue:${JSON.stringify(lineup.blue)}.map(idx),red:${JSON.stringify(lineup.red)}.map(idx),player:'blue-0'});}};})();`});});
   await page.goto(lista(arena));
   await page.addStyleTag({content:'.combat-card,.combat-card *{animation:none!important;transition:none!important}'});
   await page.getByRole('button',{name:'Iniciar batalha'}).click();
   // Pausa logo no início: nenhum bot age e o campo fica parado.
   await page.locator('summary').click();await page.locator('#pause').click();
   await page.waitForTimeout(800);
   // other: carta do outro lado (Draktar e Vaglar miram rivais); mate: carta da mesma equipe atrás do alvo (Z-Zus protege aliados).
   const target=team+'-2',other=(team==='blue'?'red':'blue')+'-3',mate=team+'-3';
   // Aguarda a própria animação de entrada da marca, e então o que fica.
   if(apply)await page.evaluate(([fn,t,o,m])=>Promise.resolve((0,eval)('('+fn+')')(...[t,o,m].map(id=>document.querySelector('[data-battle-card="'+id+'"]')))).then(()=>{}),[apply.toString(),target,other,mate]);
   // Espera a animação de entrada terminar: o que interessa é a marca que fica.
   await page.waitForTimeout(2000);
   // Silhuetas das cartas que estão à frente do alvo (encolhidas para ignorar o antisserrilhado da borda).
   const occluders=await page.evaluate(t=>GoghosCardShape.occluders(document.querySelector('[data-battle-card="'+t+'"]'))
     .map(({r})=>{const cx=r.x+r.w/2,cy=r.y+r.h/2;return GoghosCardShape.POLY.map(([px,py])=>[cx+(r.x+px*r.w-cx)*.9,cy+(r.y+py*r.h-cy)*.9]);}),target);
   const own=await page.evaluate(t=>{const r=GoghosCardShape.bounds(document.querySelector('[data-battle-card="'+t+'"]'));return GoghosCardShape.POLY.map(([px,py])=>[r.x+px*r.w,r.y+py*r.h]);},target);
   const shot=()=>page.screenshot({type:'png'}).then(b=>b.toString('base64'));
   const hide=v=>page.evaluate(v=>{for(const e of document.body.children)if(!e.matches('main,dialog,output,script,style,link,#recarga'))e.style.visibility=v?'hidden':'';},v);
   const withFx=await shot();await hide(true);const without=await shot();await hide(false);
   const leak=await page.evaluate(async([a,b,polys,own])=>{
    const load=src=>new Promise(r=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);r(g.getImageData(0,0,c.width,c.height).data);};i.src='data:image/png;base64,'+src;});
    const [A,B]=await Promise.all([load(a),load(b)]),probe=document.createElement('canvas').getContext('2d');
    let n=0,bad=0;
    for(const poly of polys){
     probe.beginPath();poly.forEach(([x,y],i)=>i?probe.lineTo(x,y):probe.moveTo(x,y));probe.closePath();
     const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]);
     for(let y=Math.max(0,Math.floor(Math.min(...ys)/2)*2);y<Math.min(900,Math.max(...ys));y+=2)for(let x=Math.max(0,Math.floor(Math.min(...xs)/2)*2);x<Math.min(1600,Math.max(...xs));x+=2){
      if(!probe.isPointInPath(x,y))continue;n++;const k=(y*1600+x)*4;
      if(Math.max(Math.abs(A[k]-B[k]),Math.abs(A[k+1]-B[k+1]),Math.abs(A[k+2]-B[k+2]))>30)bad++;
     }
    }
    // A marca precisa continuar visível na parte descoberta da própria carta (o teste não vale se nada for desenhado).
    const inside=poly=>{probe.beginPath();poly.forEach(([x,y],i)=>i?probe.lineTo(x,y):probe.moveTo(x,y));probe.closePath();};
    let seen=0,ownN=0;
    const xs=own.map(p=>p[0]),ys=own.map(p=>p[1]),x0=Math.floor(Math.min(...xs)-12),x1=Math.max(...xs)+12,y0=Math.floor(Math.min(...ys)-12),y1=Math.max(...ys)+12;
    for(let y=Math.max(0,y0);y<Math.min(900,y1);y+=2)for(let x=Math.max(0,x0);x<Math.min(1600,x1);x+=2){
     if(polys.some(poly=>{inside(poly);return probe.isPointInPath(x,y);}))continue;
     ownN++;const k=(y*1600+x)*4;
     if(Math.max(Math.abs(A[k]-B[k]),Math.abs(A[k+1]-B[k+1]),Math.abs(A[k+2]-B[k+2]))>30)seen++;
    }
    return {n,bad,seen,ownN};
   },[withFx,without,occluders,own]);
   const ratio=leak.n?leak.bad/leak.n:0;
   const shown=leak.ownN?leak.seen/leak.ownN:0,visible=shown>=.01;
   console.log((ratio<=.004&&visible?'ok  ':'FAIL')+' '+name+' · '+team+' · '+occluders.length+' cartas à frente · '+(ratio*100).toFixed(2)+'% pintado por cima · '+(shown*100).toFixed(1)+'% visível na parte descoberta');
   if(ratio>.004)failures.push(name+' ('+team+')');
   if(!visible)failures.push(name+' ('+team+') não aparece na parte descoberta da carta');
   if(process.env.SHOT)await page.screenshot({path:process.env.SHOT+'/sobre-'+name.replace(/\W+/g,'-')+'-'+team+'.png'});
   assert(occluders.length>=1,'O alvo precisa ter carta à frente');
   if(errors.length)failures.push(name+': '+errors.join(' | '));
   await page.close();
  }
  assert.deepEqual(failures,[],'Efeitos pintando sobre cartas da frente: '+failures.join(', '));
  console.log('PASS marcas persistentes de cartas de trás não pintam sobre as cartas da frente.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e.message||e);process.exitCode=1;});
