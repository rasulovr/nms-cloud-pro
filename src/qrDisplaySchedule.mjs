// Branch-local display rules. An omitted rule preserves the established QR order.
export const QR_SCHEDULE_DAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const dayFormat = new Intl.DateTimeFormat('en-GB',{
  timeZone:'Asia/Baku', weekday:'short', hour:'2-digit', minute:'2-digit', hourCycle:'h23'
});
export const qrBakuSlot = (date = new Date()) => {
  const parts = Object.fromEntries(dayFormat.formatToParts(date).map(p=>[p.type,p.value]));
  return {day:QR_SCHEDULE_DAYS.indexOf(parts.weekday),minute:Number(parts.hour)*60+Number(parts.minute)};
};
const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const minuteOf = x => Number(x.slice(0,2))*60+Number(x.slice(3));
const object = x => x && typeof x==='object' && !Array.isArray(x);
export const MAX_QR_WINDOWS = 12;
export const emptyQrDisplaySchedule = () => ({categories:{},new_items:{},offer_items:{}});
export function cleanQrDisplayRule(raw,category=false) {
  if (!object(raw)) return null;
  const priority = Number.isInteger(raw.priority)&&raw.priority>=0&&raw.priority<=999 ? raw.priority : null;
  const windows = Array.isArray(raw.windows) ? raw.windows.slice(0,MAX_QR_WINDOWS).flatMap(w=>{
    if (!object(w) || typeof w.start!=='string' || typeof w.end!=='string' || !clock.test(w.start) || !clock.test(w.end) || w.start===w.end || !Array.isArray(w.days)) return [];
    const days = [...new Set(w.days.filter(d=>Number.isInteger(d)&&d>=0&&d<7))].sort((a,b)=>a-b);
    return days.length ? [{days,start:w.start,end:w.end}] : [];
  }) : [];
  const outside_position=category&&windows.length&&Number.isInteger(raw.outside_position)&&raw.outside_position>=1&&raw.outside_position<=500 ? raw.outside_position : null;
  return priority!==null||windows.length ? {priority,windows,...(outside_position===null?{}:{outside_position})} : null;
}
const safeKey=k=>k.length>0&&k.length<=180&&!['__proto__','prototype','constructor'].includes(k);
const cleanMap = (raw,category=false) => Object.fromEntries((object(raw)?Object.entries(raw):[]).slice(0,500).flatMap(([key,val])=>{
  const rule=cleanQrDisplayRule(val,category);
  return safeKey(key)&&rule?[[key,rule]]:[];
}));
export function cleanQrDisplaySchedule(raw) {
  const next = {categories:cleanMap(raw?.categories,true),new_items:cleanMap(raw?.new_items),offer_items:cleanMap(raw?.offer_items)};
  if (Array.isArray(raw?.category_order)) {
    const order=[...new Set(raw.category_order.slice(0,500).filter(k=>typeof k==='string'&&safeKey(k)))];
    if (order.length) next.category_order=order;
  }
  for (const key of ['new','special']) {
    const rule = cleanQrDisplayRule(raw?.[key]);
    if (rule) next[key]=rule;
  }
  return next;
}
export function updateQrDisplaySchedule(raw,scope,id,rule) {
  const next=cleanQrDisplaySchedule(raw);
  if (['categories','new_items','offer_items'].includes(scope)&&typeof id==='string'&&safeKey(id)) {
    if (rule) next[scope][id]=scope==='categories'
      ? {...rule,priority:next[scope][id]?.priority??null} // preserve legacy data, no longer used for placement
      : rule;
    else delete next[scope][id];
  } else if (['new','special'].includes(scope)) {
    if (rule) next[scope]=rule;
    else delete next[scope];
  }
  return cleanQrDisplaySchedule(next);
}
export function qrDisplayFormRule(raw,category=false) {
  const src=String(raw?.priority??'').trim();
  const priority=src===''?null:Number(src);
  if(src!==''&&(!/^\d{1,3}$/.test(src)||priority<0||priority>999)) return {error:'Приоритет должен быть целым числом от 0 до 999.'};
  const windows=raw?.windows??[];
  if(!Array.isArray(windows)||windows.length>MAX_QR_WINDOWS) return {error:'Можно указать не более 12 интервалов.'};
  if(windows.some(w=>!clock.test(w.start)||!clock.test(w.end)||w.start===w.end||!w.days?.length)) return {error:'В каждом интервале выбери хотя бы один день и укажи разное время начала и окончания.'};
  const outside=String(raw?.outside_position??'').trim();
  if(category&&windows.length&&outside!==''&&(!/^\d{1,3}$/.test(outside)||Number(outside)<1||Number(outside)>500))
    return {error:'Позиция вне расписания должна быть целым числом от 1 до 500.'};
  return {rule:cleanQrDisplayRule({priority,windows,outside_position:Number(outside)},category)};
}
export function qrRuleShows(rule,slot) {
  if (!rule?.windows?.length) return true;
  const prevDay=(slot.day+6)%7;
  return rule.windows.some(w=>{
    const start=minuteOf(w.start),end=minuteOf(w.end);
    return start<end
      ? w.days.includes(slot.day)&&slot.minute>=start&&slot.minute<end
      : w.days.includes(slot.day)&&slot.minute>=start || w.days.includes(prevDay)&&slot.minute<end;
  });
}
const own = (o,k) => o && Object.hasOwn(o,k) ? o[k] : undefined;
export function qrIsScheduledNovelty(product, tags, isNewProduct) {
  return Boolean(product.menuBuilderNew||isNewProduct(product)||(product.menuBuilderTags??tags?.[product.id])?.includes?.('new'));
}
export function qrCategoryPlacement(schedule,category,slot) {
  const rule=own(schedule.categories,category);
  if(!rule?.windows?.length) return 1; // usual order
  return qrRuleShows(rule,slot)?0:2; // promote inside; rank below usual outside
}
export function qrCategoryBaseOrder(categories,manual) {
  const available=new Set(categories);
  const result=[];
  for(const id of [...(manual??[]),...categories]) if(available.delete(id)) result.push(id);
  return result;
}
export function qrHasExplicitCategoryOrder(schedule) {
  return Boolean(schedule.category_order?.length||Object.values(schedule.categories??{}).some(rule=>rule.outside_position));
}
export function qrOrderCategories(categories,schedule,slot) {
  const baseline=qrCategoryBaseOrder(categories,schedule.category_order);
  const ranked=baseline.map(id=>({id,placement:qrCategoryPlacement(schedule,id,slot),outside:own(schedule.categories,id)?.outside_position}));
  const fixed=ranked.filter(x=>x.placement===2&&x.outside).sort((a,b)=>a.outside-b.outside);
  const free=ranked.filter(x=>!(x.placement===2&&x.outside)).sort((a,b)=>a.placement-b.placement);
  const result=Array(baseline.length).fill(null);
  const reserved=new Set(fixed.map(x=>Math.min(x.outside,result.length)-1));
  const overflow=[];
  for(const row of fixed){
    const i=Math.min(row.outside,result.length)-1;
    if(result[i]===null) result[i]=row.id;
    else overflow.push({row,i});
  }
  for(const {row,i} of overflow){
    let pos=result.findIndex((value,j)=>j>i&&!reserved.has(j)&&value===null);
    if(pos<0) pos=result.lastIndexOf(null);
    result[pos]=row.id;
  }
  let next=0;
  return result.map(id=>id??free[next++].id);
}
export function qrProductDisplay(schedule, product, novelty, slot) {
  const newItem = own(schedule.new_items,product.id);
  const newGroup=novelty?schedule.new:null;
  return {
    visible:qrRuleShows(newGroup,slot)&&qrRuleShows(newItem,slot),
    categoryPlacement:qrCategoryPlacement(schedule,product.category,slot),
    itemPriority:newItem?.priority??newGroup?.priority??Infinity,
  };
}
export function qrOfferDisplay(schedule,id,slot) {
  const item=own(schedule.offer_items,id);
  return {visible:qrRuleShows(schedule.special,slot)&&qrRuleShows(item,slot),priority:item?.priority??schedule.special?.priority??Infinity};
}
