// Shared browser / worker rules. There is no generated inventory.
export const taipeiDay=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
export const plusDays=(date,n)=>new Date(Date.parse(date+'T00:00:00Z')+86400000*n).toISOString().slice(0,10);
export const dayOf=date=>new Date(date+'T00:00:00Z').getUTCDay();
export const nextSat=date=>plusDays(date,(6-dayOf(date)+7)%7);
// The Taroko overnight inventory covers six shelters. Other emergency
// shelters remain informational even if they share the same map symbol.
export const eastRidge=['磐石中峰避難小屋','三叉營地避難小屋','大理石營地避難小屋'];
const permitShelters=[...eastRidge,'成功二號堡','鋸東避難小屋','屏風避難山屋'];
export const bookable=h=>h.kind==='登山山屋'||h.kind==='園區住宿'||(h.kind==='避難設施'&&permitShelters.includes(h.name));
export function validStay({date,nights,people},today=taipeiDay()){
 return typeof date==='string'&&/^\d{4}-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&plusDays(date,0)===date&&date>=today&&
 Number.isInteger(nights)&&nights>=1&&nights<=3&&date<=plusDays(today,90-nights)&&Number.isInteger(people)&&people>=1&&people<=12;
}
// Checked Dec 29, 2026. Use the operator's tariff ahead of summary pages.
// DGPA 2027 holiday table: https://www.dgpa.gov.tw/FileConversion?filename=dgpa%2Ffiles%2F202605%2Fb3f2c62b-8de9-4e29-b8ea-64069be0cc2b.pdf&name=a.pdf
const breaks2027=[['01-01','01-03'],['02-04','02-10'],['02-27','03-01'],['04-03','04-06'],['04-30','05-02'],['10-09','10-11'],['10-23','10-25'],['12-24','12-26'],['12-31','12-31']];
const forestPage='https://recreation.forest.gov.tw/Apply/Campsite';
const lakePlan={low:400,high:600,rule:'週五、六及連假前一晚至收假前一晚',url:forestPage,type:'break'};
const regularRule='週五、六、國定假日前一晚及農曆連假';
// 雪霸許可注意事項第十四點第九款。三六九施工中，另依重開公告。
const sheiPa={flat:0,temporary:true,url:'https://www.nps.gov.tw/ch/titlelist/reginquiry/4454'};
const included=['七卡山莊','翠池山屋','桃山山屋','新達山屋','瓢簞山屋','油婆蘭山屋','雪北山屋','素密達山屋','霸南山屋'];
export const tariffs={
 ...Object.fromEntries(included.map(name=>[name,sheiPa])),
 '排雲山莊':{flat:480,url:'https://law.moj.gov.tw/LawClass/LawAll.aspx?PCode=D0070194'},
 '觀高山屋':{low:800,high:1200,rule:'平假日依管理處核定',url:'https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=D0070318',type:'range'},
 '九九山莊':{flat:200,url:'https://99online.forest.gov.tw/basic/?node=10010'},
 '中霸山屋':{flat:0,url:forestPage},
 '天池山莊':{low:450,high:480,rule:regularRule,url:'https://tconline.forest.gov.tw/ifa/?parent_id=192',type:'eve'},
 '檜谷山莊':{low:250,high:300,rule:regularRule,url:'https://kgonline.forest.gov.tw/questions/index.php?parent_id=187',type:'eve'},
 '向陽山屋':lakePlan,'嘉明湖山屋':lakePlan,
 '滑雪山莊':{flat:1200,url:'https://recreation.forest.gov.tw/Forest/RA?typ_id=0300004'}
};
export function feeFor(name,d){
 const p=tariffs[name];
 if(!p)return null;
 if(Number.isInteger(p.flat))return p.flat;
 if(p.type==='range'||d<'2026-12-29'||d>'2027-12-31')return null;
 const next=plusDays(d,1),weekend=[5,6].includes(dayOf(d));
 const holiday=p.type==='break'?breaks2027.some(([a,b])=>next>='2027-'+a&&d<'2027-'+b):
   (d>='2027-02-04'&&d<='2027-02-10')||['01-01','02-04','02-28','04-04','04-05','05-01','06-09','09-15','09-28','10-10','10-25','12-25'].includes(next.slice(5));
 return weekend||holiday?p.high:p.low;
}
export function quoteStay(h,stay,calendar){
 const {date,nights,people}=stay;
 const days=Array.from({length:nights},(_,i)=>plusDays(date,i));
 const pages=days.map(d=>calendar[d.slice(0,7)]?.[h.name]);
 const records=pages.map((page,i)=>page?.days?.[+days[i].slice(-2)]);
 const stock=records.map(rec=>rec?.beds??null);
 const rates=days.map(d=>feeFor(h.name,d));
 const rate=rates.every(v=>v===rates[0])?rates[0]:null;
 const total=rates.every(Number.isInteger)?rates.reduce((a,b)=>a+b,0)*people:null;
 const beds=stock.every(Number.isInteger)?Math.min(...stock):null;
 const ok=beds!==null&&beds>=people;
 const reason=h.name==='三六九山莊'?'重建中，暫停申請':h.name==='天池山莊'&&nights>2?'天池限連住兩晚':stock.includes('C')?'本日關閉':stock.includes('I')?'請查看公告':stock.some(v=>Number.isInteger(v)&&v<people)?'床位不足':beds===null?'尚無床位資料':'';
 const stamps=[...new Set(pages.map(p=>p?.checked).filter(Boolean))];
 const historical=pages.some(p=>p&&(!p.checked?.includes('T')||Date.now()-Date.parse(p.checked)>300000));
 return {beds,records,stamps,historical,rate,rates,reason,days,stock,total,end:plusDays(date,nights),ok:ok&&!reason};
}
