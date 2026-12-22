'use strict'
const roomCode=new URLSearchParams(location.search).get('room')
const online=/^[A-F0-9]{8}$/.test(roomCode||'')
let generation=0,team=null,syncing=false,updating=false,lastMove='',sentAt=0,signalUntil=0,signalType=0,localSlot='',duelOpen=false,shownRound=-1
const calls=['','集合！','請支援','收到！']
const partyLink=()=>location.href='class.html'
async function roomRPC(op,arg={}){
 const {url,key}=window.SCHOOL,auth=sessionStorage.getItem('solo.class.session')
 if(!auth)throw Error('請先到教室登入')
 const sim=!url&&location.origin==='http://127.0.0.1:4180'
 if(!sim&&!url)throw Error('尚未連接雲端教室')
 const response=await fetch(sim?'/rpc':url+'/rest/v1/rpc/solo_api',{method:'POST',headers:{'Content-Type':'application/json',apikey:key,Authorization:sim?auth:'Bearer '+auth},body:JSON.stringify({op,arg:{code:roomCode,day:team?.day,...arg}}),signal:AbortSignal.timeout(9000)})
 const x=await response.json()
 if(!response.ok||!x.me)throw Error(x.message||'請以學生身分加入')
 return x
}
function warnTeam(msg){$('teamNote').textContent=msg}
function teamHUD(){
 const x=team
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
function teamHeroes(){
 if(!team)return
 for(const [i,p] of team.people.entries()){
 if(!p.loc||p.name===team.me.name||team.clock-p.seen>12||p.loc[0]!==city)continue
 let x=p.loc[1]*10,y=p.loc[2]*10
 if(p.loc[1]===pos[0]&&p.loc[2]===pos[1])x+=x>350?-18:18
 c.save()
 c.filter='hue-rotate('+(80+67*i)+'deg)'
 sprite(c,hero,x-10,y-22,2);c.restore()
 const name=calls[p.loc[3]]||p.name
 c.font='bold 9px sans-serif';c.textAlign='center'
 const w=c.measureText(name).width+6,tx=Math.max(w/2,Math.min(480-w/2,x))
 box(tx-w/2,Math.max(0,y-36),w,12,'#081831')
 c.fillStyle=p.loc[3]?'#ffd46a':'#73ffcf';c.fillText(name,tx,Math.max(9,y-27))
 }
}
function teamSignal(v){signalType=v;signalUntil=Date.now()+3800;lastMove=''}
async function heartbeat(){
 if(!team||syncing||updating||document.hidden)return
 syncing=true;const seq=generation
 try{
 const sig=Date.now()<signalUntil?signalType:0,stamp=[city,...pos,sig].join()
 const moved=stamp!==lastMove||Date.now()-sentAt>4000
 const x=await roomRPC(moved?'move':'state',{city,x:pos[0],y:pos[1],signal:sig})
 if(moved){lastMove=stamp;sentAt=Date.now()}
 if(seq===generation&&!updating&&x.day>=team.day&&(!team.dragon||x.dragon.round>=team.dragon.round))applyTeam(x)
 }catch(e){warnTeam(e.message)}finally{syncing=false}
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
 const prev=team;team=x
 if(!x.day){
 if(!prev||prev.me.ready!==x.me.ready)waiting()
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
 if(!team?.host||!team.me.ready||team.day>=7)return
 const missing=team.people.filter(p=>!p.ready)
 if(missing.length&&!confirm(missing.length+' 人未就緒。'+(team.day?'強制收盤會記為缺答。':'開市後新玩家無法加入。')+'確定推進？'))return
 sendTeam('advance',{force:missing.length?'yes':'no'})
}
function waiting(){
 const start=team.host?'<p id="hostCount"></p><button class="go" onclick="hostAdvance()">開始第一天</button>':'已就緒，等待老師開市。'
 modal('<h3>星港集合 · '+team.code+'</h3><p>玩家 '+team.me.name+'，開市後一起探索三城、交易、配送，最後共同挑戰巨龍。</p><p>每人每天可配送一次，支援影響全班行情。按「答題收盤」鎖定交易。全員答題後自動換日。換日會結束未完成的地城與外城挑戰。</p>'+(team.me.ready?start:'<button class="go" onclick="sendTeam(\'ready\',{answer:0},waiting)">我準備好了</button>')+'　'+closeBtn)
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
 }catch(e){started=false;modal('<p id="joinError"></p><button onclick="partyLink()">返回教室登入</button>');$('joinError').textContent=e.message}
}
