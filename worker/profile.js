// A private, one-file contact card per signed-in Site visitor.
async function profile(request,env){
 const respond=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 const id=request.headers.get('oai-authenticated-user-id');
 if(!id)return respond({error:'signin'},401);
 if(!env.BUCKET)return respond({error:'storage'},503);
 const key='contacts/v1/'+encodeURIComponent(id)+'.json';
 const {method,headers}=request;
 try{
  if(method==='GET'){
   const card=await env.BUCKET.get(key);
   const scope=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('hut-profile:'+id))),v=>v.toString(16).padStart(2,'0')).join('');
   return respond({scope,card:card?await card.json():null,email:headers.get('oai-authenticated-user-email')||''});
  }
  if(!['PUT','DELETE'].includes(method))return respond({error:'method'},405);
  if(headers.get('origin')!==new URL(request.url).origin ||headers.get('x-hut-action')!=='profile')return respond({error:'origin'},403);
  if(method==='DELETE'){
   await env.BUCKET.delete(key);
   return respond({ok:true});
  }
  if(headers.get('content-type')!=='application/json'||Number(headers.get('content-length'))>4096)return respond({error:'size'},400);
  const body=await request.text();
  if(body.length>4096)return respond({error:'size'},400);
  let input;
  try{input=JSON.parse(body)}catch{return respond({error:'invalid'},400)}
  const fields={name:50,email:160,phone:24,address:120,team:40};
  if(!input||typeof input!=='object'||Object.keys(input).some(k=>!Object.hasOwn(fields,k)))return respond({error:'invalid'},400);
  const card={};
  for(const [k,max] of Object.entries(fields)){
   const value=input[k]??'';
   if(typeof value!=='string'||value.length>max||/[\u0000-\u001F<>]/.test(value))return respond({error:'invalid'},400);
   card[k]=value.trim();
  }
  if(!card.name||card.phone.replace(/\D/g,'').length<7||!/^\+?[0-9 ()-]{7,24}$/.test(card.phone)||!/^\S+@[^@\s]+\.[^@\s]+$/.test(card.email))return respond({error:'invalid'},400);
  await env.BUCKET.put(key,JSON.stringify(card),{httpMetadata:{contentType:'application/json',cacheControl:'private, no-store'}});
  return respond({ok:true});
 }catch{return respond({error:'storage'},503)}
}
