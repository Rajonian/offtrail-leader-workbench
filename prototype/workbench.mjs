export function iso(date){
  return [date.getFullYear(), date.getMonth()+1, date.getDate()].map((part,index)=>index?String(part).padStart(2,'0'):String(part)).join('-');
}
export function monthDays(month){
  const first=new Date(month+'-01T12:00:00');
  const zero=(first.getDay()+6)%7;
  const last=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
  return Array.from({length:Math.ceil((zero+last)/7)*7},(_,index)=>iso(new Date(first.getFullYear(),first.getMonth(),index-zero+1,12)));
}
export const dueFor=(event,booking)=>(booking.arrived-(booking.freeArrived||0))*event.fee;
export function metrics(event){
  const result={cars:event.bookings.length,people:0,arrived:0,arrivedCars:0,income:0,due:0};
  for(const b of event.bookings){
    result.people+=b.people;result.arrived+=b.arrived;result.arrivedCars+=Number(b.arrived>0);result.income+=b.paid;result.due+=dueFor(event,b);
  }
  return result;
}
export function archive(events,type){
  const index=new Map();
  for(const event of events)for(const b of event.bookings){
    const people=[b.name,...(b.guests||[])];
    const identities=type==='people'?people.map((name,i)=>[name,name,(b.present||[]).includes(i)||(!b.guests?.length&&b.arrived>0)]):[[b.plate,b.vehicle+' · '+b.plate,b.arrived>0]];
    for(const [key,label,attended] of identities){
      if(!index.has(key))index.set(key,{label,booked:new Set(),attended:new Set()});
      const record=index.get(key);
      record.booked.add(event.id);
      if(attended)record.attended.add(event.id);
    }
  }
  return [...index.values()].sort((a,b)=>b.attended.size-a.attended.size || b.booked.size-a.booked.size);
}
