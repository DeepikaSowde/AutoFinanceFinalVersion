// Meta Pixel and Google tag for the public demo page only, so the ad
// platforms can count leads. Nothing loads unless the IDs are set:
//   VITE_META_PIXEL_ID          e.g. 123456789012345
//   VITE_GOOGLE_TAG_ID          e.g. AW-123456789 (or G-XXXX)
//   VITE_GOOGLE_LEAD_SEND_TO    optional Google Ads conversion, e.g. AW-123456789/AbC-dEfGhI
//   VITE_GOOGLE_VERIFIED_SEND_TO optional conversion for a verified email

const PIXEL = import.meta.env.VITE_META_PIXEL_ID
const GTAG = import.meta.env.VITE_GOOGLE_TAG_ID
let started = false

const addScript = (src) => {
  const script = document.createElement('script')
  script.async = true
  script.src = src
  document.head.appendChild(script)
}

export const startAdTracking = () => {
  if (started || typeof window === 'undefined') return
  started = true

  if (PIXEL && !window.fbq) {
    const fbq = function (...args) {
      if (fbq.callMethod) fbq.callMethod(...args)
      else fbq.queue.push(args)
    }
    fbq.push = fbq
    fbq.loaded = true
    fbq.version = '2.0'
    fbq.queue = []
    window.fbq = fbq
    window._fbq = fbq
    addScript('https://connect.facebook.net/en_US/fbevents.js')
    window.fbq('init', PIXEL)
    window.fbq('track', 'PageView')
  }

  if (GTAG && !window.gtag) {
    window.dataLayer = window.dataLayer || []
    window.gtag = function () {
      // gtag needs the arguments object itself
      window.dataLayer.push(arguments)
    }
    addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GTAG)}`)
    window.gtag('js', new Date())
    window.gtag('config', GTAG)
  }
}

// The form was sent (email not yet verified).
export const trackLead = () => {
  window.fbq?.('track', 'Lead')
  window.gtag?.('event', 'generate_lead')
  if (import.meta.env.VITE_GOOGLE_LEAD_SEND_TO) window.gtag?.('event', 'conversion', { send_to: import.meta.env.VITE_GOOGLE_LEAD_SEND_TO })
}

// The email was verified and the demo created: the lead worth paying for.
export const trackVerified = () => {
  window.fbq?.('track', 'CompleteRegistration')
  window.gtag?.('event', 'sign_up')
  if (import.meta.env.VITE_GOOGLE_VERIFIED_SEND_TO) window.gtag?.('event', 'conversion', { send_to: import.meta.env.VITE_GOOGLE_VERIFIED_SEND_TO })
}

// Where the visitor came from: utm_* from the ad link, the click ids, the referrer.
export const readAdSource = () => {
  const params = new URLSearchParams(window.location.search)
  const utm = {}
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid']) {
    const value = params.get(key)
    if (value) utm[key] = value
  }
  if (document.referrer && !document.referrer.startsWith(window.location.origin)) utm.referrer = document.referrer
  let source = utm.utm_source || ''
  if (!source && utm.fbclid) source = 'facebook'
  if (!source && utm.gclid) source = 'google'
  if (!source && /facebook|instagram|fb\.com/i.test(utm.referrer || '')) source = 'facebook'
  if (!source && /google\./i.test(utm.referrer || '')) source = 'google'
  return { source, utm }
}
