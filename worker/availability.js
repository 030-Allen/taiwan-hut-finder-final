// Store only public monthly calendars. Never replace last successful data with a network error.
const calendarKey=month=>'official/room-month-v2/'+month+'.json';
async function pastCalendar(env,month){
 let pages={};
 if(SNAPSHOT.month===month){
  for(const [name,days] of Object.entries(SNAPSHOT.records))pages[name]={name,month,days,checked:SNAPSHOT.date};
 }
 try{
  const doc=await env.BUCKET?.get(calendarKey(month));
  if(doc)Object.assign(pages,await doc.json());
 }catch{}
 for(const name of Object.keys(ROOMS)){
  const latest=memo.get(name+month)?.data;
  if(latest&&(!pages[name]||latest.checked>pages[name].checked))pages[name]=latest;
 }
 return pages;
}
async function rememberMonth(env,page){
 if(!env.BUCKET)return;
 const key=calendarKey(page.month);
 try{
  for(let i=0;i<3;i++){
   const doc=await env.BUCKET.get(key),list=doc?await doc.json():{};
   if(list[page.name]?.checked>=page.checked)return;
   list[page.name]=page;
   if(await env.BUCKET.put(key,JSON.stringify(list),{onlyIf:doc?{etagMatches:doc.etag}:{etagDoesNotMatch:'*'}}))return;
  }
 }catch{}
}
async function monthIndex(url,env){
 const month=url.searchParams.get('month')||'',ahead=numericMonth(month)-numericMonth(twNow());
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||ahead<0||ahead>4)return Response.json({error:'invalid'},{status:400});
 return Response.json(await pastCalendar(env,month),{headers:{'cache-control':'private, no-store'}});
}
async function officialQuote(env,h,s){
 const calendar={};
 for(const month of new Set([s.date.slice(0,7),plusDays(s.date,s.nights-1).slice(0,7)]))
  calendar[month]=await pastCalendar(env,month);
 return quoteStay(h,s,calendar);
}
