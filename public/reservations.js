import {parkFees,roomTable,renderRooms} from './parkFees.js';
import {taipeiDay,plusDays,dayOf,nextSat,validStay,bookable,eastRidge,quoteStay,tariffs} from './stays.js';
import {fmt,money,rateSummary,openPriceList,sourceText,fareLabel,priceNote,bindDateWheel,monthList,monthlyFeed,monthGrid,stamp} from './availability.js';
import {readApplicant,editApplicant,account} from './applicant.js';
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pick=(x,arr)=>arr.map(([v,k])=>'<option value="'+safe(v)+'" '+(String(x)===String(v)?'selected':'')+'>'+safe(k)+'</option>').join('');
const choices=(v,max,unit)=>pick(v,Array.from({length:max},(_,i)=>[i+1,(i+1)+' '+unit]));
function shelterNotice(h){
 if(h.kind!=='避難設施')return '';
 const east=eastRidge.includes(h.name);
 const url=east?'https://hike.taiwan.gov.tw/news_0_HISmain.aspx?id=4194':'https://hike.taiwan.gov.tw/notice_a4.aspx';
 const route=east?'申請路線為「奇萊東稜」，表單會自動帶入。':'正式申請須將此處列入入園行程。';
 const limit=h.name==='屏風避難山屋'?'官方床位表另有開放初期每隊 8 人的提醒，請核對最新限制。':'';
 return '<div class="feeLine permitNote">'+route+limit+'床位以園方核准為準。 <a href="'+url+'" target="_blank" rel="noreferrer">申請說明 ↗</a></div>';
}
const note='床位以官方核准為準。歷史紀錄僅供參考，未確認的費用不計入總價。';
const messages={storage:'訂單暫時無法讀取，請稍後重試。',signin:'登入後才能使用模擬訂房。',invalid:'請確認聯絡資料、入住日期與人數。',sold:'所選日期床位不足，請更換日期。',price:'床位或費率有變動，請重新選擇。',duplicate:'已有相同訂單，請至「我的訂單」查看。',busy:'資料正在更新，請稍後重試。',past:'已過入住日期，無法取消。',origin:'請在本站開啟訂房頁面後再試。'};
const icon='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10l9-8 9 8v11h-7v-7h-4v7H3z"/></svg>';
const draft=()=>({date:plusDays(taipeiDay(),7),nights:1,people:2});
export function reservations(huts,rooms,go,saved){
 const {pages,load}=monthlyFeed(saved);
 const quote=(h,s)=>quoteStay(h,s,pages);
 const catalog=huts.filter(bookable);
 const getHut=name=>catalog.find(h=>h.name===name);
 let stay=draft(),orders=[],mounted=null,version=0,ticket=0,busy=false;
 const dlg=document.createElement('dialog');
 dlg.id='reserve';dlg.setAttribute('aria-labelledby','reserveTitle');document.body.append(dlg);
 const q=s=>dlg.querySelector(s);
 const redraw=()=>{if(mounted?.host.isConnected)mounted.draw()};
 const refresh=async(method='GET',data)=>{
  const n=++version;
  let reply,info;
  try{
   reply=await fetch('/api/demo-orders',{method,headers:{'Content-Type':'application/json','X-Hut-Action':'simulation'},cache:'no-store',body:data?JSON.stringify(data):undefined});
   info=await reply.json();
  }catch{throw Error(messages.storage)}
  if(n===version&&Array.isArray(info.orders)){orders=info.orders;redraw()}
  if(!reply.ok)throw Error(messages[info.error]||messages.storage);
  return info.orders;
 };
 const latest=()=>{if(!validStay(stay))stay=draft()};
 const show=(title,body,sub='山屋有位',wide=false)=>{
  const id=++ticket;
  dlg.className=wide?'wide':'';
  dlg.innerHTML='<header><button class="rClose" aria-label="關閉視窗">×</button><span>'+sub+'</span><h2 id="reserveTitle">'+safe(title)+'</h2></header><div class="rBody">'+body+'</div>';
  q('.rClose').onclick=()=>dlg.close();
  if(!dlg.open)dlg.showModal();
  else q('.rClose').focus({preventScroll:true});
  dlg.scrollTop=0;
  return ()=>id===ticket&&dlg.open;
 };
 dlg.oncancel=e=>{if(busy)e.preventDefault()};
 dlg.onclose=()=>{if(!dlg.open){ticket++;dlg.replaceChildren();redraw()}};
 function lock(on){
  busy=on;dlg.querySelectorAll('button,input,select').forEach(b=>{if(on){if(!b.disabled){b.disabled=true;b.dataset.lock='1'}}else if(b.dataset.lock){b.disabled=false;delete b.dataset.lock}});
 }
 document.querySelector('#priceList').onclick=()=>openPriceList(show,dlg,catalog,go);
 document.querySelector('#account').onclick=()=>account(dlg,show,lock);
 const stayControls=()=>'<div class="stayControls"><label>入住日期 *<input title="滑鼠滾輪可調整日期" type="date" name="date" aria-label="入住日期" min="'+taipeiDay()+'" max="'+plusDays(taipeiDay(),90-stay.nights)+'" value="'+stay.date+'" required></label><label>晚數 *<select required name="nights">'+choices(stay.nights,3,'晚')+'</select></label><label>人數 *<select required name="people">'+choices(stay.people,12,'人')+'</select></label></div>';
 function bindStay(box,draw){
  const date=box.querySelector('[name=date]'),nights=box.querySelector('[name=nights]'),people=box.querySelector('[name=people]');
  bindDateWheel(date.parentElement,d=>{
   const value=plusDays(stay.date,d);
   if(!validStay({...stay,date:value}))return;
   date.value=value;date.onchange();
  });
  date.onchange=nights.onchange=people.onchange=()=>{
   const next={date:date.value,nights:+nights.value,people:+people.value};
   date.max=plusDays(taipeiDay(),90-next.nights);
   if(!validStay(next)){date.reportValidity();date.value=stay.date;nights.value=stay.nights;people.value=stay.people;date.max=plusDays(taipeiDay(),90-stay.nights);return}
   stay=next;draw();
  };
 }
 function summary(h,s,price){
  const old=price.id&&!price.source;
  const lines=old?'舊版訂單 · 非官方報價':(price.rates||[]).map((v,i)=>fmt(plusDays(s.date,i))+' '+(v===null?(price.id&&h.kind!=='避難設施'?'未核定':tariffs[h.name]?.type==='range'?'依平假日計費':rateSummary(h)):v===0&&tariffs[h.name]?.temporary?'暫不收費':money(v))).join('、');
  return '<div class="tripSummary"><div><i data-kind="'+h.kind+'">'+icon+'</i><div><h3>'+h.name+'</h3><small>'+h.county+' · '+h.kind+'</small></div></div><div class="stayDates"><div><small>入住</small><strong>'+s.date.slice(0,4)+' / '+fmt(s.date)+'</strong></div><span>→</span><div><small>退房</small><strong>'+price.end.slice(0,4)+' / '+fmt(price.end)+'</strong></div></div><div class="cost"><span>'+lines+'<br>'+s.people+' 人 × '+s.nights+' 晚</span><b>'+fareLabel(h,s,price)+'</b></div></div>';
 }
 function alternatives(h,s){
  const opts=[];
  for(let i=1;i<91&&opts.length<3;i++){
   const d=plusDays(s.date,i);
   if(!validStay({...s,date:d}))break;
   if(quote(h,{...s,date:d}).ok)opts.push(d);
  }
  return opts.length?'<div class="otherDates"><small>其他可訂日期</small>'+opts.map(d=>'<button data-day="'+d+'">'+fmt(d)+'</button>').join('')+'</div>':'';
 }
 function mount(h,pane){
  latest();
  if(!rooms[h.name]&&h.kind!=='園區住宿'){
   pane.innerHTML='<p>無法載入官方床位清單，請重新整理或核對官方月曆。</p>';mounted=null;return;
  }
  if(h.kind==='園區住宿'){
   const p=parkFees[h.name];
   pane.innerHTML='<h3>園區住宿費用</h3>'+priceNote(h)+(p?roomTable(p):'')+'<p class="simNote">2026/12/29 核對。空房及指定日期的實價請到園區訂房網站確認。</p>';
   if(p)renderRooms(pane,p);
   mounted=null;return;
  }
  const shelter=h.kind==='避難設施';
  let timer,seq=0;
  pane.innerHTML=stayControls()+'<div class="wheelHelp">* 必填 · 指向日期或月曆，滾輪可逐日調整</div><div class="availabilityCard"></div>';
  const card=pane.querySelector('.availabilityCard');
  let message='';
  const move=date=>{
   if(!validStay({...stay,date}))return;
   stay={...stay,date};pane.querySelector('[name=date]').value=date;update();
  };
  card.addEventListener('wheel',e=>{if(!e.target.closest('.calendar,.otherDates'))e.stopImmediatePropagation()});
  bindDateWheel(card,d=>move(plusDays(stay.date,d)));
  function draw(){
   if(!card.isConnected)return;
   latest();
   const a=quote(h,stay),meta=a.records.map((day,i)=>{
    const extra=Object.entries(day||{}).filter(([k,v])=>k!=='beds'&&typeof v==='number').map(([k,v])=>k+' '+v);
    return extra.length?fmt(a.days[i])+' '+extra.join(' · '):'';
   }).filter(Boolean).join(' / ');
   const action=a.ok?'<button class="rPrimary" id="bookNow">填寫訂房資料</button>':alternatives(h,stay);
   card.innerHTML=(shelter&&a.ok?'<div class="shelterAction"><b>'+fmt(stay.date)+' · 餘 '+a.beds+' 床</b>'+action+'</div>':'')+'<div class="calMeta"><span>'+sourceText(a)+'</span><button class="sync">更新</button></div>'+
    '<div class="calendar">'+monthGrid(h,stay,pages)+'</div><div class="recentStatus" role="status">'+message+'</div>'+
    '<div class="quote"><span>'+fmt(a.end)+' 退房 · '+(a.ok?'餘 '+a.beds+' 床':a.reason)+'</span><strong>'+fareLabel(h,stay,a)+'</strong></div>'+
    (meta?'<div class="extraBed">'+safe(meta)+'</div>':'')+
    (shelter&&a.ok?'':action)+shelterNotice(h)+priceNote(h)+
    '<button class="rSecondary" id="compare">找同日其他住宿</button><p class="simNote">'+note+' 最後送出僅供課堂模擬。</p>';
   card.querySelectorAll('[data-day],[data-on]').forEach(b=>b.onclick=()=>move(b.dataset.day||b.dataset.on));
   card.querySelectorAll('[data-advance]').forEach(b=>b.onclick=()=>{
    const m=stay.date.slice(0,7),d=new Date(m+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+Number(b.dataset.advance));
    const target=d.toISOString().slice(0,10);move(target<taipeiDay()?taipeiDay():target);
   });
   const book=card.querySelector('#bookNow');
   if(book)book.onclick=()=>checkout(h,()=>dlg.close());
   card.querySelector('#compare').onclick=()=>search();
   card.querySelector('.sync').onclick=()=>update(true);
  }
  function update(force=false){
   const id=++seq,months=monthList(stay);
   clearTimeout(timer);message='正向官方查詢…';draw();
   const current=()=>id===seq&&card.isConnected;
   Promise.allSettled(months.map(m=>load(m))).then(()=>{if(current())draw()});
   timer=setTimeout(async()=>{
    if(!current())return;
    const result=await Promise.allSettled(months.map(m=>load(m,h.name,force)));
    if(id!==seq||!card.isConnected)return;
    const fail=result.find(r=>r.status==='rejected');
    message=fail?(fail.reason?.message==='maintenance'?'官方維護中':'未能即時更新')+'，請核對紀錄日期。':'';
    if(current())draw();
   },force?0:330);
  }
  mounted={host:pane,draw:()=>{if(pane.querySelector('[name=date]').value!==stay.date||+pane.querySelector('[name=people]').value!==stay.people||+pane.querySelector('[name=nights]').value!==stay.nights){mount(h,pane);return}draw()}};
  bindStay(pane,update);update();
 }
 function search(city='',kind='',text=''){
  latest();
  const counties=[...new Set(catalog.map(h=>h.county))];
  const area=!text.trim()&&counties.includes(city)?city:'';
  const mode=kind;
  const isCurrent=show('找符合行程的空床',stayControls()+
   '<div class="wheelHelp">* 必填 · 指向日期，用滾輪逐日調整</div><div class="shortcuts"><button data-shift="0">最近週六</button><button data-shift="7">下個週六</button><button data-shift="14">兩週後週六</button></div>'+
   '<div class="refine"><select aria-label="縣市">'+pick(area,[['','全台縣市'],...counties.map(x=>[x,x])])+'</select><select aria-label="住宿類別">'+pick(mode,[['','全部住宿'],['登山山屋','山屋'],['避難設施','避難小屋'],['園區住宿','園區住宿']])+'</select><select aria-label="排序方式">'+pick('recommended',[['recommended','優先顯示已核價'],['stock','空床最多'],['cost','總價最低'],['place','依縣市']])+'</select></div>'+
   '<input type="search" id="matchStay" placeholder="搜尋山屋或縣市" aria-label="篩選住宿名稱或縣市">'+
   '<div class="resultMeta" aria-live="polite"></div><div class="results"></div><div class="rNote">'+note+'</div>','全台住宿 · 官方床位紀錄',true);
  const [region,type,sort]=dlg.querySelectorAll('.refine select');
  const out=q('.results'),keyword=q('#matchStay');
  keyword.value=text;keyword.oninput=draw;
  function draw(){
   const match=keyword.value.trim().replaceAll('臺','台');
   const candidates=catalog.filter(h=>(!region.value||h.county===region.value)&&(!type.value||type.value===h.kind)&&[h.name,h.county].some(v=>v.replaceAll('臺','台').includes(match)));
   const all=candidates.map(h=>({h,a:quote(h,stay)}));
   const list=all.filter(x=>x.a.ok)
    .sort((x,y)=>sort.value==='cost'?(x.a.total??Infinity)-(y.a.total??Infinity):sort.value==='place'?x.h.county.localeCompare(y.h.county,'zh-TW'):(sort.value==='recommended'?Number(y.a.total!==null)-Number(x.a.total!==null):0)||y.a.beds-x.a.beds);
   q('.resultMeta').textContent=list.length+' 處餘額足夠 · '+fmt(plusDays(stay.date,stay.nights))+' 退房 · '+stay.people+' 人總價';
   out.innerHTML=list.map(({h,a},i)=>'<div class="result"><button class="locate" data-location="'+i+'" title="在地圖查看"><i data-kind="'+h.kind+'">'+icon+'</i><div><b>'+h.name+'</b><small>'+h.county+' · 剩 '+a.beds+' 床</small><small>'+sourceText(a)+'</small></div></button><strong>'+fareLabel(h,stay,a)+'</strong><button class="miniBook" data-index="'+i+'" aria-label="預訂'+h.name+'">預訂</button></div>').join('')||'<div class="rEmpty">'+(candidates.length?'此行程尚無足夠的已知床位。':'查無符合的住宿，請調整關鍵字或篩選條件。')+(candidates.length===1?alternatives(candidates[0],stay):'')+'<button class="rSecondary">重設搜尋條件</button></div>';
   const others=all.filter(x=>!x.a.ok);
   if(others.length)out.insertAdjacentHTML('beforeend','<details class="otherRooms" '+(!list.length?'open':'')+'><summary>無餘額、待查或園區另訂（'+others.length+'）</summary>'+others.map(({h,a},i)=>'<button data-other="'+i+'"><b>'+h.name+'</b> '+(rooms[h.name]?a.reason+' · 查詢':rateSummary(h)+' · 園區')+' ↗</button>').join('')+'</details>');
   out.querySelectorAll('[data-other]').forEach(b=>b.onclick=()=>{dlg.close();go(others[b.dataset.other].h)});
   out.scrollTop=0;
   out.querySelectorAll('[data-location]').forEach(b=>b.onclick=()=>{dlg.close();go(huts.find(h=>h.name===list[b.dataset.location].h.name))});
   out.querySelectorAll('[data-index]').forEach(b=>b.onclick=()=>checkout(list[b.dataset.index].h,()=>search(region.value,type.value,keyword.value)));
   out.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{stay.date=b.dataset.day;q('[name=date]').value=stay.date;reload()});
   const reset=out.querySelector('.rEmpty .rSecondary');if(reset)reset.onclick=()=>{stay=draft();search()};
  }
  let filterRun=0;
  function reload(){
   const id=++filterRun;
   draw();
   Promise.allSettled(monthList(stay).map(m=>load(m))).then(()=>{if(isCurrent()&&id===filterRun)draw()});
  }
  const wheelSearch=d=>{
   const next=plusDays(stay.date,d);
   if(!validStay({...stay,date:next}))return;
   stay.date=next;q('[name=date]').value=next;reload();
  };
  bindDateWheel(q('.shortcuts'),wheelSearch);
  out.addEventListener('wheel',e=>{if(!e.target.closest('.otherDates'))e.stopImmediatePropagation()});
  bindDateWheel(out,wheelSearch);
  bindStay(dlg,reload);region.onchange=type.onchange=sort.onchange=draw;
  dlg.querySelectorAll('[data-shift]').forEach(b=>b.onclick=()=>{stay.date=plusDays(nextSat(taipeiDay()),+b.dataset.shift);q('[name=date]').value=stay.date;reload()});
  reload();
 }
 async function checkout(h,back){
  const s={...stay};
  const pending=show('核對訂房資料','<div class="rEmpty">核對官方月曆與已儲存資料…</div>');
  const checking=monthList(s).map(m=>load(m,h.name));
  const user=await readApplicant();
  if(eastRidge.includes(h.name)&&(!user.values.route||user.draftHut!==h.name))user.values.route='奇萊東稜';
  else if(user.values.route==='奇萊東稜'&&user.draftHut&&user.draftHut!==h.name)user.values.route='';
  await Promise.race([Promise.allSettled(checking),new Promise(resolve=>setTimeout(resolve,1800))]);
  if(!pending())return;
  const a=quote(h,s);
  if(!a.ok){
   show('請重新選擇日期','<p>'+h.name+' · '+a.reason+'</p><button class="rPrimary">重新搜尋</button>');
   q('.rPrimary').onclick=()=>search(h.county,'',h.name);return;
  }
  const id='HF-'+crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase();
  const current=show('核對訂房資料',summary(h,s,a)+
   '<p class="rNote">'+sourceText(a)+' · '+a.stock.map((v,i)=>fmt(a.days[i])+' 餘 '+v+' 床').join('、')+'</p>'+priceNote(h)+
   shelterNotice(h)+'<form id="traveller"></form>','山屋有位 · '+h.name);
  editApplicant(q('form'),user,{...s,hut:h.name},back,async(info)=>{
   if(!current())return;
   lock(true);
   try{
    const result=await refresh('POST',{id,hut:h.name,...s,...info,rates:a.rates,stock:a.stock,total:a.total});
    if(current())receipt(result.find(o=>o.id===id),true);
   }catch(err){
    if(current()&&err.message===messages.duplicate){q('#reviseTrip').textContent='我的訂單';q('#reviseTrip').onclick=history}
    throw err;
   }finally{lock(false)}
  });
 }
 function status(o){return o.cancelled?'已取消':o.end<=taipeiDay()?'已結束':'模擬已送出'}
 async function history(){
  const current=show('我的訂單','<div class="rEmpty">讀取訂單中…</div>','模擬訂房 · 訂單紀錄');
  try{await refresh()}catch(err){
   if(current()){
    show('我的訂單','<p class="rError">'+safe(err.message)+'</p><button class="rSecondary">重試</button>');
    q('button.rSecondary').onclick=history;
   }return;
  }
  if(!current())return;
  show('我的訂單','<div class="orderList">'+orders.map((o,i)=>'<button class="orderRow" data-order="'+i+'"><div><b>'+o.hut+'</b><span class="status '+(o.cancelled?'void':'')+'">'+status(o)+'</span></div><div>'+o.date+' · '+o.people+' 人 · '+o.nights+' 晚<strong>'+fareLabel(getHut(o.hut),o,o)+'</strong></div><small>'+o.id+'　查看明細 →</small></button>').join('')+
   (!orders.length?'<div class="rEmpty">目前沒有訂單。<br>選好住宿日期，就能建立第一筆模擬訂單。</div>':'')+
   '</div><button class="rPrimary">搜尋空床</button><p class="rNote">'+note+'</p>','模擬訂房 · '+orders.length+' 筆紀錄');
  dlg.querySelectorAll('[data-order]').forEach(b=>b.onclick=()=>receipt(orders[b.dataset.order]));
  q('.rPrimary').onclick=()=>search();
 }
 function receipt(o,fresh=false){
  const room=getHut(o.hut);
  const allow=!o.cancelled&&o.date>=taipeiDay();
  show(fresh?'模擬訂房完成':o.cancelled?'訂單已取消':'訂單明細',
   '<div class="receiptStatus"><span class="status '+(o.cancelled?'void':'')+'">'+status(o)+'</span><b>'+o.id+'</b></div>'+
   summary(room,o,o)+(o.source?'<p class="rNote">官方床位紀錄 '+o.stamps.map(stamp).join('、')+'</p>':'')+'<div class="receiptInfo"><div>聯絡人<b>'+safe(o.contact)+'</b></div>'+(o.team?'<div>隊伍<b>'+safe(o.team)+'</b></div>':'')+
   '<div>訂購時間<b>'+new Date(o.created).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false})+'</b></div>'+
   (o.cancelled?'<div>取消時間<b>'+new Date(o.cancelled).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',hour12:false})+'</b></div>':'')+
   '</div><p class="rNote">本筆為模擬訂單，未扣款、未向官方送件，不可作為住宿憑證。</p>'+
   '<div class="dual"><button class="rSecondary" id="allOrders">我的訂單</button><button class="rPrimary" id="again">'+(allow?'加訂下一站':'再次預訂')+'</button></div>'+
   '<div class="footLinks"><button id="printOrder">列印明細</button>'+(allow?'<button id="voidOrder">取消訂單</button>':'')+'</div>','山屋有位 · 模擬訂單');
  q('#allOrders').onclick=history;
  q('#printOrder').onclick=()=>window.print();
  q('#again').onclick=()=>{
   stay={date:allow?o.end:o.date,nights:allow?1:o.nights,people:o.people};
   if(!validStay(stay))stay.date=nextSat(taipeiDay());
   if(allow)search();else{dlg.close();go(huts.find(h=>h.name===o.hut))}
  };
  if(allow)q('#voidOrder').onclick=()=>{
   show('確定要取消這筆訂單？',summary(room,o,o)+'<p class="rNote">取消只變更本站模擬訂單，不會影響官方床位。</p><div class="rError" role="alert"></div><div class="dual"><button class="rSecondary">保留訂單</button><button class="rPrimary danger">確認取消</button></div>');
   q('.rSecondary').onclick=()=>receipt(o);
   q('.danger').onclick=async()=>{
    if(busy)return;lock(true);
    try{const result=await refresh('PATCH',{id:o.id,action:'cancel'});receipt(result.find(i=>i.id===o.id))}
    catch(err){q('.rError').textContent=err.message}
    finally{lock(false)}
   };
  };
 }
 return {search,history,mount};
}
