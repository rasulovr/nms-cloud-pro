import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Printer, Download, ExternalLink } from 'lucide-react'
import './QRMenuCodePrint.css'

export const QR_CODE_LABEL = { ru: 'QR-код', az: 'QR kod', en: 'QR code' }
const labels = {
  ru: ['Филиал', 'Стол', 'Общее меню', 'Печать', 'Скачать SVG', 'Открыть меню', 'Наведите камеру, чтобы открыть меню', 'Нет доступных филиалов', 'Не удалось создать QR-код. Обновите страницу.', 'Эта ссылка открывает тестовый кабинет. Она не предназначена для гостей.'],
  az: ['Filial', 'Masa', 'Ümumi menyu', 'Çap et', 'SVG yüklə', 'Menyunu aç', 'Menyunu açmaq üçün kameranı yönəldin', 'Əlçatan filial yoxdur', 'QR kod yaradılmadı. Səhifəni yeniləyin.', 'Bu keçid sınaq mühitini açır. Qonaqlar üçün nəzərdə tutulmayıb.'],
  en: ['Branch', 'Table', 'General menu', 'Print', 'Download SVG', 'Open menu', 'Scan to open the menu', 'No branches available', 'Could not generate the QR code. Refresh and try again.', 'This link opens the private test environment. It is not intended for guests.']
}

let encoderLoad
function loadEncoder() {
  if (window.RmsQRCode?.create) return Promise.resolve(window.RmsQRCode)
  if (!encoderLoad) {
    encoderLoad = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = '/assets/qrcode-browser-v1.js'
      script.onload = () => window.RmsQRCode?.create ? resolve(window.RmsQRCode) : reject(new Error('QR encoder unavailable'))
      script.onerror = () => { script.remove(); reject(new Error('QR encoder unavailable')) }
      document.head.appendChild(script)
    }).catch(error => { encoderLoad = null; throw error })
  }
  return encoderLoad
}

function vector(encoder, url) {
  const { modules } = encoder.create(url, { errorCorrectionLevel: 'M' })
  let path = ''
  for (let row = 0; row < modules.size; row++) {
    for (let col = 0; col < modules.size; col++) {
      if (modules.get(row, col)) path += `M${col + 4} ${row + 4}h1v1h-1z`
    }
  }
  return { size: modules.size + 8, path }
}

function Code({ image, label = "QR" }) {
  return <svg viewBox={`0 0 ${image.size} ${image.size}`} role="img" aria-label={label} shapeRendering="crispEdges">
    <rect width={image.size} height={image.size} fill="#fff" />
    <path fill="#000" d={image.path} />
  </svg>
}

function useQrVector(url) {
  const [generated, setGenerated] = useState(null)
  useEffect(() => {
    if (!url) return
    let current = true
    loadEncoder().then(encoder => {
      if (current) setGenerated({ url, image: vector(encoder, url) })
    }).catch(() => {
      if (current) setGenerated({ url, failed: true })
    })
    return () => { current = false }
  }, [url])
  return generated?.url === url ? generated : null
}

// Use the very same local encoder as the print and SVG section.
export function QRMenuTileCode({ url, label }) {
  const state=useQrVector(url)
  return <span className="qr-menu-tile-code">
    {state?.image ? <Code image={state.image} label={label}/> : <span aria-hidden="true">{state?.failed?'!':'QR'}</span>}
  </span>
}

export default function QRMenuCodePrint({ branches, tables, getUrl, lang, privatePreview = false }) {
  const [branchLabel, tableLabel, general, print, download, open, scan, empty, error, privateHint] = labels[lang] || labels.ru
  const [selected, setSelected] = useState('')
  const [table, setTable] = useState('')
  const branch = branches.find(option => option.code === selected) || branches[0]
  const options = branch ? [...new Set(tables.filter(row => row.is_active !== false &&
    [branch.id, branch.code].includes(String(row.branch_id)))
    .map(row => String(row.table_number || '').trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) : []
  const tableNumber = options.includes(table) ? table : ''
  const url = branch ? getUrl(branch.code, tableNumber) : ''
  const state=useQrVector(url)
  const image=state?.image
  const failed=state?.failed

  function saveSvg() {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${image.size} ${image.size}" shape-rendering="crispEdges"><rect width="${image.size}" height="${image.size}" fill="white"/><path fill="black" d="${image.path}"/></svg>`
    const blobUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
    const anchor = document.createElement('a')
    const suffix = [branch.code, tableNumber].filter(Boolean).join('-').replace(/[^a-zA-Z0-9_-]/g, '-')
    anchor.href = blobUrl
    anchor.download = `QR-menu-${suffix}.svg`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000)
  }

  return <div className="card span-2 rms-qr-code-card">
    <h3>{QR_CODE_LABEL[lang] || QR_CODE_LABEL.ru}</h3>
    {privatePreview && <p className="hint">{privateHint}</p>}
    {!branch ? <p className="hint" role="status">{empty}</p> : <>
      <div className="form-grid compact">
        <label><span>{branchLabel}</span><select value={branch.code} onChange={event => { setSelected(event.target.value); setTable('') }}>
          {branches.map(option => <option key={option.code} value={option.code}>{option.name}</option>)}
        </select></label>
        <label><span>{tableLabel}</span><select value={tableNumber} onChange={event => setTable(event.target.value)}>
          <option value="">{general}</option>
          {options.map(number => <option key={number} value={number}>{number}</option>)}
        </select></label>
      </div>
      <div className="rms-qr-code-preview">
        {image && <Code image={image} />}
        {failed && <p role="alert">{error}</p>}
        <div className="rms-qr-code-details">
          <strong>{branch.name}{tableNumber && ` · ${tableLabel} ${tableNumber}`}</strong>
          <div className="rms-qr-code-actions">
            <button type="button" className="small primary" disabled={!image} onClick={() => window.print()}><Printer size={16} />{print}</button>
            <button type="button" className="small" disabled={!image} onClick={saveSvg}><Download size={16} />{download}</button>
            <a href={url} target="_blank" rel="noreferrer"><ExternalLink size={16} />{open}</a>
          </div>
        </div>
      </div>
      {image && createPortal(<div className="rms-qr-code-print">
        <h1>{branch.name}</h1>
        {tableNumber && <p>{tableLabel} {tableNumber}</p>}
        <Code image={image} />
        <p>{scan}</p>
        {privatePreview && <p>{privateHint}</p>}
      </div>, document.body)}
    </>}
  </div>
}
