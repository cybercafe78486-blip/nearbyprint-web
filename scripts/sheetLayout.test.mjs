import test from 'node:test'
import assert from 'node:assert/strict'
import {sheetLayout} from '../src/lib/sheetLayout.ts'
test('six across the top of A4 with equal safe margins',()=>{
 const s=sheetLayout(6,true)
 assert.equal(s.boxes.length,6)
 assert.deepEqual(s.boxes.map(b=>b.left),[6.75,39.75,72.75,105.75,138.75,171.75])
 assert.ok(s.boxes.every(b=>b.top===5))
 assert.equal(s.width*45,s.height*35)
 assert.equal(s.boxes[5].left+s.width,210-6.75)
})
test('standard 4 and 6 retain 35 by 45 mm',()=>{
 for(const count of [4,6]){
 const s=sheetLayout(count,false)
 assert.equal(s.width,35);assert.equal(s.height,45)
 assert.equal(s.boxes[count-1].top,58)
 }
})
