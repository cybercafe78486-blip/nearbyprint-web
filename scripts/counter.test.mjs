import assert from 'node:assert/strict'
import test from 'node:test'
import {documentPath,estimate} from '../src/lib/counter.ts'
import {buildPdfFromCanvases} from '../src/lib/pdfBuilder.ts'
const base='https://demo.example'
const root=base+'/storage/v1/object/public/temp_docs/'
test('accept portal paths and reject foreign or nested keys',()=>{
  assert.equal(documentPath(root+'shop/123_file.pdf',base,'shop'),'shop/123_file.pdf')
  for(const raw of [root+'other/123_file.pdf',root+'shop/12_a%2Fb',root+'shop/12_a%5Cb',root+'shop/../123_a',root.replace('demo','evil')+'shop/123_file.pdf',base+'/shop/123_a'])
    assert.throws(()=>documentPath(raw,base,'shop'))
})
test('quote rounds to paise and checks quantities',()=>{
  assert.equal(estimate(3,2,1.25),'₹7.50')
  assert.equal(estimate(1.5,2,1),'—')
  assert.equal(estimate(1,2,NaN),'—')
})
test('A4 media box and 300 dpi dimensions using synthetic encoder',async()=>{
  const canvas={width:2480,height:3508,toBlob:cb=>cb(new Blob(['fixture']))}
  const pdf=await buildPdfFromCanvases([{canvas,widthPt:210*72/25.4,heightPt:297*72/25.4}])
  const body=await pdf.text()
  assert.ok(body.includes('/MediaBox [0 0 595.28 841.89]'))
  assert.ok(body.includes('/Width 2480') && body.includes('/Height 3508'))
})
