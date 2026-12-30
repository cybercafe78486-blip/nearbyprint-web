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

// Conservative neutral balance and edge-aware smoothing on the final print crop.
export function polish(data:Uint8ClampedArray,w:number,h:number){
  let red=0,green=0,blue=0,n=0
  for(let i=0;i<data.length;i+=16){
    if(data[i+3]<250)continue
    const r=data[i],g=data[i+1],b=data[i+2]
    if(Math.min(r,g,b)>115 && Math.max(r,g,b)<249 && Math.max(r,g,b)-Math.min(r,g,b)<34){
      red+=r;green+=g;blue+=b;n++
    }
  }
  const neutral=(red+green+blue)/3
  const gains=[red,green,blue].map(c=>n>120?Math.min(1.055,Math.max(.945,1+.65*(neutral/c-1))):1)
  const src=data.slice(),neighbors=[-4,4,-w*4,w*4]
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const i=(y*w+x)*4
    if(src[i+3]<245)continue
    for(let c=0;c<3;c++){
      const v=src[i+c]
      let sum=v,weight=1,all=0
      for(const offset of neighbors){
        const j=i+offset
        const u=src[j+3]<245?v:src[j+c]
        const k=1/(1+(v-u)*(v-u)/100)
        sum+=u*k;weight+=k;all+=u
      }
      const edge=v-all/4
      const adjusted=Math.abs(edge)<9?v*.42+.58*sum/weight:v+Math.max(-8,Math.min(8,edge*.23))
      data[i+c]=adjusted*(1+(gains[c]-1)*Math.min(1,(255-v)/42))
    }
  }
}
