import React from 'react';
import {ProgressiveMenuPhoto} from './ProgressiveMenuPhoto';
import {useRecoveredImageFallback} from './recoveredMenuImages';
import './QROpeningOffer.css';

const closeText={
  ru:['Закрыть предложение дня','Нажмите, чтобы закрыть'],
  az:['Günün təklifini bağla','Bağlamaq üçün toxunun'],
  en:["Close today's offer",'Tap to close'],
};
export default function QROpeningOffer({offer,language,closing=false,onClose}){
  const [label,hint]=closeText[language]||closeText.en;
  return <button type="button" className={`qr-day-offer-overlay${closing?' is-closing':''}`} onClick={onClose} aria-label={label}>
    {offer.product.image&&<ProgressiveMenuPhoto mode="hero" src={offer.product.image} alt="" referrerPolicy="no-referrer" onError={useRecoveredImageFallback}/>}
    <span className="qr-day-offer-shade" aria-hidden="true"/>
    <span className="qr-day-offer-content">
      <small>{offer.eyebrow}</small>
      <strong>{offer.product.name}</strong>
      <em>{offer.description}</em>
      <span>{hint}</span>
    </span>
  </button>;
}
