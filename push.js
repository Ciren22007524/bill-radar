import { createHash } from 'node:crypto'
import webPush from 'web-push'
import { requireInput } from './finance.js'

const providers = new Set(['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','wns2.notify.windows.com'])
const decode = (value,length) => typeof value==='string' && /^[A-Za-z0-9_-]+={0,2}$/.test(value) && Buffer.from(value,'base64url').length===length

export function deviceInput(input,remove=false) {
  requireInput(typeof input?.endpoint==='string' && input.endpoint.length<=2048,'裝置推播端點無效')
  let endpoint
  try { endpoint=new URL(input.endpoint) } catch { requireInput(false,'裝置推播端點無效') }
  requireInput(endpoint.protocol==='https:' && !endpoint.port && !endpoint.username && !endpoint.password && !endpoint.hash &&
    (providers.has(endpoint.hostname) || /^wns[0-9]+[a-z0-9.-]*\.notify\.windows\.com$/.test(endpoint.hostname) ||
      /^[a-z0-9-]+\.push\.apple\.com$/.test(endpoint.hostname)),'此瀏覽器的推播服務目前未支援')
  const id=createHash('sha256').update(endpoint.href).digest('base64url')
  if (remove) return { id }
  const { p256dh,auth }=input.keys || {}
  requireInput(decode(p256dh,65) && decode(auth,16),'裝置推播金鑰無效')
  return { id,subscription:{ endpoint:endpoint.href,keys:{ p256dh,auth } } }
}

export function configurePush(env,enabled) {
  if (!enabled || !env.BILL_RADAR_PUSH_PUBLIC_KEY || !env.BILL_RADAR_PUSH_PRIVATE_KEY || !env.BILL_RADAR_PUSH_CONTACT) return null
  const publicKey=env.BILL_RADAR_PUSH_PUBLIC_KEY
  // Validate once at startup and keep the private key out of API responses.
  webPush.setVapidDetails(env.BILL_RADAR_PUSH_CONTACT,publicKey,env.BILL_RADAR_PUSH_PRIVATE_KEY)
  return {
    publicKey,
    send:subscription=>webPush.sendNotification(subscription,null, { TTL:3600, timeout:10000, topic:'bill-radar', urgency:'normal' })
  }
}
