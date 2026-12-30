import {plusDays,taipeiDay,dayOf,validStay,tariffs} from './stays.js';
import {parkFees} from './parkFees.js';
export const fmt=d=>Number(d.slice(5,7))+'/'+Number(d.slice(8))+'（'+'日一二三四五六'[dayOf(d)]+'）';
export const money=x=>x==null?'待核價':x===0?'免收費':'NT$ '+x.toLocaleString('zh-TW');
export const fareLabel=(h,s,a)=>{
 if(!a.source&&a.id)return '舊版示範';
 if(a.total!==null)return a.total===0&&tariffs[h.name]?.temporary?'暫不收費':money(a.total);
 if(a.id&&h.kind==='避難設施')return '未列住宿費';
 if(a.id&&tariffs[h.name]?.type!=='range')return '當時未核價';
 const p=tariffs[h.name];
 return p?.low?'NT$ '+(p.low*s.nights*s.people).toLocaleString('zh-TW')+'–'+(p.high*s.nights*s.people).toLocaleString('zh-TW'):rateSummary(h);
};
export const stamp=t=>t?.includes('T')?new Date(t).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}):t?.replaceAll('-','/');
export const sourceText=a=>!a.stamps?.length?'未取得月曆':(a.historical?'官方歷史紀錄 ':'官方查詢 ')+[...new Set(a.stamps.map(stamp))].join('、');
const yushan={label:'未列住宿費',url:'https://hike.taiwan.gov.tw/notice_a1.aspx',source:'玉山申請須知',text:'玉山申請須知僅列排雲與觀高的使用規費。此處未列床位費，也未明示免收，請依核准通知確認。'};
const taroko={label:'未列住宿費',url:'https://www.taroko.gov.tw/ch/listicle/faq/351',source:'太魯閣山屋資料',text:'管理處公布設施及床位資料，未查到此處的現行住宿費或免收說明。入園費與住宿費分開計算。'};
const pendingRate=h=>h.kind==='避難設施'?{label:'未列住宿費',url:'https://hike.taiwan.gov.tw/bed_4.aspx',source:'官方床位表',text:'官方列有宿營床位，未列住宿費，請依管理處通知確認。'}:
 h.name==='三六九山莊'?{label:'暫停申請',url:'https://www.spnp.gov.tw/ch/specialreport/latest-news/3702',source:'重建說明',text:'三六九山莊施工中。臨時營地另計，山莊重開後請依新公告核對。'}:
 h.name==='奇萊山屋'?{label:'收費草案',url:'https://www.taroko.gov.tw/ch/titlelist/news/4431',source:'試營運說明',text:'奇萊山屋的收費標準仍只查到預告草案，未查到生效公告，暫不納入總價。'}:
 h.agency==='玉山國家公園'?yushan:h.agency==='太魯閣國家公園'?taroko:{label:'費率待確認',url:h.url,source:'管理單位',text:'請向管理單位核對住宿費。'};
