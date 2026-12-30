// Refine only uncertain matte pixels using nearby pixels of similar colour.
export function refineMask(mask:Uint8ClampedArray,rgb:Uint8ClampedArray,w:number,h:number){
  const original=mask.slice()
  const step=Math.max(2,Math.round(Math.max(w,h)/260))
  const neighbors=[-step,step,-step*w,step*w,-step*w-step,-step*w+step,step*w-step,step*w+step]
  for(let y=step;y<h-step;y++)for(let x=step;x<w-step;x++){
    const i=4*(y*w+x),a=original[i+3]
    if(a<4||a>251)continue
    let sum=a*2,weight=2
    for(const n of neighbors){
      const j=i+n*4
      const d=Math.abs(rgb[i]-rgb[j])+Math.abs(rgb[i+1]-rgb[j+1])+Math.abs(rgb[i+2]-rgb[j+2])
      const similarity=1/(1+d*d/1200)
      sum+=original[j+3]*similarity;weight+=similarity
    }
    const refined=sum/weight
    mask[i+3]=refined*(.8+.2*(refined/255)*(3-2*refined/255))
  }
}

// Edge-only sharpening preserves the original portrait colour and avoids smoothing identity details.
export function polish(data:Uint8ClampedArray,w:number,h:number){
  const src=data.slice()
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const i=(y*w+x)*4
    if(src[i+3]<245)continue
    for(let c=0;c<3;c++){
      const center=src[i+c]
      const blur=(src[i-4+c]+src[i+4+c]+src[i-w*4+c]+src[i+w*4+c])/4
      const edge=center-blur
      if(Math.abs(edge)>2)data[i+c]=Math.max(0,Math.min(255,center+Math.max(-5,Math.min(5,edge*.32))))
    }
  }
}
