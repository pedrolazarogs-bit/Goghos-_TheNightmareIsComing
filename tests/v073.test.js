// v0.73.0: filas alinhadas na perspectiva e efeitos novos da Rayvilin integrados.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
// Filas: lê a geometria do CSS e confere retas, progressão de escala, espelhamento e a equipe do jogador mais alta.
const css=read('css/arena-perspectiva.css');
const box=(team,depth)=>{
 const t=new RegExp('\\.team\\.'+team+'\\{left:([\\d.]+)px;top:([\\d.]+)px').exec(css);
 const c=new RegExp('\\.team\\.'+team+' \\.combat-card\\[data-depth="'+depth+'"\\]\\{left:([\\d.]+)px;top:([\\d.]+)px;width:([\\d.]+)px;height:([\\d.]+)px').exec(css);
 const [L,T]=[+t[1],+t[2]],[x,y,W,H]=c.slice(1).map(Number);
 // Moldura dentro do botão (GoghosCardShape.FRAME).
 return {cx:L+x+W*(.1035+.793/2),top:T+y+H*.1344,bot:T+y+H*(.1344+.7945),h:H*.7945};
};
const rows={blue:[0,1,2,3].map(d=>box('blue',d)),red:[0,1,2,3].map(d=>box('red',d))},slope={};
for(const [team,row] of Object.entries(rows)){
 for(const edge of ['top','bot']){
  const k=[1,2,3].map(i=>(row[i][edge]-row[i-1][edge])/(row[i].cx-row[i-1].cx));
  assert(Math.max(...k)-Math.min(...k)<3e-3,team+' '+edge+' em linha reta (arredondamento de 0,1 px): '+k);
  slope[team+edge]=k[0];
 }
 const r=[1,2,3].map(i=>row[i].h/row[i-1].h);
 assert(r[0]<r[1]&&r[1]<r[2],team+': escala em progressão de perspectiva');
 assert(Math.abs(row[3].h/row[0].h-.6)<.01,team+': a carta de trás tem 60% da da frente');
}
assert(Math.abs(slope.bluebot+slope.redbot)<.02&&Math.abs(slope.bluetop+slope.redtop)<.02,'Filas espelhadas');
assert(Math.abs((rows.blue[0].top+rows.blue[0].bot)/2-(rows.red[0].top+rows.red[0].bot)/2)<8,'Cartas da frente com o centro na mesma altura');
assert(rows.blue[0].bot<=661&&rows.blue[0].bot>=655,'Equipe do jogador ~40 px acima da v0.72.0 (base 702)');
// Horizonte comum: (base − horizonte)/altura é igual nas duas equipes.
const c=t=>(rows[t][0].bot-485)/rows[t][0].h;
assert(Math.abs(c('blue')-c('red'))<.005,'Mesmo chão para as duas equipes');
// O gerador reproduz exatamente as linhas do CSS.
const generated=execFileSync('python3',[path.join(root,'scripts/perspectiva-filas.py')],{encoding:'utf8'}).trim().split('\n');
for(const line of generated)assert(css.includes(line),'CSS em dia com scripts/perspectiva-filas.py: '+line.slice(0,60));
// Rayvilin: API original, ganchos da arena, mira na moldura, estátua na arte real e promessas que terminam.
const ray=read('js/penxy/efeito-rayvilin.js'),html=read('arena-batalha.html'),ui=read('js/penxy/interface.js');
assert(html.includes('js/penxy/efeito-rayvilin.js?v=0.99.13'));
for(const api of ['Efeitos.oxtail = ','Efeitos.estatua = ','Efeitos.estatua.rolar = ','Efeitos.estatua.petrificado = ','Efeitos.estatua.quebrar = ','Efeitos.estatua.executar = ','Efeitos.estatua.remover = '])
 assert(ray.includes(api),'Rayvilin exporta '+api);
assert(ray.includes('Górgona')&&ray.includes('escudoBronze'),'Versão nova (Górgona, escudo de Perseu)');
assert(ray.includes('op.signal?.aborted || op.encerrar?.()')&&ray.includes('op.pausado?.()'),'Cancelamento e pausa');
assert(!/rodar\(FIM, ev, desenhar, (limpar|function \(\) \{\}), calmo\)/.test(ray),'Todas as cenas repassam as opções');
assert(ray.includes('function caixa(el)')&&ray.includes('const ro = caixa(origem), rt = caixa(alvo)'),'Pontos da arte na moldura pintada');
assert(ray.includes('global.GoghosCardShape.POLY.forEach'),'Contorno real da moldura');
assert(ray.includes('function arteDoSvg(alvo)')&&ray.includes("svg.original-card image.card-art"),'Estátua recortada na arte da carta em SVG');
assert(ray.includes('if (!bateu) fim(false)')&&ray.includes('[E.fim, E.aoPetrificar].forEach'),'executar e remover não deixam promessa pendurada');
assert(ui.includes("dano:planned?planned.damage:actor.baseAtk")&&/ownNumber=[^;]*\[[^\]]*'stone'/.test(ui),'Oxtail mostra o dano real, uma vez só');
console.log('PASS v0.73.0: filas em linha reta, espelhadas e no mesmo chão; Rayvilin Górgona integrada com os ganchos da arena.');
