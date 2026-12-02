import React,{useEffect,useState} from 'react';
import {supabase} from './supabase';
import {qrExtraInfo,qrInfoUrl} from './qrExtraInfo.mjs';
import './QRExtraGuest.css';

const strings={
  ru:{address:'Адрес',phone:'Телефон',about:'О заведении',website:'Сайт',rating:'Оценить блюдо',rated:'Твоя оценка сохранена',wait:'Загрузка оценок…',failed:'Не удалось загрузить или сохранить оценку',retry:'Попробовать снова',empty:'Пока нет оценок',preview:'В предпросмотре оценки не сохраняются',score:n=>'Оценка '+n+' из 5'},
  az:{address:'Ünvan',phone:'Telefon',about:'Məkan haqqında',website:'Vebsayt',rating:'Yeməyi qiymətləndir',rated:'Qiymətin yadda saxlanıldı',wait:'Qiymətlər yüklənir…',failed:'Qiyməti yükləmək və ya saxlamaq mümkün olmadı',retry:'Yenidən cəhd et',empty:'Hələ qiymət yoxdur',preview:'Önizləmədə qiymətlər yadda saxlanmır',score:n=>'Qiymət: '+n+' / 5'},
  en:{address:'Address',phone:'Phone',about:'About',website:'Website',rating:'Rate this dish',rated:'Your rating is saved',wait:'Loading ratings…',failed:'Could not load or save the rating',retry:'Try again',empty:'No ratings yet',preview:'Ratings are not saved in preview',score:n=>'Rate '+n+' out of 5'},
};

export function QRExtraGuestInfo({name,info,language,t,WifiQr}){
  const v=qrExtraInfo(info),copy=strings[language]||strings.en;
  const socials=['instagram','facebook','tiktok','website'].map(key=>[key,qrInfoUrl(key,v[key])]).filter(([,url])=>url);
  const dial=v.phone.replace(/[^\d+]/g,'');
  return <>
    <article><span>◎</span><div><b>{t.branch}</b><p>{name}</p></div></article>
    {v.about&&<article><span>ⓘ</span><div><b>{copy.about}</b><p className="qr-extra-line-text">{v.about}</p></div></article>}
    {v.working_hours&&<article><span>◷</span><div><b>{t.hours}</b><p className="qr-extra-line-text">{v.working_hours}</p></div></article>}
    {v.address&&<article><span>⌖</span><div><b>{copy.address}</b><p>{v.address}</p></div></article>}
    {v.phone&&<article><span>☎</span><div><b>{copy.phone}</b><p>{/^\+?\d{4,16}$/.test(dial)?<a href={'tel:'+dial}>{v.phone}</a>:v.phone}</p></div></article>}
    {v.wifi_name&&<article className="wifi-info-card"><span>⌁</span><div><b>{t.wifi}</b><div className="wifi-details">
      <div className="wifi-credentials"><p><small>SSID</small><strong>{v.wifi_name}</strong></p>
        {v.wifi_password&&<p><small>{t.password}</small><strong>{v.wifi_password}</strong></p>}</div>
      <WifiQr ssid={v.wifi_name} password={v.wifi_password} language={language}/>
    </div></div></article>}
    {socials.length>0&&<article><span>◌</span><div><b>{t.social}</b><p className="qr-extra-socials">{socials.map(([key,url])=><a key={key} href={url} target="_blank" rel="noopener noreferrer">{({instagram:'Instagram',facebook:'Facebook',tiktok:'TikTok',website:copy.website})[key]}</a>)}</p></div></article>}
  </>;
}

