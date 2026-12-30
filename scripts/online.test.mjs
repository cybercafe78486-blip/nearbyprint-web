import assert from 'node:assert/strict'
import test from 'node:test'
import handler from '../api/portrait.js'
test('portrait endpoint requires configured service, explicit consent and owner or single-use grant',async t=>{
  const body={shopId:'bihar',code:'1'.repeat(32),consent:true,image:Buffer.concat([Buffer.from([255,216,255]),Buffer.alloc(512),Buffer.from([255,217])]).toString('base64')}
  const request=async (fields={},headers={})=>{
    const res={setHeader(){},status(n){this.code=n;return this},json(){},send(data){this.data=data}}
    await handler({method:'POST',body:{...body,...fields},headers:{'content-type':'application/json',...headers}},res)
    return res.code
  }
  delete process.env.OPENAI_API_KEY
  assert.equal(await request(),503)
  Object.assign(process.env,{OPENAI_API_KEY:'test-only',VITE_SUPABASE_URL:'https://test.invalid',VITE_SUPABASE_ANON_KEY:'mock',OPENAI_SHOP_ID:'bihar'})
  let used=false,calls=0
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    if(url.endsWith('/consume_portrait_code')){
      const ok=!used;used=true;return Response.json(ok)
    }
    if(url.endsWith('/user'))return Response.json({id:'abc'})
    if(url.includes('/shops?'))return Response.json([])
    assert.equal(url,'https://api.openai.com/v1/images/edits')
    assert.equal(options.body.get('model'),'gpt-image-2.5-sunburst')
    assert.equal(options.body.get('image[]').type,'image/jpeg')
    calls++
    return Response.json({data:[{b64_json:body.image}]})
  })
  assert.equal(await request({consent:false}),403)
  assert.equal(await request({shopId:'other'}),403)
  assert.equal(await request({code:''}),403)
  assert.equal(await request({image:'bad'}),400)
  assert.equal(await request({},{authorization:'Bearer other'}),403)
  assert.equal(calls,0)
  assert.equal(await request(),200)
  assert.equal(await request(),403)
  assert.equal(calls,1)
})
