import assert from 'node:assert/strict'
import { test } from 'node:test'
import { replaceFile } from './replace-file.js'

function failing(times,code) {
  let calls=0
  const rename=()=>{ if (calls++<times) throw Object.assign(new Error(code),{ code }) }
  return { rename,calls:()=>calls }
}

test('replacing a file waits out a temporary Windows lock', ()=>{
  const waits=[],target=failing(2,'EPERM')
  replaceFile('a','b',{ rename:target.rename,wait:ms=>waits.push(ms),platform:'win32' })
  assert.equal(target.calls(),3)
  assert.deepEqual(waits,[10,20])
})

test('replacing a file reports lasting locks, other errors and other platforms', ()=>{
  const lasting=failing(Infinity,'EBUSY')
  assert.throws(()=>replaceFile('a','b',{ rename:lasting.rename,wait:()=>{},platform:'win32' }),{ code:'EBUSY' })
  assert.equal(lasting.calls(),7)
  for (const [code,platform] of [['ENOSPC','win32'],['EPERM','linux']]) {
    const target=failing(1,code)
    assert.throws(()=>replaceFile('a','b',{ rename:target.rename,wait:()=>assert.fail('不應重試'),platform }),{ code })
    assert.equal(target.calls(),1)
  }
})
