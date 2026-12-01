import React,{useEffect,useState} from 'react';
import {supabase} from './supabase';
import RmsLoading from './RmsLoading.jsx';

const menuId=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const messages={
  ru:['Загрузка меню…','Меню пока не опубликовано или недоступно.','Меню временно недоступно.'],
  az:['Menyu yüklənir…','Menyu dərc edilməyib və ya əlçatan deyil.','Menyu müvəqqəti əlçatan deyil.'],
  en:['Loading the menu…','This menu is not published or is unavailable.','The menu is temporarily unavailable.']
};

// The source only provides data. The BC5 guest screen generates all markup and behaviour.
export default function ExtraMenuSource({id,draft,language='ru',children}){
  const [state,setState]=useState({loading:true});
  useEffect(()=>{
    if(draft)return;
    if(!menuId.test(id)){setState({unavailable:true});return;}
    let active=true;
    const request=new AbortController();
    const timer=window.setTimeout(()=>request.abort(),12000);
    setState({loading:true});
    async function read(){
      try{
        const {data,error}=await supabase.rpc('rms_extra_qr_published',{p_branch:id}).abortSignal(request.signal).maybeSingle();
        if(active)setState(error?{failed:true}:{data});
      }catch{if(active)setState({failed:true});}
      finally{window.clearTimeout(timer);}
    }
    void read();
    return()=>{active=false;window.clearTimeout(timer);request.abort();};
  },[id,Boolean(draft)]);
  const menu=draft||state.data;
  if(menu)return children(menu);
  const t=messages[language]||messages.ru;
  return <main className="app-shell"><section className="narrow content">
    {state.loading?<RmsLoading label={t[0]}/>:<p role="status">{state.failed?t[2]:t[1]}</p>}
  </section></main>;
}
