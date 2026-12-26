const $=id=>document.getElementById(id)
const colors=['Keltainen','Sininen','Punainen','Vihreä']
const paint=['#ffc32c','#3985e5','#ed4035','#61b639']
const labels={Y:'Aurinko',W:'Vesi',R:'Peura',G:'Metsä',X:'Erikoisruutu'}
const levels=['Ihminen','AI · Helppo','AI · Keskitaso','AI · Vaikea']
const svg=id=>`<svg aria-hidden="true"><use href="#${id}"/></svg>`
const pawn=s=>`<i style="color:${paint[s]}">${svg('pawn')}</i>`
const token=t=>`<b class="${t}">${svg(t)}</b>`
const modal=$('modal'), board=$('board')
const key='totem-1'
const version='v9'
let game, selected, timer, audio, moving=false
function save(){
 try{localStorage.setItem(key,JSON.stringify(game))}catch{}
}
function fresh(n,settings,rotate=true){
 const sides=n===2?[0,2]:n===3?[0,1,2]:[0,1,2,3]
 const players=sides.map(side=>{
  const count=n===2?4:n===4?2:side===1?4:3
  return {side,level:settings[side],pieces:starts[side].slice(count===2?1:0,count===2?3:count)}
 })
 return {players,i:0,turn:1,block:symbols[Math.floor(Math.random()*4)],rotate,view:0,sound:game?.sound??true}
}
try{game=JSON.parse(localStorage.getItem(key))}catch{}
game ||= fresh(2,[0,0,2,0])
const current=()=>game.players[game.i]
function unlockAudio(){
 const Context=window.AudioContext||window.webkitAudioContext
 if(!Context||!game.sound)return
 try{
  if(!audio||audio.state==='closed')audio=new Context()
  if(audio.state!=='running')audio.resume().catch(()=>{})
 }catch{audio=null}
}
// Start playback within the tap and recover after returning from the background.
document.addEventListener('touchend',unlockAudio,{capture:true,passive:true})
document.addEventListener('click',unlockAudio,true)
function tone(freq,duration=.32){
 if(!game.sound||!audio||audio.state==='closed')return
 const now=audio.currentTime
 const osc=audio.createOscillator(), gain=audio.createGain()
 osc.frequency.value=freq
 gain.gain.setValueAtTime(0,now)
 gain.gain.linearRampToValueAtTime(.29,now+.009)
 gain.gain.exponentialRampToValueAtTime(.14,now+duration*.45)
 gain.gain.exponentialRampToValueAtTime(.001,now+duration)
 osc.connect(gain).connect(audio.destination)
 osc.start(now);osc.stop(now+duration)
}
$('sound').onclick=()=>{
 game.sound=!game.sound;save();soundIcon()
 if(game.sound){unlockAudio();tone(660,.55)}
}
function soundIcon(){
 $('sound').setAttribute('aria-pressed',game.sound)
 $('sound').setAttribute('aria-label',game.sound?'Mykistä äänet':'Ota äänet käyttöön')
 $('sound').innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9h4l5-4v14l-5-4H3Z M16 8${game.sound?'q4 4 0 8M19 5q7 7 0 14':'l7 8m0-8-7 8'}"/></svg>`
}
function show(html){
 clearTimeout(timer)
 modal.classList.remove('blockPicker','dragging')
 modal.style.removeProperty('--dx')
 modal.style.removeProperty('--dy')
 modal.innerHTML=html
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
modal.oncancel=e=>{e.preventDefault();if(!$('ok'))resume()}
function resume(){modal.close();render()}
function position(p){
 let x=p%10,y=Math.floor(p/10)
 for(let n=0;n<game.view;n++)[x,y]=[y,9-x]
 return 10*y+x
}
function draw(moves){
 const who=current()
 const destinations=moves.filter(m=>m.from===selected).map(m=>m.to)
 const cells=[]
 for(let p=0;p<100;p++){
  const owner=game.players.find(a=>a.pieces.includes(p))
  const start=starts.findIndex(row=>row.includes(p))
  const target=destinations.includes(p)
  const active=owner===who&&moves.some(m=>m.from===p)
  const done=owner&&progress(p,owner.side)===9
  cells[position(p)]=`<button data-p="${p}" aria-label="${p+1} ${labels[map[p]]} ${owner?colors[owner.side]:''} ${target?'siirry':''}" class="cell ${target?'target':''} ${p===selected?'selected':''} ${map[p]===game.block?'blocked':''} ${active&&!who.level?'active':''} ${game.last?.includes(p)?'last':''}" style="--edge:${paint[start]||'transparent'};--grain:${p*37%100}% ${p*67%100}%">${token(map[p])}${owner?pawn(owner.side):''}${done?'<em>✓</em>':''}</button>`
 }
 board.innerHTML=cells.join('')
}
function render(){
 clearTimeout(timer);save();soundIcon()
 const {players,i,block,turn}=game, who=current()
 const moves=legal(players,i,block)
 if(selected==null&&!who.level&&!game.change&&!game.end&&moves.length&&moves.every(m=>m.from===moves[0].from))selected=moves[0].from
 draw(moves)
 $('turn').innerHTML=`<small>VUORO ${turn}</small><strong style="color:${paint[who.side]}">${colors[who.side]}</strong><span>${game.end?'Peli päättyi':game.change?'Vaihda symboli':!moves.length?'Ei siirtoja':who.level?'AI miettii…':selected==null?'Valitse toteemi':'Valitse kohderuutu'}</span>`
 $('block').innerHTML=token(block)+`<div><small>ESTE</small><strong>${labels[block]}</strong></div>`
 $('players').innerHTML=players.map((a,j)=>`<div class="row ${j===i?'now':''}">${pawn(a.side)}<div>${colors[a.side]}<span>${levels[a.level]}</span></div><strong>${a.pieces.filter(p=>progress(p,a.side)===9).length}/${a.pieces.length}</strong></div>`).join('')
 if(game.end){
  show(`<h2>${game.end}</h2><p>Vuoroja yhteensä ${turn}</p><button id="again" class="gold">Uusi peli</button> <button id="look">Näytä lauta</button>`)
  $('again').onclick=setup;$('look').onclick=()=>modal.close()
 }else if(game.change){
  offerBlock(false)
 }else if(game.pass){
  show(`<h2>Anna iPad pelaajalle</h2><h2 style="color:${paint[who.side]}">${colors[who.side]}</h2><button class="gold" id="ready">Aloita vuoro</button>`)
  $('ready').onclick=()=>{game.pass=false;game.view=game.rotate?who.side:0;resume()}
 }else if(!moves.length){
  // Without a blocked symbol, only permanent obstructions remain.
  if(players.every((_,j)=>!legal(players,j,null).length)){
   game.end='Tasapeli';render()
  }else if(who.level){
   $('turn').querySelector('span').textContent='Ei siirtoja · AI vaihtaa esteen'
   timer=setTimeout(()=>finishBlock(chooseBlock(players,i,block)),1200)
  }else offerBlock(true)
 }else if(who.level)timer=setTimeout(()=>move(choose(players,i,block,moves)),850)
}
function offerBlock(stuck){
 const title=stuck?'Ei sallittuja siirtoja':'Valitse uusi este'
 const hint=stuck?'Voit vaihtaa esteen siirron sijasta. Sen jälkeen vuoro siirtyy seuraavalle.':'Valitse symboli, jonka ruutuihin ei voi enää siirtyä.'
 const choices=symbols.filter(t=>t!==game.block).map(t=>`<button data-t="${t}">${token(t)}${labels[t]}</button>`).join('')
 show(`<div class="handle"><h2>${title}</h2><small>Pidä pohjassa nähdäksesi laudan tai vedä siirtääksesi ikkunaa.</small></div><p>${hint}</p><div class="choices">${choices}</div>${stuck?'<button id="skip">Pidä nykyinen este</button>':''}`)
 modal.classList.add('blockPicker')
 const handle=modal.querySelector('.handle')
 handle.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  handle.setPointerCapture(e.pointerId)
  const {left,top}=modal.getBoundingClientRect()
  const dx=left-modal.offsetLeft-e.clientX, dy=top-modal.offsetTop-e.clientY
  modal.classList.add('dragging')
  handle.onpointermove=move=>{
   if(move.pointerId!==e.pointerId)return
   modal.style.setProperty('--dx',dx+move.clientX+'px')
   modal.style.setProperty('--dy',dy+move.clientY+'px')
  }
  handle.onlostpointercapture=()=>{
   handle.onpointermove=null
   modal.classList.remove('dragging')
  }
 }
 modal.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>finishBlock(b.dataset.t))
 if(stuck)$('skip').onclick=()=>finishBlock(game.block)
}
function finishBlock(tile){
 modal.close()
 game.block=tile
 game.change=false
 advance()
}
function advance(){

 game.i=(game.i+1)%game.players.length;game.turn++
 const who=current()
 game.pass=!who.level&&game.players.filter(p=>!p.level).length>1
 if(!who.level&&!game.pass)game.view=game.rotate?who.side:0
 selected=null;render()
}
async function move({from,to,tile}){
 if(moving)return
 moving=true
 const who=current(), piece=board.querySelector(`[data-p="${from}"] i`)
 const a=position(from), b=position(to)
 piece.parentNode.style.zIndex=5
 tone(420)
 if(piece.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const x=b%10-a%10,y=Math.floor(b/10)-Math.floor(a/10)
  const cell=piece.parentNode.getBoundingClientRect()
  try{await piece.animate([{transform:'none'},{transform:`translate(${x*cell.width}px,${y*cell.height}px)`}],{duration:280,easing:'ease-in-out'}).finished}catch{}
 }
 who.pieces[who.pieces.indexOf(from)]=to
 game.last=[from,to];selected=null;moving=false
 tone(progress(to,who.side)===9?820:445)
 if(who.pieces.every(p=>progress(p,who.side)===9)){
  game.end=colors[who.side]+' voitti!';render()
 }else if(map[to]==='X'&&!who.level){game.change=true;render()}
 else {if(tile)game.block=tile;advance()}
}
board.onclick=e=>{
 const cell=e.target.closest('button')
 if(!cell||moving||current().level||game.end||modal.open)return
 const p=+cell.dataset.p, moves=legal(game.players,game.i,game.block)
 const m=moves.find(a=>a.from===selected&&a.to===p)
 if(m)return move(m)
 selected=moves.some(a=>a.from===p)&&selected!==p?p:null
 render()
}
function setup(){
 if(moving)return
 const settings=[0,2,2,2]
 game.players.forEach(p=>settings[p.side]=p.level)
 let n=game.players.length
 show(`<h2>Uusi peli</h2><div class="choices">${[2,3,4].map(k=>`<button data-n="${k}">${k} pelaajaa</button>`).join('')}</div>
 <div id="options"></div><label class="row">Aloittaja<select id="first"></select></label><label><input type="checkbox" id="rotate" ${game.rotate?'checked':''}> Käännä lauta vuorossa olevalle</label>
 <p id="note">Uusi peli korvaa nykyisen pelin.</p>
 <button id="start" class="gold">Aloita</button> <button id="back">Takaisin</button>`)
 function options(){
  modal.querySelectorAll('[data-n]').forEach(b=>{
   b.className=+b.dataset.n===n?'gold':''
   b.onclick=()=>{n=+b.dataset.n;options()}
  })
  $('first').innerHTML=fresh(n,settings).players.map((p,j)=>`<option value="${j}">${colors[p.side]}</option>`).join('')
  $('options').innerHTML=fresh(n,settings).players.map(a=>`<label class="row">${pawn(a.side)}${colors[a.side]}<select data-side="${a.side}">${levels.map((l,j)=>`<option value="${j}" ${settings[a.side]===j?'selected':''}>${l}</option>`).join('')}</select></label>`).join('')
  modal.querySelectorAll('[data-side]').forEach(el=>el.onchange=()=>settings[el.dataset.side]=+el.value)
 }
 options()
 $('back').onclick=resume
 $('start').onclick=()=>{
  const next=fresh(n,settings,$('rotate').checked)
  if(next.players.every(a=>a.level)){ $('note').textContent='Valitse ainakin yksi ihminen.';return }
  game=next;selected=null
  game.i=+$('first').value
  game.view=game.rotate?(current().level?game.players.find(p=>!p.level):current()).side:0
  if(n>2)place(0);else resume()
 }
}
function place(j){
 const a=game.players[j]
 if(!a){resume();return}
 if(a.level||a.pieces.length===4){place(j+1);return}
 const count=a.pieces.length
 const update=()=>{
  show(`<h2>${colors[a.side]}</h2><p>Valitse ${count} lähtöruutua. Ruudut näkyvät omalta reunaltasi katsottuna vasemmalta oikealle.</p><div class="choices">${[...starts[a.side]].sort((x,y)=>progress(x,(a.side+1)%4)-progress(y,(a.side+1)%4)).map(x=>`<button data-x="${x}" class="${a.pieces.includes(x)?'gold':''}">${token(map[x])}${a.pieces.includes(x)?'✓':'–'}</button>`).join('')}</div><button id="ok" class="gold" ${a.pieces.length!==count?'disabled':''}>Jatka</button>`)
  modal.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{
   const p=+b.dataset.x
   if(a.pieces.includes(p))a.pieces=a.pieces.filter(x=>x!==p)
   else if(a.pieces.length<count)a.pieces.push(p)
   update()
  })
  $('ok').onclick=()=>place(j+1)
 }
 update()
}
$('new').onclick=setup
$('help').onclick=()=>{
 if(moving)return
 show(`<h2>Näin pelaat</h2>
 <p>Vie kaikki toteemisi vastakkaiselle reunalle ennen muita. Perille päässyt toteemi lukittuu ja saa merkin ✓.</p>
 <h3>Siirtäminen</h3><p>Napauta omaa toteemia ja sitten korostettua ruutua. Liiku vaaka- tai pystysuoraan haluamasi matka. Toisten ja omien nappuloiden sekä estesymbolin kohdalle tai yli ei saa siirtyä. Estetystä ruudusta saa lähteä.</p>
 <h3>Erikoisruutu ✳</h3><p>Kun pysähdyt harmaaseen ruutuun, valitse yksi kolmesta muusta symbolista uudeksi esteeksi. Vaihto edellyttää uutta siirtoa.</p>
 <h3>Vuorot</h3><p>Valitse nuorin pelaaja aloittajaksi. Vuoro kiertää myötäpäivään.</p>
 <h3>Jos et pääse liikkumaan</h3><p>Voit vaihtaa estesymbolin siirron sijasta tai pitää nykyisen esteen. Vuoro siirtyy sen jälkeen seuraavalle. Myös tekoäly voi vaihtaa esteen. Peli päättyy tasan vain, jos kukaan ei voisi liikkua millään estesymbolilla.</p>
 <p>Valitse Uusi peli vaihtaaksesi pelaajia. Peli tallentuu automaattisesti tälle laitteelle.</p>
 <footer><button id="close" class="gold">Jatka peliä</button><small>Totem ${version}</small></footer>`)
 $('close').onclick=resume
}
// iPad can restore the old viewport before finishing a rotation or app switch.
// Only resize the layout; rendering the game here would restart turn timers.
function fitViewport(){
 const viewport=window.visualViewport
 if(document.hidden||(viewport&&viewport.scale>1.01))return
 const heights=[innerHeight,viewport?.height]
 if(navigator.standalone||matchMedia('(display-mode: standalone)').matches){
  const short=Math.min(screen.width,screen.height)
  const long=Math.max(screen.width,screen.height)
  heights.push(innerWidth>short?short:long)
 }
 const height=Math.floor(Math.min(...heights.filter(h=>h>0)))
 if(!Number.isFinite(height))return
 const root=document.documentElement
 root.classList.toggle('ios-standalone',navigator.standalone===true)
 root.style.setProperty('--visible-height',height+'px')
 root.classList.toggle('compact',height<=820&&innerWidth>height)
}
let frame,early,late
function refit(){
 cancelAnimationFrame(frame)
 clearTimeout(early);clearTimeout(late)
 frame=requestAnimationFrame(fitViewport)
 early=setTimeout(fitViewport,200)
 late=setTimeout(fitViewport,850)
}
for(const event of ['pageshow','focus','resize','orientationchange'])window.addEventListener(event,refit)
document.addEventListener('visibilitychange',refit)
window.visualViewport?.addEventListener('resize',refit)
fitViewport()
render()
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js')

