import { useEffect, useRef, useState } from 'react'
import { normaliseWebsiteSmsMobile, WEBSITE_SMS_CONSENT_VERSION, WEBSITE_SMS_CONSENT_WORDING } from '../lib/websiteSmsConsent.js'
import { CONTACT } from '../config/contact.js'
import { getAttribution, newEventId, trackLead } from '../lib/metaPixel.js'

// Posts to the Netlify Form "service-enquiry" (registered statically in /forms/index.html).
// Same fields as the Phase 1 pages, so the existing n8n notifier handles it unchanged.
// The verified Netlify event handles CRM consent after the enquiry is saved; signup/Stripe is unchanged.
const SERVICES = ['Website Machine', 'AI Receptionist', 'Product Video Ads', 'Business Automation', 'Not sure']
const PACKAGES = {
  'Website Machine': ['One-page website', 'Website with booking or enquiry system', 'Larger or custom website', 'Not sure yet'],
  'AI Receptionist': ['AI receptionist with business number', 'Receptionist plus website', 'Not sure yet'],
  'Product Video Ads': ['Single product advert', 'Several adverts', 'Not sure yet'],
  'Business Automation': ['Enquiry & follow-up automation', 'Custom workflow', 'Not sure yet'],
  'Not sure': ['Not sure yet'],
}
export const PRESELECT_EVENT = 'nsai:preselect'

// Lets other pages deep-link into the form, e.g. /?service=website#enquiry
// from the /electricians and /hotels free mockup CTAs.
const SERVICE_PARAMS = {
  website: 'Website Machine',
  receptionist: 'AI Receptionist',
  'video-ads': 'Product Video Ads',
  automation: 'Business Automation',
}
function serviceFromUrl() {
  if (typeof window === 'undefined') return 'Not sure'
  const key = new URLSearchParams(window.location.search).get('service')
  return SERVICE_PARAMS[key] || 'Not sure'
}

export default function ServiceEnquiryForm() {
  const [service, setService] = useState(serviceFromUrl)
  const [pkg, setPkg] = useState(() => {
    const s = serviceFromUrl()
    return PACKAGES[s][PACKAGES[s].length - 1]
  })
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')
  const formRef = useRef(null)
  const smsOptInRef = useRef(null)

  useEffect(() => {
    const on = (e) => {
      const s = e.detail
      if (SERVICES.includes(s)) {
        setService(s)
        setPkg(PACKAGES[s][PACKAGES[s].length - 1])
      }
    }
    window.addEventListener(PRESELECT_EVENT, on)
    return () => window.removeEventListener(PRESELECT_EVENT, on)
  }, [])

  async function onSubmit(e) {
    e.preventDefault()
    setError('')
    const f = formRef.current
    const fd = new FormData(f)
    if (fd.get('bot-field')) return
    const name = String(fd.get('name') || '').trim()
    const biz = String(fd.get('business_name') || '').trim()
    const email = String(fd.get('email') || '').trim()
    if (!name || !biz) return setError('Please add your name and business name.')
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return setError('Please enter a valid email address.')

    if (fd.get('sms_opt_in') === WEBSITE_SMS_CONSENT_VERSION && service === 'Website Machine') {
      const mobile = normaliseWebsiteSmsMobile(fd.get('phone'))
      if (!mobile) {
        return setError('Enter your UK mobile number for texts, or untick the optional SMS box.')
      }
      if (!globalThis.crypto?.randomUUID) return setError('This browser cannot save the SMS choice. Untick it to send your enquiry without texts.')
      if (smsOptInRef.current?.mobile !== mobile) smsOptInRef.current = { mobile, id: crypto.randomUUID() }
      fd.set('sms_opt_in_ref', smsOptInRef.current.id)
    } else {
      fd.delete('sms_opt_in')
      fd.delete('sms_opt_in_ref')
      smsOptInRef.current = null
    }

    let attr = {}
    try { attr = JSON.parse(getAttribution() || '{}') || {} } catch { attr = {} }
    ;['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid'].forEach((k) => fd.set(k, attr[k] || ''))
    fd.set('referrer', (document.referrer || '').slice(0, 300))
    fd.set('source_page', location.pathname)
    fd.set('form-name', 'service-enquiry')

    setStatus('sending')
    try {
      const res = await fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(fd).toString(),
      })
      if (!res.ok) throw new Error('http ' + res.status)
      trackLead(newEventId('enquiry'), { content_name: 'service-enquiry' }) // no-op unless the visitor accepted ad cookies
      setStatus('done')
    } catch {
      setStatus('idle')
      setError(`Sorry, that didn't send. Please try again, or call us on ${CONTACT.phoneDisplay}.`)
    }
  }

  if (status === 'done') {
    return (
      <div className="formcard thanks" role="status">
        <h3>Thanks — we&rsquo;ve got your enquiry.</h3>
        <p>We&rsquo;ll review it and reply by email. No payment is taken at this stage.</p>
      </div>
    )
  }

  return (
    <form ref={formRef} className="formcard" name="service-enquiry" method="POST" onSubmit={onSubmit} noValidate>
      <input type="hidden" name="form-name" value="service-enquiry" />
      <p className="hp" aria-hidden="true"><label>Leave this empty <input name="bot-field" tabIndex={-1} autoComplete="off" /></label></p>
      <div className="fgrid">
        <div><label htmlFor="h-name">Your name</label><input id="h-name" name="name" autoComplete="name" required /></div>
        <div><label htmlFor="h-biz">Business name</label><input id="h-biz" name="business_name" autoComplete="organization" required /></div>
        <div><label htmlFor="h-email">Email</label><input id="h-email" name="email" type="email" inputMode="email" autoComplete="email" required /></div>
        <div><label htmlFor="h-phone">Phone <small>(optional)</small></label><input id="h-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" /></div>
        <div>
          <label htmlFor="h-svc">Service</label>
          <select id="h-svc" name="service" value={service} onChange={(e) => { setService(e.target.value); setPkg(PACKAGES[e.target.value].slice(-1)[0]) }}>
            {SERVICES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="h-pkg">What do you need?</label>
          <select id="h-pkg" name="package" value={pkg} onChange={(e) => setPkg(e.target.value)}>
            {PACKAGES[service].map((p) => <option key={p}>{p}</option>)}
          </select>
        </div>
      </div>
      <div style={{ marginTop: 14 }}>
        <label htmlFor="h-msg">Tell us a little about it <small>(optional)</small></label>
        <textarea id="h-msg" name="message" />
      </div>
      {service === 'Website Machine' && (
        <div className="sms-opt-in">
          <label htmlFor="h-sms-opt-in">
            <input id="h-sms-opt-in" name="sms_opt_in" type="checkbox" value={WEBSITE_SMS_CONSENT_VERSION} aria-describedby="h-sms-opt-in-note" />
            <span>{WEBSITE_SMS_CONSENT_WORDING}</span>
          </label>
          <small id="h-sms-opt-in-note">Optional. Use a UK mobile you control. Reply STOP to opt out.</small>
        </div>
      )}
      {error && <p className="ferr" role="alert">{error}</p>}
      <button className="btn btn-primary full" type="submit" disabled={status === 'sending'}>
        {status === 'sending' ? 'Sending…' : 'Send enquiry'}
      </button>
      <p className="priv">No payment is taken. We use your details to reply to this enquiry and send offer texts only if you opt in. See our <a href="/privacy/">privacy policy</a>.</p>
    </form>
  )
}
