// Read only the public room search form. No user account, application or applicant details.
const origin='https://hike.taiwan.gov.tw';
const memo=new Map(), pending=new Map();
const numericMonth=s=>Number(s.slice(0,4))*12+Number(s.slice(5,7))-1;
const twNow=()=>new Date(Date.now()+28800000).toISOString();
function decode(s){
 return s.replace(/&(?:nbsp|#160|#xA0);/gi,' ').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&')
  .replace(/&#(x[0-9a-f]+|\d+);/gi,(_,code)=>String.fromCodePoint(code[0]==='x'?parseInt(code.slice(1),16):Number(code)));
}
const plain=s=>decode(s.replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim();
function attrs(tag){
 const a={};
 for(const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g))a[m[1].toLowerCase()]=decode(m[2]??m[3]??m[4]);
 return a;
}
function form(html,room,name){
 const fields=new URLSearchParams(),selected={};
 for(const m of html.matchAll(/<input\b[^>]*>/gi)){
  const a=attrs(m[0]);
  if(a.type?.toLowerCase()==='hidden' && a.name)fields.set(a.name,a.value||'');
 }
 let matched=false;
 for(const [,tag,body] of html.matchAll(/<select\b([^>]*)>([\s\S]*?)<\/select>/gi)){
  const a=attrs(tag);
  if(!a.name)continue;
  for(const [,props,caption] of body.matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option>/gi)){
   const val=attrs(props).value??plain(caption);
   if(a.id==='con_rooms' && val===room.id && plain(caption).split('/')[0]===name)matched=true;
   if(/\bselected\b/i.test(props)){fields.set(a.name,val);selected[a.id]=val}
  }
 }
 if(!matched||!fields.has('__VIEWSTATE'))throw Error('room-form');
 fields.set('ctl00$con$rooms',room.id);
 fields.set('__EVENTARGUMENT','');
 return {fields,selected};
}
function readDay(text,group){
 if(/本日關閉|暫停開放|本日不開放/.test(text))return {beds:'C'};
 if(text.includes('相關訊息'))return {beds:'I'};
 let beds;
 if(group===0){
  const m=text.match(/(?:山屋|山莊)(?:床位)?\s*剩餘數量\s*(\d+)\s*現在申請數\s*(\d+)/);
  if(!m)return null;
  return {beds:+m[1],現在申請數:+m[2]};
 }
 let found=group===6?text.match(/餘額\s*[(（]\s*(\d+)\s*[,，]\s*(\d+)\s*[)）]/):text.match(/餘額\s*(\d+)/);
 if(found)beds=+found[1];
 else if(/額滿/.test(text))beds=0;
 else return null;
 const result={beds};
 if(group===6 && found && +found[2]>0)result['營位餘額']=+found[2];
 for(const key of ['排隊預約','審核中','核准入園','待處理','補件','已通過','待系統排定','宿營地不足候補']){
  const m=text.match(new RegExp(key+'\\s*(\\d+)'));
  if(m)result[key]=+m[1];
 }
 return result;
}
function extract(html,room,month){
 const days={};
 for(const [,body] of html.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)){
  const text=plain(body),m=text.match(/^(\d{1,2})\s*(.*)$/);
  if(!m||+m[1]<1||+m[1]>31)continue;
  const d=+m[1], result=readDay(m[2],room.group);
  if(!result)continue;
  if(body.includes('node_id=')){
   const id=body.match(/node_id=([\w-]+)/)?.[1],date=body.match(/sdate=(\d{4}-\d\d-\d\d)/)?.[1];
   if(id!==room.id || date!==month+'-'+String(d).padStart(2,'0'))throw Error('day-mismatch');
  }
  if(days[d] || typeof result.beds==='number' && result.beds>500)throw Error('day-format');
  days[d]=result;
 }
 return days;
}
async function requestMonth(name,month,reader=fetch){
 const room=ROOMS[name],url=origin+'/bed_'+room.group+'.aspx';
 const jar=new Map();
 const get=async(fields)=>{
  const headers={'Accept':'text/html','Accept-Language':'zh-TW,zh;q=0.8'};
  if(jar.size)headers.Cookie=[...jar].map(([k,v])=>k+'='+v).join('; ');
  if(fields){headers.Referer=url;headers.Origin=origin;headers['Content-Type']='application/x-www-form-urlencoded'}
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),18000);
  try{
   const res=await reader(url,{method:fields?'POST':'GET',headers,body:fields?.toString(),signal:ctrl.signal,redirect:'manual'});
   if(!res.ok)throw Error('status-'+res.status+(fields?'-search':'-page'));
   for(const cookie of res.headers.getSetCookie?.()??res.headers.getAll?.('Set-Cookie')??[]){
    const pair=cookie.split(';')[0],i=pair.indexOf('=');
    if(i>0)jar.set(pair.slice(0,i),pair.slice(i+1));
   }
   const page=await res.text();
   if(plain(page.slice(-6000)).includes('系統維護中'))throw Error('maintenance');
   if(page.length>2500000)throw Error('size');
   return page;
  }finally{clearTimeout(timer)}
 };
 let html=await get(),state=form(html,room,name);
 for(let step=0;step<=4;step++){
  state.fields.set('__EVENTTARGET',step?'ctl00$con$lbDownMonth':'ctl00$con$btnsearch');
  html=await get(state.fields);
  state=form(html,room,name);
  const {con_rooms:id,con_ddlYear:y,con_ddlMonth:m}=state.selected;
  if(id!==room.id||!y||!m)throw Error('selection');
  const actual=y+'-'+String(m).padStart(2,'0');
  if(actual===month){
   const days=extract(html,room,month);
   if(!Object.keys(days).length && !/星期日/.test(plain(html)))throw Error('calendar');
   return {name,month,days,checked:new Date().toISOString()};
  }
  if(numericMonth(actual)>=numericMonth(month))break;
 }
 throw Error('month');
}
async function api(url,env){
 const name=url.searchParams.get('hut'),month=url.searchParams.get('month')||'';
 const ahead=numericMonth(month)-numericMonth(twNow());
 if(!Object.hasOwn(ROOMS,name)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||ahead<0||ahead>4)
  return Response.json({error:'invalid'},{status:400});
 const key=name+month;
 const prev=memo.get(key);
 if(!prev||prev.exp<=Date.now()){
  if(!pending.has(key)){
   const work=requestMonth(name,month).then(async data=>{await rememberMonth(env,data);memo.set(key,{data,exp:Date.now()+300000})}).catch(err=>{
    console.warn('Calendar unavailable',ROOMS[name].group,err.message?.slice(0,38));
    memo.set(key,{error:err.message==='maintenance'?'maintenance':err.message?.startsWith('status-520')?'upstream':'unavailable',exp:Date.now()+45000});
   }).finally(()=>pending.delete(key));
   pending.set(key,work);
  }
  await pending.get(key);
 }
 const result=memo.get(key)?.data;
 return Response.json(result||{error:memo.get(key)?.error||'unavailable'},{status:result?200:503,headers:{'cache-control':'private, no-store'}});
}
export default {async fetch(req,env){
 const url=new URL(req.url);
 if(url.pathname.startsWith('/api/')&&!env.BUCKET&&env.DB)env={...env,BUCKET:sqlStore(env.DB)};
 if(url.pathname==='/api/explore')return explore(req,env);
 if(url.pathname==='/api/demo-orders')return stayOrders(req,env);
 if(url.pathname==='/api/profile')return profile(req,env);
 if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405});
 if(url.pathname==='/api/beds')return api(url,env);
 if(url.pathname==='/api/availability')return monthIndex(url,env);
 if(url.pathname==='/'||url.pathname==='/index.html')return new Response(HOME,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-cache'}});
 return env.ASSETS?env.ASSETS.fetch(req):new Response('Not found',{status:404});
}};
