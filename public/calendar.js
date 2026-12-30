import {bindDateWheel} from './availability.js';
const today=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,10);
const pad=n=>String(n).padStart(2,'0');
const monthAt=(date,offset)=>new Date(Date.UTC(+date.slice(0,4),+date.slice(5,7)-1+offset,1)).toISOString().slice(0,7);
const status=v=>v==='C'?'關閉':v==='I'?'公告':v===0?'0':typeof v==='number'?String(v):'—';
const style=v=>v==='C'?'closed':v==='I'?'noticeDay':v===0?'zero':typeof v==='number'?'free':'unknown';
const summary=v=>v==='C'?'本日關閉':v==='I'?'請查看官方公告':v===0?'床位餘額 0':typeof v==='number'?'床位餘額 '+v:'未提供床位數';
let preferred='',preferredDay=0;
let aborter;
const recent=new Map();
export function stopCalendar(){aborter?.abort()}
export function showCalendar(container,name,room,saved){
 const now=today(),months=Array.from({length:5},(_,i)=>monthAt(now,i));
 let month=months.includes(preferred)?preferred:monthAt(now,+now.slice(8)>=25?1:0);
 let picked=preferredDay,days={},state='loading',stamp='',backupDate='',reason='',request=0;
 const origin='https://hike.taiwan.gov.tw/bed_'+room.group+'.aspx';
 const label=room.group===0?'林業保育署':room.group===4?'太魯閣':room.group===6?'玉山':'雪霸';
 const dayIsPast=d=>month+'-'+pad(d)<today();
 container.innerHTML='<div class="calHead"><h2>床位餘額</h2><select aria-label="住宿月份">'+months.map(m=>'<option value="'+m+'">'+m.slice(0,4)+' 年 '+Number(m.slice(5))+' 月</option>').join('')+'</select></div>'+
 '<div class="calMeta"><span></span><button type="button" title="重新查詢官方月曆">更新</button></div>'+
 '<div class="calWeek">'+Array.from('日一二三四五六',ch=>'<span>'+ch+'</span>').join('')+'</div><div class="calGrid"></div>'+
 '<div class="key">數字為剩餘床位，— 表示未提供</div>'+
 '<div class="dayFocus" aria-live="polite"></div><div class="sourceNote"></div>';
 const q=s=>container.querySelector(s);
 const select=q('select'),update=q('.calMeta button'),grid=q('.calGrid');
 select.value=month;
 function focusDay(d){
  picked=d;
  container.dataset.date=month+'-'+pad(d);
  container.dataset.status=state==='live'?'查詢結果 · '+summary(days[d]?.beds):state==='saved'?'歷史紀錄 · '+summary(days[d]?.beds):'請至官網確認床位';
  grid.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.day===d)));
  const rec=days[d]||{},results=q('.dayFocus');
  const title=state==='loading'&&!rec.beds&&rec.beds!==0?'查詢中…':summary(rec.beds);
  results.innerHTML='<strong>'+Number(month.slice(5))+' 月 '+d+' 日</strong><strong>'+title+'</strong>';
  const extras=Object.entries(rec).filter(([k,v])=>k!=='beds'&&typeof v==='number');
  if(extras.length){
   const meta=document.createElement('div');
   meta.textContent=extras.map(([k,v])=>k+' '+v).join('　');
   results.append(meta);
  }
  const note=q('.sourceNote');
  const msg=room.group===6?'餘額不代表已中籤，仍須依官方抽籤或遞補結果。':room.group===0?'申請人數與床位餘額分開計算，請確認抽籤結果。':'餘額不保證核准，請確認路線及申請規定。';
  const suffix=room.capacity?'　一般容量 '+room.capacity+' 床':'';
  note.innerHTML='<div>'+msg+'</div><a class="officialSrc" target="_blank" rel="noopener noreferrer" href="'+origin+'">臺灣登山申請一站式服務網 · '+label+'</a>'+suffix;
  if(reason){
   const alert=document.createElement('div');
   alert.className='calReason';alert.textContent=reason;
   note.prepend(alert);
  }
 }
 function paint(){
  const [y,m]=month.split('-').map(Number),last=new Date(Date.UTC(y,m,0)).getUTCDate();
  const first=new Date(Date.UTC(y,m-1,1)).getUTCDay();
  const savedOnly=state==='saved'||(state==='loading'&&Object.keys(days).length);
  q('.calMeta span').textContent=state==='live'?'查詢於 '+stamp:state==='saved'?'暫用歷史紀錄 · '+backupDate+' 紀錄':state==='failed'?'暫時無法取得官方月曆':savedOnly?'更新中 · '+backupDate+' 紀錄':'正在查詢官方月曆…';
  q('.calMeta').dataset.state=state;
  update.disabled=state==='loading';
  q('.key').textContent=state==='failed'?'目前沒有可用紀錄，請稍後重試或查閱官方月曆。':state==='live'&&!Object.keys(days).length?'官方當月未列出床位數字。':'數字為剩餘床位，— 表示未提供';
  const html=[];
  for(let d=1;d<=last;d++){
   const v=days[d]?.beds;
   html.push('<button type="button" data-day="'+d+'" class="'+style(v)+'" '+(d===1?'style="grid-column-start:'+(first+1)+'" ':'')+(dayIsPast(d)?'disabled ':'')+'aria-label="'+m+' 月 '+d+' 日，'+summary(v)+'"><span>'+d+'</span><b>'+status(v)+'</b></button>');
  }
  grid.innerHTML=html.join('');
  if(!picked||picked>last||dayIsPast(picked)||(!preferredDay&&!days[picked])){
   picked=Number(Object.keys(days).find(d=>!dayIsPast(d)))||(month===now.slice(0,7)?Number(now.slice(8)):1);
  }
  focusDay(picked);
 }
 async function load(){
  stopCalendar();
  aborter=new AbortController();
  const ctrl=aborter,id=++request;
  const timeout=setTimeout(()=>ctrl.abort(),55000);
  const key=name+month,lastSeen=recent.get(key);
  const fallback=lastSeen?.days??(saved?.month===month?saved.records[name]:null);
  backupDate=lastSeen?.stamp||saved?.date.replaceAll('-','/')||'';
  reason='';days=fallback||{};state='loading';paint();
  try{
   const res=await fetch('/api/beds?'+new URLSearchParams({hut:name,month}),{signal:ctrl.signal,cache:'no-store'});
   if(!res.ok)throw Error((await res.json()).error);
   const data=await res.json();
   if(data.name!==name||data.month!==month||!data.days||!Number.isFinite(Date.parse(data.checked)))throw Error('invalid');
   if(id!==request)return;
   stamp=new Date(data.checked).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
   days=data.days;state='live';recent.set(key,{stamp,days});
  }catch(error){
   if(id!==request)return;
   reason=error.message==='maintenance'?'官方系統維護中，請稍後再試。':error.message==='upstream'?'官方月曆連線異常（520），請點下方連結查詢。':'未取得最新床位，請到官方月曆核對。';
   state=fallback?'saved':'failed';
  }finally{clearTimeout(timeout)}
  if(container.isConnected)paint();
 }
 grid.onclick=e=>{const btn=e.target.closest('button');if(btn){preferred=month;preferredDay=+btn.dataset.day;focusDay(preferredDay)}};
 select.onchange=()=>{month=preferred=select.value;picked=preferredDay=0;load()};
 bindDateWheel(select,d=>{
  const i=select.selectedIndex+d;
  if(i>=0&&i<months.length){select.selectedIndex=i;select.onchange()}
 });
 bindDateWheel(grid,d=>{
  const day=new Date(Date.parse(month+'-'+pad(picked))+d*86400000).toISOString().slice(0,10);
  if(day<today()||!months.includes(day.slice(0,7)))return;
  preferred=day.slice(0,7);preferredDay=+day.slice(8);
  if(month===preferred)focusDay(preferredDay);
  else{select.value=month=preferred;picked=preferredDay;load()}
 });
 update.onclick=load;
 load();
}
