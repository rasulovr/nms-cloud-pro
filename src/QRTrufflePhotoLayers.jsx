import React from 'react';
import './QRTrufflePhotoLayers.css';

const labels={ru:'Открыть слои бургера',az:'Burgerin qatlarını aç',en:'Open burger layers'};
const coffeeLabels={ru:'Открыть слои напитка',az:'İçkinin qatlarını aç',en:'Open drink layers'};
export default function QRTrufflePhotoLayers({language,coffee=false,disabled,onOpen}){
  const copy=coffee ? coffeeLabels : labels;
  return <button type="button" className="qr-truffle-layers-switch" aria-label={copy[language]||copy.en}
    aria-haspopup="dialog" disabled={disabled} onClick={event=>onOpen(event.currentTarget)}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <rect x="3.5" y="3.5" width="12.5" height="12.5" rx="2" />
      <path d="M8 18v.5a2 2 0 0 0 2 2h8.5a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2H18" />
    </svg>
  </button>;
}
