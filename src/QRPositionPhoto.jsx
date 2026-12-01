import RmsLoading from './RmsLoading.jsx'
import React, {useEffect, useRef, useState} from 'react';
import {supabase} from './supabase';
import {qrPhotoVariants} from './qrPhotoVariants.mjs';
import {qrPositionImageBucket,qrPositionOriginal,qrPositionUploadType} from './qrPositionPhoto.mjs';
import './QRPositionPhoto.css';

export default function QRPositionPhoto({source, name, onUpload, onBusy, disabled = false}) {
  const item = qrPositionOriginal(source,name);
  const preview = item && (qrPhotoVariants(item.url)?.medium || item.url);
  const live = useRef(true);
  const uploadActive = useRef(false);
  const [error,setError]=useState('');
  const [uploading,setUploading]=useState(false);

  useEffect(()=>{
    live.current=true;
    return ()=>{
      live.current=false;
      if(uploadActive.current) onBusy?.(false);
    };
  },[onBusy]);

  async function upload(file) {
    if(!file || uploadActive.current || disabled) return;
    setError('');
    const check=qrPositionUploadType(file);
    if(check.error){setError(check.error);return;}
    const path='qr-positions/'+crypto.randomUUID()+'.'+check.ext;
    uploadActive.current=true;
    setUploading(true);onBusy?.(true);
    try{
      const bucket=supabase.storage.from(qrPositionImageBucket);
      const {error:uploadError}=await bucket.upload(path,file,{upsert:false,contentType:check.mime,cacheControl:'31536000'});
      if(uploadError) throw uploadError;
      const next=qrPositionOriginal(bucket.getPublicUrl(path).data?.publicUrl);
      if(!next?.storage) throw new Error('Не получен адрес фото RMS Pro.');
      if(live.current) onUpload(next.url);
    }catch(e){
      if(live.current) setError('Не удалось сохранить фото в RMS Pro. '+(e?.message||'Попробуйте ещё раз.'));
    }finally{
      uploadActive.current=false;
      if(live.current){setUploading(false);onBusy?.(false);}
    }
  }
  return <div className="qr-position-photo">
    <div className="qr-position-photo-preview">
      {item ? <img key={item.url} src={preview} alt={name?'Фото: '+name:'Фото позиции'} decoding="async"
        onError={e=>{if(e.currentTarget.dataset.fallback)return;e.currentTarget.dataset.fallback='1';e.currentTarget.src=item.url;}} />
        : <span>{source?'Нет подтверждённой копии в RMS Pro':'Фото не добавлено'}</span>}
    </div>
    <div className="qr-position-photo-actions">
      {item && <a className="qr-position-photo-download" href={item.href} download={item.filename}>Скачать оригинал</a>}
      <label>Загрузить фото <input type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" disabled={disabled||uploading}
        onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';void upload(file);}}/></label>
      {uploading&&<RmsLoading compact label="Сохранение фото…"/>}
      {error&&<small role="alert">{error}</small>}
    </div>
  </div>;
}
