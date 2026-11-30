export const twoDigits = value => String(value).padStart(2,'0');
export function daysInWheelMonth(year,month){
  return month===2 ? (year%4===0&&(year%100!==0||year%400===0)?29:28) : [4,6,9,11].includes(month)?30:31;
}
export function isWheelDate(value){
  const parts=/^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.exec(value??'');
  return Boolean(parts&&Number(parts[1])>0&&Number(parts[3])<=daysInWheelMonth(Number(parts[1]),Number(parts[2])));
}
export const isWheelTime = value => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value??'');
export function dateWithWheelParts(year,month,day){
  return `${String(year).padStart(4,'0')}-${twoDigits(month)}-${twoDigits(Math.min(day,daysInWheelMonth(year,month)))}`;
}
const baku = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Baku',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export function currentWheelValues(now=new Date()){
  const {year,month,day,hour,minute}=Object.fromEntries(baku.formatToParts(now).map(p=>[p.type,p.value]));
  return {date:`${year}-${month}-${day}`,time:`${hour}:${minute}`};
}
