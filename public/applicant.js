import {bindDateWheel} from './availability.js';
import {plusDays,taipeiDay} from './stays.js';
// The account keeps one basic contact card. Additional personal fields and
// team members can be remembered only in the signed-in browser, by consent.
let scratch=null;
const baseKeys=['name','email','phone','address','team'];
const extraNames=['country','document','sex','birth','tel','emergency','emergencyTel','experience'];
const fields={
 name:['姓名',50],email:['電子郵件',160,'email'],phone:['手機號碼',24,'tel'],address:['通訊地址',120],team:['隊伍名稱',40],
 country:['國籍',40],document:['身分證字號或護照號碼',30,'password'],sex:['性別',15],birth:['出生日期',10,'date'],tel:['聯絡電話',24,'tel'],
 emergency:['緊急聯絡人姓名',50],emergencyTel:['緊急聯絡電話',24,'tel'],experience:['登山經驗',180],
 fax:['傳真',24,'tel'],guardFax:['留守人傳真',24,'tel'],guard_birth:['留守人出生日期',10,'date'],guardDoc:['留守人證件號碼',30,'password'],guard:['留守人姓名',50],guardTel:['留守人電話',24,'tel'],guardEmail:['留守人信箱',160,'email'],route:['主路線',80],section:['次路線／每日行程',180],entry:['入園日期',10,'date'],exit:['出園日期',10,'date'],note:['行程備註',180]
};
const keys=(obj,names)=>Object.fromEntries(names.map(k=>[k,obj[k]||'']));
async function request(method='GET',card){
 const res=await fetch('/api/profile',{method,headers:{'Content-Type':'application/json','X-Hut-Action':'profile'},body:card?JSON.stringify(card):undefined,cache:'no-store'});
 if(!res.ok)throw Error('無法同步帳戶資料。請確認登入狀態後再試。');
 return res.json();
}
async function localRecord(scope,action,value){
 if(!scope)throw Error('請重新登入後再操作。');
 const db=await new Promise((resolve,reject)=>{
  const open=indexedDB.open('hutfinder-private',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('people');
  open.onsuccess=()=>resolve(open.result);open.onerror=()=>reject(open.error);
 });
 const run=(op,v)=>new Promise((resolve,reject)=>{
  const tx=db.transaction('people',op==='get'?'readonly':'readwrite');
  const store=tx.objectStore('people'),req=op==='put'?store.put(v,scope):store[op](scope);
  tx.oncomplete=()=>resolve(req.result);
  tx.onabort=()=>reject(tx.error);
 });
 try{
  if(action==='delete')return await run('delete');
  const aad=new TextEncoder().encode(scope);
  if(action==='get'){
   const item=await run('get');
   if(!item)return null;
   const decoded=await crypto.subtle.decrypt({name:'AES-GCM',iv:item.iv,additionalData:aad},item.key,item.data);
   return JSON.parse(new TextDecoder().decode(decoded));
  }
  const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},key,new TextEncoder().encode(JSON.stringify(value)));
  await run('put',{iv,key,data});
 }finally{db.close()}
}
export async function readApplicant(){
 try{
  const u=await request();
  let local=null,localError=false;
  try{local=await localRecord(u.scope,'get')}catch{localError=true}
  const draft=scratch?.scope===u.scope?scratch:null;
  return {...u,local,localError,draftHut:draft?.hut,values:{email:u.email||'',...u.card,...local,...draft?.values}};
 }catch{return {unavailable:true,values:{}}}
}
function field(k,level='選填',prefix=''){
 const [title,max,type='text']=fields[k],required=level==='必填';
 return '<label class="'+(['address','experience','section','note'].includes(k)?'long':'')+'"><span>'+title+' <small class="'+(required?'must':'')+'">'+level+'</small></span><input '+(level==='正式申請'?'data-prep ':'')+'name="'+prefix+k+'" type="'+type+'" maxlength="'+max+'" '+(required?'required ':'')+(type==='password'?'autocomplete="new-password"':'autocomplete="off"')+'></label>';
}
function details(title,html,cls=''){
 return '<details class="moreInfo '+cls+'"><summary>'+title+'</summary>'+html+'</details>';
}
const grid=html=>'<div class="guestFields">'+html+'</div>';
function person(prefix){
 return '<button class="reuse" type="button" data-mobile="'+prefix+'">聯絡電話同手機</button>'+grid(['name','phone','email','address',...extraNames].map(k=>field(k,k==='experience'?'依路線':'正式申請',prefix)).join(''));
}
export function editApplicant(form,user,s,back,complete){
 const profile=!s,values=user.values,selected=!!user.card;
 const ready=!profile&&['name','phone','team','email','address','emergency','emergencyTel'].every(k=>values[k]);
 const count=s?.people??Math.max(1,Number(values.size)||1);
 const who=Object.keys(fields);
 const main=grid(['name','phone','email','team','address'].map(k=>field(k,'必填')).join(''));
 const contact=grid(['emergency','emergencyTel'].map(k=>field(k,'必填')).join(''));
 const extras=grid(['country','sex','birth','document','tel','experience'].map(k=>field(k,k==='experience'?'依路線':'正式申請')).join('')+field('fax'));
 const staybehind='<button type="button" class="reuse" id="reuseGuard">同緊急聯絡人</button>'+grid(field('guard','正式申請')+field('guardTel','正式申請')+field('guardEmail')+field('guardFax')+field('guard_birth')+field('guardDoc'));
 form.innerHTML='<p class="rNote">「必填」為本站必要資料。「正式申請」、「依路線」和「選填」在本站都可略過。「正式申請」標出官網範例中的常見必填資料，實際要求依身分與路線而定。</p>'+
  (user.unavailable?'<p class="rError">帳戶暫時無法讀取，請重新載入。</p>':'')+
  (ready?'<details class="reviewCard"><summary><b>已帶入常用資料</b><span>檢查或修改</span><small></small></summary>':'')+
  '<div class="guestHead"><b>申請人（示範請填虛構資料）'+(selected&&!ready?' · 已帶入':'')+'</b></div>'+main+
  '<div class="guestHead"><b>緊急聯絡人</b></div>'+contact+(ready?'</details>':'')+
  details('本人證件與聯絡方式 · 正式申請','<p>證件僅供預備，課堂請勿輸入真實證號。沒有市話可使用手機作為聯絡電話。</p><button type="button" class="reuse" id="useMobile">聯絡電話同手機</button>'+extras)+
  details('隊伍、領隊與留守人 · 正式申請',
    '<p>依官網身分類別及路線準備，請先取得隊員同意。留守人須為未同行的成年人。</p>'+
    (profile?'<label>常用隊伍人數（選填，含領隊）<select name="size">'+Array.from({length:12},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+' 人</option>').join('')+'</select></label>':'<p>本次共 '+count+' 人，含領隊。</p>')+
    '<label class="tick"><input type="checkbox" name="lead">申請人兼領隊，沿用本人資料</label>'+
    '<div id="leader">'+details('領隊資料',person('leader_'))+'</div><div id="members"></div><b>留守人</b>'+staybehind)+
  (profile?'':details('入園路線與日期 · 正式申請','<p>入園日期可能與入住日期不同。官方依路線另核對行程、裝備及附件。</p>'+grid(['route','section','entry','exit'].map(k=>field(k,'正式申請')).join('')+field('note'))))+
  '<details class="moreInfo"><summary>官網可能需要的其他文件</summary><p>未成年隊員的監護人同意書、外籍旅客的護照資料、特定路線的登山經驗與行程計畫等依個案要求。正式送件請核對當日表單星號與附件規定。登山安全教育、驗證碼及本人聲明須依官方流程完成。</p><a target="_blank" rel="noreferrer" href="https://hike.taiwan.gov.tw/apply_1.aspx">查看一站式申請須知 ↗</a>　<a target="_blank" rel="noreferrer" href="https://hike.taiwan.gov.tw/nationpark/manasystem/news/files/news/2bfb9960-03f7-4e6b-b61f-7b6b1f02d387.pdf">官方申請範例（英文） ↗</a></details>'+
  (profile?'':'<label class="tick"><input type="checkbox" name="save" '+(selected?'checked':'')+'>記住本次常用資料，下次直接帶入</label>')+
  '<p class="rNote">儲存時，姓名、手機、信箱、地址與隊名存入帳戶。其他常用人員資料僅加密保留在此瀏覽器，共用電腦請勿儲存。行程不永久保存。</p>'+
  (user.localError?'<p class="rError">此瀏覽器無法讀取本機名冊。若不需儲存，請取消勾選。</p>':'')+
  '<div class="rError feedback" role="alert"></div>'+
  (profile?'<button type="submit" class="rPrimary">儲存常用資料</button>':'<p class="finalNotice">最後一步為模擬訂購，不扣款、不寄信、不占用官方床位。</p><div class="dual"><button type="button" class="rSecondary" id="reviseTrip">修改行程</button><button type="submit" class="rPrimary">確認模擬訂購</button></div>');
 const get=k=>form.elements.namedItem(k);
 const find=s=>form.querySelector(s);
 if(ready){
  const preview=find('.reviewCard small');
  const render=()=>{preview.textContent=get('name').value+' · '+get('phone').value+' · '+get('team').value+'\n'+get('email').value+'\n緊急聯絡人　'+get('emergency').value+' · '+get('emergencyTel').value};
  form.addEventListener('input',render);queueMicrotask(render);
 }
 const err=find('.feedback');
 const roster=find('#members');
 const set=(k,v)=>{if(get(k))get(k).value=v||''};
 function readiness(){
  for(const section of form.querySelectorAll('.moreInfo')){
   const inputs=[...section.querySelectorAll('input[data-prep]:enabled')];
   if(!inputs.length)continue;
   const summary=section.querySelector('summary');
   let hint=summary.querySelector('.prepCount');
   if(!hint){hint=document.createElement('small');hint.className='prepCount';summary.append(hint)}
   const left=inputs.filter(el=>!el.value.trim()||!el.validity.valid).length;
   hint.textContent=left?'待補 '+left+' 項':'已填妥';
  }
 }
 form.addEventListener('input',readiness);
 form.addEventListener('change',readiness);
 form.addEventListener('click',e=>{
  if(!e.target.matches('[data-mobile],#useMobile,#reuseGuard'))return;
  const prefix=e.target.dataset.mobile;
  if(prefix)set(prefix+'tel',get(prefix+'phone').value);
  readiness();
 });
 if(profile)get('size').value=count;
 get('lead').checked=values.lead!==false;
 get('lead').onchange=()=>{find('#leader').hidden=get('lead').checked;find('#leader').querySelectorAll('input').forEach(i=>i.disabled=get('lead').checked)};
 get('lead').onchange();
 function members(){
  const n=profile?+get('size').value:count;
  for(let i=1;i<n;i++)if(!get('m'+i+'_name')){
   roster.insertAdjacentHTML('beforeend',details('隊員 '+i,person('m'+i+'_')));
   for(const k of ['name','phone','address','email',...extraNames])set('m'+i+'_'+k,values['m'+i+'_'+k]);
  }
  [...roster.children].forEach((el,i)=>{el.hidden=i+1>=n;el.querySelectorAll('input').forEach(input=>input.disabled=el.hidden)});
 }
 form.addEventListener('wheel',e=>{if(!e.target.closest('input[type=date]'))e.stopImmediatePropagation()});
 let wheelInput;
 form.addEventListener('wheel',e=>{wheelInput=e.target},{passive:true});
 bindDateWheel(form,d=>{
  const v=wheelInput.value;
  if(!v&&wheelInput.name.endsWith('birth'))return;
  wheelInput.value=plusDays(v||(wheelInput.name==='exit'?plusEnd(s):s?.date||taipeiDay()),d);readiness();
 });
 members();if(profile)get('size').onchange=members;
 for(const k of who){set(k,values[k]);set('leader_'+k,values['leader_'+k])}
 find('#reuseGuard').onclick=()=>{set('guard',get('emergency').value);set('guardTel',get('emergencyTel').value)};
 find('#useMobile').onclick=()=>set('tel',get('phone').value);
 readiness();
 const collect=()=>{
  const result={...values};
  for(const el of form.querySelectorAll('input:not([type=checkbox]),select'))result[el.name]=el.value.trim();
  result.lead=get('lead').checked;
  result.size=profile?+get('size').value:count;
  return result;
 };
 if(!profile)find('#reviseTrip').onclick=()=>{scratch={scope:user.scope,hut:s.hut,values:collect(),save:get('save').checked};back()};
 if(!profile&&scratch?.scope===user.scope&&typeof scratch?.save==='boolean')get('save').checked=scratch.save;
 form.addEventListener('invalid',e=>{let node=e.target.parentElement;while(node&&node!==form){if(node.tagName==='DETAILS')node.open=true;node=node.parentElement}},true);
 form.onsubmit=async e=>{
  e.preventDefault();if(form.dataset.working)return;
  const data=collect();
  const phoneOk=v=>/^\+?[0-9 ()-]{7,24}$/.test(v)&&v.replace(/\D/g,'').length>=7;
  if(['name','address','team','emergency'].some(k=>!data[k])||!phoneOk(data.phone)||!phoneOk(data.emergencyTel)||!/^\S+@[^@\s]+\.[^@\s]+$/.test(data.email)){if(ready)find('.reviewCard').open=true;err.textContent='請填完必填欄位，並確認兩支電話和電子郵件格式。';return}
  if(!profile&&((data.entry&&data.entry>s.date)||(data.exit&&data.exit<plusEnd(s)))){err.textContent='入園到出園的日期必須包含本次住宿。';return}
  const save=profile||get('save').checked;
  form.dataset.working='1';err.textContent='';
  const btn=find('[type=submit]');btn.disabled=true;
  try{
   if(save){
    if(!user.scope||user.localError)throw Error('無法使用本機名冊。您可取消儲存後繼續。');
    const basics=keys(data,baseKeys);
    const local={...data};for(const key of [...baseKeys,'route','section','entry','exit','note'])delete local[key];
    await localRecord(user.scope,'put',local);
    await request('PUT',basics);
    scratch=null;
   }
   if(!form.isConnected)return;
   if(!profile)scratch={scope:user.scope,hut:s.hut,values:data,save};
   await complete(keys(data,['name','phone','email','team']));
   scratch=null;
  }catch(e){err.textContent=e.message||'無法完成，請再試一次。'}
  finally{delete form.dataset.working;btn.disabled=false}
 };
}
function plusEnd(s){return new Date(Date.parse(s.date)+s.nights*86400000).toISOString().slice(0,10)}
export async function account(dialog,show,lock,notice=''){
 const active=show('申請人資料','<p>正在讀取常用資料…</p>','我的帳戶');
 const u=await readApplicant();if(!active())return;
 show('申請人資料',(notice?'<p class="savedInfo" role="status">'+notice+'</p>':'')+'<form id="traveller"></form><div class="footLinks">'+(u.card||u.local?'<button id="forget" type="button">刪除常用資料</button>':'')+'<a href="/signout-with-chatgpt" target="_top">登出</a></div>','我的帳戶');
 editApplicant(dialog.querySelector('form'),u,null,null,()=>account(dialog,show,lock,'已儲存，下次會自動帶入。'));
 const forget=dialog.querySelector('#forget');
 if(forget)forget.onclick=async()=>{
  if(!confirm('要移除帳戶聯絡資料和這台電腦的名冊？不會刪除既有訂單。'))return;
  lock(true);
  try{await localRecord(u.scope,'delete');await request('DELETE');scratch=null;await account(dialog,show,lock,'已刪除常用資料。')}
  catch{dialog.querySelector('.feedback').textContent='刪除未完成，請再試一次。'}
  finally{lock(false)}
 };
}