let volatileVoter;
function ratingVoter(){
  const key='rms-qr-rating-v1', format=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  try {
    const saved=localStorage.getItem(key);
    if(saved&&format.test(saved))return saved;
    const next=volatileVoter||(volatileVoter=crypto.randomUUID());
    localStorage.setItem(key,next);
    return next;
  } catch {return volatileVoter||(volatileVoter=crypto.randomUUID());}
}
export function QRDishScore({value,language}){
  if(!value?.votes||!Number.isFinite(Number(value.average_score)))return null;
  const score=new Intl.NumberFormat(language,{minimumFractionDigits:1,maximumFractionDigits:1}).format(Number(value.average_score));
  const description={ru:`Оценка ${score} из 5 · голосов: ${value.votes}`,az:`Qiymət: ${score} / 5 · səslər: ${value.votes}`,en:`Rated ${score} out of 5 · votes: ${value.votes}`}[language];
  return <span className="qr-dish-score" role="img" aria-label={description} title={description}><span aria-hidden="true">★</span> {score}<small aria-hidden="true">/5</small></span>;
}
export function useQRDishScores(scope,enabled){
  const [value,setValue]=useState({scope:null,items:new Map()});
  useEffect(()=>{
    if(!enabled||!scope)return;
    let active=true;
    const req=new AbortController();
    const timer=setTimeout(()=>req.abort(),7000);
    (async()=>{try{
      const {data,error}=await supabase.rpc('rms_qr_rating_summaries',{p_scope:scope}).abortSignal(req.signal);
      if(active&&!error&&Array.isArray(data))setValue(old=>({scope,items:new Map([...data.map(row=>[String(row.item_id),row]),...(old.scope===scope?old.items:[])])}));
    }catch{}finally{clearTimeout(timer);}})();
    return()=>{active=false;req.abort();clearTimeout(timer);};
  },[scope,enabled]);
  function update(id,row){
    if(row?.votes)setValue(old=>({scope,items:new Map([...(old.scope===scope?old.items:[]),[String(id),row]])}));
  }
  return [enabled&&value.scope===scope?value.items:null,update];
}
export function QRExtraDishRating({menuId,productId,language,preview,native=false,onVote}){
  const t=strings[language]||strings.en;
  const [result,setResult]=useState(null),[busy,setBusy]=useState(!preview),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
  const requestRef=React.useRef(null);
  const submitting=React.useRef(false);
  const rate=(score,signal)=>supabase.rpc(native?'rms_branch_qr_rating':'rms_extra_qr_rating',{
    [native?'p_branch':'p_menu']:menuId,p_item:String(productId),p_voter:ratingVoter(),p_score:score
  }).abortSignal(signal).maybeSingle();
  useEffect(()=>{
    if(preview)return;
    const req=new AbortController();
    requestRef.current=req;
    setBusy(true);setError(false);
    const timeout=setTimeout(()=>req.abort(),10000);
    (async()=>{
      try {
        const {data,error:failure}=await rate(null,req.signal);
        if(failure||!data)throw failure||new Error('unavailable');
        if(requestRef.current===req)setResult(data);
      }catch{if(requestRef.current===req)setError(true);}
      finally{clearTimeout(timeout);if(requestRef.current===req)setBusy(false);}
    })();
    return()=>{requestRef.current=null;req.abort();clearTimeout(timeout);};
  },[menuId,productId,preview,native,attempt]);
  async function vote(score){
    if(preview||busy||!result||result.my_score||submitting.current)return;
    const req=requestRef.current;
    if(!req)return;
    submitting.current=true;
    const voteRequest=new AbortController();
    const timer=setTimeout(()=>voteRequest.abort(),10000);
    setBusy(true);setError(false);
    try{
      const {data,error:failure}=await rate(score,voteRequest.signal);
      if(failure||!data)throw failure||new Error('unavailable');
      if(requestRef.current===req){setResult(data);onVote?.(productId,data);}
    }catch{if(requestRef.current===req)setError(true);}
    finally{clearTimeout(timer);submitting.current=false;if(requestRef.current===req)setBusy(false);}
  }
  const selected=result?.my_score||0;
  return <section className="qr-dish-rating" aria-label={t.rating} aria-busy={busy}>
    <b>{selected?t.rated:t.rating}</b>
    <div className="qr-dish-rating-stars">{[1,2,3,4,5].map(score=><button type="button" key={score} disabled={preview||busy||!result||Boolean(selected)}
      aria-label={t.score(score)} aria-pressed={selected===score} data-filled={selected>=score} onClick={()=>void vote(score)}>{selected>=score?'★':'☆'}</button>)}</div>
    <small role="status">{preview?t.preview:error?t.failed:busy?t.wait:result?.votes?
      new Intl.NumberFormat(language,{minimumFractionDigits:1,maximumFractionDigits:1}).format(Number(result.average_score))+' / 5 · '+result.votes:t.empty}</small>
    {error&&!result&&<button type="button" className="qr-dish-rating-retry" onClick={()=>setAttempt(n=>n+1)}>{t.retry}</button>}
  </section>;
}
