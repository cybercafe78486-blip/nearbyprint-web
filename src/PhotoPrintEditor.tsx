import { useLayoutEffect } from 'react'
import { buildPdfFromCanvases } from './lib/pdfBuilder'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft, Upload, WandSparkles, Download, RotateCcw,
  Image as ImageIcon, Scissors, Settings2, CheckCircle2,
  LoaderCircle, Minus, Plus
} from 'lucide-react'
import { invoke } from '@tauri-apps/api/core'

type PhotoSize = 'passport' | '2x2' | 'custom'

const DPI = 300
const MM = DPI / 25.4
const PAGE_W = Math.round(210 * MM)
const PAGE_H = Math.round(297 * MM)

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Could not load this image.'))
    image.src = src
  })
}

export default function PhotoPrintEditor({ onBack }: { onBack: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const generation = useRef(0)
  const frame = useRef(0)
  const [ready, setReady] = useState(false)
  useLayoutEffect(() => () => { generation.current++ }, [])
  const [imageUrl, setImageUrl] = useState('')
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)
  const [apiKeyConfigured, setApiKeyConfigured] = useState(false)
  const [apiKeyChecked, setApiKeyChecked] = useState(false)
  const [showApiSettings, setShowApiSettings] = useState(false)
  const [apiKeyInput, setApiKeyInput] = useState('')
  const [savingApiKey, setSavingApiKey] = useState(false)
  const [processedUrl, setProcessedUrl] = useState('')
  const [sandboxApiKeyInput, setSandboxApiKeyInput] = useState('')
  const [sandboxApiKeyConfigured, setSandboxApiKeyConfigured] = useState(false)
  const [savingSandboxApiKey, setSavingSandboxApiKey] = useState(false)
  const [enhancing, setEnhancing] = useState(false)
  const [enhancedUrl, setEnhancedUrl] = useState('')
  useEffect(() => () => { if (enhancedUrl) URL.revokeObjectURL(enhancedUrl) }, [enhancedUrl])
  const [fileName, setFileName] = useState('')
  const [photoSize, setPhotoSize] = useState<PhotoSize>('passport')
  const [customW, setCustomW] = useState(35)
  const [customH, setCustomH] = useState(45)
  const [columns, setColumns] = useState(2)
  const [rows, setRows] = useState(2)
  const [gap, setGap] = useState(3)
  const [brightness, setBrightness] = useState(100)
  const [contrast, setContrast] = useState(100)
  const [zoom, setZoom] = useState(100)
  const [offsetY, setOffsetY] = useState(50)
  const [offsetX, setOffsetX] = useState(50)
  const dragStartRef = useRef<{ x: number; y: number; offsetX: number; offsetY: number } | null>(null)
  const [removing, setRemoving] = useState(false)
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)

  const photoW = photoSize === '2x2' ? 50 : photoSize === 'custom' ? customW : 35
  const photoH = photoSize === '2x2' ? 50 : photoSize === 'custom' ? customH : 45

  const margin = 8
  const maxColumns = Math.max(1, Math.floor((210 - margin * 2 + gap) / (photoW + gap)))
  const maxRows = Math.max(1, Math.floor((297 - margin * 2 + gap) / (photoH + gap)))
  const columnLimit = Math.min(6, maxColumns)
  const minimumColumns = 1
  const safeColumns = Math.min(Math.max(columns, minimumColumns), columnLimit)
  const safeRows = Math.min(rows, maxRows)

  const handleUpload = useCallback((file?: File) => {
    if (!file) return
    generation.current++
    setEnhancedUrl('')
    setProcessedUrl('')
    setImageUrl('')
    setFileName('')
    setUploadedFile(null)
    setRemoving(false)
    setEnhancing(false)
    setReady(false)
    setBrightness(104)
    setContrast(103)
    setZoom(100)
    setOffsetX(50)
    setOffsetY(50)
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please select a JPG, PNG or WebP image.')
      return
    }
    if (file.size > 25 * 1024 * 1024) {
      setError('Please choose an image smaller than 25 MB.')
      return
    }

    const url = URL.createObjectURL(file)
    setImageUrl(url)
    setUploadedFile(file)
    setProcessedUrl('')
    setFileName(file.name)
    setError('')
  }, [])

  useEffect(() => {
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl)
    }
  }, [imageUrl])

  useEffect(() => {
    let active = true

    invoke<boolean>('photoroom_api_key_configured')
      .then(configured => {
        if (active) {
          setApiKeyConfigured(configured)
          setApiKeyChecked(true)
        }
      })
      .catch(() => {
        if (active) {
          setApiKeyConfigured(false)
          setApiKeyChecked(true)
        }
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    invoke<boolean>('photoroom_sandbox_api_key_configured')
      .then(configured => {
        if (active) setSandboxApiKeyConfigured(configured)
      })
      .catch(() => {
        if (active) setSandboxApiKeyConfigured(false)
      })
    return () => { active = false }
  }, [])

  const enhancePhoto = async () => {
    if (!uploadedFile || enhancing) return
    if (!sandboxApiKeyConfigured) {
      setError('Add your Photoroom sandbox API key in API Settings first.')
      setShowApiSettings(true)
      return
    }

    if (!window.confirm('Send this original portrait to Photoroom for online enhancement? Confirm customer permission first. Charges may apply.')) return
    const token = ++generation.current
    setEnhancing(true)
    setError('')
    try {
      const bytes = new Uint8Array(await uploadedFile.arrayBuffer())
      if (token !== generation.current) return
      const result = await invoke<number[]>('photoroom_ai_enhance', {
        imageBytes: Array.from(bytes),
        filename: uploadedFile.name
      })
      if (token !== generation.current) return
      if (!result || result.length === 0) {
        throw new Error('Photoroom returned an empty enhanced image.')
      }
      const output = new Uint8Array(result)
      const blob = new Blob([output.buffer], { type: 'image/png' })
      setProcessedUrl('')
      setEnhancedUrl(URL.createObjectURL(blob))
      setError('')
    } catch (e) {
      if (token === generation.current) setError(e instanceof Error ? e.message : 'AI enhancement failed. Please try again.')
    } finally {
      if (token === generation.current) setEnhancing(false)
    }
  }

  const saveSandboxApiKey = async () => {
    const key = sandboxApiKeyInput.trim()
    if (!key) {
      setError('Please enter your Photoroom sandbox API key.')
      return
    }

    setSavingSandboxApiKey(true)
    setError('')
    try {
      await invoke('save_photoroom_sandbox_api_key', { sandboxApiKey: key })
      setSandboxApiKeyConfigured(true)
      setSandboxApiKeyInput('')
      setShowApiSettings(false)
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the sandbox API key.')
    } finally {
      setSavingSandboxApiKey(false)
    }
  }
  const removeBackground = async () => {
    if (!uploadedFile || removing) return

    if (!apiKeyConfigured) { setShowApiSettings(true); return }
    if (!window.confirm('Send this original portrait to Photoroom for online cutout? Confirm customer permission first. Charges may apply.')) return
    const token = ++generation.current
    setRemoving(true)
    setError('')

    try {
      const bytes = new Uint8Array(await uploadedFile.arrayBuffer())

      if (token !== generation.current) return
      const result = await invoke<number[]>('photoroom_remove_background', {
        imageBytes: Array.from(bytes),
        filename: uploadedFile.name
      })

      if (token !== generation.current) return
      if (!result || result.length === 0) {
        throw new Error('Photoroom returned an empty image.')
      }

      const output = new Uint8Array(result)
      const blob = new Blob([output.buffer], { type: 'image/png' })

      setEnhancedUrl('')
      setProcessedUrl(URL.createObjectURL(blob))
      setError('')
    } catch (e) {
      if (token === generation.current) setError(e instanceof Error ? e.message : 'Background removal failed. Please try again.')
    } finally {
      if (token === generation.current) setRemoving(false)
    }
  }

  async function localCutout(source: string) {
    const token = ++generation.current
    setRemoving(true)
    setError('')
    try {
      const { cutout } = await import('./lib/cutout')
      const blob = await cutout(await loadImage(source))
      if (token !== generation.current) return
      setEnhancedUrl('')
      setProcessedUrl(URL.createObjectURL(blob))
    } catch {
      if (token === generation.current) setError('Local cutout unavailable. Review the original or choose online processing.')
    } finally {
      if (token === generation.current) setRemoving(false)
    }
  }

  useEffect(() => { if (imageUrl) void localCutout(imageUrl) }, [imageUrl])

  useEffect(() => {
    if (!processedUrl) return
    return () => URL.revokeObjectURL(processedUrl)
  }, [processedUrl])

  useLayoutEffect(() => {
    setReady(false)
    let cancelled = false

    const render = async () => {
      const canvas = canvasRef.current
      const ctx = canvas?.getContext('2d')
      if (!canvas || !ctx) return

      canvas.width = PAGE_W
      canvas.height = PAGE_H
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, PAGE_W, PAGE_H)

      if (!imageUrl) return

      try {
        const image = await loadImage(enhancedUrl || processedUrl || imageUrl)
        if (cancelled) return

        const w = photoW * MM
        const h = photoH * MM
        const spacing = gap * MM
        const startX = (PAGE_W - (safeColumns * w + (safeColumns - 1) * spacing)) / 2
        const startY = margin * MM

        const ratio = w / h
        const baseCropH = Math.min(image.naturalHeight, image.naturalWidth / ratio)
        const baseCropW = baseCropH * ratio
        const cropW = baseCropW * (100 / zoom)
        const cropH = baseCropH * (100 / zoom)
        const sx = (image.naturalWidth - cropW) * (offsetX / 100)
        const sy = (image.naturalHeight - cropH) * (offsetY / 100)

        ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`

        for (let r = 0; r < safeRows; r++) {
          for (let c = 0; c < safeColumns; c++) {
            const x = startX + c * (w + spacing)
            const y = startY + r * (h + spacing)

            ctx.save()
            ctx.beginPath()
            ctx.rect(x, y, w, h)
            ctx.clip()
            ctx.fillStyle = '#ffffff'
            ctx.fillRect(x, y, w, h)
            ctx.drawImage(image, sx, sy, cropW, cropH, x, y, w, h)
            ctx.restore()

            ctx.save()
            ctx.filter = 'none'
            ctx.strokeStyle = '#777777'
            ctx.lineWidth = 2
            ctx.setLineDash([8, 6])
            ctx.strokeRect(x, y, w, h)
            ctx.restore()
          }
        }
        ctx.filter = 'none'
        setReady(true)
      } catch {
        if (!cancelled) setError('Unable to render this image.')
      }
    }

    render()
    return () => { cancelled = true; frame.current++ }
  }, [
    imageUrl, processedUrl, enhancedUrl, photoW, photoH, safeColumns,
    safeRows, gap, brightness, contrast, zoom, offsetX, offsetY
  ])

  const canExport = ready && !removing && !enhancing && !!imageUrl
  const exportSheet = async (pdf: boolean) => {
    const canvas = canvasRef.current
    if (!canvas || !canExport) return
    const revision = frame.current
    const token = generation.current
    try {
      const blob = pdf
        ? await buildPdfFromCanvases([{canvas, widthPt: 210*72/25.4, heightPt: 297*72/25.4, quality: .98}])
        : await new Promise<Blob | null>(resolve => canvas.toBlob(resolve))
      if (revision !== frame.current || token !== generation.current) return
      if (!blob) {
        setError('Could not prepare the print sheet.')
        return
      }
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'Sam-Auto-Print-A4-Photo-Sheet.' + (pdf ? 'pdf' : 'png')
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 3000)
    } catch { setError('Export failed. Please try again.') }
  }

  const resetAdjustments = () => {
    setBrightness(100)
    setContrast(100)
    setZoom(100)
    setOffsetY(50)
    setOffsetX(50)
  }

  const panel = 'rounded-2xl border border-white/[0.08] bg-[#171a22]'
  const label = 'mb-2 block text-[11px] font-semibold uppercase tracking-[.12em] text-slate-400'
  const inputClass = 'w-full rounded-lg border border-white/10 bg-[#10131a] px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500'
  const smallButton = 'rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/10'

  const saveApiKey = async () => {
    const key = apiKeyInput.trim()
    if (!key) {
      setError('Please enter your Photoroom API key.')
      return
    }

    setSavingApiKey(true)
    setError('')

    try {
      await invoke('save_photoroom_api_key', { apiKey: key })
      setApiKeyConfigured(true)
      setApiKeyChecked(true)
      setApiKeyInput('')
      setShowApiSettings(false)
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the API key.')
    } finally {
      setSavingApiKey(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#0d1016] text-white">
      <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-white/[0.08] bg-[#11141c]/95 px-5 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className={smallButton} title="Back to dashboard">
            <ArrowLeft size={17} />
          </button>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400">
            <ImageIcon size={19} />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-wide">Photo Print Studio</h1>
            <p className="text-[10px] text-slate-500">SAM AUTO PRINT WORKSPACE</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => setShowApiSettings(true)} className={smallButton}>
            <Settings2 size={15} /> API Settings
          </button>
          <span className="hidden text-xs text-slate-500 sm:block">A4 · 300 DPI</span>
          <button
            onClick={() => exportSheet(true)}
            disabled={!canExport}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download size={15} /> A4 PDF · 100%
          </button>
        </div>
      </header>

      {showApiSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <section className="w-full max-w-md rounded-2xl border border-white/10 bg-[#171a22] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Photoroom API settings</h2>
              <button onClick={() => setShowApiSettings(false)} className={smallButton}>Close</button>
            </div>

            <div className="mt-4 rounded-xl border border-white/10 bg-[#10131a] p-3">
              <p className="text-xs text-slate-400">Connection status</p>
              <p className={`mt-1 text-sm font-semibold ${apiKeyConfigured ? 'text-emerald-400' : 'text-amber-400'}`}>
                {apiKeyConfigured ? 'API key configured' : 'API key not configured'}
              </p>
            </div>

            <label className={`${label} mt-5`}>Photoroom API key</label>
            <input
              type="password"
              autoComplete="off"
              value={apiKeyInput}
              onChange={e => setApiKeyInput(e.target.value)}
              placeholder="Paste your API key here"
              className={inputClass}
            />

            <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
              Your key is saved in Windows secure credential storage. It is not stored in this project's source code.
            </p>

            <p className="mt-3 text-[11px] leading-relaxed text-amber-300">
              Background removal sends the selected photo to Photoroom's servers. API usage may incur charges.
            </p>

            <button
              onClick={saveApiKey}
              disabled={savingApiKey}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-40"
            >
              {savingApiKey ? 'Saving securely...' : 'Save API key securely'}
            </button>

            <div className="mt-6 border-t border-white/10 pt-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Free sandbox API key</h3>
                <span className="text-[10px] font-semibold">
                  {sandboxApiKeyConfigured ? 'CONFIGURED' : 'NOT CONFIGURED'}
                </span>
              </div>
              <label className={`${label} mt-4`}>Photoroom sandbox key</label>
              <input
                type="password"
                autoComplete="off"
                value={sandboxApiKeyInput}
                onChange={e => setSandboxApiKeyInput(e.target.value)}
                placeholder="Paste your sandbox key here"
                className={inputClass}
              />
              <button
                onClick={saveSandboxApiKey}
                disabled={savingSandboxApiKey}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-3 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-40"
              >
                {savingSandboxApiKey ? 'Saving securely...' : 'Save sandbox key securely'}
              </button>
              <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
                Stored separately in Windows secure credential storage. Sandbox results may contain a watermark and are subject to free usage limits.
              </p>
            </div>

            {error && (
              <p className="mt-3 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">
                {error}
              </p>
            )}
          </section>
        </div>
      )}

      <main className="grid min-h-[calc(100vh-68px)] grid-cols-1 gap-4 p-4 xl:grid-cols-[270px_minmax(350px,1fr)_270px]">
        <aside className="space-y-4">
          <section className={`${panel} p-4`}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Your photo</h2>
              {imageUrl && <CheckCircle2 size={16} className="text-emerald-400" />}
            </div>

            <button
              onClick={() => fileRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setDragging(true) }}
              onDragLeave={() => setDragging(false)}
              onDrop={e => {
                e.preventDefault()
                setDragging(false)
                handleUpload(e.dataTransfer.files?.[0])
              }}
              className={`flex min-h-[150px] w-full flex-col items-center justify-center rounded-xl border border-dashed p-4 text-center transition ${dragging ? 'border-blue-400 bg-blue-500/10' : 'border-white/20 bg-[#10131a] hover:border-blue-500/60'}`}
            >
              {imageUrl ? (
                <>
                  <img src={enhancedUrl || processedUrl || imageUrl} className="mb-3 h-24 max-w-full rounded-lg object-contain" />
                  <span className="text-xs font-medium text-white">Change photo</span>
                </>
              ) : (
                <>
                  <div className="mb-3 rounded-xl bg-blue-500/15 p-3 text-blue-400"><Upload size={22} /></div>
                  <span className="text-sm font-semibold">Upload a portrait</span>
                  <span className="mt-1 text-[11px] text-slate-500">Drag & drop or browse · JPG, PNG, WebP</span>
                </>
              )}
            </button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={e => {handleUpload(e.target.files?.[0]); e.target.value=''}} />
            {fileName && <p className="mt-2 truncate text-[11px] text-slate-500">{fileName}</p>}
          </section>

          <section className={`${panel} p-4`}>
            <div className="mb-3 flex items-center gap-2">
              <WandSparkles size={16} className="text-violet-400" />
              <h2 className="text-sm font-semibold">Background studio</h2>
            </div>
            <div className="grid grid-cols-2 gap-2 mb-3">
              {[4,6].map(n => <button key={n} className="rounded-xl bg-teal-700 py-3 text-sm font-bold hover:bg-teal-600" aria-pressed={photoSize==='passport' && safeColumns*safeRows===n} onClick={()=>{ setPhotoSize('passport'); setGap(3); setColumns(n/2); setRows(2) }}>{n} photos</button>)}
            </div>
            <p className="text-xs text-slate-300 mb-3">35 × 45 mm · A4 · 300 dpi<br/>Print PDF at actual size. Inspect hair and face edges.</p>
            <div className="flex gap-1 mb-3">
              <button className={smallButton} disabled={!imageUrl || removing || enhancing} onClick={()=>localCutout(imageUrl)}>Local cutout</button>
              <button className={smallButton} onClick={()=>{generation.current++;setRemoving(false);setEnhancing(false);setEnhancedUrl('');setProcessedUrl('');resetAdjustments();setError('')}}>Original</button>
            </div>
            <p className="mb-2 text-xs text-violet-300">Online · Photoroom</p>
            <button
              onClick={removeBackground}
              disabled={!imageUrl || removing || enhancing || !apiKeyChecked}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600/90 px-3 py-3 text-xs font-semibold text-white transition hover:bg-violet-500 disabled:opacity-40"
            >
              {removing ? <LoaderCircle size={16} className="animate-spin" /> : <Scissors size={16} />}
              {removing ? 'Removing background...' : processedUrl ? 'Remove background again' : 'Remove background'}
            </button>
            <button
              onClick={enhancePhoto}
              disabled={!uploadedFile || enhancing || removing}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-violet-400/30 bg-violet-500/10 px-3 py-3 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/20 disabled:opacity-40"
            >
              {enhancing ? <LoaderCircle size={16} className="animate-spin" /> : <WandSparkles size={16} />}
              {enhancing ? 'Enhancing photo...' : enhancedUrl ? 'Enhance again' : 'AI Enhance photo'}
            </button>
            {enhancedUrl && <p className="mt-2 text-[11px] text-emerald-400">AI-enhanced preview is active. Review facial details before printing.</p>}
            {processedUrl && <p className="mt-2 text-[11px] text-emerald-400">Cutout active · check edges before printing.</p>}
            <p className="mt-2 text-[10px] leading-relaxed text-slate-500">Automatic cutout runs locally. Online tools send the original photo only after confirmation.</p>
          </section>

          <section className={`${panel} p-4`}>
            <div className="mb-3 flex items-center gap-2">
              <Settings2 size={16} className="text-blue-400" />
              <h2 className="text-sm font-semibold">Photo dimensions</h2>
            </div>
            <label className={label}>Print size preset</label>
            <select value={photoSize} onChange={e => setPhotoSize(e.target.value as PhotoSize)} className={inputClass}>
              <option value="passport">Passport · 35 × 45 mm</option>
              <option value="2x2">Square · 50 × 50 mm</option>
              <option value="custom">Custom size</option>
            </select>
            {photoSize === 'custom' && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <label className="text-[11px] text-slate-400">Width (mm)
                  <input type="number" min="10" max="100" value={customW} onChange={e => setCustomW(Math.max(10, Math.min(100, Number(e.target.value) || 10)))} className={`${inputClass} mt-1`} />
                </label>
                <label className="text-[11px] text-slate-400">Height (mm)
                  <input type="number" min="10" max="100" value={customH} onChange={e => setCustomH(Math.max(10, Math.min(100, Number(e.target.value) || 10)))} className={`${inputClass} mt-1`} />
                </label>
              </div>
            )}
            <div className="mt-3 rounded-lg bg-white/[0.04] p-3 text-xs text-slate-400">
              <div className="flex justify-between"><span>Photo dimensions</span><b className="text-white">{photoW} × {photoH} mm</b></div>
              <div className="mt-2 flex justify-between"><span>Paper</span><b className="text-white">A4 · 210 × 297 mm</b></div>
            </div>
          </section>
        </aside>

        <section className="flex min-h-[650px] flex-col rounded-2xl border border-white/[0.08] bg-[#171a22] p-4">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">A4 print preview</h2>
              <p className="mt-1 text-[11px] text-slate-500">Actual page proportions · top-aligned layout</p>
            </div>
            <span className="rounded-md bg-white/[0.06] px-2 py-1 text-[10px] text-slate-400">210 × 297 mm</span>
          </div>

          <div className="flex flex-1 items-start justify-center overflow-auto rounded-xl bg-[#0e1118] p-3 sm:p-5">
            <div className="w-full max-w-[510px] shrink-0">
              <canvas
                ref={canvasRef}
                className="block h-auto w-full bg-white shadow-[0_12px_50px_rgba(0,0,0,.45)]"
                style={{ aspectRatio: '210 / 297' }}
              />
              {!imageUrl && (
                <div className="mt-4 text-center text-xs text-slate-500">
                  Upload a portrait to create your print sheet.
                </div>
              )}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
            <span>{safeColumns} columns × {safeRows} rows · {safeColumns * safeRows} photos</span>
            <span>300 DPI · {PAGE_W} × {PAGE_H} px</span>
          </div>
        </section>

        <aside className="space-y-4">
          <section className={`${panel} p-4`}>
            <h2 className="mb-4 text-sm font-semibold">Sheet arrangement</h2>

            <label className={label}>Photos per row · {safeColumns}</label>
            <div className="flex items-center gap-2">
              <button className={smallButton} onClick={() => setColumns(v => Math.max(minimumColumns, v - 1))}><Minus size={14} /></button>
              <input type="range" min={minimumColumns} max={columnLimit} value={safeColumns} onChange={e => setColumns(Number(e.target.value))} className="min-w-0 flex-1 accent-blue-500" />
              <button className={smallButton} onClick={() => setColumns(v => Math.min(columnLimit, v + 1))}><Plus size={14} /></button>
            </div>

            <label className={`${label} mt-5`}>Number of rows · {safeRows}</label>
            <div className="flex items-center gap-2">
              <button className={smallButton} onClick={() => setRows(v => Math.max(1, v - 1))}><Minus size={14} /></button>
              <input type="range" min="1" max={maxRows} value={safeRows} onChange={e => setRows(Number(e.target.value))} className="min-w-0 flex-1 accent-blue-500" />
              <button className={smallButton} onClick={() => setRows(v => Math.min(maxRows, v + 1))}><Plus size={14} /></button>
            </div>

            <label className={`${label} mt-5`}>Spacing · {gap} mm</label>
            <input type="range" min="0" max="10" value={gap} onChange={e => setGap(Number(e.target.value))} className="w-full accent-blue-500" />

            <div className="mt-4 rounded-lg border border-white/[0.06] bg-[#10131a] p-3">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Total copies</div>
              <div className="mt-1 text-2xl font-bold tabular-nums">{safeColumns * safeRows}</div>
              <p className="mt-1 text-[10px] text-slate-500">Automatically limited to fit within A4 margins.</p>
            </div>
          </section>

          <section className={`${panel} p-4`}>
            <div className="mb-3">
              <h2 className="text-sm font-semibold">Photo framing</h2>
              <p className="mt-1 text-[11px] text-slate-500">Drag the photo to position the face inside the frame.</p>
            </div>
            <div
              className="relative mx-auto aspect-[35/45] w-full max-w-[190px] touch-none select-none overflow-hidden rounded-lg border-2 border-blue-400/70 bg-[#10131a] cursor-grab active:cursor-grabbing"
              onPointerDown={e => {
                if (!imageUrl) return
                e.currentTarget.setPointerCapture(e.pointerId)
                dragStartRef.current = { x: e.clientX, y: e.clientY, offsetX, offsetY }
              }}
              onPointerMove={e => {
                const start = dragStartRef.current
                if (!start) return
                setOffsetX(Math.max(0, Math.min(100, start.offsetX - (e.clientX - start.x) * 0.55)))
                setOffsetY(Math.max(0, Math.min(100, start.offsetY - (e.clientY - start.y) * 0.55)))
              }}
              onPointerUp={() => { dragStartRef.current = null }}
              onPointerCancel={() => { dragStartRef.current = null }}
            >
              {imageUrl ? (
                <img
                  src={enhancedUrl || processedUrl || imageUrl}
                  draggable={false}
                  className="h-full w-full object-cover"
                  style={{
                    objectPosition: `${offsetX}% ${offsetY}%`,
                    transform: `scale(${zoom / 100})`,
                    filter: `brightness(${brightness}%) contrast(${contrast}%)`,
                  }}
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-slate-500">Upload a photo first</div>
              )}
              <div className="pointer-events-none absolute inset-0 border border-white/30" />
            </div>
            <p className="mt-2 text-center text-[10px] text-slate-500">Drag left, right, up or down to adjust.</p>
          </section>

          <section className={`${panel} p-4`}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Image adjustments</h2>
              <button onClick={resetAdjustments} className="flex items-center gap-1 text-[10px] text-blue-400 hover:text-blue-300"><RotateCcw size={12} /> Reset</button>
            </div>

            <label className={label}>Zoom · {zoom}%</label>
            <input type="range" min="100" max="200" value={zoom} onChange={e => setZoom(Number(e.target.value))} className="w-full accent-blue-500" />

            <label className={`${label} mt-4`}>Vertical position · {offsetY}%</label>
            <input type="range" min="0" max="100" value={offsetY} onChange={e => setOffsetY(Number(e.target.value))} className="w-full accent-blue-500" />

            <label className={`${label} mt-4`}>Horizontal position · {offsetX}%</label>
            <input type="range" min="0" max="100" value={offsetX} onChange={e => setOffsetX(Number(e.target.value))} className="w-full accent-blue-500" />

            <label className={`${label} mt-4`}>Brightness · {brightness}%</label>
            <input type="range" min="50" max="150" value={brightness} onChange={e => setBrightness(Number(e.target.value))} className="w-full accent-blue-500" />

            <label className={`${label} mt-4`}>Contrast · {contrast}%</label>
            <input type="range" min="50" max="150" value={contrast} onChange={e => setContrast(Number(e.target.value))} className="w-full accent-blue-500" />
          </section>

          <button
            onClick={() => exportSheet(false)}
            disabled={!canExport}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-950/30 transition hover:bg-blue-500 disabled:opacity-40"
          >
            <Download size={17} /> Export A4 PNG
          </button>

          {error && <p className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">{error}</p>}
        </aside>
      </main>
    </div>
  )
}

