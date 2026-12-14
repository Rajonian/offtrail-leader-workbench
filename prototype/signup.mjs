const publicFields = ['id','title','date','dateEnd','time','end','place','difficulty','rating','fee','limit','peopleLimit','desc','vehicleRules','included','excluded','notes','childFree','plan','image','status'];
const covers = ['assets/cover-road.jpg','assets/photo-river.jpg','assets/cover-camp.jpg','assets/hero.jpg'];
export function invitation(event) {
  const snapshot = Object.fromEntries(publicFields.map(key => [key, event[key]]));
  if (!covers.includes(snapshot.image)) snapshot.image = covers[0];
  return encodeURIComponent(JSON.stringify(snapshot));
}
export function readInvitation(payload) {
  const e = JSON.parse(decodeURIComponent(payload));
  if (!e || !/^[a-z0-9-]{1,64}$/i.test(e.id) || !e.title || !e.plan ||
      !Number.isInteger(e.rating) || e.rating < 1 || e.rating > 5 ||
      !Number.isInteger(e.fee) || e.fee < 0 || !Number.isInteger(e.limit) ||
      !covers.includes(e.image) || !['published','done'].includes(e.status)) throw Error('招募链接无效');
  for (const field of ['date','dateEnd','time','end']) {
    if (e[field] && !/^[0-9:-]+$/.test(e[field])) throw Error('日期无效');
  }
  if (e.peopleLimit && !Number.isInteger(e.peopleLimit)) throw Error('人数无效');
  return {...e,bookings:[]};
}
export function validateBooking(event, entry) {
  if (event.status !== 'published') throw Error('活动已结束');
  const {name,plate,vehicle,people,freeChildren,guests} = entry;
  if (![name,plate,vehicle].every(v=>typeof v==='string' && v.trim() && v.length<=40)) throw Error('请填完整报名人、车型和车辆编号');
  if (!Number.isInteger(people) || people<1 || people>8) throw Error('请填 1 至 8 位乘员，含司机');
  if (!Number.isInteger(freeChildren) || freeChildren<0 || freeChildren>=people || (!event.childFree && freeChildren)) throw Error('请核对免票儿童人数');
  if (!Array.isArray(guests) || guests.length>=people || !guests.every(g=>typeof g==='string' && g.trim() && g.length<=30)) throw Error('请核对同行人数和姓名');
  const normalize=v=>v.normalize('NFKC').replace(/[\s·-]/g,'').toUpperCase();
  if (!normalize(plate)) throw Error('请填写有效车辆编号');
  if (event.bookings.some(b=>normalize(b.plate)===normalize(plate))) throw Error('这辆车已在报名名单中，请勿重复添加');
  if (event.bookings.length>=event.limit) throw Error('车辆名额已满');
  const remaining=event.peopleLimit-event.bookings.reduce((sum,b)=>sum+b.people,0);
  if (event.peopleLimit && remaining<people) throw Error('剩余 '+remaining+' 人位，请联系领队协调');
}
export function receipt(e,b) {
  const {name,vehicle,plate,people,freeChildren,guests}=b;
  return [
    '【下道点报名】'+e.title,
    '日期：'+e.date,
    '报名人：'+name,
    '车型：'+vehicle,
    '车辆编号：'+plate,
    '人数：'+people,
    '免票儿童：'+freeChildren,
    '同行者：'+guests.join('、'),
    '单价（元）：'+(e.fee/100),
    '活动码：'+e.id
  ].join('\n');
}
export function parseReceipt(e,text) {
  const lines=text.trim().split(/\r?\n/);
  if(lines.length!==10 || !lines[0].startsWith('【下道点报名】'))throw Error('请粘贴完整的报名回执');
  const values=new Map(lines.slice(1).map(line=>{
    const index=line.indexOf('：');
    return [line.slice(0,index),line.slice(index+1).trim()];
  }));
  if(!values.has('同行者')||!values.has('免票儿童'))throw Error('回执字段不完整');
  const data={
    event:values.get('活动码'), date:values.get('日期'), fee:Math.round(Number(values.get('单价（元）'))*100),
    name:values.get('报名人'), vehicle:values.get('车型'), plate:values.get('车辆编号'),
    people:Number(values.get('人数')),freeChildren:Number(values.get('免票儿童')),
    guests:values.get('同行者').split('、').filter(Boolean)
  };
  if (data?.event!==e.id || data.date!==e.date || data.fee!==e.fee) throw Error('活动、日期或单价不匹配，请核对最新招募链接');
  const {name,vehicle,plate,people,freeChildren,guests}=data;
  const entry={name,vehicle,plate,people,freeChildren,guests};
  validateBooking(e,entry);
  return entry;
}
export async function sharePayload(event) {
  const json=decodeURIComponent(invitation(event));
  const stream=new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'));
  const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
  return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_');
}
export async function loadPayload(payload) {
  if(payload.length>24000)throw Error('链接过长');
  const bytes=Uint8Array.from(atob(payload.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const reader=stream.getReader();
  const chunks=[];
  let length=0;
  for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    length+=value.length;
    if(length>32000){await reader.cancel();throw Error('内容过长');}
    chunks.push(value);
  }
  return readInvitation(encodeURIComponent(await new Blob(chunks).text()));
}
