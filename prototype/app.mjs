import {sharePayload,loadPayload,validateBooking,receipt,parseReceipt} from './signup.mjs';
import {pananTemplate} from './recruitment.mjs';
import {iso, metrics, archive, monthDays, dueFor} from './workbench.mjs';

const icons = {
  home:'<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-6h6v6"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  trail:'<circle cx="5" cy="18" r="2"/><circle cx="19" cy="6" r="2"/><path d="M7 18h7a4 4 0 0 0 0-8H9a2 2 0 0 1 0-4h8"/>',
  users:'<circle cx="9" cy="8" r="3"/><path d="M2 20v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2m0-15a3 3 0 0 1 0 6m2 3a4 4 0 0 1 4 4v2"/>',
  report:'<path d="M4 4v16h17M8 16v-4m5 4V8m5 8V5"/>',
  mountain:'<path d="m2 19 7-12 4 6 3-5 6 11H2zM7 11l2 2 2-2"/>'
};
const icon = name => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = cents => '¥' + (cents / 100).toLocaleString('zh-CN', {maximumFractionDigits:2});
const today = iso(new Date());
const dateAt = (delta) => { const date = new Date(today+'T12:00:00'); date.setDate(date.getDate()+delta); return iso(date); };
const mobile = document.body.classList.contains('mobile-workbench');
const photo = e => {
  const source = e.image || 'assets/cover-road.jpg';
  return esc(source.startsWith('assets/') ? new URL(source, import.meta.url).href : source);
};
const names = ['林川','许舟','陈野','方宁','周岚','赵小满'];
const cars = ['坦克 300','BJ40','牧马人','哈弗 H9','长城火炮','坦克 500'];
const seed = [0,3,10,-3,-7,-28].map((delta,i) => ({
  id:'sample-'+i,title:['浙西山脊轻穿越','青山湖林道小环线','临安溪谷露营穿越','莫干山周末穿越','安吉竹海轻穿越','四明山秋日环线'][i],
  date:dateAt(delta),time:'13:00',end:'17:30',place:'领队指定集合停车场',fee:15000,limit:20,
  rating:i%2+2,difficulty:i%2?'中等':'轻度',image:['assets/cover-road.jpg','assets/photo-river.jpg','assets/cover-camp.jpg'][i%3],
  desc:'沿山路和林道绕行，在山脊观景点停车拍照。适合第一次随队体验非铺装路线的车友。',plan:'13:00 集合点名\n13:30 编队出发\n15:00 山脊观景与合影\n17:30 集合散队',
  status:delta<0?'done':'published',expense:delta<0?32000:0,settled:delta<0,recap:delta<0?'按计划完成穿越，车队于傍晚返回集合点。':'',
  bookings:Array.from({length:i===0?5:3},(_,j)=>({
    id:'booking-'+j,name:names[j],vehicle:cars[j],plate:'示例 '+String(j+1).padStart(2,'0'),people:j===1?3:2,
    arrived:delta<0?(j===2?0:2):0,paid:delta<0?(j===2?0:30000):0,at:dateAt(delta-3)+' 19:'+String(12+j*4)
  }))
}));
const key='offtrail-leader-v2';
let events;
try { events=JSON.parse(localStorage.getItem(key)) || seed; } catch { events=seed; }
const app=document.querySelector('#app');
let page='today', month=today.slice(0,7), selected=today, activeId=events[0].id, tab='overview', filter='all', profileType='people', draft=null, draftImage=null, prefill=null;
const linked = new URLSearchParams(location.search).get('activity');
const shared = location.hash.startsWith('#join=');
const guestMode=shared||linked!==null;
let visitor=null;
if(guestMode){
  document.body.classList.add('visitor');
  try {
    visitor=shared?await loadPayload(location.hash.slice(6)):events.find(e=>e.id===linked);
  } catch {visitor=null;}
}
let timeout;
function notify(text){ const target=document.querySelector('#toast'); target.textContent=text; clearTimeout(timeout); timeout=setTimeout(()=>target.textContent='',3300); }
function save(){ try { localStorage.setItem(key,JSON.stringify(events)); } catch { notify('当前变更已保留在页面，浏览器存储空间不足。'); } }
const onDay=(e,d)=>e.date<=d && (e.dateEnd||e.date)>=d;
const dateRange=e=>e.dateEnd&&e.dateEnd!==e.date?`${e.date} 至 ${e.dateEnd}`:e.date;
const status = e => e.status==='done'?'已结束':'招募中';
const chip = e => `<span class="chip ${e.status==='done'?'past':''}">${status(e)}</span>`;
const btn = (title, attr, cls='') => `<button type="button" class="btn ${cls}" ${attr}>${title}</button>`;
const empty = text => `<p class="empty">${text}</p>`;
const sorted = list => [...list].sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time));
const stat = (label,value,detail='') => `<div class="panel"><small>${label}</small><strong>${value}</strong>${detail?`<small>${detail}</small>`:''}</div>`;
const eventCard = e => `<button class="event" data-event="${e.id}"><img src="${photo(e)}" alt=""><span><strong>${esc(e.title)}</strong><small>${e.date.slice(5).replace('-','/')} · ${e.time} · ${metrics(e).cars} 台报名</small></span>${chip(e)}</button>`;
const heading = (title,description='') => `<div class="heading"><h1>${title}</h1>${description?`<p>${description}</p>`:''}</div>`;
const table = (headers,rows) => `<div class="tablewrap"><table class="table"><thead><tr>${headers.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map((value,i)=>`<td data-label="${headers[i]}">${value}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const views=[['today','今天','home'],['calendar','活动日历','calendar'],['history','历史活动','trail'],['archive','车友与车辆','users'],['reports','经营报表','report']];
function navigation(){document.querySelector('#sidebar').innerHTML=`<div class="brand">${icon('mountain')}<div><strong>下道点</strong><small>领队工作台</small></div></div><nav class="nav" aria-label="主导航">${views.map(([id,label,glyph])=>`<button data-page="${id}" ${page===id?'aria-current="page"':''}>${icon(glyph)}${label}</button>`).join('')}</nav><div class="profile"><strong>浙西车队</strong>领队 · 本地演示数据</div>`;}
function dashboard(){
  const next=sorted(events.filter(e=>e.date>=today&&e.status!=='done'))[0];
  const history=sorted(events.filter(e=>e.status==='done')).reverse();
  const monthEvents=events.filter(e=>e.date.startsWith(today.slice(0,7)));
  const income=monthEvents.reduce((sum,e)=>sum+metrics(e).income,0);
  return heading('今天带队','看今天的安排，确认下一场活动。')+
  (next?`<section class="hero" style="background-image:linear-gradient(90deg,#13261df5 6%,#14251daf 55%,#111d2344),url('${photo(next)}')"><div><span class="chip">${next.date===today?'今日活动':'下一场活动'}</span><h2>${esc(next.title)}</h2><p>${next.date} · ${next.time}–${next.end} · ${esc(next.difficulty)}</p><p>${metrics(next).cars} 台车报名 · ${metrics(next).people} 人报名</p><div class="row">${btn('进入现场点名',`data-event="${next.id}" data-tab="checkin"`,'amber')}${btn('查看活动',`data-event="${next.id}"`,'quiet')}</div></div></section>`:empty('暂无待出发活动。选个日期创建下一场。'))+
  (mobile?`<div class="quick">
    ${btn(icon('calendar')+' 月历','data-page="calendar"')}
    ${btn(icon('trail')+' 历史活动','data-page="history"')}
    ${btn(icon('report')+' 月度报表','data-page="reports"')}
  </div>`:'')+
  `<div class="stats">${stat('本月活动',monthEvents.length+' 场')}${stat('本月已结束',monthEvents.filter(e=>e.status==='done').length+' 场')}${stat('本月报名',monthEvents.reduce((n,e)=>n+metrics(e).people,0)+' 人次')}${stat('本月累计实收',money(income))}</div>
  <div class="split"><section class="panel"><div class="between"><h2>本月日程</h2>${btn('打开日历','data-page="calendar"')}</div>${calendarGrid()}</section><section class="panel"><div class="between"><h2>最近带队</h2>${btn('全部记录','data-page="history"')}</div><div class="agenda">${history.slice(0,3).map(eventCard).join('')||empty('暂无历史活动。')}</div></section></div>`;
}
function calendarGrid(){
  return `<div class="calendar">${'一二三四五六日'.split('').map(x=>`<span class="dow">${x}</span>`).join('')}
  ${monthDays(month).map(d=>{const items=events.filter(e=>onDay(e,d));return `<button class="day ${d.startsWith(month)?'':'out'} ${d===selected?'selected':''}" data-day="${d}" aria-label="${d}，${items.length} 场活动"><b>${Number(d.slice(-2))}${d===today?' · 今':''}</b>${items.slice(0,2).map(e=>`<span>${esc(e.title)}</span>`).join('')}${items.length>2?`<span>+${items.length-2} 场</span>`:''}</button>`;}).join('')}</div>`;
}
function calendar(){
  const visible=sorted(events.filter(e=>e.date.startsWith(month)));
  const day=events.filter(e=>onDay(e,selected));
  return heading('活动日历','选择日期，查看安排或发起一场活动。')+`<div class="split"><section class="panel"><div class="between">${btn('‹','data-month="-1" aria-label="上个月"')}<h2>${month.replace('-',' 年 ')} 月</h2>${btn('›','data-month="1" aria-label="下个月"')}</div>${calendarGrid()}</section>
  <section class="panel"><div class="between"><h2>${selected.slice(5).replace('-',' 月 ')} 日</h2>${btn('这天发活动','data-new="selected"','primary')}</div><div class="agenda">${day.map(eventCard).join('')||empty('这天暂无活动。')}</div><div class="section"><h2 class="sectionTitle">当月全部活动</h2><div class="agenda">${visible.map(eventCard).join('')||empty('本月暂无活动。')}</div></div></section></div>`;
}
function history(){
  const rows=sorted(events.filter(e=>e.status==='done')).reverse().map(e=>{const m=metrics(e);return [btn(esc(e.title),`data-event="${e.id}" data-tab="settlement"`),e.date,`${m.cars} / ${m.arrivedCars} 台`,`${m.people} / ${m.arrived} 人`,money(m.income),money(e.expense),money(m.income-e.expense)];});
  return heading('历史活动','按场回看报名、出勤和经营结果。')+`<section class="panel">${rows.length?table(['活动','日期','报名 / 实到车','报名 / 实到人','实收','支出','结余'],rows):empty('暂无已结束活动。')}</section>`;
}
function cover(e){return `<section class="cover" style="background-image:linear-gradient(0deg,#11281af2,#10251b22),url('${photo(e)}')"><div>${chip(e)}</div><h1>${esc(e.title)}</h1><p>${dateRange(e)} · ${e.time} 集合 / ${e.end} 结束 · ${esc(e.place)}</p><p>${'★'.repeat(Number(e.rating))}${'☆'.repeat(5-Number(e.rating))} · ${esc(e.difficulty)} · ${money(e.fee)}/人</p></section>`;}
function itinerary(text) {
  const groups=[];
  for(const line of text.split('\n').filter(Boolean)){
    if(/^第\s*\d+\s*天/.test(line))groups.push({title:line,items:[]});
    else {
      if(!groups.length)groups.push({title:'',items:[]});
      groups.at(-1).items.push(line);
    }
  }
  return groups.map(({title,items})=>`${title?`<h3 class="section">${esc(title)}</h3>`:''}<ol>${items.map(item=>`<li>${esc(item)}</li>`).join('')}</ol>`).join('');
}
function recruitmentDetails(e) {
  const fields=[['车辆与装备',e.vehicleRules],['车队通联',e.channel],['费用包含',e.included],['自理及 AA',e.excluded],['注意事项',e.notes]];
  if(e.childFree)fields.push(['儿童费用','身高低于 1.4 米的儿童免票，报名时请备注。']);
  return fields.some(([,value])=>value)?`<section class="panel section"><h2>报名须知</h2>${fields.filter(([,value])=>value).map(([label,value])=>`<div class="section"><h3>${label}</h3><p>${esc(value)}</p></div>`).join('')}</section>`:'';
}
function overview(e) {
  const m=metrics(e);
  return `<div class="stats">${stat('报名车辆',m.cars+' 台')}${stat('实到车辆',m.arrivedCars+' 台')}${stat('报名人数',m.people+' 人')}${stat('实到人数',m.arrived+' 人')}</div>
  <div class="split"><section class="panel"><h2>路线介绍</h2><p>${esc(e.desc)}</p></section><section class="panel"><h2>行程安排</h2> ${itinerary(e.plan)}</section></div>${recruitmentDetails(e)}`;
}
function bookings(e,checkin){
  const m=metrics(e);
  const rows=e.bookings.filter(b=>filter!=='missing'||b.arrived<b.people).map(b=>[
    [b.name,...(b.guests||[])].map(esc).join('、'),esc(b.vehicle)+' · '+esc(b.plate),esc(b.at),b.people+' 人',
    checkin?`<label class="small">实到 <select aria-label="${esc(b.name)}实到人数" min="${b.present?.length||0}" data-arrived="${b.id}" ${e.status==='done'?'disabled':''}>${Array.from({length:b.people+1},(_,n)=>`<option ${n<(b.present?.length||0)?'disabled':''} ${n===b.arrived?'selected':''}>${n}</option>`).join('')}</select></label>${b.freeChildren?`<label class="small">实到免票儿童<select data-free="${b.id}" ${e.status==='done'?'disabled':''}>${Array.from({length:Math.min(b.freeChildren,b.arrived)+1},(_,n)=>`<option ${n===(b.freeArrived||0)?'selected':''}>${n}</option>`).join('')}</select></label>`:''}`:(b.arrived?b.arrived+' 人到场':'待到场'),
    checkin&&b.guests?.length?`<div class="row">${[b.name,...b.guests].map((name,index)=>btn(esc(name),`data-person="${b.id}" data-index="${index}" aria-pressed="${(b.present||[]).includes(index)}" ${e.status==='done'?'disabled':''}`,(b.present||[]).includes(index)?'primary':'')).join('')}</div>`:checkin?btn('全车到场',`data-all-arrived="${b.id}" ${e.status==='done'||b.arrived===b.people?'disabled':''}`):''
  ]);
  return `<div class="stats">${stat('报名车辆',m.cars+' 台')}${stat('报名人数',m.people+' 人')}${stat('实到车辆',m.arrivedCars+' 台')}${stat('实到人数',m.arrived+' 人')}</div>
  <section class="panel"><div class="between sectionTitle"><h2>${checkin?'现场点名':'报名名单'}</h2><div class="row">${checkin?btn(filter==='missing'?'显示全部':'只看未齐','data-filter="toggle"'):btn('去报名页','data-tab-button="public"')}</div></div>
  ${!checkin&&e.status==='published'?`<details class="sectionTitle"><summary>导入车友报名回执</summary><form class="signup" data-form="import"><textarea name="reply" required placeholder="粘贴车友私发的完整报名回执"></textarea><p role="alert"></p><button class="btn primary">核对并导入</button></form></details>`:''}
  ${rows.length?table(['联系人' ,'车辆','报名时间','报名','到场','操作'],rows):empty('此列表暂无车辆。')}</section>`;
}
function settlement(e){
  const m=metrics(e);
  return `<div class="stats">${stat('按实到应收',money(m.due),`${e.childFree?'按实到收费人数计算':`${m.arrived} 人 × ${money(e.fee)}`}`)}${stat('确认实收',money(m.income))}${stat('场次支出',money(e.expense))}${stat('场次结余',money(m.income-e.expense))}</div>
  <section class="panel"><h2 class="sectionTitle">逐车核对</h2>${e.bookings.length?table(['联系人','实到','按实到应收','确认实收'],e.bookings.map(b=>[esc(b.name),b.arrived+' 人',money(dueFor(e,b)),money(b.paid)])):empty('暂无收款记录。')}
  ${e.status==='done'?'<p class="section muted">已归档</p>':`<form class="section" data-form="settle"><div class="fieldGrid"><label>场次支出（元）<input name="expense" type="number" min="0" step=".01" required value="${e.expense/100}"></label><label class="wide">行后回顾<textarea name="recap">${esc(e.recap)}</textarea></label></div><div class="row"><button name="mode" value="record" class="btn primary">按实到确认实收</button><button name="mode" value="finish" class="btn">确认实收并结束活动</button></div></form>`}
  ${e.status==='done'&&e.recap?`<div class="section"><h3>行后回顾</h3><p>${esc(e.recap)}</p></div>`:''}</section>`;
}
function publicPage(e) {
  const m=metrics(e);
  const full=m.cars>=e.limit || (e.peopleLimit && m.people>=e.peopleLimit);
  const quota=visitor ? '限 '+e.limit+' 台车'+(e.peopleLimit?' / '+e.peopleLimit+' 人':'')+' · 待领队确认' :
    `剩余 ${e.limit-m.cars} 台车${e.peopleLimit?' · '+(e.peopleLimit-m.people)+' 人位':''}`;
  const details=`<section class="panel section"><h2>路线介绍</h2><p>${esc(e.desc)}</p>
    <details open><summary>行程安排</summary>${itinerary(e.plan)}</details></section>${recruitmentDetails(e)}`;
  if(e.status==='done'||full)return empty(e.status==='done'?'本场已结束。':'名额已满，请联系领队。')+details;
  return `<div class="signup-bar"><div><strong>${money(e.fee)} / 人</strong><small>${quota}</small></div>
    ${btn(visitor?'填写报名':'现场补录','data-start="true"','primary')}</div>
    ${details}
    <form class="panel section signup" data-form="join">
      <h2>${visitor?'填写报名':'领队代报名'}</h2>
      <p class="muted">${visitor?'请将回执私发给领队，等待确认。':'提交后直接加入这台设备上的车单。'}</p>
      <label>报名人昵称<input name="name" required maxlength="30" placeholder="方便领队在群里找到你"></label>
      <div class="fieldGrid"><label>车型<input name="vehicle" required maxlength="40" placeholder="如 坦克 300"></label>
      <label>车队编号或车牌<input name="plate" required maxlength="24" placeholder="优先填车队编号"></label></div>
      <label>车上总人数（含司机和儿童）<input name="people" type="number" inputmode="numeric" min="1" max="8" value="2" required></label>
      ${e.childFree?'<label>其中身高低于 1.4 米的儿童<input name="freeChildren" type="number" inputmode="numeric" min="0" max="7" value="0" required></label>':''}
      <label>同行者昵称（选填）<input name="guests" maxlength="160" placeholder="多人用逗号分开"></label>
      <output id="quote">预计费用 ${money(e.fee*2)} · 现场按实到计费</output>
      <p role="alert"></p><button class="btn primary">核对报名信息</button>
    </form>`;
}

