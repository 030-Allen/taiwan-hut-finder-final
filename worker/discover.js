// The hosted mirror has a D1 binding. Express supplies a NeDB/MongoDB adapter instead.
function sqlStore(db){
 const table=db.prepare('CREATE TABLE IF NOT EXISTS hut_documents (id TEXT PRIMARY KEY, etag TEXT NOT NULL, body TEXT NOT NULL)').run();
 return {
  async get(id){await table;const d=await db.prepare('SELECT etag,body FROM hut_documents WHERE id=?').bind(id).first();return d?{etag:d.etag,json:async()=>JSON.parse(d.body)}:null},
  async put(id,body,{onlyIf}={}){
   await table;const etag=crypto.randomUUID();
   const stmt=onlyIf?.etagMatches?
    db.prepare('UPDATE hut_documents SET body=?,etag=? WHERE id=? AND etag=?').bind(body,etag,id,onlyIf.etagMatches):
    db.prepare('INSERT INTO hut_documents(id,etag,body) VALUES(?,?,?) '+(onlyIf?'ON CONFLICT(id) DO NOTHING':'ON CONFLICT(id) DO UPDATE SET etag=excluded.etag,body=excluded.body')).bind(id,etag,body);
   return (await stmt.run()).meta.changes?{etag}:null;
  },
  async delete(id){await table;await db.prepare('DELETE FROM hut_documents WHERE id=?').bind(id).run()}
 };
}
async function explore(req,env){
 const send=(x,status=200)=>Response.json(x,{status,headers:{'cache-control':'private,no-store'}});
 const uid=req.headers.get('oai-authenticated-user-id');
 if(!uid)return send({error:'signin'},401);
 const store=env.BUCKET,catalogKey='catalog-v1',key='stars/'+uid;
 if(req.method==='GET'){
  let catalog=await store.get(catalogKey);
  if(!catalog){
   await store.put(catalogKey,JSON.stringify(LODGINGS),{onlyIf:{etagDoesNotMatch:'*'}});
   catalog=await store.get(catalogKey);
  }
  const star=await store.get(key);
  return send({engine:env.engine||(env.DB?'Worker + D1':'其他儲存環境'),items:await catalog.json(),saved:star?await star.json():[]});
 }
 if(req.method!=='PUT'||req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('x-hut-action')!=='star')return send({error:'invalid'},403);
 const data=await req.json().catch(()=>null);
 if(!data||typeof data.active!=='boolean'||!LODGINGS.some(h=>h.name===data.name))return send({error:'invalid'},400);
 for(let i=0;i<4;i++){
  const prev=await store.get(key);
  const stars=new Set(prev?await prev.json():[]);
  if(data.active)stars.add(data.name);else stars.delete(data.name);
  if(await store.put(key,JSON.stringify([...stars]),{onlyIf:prev?{etagMatches:prev.etag}:{etagDoesNotMatch:'*'}}))return send({saved:[...stars]});
 }
 return send({error:'retry'},409);
}
