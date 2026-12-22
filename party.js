'use strict'
const roomCode=new URLSearchParams(location.search).get('room')
const online=/^[A-F0-9]{8}$/.test(roomCode||'')
const watching=online&&new URLSearchParams(location.search).has('watch')
let focusName=''
let generation=0,team=null,syncing=false,updating=false,lastMove='',sentAt=0,signalUntil=0,signalType=0,localSlot='',duelOpen=false,shownRound=-1
let signalSent=true
const walkers=new Map()
const calls=['','集合！','請支援','收到！']
const partyLink=()=>location.href='class.html'
async function roomRPC(op,arg={}){
 const {url,key}=window.SCHOOL,auth=sessionStorage.getItem('solo.class.session')
 if(!auth)throw Error('請先到教室登入')
 const sim=!url&&location.origin==='http://127.0.0.1:4180'
 if(!sim&&!url)throw Error('尚未連接雲端教室')
 const response=await fetch(sim?'/rpc':url+'/rest/v1/rpc/solo_api',{method:'POST',headers:{'Content-Type':'application/json',apikey:key,Authorization:sim?auth:'Bearer '+auth},body:JSON.stringify({op,arg:{code:roomCode,day:team?.day,...arg}}),signal:AbortSignal.timeout(9000)})
 if(response.status===401)throw Error('登入驗證失敗')
 const x=await response.json()
 if(!response.ok||op!=='leave'&&op!=='pulse'&&!x.me&&!(watching&&(x.host||x.canReclaim)))throw Error(x.message||'請以學生身分加入')
 return x
}
async function copyRoom(b){
 try{await navigator.clipboard.writeText(roomCode)}
 catch{prompt('無法自動複製，請手動複製房號',roomCode);return}
 const text=b.textContent;if(text==='✓ 已複製')return
 b.textContent='✓ 已複製';setTimeout(()=>b.textContent=text,1500)
}

