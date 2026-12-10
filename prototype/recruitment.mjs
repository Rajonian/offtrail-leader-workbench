// Reference case transcribed from the supplied recruitment post. Dates are chosen afresh.
export function pananTemplate(day) {
  const following = new Date(day + 'T12:00:00');
  following.setDate(following.getDate() + 1);
  const day2 = [following.getFullYear(), following.getMonth()+1, following.getDate()]
    .map((value,index)=>index?String(value).padStart(2,'0'):value).join('-');
  return {
    title:'浙中川藏线、悬崖村与廿四尖森林穿越',
    date:day,dateEnd:day2,time:'10:30',end:'14:30',
    place:'诸永高速东阳服务区（永嘉方向）',
    difficulty:'中等',rating:3,limit:20,peopleLimit:40,fee:35000,childFree:true,
    image:'assets/cover-road.jpg',bookings:[],expense:0,recap:'',status:'published',
    desc:'金华磐安两日穿越。第一天走浙中川藏线、到悬崖村，第二天走廿四尖风车山脊及灵江源森林。',
    vehicleRules:'四驱越野车须配车台或手台、底盘护板；碎石路段建议 AT 胎。其他车型可报名协调拼车，是否有座位以领队确认为准。',
    channel:'432.300',
    included:'第 1 天午餐与晚餐、无人机航拍、户外保险、领队油补和组织保障。',
    excluded:'住宿自行安排，可露营。篝火、唱 K 等共同开支 AA，其余自理。',
    notes:'山林穿越可能刮擦车漆，坑洼路段可能磕碰底盘。报名时请备注身高低于 1.4 米的儿童。',
    plan:'第 1 天｜浙中川藏线与悬崖村\n10:30 签到出发\n11:30 磐安午餐\n12:20 越野知识及安全事项讲解\n12:30 车队集结\n13:30 浙中川藏线穿越\n18:00 悬崖村晚餐\n第 2 天｜廿四尖与灵江源\n清晨可拍日出云海，上午自行游览\n10:30 集合出发，风车山脊穿越\n12:00 廿四尖山顶平台路餐\n13:00 灵江源森林穿越\n14:30 结束返程'
  };
}
