'use strict'
const $=id=>document.getElementById(id),{url,key}=window.SCHOOL
const local=location.origin==='http://127.0.0.1:4180'&&!url
const saveKey='solo.v34.auto',sess='solo.class.session',stocks=['星芯科技','藍帆航運','晨光能源']
const quiz=window.SCHOOL.quiz
let token=sessionStorage.getItem(sess),active='',room=null,revision=0,remote=null,job=0,busy=false
const info=s=>$('note').textContent=s
const show=s=>$('app').innerHTML=s
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
async function request(endpoint,data){
 const headers={'Content-Type':'application/json',apikey:key}
 if(token)headers.Authorization=local?token:'Bearer '+token
 const res=await fetch(url+endpoint,{method:'POST',headers,body:JSON.stringify(data)})
 const v=await res.json()
 if(!res.ok)throw Error(v.message||v.error_description||v.msg||'請重新登入')
 return v
}
const rpc=(op,arg={})=>request(local?'/rpc':'/rest/v1/rpc/solo_api',{op,arg})
async function task(f){
 if(busy)return
 busy=true;info('')
 try{await f()}catch(e){info(e.message)}finally{busy=false}
}
function login(){
 $('who').innerHTML=''
 show('<section><small>星港學院　/　帳號中心</small><h1>雲端存檔與班級市場</h1><p>輸入房號後直接進入 RPG 世界，和同學一起探索、交易與守城。</p>'+
 (local?'<p>本機模擬 · 每個新分頁可建立獨立身分。重啟伺服器會清空模擬資料。</p><button class="gold" onclick="task(auth)">建立測試身分</button>':!url||!key?'<b>尚未連接 Supabase。單人遊戲仍可正常使用。</b>':
 '<form onsubmit="event.preventDefault();task(auth)"><input type="email" placeholder="電子信箱" id="email" required><input type="password" placeholder="密碼" id="pw" minlength="8" required><button class="gold">登入</button><button type="button" onclick="task(()=>auth(true))">註冊新帳號</button></form>')+'</section>')
}
async function auth(signup=false){
 if(local)token=await (await fetch('/guest',{method:'POST'})).text()
 else{
 // 跨站請求的 Referer 可能只有網域，須明確保留 GitHub Pages 專案路徑。
 const signupPath='/auth/v1/signup?redirect_to='+encodeURIComponent(new URL('class.html',location.href).href)
 const a=await request(signup?signupPath:'/auth/v1/token?grant_type=password',{email:$('email').value.trim(),password:$('pw').value})
 if(!a.access_token){info('請至信箱完成驗證，然後回來登入。');return}
 token=a.access_token
 }
 sessionStorage.setItem(sess,token);await lobby()
}
function logout(){sessionStorage.removeItem(sess);location.reload()}
async function lobby(){
 active='';room=null;job++
 $('who').innerHTML='<button onclick="logout()">登出</button>'
 const rooms=await rpc('rooms')
 remote=await rpc('load');revision=remote.rev
 const f=JSON.parse(localStorage.getItem(saveKey)||'null')
 show('<h2>星港教室</h2><div class="grid"><section><h3>加入市場</h3><form onsubmit="event.preventDefault();task(join)"><input id="code" maxlength="8" placeholder="8 碼房號" required><input id="nick" placeholder="暱稱（勿用真名）" maxlength="12" required><button class="gold">加入教室</button></form><hr><button onclick="task(()=>enter(\'create\'))">＋ 教師開房</button></section>'+
 '<section><h3>單人冒險 · 跨裝置存檔</h3><p>本機　'+describe(f)+'</p><p>遠端　'+describe(remote.data)+'</p><small>手動同步。上傳前請確認這是你的本機進度。共用電腦上的本機檔不會因登出而刪除。</small><hr><nav><button '+(!f?'disabled':'')+' onclick="task(upload)">上傳進度</button><button '+(!revision?'disabled':'')+' onclick="download()">讀取遠端</button></nav></section></div><br><section><h3>我的教室</h3>'+rooms.map(x=>'<p><button onclick="task(()=>enter(\'state\',{code:\''+x.code+'\'}))">'+x.code+' · '+(x.host?'教師':'學生')+' · '+dayName(x.day)+'</button></p>').join('')+'</section>')
}
function describe(f){return f?'第 '+(f.d+1)+' 天 · '+new Date(f.at).toLocaleString():'尚無紀錄'}
async function upload(){
 const data=JSON.parse(localStorage.getItem(saveKey))
 if(!data||revision&&!confirm('以目前本機進度覆寫遠端版本？'))return
 await rpc('save',{rev:revision,data});await lobby();info('已同步到帳號')
}
function download(){
 if(!remote.data||!confirm('讀取遠端版本？現有本機進度將備份到獨立位置，請先關閉其他遊戲分頁。'))return
 const current=localStorage.getItem(saveKey)
 if(current)localStorage.setItem('solo.restore.backup',current)
 localStorage.setItem(saveKey,JSON.stringify(remote.data));location.href='index.html'
}
const dayName=d=>d===0?'等待開市':d>6?'已結業':'第 '+d+' 天'
async function join(){await enter('join',{code:$('code').value,name:$('nick').value})}
async function enter(op,arg){
 const x=await rpc(op,arg)
 if(!x.host){location.href='index.html?room='+x.code;return}
 active=x.code;job++;draw(x)
}
async function act(op,arg={}){
 const ticket=++job
 const x=await rpc(op,{code:active,day:room.day,...arg})
 if(ticket===job)draw(x)
}
setInterval(async()=>{
 if(!active||busy||document.hidden)return
 const ticket=++job
 try{
 const x=await rpc('state',{code:active})
 if(ticket===job)draw(x)
 }catch(e){info(e.message)}
},2000)

