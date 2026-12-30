// Tone mapping for a 35 x 45 mm portrait. All adjustments are local and reversible.
export type Spot = {x:number; y:number}
const clamp=(n:number)=>Math.min(1,Math.max(0,n))
export function enhancePortrait(data:Uint8ClampedArray,w:number,h:number,level:number,clean:boolean,spots:Spot[]){
  const lum=new Float32Array(w*h)
  const mask=new Float32Array(w*h)
  let weight=0,total=0
  for(let i=0;i<lum.length;i++){
    const j=i*4,r=data[j],g=data[j+1],b=data[j+2]
    const l=lum[i]=.299*r+.587*g+.114*b
    const dx=(i%w/w-.5)/.41,dy=(Math.floor(i/w)/h-.42)/.42
    const zone=clamp(1.7-dx*dx-dy*dy)
    const skin=clamp((r-b+4)/17)*clamp((r-g+9)/12)*clamp((g-b+25)/18)*clamp((105-r+g)/36)
    const m=mask[i]=zone*skin*clamp((l-18)/32)*clamp((250-l)/32)
    weight+=m;total+=l*m
  }
  // Brighten dark midtones more than already well-lit skin. Roll off at white.
  const mean=weight>w*h*.005?total/weight:152
  const strength=level/100
  const boost=16+clamp((200-mean)/112)*79
  const ring=[-4,4,-4*w,4*w,3*w+3,3*w-3,-3*w+3,-3*w-3]
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
    const l=lum[i],m=mask[i],j=i*4
    if(l>=254)continue
    let repair=0
    if(clean && m>.28 && x>=4 && y>=4 && x<w-4 && y<h-4){
      let low=255,high=0,sum=0
      for(const offset of ring){
        const v=lum[i+offset]
        low=Math.min(low,v);high=Math.max(high,v);sum+=v
      }
      // Only isolated dark flecks surrounded by similar tones, never broad edges.
      const diff=sum/8-l
      if(high-low<29 && diff>9 && diff<65 && low>l+3)repair=.84*diff*m
    }
    const v=(l+repair)/255
    const lift=boost*strength*4*v*(1-v)*(.17+.83*m)
    const delta=repair+lift
    for(let c=0;c<3;c++)data[j+c]+=delta
  }
  for(const {x,y} of spots){
    const cx=Math.round(x*w),cy=Math.round(y*h)
    if(cx<10||cy<10||cx>=w-10||cy>=h-10)continue
    const rgb=[0,0,0]
    for(let k=0;k<24;k++){
      const p=4*((cy+Math.round(9*Math.sin(k*Math.PI/12)))*w+cx+Math.round(9*Math.cos(k*Math.PI/12)))
      for(let c=0;c<3;c++)rgb[c]+=data[p+c]/24
    }
    for(let a=-7;a<=7;a++)for(let b=-7;b<=7;b++){
      const p=4*((cy+a)*w+cx+b)
      const alpha=clamp((49-a*a-b*b)/32)*.93
      for(let c=0;c<3;c++)data[p+c]+=alpha*(rgb[c]-data[p+c])
    }
  }
}
