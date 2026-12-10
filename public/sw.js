// Network-only. Financial data and authenticated responses are never cached.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', () => {})

self.addEventListener('push', event=>{
  event.waitUntil(self.registration.showNotification('帳單雷達', {
    body:'有新的帳務提醒。開啟 App 查看。',
    icon:'/icon-192.png', tag:'bill-radar-alerts'
  }))
})

self.addEventListener('notificationclick', event=>{
  event.notification.close()
  event.waitUntil((async()=>{
    const target=new URL('/#alerts',self.location.origin).href
    const windows=await self.clients.matchAll({ type:'window',includeUncontrolled:true })
    const existing=windows.find(client=>new URL(client.url).origin===self.location.origin)
    if (existing) {
      await existing.focus()
      await existing.navigate(target)
    } else await self.clients.openWindow(target)
  })())
})
