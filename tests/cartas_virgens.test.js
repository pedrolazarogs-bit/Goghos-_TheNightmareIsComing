// v0.66.0: cartas virgens, classes pelo losango inferior, molde da moldura e estrelas de habilidade.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const M=require('../js/penxy/battle.js');
global.DOMPoint=class{constructor(x,y){this.x=x;this.y=y;}matrixTransform(m){return new DOMPoint(m.a*this.x+m.c*this.y+m.e,m.b*this.x+m.d*this.y+m.f);}};
require('../js/penxy/card-shape.js');require('../js/penxy/ability-icons.js');
const S=globalThis.GoghosCardShape,I=globalThis.GoghosAbilityIcons;
const manifest=JSON.parse(fs.readFileSync(path.join(root,'assets/cartas-virgens-v066/manifest.json'),'utf8'));
// Classe impressa no losango inferior de cada carta virgem.
const classes={Unicorn:'Suporte',Sam:'Fighter',Sarck:'Assassin',Mike:'Destroyer',Penxy:'Assassin',Striker:'Destroyer',Vaglar:'Mago',Linix:'Fighter',Draktar:'Assassin',
 Elish:'Suporte',Daztirry:'Fighter',Zuri:'Suporte',Rayvilin:'Fighter',Fonior:'Mago','Dashow Only':'Tank','Z-Zus':'Tank','P.ULLYS':'Destroyer',Eletric:'Mago',
 Endrik:'Destroyer',Chama:'Mago',Petra:'Destroyer','DD-X':'Fighter',Cavaleiro:'Tank'};
for(const [name,role] of Object.entries(classes)){
 const c=M.deck.find(d=>d.name===name);
 assert(c,name);assert.equal(c.role,role,name+' segue o losango da carta');
 assert(c.face?.startsWith('assets/cartas-virgens-v066/'),name+' usa a carta virgem');
 assert(fs.existsSync(path.join(root,c.face)),c.face);
}
assert.equal(M.deck.filter(c=>c.face).length,Object.keys(classes).length);
assert.equal(M.deck.find(c=>c.name==='Dashow Only').damageReduction,0.05,'Escudo -5% impresso na carta');
assert.equal(M.deck.find(c=>c.name==='Z-Zus').damageReduction,0.2,'Escudo -20% impresso na carta');
for(const file of manifest.files)assert(fs.existsSync(path.join(root,'assets/cartas-virgens-v066',file.file)),file.file);
// Molde: polígono fechado dentro da caixa da moldura, com a ponta superior no centro.
assert(S.POLY.length>=20);
assert.deepEqual(S.POLY[0].map(v=>Math.round(v*100)),[50,0]);
for(const [x,y] of S.POLY)assert(x>=0&&x<=1&&y>=0&&y<=1);
const calls=[];const g={beginPath(){calls.push('b');},moveTo(x,y){calls.push(['m',x,y]);},lineTo(x,y){calls.push(['l',x,y]);},closePath(){calls.push('c');}};
S.path(g,{x:100,y:50,w:120,h:200},0);
assert.deepEqual(calls[1],['m',100+S.POLY[0][0]*120,50]);
assert.equal(calls.at(-1),'c');
const grown=[];S.path({beginPath(){},moveTo(x,y){grown.push([x,y]);},lineTo(x,y){grown.push([x,y]);},closePath(){}},{x:100,y:50,w:120,h:200},10);
assert(grown[0][1]<50,'pad afasta o contorno da moldura');
assert.match(S.svgPath(),/^M50\.0 0\.0 L/);
// A caixa de layout segue o viewBox xMidYMax meet da carta com a faixa de vida.
const fake={offsetWidth:150,offsetHeight:250,matches:()=>false,querySelector:()=>({viewBox:{baseVal:{width:1536,height:2230}}})};
const box=S.layoutBox(fake),s=Math.min(150/1536,250/2230);
assert(Math.abs(box.width-1218*s)<1e-6&&Math.abs(box.top-(250-2230*s+14*s))<1e-6);
// Estrelas de habilidade.
for(const c of M.deck){const icon=I.forCard(c);if(icon)assert(fs.existsSync(path.join(root,icon)),icon);}
assert.equal(I.forCard(M.deck.find(c=>c.name==='Penxy')),'assets/icones-v066/habilidades/penxy.png');
assert.equal(I.forCard(M.deck.find(c=>c.name==='Unicorn')),null,'Sem estrela avulsa, continua o recorte da carta');
const icons=JSON.parse(fs.readFileSync(path.join(root,'assets/icones-v066/manifest.json'),'utf8'));
for(const f of icons.files)assert(fs.existsSync(path.join(root,'assets',f.file)),f.file);
const reload=JSON.parse(fs.readFileSync(path.join(root,'assets/recarregamento-v065/manifest.json'),'utf8')).files[0];
assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'assets/recarregamento-v065',reload.file))).digest('hex'),reload.sha256);
console.log('PASS cartas virgens: 23 faces, classes do losango, escudos impressos, molde da moldura e estrelas de habilidade.');
