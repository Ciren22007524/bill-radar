import { renameSync } from 'node:fs'

const locked=new Set(['EPERM','EACCES','EBUSY'])
const delays=[10,20,40,80,160,320]
const sleep=ms=>Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,ms)

// Windows 上，防毒或備份軟體短暫開啟目標檔時 rename 會失敗；短暫重試，仍失敗就丟出原錯誤
export function replaceFile(from,to,{ rename=renameSync,wait=sleep,platform=process.platform }={}) {
  for (let attempt=0;;attempt++) {
    try { return rename(from,to) }
    catch (error) {
      if (platform!=='win32' || !locked.has(error.code) || attempt>=delays.length) throw error
      wait(delays[attempt])
    }
  }
}
