import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {buildPdfFromCanvases} from './lib/pdfBuilder'

async function decode(blob: Blob) {
  const url=URL.createObjectURL(blob)
  const image=new Image()
  try {image.src=url; await image.decode(); return image}
  finally {URL.revokeObjectURL(url)}
}

export default function PassportSheet({count,hindi,busy,online,send}:{
  count:number; online:boolean; hindi:boolean; busy:boolean; send:(pdf:Blob)=>Promise<void>
}) {
  const [photo,setPhoto]=useState<HTMLImageElement>()
  const [white,setWhite]=useState<HTMLImageElement>()
  const [cut,setCut]=useState(true)
  const [light,setLight]=useState(true)
  const [zoom,setZoom]=useState(100)
  const [x,setX]=useState(50)
  const [y,setY]=useState(50)
  const [loading,setLoading]=useState(false)
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  const preview=useRef<HTMLCanvasElement>(null)
  const generation=useRef(0)
  const revision=useRef(0)
  const t=(en:string,hi:string)=>hindi?hi:en
  const source=cut && white ? white : photo
  useEffect(()=>()=>{generation.current++},[])
  async function choose(file:File){
    const id=++generation.current
    setPhoto(undefined);setWhite(undefined);setCut(true);setLight(true)
    setZoom(100);setX(50);setY(50);setError('');setLoading(true)
    try{
      if (!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20*1024*1024) throw Error()
      const img=await decode(file)
      if(id!==generation.current)return
      setPhoto(img)
      try {
        const {cutout}=await import('./lib/cutout')
        const result=await Promise.race([cutout(img),new Promise<never>((_,reject)=>setTimeout(reject,25000))])
        const cleaned=await decode(result)
        if(id===generation.current)setWhite(cleaned)
      } catch {
        if(id===generation.current)setError(t('Cutout unavailable. Check the original before sending.','बैकग्राउंड नहीं हटा। भेजने से पहले फोटो देखें।'))
      }
    } catch {
      if(id===generation.current)setError(t('Choose a JPG, PNG or WebP under 20 MB.','20 MB से कम की JPG, PNG या WebP चुनें।'))
    } finally {if(id===generation.current)setLoading(false)}
  }
  useLayoutEffect(()=>{
    revision.current++
    const view=preview.current
    if(!view||!source)return
    const ctx=view.getContext('2d')!
    const width=Math.min(source.width,source.height*35/45)*100/zoom
    const height=width*45/35
    ctx.fillStyle='white';ctx.fillRect(0,0,view.width,view.height)
    ctx.filter=light?'brightness(104%) contrast(103%)':'none'
    ctx.drawImage(source,(source.width-width)*x/100,(source.height-height)*y/100,width,height,0,0,view.width,view.height)
    ctx.filter='none'
  },[source,light,x,y,zoom,count])
  async function output(upload:boolean){
    if(!source||loading||busy||saving||!preview.current)return
    const id=generation.current, version=revision.current
    setSaving(true)
    try{
      const canvas=document.createElement('canvas')
      canvas.width=2480;canvas.height=3508
      const ctx=canvas.getContext('2d')!
      ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height)
      ctx.scale(canvas.width/210,canvas.height/297)
      const cols=count/2
      for(let i=0;i<count;i++){
        const left=(210-(cols*38-3))/2+(i%cols)*38,top=10+Math.floor(i/cols)*48
        ctx.drawImage(preview.current,left,top,35,45)
        ctx.lineWidth=.1;ctx.strokeStyle='#999';ctx.setLineDash([1,1]);ctx.strokeRect(left,top,35,45)
      }
      const pdf=await buildPdfFromCanvases([{canvas,widthPt:210*72/25.4,heightPt:297*72/25.4,quality:.98}])
      if(id!==generation.current||version!==revision.current)return
      if(upload)await send(pdf)
      else{
        const a=document.createElement('a')
        a.href=URL.createObjectURL(pdf);a.download='Passport-'+count+'-A4.pdf';a.click()
        setTimeout(()=>URL.revokeObjectURL(a.href),10000)
      }
    }catch{setError(t('Unable to prepare PDF. Try again.','PDF नहीं बन सकी। फिर कोशिश करें।'))}
    finally{setSaving(false)}
  }
  return <fieldset disabled={busy||saving} className="space-y-4 min-w-0">
    <label className="relative block cursor-pointer rounded-xl border border-dashed border-teal-400 bg-teal-400/5 p-5 text-center text-teal-200 font-bold focus-within:ring-2">
      {photo?t('Change portrait','फोटो बदलें'):t('Choose a portrait','अपनी फोटो चुनें')}
      <span className="block text-xs text-slate-400 mt-1">JPG · PNG · WebP · 20 MB</span>
      <input aria-label="Passport photo" type="file" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" accept="image/jpeg,image/png,image/webp" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void choose(f)}}/>
    </label>
    {loading && <p role="status" className="text-sm text-teal-300">{t('Preparing your photo locally…','फोटो आपके डिवाइस पर तैयार हो रही है…')}</p>}
    {error && <p role="alert" className="text-amber-300 text-sm">{error}</p>}
    {photo && <>
      <div className="flex gap-4 items-center">
        <canvas ref={preview} width={413} height={531} aria-label="35 × 45 mm preview" className="w-2/5 rounded-lg ring-1 ring-white/30"/>
        <div className="flex-1 space-y-3 text-xs min-w-0">
          {([[t('Zoom','ज़ूम'),zoom,setZoom],[t('Horizontal','दाएं-बाएं'),x,setX],[t('Vertical','ऊपर-नीचे'),y,setY]] as const).map(([label,v,set],i)=><label className="block" key={i}>{label}<input className="block mt-1 w-full accent-teal-300" type="range" min={i?0:100} max={i?100:220} value={v} onChange={e=>set(+e.target.value)}/></label>)}
        </div>
      </div>
      <div className="flex flex-wrap gap-3 text-sm">
        {white && <label><input type="checkbox" checked={cut} onChange={e=>setCut(e.target.checked)}/> {t('White background','सफेद बैकग्राउंड')}</label>}
        <label><input type="checkbox" checked={light} onChange={e=>setLight(e.target.checked)}/> {t('Enhance lighting','रोशनी सुधारें')}</label>
      </div>
      <p className="text-xs text-slate-300">{count} × 35 × 45 mm · A4 · 300 dpi · {t('Print at actual size','असल आकार में प्रिंट करें')}</p>
      <button type="button" disabled={loading} className="rounded-xl border border-slate-600 w-full p-3 text-sm disabled:opacity-40" onClick={()=>output(false)}>{t('Download A4 PDF','A4 PDF डाउनलोड करें')}</button>
      <button type="button" disabled={loading||busy||saving||!online} className="rounded-xl w-full bg-teal-300 text-slate-950 font-bold p-4 disabled:opacity-40" onClick={()=>output(true)}>{!online?'Counter offline':busy||saving?t('Preparing…','तैयार हो रहा है…'):t('Send '+count+' photos to shop',count+' फोटो दुकान पर भेजें')}</button>
    </>}
    <p className="text-xs text-slate-400">{t('Your photo stays on this device until you send the finished PDF to the shop.','भेजने पर केवल तैयार PDF दुकान पर जाएगी।')}</p>
  </fieldset>
}
