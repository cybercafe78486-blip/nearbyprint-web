import {detectPortrait,type Framing} from './lib/framing'
import {polish} from './lib/polish'
import {supabase} from './supabaseClient'
import {sheetLayout} from './lib/sheetLayout'
import {enhancePortrait, type Spot} from './lib/portrait'
import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {buildPdfFromCanvases} from './lib/pdfBuilder'

async function decode(blob: Blob) {
  const url=URL.createObjectURL(blob)
  const image=new Image()
  try {image.src=url; await image.decode(); return image}
  finally {URL.revokeObjectURL(url)}
}

export default function PassportSheet({shop,ticket,count,strip,guide,hindi,busy,online,send}:{
  shop:string; ticket:string; count:number; strip:boolean; guide:React.RefObject<HTMLCanvasElement | null>; online:boolean; hindi:boolean; busy:boolean; send:(pdf:Blob)=>Promise<void>
}) {
  const [photo,setPhoto]=useState<HTMLImageElement>()
  const [white,setWhite]=useState<HTMLImageElement>()
  const [photoroom,setPhotoroom]=useState(false)
  const [onlineCutout,setOnlineCutout]=useState<HTMLImageElement>()
  const cutoutImage=onlineCutout??white
  const [cut,setCut]=useState(true)
  const [level,setLevel]=useState(78)
  const [clean,setClean]=useState(true)
  const [before,setBefore]=useState(false)
  const [brush,setBrush]=useState(false)
  const [spots,setSpots]=useState<Spot[]>([])
  const [background,setBackground]=useState('#ffffff')
  const [detail,setDetail]=useState(true)
  const [framing,setFraming]=useState<Framing|null>(null)
  const [multiple,setMultiple]=useState(false)
  function frame(f:Framing|null){
    setZoom(f?.zoom??100);setX(f?.x??50);setY(f?.y??50);setSpots([]);setBrush(false)
  }
  function automatic(){
    setDetail(true);setBefore(false);setUseAi(false);setLevel(78);setClean(true)
    setBackground('#ffffff');setCut(true);frame(framing)
  }
  const [zoom,setZoom]=useState(100)
  const [x,setX]=useState(50)
  const [y,setY]=useState(50)
  const [loading,setLoading]=useState(false)
  const [saving,setSaving]=useState(false)
  const [error,setError]=useState('')
  const preview=useRef<HTMLCanvasElement>(null)
  const selected=useRef<File | undefined>(undefined)
  const generation=useRef(0)
  const revision=useRef(0)
  const t=(en:string,hi:string)=>hindi?hi:en
  const layout=sheetLayout(count,strip)
  function drawSheet(canvas:HTMLCanvasElement,portrait:HTMLCanvasElement|null){
    const ctx=canvas.getContext('2d')!
    ctx.setTransform(canvas.width/210,0,0,canvas.height/297,0,0)
    ctx.fillStyle='white';ctx.fillRect(0,0,210,297)
    const {width,height,boxes,single}=layout
    ctx.imageSmoothingQuality='high'
    ctx.lineWidth=single?.4:.1
    ctx.strokeStyle=single?'#000':'#999'
    ctx.setLineDash(single?[]:[1,1])
    for(const {left,top} of boxes){
      if(portrait)ctx.drawImage(portrait,left,top,width,height)
      else{
        ctx.fillStyle='#dbe6f1';ctx.fillRect(left,top,width,height)
        ctx.fillStyle='#859bb5';ctx.beginPath();ctx.arc(left+width/2,top+height*.36,width*.23,0,2*Math.PI);ctx.fill()
        ctx.beginPath();ctx.ellipse(left+width/2,top+height*.96,width*.43,height*.33,0,Math.PI,2*Math.PI);ctx.fill()
      }
      ctx.strokeRect(left,top,width,height)
    }
  }
  const [enabled,setEnabled]=useState(false)
  const [owner,setOwner]=useState(false)
  const [ai,setAi]=useState<HTMLImageElement>()
  const [useAi,setUseAi]=useState(false)
  const [approved,setApproved]=useState(false)
  const [pending,setPending]=useState(false)
  const [used,setUsed]=useState(false)
  const active=!!ai && useAi
  const source=before?photo:active?ai:cut && cutoutImage?cutoutImage:photo
  useEffect(()=>{
    let live=true
    setPhotoroom(false);setEnabled(false);setOwner(false)
    fetch('/api/portrait?shop='+encodeURIComponent(shop),{cache:'no-store'})
      .then(r=>r.json()).then(async status=>{
        if(!live)return
        setPhotoroom(status.photoroom===true)
        setEnabled(status.enabled===true)
        if(!status.enabled && !status.photoroom)return
        if(ticket)return
        const {data}=await supabase.auth.getSession()
        if(!data.session)return
        const result=await supabase.from('shops').select('user_id').eq('shop_unique_id',shop).eq('user_id',data.session.user.id).maybeSingle()
        if(live)setOwner(!!result.data)
      }).catch(()=>{})
    return ()=>{live=false}
  },[shop,ticket])
  async function onlineEdit(removeBackground=false){
    if(!(removeBackground?photoroom:enabled)||!photo||loading||pending||busy||saving||(!owner&&(!ticket||used)))return
    if(removeBackground && !window.confirm(t('Send this portrait to Photoroom to remove its background? The shop may be charged. Continue only with the person’s permission.','बैकग्राउंड हटाने के लिए फ़ोटो Photoroom को भेजें? दुकान से शुल्क लिया जा सकता है। व्यक्ति की अनुमति के बाद ही आगे बढ़ें।')))return
    if(!removeBackground && !window.confirm(t('Send this portrait to OpenAI via the shop server for a paid edit? Only continue with the person’s permission. AI can change faces.','क्या इस फोटो को सशुल्क एडिट के लिए दुकान के सर्वर से OpenAI को भेजने की अनुमति है? AI चेहरा बदल सकता है।')))return
    const id=generation.current
    setPending(true);setError('')
    try{
      const c=document.createElement('canvas')
      const s=Math.min(1,1536/Math.max(photo.width,photo.height))
      c.width=Math.round(photo.width*s);c.height=Math.round(photo.height*s)
      const g=c.getContext('2d')!
      g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(photo,0,0,c.width,c.height)
      const image=c.toDataURL('image/jpeg',.91).split(',')[1]
      const headers:Record<string,string>={'Content-Type':'application/json'}
      if(owner){
        const token=(await supabase.auth.getSession()).data.session?.access_token
        if(!token)throw Error()
        headers.Authorization='Bearer '+token
      }
      if(id!==generation.current)return
      if(!owner)setUsed(true)
      const response=await fetch('/api/portrait',{method:'POST',headers,body:JSON.stringify({shopId:shop,image,consent:true,code:ticket,operation:removeBackground?"cutout":undefined})})
      if(!response.ok)throw Error()
      const edited=await decode(await response.blob())
      if(id!==generation.current)return
      if(removeBackground){
        if(Math.abs((edited.width/edited.height)/(c.width/c.height)-1)>.015)throw Error('Unexpected crop')
        const probe=document.createElement('canvas')
        probe.width=probe.height=64
        const ctx=probe.getContext('2d')!
        ctx.drawImage(edited,0,0,64,64)
        const pixels=ctx.getImageData(0,0,64,64).data
        if(!pixels.some((alpha,i)=>i%4===3 && alpha<32))throw Error('Missing transparency')
        setOnlineCutout(edited);setCut(true);setUseAi(false);setBefore(false);setBrush(false)
      }else{
        setAi(edited);setUseAi(true);setApproved(false);setBefore(false);setBrush(false)
      }
    }catch{if(id===generation.current)setError(removeBackground?t('Photoroom couldn’t replace the background. Check shop approval and API access.','Photoroom बैकग्राउंड नहीं हटा सका। दुकान की अनुमति और API की जाँच करें।'):t('Online edit failed. Check shop approval or API access. Local editing is available.','ऑनलाइन सुधार नहीं हुआ। दुकान से अनुमति जांचें। लोकल एडिट चालू है।'))}
    finally{if(id===generation.current)setPending(false)}
  }
  useEffect(()=>()=>{generation.current++},[])
  async function choose(file:File){
    setAi(undefined);setUseAi(false);setApproved(false);setOnlineCutout(undefined)
    selected.current=file
    const id=++generation.current
    setPhoto(undefined);setWhite(undefined);setCut(true);setLevel(78);setClean(true);setBefore(false);setBrush(false);setSpots([])
    setDetail(true);setBackground('#ffffff');setFraming(null);setMultiple(false)
    setZoom(100);setX(50);setY(50);setError('');setLoading(true)
    try{
      if (!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20*1024*1024) throw Error()
      const img=await decode(file)
      if(id!==generation.current)return
      setPhoto(img)
      const detection=await Promise.race([
        detectPortrait(img).catch(()=>null),
        new Promise<null>(resolve=>window.setTimeout(()=>resolve(null),18000))
      ])
      if(id!==generation.current)return
      if(detection){
        setMultiple(detection.multiple);setFraming(detection.frame)
        if(detection.frame)frame(detection.frame)
      }
      try {
        const {cutout}=await import('./lib/cutout')
        const run=async()=>{
          let timer:number|undefined
          try{return await Promise.race([cutout(img,true),new Promise<never>((_,reject)=>{
            timer=window.setTimeout(()=>reject(Error('Timeout')),40000)
          })])}finally{window.clearTimeout(timer)}
        }
        const result=await run().catch(async err=>{
          if(id!==generation.current || ['Missing mask','Timeout'].includes(err?.message))throw err
          return run()
        })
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
    if(!view||!source){if(guide.current)drawSheet(guide.current,null);return}
    const ctx=view.getContext('2d')!
    const width=Math.min(source.width,source.height*35/45)*100/zoom
    const height=width*45/35
    ctx.clearRect(0,0,view.width,view.height)
    const isolated=source===cutoutImage
    if(!isolated){ctx.fillStyle='#fff';ctx.fillRect(0,0,view.width,view.height)}
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(source,(source.width-width)*x/100,(source.height-height)*y/100,width,height,0,0,view.width,view.height)
    if(!active && !before && (level || clean || detail || spots.length)){
      const frame=ctx.getImageData(0,0,view.width,view.height)
      if(detail)polish(frame.data,view.width,view.height)
      enhancePortrait(frame.data,view.width,view.height,level,clean,spots)
      ctx.putImageData(frame,0,0)
    }
    if(isolated){
      ctx.save();ctx.globalCompositeOperation='destination-over'
      ctx.fillStyle=background;ctx.fillRect(0,0,view.width,view.height);ctx.restore()
    }
    if(guide.current)drawSheet(guide.current,view)
  },[detail,background,cutoutImage,active,source,level,clean,before,spots,x,y,zoom,count,strip,guide])
  async function output(upload:boolean){
    if((active&&!approved)||pending||before||!source||loading||busy||saving||!preview.current)return
    const id=generation.current, version=revision.current
    setSaving(true)
    try{
      const canvas=document.createElement('canvas')
      canvas.width=2480;canvas.height=3508
      drawSheet(canvas,preview.current)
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
  return <fieldset disabled={pending||busy||saving} className="space-y-4 min-w-0">
    <div className="rounded-xl border border-teal-400/25 bg-teal-400/5 px-4 py-3">
      <strong className="text-sm text-teal-200">{t('Free portrait studio · On device','मुफ्त फोटो स्टूडियो · आपके डिवाइस पर')}</strong>
      <p className="mt-1 text-xs text-slate-300">{t('Auto crop · Hair edge cleanup · Lighting · Color balance','सफेद बैकग्राउंड · चेहरे पर रोशनी · छोटे दाग साफ़')}</p>
    </div>
    <label className="relative block cursor-pointer rounded-xl border border-dashed border-teal-400 bg-teal-400/5 p-5 text-center text-teal-200 font-bold focus-within:ring-2">
      {photo?t('Change portrait','फोटो बदलें'):t('Choose a portrait','अपनी फोटो चुनें')}
      <span className="block text-xs text-slate-400 mt-1">JPG · PNG · WebP · 20 MB</span>
      <input aria-label="Passport photo" type="file" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" accept="image/jpeg,image/png,image/webp" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void choose(f)}}/>
    </label>
    {loading && <p role="status" className="text-sm text-teal-300">{t('Preparing your photo locally…','फोटो आपके डिवाइस पर तैयार हो रही है…')}</p>}
    {error && <p role="alert" className="text-amber-300 text-sm">{error}</p>}
    {photo && !white && !loading && selected.current && <button type="button" className="text-teal-200 text-sm" onClick={()=>{if(selected.current)void choose(selected.current)}}>{t('Retry background removal and reset edits','बैकग्राउंड फिर हटाएं और बदलाव रीसेट करें')}</button>}
    {photo && <>
      {enabled && <>
      <div className="p-3 space-y-2 rounded-xl border border-violet-400/40 bg-violet-500/10 text-sm">
        <strong>OpenAI · {t('Studio portrait','स्टूडियो फोटो')}</strong>
        {!enabled?<p className="text-xs text-slate-300">{t('Online editing is not configured. Free on-device editing is active.','ऑनलाइन सुविधा अभी बंद है। लोकल एडिट चालू है।')}</p>
          :ai?<button type="button" className="block text-teal-200" onClick={()=>{setUseAi(!useAi);setBefore(false);setBrush(false)}}>{useAi?t('Use local version','लोकल फोटो देखें'):t('Use OpenAI version','OpenAI फोटो देखें')}</button>
          :owner||ticket&&!used?<button disabled={loading||pending} type="button" className="block bg-violet-600 rounded-lg w-full p-3" onClick={()=>onlineEdit()}>{pending?t('Editing…','सुधार जारी है…'):t('Send to OpenAI · paid edit','OpenAI को भेजें · सशुल्क')}</button>
          :<p>{t('Ask the shop for a one-use approval QR before selecting your photo.','फोटो चुनने से पहले दुकान से एक बार का QR लें।')}</p>}
        {active && <label className="block text-xs"><input type="checkbox" checked={approved} onChange={e=>setApproved(e.target.checked)}/> {t('I checked the face against the original. AI edits may be rejected for official IDs.','मैंने असली चेहरे से मिलान किया है। सरकारी दस्तावेज़ में AI फोटो अस्वीकार हो सकती है।')}</label>}
      </div>
      </>}
      {photoroom && <div className="rounded-xl border border-teal-300/20 p-3 text-sm">
        {onlineCutout
          ? <p role="status">{t('Photoroom removed the background. Choose a colour below.','Photoroom ने बैकग्राउंड हटा दिया। नीचे रंग चुनें।')}</p>
          : owner||ticket&&!used
            ? <button type="button" disabled={loading||pending} className="block w-full rounded-lg border border-teal-300/40 p-3 text-teal-200 disabled:opacity-50" onClick={()=>onlineEdit(true)}>{pending?t('Processing photo…','फ़ोटो तैयार हो रही है…'):t('Remove background with Photoroom','Photoroom से बैकग्राउंड हटाएँ')}</button>
            : <p>{t('Ask the shop for an approval QR to use Photoroom.','Photoroom इस्तेमाल करने के लिए दुकान से अनुमति QR लें।')}</p>}
      </div>}
      {!active && <div className="bg-slate-950/40 border border-teal-300/20 p-3 rounded-xl">
        <button type="button" className="w-full bg-teal-300 text-slate-950 rounded-lg py-3 font-bold disabled:opacity-50" disabled={loading} onClick={automatic}>{t('Auto prepare · Free','ऑटो सुधार · मुफ्त')}</button>
        {!loading && <p className="text-xs mt-2 text-slate-300" data-testid="framing">{framing?t('Face detected · Check headroom and chin','चेहरा मिला · सिर और ठुड्डी देखें'):multiple?t('Several faces found. Crop one person manually.','एक से अधिक चेहरे मिले। एक चेहरा चुनें।'):t('Use the sliders to frame your face manually.','स्लाइडर से चेहरा बीच में लाएं।')}</p>}
      </div>}
      <div className="flex justify-between items-center text-sm">
        <strong>{before?t('Original','मूल फोटो'):t('Print preview','प्रिंट प्रीव्यू')}</strong>
        <button type="button" className="text-teal-300 py-2" aria-pressed={before} onClick={()=>{setBefore(!before);setBrush(false)}}>{before?t('Back to edits','सुधार देखें'):t('Compare original','मूल फोटो देखें')}</button>
      </div>
      <div className={brush?'block':'flex gap-4 items-center'}>
        <canvas ref={preview} width={413} height={531} aria-label="Portrait preview" className={(brush?'w-full max-w-[413px] mx-auto cursor-crosshair':'w-1/2')+' rounded-lg ring-1 ring-white/30'}
          onClick={e=>{
            if(!brush||before||saving||busy)return
            const r=e.currentTarget.getBoundingClientRect()
            const point={x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}
            setSpots(prev=>[...prev.slice(-49),point])
          }}/>
        <div hidden={brush} className="flex-1 space-y-3 text-xs min-w-0">
          {([[t('Zoom','ज़ूम'),zoom,setZoom],[t('Horizontal','दाएं-बाएं'),x,setX],[t('Vertical','ऊपर-नीचे'),y,setY]] as const).map(([label,v,set],i)=><label className="block" key={i}>{label}<input className="block mt-1 w-full accent-teal-300" type="range" min={i?0:100} max={i?100:400} disabled={loading} value={v} onChange={e=>{setSpots([]);set(+e.target.value)}}/></label>)}
        </div>
      </div>
      {before ? <p className="text-xs text-amber-200">{t('Return to edits to save or send.','सेव या भेजने के लिए सुधार पर वापस जाएं।')}</p> : active?null:<>
        <label className="block text-sm">{t('Face brightness','चेहरे की रोशनी')}<output className="float-right text-teal-200">{level}%</output>
          <input type="range" min="0" max="100" value={level} onChange={e=>setLevel(+e.target.value)}/>
        </label>
        <div className="flex flex-wrap gap-3 text-sm">
          {white && <div className="w-full">
            <p className="text-xs text-slate-300 mb-2">{t('Background','बैकग्राउंड')}</p>
            <div className="flex gap-2 flex-wrap">
              {[[t('White','सफेद'),'#ffffff'],[t('Blue','नीला'),'#438bd7'],[t('Original','मूल'),'']].map(([label,color])=>
                <button key={label} type="button" disabled={!!color&&!cutoutImage} aria-pressed={color?cut&&!!cutoutImage&&background===color:!cut||!cutoutImage} className="border rounded-lg py-2 px-3 aria-pressed:border-teal-300 aria-pressed:text-teal-200 border-slate-600" onClick={()=>{setCut(!!color);if(color)setBackground(color)}}>{label}</button>)}
              <label className="flex gap-1 items-center"><input className="w-8 h-8 bg-transparent" type="color" disabled={!cutoutImage} value={background} onChange={e=>{setCut(true);setBackground(e.target.value)}}/>{t('Custom','अपना रंग')}</label>
            </div>
          </div>}
          <label><input type="checkbox" checked={detail} onChange={e=>setDetail(e.target.checked)}/> {t('Denoise, sharpen & balance color','शोर घटाएं, रंग और सफाई सुधारें')}</label>
          <label><input type="checkbox" checked={clean} onChange={e=>setClean(e.target.checked)}/> {t('Reduce dark spots','छोटे दाग हटाएं')}</label>
        </div>
        <div className="flex flex-wrap gap-3 text-sm text-teal-200">
          <button type="button" disabled={loading} aria-pressed={brush} onClick={()=>setBrush(!brush)}>{brush?t('Done','पूरा हुआ'):t('Tap to retouch','दाग पर टैप करें')}</button>
          {!!spots.length && <button type="button" onClick={()=>setSpots(s=>s.slice(0,-1))}>{t('Undo spot','पिछला बदलाव हटाएं')}</button>}
          <button type="button" className="ml-auto" onClick={()=>{setLevel(0);setClean(false);setDetail(false);setCut(false);frame(null);setSpots([]);setBrush(false)}}>{t('Use original','मूल फोटो रखें')}</button>
        </div>
        <p className="text-xs text-slate-400">{brush?t('Tap a small spot on the photo. Changing the crop clears manual edits.','फोटो पर छोटा दाग छुएं। क्रॉप बदलने पर ये बदलाव हटेंगे।'):t('For official IDs, check the rules and keep identifying marks.','सरकारी दस्तावेज़ के लिए नियम देखें और पहचान के निशान रखें।')}</p>
      </>}
      <p className="text-xs text-slate-300">{count} × {layout.width} × {layout.height} mm · A4 · 300 dpi · {t('Print at actual size','असल आकार में प्रिंट करें')}</p>
      <button type="button" disabled={(active&&!approved)||before||loading} className="rounded-xl border border-slate-600 w-full p-3 text-sm disabled:opacity-40" onClick={()=>output(false)}>{t('Download A4 PDF','A4 PDF डाउनलोड करें')}</button>
      <button type="button" disabled={(active&&!approved)||before||loading||busy||saving||!online} className="rounded-xl w-full bg-teal-300 text-slate-950 font-bold p-4 disabled:opacity-40" onClick={()=>output(true)}>{!online?'Counter offline':busy||saving?t('Preparing…','तैयार हो रहा है…'):t('Send '+count+' photos to shop',count+' फोटो दुकान पर भेजें')}</button>
    </>}
    <p className="text-xs text-slate-400">{t('Local edits stay on this device. Online edits send the portrait to the provider shown on the button. The shop receives your PDF when you choose Send.','ऑनलाइन संपादन में फ़ोटो बटन पर दिखाई गई सेवा को भेजी जाती है। भेजने पर PDF दुकान को मिलेगी।')}</p>
  </fieldset>
}
