// Positions are measured on the original transparent 1536 × 2048 character cards.
const ArenaArt=(()=>{
 // Perfil da forma em campo (o WOHS, segunda forma do Dashow Only, tem carta própria).
 const entry=c=>GoghosBattleLab.profile?GoghosBattleLab.profile(c):GoghosBattleLab.deck[c.art];
 function emblem(c){
  const profile=entry(c),source=profile.image,icon=globalThis.GoghosAbilityIcons?.forCard(profile);
  if(icon)return '<img class="ability-emblem ability-icon" src="'+icon+'" alt="" aria-hidden="true">';
  if(profile.face)return '<svg viewBox="812 1060 440 392" aria-hidden="true" class="ability-emblem"><image width="1536" height="2048" href="'+profile.face+'"/></svg>';
  if(['wear','fire','scare','soul','kick'].includes(c.skill))return '<svg viewBox="260 454 184 132" aria-hidden="true" class="ability-emblem"><image width="480" height="804" href="'+source+'"/></svg>';
  if(!source)return '<b aria-hidden="true">?</b>';
  return '<svg viewBox="15 30 218 192" aria-hidden="true" class="ability-emblem"><g clip-path="url(#ability-emblem)"><image href="'+source+'" x="-390" y="-505" width="768" height="1024"/></g></svg>';
 }
 function digits(box,value,life){
  const [x,y,w,h]=box;
  const edge=1212.92+.37794*x-y;
  const background=life?'<path fill="#cabbb5" d="M0 '+edge+' L'+w+' '+(edge+.37794*w)+' V'+h+' H0 Z"/>':'';
  return '<svg x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'"><rect width="100%" height="100%" fill="#fefbeb"/>'+background+
   '<text'+(life?' class="printed-life"':' class="printed-attack"')+' x="50%" y="50%" text-anchor="middle" dominant-baseline="central" fill="#19131a" font-size="'+h+'" textLength="'+Math.min(w-5,String(value).length*h*.5)+'" lengthAdjust="spacingAndGlyphs">'+value+'</text></svg>';
 }
 function svgText(x,y,width,size,value,className='',color='#19131a'){
  const text=String(value);
  const fit=text.length*size*.6>width?' textLength="'+width+'" lengthAdjust="spacingAndGlyphs"':'';
  return '<text x="'+x+'" y="'+y+'" class="'+className+'" fill="'+color+'" font-size="'+size+'" text-anchor="middle" dominant-baseline="central"'+fit+'>'+text+'</text>';
 }
 // v0.94.0: a vida fica crítica (pisca entre vermelho e verde) abaixo de 30% da vida total (antes 15%).
 const CRITICAL_PCT=30;
 function isCritical(c){return c.hp>0 && c.hp*100<c.maxHp*CRITICAL_PCT;}
 function missingFraction(c){return 1-Math.max(0,Math.min(1,c.hp/c.maxHp));}
 // End the live segment at the near edge of the heart so even 1% is visible.
 const meterWidth=562;
 function setMeterState(meter,c){
  if(meter.dataset.health===String(c.hp)&&meter.dataset.max===String(c.maxHp))return false;
  const lost=meter.dataset.max===String(c.maxHp)&&c.hp<Number(meter.dataset.health);
  meter.classList.toggle('took-damage',lost);
  meter.classList.toggle('life-critical',isCritical(c));
  meter.dataset.health=c.hp;
  meter.dataset.max=c.maxHp;
  return true;
 }
 function updateHealth(element,c){
  const ribbon=element.querySelector('.card-health');
  if(!setMeterState(ribbon,c))return;
  const edge=meterWidth*missingFraction(c);
  for(const mask of ribbon.querySelectorAll('clipPath rect'))mask.setAttribute('x',edge);
  ribbon.querySelector('text').textContent=String(c.hp);
  const printed=element.querySelector('.printed-life');
  printed.textContent=String(c.hp);
  if(printed.closest('.face-card')){/* a vida cresce para a direita, junto com o rótulo Life */
  }else if(!printed.closest('.revised-face'))printed.setAttribute('textLength',Math.min((GoghosCardValues.layoutFor(entry(c).index)?.hp[2]||336)-5,String(c.hp).length*(GoghosCardValues.layoutFor(entry(c).index)?.hp[3]||180)*.5));
 }
 function healthRibbon(c){
  // Coordinates are relative to the card tip. Both faces share the same live fill.
  const clip='hp-fill-'+c.id;
  const face='M0 0 L562 50 L562 145 L94 150 Z';
  const mask='<rect x="'+(meterWidth*missingFraction(c))+'" width="'+meterWidth+'" height="150"/>';
  return '<g class="card-health'+(isCritical(c)?' life-critical':'')+'" data-health="'+c.hp+'" data-max="'+c.maxHp+'" transform="translate(410 2048)" aria-hidden="true">'+
   '<path class="life-track" d="'+face+'" fill="#422436"/>'+
   '<defs><clipPath id="'+clip+'">'+mask+'</clipPath><clipPath class="trail-mask" id="'+clip+'-trail">'+mask+'</clipPath></defs>'+
   '<path class="damage-trail" clip-path="url(#'+clip+'-trail)" d="'+face+'" fill="#ff9a39"/>'+
   '<g class="life-fill" clip-path="url(#'+clip+')">'+
    '<path d="'+face+'" fill="#a0145f"/>'+
    '<path d="M0 0 L562 50 L562 119 L55 89 Z" fill="#ff0055"/>'+
   '</g>'+
   '<text x="537" y="145" text-anchor="end" fill="white" font-size="160">'+c.hp+'</text>'+
   '<image href="'+('assets/player-panel-v048/heart.png')+'" x="562" y="27" width="162" height="154"/></g>';
 }
 const INK='#19131a';
 const escapeText=v=>String(v).replace(/[&<>]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[ch]));
 // "45×2" vira número principal e multiplicador pequeno, como nas cartas impressas.
 function attackLabel(c,value){
  return String(value)+(typeof value==='number'?entry(c).attackMark||'':'');
 }
 function attackParts(label){const [main,mult]=String(label).split('×');return [main,mult?'×'+mult:''];}
 /** Atualiza o ataque mostrado na carta (o multiplicador fica menor nas cartas virgens). */
 function setAttack(element,label){
  const main=element.querySelector('.printed-attack');if(!main)return;
  const mult=element.querySelector('.printed-mult');
  if(!mult){main.textContent=label;return;}
  const [a,b]=attackParts(label);main.textContent=a;mult.textContent=b;
 }
 /** Troca o nome do ataque impresso na carta virgem (Dashow Only → Heart Attack quando o WOHS está em campo). */
 function setAttackName(element,attackName){
  const node=element.querySelector('.printed-attack-name');
  if(!node||!attackName||node.dataset.name===attackName)return;
  node.dataset.name=attackName;
  const words=attackName.split(' '),half=Math.ceil(words.length/2),lines=attackName.length>9&&words.length>1?[words.slice(0,half).join(' '),words.slice(half).join(' ')]:[attackName];
  node.setAttribute('y',lines.length>1?1176:1206);
  node.innerHTML=lines.map((l,i)=>'<tspan x="'+(i?772:748)+'"'+(i?' dy="31"':'')+'>'+(i?'':'| ')+escapeText(l)+'</tspan>').join('');
 }
 function card(c,withHealth=false){
  const profile=entry(c),layout=GoghosCardValues.layoutFor(profile.index);
  if(profile.face){
   // Carta virgem: a moldura traz os ícones e o jogo escreve os valores no lugar e no estilo das cartas impressas
   // (nome à esquerda, ataque com multiplicador e "Atk", vida grande com "Life"), sem recortes sobre a arte.
   const badge=c.role==='Mago'?svgText(420,902,105,86,c.mana??3,'printed-mana'):profile.cardBadge===undefined?'':svgText(420,profile.skill==='celestial'?549:902,116,86,profile.cardBadge,'printed-badge');
   const [atkMain,atkMult]=attackParts(c.skill==='sharpen'?Math.round(GoghosBattleLab.sharpenFraction*100)+'%':c.atk===null?'—':c.hits>1&&c.atk===c.baseAtk*c.hits?String(c.baseAtk)+'×'+c.hits:attackLabel(c,c.atk));
   // Valores que a própria arte já traz impressos (WOHS: nome, nome do ataque e fôlego) não são escritos de novo.
   const printed=new Set(profile.printed||[]);
   const name=profile.name.toLocaleUpperCase('pt-BR'),attackName=profile.attackName&&profile.attackName!=='—'&&!printed.has('attackName')?profile.attackName:'';
   const nameFit=name.length*100*.62>430?' textLength="430" lengthAdjust="spacingAndGlyphs"':'';
   const words=attackName.split(' '),half=Math.ceil(words.length/2),lines=attackName.length>9&&words.length>1?[words.slice(0,half).join(' '),words.slice(half).join(' ')]:[attackName];
   const rank=profile.cardRank===undefined?'':svgText(420,557,78,68,profile.cardRank,'printed-rank','#fff');
   const stats=svgText(768,167,152,138,c.speed??'—','printed-speed','#58435f')+rank+
    // Sem fôlego definido na versão atual, a carta mostra "—", como a ficha da arena.
    (printed.has('breath')?'':svgText(420,701,105,82,profile.breath??'—','printed-breath'))+badge+
    '<g fill="'+INK+'" stroke="'+INK+'" stroke-linejoin="round" paint-order="stroke fill">'+
     (printed.has('name')?'':'<text class="printed-name" x="318" y="1124" font-size="100" stroke-width="2"'+nameFit+'>'+escapeText(name)+'</text>')+
     (attackName?'<text class="printed-attack-name" x="748" y="'+(lines.length>1?1176:1206)+'" font-size="31" stroke-width=".6">'+lines.map((l,i)=>'<tspan x="'+(i?772:748)+'"'+(i?' dy="31"':'')+'>'+(i?'':'| ')+escapeText(l)+'</tspan>').join('')+'</text>':'')+
     '<text class="printed-attack-line" x="496" y="1284" font-size="90" stroke-width="5"><tspan class="printed-attack">'+atkMain+'</tspan>'+
      '<tspan class="printed-mult" y="1310" dx="8" font-size="46" stroke-width="2">'+atkMult+'</tspan><tspan class="printed-label" y="1310" dx="10" font-size="40" stroke-width="1">Atk</tspan></text>'+
     '<text class="printed-life-line" x="460" y="1524" font-size="198" stroke-width="6"><tspan class="printed-life">'+c.hp+'</tspan>'+
      '<tspan class="printed-label" y="1532" dx="14" font-size="48" stroke-width="1">Life</tspan></text>'+
    '</g>';
   return '<svg viewBox="0 0 1536 '+(withHealth?2230:2048)+'" class="original-card face-card" preserveAspectRatio="xMidYMax meet" aria-hidden="true">'+
    '<image class="card-art" width="1536" height="2048" href="'+profile.face+'"/>'+
    '<g class="card-values-ink">'+stats+'</g>'+(withHealth?healthRibbon(c):'')+'</svg>';
  }
  if(c.skill==='rearguard'){
   const face='<svg class="revised-face" x="120" width="1296" height="2048" viewBox="0 0 648 1024"><image width="648" height="1024" href="'+profile.image+'"/><rect x="145" y="595" width="133" height="69" fill="#fefbeb"/>'+svgText(212,630,129,67,c.atk,'printed-attack')+'<rect x="152" y="673" width="155" height="91" fill="#fefbeb"/>'+svgText(229,718,150,95,c.hp,'printed-life')+'<path d="M324 48l30 29-30 34-30-34z" fill="#fadfa1"/>'+svgText(324,77,53,55,c.speed,'printed-speed')+'</svg>';
   return '<svg class="original-card" viewBox="0 0 1536 '+(withHealth?2230:2048)+'">'+face+(withHealth?healthRibbon(c):'')+'</svg>';
  }
  if(['wear','fire','scare','soul','kick'].includes(c.skill)){
   const petra=c.skill==='wear';
   const erase=(petra||c.skill==='soul')?'':'<rect x="107" y="463" width="89" height="53" fill="#fefcea"/><path fill="#fefcea" d="M100 517H265V601H100Z"/><path fill="#cabbb5" d="M100 534L265 597V601H100Z"/>';
   const speed=petra?'<text x="242" y="76" text-anchor="middle" font-size="66" class="printed-speed">'+c.speed+'</text>':'';
   const face='<svg class="revised-face" x="157" width="1222" height="2048" viewBox="0 0 480 804"><image width="480" height="804" href="'+profile.image+'"/>'+erase+(c.role==='Mago'?'<circle cx="100" cy="349" r="19" fill="#f9dfa0"/>'+svgText(100,349,38,38,c.mana,'printed-mana'):'')+
    '<g fill="#151119">'+speed+'<text x="108" y="507" class="printed-attack" font-size="50">'+(c.atk??'—')+'</text><text x="110" y="590" class="printed-life" font-size="87">'+c.hp+'</text></g></svg>';
   return '<svg viewBox="0 0 1536 '+(withHealth?2230:2048)+'" preserveAspectRatio="xMidYMax meet" class="original-card" aria-hidden="true">'+face+(withHealth?healthRibbon(c):'')+'</svg>';
  }
  const hp=layout?.hp||[447,1341,343,182],attack=layout?.attack||[456,1183,180,120];
  const artwork=profile.image?'<image width="1536" height="2048" href="'+profile.image+'"/>':
   '<path d="M768 60 L1290 365 V1570 L768 1980 L246 1570 V365Z" fill="#241e32" stroke="#a992ae" stroke-width="20"/><text x="768" y="900" text-anchor="middle" fill="#dacddd" font-size="370">?</text><text x="768" y="1090" text-anchor="middle" fill="white" font-size="105">'+c.name+'</text><g fill="#e8d6ae" font-size="85"><text x="768" y="356" text-anchor="middle" class="placeholder-speed">'+c.speed+' VEL</text><text x="690" y="1300">ATQ</text><text x="840" y="1490">PV</text></g>';
  const correctedName=profile.name==='Stally'?
   '<path fill="#fffbe9" d="M270 1036H783L678 1145H270Z"/><path fill="#cbbdb7" d="M270 1110L737 1066L661 1145H270Z"/><text x="290" y="1130" font-size="103" textLength="376" lengthAdjust="spacingAndGlyphs" fill="#17131a">'+profile.name+'</text>':'';
  const speed=profile.skill==='aim'?
   '<g class="printed-speed-badge"><path d="M768 83L847 156L812 214L768 242L722 214L689 156Z" fill="#f8dfa3"/>'+svgText(768,162,128,128,c.speed,'printed-speed','#604e66')+'</g>':
   '<g class="printed-speed-badge" aria-hidden="true"><defs><linearGradient id="speed-bg-'+c.id+'" x1="0" x2="1"><stop stop-color="#ffb6dc"/><stop offset=".48" stop-color="#b9ddff"/><stop offset="1" stop-color="#d9ffbe"/></linearGradient></defs><rect x="381" y="669" width="78" height="62" rx="16" fill="url(#speed-bg-'+c.id+')" stroke="#fff8e8" stroke-width="5"/><text class="printed-speed" x="420" y="701" text-anchor="middle" dominant-baseline="central" fill="#58435f" font-size="70">'+(c.speed??'—')+'</text></g>';
  return '<svg viewBox="0 0 1536 '+(withHealth?2230:2048)+'" class="original-card" preserveAspectRatio="xMidYMax meet" aria-hidden="true">'+artwork+speed+correctedName+digits(hp,c.hp,true)+digits(attack,c.atk??'—',false)+(withHealth?healthRibbon(c):'')+'</svg>';
 }
 // v1.12.1: só a faixa da fila (turn-order-v050, 2048 × 2048) preenche a cunha. Dabby Edy (arte inteira) e os deuses
 // (carta com números) traziam outra imagem como faixa e vazavam da caixa da fila; agora entram como as outras cartas sem
 // faixa: a carta virgem recortada na mesma cunha.
 const isRibbon=src=>/turn-order-v050\//.test(src||'');
 function ribbon(c){const p=entry(c);return isRibbon(p.queueArt)?p.queueArt:p.face||p.image;}
 return Object.freeze({card,attackLabel,setAttack,setAttackName,emblem,setMeterState,updateHealth,isCritical,CRITICAL_PCT,missingFraction,printedAttack:c=>entry(c).attackName,ribbon,isRibbon});
})();
