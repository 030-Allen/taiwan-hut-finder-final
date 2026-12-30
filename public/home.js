import {rateSummary} from './availability.js';
let map,pins=new Map();
const bounds=[[-1792,0],[0,1024]];
const clean=v=>v.trim().replaceAll('臺','台');
Vue.createApp({
 data:()=>({items:[],saved:[],q:'',only:false,max:8,busy:true,saving:false,error:'',type:'全部',colors:{全部:'',登山山屋:'#175441',避難設施:'#865f32',園區住宿:'#326379'}}),
 computed:{results(){return this.items.filter(h=>(!this.only||this.saved.includes(h.name))&&(this.type==='全部'||h.kind===this.type)&&clean(h.name+h.agency+h.county).includes(clean(this.q)))}},
 watch:{results(){this.max=8;this.paint()}},
 mounted(){
 map=L.map('overview',{crs:L.CRS.Simple,scrollWheelZoom:false,zoomSnap:.1,minZoom:-4,maxZoom:2,maxBounds:bounds,maxBoundsViscosity:1});
 L.imageOverlay('/relief.webp',bounds,{attribution:'g0v · Mapzen · © OpenStreetMap contributors'}).addTo(map);
 new ResizeObserver(()=>{map.invalidateSize();map.setMinZoom(-4);map.fitBounds(bounds);map.setMinZoom(map.getZoom())}).observe(document.querySelector('#overview'));
 map.fitBounds(bounds);this.init();
 },
 methods:{
 fee:rateSummary,link:h=>'/map.html?hut='+encodeURIComponent(h.name),
 async init(){this.error='';this.busy=true;try{const r=await fetch('/api/explore');if(!r.ok)throw Error();Object.assign(this,await r.json())}catch{this.error='清單讀取失敗'}finally{this.busy=false}},
 async star(h){this.saving=true;this.error='';try{const r=await fetch('/api/explore',{method:'PUT',headers:{'content-type':'application/json','X-Hut-Action':'star'},body:JSON.stringify({name:h.name,active:!this.saved.includes(h.name)})});if(!r.ok)throw Error();this.saved=(await r.json()).saved}catch{this.error='收藏未同步，請重試'}finally{this.saving=false}},
 focusPin(h){pins.get(h.name)?.openTooltip()},clearPin(h){pins.get(h.name)?.closeTooltip()},
 paint(){pins.forEach(p=>p.remove());pins.clear();for(const h of this.results){
 if(h.pos.length!==2)continue;
 const p=L.circleMarker([-h.pos[1],h.pos[0]],{radius:7,color:'#fff',weight:2,fillColor:this.colors[h.kind],fillOpacity:1}).addTo(map).bindTooltip(h.name);
 p.on('click',()=>location.assign(this.link(h))).on('mouseover',()=>p.setRadius(10)).on('mouseout',()=>p.setRadius(7));pins.set(h.name,p);
 }}
 }
}).mount('#app');
gsap.registerPlugin(ScrollTrigger);
gsap.matchMedia().add('(prefers-reduced-motion: no-preference)',()=>{
 const options=()=>({trigger:'.hero',start:'top top',end:'bottom top',scrub:true});
 gsap.to('.sky',{yPercent:14,ease:'none',scrollTrigger:options()});
 gsap.to('.copy',{y:-74,ease:'none',scrollTrigger:options()});
});
