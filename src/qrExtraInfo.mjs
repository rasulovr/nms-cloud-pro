export const qrFeedbackBranches = Object.freeze(['BC2','BC4','BC5']);
export const qrExtraInfoLimits = Object.freeze({
  about:600, working_hours:200, address:240, phone:40,
  wifi_name:64, wifi_password:64, instagram:300, facebook:300, tiktok:300, website:300
});
export function qrExtraInfo(value) {
  return Object.fromEntries(Object.entries(qrExtraInfoLimits).map(([key,limit])=>[
    key,typeof value?.[key]==='string'?value[key].trim().slice(0,limit):''
  ]));
}
const socials={instagram:'instagram.com',facebook:'facebook.com',tiktok:'tiktok.com'};
export function qrInfoUrl(kind,value) {
  const raw=value?.trim();
  if(!raw)return '';
  try {
    const host=socials[kind];
    let candidate=raw;
    if(host&&/^@?[a-z0-9_.-]+$/i.test(raw)&&!raw.toLowerCase().endsWith(host)){
      const handle=raw.replace(/^@/,'');
      candidate='https://www.'+host+'/'+(kind==='tiktok'?'@':'')+handle;
    } else if(!/^[a-z][a-z0-9+.-]*:/i.test(raw)) {
      if(!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:[/:?#]|$)/i.test(raw))return '';
      candidate='https://'+raw;
    }
    const url=new URL(candidate);
    if(url.protocol!=='https:'||url.username||url.password||!url.hostname.includes('.'))return '';
    if(host&&url.hostname!==host&&!url.hostname.endsWith('.'+host))return '';
    return url.href;
  } catch {return '';}
}
export const qrWifiEscape=s=>String(s).replace(/[\\;,:"]/g,char=>'\\'+char);
