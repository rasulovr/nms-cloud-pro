import React from 'react';
import './RmsLoading.css';

export function RmsLoadingGlyph({ legacy = false } = {}) {
  return <span className={legacy ? 'rms-loading__orbit rms-profitability-spinner' : 'rms-loading__orbit'} aria-hidden="true">
    <svg viewBox="0 0 64 64" fill="none" focusable="false">
      <circle cx="32" cy="32" r="25" className="rms-loading__track" strokeWidth="4"/>
      <circle cx="32" cy="32" r="25" pathLength="100" className="rms-loading__arc rms-loading__arc--outer" strokeWidth="4" strokeLinecap="round"/>
      <circle cx="32" cy="32" r="15" className="rms-loading__track" strokeWidth="3"/>
      <circle cx="32" cy="32" r="15" pathLength="100" className="rms-loading__arc rms-loading__arc--inner" strokeWidth="3.5" strokeLinecap="round"/>
    </svg>
  </span>;
}

export default function RmsLoading({label='Загрузка данных', compact=false, iconOnly=false, legacy=false}={}) {
  return <span className={'rms-loading'+(compact?' rms-loading--compact':'')} role="status" aria-label={label}>
    <RmsLoadingGlyph legacy={legacy}/>
    {!iconOnly&&<span className="rms-loading__label" >{label}</span>}
  </span>;
}
