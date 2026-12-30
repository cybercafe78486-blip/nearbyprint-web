import test from 'node:test'
import assert from 'node:assert/strict'
import {frameFace} from '../src/lib/framing.ts'
import {polish} from '../src/lib/polish.ts'
test('room above sample face and bounded crop',()=>{
 const {zoom,x,y}=frameFace(512,512,{xCenter:.44,yCenter:.249,width:.181,height:.181})
 assert.ok(zoom>180 && zoom<215 && x>=0 && x<=100 && y>=0 && y<8)
})
test('polish preserves transparency',()=>{
 const pixels=new Uint8ClampedArray(400).fill(120)
 pixels[203]=0
 polish(pixels,10,10)
 assert.equal(pixels[203],0)
 assert.equal(pixels[207],120)
})
