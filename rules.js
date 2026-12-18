// Clockwise from the lower edge. Y sun, R deer, G forest, W water, X special.
const map = [
 'GYRWGYWGYG',
 'WRGYRWGYXR',
 'RWXGYRWGRY',
 'YRGRWGYRGW',
 'WYWGXWRYWG',
 'RWRYGYGWRY',
 'WGYWYGXRYW',
 'GRWGWRYWXG',
 'RXGYRYWGYR',
 'GYWRWGRYGY'
].join('')
const starts = [[93,94,95,96],[30,40,50,60],[3,4,5,6],[39,49,59,69]]
const symbols = [...'RGYW']
function progress(p,side){
 const y=Math.floor(p/10), x=p%10
 return [9-y,x,y,9-x][side]
}
function legal(players,i,block){
 const moves=[], busy=new Set(players.flatMap(p=>p.pieces))
 const player=players[i]
 for(const from of player.pieces){
  if(progress(from,player.side)===9)continue
  for(const d of [-10,10,-1,1]){
   for(let to=from+d;to>=0&&to<100;to+=d){
    if(Math.abs(d)===1 && Math.floor(from/10)!==Math.floor(to/10))break
    if(busy.has(to)||map[to]===block)break
    moves.push({from,to})
   }
  }
 }
 return moves
}
function score(m,s){
 const a=progress(m.from,s), b=progress(m.to,s)
 return (b-a)*10+(b===9?55:0)+ (map[m.to]==='X'?5:0)
}
function best(list,value){
 return list.reduce((v,m)=>Math.max(v,value(m)),0)
}
function chooseBlock(players,i,block){
 const next=(i+1)%players.length
 const {level,side}=players[i]
 let high=-Infinity, pick
 for(const tile of symbols.filter(t=>t!==block)){
  const future=legal(players,i,tile)
  const replies=legal(players,next,tile)
  const value=best(future,m=>score(m,side))+future.length
   -best(replies,m=>score(m,players[next].side))*(level-1)*.35
   +Math.random()*(level===1?40:3)
  if(value>high){ high=value; pick=tile }
 }
 return pick
}
function choose(players,i,block,moves){
 const {level,side}=players[i], next=(i+1)%players.length
 let high=-Infinity, pick
 for(const m of moves){
  const copy=players.map((p,j)=>j!==i?p:{...p,pieces:p.pieces.map(x=>x===m.from?m.to:x)})
  for(const tile of map[m.to]==='X'?symbols.filter(t=>t!==block):[block]){
   let value=score(m,side)+Math.random()*(level===1?85:level===2?14:4)
   if(level>1){
    const future=legal(copy,i,tile)
    value+=best(future,a=>score(a,side))*.23+future.length*.25
    const replies=legal(copy,next,tile)
    value-=best(replies,a=>{
     let danger=score(a,players[next].side)
     if(level===3){
      const after=copy.map((p,j)=>j!==next?p:{...p,pieces:p.pieces.map(x=>x===a.from?a.to:x)})
      if(after[next].pieces.every(x=>progress(x,after[next].side)===9))return 500
      danger-=best(legal(after,i,tile),b=>score(b,side))*.35
     }
     return danger
    })*(level===3?.65:.24)
   }
   if(copy[i].pieces.every(x=>progress(x,side)===9))value+=1000
   if(value>high){ high=value; pick={...m,tile} }
  }
 }
 return pick
}