function addEntry(e,entry) {
  validateBooking(e,entry);
  const record={...entry,id:crypto.randomUUID(),present:[],arrived:0,paid:0,freeArrived:0,at:new Date().toLocaleString('zh-CN',{hour12:false})};
  e.bookings.push(record);
  try {localStorage.setItem(key,JSON.stringify(events));}
  catch {
    e.bookings.pop();
    throw Error('浏览器存储空间不足，报名尚未保存。请释放空间后重试。');
  }
}
function reviewEntry(e,entry,form) {
  validateBooking(e,entry);
  const dialog=document.createElement('dialog');
  dialog.innerHTML=`<h2>核对报名信息</h2><p>${esc(e.title)}</p><p>${esc(e.date)} · ${esc(e.time)} 集合</p>
    <p>${esc(entry.name)} · ${esc(entry.vehicle)} · ${esc(entry.plate)}</p>
    <p>${entry.people} 人，其中 ${entry.freeChildren} 人免票</p>
    <strong>预计费用 ${money((entry.people-entry.freeChildren)*e.fee)}</strong>
    <p role="alert"></p><div class="row">${btn('返回修改','data-back')}${btn(visitor?'生成回执':'确认加入名单','data-commit','primary')}</div>`;
  document.body.append(dialog);
  dialog.onclose=()=>dialog.remove();
  dialog.querySelector('[data-back]').onclick=()=>dialog.close();
  dialog.querySelector('[data-commit]').onclick=()=>{
    try {
      if(visitor) {
        form.innerHTML=`<h2>回执已生成，等待领队收取</h2><p>复制下方回执，私发给领队。领队确认后才算报名成功。</p>
          <textarea readonly aria-label="报名回执"></textarea>${btn('复制回执','data-copy-receipt','primary')}`;
        const area=form.querySelector('textarea');
        area.value=receipt(e,entry);
        form.querySelector('button').onclick=()=>copyText(area.value,'回执已复制，请私发给领队');
        form.scrollIntoView({block:'center'});
      } else {
        addEntry(e,entry);
        tab='bookings';render();window.scrollTo(0,0);notify('已加入报名名单。');
      }
      dialog.close();
    } catch(error){dialog.querySelector('[role=alert]').textContent=error.message;}
  };
  dialog.showModal();
}
async function copyText(text,message) {
  try {await navigator.clipboard.writeText(text);notify(message);}
  catch {prompt('请复制以下内容',text);}
}
app.addEventListener('input',ev=>{
  const form=ev.target.form;
  if(form?.dataset.form!=='join')return;
  const e=visitor||events.find(item=>item.id===activeId);
  const people=Number(form.elements.people.value);
  const free=Number(form.elements.freeChildren?.value||0);
  form.querySelector('#quote').textContent=people>free && people<=8 && free>=0?
    `预计费用 ${money((people-free)*e.fee)} · 现场按实到计费`:'请核对人数';
});
const tabs=[['overview','活动概览'],['public','招募报名页'],['bookings','报名名单'],['checkin','现场点名'],['settlement','收款与回顾']];
function eventPage(){
  const e=events.find(item=>item.id===activeId);
  if(!e)return empty('活动不存在。');
  return `<div class="back row">${btn('‹ 活动日历','data-page="calendar"')}${e.status!=='done'?btn('编辑活动','data-edit="true"'):''}</div>${cover(e)}
  <div class="row section">${btn('复制招募链接','data-share="true"') + '<small>分享当前安排，车友回执需在报名名单中导入。</small>'}</div><div class="tabs" aria-label="活动管理">${tabs.map(([id,label])=>btn(label,`data-tab-button="${id}" ${id===tab?'aria-current="page"':''}`)).join('')}</div>`+
  ({overview,public:publicPage,bookings:e=>bookings(e,false),checkin:e=>bookings(e,true),settlement}[tab](e));
}
function editor(){
  const e=draft||prefill||{title:'',date:selected,time:'13:00',end:'17:30',place:'',fee:15000,limit:20,rating:2,difficulty:'轻度',image:'assets/cover-road.jpg',desc:'',plan:'13:00 集合点名\n13:30 出发\n17:30 散队'};
  const input=(label,name,value,type='text',extra='')=>`<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" required ${extra}></label>`;
  return heading(draft?'编辑活动':'发起活动','准备一份车友能看懂的路线与活动安排。')+` ${!draft?`<div class="sectionTitle">${btn('套用磐安周末穿越模板','data-template="panan"')}</div>`:''}<form class="panel" data-form="event"><div class="fieldGrid">
  <div class="wide"><img class="thumb" id="coverPreview" src="${photo(e)}" alt="活动封面预览"></div><label class="wide">封面图片<input id="image" type="file" accept="image/jpeg,image/png,image/webp"></label>
  ${input('活动标题','title',e.title,'text','maxlength="60"')}${input('开始日期','date',e.date,'date')}<label>结束日期（多日活动）<input name="dateEnd" type="date" value="${esc(e.dateEnd&&e.dateEnd!==e.date?e.dateEnd:'')}"></label>
  ${input('集合时间','time',e.time,'time')}${input('预计结束','end',e.end,'time')}${input('集合地点','place',e.place,'text','maxlength="80"')}
  <label>路线难度<select name="difficulty">${['轻度','中等','高难度'].map(x=>`<option ${x===e.difficulty?'selected':''}>${x}</option>`).join('')}</select></label>
  ${input('推荐星级（1–5）','rating',e.rating,'number','min="1" max="5"')}${input('车辆上限','limit',e.limit,'number','min="1" max="200"')}
  <label>人数上限（选填）<input name="peopleLimit" type="number" min="1" max="1000" value="${esc(e.peopleLimit||'')}"></label>
  ${input('每人费用（元）','fee',e.fee/100,'number','min="0" max="99999" step=".01"')}
  <label class="wide">车辆与装备要求 / 拼车说明<textarea name="vehicleRules">${esc(e.vehicleRules)}</textarea></label>
  ${[['车队通联','channel'],['费用包含','included'],['自理及 AA','excluded'],['注意事项','notes']].map(([label,name])=>`<label>${label}<input name="${name}" value="${esc(e[name])}"></label>`).join('')}
  <label class="row wide"><input name="childFree" type="checkbox" style="width:auto" ${e.childFree?'checked':''}>身高低于 1.4 米儿童免票</label>
  <label class="wide">路线介绍<textarea name="desc" required maxlength="800" placeholder="风景、路况、车型要求和注意事项">${esc(e.desc)}</textarea></label>
  <label class="wide">日程安排（每行一项）<textarea name="plan" required maxlength="1000">${esc(e.plan)}</textarea></label></div>
  <div class="row"><button class="btn primary">${draft?'保存更新':'发布活动'}</button>${btn('取消','data-page="calendar"')}</div></form>`;
}
function archives(){
  const records=archive(events,profileType);
  return heading('车友与车辆','查看参加过的历史活动与实际出勤。')+`<div class="tabs">${btn('车友','data-type="people"',profileType==='people'?'primary':'')}${btn('车辆','data-type="cars"',profileType==='cars'?'primary':'')}</div>
  <section class="panel">${records.length?table([profileType==='people'?'车友':'车辆','报名场次','实到场次','活动记录'],records.map(r=>[esc(r.label),r.booked.size,r.attended.size,`<div class="row">${[...r.booked].map(id=>{const e=events.find(item=>item.id===id);return btn(esc(e.title),`data-event="${id}"`);}).join('')}</div>`])):empty('暂无档案。')}</section>`;
}
function reports(){
  const list=sorted(events.filter(e=>e.date.startsWith(month)));
  const total=key=>list.reduce((sum,e)=>sum+metrics(e)[key],0);
  const expense=list.reduce((sum,e)=>sum+e.expense,0);
  const max=Math.max(1,...list.map(e=>metrics(e).income));
  return heading('经营报表','按活动所属月份汇总实收、支出和到场情况。')+
  `<section class="panel between sectionTitle"><div><h2>月度经营</h2><small>历史累计实收 ${money(events.reduce((sum,e)=>sum+metrics(e).income,0))}</small></div><label>选择月份<input type="month" id="reportMonth" value="${month}"></label></section>
  <div class="stats">${stat('月度实收',money(total('income')))}${stat('月度支出',money(expense))}${stat('月度结余',money(total('income')-expense))}${stat('报名 / 实到',total('people')+' / '+total('arrived')+' 人次')}</div>
  <section class="panel"><h2 class="sectionTitle">分场实收</h2><div class="bars">${list.map(e=>`<div><div class="between"><span>${esc(e.title)}</span>${btn(money(metrics(e).income),`data-event="${e.id}" data-tab="settlement"`)}</div><div class="bar" aria-hidden="true"><i style="width:${100*metrics(e).income/max}%"></i></div><small>${e.date} · 支出 ${money(e.expense)} · ${metrics(e).arrivedCars}/${metrics(e).cars} 台实到</small></div>`).join('')||empty('本月暂无活动。')}</div></section>`;
}
function render(){
  if(guestMode){
    app.innerHTML=visitor?`<div class="top"><strong>下道点 · 车友报名</strong></div>${cover(visitor)}${publicPage(visitor)}`:empty('招募链接不完整或已失效，请向领队索取最新链接。');
    return;
  }
  navigation();
  app.innerHTML=`<div class="top">${mobile
    ? `<span class="mobile-brand">${icon('mountain')} 下道点 · 领队</span>`
    : `<span class="breadcrumb">浙西车队 / ${views.find(v=>v[0]===page)?.[1]||'活动管理'}</span>`}${btn('＋ 发起活动','data-new="today"','primary')}</div>`+({today:dashboard,calendar,history,event:eventPage,editor,archive:archives,reports}[page]());
}
function go(next){page=next;render();window.scrollTo(0,0);}
app.addEventListener('submit',ev=>{
  ev.preventDefault();
  const f=new FormData(ev.target), mode=ev.target.dataset.form, e=visitor||events.find(item=>item.id===activeId);
  const val=k=>String(f.get(k)||'').trim();
  if(mode==='event'){
    if(draft && ((+val('peopleLimit')&&+val('peopleLimit')<metrics(draft).people)||+val('limit')<draft.bookings.length))return notify('车辆或人数上限不能少于已报名数量。');
    const dateEnd=val('dateEnd')||val('date');
    if(dateEnd<val('date')||(dateEnd===val('date')&&val('end')<=val('time')))return notify('预计结束时间需要晚于集合时间。');
    if(['title','place','desc','plan'].some(k=>!val(k)))return notify('请补全活动信息。');
    if(draft?.bookings.length && Math.round(+val('fee')*100)!==draft.fee)return notify('已经有报名，请保持原单人费用。');
    const updated={...(draft||{id:crypto.randomUUID(),bookings:[],expense:0,recap:'',status:'published'}),
      title:val('title'),date:val('date'),dateEnd,peopleLimit:+val('peopleLimit')||0,
      vehicleRules:val('vehicleRules'),channel:val('channel'),included:val('included'),excluded:val('excluded'),notes:val('notes'),childFree:f.has('childFree'),time:val('time'),end:val('end'),place:val('place'),fee:Math.round(+val('fee')*100),limit:+val('limit'),rating:+val('rating'),difficulty:val('difficulty'),desc:val('desc'),plan:val('plan'),image:draftImage||draft?.image||prefill?.image||'assets/cover-road.jpg'};
    events=draft?events.map(item=>item.id===draft.id?updated:item):[...events,updated];
    activeId=updated.id; selected=updated.date;month=selected.slice(0,7);tab='public';save();go('event');notify('活动已保存，可以走查报名页。');
  }
  if(mode==='join'||mode==='import'){
    try {
      const entry=mode==='import'?parseReceipt(e,val('reply')):{
        name:val('name'),vehicle:val('vehicle'),plate:val('plate'),
        people:Number(val('people')),freeChildren:Number(val('freeChildren')||0),
        guests:val('guests').split(/[,，、]/).map(x=>x.trim()).filter(Boolean)
      };
      reviewEntry(e,entry,ev.target);
    } catch(error){ev.target.querySelector('[role=alert]').textContent=error.message;}
  }
  if(mode==='settle'&&e.status==='published'){
    if(!metrics(e).arrived)return notify('请先在现场点名确认实到人数。');
    e.expense=Math.round(+val('expense')*100);e.recap=val('recap');e.bookings.forEach(b=>b.paid=dueFor(e,b));
    if(ev.submitter?.value==='finish')e.status='done';
    save();render();notify(e.status==='done'?'活动已结算并存入历史。':'已按实到人数确认收款。');
  }
});
document.addEventListener('click',ev=>{
  const d=ev.target.closest('button')?.dataset;
  if(!d)return;
  if(d.page){if(d.page==='today'){month=today.slice(0,7);selected=today;}go(d.page);}
  if(d.template){prefill=pananTemplate(selected);draftImage=null;render();notify('已套用模板，请确认本次日期、费用和安排。');}
  if(d.new){prefill=null;draft=null;draftImage=null;if(d.new==='today')selected=today;go('editor');}
  if(d.day){selected=d.day;month=d.day.slice(0,7);go('calendar');}
  if(d.month){const date=new Date(month+'-01T12:00:00');date.setMonth(date.getMonth()+Number(d.month));selected=iso(date);month=selected.slice(0,7);render();}
  if(d.event){activeId=d.event;tab=d.tab||'overview';filter='all';go('event');}
  if(d.tabButton){tab=d.tabButton;filter='all';render();}
  if(d.filter){filter=filter==='all'?'missing':'all';render();}
  if(d.type){profileType=d.type;render();}
  if(d.edit){draft=events.find(e=>e.id===activeId);draftImage=null;go('editor');}
  if(d.start)app.querySelector('.signup').scrollIntoView({behavior:'smooth'});
  if(d.share){
    const event=events.find(item=>item.id===activeId);
    const url=new URL(location.href);
    url.search='';
    sharePayload(event).then(payload=>{
      url.hash='join='+payload;
      return copyText(url.href,'已复制招募快照。变更后请重新分享。');
    }).catch(()=>notify('生成链接失败，请使用新版浏览器。'));
  }
  if(d.person){
    const e=events.find(item=>item.id===activeId),b=e.bookings.find(x=>x.id===d.person);
    if(e.status==='published'&&b){
      const index=Number(d.index), prior=b.present||[];
      b.present=prior.includes(index)?prior.filter(x=>x!==index):[...prior,index];
      b.arrived=Math.max(0,Math.min(b.people,b.arrived+b.present.length-prior.length));b.freeArrived=Math.min(b.freeArrived||0,b.arrived);
      save();render();
    }
  }
  if(d.allArrived){const e=events.find(item=>item.id===activeId), b=e.bookings.find(x=>x.id===d.allArrived);if(e.status==='published'&&b){b.arrived=b.people;b.freeArrived=b.freeChildren||0;save();render();}}
});
app.addEventListener('change',ev=>{
  const target=ev.target;
  if(target.dataset.free){
    const e=events.find(item=>item.id===activeId), b=e.bookings.find(x=>x.id===target.dataset.free);
    if(e.status==='published'&&b){b.freeArrived=Number(target.value);save();render();}
  }
  if(target.id==='reportMonth'&&target.value){month=target.value;render();}
  if(target.dataset.arrived){const e=events.find(item=>item.id===activeId), b=e.bookings.find(x=>x.id===target.dataset.arrived);if(e.status==='published'&&b){b.arrived=Number(target.value);b.freeArrived=Math.min(b.freeArrived||0,b.arrived);save();render();}}
  if(target.id==='image'&&target.files[0]){
    const file=target.files[0];
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>1800000){target.value='';notify('请选择 1.8 MB 以内的 JPG、PNG 或 WebP。');return;}
    const reader=new FileReader();reader.onload=()=>{const preview=document.querySelector('#coverPreview');if(preview){draftImage=reader.result;preview.src=draftImage;}};reader.readAsDataURL(file);
  }
});
render();
