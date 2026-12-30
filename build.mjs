import fs from 'node:fs';
import {bookable} from './public/stays.js';
fs.rmSync('dist',{recursive:true,force:true});
for (const sub of ['server','.openai','client']) fs.mkdirSync('dist/'+sub,{recursive:true});
fs.cpSync('public','dist/client',{recursive:true});
const vendor='dist/client/vendor/';
fs.mkdirSync(vendor,{recursive:true});
for(const f of ['vue/dist/vue.global.prod.js','gsap/dist/gsap.min.js','gsap/dist/ScrollTrigger.min.js','leaflet/dist/leaflet.js','leaflet/dist/leaflet.css']){
 fs.copyFileSync('node_modules/'+f,vendor+f.split('/').at(-1));
}
fs.cpSync('node_modules/leaflet/dist/images',vendor+'images',{recursive:true});
if(fs.existsSync('.openai/hosting.json'))fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
const rooms=fs.readFileSync('public/rooms.json','utf8'),html=fs.readFileSync('public/index.html','utf8');

const catalog=JSON.parse(fs.readFileSync('public/atlas.json')).huts.filter(bookable).map(({name,kind,county,pos,agency,url})=>({name,kind,county,pos,agency,url}));
const source='const SNAPSHOT='+fs.readFileSync('public/snapshot.json','utf8')+';\nconst LODGINGS='+JSON.stringify(catalog)+';\n'+fs.readFileSync('public/stays.js','utf8').replace(/^export /gm,'')+'\n'+fs.readFileSync('worker/discover.js','utf8')+'\n'+fs.readFileSync('worker/availability.js','utf8')+'\n'+fs.readFileSync('worker/orders.js','utf8')+'\n'+fs.readFileSync('worker/profile.js','utf8')+'\n'+fs.readFileSync('worker/index.js','utf8');
fs.writeFileSync('dist/server/index.js','const ROOMS='+rooms+';\nconst HOME='+JSON.stringify(html)+';\n'+source);
