import test from 'node:test'
import assert from 'node:assert/strict'
import {enhancePortrait} from '../src/lib/portrait.ts'
function sample(){
 const img=new Uint8ClampedArray(64*64*4).fill(255)
 for(let y=6;y<56;y++)for(let x=6;x<56;x++)img.set([147,105,89,255],(y*64+x)*4)
 return img
}
const mid=(32*64+32)*4
test('lift face midtones, keep white backdrop and transparency',()=>{
 const img=sample()
 enhancePortrait(img,64,64,78,false,[])
 assert.ok(img[mid]>172 && img[mid]<247)
 assert.deepEqual([...img.slice(0,4)],[255,255,255,255])
 assert.equal(img[mid+3],255)
})
test('reduce isolated flecks while preserving broad marks',()=>{
 const img=sample()
 img.set([115,73,57,255],mid)
 for(let y=10;y<45;y++)img.set([105,63,47,255],(y*64+19)*4)
 enhancePortrait(img,64,64,0,true,[])
 assert.ok(img[mid]>125)
 assert.equal(img[(32*64+19)*4],105)
})
test('original mode is lossless and manual correction is local',()=>{
 const img=sample();img.set([25,20,18,255],mid)
 const orig=img.slice()
 enhancePortrait(img,64,64,0,false,[])
 assert.deepEqual(img,orig)
 enhancePortrait(img,64,64,0,false,[{x:.5,y:.5}])
 assert.ok(img[mid]>120)
 assert.equal(img[mid+44],orig[mid+44])
})
