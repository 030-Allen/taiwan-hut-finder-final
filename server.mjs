// Node entry point for Render and local development. Only this process opens the NeDB files.
import express from 'express';
import fs from 'node:fs';
import {randomBytes,randomUUID} from 'node:crypto';
import Datastore from '@seald-io/nedb';
import worker from './dist/server/index.js';
const app=express(),port=Number(process.env.PORT||process.argv[process.argv.indexOf('--port')+1])||4173;
app.disable('x-powered-by');
app.set('trust proxy',1);
const dir=process.env.DATA_DIR||'./data';
fs.mkdirSync(dir,{recursive:true});
let docs;
if(process.env.MONGODB_URI){
 const {MongoClient}=await import('mongodb');
 const client=await new MongoClient(process.env.MONGODB_URI).connect();
 const col=client.db('hut_finder').collection('records');
 docs={find:id=>col.findOne({_id:id}),remove:id=>col.deleteOne({_id:id}),
  async put(doc,match){
   if(match){return (await col.replaceOne({_id:doc._id,etag:match},doc)).matchedCount}
   await col.insertOne(doc);return true;
  }};
}else{
 const db=new Datastore({filename:dir+'/hut.db'});
 await db.loadDatabaseAsync();
 docs={find:id=>db.findOneAsync({_id:id}),remove:id=>db.removeAsync({_id:id}),
  async put(doc,match){
   if(match)return (await db.updateAsync({_id:doc._id,etag:match},doc,{})).numAffected;
   await db.insertAsync(doc);return true;
  }};
}
// Optimistic writes keep simultaneous browser tabs from overwriting each other.
const BUCKET={
 async get(id){const d=await docs.find(id);return d?{etag:d.etag,json:async()=>JSON.parse(d.body)}:null},
 async put(id,body,options={}){
  const etag=randomUUID(),condition=options.onlyIf;
  try{
   const ok=await docs.put({_id:id,body,etag},condition?.etagMatches);
   return ok?{etag}:null;
  }catch(e){
   if(e.errorType==='uniqueViolated'||e.code===11000){
    if(condition)return null;
    const prev=await docs.find(id);
    if(prev&&await docs.put({_id:id,body,etag},prev.etag))return {etag};
   }
   throw e;
  }
 },
 delete:id=>docs.remove(id)
};
const sid=req=>(req.headers.cookie||'').match(/(?:^|;\s*)hut=([a-f0-9]{64})(?:;|$)/)?.[1];
app.use((req,res,next)=>{
 let id=sid(req);
 if(!id){
  id=randomBytes(32).toString('hex');
  res.cookie('hut',id,{httpOnly:true,sameSite:'lax',secure:req.secure,maxAge:2592000000});
 }
 res.locals.viewer=id;next();
});
app.get('/healthz',(req,res)=>res.json({ok:true}));
app.get('/signout-with-chatgpt',(_,res)=>res.clearCookie('hut').redirect('/'));
app.use('/api',express.raw({type:'application/json',limit:'8kb'}),async(req,res)=>{
 const headers=new Headers({'oai-authenticated-user-id':res.locals.viewer});
 for(const name of ['content-type','x-hut-action','origin'])if(req.get(name))headers.set(name,req.get(name));
 const url=req.protocol+'://'+req.get('host')+req.originalUrl;
 const request=new Request(url,{method:req.method,headers,body:['GET','HEAD'].includes(req.method)?undefined:req.body});
 const result=await worker.fetch(request,{BUCKET,engine:'Node.js + Express + '+(process.env.MONGODB_URI?'MongoDB':'NeDB')});
 res.status(result.status);result.headers.forEach((v,k)=>res.set(k,v));res.send(Buffer.from(await result.arrayBuffer()));
});
app.use(express.static('dist/client'));
app.use((e,req,res,next)=>res.status(e.status||500).json({error:'request_failed'}));
app.listen(port,'0.0.0.0',()=>console.log('Hut Finder ready on '+port+' / '+(process.env.MONGODB_URI?'MongoDB':'NeDB')));
