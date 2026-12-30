import {parkFees} from './parkFees.js';
import {rateSummary} from './availability.js';
import {reservations} from './reservations.js';
import {bookable} from './stays.js';
import {createMap} from './camera.js';

import {notes} from './notes.js';
const $=s=>document.querySelector(s);
const paths={
 search:'M16 16l5 5 M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
 left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',x:'M6 6l12 12M6 18 18 6',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',
 layer:'M12 3 2 8l10 5 10-5z M2 12l10 5 10-5M2 16l10 5 10-5',
 reset:'M3 9V5q0-2 2-2h4m6 0h4q2 0 2 2v4m0 6v4q0 2-2 2h-4m-6 0H5q-2 0-2-2v-4',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7.5v.3',
 pin:'M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 house:'M3 10l9-8 9 8v11h-7v-7h-4v7H3z'
};
function icon(name,size=19){
 return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(el=>{
 el.innerHTML=icon(el.dataset.icon);
 if(el.ariaLabel) el.title=el.ariaLabel;
});
const read=async name=>{
 const res=await fetch('/'+name+'.json');
 if(!res.ok) throw Error(name);
 return res.json();
};
Promise.all([read('atlas'),read('tiles'),read('rooms').catch(()=>({})),read('snapshot').catch(()=>null)]).then(args=>start(...args)).catch(e=>{
 console.error(e);$('#intro').textContent='地圖載入失敗，請重新整理';
 $('#list').innerHTML='<div class="aNone"><button>重新載入</button></div>';
 $('#list button').onclick=()=>location.reload();
});
function start(atlas,tiles,rooms,saved){
 const {regions,huts}=atlas;
 const input=$('#query'),list=$('#list'),detail=$('#detail');
 let city='',selected=null,kind='',shown=huts,hot='',pin='',terrain=true;
 const booking=reservations(huts,rooms,h=>{
  if(kind&&h.kind!==kind)document.querySelector('.aKinds button[data-kind=""]').click();
  go(h.county,h);
 },saved);
 $('#findBeds').onclick=()=>booking.search(city,kind,input.value);
 $('#history').onclick=()=>booking.history();
 const map=createMap(atlas,tiles,$('canvas'),go,c=>hover(c,pin),p=>hover(hot,p));
 function hover(c,p){
  hot=c;pin=p;map.update(terrain,shown,hot,pin);
  cue();
  for(const row of list.querySelectorAll('.aRow'))row.classList.toggle('warm',row.dataset.name===(p||c));
 }
 function cue(){
  const item=pin && shown.find(h=>h.name===pin);
  const label=selected?'往下滾回'+city:item?(rooms[item.name]?'往上滾查看床位':item.kind==='避難設施'?'往上滾查看設施':'往上滾查看預訂'):hot?'往上滾進入'+hot:city?'指向山屋往上滾，往下滾回全台':'往上滾放大，往下滾回首頁';
  if($('#cue').textContent!==label)$('#cue').textContent=label;
 }
 function showInfo(open){
  $('#sources').hidden=!open;$('#info').setAttribute('aria-expanded',String(open));
 }
 function go(c='',h=null){
  city=c;selected=h;input.value='';hover('','');showInfo(false);
  map.fly(city,selected);render();
  if(innerWidth<=760)window.scrollTo({top:h?$('.aPanel').getBoundingClientRect().top+window.scrollY:0,behavior:'instant'});
 }
 function facility(h){
  const position=h.pos.length?h.ll[1].toFixed(5)+'° N　'+h.ll[0].toFixed(5)+'° E':'精確位置待核對，暫不顯示圖釘。';
  const shelter=h.kind==='避難設施',available=bookable(h),park=h.kind==='園區住宿';
  const national=h.url.includes('hike.taiwan.gov.tw');
  const official='https://hike.taiwan.gov.tw/apply_1.aspx';
  const link=(url,label,style='')=>'<a class="'+style+'" target="_blank" rel="noopener noreferrer" href="'+url+'">'+label+'</a>';
  const note=notes[h.name]||'供登山避難參考，請依管理單位規定使用。';
  let actions;
  const room=rooms[h.name];
  if(!available){
   actions='<h2>避難設施資訊</h2><p>'+note+'</p>'+link(h.url,h.url.includes('biji.co')?'查看山友現地紀錄':'查看官方資訊');
  }else{
   const calendarURL=room?'https://hike.taiwan.gov.tw/bed_'+room.group+'.aspx':h.url;
   actions='<div class="unified"></div>'+link(park?(parkFees[h.name]?.booking||h.url):calendarURL,park?'前往園區訂房網站 ↗':'核對官方月曆 ↗','beds');
   if(shelter)actions+=link(official,'前往官方線上申請 ↗','beds');
   if((!national&&!park)||h.name==='三叉營地避難小屋')actions+=link(h.url,'管理單位資訊 ↗','beds');
  }
  detail.innerHTML='<p>'+icon('pin')+city+'　'+h.agency+'</p><section class="booking">'+actions+'</section><h3>位置資訊</h3><p>'+position+'</p><button>返回'+city+'清單</button>';
  if(available)booking.mount(h,detail.querySelector('.unified'));
  detail.querySelector(':scope > button').onclick=()=>go(city);
  detail.scrollTop=0;
  detail.onwheel=e=>{
   if(!e.target.closest('select,.unified,input,.calendar') && e.deltaY>0 && detail.scrollHeight<=detail.clientHeight+1)map.wheel(e);
  };
 }
 const clean=s=>s.trim().replaceAll('臺','台');
 const aliases={'聖母山莊避難小屋':'宜蘭 礁溪 抹茶山','三叉營地避難小屋':'北鞍避難山屋'};
 function render(){
  cue();
  $('.aPanel').classList.toggle('hasCalendar',!!rooms[selected?.name]);
  const q=clean(input.value),local=shown.filter(h=>!city||city===h.county);
  const counties=regions.map(r=>({name:r.name,n:shown.filter(h=>h.county===r.name).length}))
   .filter(r=>(!city||q)&&r.name.includes(q)).sort((a,b)=>b.n-a.n);
  const results=q?shown.filter(h=>[h.name,h.county,aliases[h.name]||''].some(v=>clean(v).includes(q))):city?local:[];
  $('#clear').hidden=!input.value;
  $('#heading').textContent=selected?.name||city||'山屋有位';
  $('#intro').textContent=selected?selected.kind:city?'共 '+local.length+' 處設施':kind?'全台收錄 '+shown.length+' 處'+kind:'全台 '+huts.length+' 處山屋、避難設施與園區住宿';
  $('#wordmark').hidden=!!city;
  $('#home').hidden=$('.legend').hidden=$('#back').hidden=!city;
  $('.aMap').classList.toggle('inCity',!!city);
  $('#back').innerHTML=icon('left',16)+(selected?city:'全台地圖');
  $('#filters').hidden=list.hidden=!!selected;
  detail.hidden=!selected;
  $('.foot').hidden=!!selected;
  list.replaceChildren();list.scrollTop=0;
  if(selected){facility(selected);return}
  $('#title').textContent=q?'全台搜尋結果':city?'設施清單':'依縣市探索';
  $('#count').textContent=q||city?results.length+' 處設施':'設施數量';
  function row(name,description,h){
   const btn=document.createElement('button');
   btn.className='aRow';if(h)btn.dataset.kind=h.kind;btn.dataset.name=name;
   btn.innerHTML=icon(h?'house':'pin',18)+'<strong>'+name+(h&&bookable(h)?'<em class="rowPrice">'+rateSummary(h)+'</em>':'')+'</strong>'+(h?'<small>'+description+'</small>':'<span>'+description+'</span>')+icon('right',16);
   btn.onmouseenter=()=>h?hover('',name):hover(name,'');
   btn.onmouseleave=()=>hover('','');
   btn.onclick=()=>h?go(h.county,h):go(name);
   // Leave regular list scrolling alone until it reaches the top.
   btn.addEventListener('wheel',e=>{
    if(e.deltaY<0 && list.scrollTop<=0 && performance.now()-lastListScroll>220)
     map.wheel(e,h?{item:h}:{city:name});
    else if(e.deltaY>0 && city && list.scrollHeight<=list.clientHeight+1)map.wheel(e);
   },{passive:false});
   list.append(btn);
  }
  for(const r of counties)row(r.name,r.n+' 處');
  for(const h of results)row(h.name,!h.pos.length?'位置待核對':q?h.county:h.kind,h);
  if(!list.childElementCount){
   list.innerHTML='<div class="aNone"><p>'+(q?'找不到符合的縣市或山屋':city+'沒有符合條件的資料。')+'</p><button>'+(q?'清除搜尋':'返回全台地圖')+'</button></div>';
   list.querySelector('button').onclick=()=>q?$('#clear').click():go();
  }
 }
 let lastListScroll=-Infinity;
 list.onscroll=()=>{lastListScroll=performance.now()};
 const kinds=document.querySelectorAll('.aKinds [data-kind]');
 for(const btn of kinds){
  btn.setAttribute('aria-pressed',String(!btn.dataset.kind));
  btn.onclick=()=>{
   kind=btn.dataset.kind;
   shown=huts.filter(h=>!kind||kind===h.kind);
   for(const el of kinds){el.classList.toggle('active',el===btn);el.setAttribute('aria-pressed',String(el===btn))}
   hover('','');render();
  };
 }
 input.oninput=()=>{hover('','');render()};
 input.onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='Escape')$('#clear').click();
  if(e.key==='Enter'&&clean(input.value)){input.blur();list.querySelector('.aRow')?.click()}
 };
 $('#clear').onclick=()=>{input.value='';input.oninput();input.focus()};
 $('#back').onclick=()=>go(selected?city:'');
 $('#home').onclick=()=>go();
 $('#in').onclick=()=>map.zoom(1.55);$('#out').onclick=()=>map.zoom(1/1.55);
 $('#reset').onclick=()=>map.reset();
 $('#layer').onclick=()=>{
  terrain=!terrain;
  $('#layer').title=$('#layer').ariaLabel=terrain?'切換行政區底圖':'切換地形底圖';
  hover('','');
 };
 $('#info').onclick=()=>showInfo($('#sources').hidden);
 $('#close').onclick=()=>showInfo(false);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')showInfo(false)});
 render();
 const params=new URLSearchParams(location.search),target=huts.find(h=>h.name===params.get("hut"));
 if(target)go(target.county,target);else if(params.get("action")==="search")booking.search();else if(params.get("action")==="orders")booking.history();
}
