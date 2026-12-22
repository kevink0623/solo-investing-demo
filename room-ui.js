'use strict'
function roomLeaveText(code,host){
 return '確定離開教室 '+code+'？'+(host?'你是房主。名冊還有人時會優先移轉給在線的代理，沒有代理則從近期在線者隨機選出，沒有人時會直接刪除教室。需要成績請先匯出 CSV。':'')+'若有參戰，你的持股與成績會從名冊移除。開市後無法再加入，此動作無法復原。'
}

// 名冊移除後沒有原因紀錄。只描述最後已知的規則，不能斷定是逾時。
function roomProblem(message,day,watch=false){
 if(message==='登入驗證失敗')return sessionStorage.getItem('solo.class.guest')==='1'?
  '訪客登入可能已逾時。請返回教室重新登入，原訪客身分可能無法恢復。':'無法驗證登入狀態。請返回教室，用原帳號重新登入。'
 if(message==='找不到教室')return '找不到教室。請核對 8 碼房號，或向房主確認教室是否仍存在。'
 if(message!=='請先加入')return ''
 if(watch)return '目前沒有此教室的觀察權限。請返回教室清單確認登入帳號及房主身分。'
 const guest=sessionStorage.getItem('solo.class.guest')==='1'
 let rule=''
 if(guest&&day===7)rule='結業後訪客離線超過 7 天才會因逾時移出。'
 else if(guest&&Number.isInteger(day))rule='訪客在結業前離線超過 10 分鐘可能被移出，結業後期限為 7 天。'
 else if(!guest&&Number.isInteger(day))rule='正式帳號離線超過 7 天可能被移出。'
 return '目前不在教室名冊中。'+rule+'請確認使用原帳號或原訪客分頁。尚未開市可用房號加入，已開市請聯絡房主。'
}
