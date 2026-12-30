import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
const dir=fs.mkdtempSync(os.tmpdir()+'/hut-'),PORT=String(16000+Math.floor(Math.random()*20000)),origin='http://127.0.0.1:'+PORT,url=origin+'/api/explore';
let server;
async function start(){
 server=spawn(process.execPath,['server.mjs'],{env:{...process.env,DATA_DIR:dir,MONGODB_URI:'',PORT},stdio:['ignore','pipe','inherit']});
 await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('server exit')})]);
}
async function stop(){if(server?.kill())await once(server,'exit')}
try{
 await start();
 const page=await fetch(origin),cookie=page.headers.get('set-cookie').split(';')[0];
 assert.match(await page.text(),/山屋有位/);
 const read=async()=>await (await fetch(url,{headers:{cookie}})).json();
 const list=await read();assert.equal(list.items.length,50);
 const name=list.items[0].name;
 const write=async(active,from=origin)=>fetch(url,{method:'PUT',headers:{cookie,origin:from,'Content-Type':'application/json','X-Hut-Action':'star'},body:JSON.stringify({active,name})});
 assert.equal((await write(true,'https://example.org')).status,403);
 assert.equal((await write(true)).status,200);
 assert.deepEqual((await (await fetch(url)).json()).saved,[]);
 await stop();await start();assert.deepEqual((await read()).saved,[name]);
 assert.equal((await write(false)).status,200);assert.deepEqual((await read()).saved,[]);
 console.log('Passed: Express + NeDB, list, origin, isolated favorites, restart and removal');
}finally{await stop();fs.rmSync(dir,{recursive:true,force:true})}
