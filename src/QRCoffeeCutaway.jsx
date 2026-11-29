import React,{useId} from 'react';

const copy = {
  ru:{crema:'Крема',espresso:'Эспрессо',water:'Горячая вода',foam:'Молочная пенка',blend:'Молоко и эспрессо',art:'Пенка · латте-арт',syrup:'Карамельный сироп',milk:'Молоко',cream:'Сливки',raf:'Раф с карамелью'},
  az:{crema:'Krema',espresso:'Espresso',water:'İsti su',foam:'Süd köpüyü',blend:'Süd və espresso',art:'Köpük · latte art',syrup:'Karamel siropu',milk:'Süd',cream:'Qaymaq',raf:'Karamelli raf'},
  en:{crema:'Crema',espresso:'Espresso',water:'Hot water',foam:'Milk foam',blend:'Milk and espresso',art:'Foam · latte art',syrup:'Caramel syrup',milk:'Milk',cream:'Cream',raf:'Caramel raf'}
};
const anchors={
  espresso:[['crema',58],['espresso',67]],
  macchiato:[['foam',300],['espresso',368]],
  americano:[['water',48],['espresso',67]],
  cappuccino:[['foam',46],['milk',56],['espresso',67]],
  raf:[['art',42],['syrup',46],['milk',52],['cream',62],['espresso',70]],
  latte:[['foam',40],['milk',55],['espresso',70]],
};
export const qrCoffeeCutawayTitle=(drink,title,language)=>drink==='raf'?(copy[language]||copy.en).raf:title;

export default function QRCoffeeCutaway({image,drink,title,language}){
  const id=useId();
  const t=copy[language]||copy.en;
  const heading=qrCoffeeCutawayTitle(drink,title,language);
  const parts=anchors[drink]||[];
  const wide=drink==='raf'||drink==='latte';
  const small=drink==='macchiato';
  const end=small?260:drink==='latte'?280:drink==='americano'?302:wide?303:326;
  const outline={stroke:"#37231b",strokeWidth:2,paintOrder:"stroke",strokeLinejoin:"round"};
  return <svg className="qr-coffee-cutaway" width="610" height="590" viewBox="0 0 610 590" role="img" aria-labelledby={id+'-title '+id+'-desc'}>
    <title id={id+'-title'}>{heading}</title>
    <desc id={id+'-desc'}>{parts.map(([k])=>t[k]).join(', ')}</desc>
    <image x={small?0:-70} y={small?-35:0} width={small?610:680} height={small?640:590} href={image} preserveAspectRatio="xMidYMid slice"/>
    {parts.map(([key,anchor],index)=>{
      const y=small?anchor:wide?anchor*5.9:anchor*7.13-61;
      const labelY=small?268+index*76:parts.length>3?208+index*54:254+index*62;
      return <g key={key}>
        <path d={`M${end} ${y} H${small?305:370} L407 ${labelY} H419`} fill="none" stroke="#fff4e3" strokeOpacity=".78" strokeWidth="1.4"/>
        <circle cx={end} cy={y} r="3.3" fill="#fff4e3" stroke="#37231b" strokeWidth=".8"/>
        <text x="426" y={labelY+5} fill="#fff4e3" fontFamily="system-ui,sans-serif" fontSize="15" fontWeight="500" {...outline}>{t[key]}</text>
      </g>;
    })}
  </svg>;
}
