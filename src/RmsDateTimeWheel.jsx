import React,{useEffect,useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {CalendarDays,Clock3} from 'lucide-react';
import {Wheel,monthNames} from './MonthYearPicker.jsx';
import {currentWheelValues,dateWithWheelParts,daysInWheelMonth,isWheelDate,isWheelTime,twoDigits} from './rmsDateTimeWheel.mjs';
import './rms-date-time-wheel.css';

const copy={
  ru:{date:'Дата',time:'Время',hour:'Часы',minute:'Минуты',day:'День',month:'Месяц',year:'Год',clear:'Очистить',cancel:'Отмена',done:'Готово',none:'Не выбрано',dateHint:'дд/мм/гггг',timeHint:'чч:мм'},
  az:{date:'Tarix',time:'Vaxt',hour:'Saat',minute:'Dəqiqə',day:'Gün',month:'Ay',year:'İl',clear:'Təmizlə',cancel:'Ləğv et',done:'Hazır',none:'Seçilməyib',dateHint:'gg/aa/iiii',timeHint:'ss:dd'}
};
const entries=(from,to,label=twoDigits)=>Array.from({length:to-from+1},(_,i)=>({value:label(from+i),label:label(from+i)}));
const hours=entries(0,23),minutes=entries(0,59);

export default function RmsDateTimeWheel({kind='date',value,onChange,label,dialogTitle,lang='ru',disabled=false,clearable=true,compact=false,emptyLabel,minYear=1900,maxYear=2100}){
  const w=copy[lang==='az'?'az':'ru'];
  const isTime=kind==='time',valid=isTime?isWheelTime:isWheelDate,selected=valid(value);
  const [open,setOpen]=useState(false);
  const [draft,setDraft]=useState('');
  const trigger=useRef(null),dialog=useRef(null),left=useRef(null),middle=useRef(null),right=useRef(null);
  const id=useId(), name=label||w[kind], Icon=isTime?Clock3:CalendarDays;
  const close=()=>{setOpen(false);trigger.current?.focus();};
  const apply=next=>{close();onChange(next);};
  useEffect(()=>{setOpen(false);},[value,disabled]);
  useEffect(()=>{
    if(!open)return;
    dialog.current?.querySelector('[role="listbox"]')?.focus();
    const before=document.body.style.overflow;
    document.body.style.overflow='hidden';
    return()=>{document.body.style.overflow=before;};
  },[open]);
  const start=()=>{
    const initial=selected?value:currentWheelValues()[isTime?'time':'date'];
    setDraft(initial);setOpen(true);
  };
  const [yr,mo,dy]=isTime?[]:draft.split('-').map(Number);
  const [hh,mm]=isTime?draft.split(':'):[];
  const shown=selected?(isTime?value:value.split('-').reverse().join('/')):emptyLabel|| (isTime?w.timeHint:w.dateHint);
  const years=open&&!isTime?entries(Math.min(minYear,yr),Math.max(maxYear,yr),n=>String(n).padStart(4,'0')):[];
  const months=monthNames[lang==='az'?'az':'ru'].map((name,i)=>({value:twoDigits(i+1),label:name}));
  const done=()=>{
    if(isTime){apply(left.current.value()+':'+middle.current.value());return;}
    apply(dateWithWheelParts(Number(right.current.value()),Number(middle.current.value()),Number(left.current.value())));
  };
  return <>
    <button type="button" className={compact?'date-dmy-picker-btn':'rms-month-trigger rms-date-time-trigger'} ref={trigger}
      aria-label={compact?name:`${name}: ${selected?shown:w.none}`} title={compact?name:undefined}
      disabled={disabled} aria-haspopup="dialog" aria-expanded={open} onClick={start}>
      {compact?<Icon size={17} aria-hidden="true"/>:<><span>{shown}</span><Icon size={16} aria-hidden="true"/></>}
    </button>
    {open&&createPortal(<div className="rms-month-overlay" onClick={e=>{e.stopPropagation();if(e.target===e.currentTarget)close();}}>
      <div className="rms-month-dialog rms-date-time-dialog" role="dialog" aria-modal="true" aria-labelledby={id} ref={dialog} onKeyDown={e=>{
        e.stopPropagation();
        if(e.key==='Escape'){e.preventDefault();close();}
        if(e.key==='Tab'){
          const nodes=[...dialog.current.querySelectorAll('button:not(:disabled),[tabindex="0"]')],first=nodes[0],last=nodes.at(-1);
          if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}
          else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
        }
      }}>
        <header><strong id={id}>{dialogTitle||name}</strong><button type="button" aria-label={w.cancel} onClick={close}>×</button></header>
        <div className="rms-date-time-head" data-kind={isTime?'time':'date'} aria-hidden="true">{(isTime?[w.hour,w.minute]:[w.day,w.month,w.year]).map(t=><span key={t}>{t}</span>)}</div>
        <div className="rms-month-columns rms-date-time-columns" data-kind={isTime?'time':'date'}>
          {isTime?<><Wheel ref={left} items={hours} value={hh} label={w.hour} onChange={h=>setDraft(old=>h+old.slice(2))}/><Wheel ref={middle} items={minutes} value={mm} label={w.minute} onChange={m=>setDraft(old=>old.slice(0,3)+m)}/></>:
            <><Wheel ref={left} items={entries(1,daysInWheelMonth(yr,mo))} value={twoDigits(dy)} label={w.day} onChange={day=>setDraft(old=>dateWithWheelParts(Number(old.slice(0,4)),Number(old.slice(5,7)),Number(day)))}/>
            <Wheel ref={middle} items={months} value={twoDigits(mo)} label={w.month} onChange={month=>setDraft(old=>dateWithWheelParts(Number(old.slice(0,4)),Number(month),Number(old.slice(8))))}/>
            <Wheel ref={right} items={years} value={String(yr).padStart(4,'0')} label={w.year} onChange={year=>setDraft(old=>dateWithWheelParts(Number(year),Number(old.slice(5,7)),Number(old.slice(8))))}/></>}
        </div>
        <footer>{clearable?<button type="button" onClick={()=>apply('')}>{w.clear}</button>:<button type="button" onClick={close}>{w.cancel}</button>}<button type="button" className="rms-month-done" onClick={done}>{w.done}</button></footer>
      </div>
    </div>,document.body)}
  </>;
}