const link=(url,title)=>'<a href="'+url+'" target="_blank" rel="noreferrer">'+title+' ↗</a>';
export function rateSummary(h){
 const p=tariffs[h.name];
 if(!p)return parkFees[h.name]?.short||pendingRate(h).label;
 if(p.flat===0)return p.temporary?'暫不收費':'免收費';
 if(p.flat)return '$'+p.flat.toLocaleString('zh-TW')+'／床';
 return '$'+p.low+'–'+p.high.toLocaleString('zh-TW')+'／床';
}
export const feeLine=h=>{
 const p=tariffs[h.name];
 if(!p)return parkFees[h.name]?.rule||pendingRate(h).text;
 if(p.temporary)return '本山屋床位暫不收費，仍須申請入園及床位。';
 if(h.name==='滑雪山莊')return '通舖及太空艙上、下舖每床每晚 NT$ 1,200，平假日同價，含早晚餐券。每筆最多 4 床，請由台灣山林悠遊網進入訂房。';
 return p.flat!=null?(p.flat?'每人每晚 '+money(p.flat):'床位免收費'):'每人每晚平日 '+p.low+' 元、假日 '+p.high+' 元。'+p.rule+'。';
};
export function priceNote(h){
 const p=tariffs[h.name]||parkFees[h.name]||pendingRate(h);
 const extra=p===yushan?' '+link('https://www.taiwan.nps.gov.tw/home/zh-tw/quarterly/32564/9807.html','山屋分類'):h.name==='奇萊山屋'?' '+link('https://join.gov.tw/policies/detail/0cc52a86-cd94-46a4-a1ec-38d84ab2ece1','草案公告'):'';
 return '<div class="feeLine">'+feeLine(h)+' '+link(p.url,p.source||'收費依據')+extra+'</div>';
}
export function openPriceList(show,dlg,catalog,go){
 const types=['全部','有收費','免收或暫免','未列費率','收費草案','暫停申請'];
 const group=h=>{
  const p=tariffs[h.name];
  if(p?.flat===0)return 2;
  if(p||parkFees[h.name])return 1;
  return h.name==='奇萊山屋'?4:h.name==='三六九山莊'?5:3;
 };
 const filters=types.map((v,i)=>'<option value="'+i+'">'+v+'（'+catalog.filter(h=>!i||group(h)===i).length+'）</option>').join('');
 show('住宿費用一覽','<div class="priceFilters"><input type="search" aria-label="搜尋山屋或管理單位" placeholder="山屋或管理單位"><select aria-label="收費狀態">'+filters+'</select></div><p class="rNote">每晚新臺幣，點選住宿可看詳細房價及床位。未列住宿費的項目不當作零元。含 6 處可隨入園行程申請的避難設施。另 5 處僅提供設施資訊。</p><div class="rateList"></div>','官方與營運單位公告 · 2026/12/29 核對',true);
 const input=dlg.querySelector('input'),select=dlg.querySelector('select'),out=dlg.querySelector('.rateList');
 function draw(){
  const norm=x=>x.replaceAll('臺','台').trim();
  const filtered=catalog.filter(h=>(!+select.value||group(h)===+select.value)&&norm(h.name+h.county+h.agency).includes(norm(input.value)));
  out.innerHTML=filtered.map((h,i)=>'<button data-price="'+i+'"><span>'+h.name+'<small>'+h.agency+'</small></span><b class="g'+group(h)+'">'+rateSummary(h)+' ›</b></button>').join('')||'<div class="rEmpty">查無符合的住宿</div>';
  out.scrollTop=0;
  out.querySelectorAll('button').forEach(b=>b.onclick=()=>{dlg.close();go(filtered[+b.dataset.price])});
 }
 input.oninput=select.onchange=draw;draw();
}
export const monthList=s=>[...new Set([s.date.slice(0,7),plusDays(s.date,s.nights-1).slice(0,7)])];
export function monthlyFeed(saved){
 const pages={},recent=new Map(),pending=new Map();
 if(saved)pages[saved.month]=Object.fromEntries(Object.entries(saved.records).map(([name,days])=>[name,{name,month:saved.month,days,checked:saved.date}]));
 function merge(page){
  const month=pages[page.month]??={};
  if(!month[page.name]||month[page.name].checked<=page.checked)month[page.name]=page;
 }
 async function load(month,name='',force=false){
  const key=month+name;
  if(pending.has(key))return pending.get(key);
  if(!force&&recent.get(key)>Date.now())return;
  const task=(async()=>{
   const url=name?'/api/beds?'+new URLSearchParams({month,hut:name}):'/api/availability?month='+month;
   const res=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(name?22000:7000)});
   const value=await res.json();
   if(!res.ok)throw Error(value.error);
   if(name)merge(value);else Object.values(value).forEach(merge);
   recent.set(key,Date.now()+(name?300000:45000));
  })().finally(()=>pending.delete(key));
  pending.set(key,task);
  return task;
 }
 return {pages,load};
}
// Wheel only over the interactive date controls. A trackpad swipe should not
// propagate into the map's zoom or change several dates from inertia.
export function bindDateWheel(el,move){
 let last=-Infinity,dir=0;
 el.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
  e.preventDefault();e.stopPropagation();
  const now=performance.now(),d=Math.sign(e.deltaY);
  const step=now-last>125||dir!==d||e.deltaMode===1||Math.abs(e.deltaY)>=95&&now-last>60;
  dir=d;last=now;
  if(step)move(d);
 },{passive:false});
}
export function monthGrid(h,s,calendar){
 const m=s.date.slice(0,7),start=m+'-01',limit=plusDays(taipeiDay(),90-s.nights);
 const page=calendar[m]?.[h.name],dates=page?.days||{};
 const [year,month]=m.split('-').map(Number);
 const last=new Date(Date.UTC(year,month,0)).getUTCDate(),week=dayOf(start);
 const cells=[];
 for(let i=1;i<=last;i++){
  const date=m+'-'+String(i).padStart(2,'0');
  const n=dates[i]?.beds;
  const label=Number.isInteger(n)?n:n==='C'?'休':n==='I'?'訊':'—';
  const state=Number.isInteger(n)?n>=s.people?'free':'zero':'unknown';
  const range=date>s.date&&date<plusDays(s.date,s.nights)?' inRange':'';
  cells.push('<button type="button" '+(i===1?'style="grid-column-start:'+(week+1)+'" ':'')+'data-on="'+date+'" class="'+state+range+'" '+(date<taipeiDay()||date>limit?'disabled':'')+' aria-pressed="'+(s.date===date)+'" aria-label="'+fmt(date)+'，'+(Number.isInteger(n)?'餘 '+n+' 床':n==='C'?'關閉':n==='I'?'公告':'無資料')+'"><span>'+i+'</span><b>'+label+'</b></button>');
 }
 return '<div class="calHead"><button data-advance="-1" aria-label="上個月" '+(start<=taipeiDay()?'disabled':'')+'>‹</button><strong>'+year+' 年 '+month+' 月</strong><button data-advance="1" aria-label="下個月" '+(limit.slice(0,7)===m?'disabled':'')+'>›</button></div><div class="calWeek">'+'日一二三四五六'.split('').map(c=>'<span>'+c+'</span>').join('')+'</div><div class="calGrid">'+cells.join('')+'</div><div class="key">數字為當晚床位餘額 · 休 關閉 · 訊 公告 · — 無資料</div>';
}
