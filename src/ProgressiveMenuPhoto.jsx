import React, {forwardRef, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {qrPhotoVariants} from './qrPhotoVariants.mjs';

const completed = new Set();
const pending = new Map();
const catalogQueue = new Map();
let catalogUpgrades = 0;

function finishImage(url, priority) {
  if (completed.has(url)) return Promise.resolve(url);
  if (pending.has(url)) return pending.get(url);
  const promise = new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.fetchPriority = priority;
    const clear = () => {
      clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
    };
    const fail = () => { clear(); reject(new Error('QR photo unavailable')); };
    const timer = setTimeout(fail, 18000);
    image.onerror = fail;
    image.onload = async () => {
      try {
        if (image.decode) await image.decode();
        if (!image.naturalWidth) { fail(); return; }
        clear();
        completed.add(url);
        if (completed.size > 128) completed.delete(completed.values().next().value);
        resolve(url);
      } catch { fail(); }
    };
    image.src = url;
  }).finally(() => pending.delete(url));
  pending.set(url, promise);
  return promise;
}

export async function prepareMenuHeroPhoto(source) {
  const variants = qrPhotoVariants(source);
  for (const url of variants ? [variants.medium, variants.high, variants.full] : [source]) {
    try { return await finishImage(url, 'high'); } catch { /* keep existing header */ }
  }
  return null;
}

function pumpCatalogUpgrades() {
  while (catalogUpgrades < 2 && catalogQueue.size) {
    const [id, work] = catalogQueue.entries().next().value;
    catalogQueue.delete(id);
    catalogUpgrades++;
    work().finally(() => {
      catalogUpgrades--;
      pumpCatalogUpgrades();
    });
  }
}

function connectionIsConstrained() {
  const net = navigator.connection;
  return net?.saveData || /^(slow-2g|2g)$/.test(net?.effectiveType ?? '');
}

export const ProgressiveMenuPhoto = forwardRef(function ProgressiveMenuPhoto(
  {src, mode = 'catalog', seed, backdrop = false, loading, onError, ...props}, forwardedRef,
) {
  const node = useRef(null);
  const variants = qrPhotoVariants(src, mode === 'compact');
  const {medium, high, full} = variants ?? {};
  const enabled = Boolean(variants);
  const [view, show] = useState(null);
  const ready = view?.source === src ? view : null;
  const readyUrl = ready?.url;
  const attach = React.useCallback(el => {
    node.current = el;
    if (typeof forwardedRef === 'function') forwardedRef(el);
    else if (forwardedRef) forwardedRef.current = el;
  }, [forwardedRef]);

  useLayoutEffect(() => {
    const parent = node.current?.parentElement;
    if (!enabled || !backdrop || !parent || !readyUrl) return;
    parent.style.setProperty('--photo', 'url(' + JSON.stringify(readyUrl) + ')');
    return () => parent.style.removeProperty('--photo');
  }, [enabled, backdrop, readyUrl]);

  useEffect(() => {
    if (!enabled || !node.current) return;
    const el = node.current;
    let active = true;
    let visible = false;
    let started = false;
    let queued = false;
    let light = false;
    let displayed = -1;
    let nearbyObserver;
    let visibleObserver;
    let upgradeTimer;
    const job = {};
    const paint = (url, rank) => {
      if (!active || rank <= displayed) return;
      displayed = rank;
      show({source: src, url, rank});
    };
    const finish = async (url, rank, priority) => {
      try { await finishImage(url, priority); paint(url, rank); return true; }
      catch { return false; }
    };
    const boost = async () => {
      if (active && visible && !document.hidden && !connectionIsConstrained()) {
        await finish(high, 1, 'low');
      }
    };
    const scheduleBoost = () => {
      if (!active || !visible || !light || queued || mode !== 'catalog' ||
          document.hidden || connectionIsConstrained()) return;
      queued = true;
      upgradeTimer = setTimeout(() => {
        catalogQueue.set(job, boost);
        pumpCatalogUpgrades();
      }, 220);
    };
    const start = async () => {
      if (started) return;
      started = true;
      const detail = mode === 'detail' || mode === 'fullscreen';
      const known = completed.has(full) ? [full, 2] :
        completed.has(high) ? [high, 1] :
        completed.has(medium) ? [medium, 0] : null;
      if (known && (mode !== 'compact' || known[1] === 0)) paint(...known);
      if (seed && [medium, high, full].includes(seed)) {
        paint(seed, seed === full ? 2 : seed === high ? 1 : 0);
      }
      if (displayed >= 2) return;
      const priority = detail || mode === 'hero' ? 'high' : 'auto';
      light = displayed >= 0 || await finish(medium, 0, priority);
      if (!active) return;
      if (detail || mode === 'hero' || !light) {
        const sharp = displayed >= 1 || await finish(high, 1, detail ? 'high' : 'auto');
        if (!active) return;
        if (detail || (!light && !sharp)) {
          const original = await finish(full, 2, detail ? 'high' : 'auto');
          if (active && !original && !sharp && !light) show({source: src, url: full, failed: true});
        }
      } else scheduleBoost();
    };
    if ((mode === 'catalog' || mode === 'compact') && 'IntersectionObserver' in window) {
      nearbyObserver = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) { nearbyObserver.disconnect(); void start(); }
      }, {rootMargin: '260px 0px'});
      nearbyObserver.observe(el);
      if (mode === 'catalog') {
        visibleObserver = new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          if (visible) scheduleBoost();
          else {
            clearTimeout(upgradeTimer);
            if (catalogQueue.delete(job) || displayed === 0) queued = false;
          }
        }, {threshold: 0.05});
        visibleObserver.observe(el);
      }
    } else { visible = true; void start(); }
    return () => {
      active = false;
      nearbyObserver?.disconnect();
      visibleObserver?.disconnect();
      clearTimeout(upgradeTimer);
      catalogQueue.delete(job);
    };
  }, [src, enabled, medium, high, full, mode, seed]);

  return <img {...props} ref={attach}
    src={enabled ? readyUrl : src}
    style={enabled && !readyUrl ? {...props.style, visibility: 'hidden'} : props.style}
    loading={enabled ? undefined : loading} decoding="async"
    onError={!enabled || ready?.failed ? onError : undefined}
    data-qr-photo-tier={enabled && ready && !ready.failed ? ['medium', 'high', 'full'][ready.rank] : undefined}
  />;
});
