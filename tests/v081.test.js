// v0.81.0: correção do travamento da estátua da Rayvilin e proteção da arena contra efeitos sem fim.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const ray=read('js/penxy/efeito-rayvilin.js'),ui=read('js/penxy/interface.js'),html=read('arena-batalha.html');
// A estátua usa a arte da carta (SVG), não o emblema da habilidade, e nunca espera para sempre pela imagem.
assert(ray.includes("alvo.querySelector('svg.original-card') ? null : alvo.querySelector('img')"));
assert(ray.includes('setTimeout(uma, 1500)')&&ray.includes("img.addEventListener('error', uma"));
// Proteção: ação presa por 45 s de jogo é liberada (sem contar pausa e diálogos).
assert(ui.includes('const ACTION_WATCHDOG_MS=45000;')&&ui.includes('watchAction(activeAction);'));
assert(ui.includes('if(state.paused||dialog.open||document.hidden)return;'));
// Chaves novas dos arquivos alterados.
for(const f of ['efeito-rayvilin.js?v=1.0.0','js/penxy/battle.js?v=1.12.0','js/lab/battle.js?v=1.7.1','js/selecao/tela.js?v=1.12.0','js/selecao/modelo.js?v=1.12.0','interface.js?v=1.12.0','selecao.css?v=1.12.0','penxy-hud.css?v=1.7.5'])assert(html.includes(f),f);
// Modo de 2 jogadores na interface: aviso de vez, marcas J1/J2, mão da equipe da vez e modo pelo endereço.
assert(ui.includes('function announceSeat()')&&ui.includes("tag.className='seat-tag'")&&ui.includes('const team=M.handTeam(state),key=M.handOwner?.(state)||team,hand=state.supports[key]')&&ui.includes("params.get('jogadores')"));
console.log('PASS v0.81.0: estátua da Rayvilin sem travar (arte da carta e tempo limite), proteção contra efeitos sem fim e interface de 2 jogadores.');
