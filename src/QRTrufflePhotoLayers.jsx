import React, {useEffect,useRef,useState} from 'react';
import {prepareMenuHeroPhoto} from './ProgressiveMenuPhoto';
import {truffleLayersAsset} from './qrTrufflePhotoLayers.mjs';
import './QRTrufflePhotoLayers.css';

const labels={ru:'Слои бургера',az:'Burgerin qatları',en:'Burger layers'};
export default function QRTrufflePhotoLayers({language,disabled}){
  const intent=useRef(0);
  const [status,setStatus]=useState('original');
  const [decoded,setDecoded]=useState('');
  useEffect(()=>()=>{intent.current++;},[]);
  async function toggle(){
    const step=++intent.current;
    if(status!=='original'){setStatus('original');return;}
    if(decoded){setStatus('layers');return;}
    setStatus('loading');
    const url=await prepareMenuHeroPhoto(truffleLayersAsset);
    if(intent.current!==step)return;
    if(url)setDecoded(url);
    setStatus(url?'layers':'original');
  }
  const active=status==='layers';
  return <>
    <div className="qr-truffle-layers-preview" aria-hidden="true" data-active={active}>
      {decoded&&<img src={decoded} alt="" draggable={false} />}
    </div>
    <button type="button" className="qr-truffle-layers-switch" aria-label={labels[language]||labels.en}
      aria-pressed={active} aria-busy={status==='loading'||undefined} disabled={disabled} onClick={toggle}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <rect x="3.5" y="3.5" width="12.5" height="12.5" rx="2" />
        <path d="M8 18v.5a2 2 0 0 0 2 2h8.5a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2H18" />
      </svg>
    </button>
  </>;
}