function portfolio(p){
 const vals=p.q.map((q,i)=>q*room.prices[i]),total=p.cash+vals.reduce((a,b)=>a+b,0)
 return {total,ratio:Math.round(Math.max(...vals)/total*100)}
}
function order(i,dir){
 const qty=Number($('qty'+i).value)
 if(!Number.isInteger(qty)||qty<1||qty>100)return info('請輸入 1–100 股')
 task(()=>act('trade',{stock:i,qty:dir*qty}))
}
function advance(){
 const force=room.people.some(p=>!p.ready)
 if(force&&!confirm('還有人未就緒。確定推進？未作答將記為缺答。'))return
 task(()=>act('advance',{force:force?'yes':'no'}))
}
function draw(x){
 const same=room?.day===x.day
 const inputs=[0,1,2].map(i=>same&&$('qty'+i)?$('qty'+i).value:'1')
 const focus=document.activeElement?.id
 room=x
 const {code,day,host,prices,people,me,history}=x,live=day>0&&day<7,completed=history.length
 const title=(x.dragon?'<div class="quote">團隊巨龍戰 · 巨龍 '+x.dragon.hp+' / 城防 '+x.dragon.castle+'</div>':'')+'<div class="line"><h2>'+dayName(day)+'　<code>'+code+'</code></h2><button onclick="task(lobby)">我的教室</button></div>'
 const market='<section><h3>共同行情</h3>'+(live?'<div class="quote">'+quiz[day-1][0]+'</div>':'')+stocks.map((n,i)=>'<div class="line"><b>'+n+'</b><span>'+prices[i]+' 金'+(me?' · '+me.q[i]+' 股':'')+'</span></div>'+(live&&me&&!me.ready?'<nav><input aria-label="股數" type="number" min="1" max="100" id="qty'+i+'" value="'+Number(inputs[i])+'"><button onclick="order('+i+',1)">買進</button><button onclick="order('+i+',-1)">賣出</button></nav>':'')+'<hr>').join('')+
 (me?'現金 '+me.cash+' · 總資產 '+portfolio(me).total+' · 最大持股 '+portfolio(me).ratio+'%<br>':'')+
 '<small>每人 1,000 金起步。每回合最多交易 20 筆，按畫面價格成交。收盤時合計全班淨買賣，每 200 金約影響 1 個百分點，上限 ±6，另計新聞及隨機波動。</small></section>'
 const panel='<section><h3>'+(host?'教師控制台':'我的決策')+'</h3>'+
 (host?'<p>已就緒 '+people.filter(p=>p.ready).length+' / '+people.length+'</p>'+(day<7?'<button class="gold" onclick="advance()" '+(!people.length?'disabled':'')+'>'+(day?'全班收盤':'開始第一天')+'</button>':'班級已結業')+' <button onclick="csv()">匯出 CSV</button>':
 day===7?'答對 '+me.correct+' / 6 題　最終資產 '+portfolio(me).total+' 金':me.ready?'已鎖定，等待房主推進。':!day?'<button class="gold" onclick="task(()=>act(\'ready\',{answer:0}))">我準備好了</button>':
 '<p>'+quiz[day-1][1]+'</p><small>選擇答案即鎖定今日交易。</small>'+quiz[day-1].slice(2,5).map((a,i)=>'<p><button onclick="task(()=>act(\'ready\',{answer:'+i+'}))">'+a+'</button></p>').join(''))+
 '<hr>'+people.map(p=>'<div class="line"><span>'+esc(p.name)+'</span><small>'+(day===7?'完成':p.ready?'✓ 已就緒':'準備中')+'</small></div>').join('')+'</section>'
 let extra=''
 if(host){
 extra='<section><h3>學習追蹤 · 房主限定</h3><table><tr><th>暱稱</th><th>總資產</th><th>現金</th><th>科技 / 航運 / 能源</th><th>最大持股</th><th>答對</th></tr>'+people.map(p=>'<tr><td>'+esc(p.name)+'</td><td>'+portfolio(p).total+'</td><td>'+p.cash+'</td><td>'+p.q.join(' / ')+'</td><td>'+portfolio(p).ratio+'%</td><td>'+p.correct+'/'+completed+'</td></tr>').join('')+'</table>'+
 history.map((h,i)=>'<p>'+quiz[i][1]+'　答對 '+people.filter(p=>p.answers[i]===[1,2,0,1,0,2][i]).length+' / '+people.length+' 人</p>').join('')+'</section><br>'
 }
 show(title+'<div class="grid">'+market+panel+'</div><br>'+extra+'<section><h3>收盤手帳</h3>'+history.map((h,i)=>'<p>第 '+h.day+' 天 · 收盤 '+h.prices.join(' / ')+'　全班淨買股數 '+h.flow.join(' / ')+'</p><small>'+(me?(me.answers[i]===-1?'缺答':me.answers[i]===[1,2,0,1,0,2][i]?'答對':'答錯')+' · ':'')+quiz[i][5]+'</small>').reverse().join('<hr>')+'</section>')
 if(same&&focus?.startsWith('qty'))$(focus)?.focus()
}
function csv(){
 if(!room.host)return
 const data=[['暱稱','總資產','現金','科技','航運','能源','最大持股%','答對數',...room.history.map(h=>'第'+h.day+'天')],...room.people.map(p=>[p.name.replace(/^-/,"'-"),portfolio(p).total,p.cash,...p.q,portfolio(p).ratio,p.correct,...(p.answers||[]).map((v,i)=>v<0?'缺答':quiz[i][2+v])])]
 const blob=new Blob(['\ufeff'+data.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv'})
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='class-'+room.code+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
function signupNotice(){
 const params=new URLSearchParams(location.hash.slice(1))
 const failed=params.has('error')||params.has('error_code')
 if(!failed&&!params.has('access_token')&&!params.has('refresh_token'))return ''
 // 驗證信只用來確認信箱，不以網址中的憑證切換帳號。
 history.replaceState(history.state,'',location.pathname+location.search)
 if(failed)return '驗證連結已失效或無法使用。若已驗證，請直接登入。'
 if(params.get('type')==='signup'&&params.get('access_token'))return '信箱驗證成功，請登入遊戲。'
 return '請使用信箱和密碼登入遊戲。'
}
const notice=signupNotice()
if(location.protocol==='file:')show('<section>教室需要伺服器。請從專案根目錄執行 npm run classroom，再開啟 http://127.0.0.1:4180/class.html。</section>')
else if(token)task(lobby)
else {login();if(notice)info(notice)}
