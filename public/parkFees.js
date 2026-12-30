// Published room prices. Room prices must never be multiplied by headcount.
// Each row stores [name, rate(s)..., optional link to the operator's tariff].
const tps='https://tpsr.forest.gov.tw/TPSOrder/wSite/index.do?action=indexPage';
const tpsNote='週五、週六、連假及寒暑假用假日價，其餘日期打八折。已含服務費及早晚餐，不含門票。加床每床 900 元，不打折。';
const tpsRows=rows=>rows.map(([room,rate])=>[room,rate*8/10,rate]);
const gu=(name,normal,holiday,id)=>[name,normal,holiday,'https://www.guanwuvilla.com/product/?id='+id];
const ba=(name,id,...rates)=>[name,...rates,'https://www.basianvillas.com/Room.aspx?id='+id];
export const parkFees={
 '太平山莊':{
  url:tps,booking:tps,short:'背包床 $1,040 起',rule:tpsNote,columns:['非假日','假日'],
  rows:tpsRows([
   ['肖楠館・背包客／床',1300],['肖楠館・雙人',4100],
   ['紅檜館・雙人',4100],['紅檜館・景觀雙人',4400],['紅檜館・四人套房',6500],['紅檜館・景觀四人',6800],
   ['香杉館・雙人',4400],['香杉館・景觀雙人',5000],['香杉館・四人套房',8000],['香杉館・景觀四人',9000],
   ['山毛櫸館・雙人',4800],['山毛櫸館・景觀雙人',5100],['山毛櫸館・四人套房',7700],
   ['扁柏小屋・雙人',4800],['扁柏小屋・四人套房',7700],['扁柏小屋・四人團體',7300],
   ['台灣杉館・四人團體',5700],['台灣杉館・六人團體',8100],['台灣杉館・八人團體',10300]
  ])
 },
 '翠峰山屋':{
  url:tps,booking:tps,short:'雙人房 $3,040 起',rule:tpsNote,columns:['非假日','假日'],
  rows:[['雙人房',3040,3800],['雙人房含加床',3940,4700],['八人團體房',8240,10300]]
 },
 '觀霧山莊':{
  url:'https://www.guanwuvilla.com/products/',booking:'https://www.guanwuvilla.com/booking/',
  short:'單床 $975 起',columns:['平日','例假日'],
  rule:'背包床位分男、女房，純住宿價取自 2026 年方案。其餘方案含早晚餐。春節、指定節日與優惠以山莊訂房頁為準。',
  rows:[
   gu('蘭花莊三・女床／床 不含餐',975,1250,'63b8ef5d3888f45479048818'),
   gu('荷花莊・男床／床 不含餐',975,1250,'63b8ef503888f45479048817'),
   gu('蘭花莊三・女床／床 含餐',1595,1870,'63b8ef5d3888f45479048818'),
   gu('荷花莊・男床／床 含餐',1595,1870,'63b8ef503888f45479048817'),
   gu('菊花莊・雙人雅房',4070,4840,'63eb6ff32d860cd46df316c7'),
   gu('桂花莊・雙人套房',4840,5830,'63eb6f0f9c949b3029ada5de'),
   gu('桃花莊三・雙人套房',4840,5830,'63db5b90349b953b09a90862'),
   gu('茶花莊・景觀雙人',5060,6050,'63db556a9963319f8e14c78d'),
   gu('李花莊・景觀雙人',5060,6050,'63b8ef823888f4547904881a'),
   gu('菊花莊六・四人雅房',6600,7920,'63db5ca748d84ada195c8a58'),
   gu('桃花莊二・四人套房',8470,9680,'63eb6cfd2d860cd46df316c6'),
   gu('葵花莊・景觀四人',8580,10120,'63b8ef763888f45479048819'),
   gu('桃花莊一・六人親子',10340,12100,'63eb6e719c949b3029ada5dd'),
   gu('梅花莊・六人 Villa',15070,17820,'63db59df0d48c5dbac8f8867')
  ]
 },
 '八仙山莊':{
  url:'https://www.basianvillas.com/',booking:'https://booking.taiwantravelmap.com/user/booking.aspx?m=669',
  short:'雙人房 $3,960 起',rule:'每房每晚計價。週五、週日及寒暑旺日另有價格，請按入住日對照山莊的房價行事曆。',columns:['平日','週五／日','寒暑旺日','假日','國定／連假','定價'],
  rows:[
   ba('森活雙人',12,3960,4290,4650,5005,5445,7150),
   ba('星空屋雙人',14,4840,5280,5720,6160,6600,8800),
   ba('森活四人',11,6600,7150,7700,8250,9130,11000),
   ba('森活檜木四人',10,7260,7920,9240,9900,10780,13200),
   ba('森活八人',13,9900,11000,12100,13200,14960,15950)
  ]
 }
};
export function roomTable(p){
 const choice=p.columns.length>2?'<label class="tariffPicker">對照房價<select aria-label="選擇八仙山莊計價日別">'+p.columns.map((c,i)=>'<option value="'+i+'">'+c+'</option>').join('')+'</select></label>':'';
 return '<section class="roomRates"><div class="rateUnit">每晚新臺幣 · 除標明每床外，均為整間房價</div>'+choice+'<table></table></section>';
}
export function renderRooms(host,p){
 const pick=host.querySelector('.tariffPicker select');
 function draw(){
  const cols=pick?[Number(pick.value)]:[0,1];
  host.querySelector('.roomRates table').innerHTML='<thead><tr><th scope="col">房型</th>'+cols.map(i=>'<th scope="col">'+p.columns[i]+'</th>').join('')+'</tr></thead><tbody>'+p.rows.map(r=>{
   const link=r[p.columns.length+1];
   const title=link?'<a target="_blank" rel="noreferrer" href="'+link+'">'+r[0]+' ↗</a>':r[0];
   return '<tr><th scope="row">'+title+'</th>'+cols.map(i=>'<td>'+r[i+1].toLocaleString('zh-TW')+'</td>').join('')+'</tr>';
  }).join('')+'</tbody>';
 }
 if(pick)pick.onchange=draw;
 draw();
}
