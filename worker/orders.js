// Each account owns a private simulation file. Conditional writes prevent duplicate
// orders in different tabs without consuming any official beds. No real payments or requests.
async function stayOrders(req,env){
 const reply=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store, private'}});
 const uid=req.headers.get('oai-authenticated-user-id');
 if(!uid)return reply({error:'signin'},401);
 if(!env.BUCKET)return reply({error:'storage'},503);
 const key='classroom/v1/'+encodeURIComponent(uid)+'/orders.json';
 const {method,headers}=req;
 try{
  if(!['GET','POST','PATCH'].includes(method))return reply({error:'method'},405);
  let body;
  if(method!=='GET'){
   if(headers.get('origin')!==new URL(req.url).origin||headers.get('x-hut-action')!=='simulation')return reply({error:'origin'},403);
   if(headers.get('content-type')!=='application/json'||Number(headers.get('content-length'))>4096)return reply({error:'format'},400);
   const raw=await req.text();
   if(raw.length>4096)return reply({error:'format'},400);
   try{body=JSON.parse(raw)}catch{return reply({error:'format'},400)}
   if(!body||typeof body.id!=='string'||!/^HF-[A-F0-9]{12}$/.test(body.id))return reply({error:'invalid'},400);
  }
  for(let attempt=0;attempt<4;attempt++){
   const file=await env.BUCKET.get(key);
   const orders=file?await file.json():[];
   if(method==='GET')return reply({orders});
   const previous=orders.find(o=>o.id===body.id);
   if(method==='PATCH'){
    if(!previous||body.action!=='cancel')return reply({error:'missing'},404);
    if(previous.cancelled)return reply({orders});
    if(previous.date<taipeiDay())return reply({error:'past'},409);
    previous.cancelled=new Date().toISOString();
   }else{
    const {id,hut,date,nights,people,name,phone,email,team=''}=body;
    const h=LODGINGS.find(item=>item.name===hut);
    if(!h||!Object.hasOwn(ROOMS,hut)||!validStay(body)||![name,phone,email,team].every(s=>typeof s==='string'&&!/[<>\u0000-\u001f]/.test(s))||
      !team.trim()||!name.trim()||name.length>50||phone.length>24||team.length>40||email.length>160||
      !/^\+?[\d ()-]{7,24}$/.test(phone)||phone.replace(/\D/g,'').length<7||!/^\S+@[^@\s]+\.[^@\s]+$/.test(email))return reply({error:'invalid'},400);
    if(previous){
     if(previous.hut===hut&&previous.date===date&&previous.nights===nights&&previous.people===people&&!previous.cancelled)return reply({orders});
     return reply({error:'duplicate'},409);
    }
    if(orders.some(o=>o.source&&!o.cancelled&&o.hut===hut&&o.date===date&&o.people===people&&o.nights===nights))return reply({error:'duplicate',orders},409);
    const {rate,rates,total,end,ok,stock,stamps}=await officialQuote(env,h,body);
    if(!ok)return reply({error:'sold',orders},409);
    if(total!==body.total||JSON.stringify(rates)!==JSON.stringify(body.rates)||JSON.stringify(stock)!==JSON.stringify(body.stock))return reply({error:'price',orders},409);
    // Keep only a masked contact in this demo receipt, separate from reusable profiles.
    orders.unshift({id,hut,date,nights,people,end,rate,rates,total,stock,stamps,source:'official',team:team.trim(),county:h.county,
     contact:[...name.trim()][0]+'○・末三碼 '+phone.replace(/\D/g,'').slice(-3),
     created:new Date().toISOString(),cancelled:null});
   }
   const write=await env.BUCKET.put(key,JSON.stringify(orders),{onlyIf:file?{etagMatches:file.etag}:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json',cacheControl:'private, no-store'}});
   if(write)return reply({orders},method==='POST'?201:200);
  }
  return reply({error:'busy'},409);
 }catch{return reply({error:'storage'},503)}
}
