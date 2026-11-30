import React,{useEffect,useState} from 'react';
import { Eye, Play } from 'lucide-react';
import {qrBuilderImage,qrBuilderOffer,qrBuilderLocalize} from './qrMenuBuilder.mjs';
import {localizeBC4} from './bc4MenuProjection.mjs';
import {localizeProduct} from './qrMenuTranslations';
import QROpeningOffer from './QROpeningOffer';

const previewTexts=values=>Object.fromEntries(Object.entries(values||{}).map(([lang,value])=>[lang,String(value||'').trim()]));

export default function QROpeningOfferPreview({settings,product}){
  const [language,setLanguage]=useState('ru');
  const [phase,setPhase]=useState('ready');
  const [revision,setRevision]=useState(0);
  const seconds=settings.seconds;
  const photo=settings.image;
  const localized=product&&qrBuilderLocalize(product,product.bc4Projected?localizeBC4(product,language):localizeProduct(product,language),language);
  const offer=(!photo||qrBuilderImage(photo))&&localized&&qrBuilderOffer([localized],{offer:{...settings,enabled:true,image:photo,titles:previewTexts(settings.titles),descriptions:previewTexts(settings.descriptions)}},[],language);
  const duration=offer?.duration;
  useEffect(()=>{setPhase('ready');},[settings,product,language]);
  useEffect(()=>{
    if(phase==='playing'){
      const timer=window.setTimeout(()=>setPhase('closing'),duration);
      return ()=>window.clearTimeout(timer);
    }
    if(phase==='closing'){
      const timer=window.setTimeout(()=>setPhase('closed'),520);
      return ()=>window.clearTimeout(timer);
    }
  },[phase,duration,revision]);
  const play=()=>{
    setRevision(r=>r+1);
    setPhase('playing');
  };
  return <section className="qb-offer-preview" aria-label="Предпросмотр заставки">
    <div className="qb-offer-preview-heading"><Eye size={17} aria-hidden="true"/><h4>Предпросмотр заставки</h4></div>
    <p>Изменения видны сразу, без сохранения и публикации.</p>
    <div className="qb-offer-preview-options">
      <div role="group" aria-label="Язык предпросмотра">{['ru','az','en'].map(l=><button type="button" key={l} aria-pressed={l===language} className="small" onClick={()=>setLanguage(l)}>{l.toUpperCase()}</button>)}</div>
      <button type="button" className="small qb-offer-preview-play" disabled={!offer} onClick={play} title="Воспроизвести с выбранной длительностью"><Play size={13} aria-hidden="true"/> Проверить таймер</button>
    </div>
    <div className="qb-offer-preview-stage">
      {offer&&phase!=='closed'
        ? <QROpeningOffer key={revision} offer={offer} language={language} closing={phase==='closing'} onClose={()=>setPhase('closing')}/>
        : <p className="qb-offer-preview-empty">{phase==='closed'&&offer?'Заставка закрыта. Гость увидит меню.':photo&&!qrBuilderImage(photo)?'Проверь адрес фотографии.':'Выбери блюдо с фотографией или укажи для него отдельное фото.'}</p>}
    </div>
    <p>{!settings.enabled?'Показ гостям выключен. ':''}{offer?`Время показа: ${duration/1000} сек.`:seconds?'':'Укажи время показа.'}</p>
  </section>;
}