async function leaveRoom(){
 if(!team||updating||!confirm(roomLeaveText(roomCode,team.host)))return
 updating=true;generation++
 try{
 const x=await roomRPC('leave')
 if(!x.left)throw Error('雲端教室尚未支援離開，請稍後再試')
 if(localSlot)for(const k of ['auto','manual'])localStorage.removeItem(localSlot+k)
 sessionStorage.removeItem('solo.class.last')
 localSlot='';team=null;partyLink()
 }catch(e){warnTeam(e.message);updating=false}
}
function warnTeam(msg){$('teamNote').textContent=msg}
setInterval(async()=>{
 if(!team?.host)return
 const seq=generation
 try{await roomRPC('pulse')}
 catch(e){if(seq===generation&&team?.host)warnTeam('房主連線中斷，將自動重試。'+e.message)}
},20000)
function claimHost(){
 if(team?.canClaim&&confirm('房主已失聯兩分鐘。確定接管房主權限？'))sendTeam('claim',{},()=>{if(!team.day)waiting();warnTeam('已接管房主權限')})
}
function reclaimHost(){
 if(team?.canReclaim&&confirm('確定取回房主權限？目前房主會變回一般玩家，代理需重新指定。'))sendTeam('reclaim',{},()=>{if(!watching&&!team.day)waiting();warnTeam('已取回房主權限')})
}
function teamHUD(){
 const x=team
 if(!$('reclaimHost'))$('squad').insertAdjacentHTML('afterend','<button id="reclaimHost" onclick="reclaimHost()">取回房主</button>')
 $('reclaimHost').hidden=!x.canReclaim
 if(!$('claimHost'))$('squad').insertAdjacentHTML('afterend','<button id="claimHost" onclick="claimHost()">接管房主</button>')
 $('claimHost').hidden=!x.canClaim
 if($('claimWaiting'))$('claimWaiting').hidden=!x.canClaim
 $('squad').textContent=roomCode+' · '+x.me.name+'　'+x.people.filter(p=>p.ready).length+'/'+x.people.length+(x.day?' 已作答':' 就緒')
 $('back').disabled=true
 $('back').textContent='共同回合'
 const btn=$('dock').lastElementChild
 btn.textContent=!x.day?(x.me.ready?'等待開市':'準備開市'):x.me.ready?'等隊友作答':'答題收盤'
 if(x.host&&x.me.ready)btn.textContent=x.day?'強制收盤':'開始第一天'
 btn.disabled=(!x.host&&x.me.ready)||ended
 if($('hostCount'))$('hostCount').textContent=x.people.filter(p=>p.ready).length+' / '+x.people.length+' 人就緒'
 for(const k of ['buy','sell'])if(!x.day||x.me.ready||ended)$(k).disabled=true
 const summary=x.people.filter(p=>p.name!==x.me.name).map(p=>p.name+' · '+(p.loc&&x.clock-p.seen<12?cities[p.loc[0]]+' '+calls[p.loc[3]]:'離線')+(p.aid!=null?' ✓支援'+sites[p.aid]:'')).join('　')
 $('peers').textContent=summary||'等待其他冒險者'
}
// 位置約每半秒才更新一次，沿可走的路補出中間步伐，並依更新間隔調整步速。
function trackPeers(x){
 const now=performance.now()
 for(const p of x.people){
 if(!p.loc||p.name===x.me?.name)continue
 const [town,u,v]=p.loc,w=walkers.get(p.name)
 if(w&&w.city===town&&w.goal[0]===u&&w.goal[1]===v)continue
 const more=w&&w.city===town&&town===city?route(w.goal,u,v):null
 if(!more){walkers.set(p.name,{city:town,goal:[u,v],from:[u,v],trail:[],at:now,pace:85,gap:700,changed:now,face:w?.face||1,steps:0});continue}
 const gap=now-w.changed,part=w.trail.length?Math.min(1,(now-w.at)/w.pace):0
 if(gap<1500)w.gap=w.gap*.6+gap*.4
 w.trail.push(...more);w.goal=[u,v];w.changed=now
 w.pace=Math.max(30,Math.min(110,w.gap*1.2/w.trail.length))
 w.at=now-part*w.pace
 }
}
function walkerAt(w){
 const now=performance.now()
 while(w.trail.length&&now-w.at>=w.pace){w.from=w.trail.shift();w.at+=w.pace;w.steps++}
 const next=w.trail[0]
 if(!next)return w.from
 w.face=Math.sign(next[0]-w.from[0])||w.face
 const part=Math.max(0,(now-w.at)/w.pace)
 return w.from.map((n,i)=>n+(next[i]-n)*part)
}
// 教師觀察：只讀取全班狀態，不移動、不列入名冊，也不寫入本機進度。
function watchCity(i){
 city=i;$('map').setAttribute('aria-label',cities[i]+'地圖，觀察者模式')
 if(team)watchHUD()
}
function watchHUD(){
 const x=team,here=p=>p.loc&&x.clock-p.seen<12
 const put=(e,text)=>{if(e.textContent!==text)e.textContent=text}
 put($('watchInfo'),'觀察者 · '+x.code+'　'+(x.day===0?'等待開市':x.day>6?'巨龍共鬥':'第 '+x.day+' 天')+'　'+x.people.filter(p=>p.ready).length+' / '+x.people.length+(x.day?' 已作答':' 就緒'))
 put($('watchMarket'),x.dragon?'巨龍 '+x.dragon.hp+' · 城防 '+x.dragon.castle+(x.dragon.actor?' · '+x.dragon.actor+' 使用'+cards[x.dragon.card]:''):names.map((n,i)=>n+' '+x.prices[i]+' 金').join('　'))
 for(const [i,b] of [...$('watchMaps').children].entries()){
 put(b,cities[i]+' · '+x.people.filter(p=>here(p)&&p.loc[0]===i).length+' 人')
 b.className=i===city?'sel':'';b.setAttribute('aria-pressed',i===city)
 }
 const go=$('watchGo')
 $('watchReclaim').hidden=!x.canReclaim
 go.hidden=!x.host||x.day>6;go.disabled=!x.people.length;put(go,x.day?'強制收盤':'開始第一天')
 const list=$('watchList')
 while(list.children.length>x.people.length)list.lastChild.remove()
 x.people.forEach((p,i)=>{
 let b=list.children[i]
 if(!b){b=document.createElement('button');b.onclick=()=>watchPlayer(b.dataset.name);list.append(b)}
 b.dataset.name=p.name;b.className=p.name===focusName?'sel':''
 put(b,p.name+' · '+(here(p)?cities[p.loc[0]]+(p.loc[3]?' '+calls[p.loc[3]]:''):'離線')+(x.day>0&&x.day<7?' · 交易 '+p.trades+(p.aid!=null?' · 已配送':'')+(p.work!=null?' · 已完成奇遇':''):'')+(p.ready?' ✓':''))
 })
 put($('watchEmpty'),x.people.length?'':'還沒有學生加入，請分享房號 '+x.code)
}
function watchPlayer(name){
 focusName=focusName===name?'':name
 const p=team.people.find(p=>p.name===focusName)
 watchCity(p?.loc?p.loc[0]:city)
}
function watchTeam(x){
 team=x;trackPeers(x)
 d=Math.max(0,Math.min(5,x.day-1))
 if(x.history.length)capacity=x.history.at(-1).industry.slice()
 warnTeam('');watchHUD()
}
function bubble(x,y,text,color){
 c.font='bold 9px sans-serif';c.textAlign='center'
 const w=c.measureText(text).width+6,tx=Math.max(w/2,Math.min(480-w/2,x)),top=Math.max(0,y)
 box(tx-w/2,top,w,12,'#081831')
 c.fillStyle=color;c.fillText(text,tx,top+9)
}
function mySignal(x,y){
 if(!signalType)return
 if(Date.now()<signalUntil)return bubble(x,y-44,calls[signalType]+(signalSent?' ✓':' …'),'#ffd46a')
 warnTeam(signalSent?'':'訊號沒有送出，請再按一次')
 signalType=0
}
// 人物依前後位置疊畫，越靠下越前面，同一列時自己在最前。名牌遇到重疊才往上排。
function teamHeroes(x,y,drawSelf){
 const figures=drawSelf?[{y,own:1,draw:drawSelf}]:[],labels=[]
 for(const [i,p] of (team?.people||[]).entries()){
 if(!p.loc||p.name===team.me?.name||team.clock-p.seen>12||p.loc[0]!==city)continue
 const w=walkers.get(p.name)
 if(!w)continue
 const at=walkerAt(w),u=Math.round(at[0]*10),v=Math.round(at[1]*10),moving=w.trail.length>0,focus=p.name===focusName
 figures.push({y:v,own:0,draw(){
 c.save()
 c.filter='hue-rotate('+(80+67*i)+'deg)'
 adventurer(u,v,w.face,moving,w.steps%2);c.restore()
 if(focus){box(u-4,v-24,8,2,'#ffff93');box(u-11,v+1,22,2,'#ffff93')}
 }})
 labels.push({x:u,y:v-36,text:watching&&p.loc[3]?p.name+' '+calls[p.loc[3]]:calls[p.loc[3]]||p.name,color:p.loc[3]||focus?'#ffd46a':'#73ffcf'})
 }
 figures.sort((a,b)=>a.y-b.y||a.own-b.own).forEach(f=>f.draw())
 // 先保留自己頭上的箭頭與訊號位置。
 const used=drawSelf?[[x-6,x+6,y-30,y-24]]:[]
 if(drawSelf&&signalType)used.push([x-32,x+32,Math.max(0,y-44),Math.max(0,y-44)+12])
 c.font='bold 9px sans-serif'
 for(const l of labels){
 const half=c.measureText(l.text).width/2+3,mid=Math.max(half,Math.min(480-half,l.x))
 let top=Math.max(0,l.y),step=-12
 for(let n=0;n<40&&used.some(r=>mid-half<r[1]&&mid+half>r[0]&&top<r[3]&&top+12>r[2]);n++){
 if(top+step<0){step=12;top=l.y+40}else top+=step
 }
 used.push([mid-half,mid+half,top,top+12])
 bubble(l.x,top,l.text,l.color)
 }
}
function teamSignal(v){signalType=v;signalUntil=Date.now()+9500;signalSent=false;lastMove='';warnTeam('正在送出「'+calls[v]+'」')}
const removed=e=>roomProblem(e.message,team?.day,watching)
async function heartbeat(){
 // 背景分頁每分鐘回報一次，避免只是切換視窗就被當成離線移出。
 if(!team||syncing||updating||document.hidden&&(watching||Date.now()-sentAt<60000))return
 syncing=true;const seq=generation
 try{
 if(watching){const x=await roomRPC('state');if(seq===generation&&!updating)applyTeam(x);return}
 const sig=Date.now()<signalUntil?signalType:0,stamp=[city,...pos,sig].join()
 const moved=stamp!==lastMove||Date.now()-sentAt>4000
 const x=await roomRPC(moved?'move':'state',{city,x:pos[0],y:pos[1],signal:sig})
 if(moved){
 if(!signalSent&&sig!==signalType)lastMove=''
 else lastMove=stamp
 sentAt=Date.now()
 if(sig&&sig===signalType&&!signalSent){signalSent=true;signalUntil=Date.now()+3800;warnTeam('✓ 已向隊友發出「'+calls[sig]+'」')}
 }
 if(seq===generation&&!updating&&x.day>=team.day&&(!team.dragon||x.dragon.round>=team.dragon.round))applyTeam(x)
 }catch(e){
 if(!team||seq!==generation)return
 warnTeam(e.message)
 const reason=removed(e)
 if(reason){
 team=null;sessionStorage.removeItem('solo.class.last')
 modal('<h3>'+(e.message==='登入驗證失敗'?'請重新登入':'已不在教室中')+'</h3><p>'+reason+'</p><button class="go" onclick="partyLink()">返回教室</button>')
 }
 }finally{syncing=false}
}
async function sendTeam(op,arg,after){
 if(updating)return
 updating=true;generation++
 try{
 const x=await roomRPC(op,arg)
 if(op==='advance'||(op==='ready'&&x.day!==team.day)){applyTeam(x);return}
 team=x
 if(after)after(x)
 applyTeam(x)
 }catch(e){warnTeam(e.message);if(!ended)modal('<p id="partyError"></p>'+closeBtn);if($('partyError'))$('partyError').textContent=e.message}
 finally{updating=false}
}
function applyTeam(x){
 if(watching)return watchTeam(x)
 const prev=team;team=x
 trackPeers(x)
 if(prev&&!prev.host&&x.host)warnTeam('原房主已離開，你成為新房主，可以開市或收盤。')
 if(prev?.host&&!x.host)warnTeam('房主權限已移交，你目前是一般玩家。')
 if(!x.day){
 if(!prev||prev.me.ready!==x.me.ready||prev.host!==x.host)waiting()
 teamHUD();return
 }
 if(!prev?.day&&$('modal').open)$('modal').close()
 let latest
 while(journal.length<x.history.length){
 const h=x.history[journal.length];latest=h
 const old=names.map((_,i)=>price(i)),learn=metrics34(total(),old),seal=objective()
 const market=auction(investors,old,prices.map(a=>a.at(-2)),capacity,mission())
 const obs=names.map((_,i)=>features(i))
 h.prices.forEach((v,i)=>{prices[i].push(v);samples.push({x:obs[i],i,d,r:Math.round(100*(v/old[i]-1))})})
 capacity=h.industry;neutral=capacity.slice();shadow=h.prices.slice()
 journal.push({learn,seal,market,values:balances(),title:'全班收盤',a:capacity,neutral,shadow,p:h.prices})
 notes.push('第 '+h.day+' 日 · 全班收盤 '+h.prices.join(' / '))
 d=Math.min(5,h.day);seen=[];delivered=-1;carrying=false;mine().run=null;role.raid=null
 }
 const changed=latest||prev?.day!==x.day||cash!==x.me.cash||qty.join()!==x.me.q.join()
 cash=x.me.cash;qty=x.me.q.slice();ended=x.day===7
 if(changed){if(latest||!prev?.day)hidePanel();render()}
 teamHUD()
 if(ended){
 teamFight()
 return
 }
 if(latest||(!prev?.day&&!role.raid))chapter()
}
function closeSummary(){
 const h=team?.history.at(-1)
 if(!h)return ''
 const idx=h.day-1,answer=team.me.answers[idx]
 const result=answer===-1?'缺答':answer===[1,2,0,1,0,2][idx]?'答對':'答錯'
 return '<div class="tape">第 '+h.day+' 日 · '+result+' · '+SCHOOL.quiz[idx][5]+
 '<details><summary>查看共同收盤行情</summary>'+names.map((n,i)=>n+'　'+h.prices[i]+' 金 · 淨買 '+signed(h.flow[i])+' 股 · 支援 '+h.support[i]).join('<br>')+'</details></div>'
}
function hostAdvance(){
 if(!team?.host||team.me&&!team.me.ready||team.day>=7)return
 const missing=team.people.filter(p=>!p.ready)
 if(missing.length&&!confirm(missing.length+' 人未就緒。'+(team.day?'強制收盤會記為缺答。':'開市後新玩家無法加入。')+'確定推進？'))return
 sendTeam('advance',{force:missing.length?'yes':'no'})
}
function waiting(){
 const start=team.host?'<p id="hostCount"></p><button class="go" onclick="hostAdvance()">開始第一天</button>':'已就緒，等待老師開市。'
 modal('<h3>星港集合 · '+team.code+' <button onclick="copyRoom(this)">複製房號</button></h3><p>玩家 '+team.me.name+'，開市後一起探索三城、交易、配送，最後共同挑戰巨龍。</p><p>每人每天可配送一次，支援影響全班行情。按「答題收盤」鎖定交易。全員答題後自動換日。換日會結束未完成的地城與外城挑戰。</p><button id="claimWaiting" hidden onclick="claimHost()">接管房主</button>'+(team.me.ready?start:'<button class="go" onclick="sendTeam(\'ready\',{answer:0},waiting)">我準備好了</button>')+'　'+closeBtn)
}
function liveDay(){if(!team?.day||team.me.ready||ended||team.day!==d+1){warnTeam('全員作答後自動收盤');return false}return true}
function partyReady(){
 if(team?.host&&team.me.ready)return hostAdvance()
 if(!team?.day)return waiting()
 if(!liveDay())return
 if(mine().run)return open33()
 const q=SCHOOL.quiz[d]
 modal('<h3>全班收盤 · 第 '+team.day+' 天</h3><p>'+q[1]+'</p><small>選答後鎖定當日交易及任務。全員作答後自動收盤。</small>'+q.slice(2,5).map((a,i)=>'<button class="path33" onclick="sendTeam(\'ready\',{answer:'+i+'},()=>{$(\'modal\').close();render()})">'+a+'</button>').join('')+closeBtn)
}
function teamTrade(side){
 if(!liveDay())return
 const n=Number($('lots').value),i=choice
 sendTeam('trade',{stock:i,qty:side*n},x=>{
 cost[i]=side>0?cost[i]+n*x.prices[i]:qty[i]?cost[i]*x.me.q[i]/qty[i]:0
 notes.push('第 '+team.day+' 天 · '+names[i]+(side>0?' 買進 ':' 賣出 ')+n+' 股')
 })
}
function teamFight(){
 const g=team.dragon
 if(!g||shownRound===g.round)return
 shownRound=g.round
 battle={max:120,hp:g.castle,dragon:g.hp,round:g.round}
 persist()
 const over=!g.hp||!g.castle
 modal(battlefield(battle)+(g.round===0?closeSummary():'')+'<p>'+(g.actor?g.actor+' 使用'+cards[g.card]+'，造成 '+g.damage+' 傷害，城防 −'+g.loss:'答對教室題目能增加共用城防。全隊共用血條，任一人出招後題目會更新。')+'</p>'+
 (over?'<h3>'+(g.hp?'城防失守':'✦ 全隊守住星港！')+'</h3>'+summary34()+'<button onclick="partyLink()">返回教室</button>':
 '<b>'+attacks[g.attack][0]+'</b><p>'+attacks[g.attack][1]+'</p><nav>'+cards.map((s,i)=>'<button onclick="sendTeam(\'strike\',{round:'+g.round+',card:'+i+'})">'+s+'</button>').join('')+'</nav>'))
 animateFight(battle,g.actor?{skill:g.card,damage:g.damage,loss:g.loss}:undefined)
}

async function bootParty(){
 try{
 const x=await roomRPC('state')
 if(watching){
 if(x.me){location.replace('index.html?room='+roomCode);return}
 sessionStorage.setItem('solo.class.last',JSON.stringify({code:roomCode,watch:true}))
 charge=0;seen=[9,9,9]
 $('modal').close();applyTeam(x);setInterval(heartbeat,450)
 return
 }
 sessionStorage.setItem('solo.class.last',JSON.stringify({code:roomCode}))
 localSlot='solo.room.'+roomCode+'.'+x.me.name+'.'
 const s=readSlot('auto')
 if(s&&s.journal.length<=x.history.length)restore(s)
 else{
  days.forEach((a,i)=>{a.s=stories[i];a.r=stories[i][4].slice()})
  quests.splice(0,6,0,1,2,3,4,5)
  prep34();study().stage='play';study().advanced=true
  started=true;render()
 }
 applyTeam(x)
 if(role.raid&&!ended)raidView()
 setInterval(heartbeat,450)
 }catch(e){started=false;modal('<p id="joinError"></p><button onclick="partyLink()">返回教室登入</button>');$('joinError').textContent=removed(e)||e.message}
}
