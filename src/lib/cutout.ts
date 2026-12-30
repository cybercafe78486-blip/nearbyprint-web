import {refineMask} from './polish'
export async function cutout(image: HTMLImageElement,transparent=false): Promise<Blob> {
  const { SelfieSegmentation } = await import('@mediapipe/selfie_segmentation')
  const model = new SelfieSegmentation({locateFile: name => '/mediapipe/'+(name.startsWith('face_detection')?'face_detection':'selfie_segmentation')+'/'+name})
  model.setOptions({modelSelection: 0})
  const input = document.createElement('canvas')
  const scale = Math.min(1, 2048 / Math.max(image.naturalWidth, image.naturalHeight))
  input.width = Math.round(image.naturalWidth * scale)
  input.height = Math.round(image.naturalHeight * scale)
  input.getContext('2d')!.drawImage(image,0,0,input.width,input.height)
  const output = input.cloneNode() as HTMLCanvasElement
  const ctx = output.getContext('2d')!
  let complete = false
  model.onResults(result => {
    ctx.drawImage(result.segmentationMask,0,0,input.width,input.height)
    const sample=document.createElement('canvas')
    sample.width=sample.height=32
    const small=sample.getContext('2d')!
    small.drawImage(output,0,0,32,32)
    const mask=small.getImageData(0,0,32,32).data
    let subject=0
    for(let i=3;i<mask.length;i+=4) if(mask[i]>128)subject++
    if(subject<30)return
    if(transparent){
      const matte=ctx.getImageData(0,0,input.width,input.height)
      const rgb=input.getContext('2d')!.getImageData(0,0,input.width,input.height)
      refineMask(matte.data,rgb.data,input.width,input.height)
      ctx.putImageData(matte,0,0)
    }
    ctx.globalCompositeOperation = 'source-in'
    ctx.drawImage(input,0,0)
    if(transparent){complete=true;return}
    ctx.globalCompositeOperation = 'destination-over'
    ctx.fillStyle = 'white'
    ctx.fillRect(0,0,input.width,input.height)
    complete = true
  })
  try {
    await model.send({image: input})
    if (!complete) throw Error('Missing mask')
    return await new Promise<Blob>((resolve,reject)=>output.toBlob(b=>b ? resolve(b) : reject()))
  } finally { await model.close() }
}
