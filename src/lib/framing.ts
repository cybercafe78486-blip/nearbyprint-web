export type Framing={zoom:number;x:number;y:number}
type Face={xCenter:number;yCenter:number;width:number;height:number}
export function frameFace(w:number,h:number,face:Face):Framing{
  const ratio=35/45
  const width=Math.min(w,h*ratio)
  const target=Math.max(w*face.width/.48,h*face.height*ratio/.39)
  const zoom=Math.max(100,Math.min(400,Math.round(100*width/target)))
  const cw=width*100/zoom,ch=cw/ratio
  const offset=(n:number,d:number)=>d<1?50:Math.round(Math.min(100,Math.max(0,n*100/d)))
  return {zoom,x:offset(w*face.xCenter-cw*.5,w-cw),y:offset(h*face.yCenter-ch*.47,h-ch)}
}
export async function detectPortrait(img:HTMLImageElement){
  const {FaceDetection}=await import('@mediapipe/face_detection')
  const detector=new FaceDetection({locateFile:name=>'/mediapipe/'+(name.startsWith('selfie_')?'selfie_segmentation':'face_detection')+'/'+name})
  detector.setOptions({model:'short',minDetectionConfidence:.55})
  const canvas=document.createElement('canvas')
  const scale=Math.min(1,800/Math.max(img.width,img.height))
  canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale)
  canvas.getContext('2d')!.drawImage(img,0,0,canvas.width,canvas.height)
  const faces:Face[]=[]
  detector.onResults(result=>{
    for(const d of result.detections||[]){
      const b=d.boundingBox
      if(b?.width>0&&b.height>0&&Number.isFinite(b.xCenter+b.yCenter))faces.push(b)
    }
  })
  try{
    await detector.send({image:canvas})
    return {multiple:faces.length>1,frame:faces.length===1?frameFace(img.width,img.height,faces[0]):null}
  }finally{await detector.close()}
}
