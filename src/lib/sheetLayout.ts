export function sheetLayout(count:number,strip:boolean) {
  const single=count===6 && strip
  const width=single?31.5:35
  const height=width*45/35
  const gap=single?1.5:3
  const cols=single?6:count/2
  const margin=(210-cols*width-(cols-1)*gap)/2
  const boxes=Array.from({length:count},(_,i)=>({
    left:margin+(i%cols)*(width+gap),
    top:(single?5:10)+Math.floor(i/cols)*(height+gap)
  }))
  return {width,height,boxes,cols,single}
}
