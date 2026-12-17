const IDLE_TIMEOUT_MS = 5000
const NO_IDLE_CALLBACK_DELAY_MS = 2000

const whenPageLoaded = () =>
  new Promise<void>((resolve) => {
    if (document.readyState === 'complete') {
      resolve()
      return
    }
    window.addEventListener('load', () => resolve(), { once: true })
  })

const whenMainThreadIdle = () =>
  new Promise<void>((resolve) => {
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(() => resolve(), { timeout: IDLE_TIMEOUT_MS })
      return
    }
    setTimeout(resolve, NO_IDLE_CALLBACK_DELAY_MS)
  })

export const whenBrowserIdle = async () => {
  await whenPageLoaded()
  await whenMainThreadIdle()
}
