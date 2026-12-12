// Keep combat scenarios reproducible when a test needs particular opponents.
function fixedMatchups(model){
 return {...model,start(state,now,choice){
  if(!state.singlePlayer)return model.start(state,now,choice);
  const cards=Array.from({length:8},(_,i)=>(choice+i)%model.roster.length);
  state.singlePlayer=false;
  try{
   if(!model.start(state,now,{blue:cards.slice(0,4),red:cards.slice(4)}))return false;
  }finally{state.singlePlayer=true;}
  state.playerId='blue-0';
  state.cards.forEach(card=>{card.controller=card.id===state.playerId?'player':'bot';});
  // v1.4.0: a série começa sem controladores (modo local) e só aqui o jogador é definido. Se a Penxy do jogador abre a
  // série (o Draktar marcou outra presa), a escolha da Assombração precisa existir já nesta vez, como no jogo real.
  const first=state.cards.find(card=>card.id===state.order[state.cursor]);
  if(first?.name==='Penxy'&&first.controller==='player'&&!state.haunt&&!state.hauntPicker){
   state.hauntPicker=first.id;
   if(model.targetPrompt(state)?.kind!=='haunt')state.hauntPicker=null;
  }
  return true;
 }};
}
module.exports=fixedMatchups;
