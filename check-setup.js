import { checkStorage, deploymentSettings } from './deployment.js'
import { configurePush } from './push.js'

try {
  const settings=await deploymentSettings(process.env)
  configurePush(process.env,settings.mode==='gmail' && settings.config.origin.startsWith('https:'))
  checkStorage(settings.directory)
  console.log('部署預檢通過（'+settings.mode+' 模式）')
  if (settings.mode==='gmail') console.log('Gmail 來源、解析器、OAuth 本地設定與資料目錄檢查完成。實際授權可透過試跑驗證。')
} catch (error) {
  console.error(error.message)
  process.exitCode=1
}
