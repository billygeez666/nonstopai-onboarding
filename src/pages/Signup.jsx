import { useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import Nav from '../components/Nav.jsx'
import Footer from '../components/Footer.jsx'
import { Button } from '../components/Button.jsx'
import { liveVerticals, getVertical } from '../config/verticals/index.js'
import { newEventId, trackLead, getAttribution } from '../lib/metaPixel.js'

// The niche options are derived from the vertical registry. Only verticals
// with status 'live' appear — which per the registry rule means their
// signupValue has an ACTIVE row in Supabase `pathway_templates`.
// The `value` sent to the backend is the vertical's signupValue (e.g. the
// /food page submits 'takeaway'), which must match pathway_templates.niche.
const NICHES = liveVerticals().map((v) => ({ value: v.signupValue, label: v.shortLabel }))

// "Other Business" is a UI-only option, not a real vertical/niche. No AI
// receptionist pathway exists for arbitrary business types yet, and the
// Phase 9A intake webhook hard-rejects any niche outside the active
// pathway_templates rows (currently just taxi/takeaway) with an HTTP 400.
// So this value is NEVER sent to /api/start-onboarding — selecting it
// routes submission to a separate lead-capture path (see handleSubmit)
// that leaves the Taxi/Takeaway checkout flow completely untouched.
const OTHER_BUSINESS_VALUE = 'other'
const NICHE_OPTIONS = [...NICHES, { value: OTHER_BUSINESS_VALUE, label: 'Other Business' }]

const STYLE_PRESETS = [
  { value: 'professional', label: 'Professional & efficient' },
  { value: 'friendly', label: 'Warm & friendly' },
  { value: 'direct', label: 'Fast & direct' },
]

// Booking sources, grouped. These are business-context answers only — we never
// ask for dispatch API credentials here. Values are stored in projects.booking_method.
const BOOKING_SOURCE_GROUPS = [
  {
    group: 'Over the phone',
    options: [
      { value: 'phone_office', label: 'Customers ring the office' },
      { value: 'phone_mobile', label: 'Customers ring a mobile' },
    ],
  },
  {
    group: 'Online',
    options: [
      { value: 'website', label: 'Our website' },
      { value: 'app', label: 'Our own app' },
    ],
  },
  {
    group: 'Through a dispatch system',
    options: [
      { value: 'dispatch_icabbi', label: 'iCabbi' },
      { value: 'dispatch_autocab', label: 'Autocab' },
      { value: 'dispatch_taxicaller', label: 'TaxiCaller' },
      { value: 'dispatch_other', label: 'Another dispatch system' },
    ],
  },
  {
    group: 'Something else',
    options: [
      { value: 'walk_in', label: 'Walk-ins and repeat customers' },
      { value: 'other', label: 'Other' },
    ],
  },
]

// FOOD OS (niche 'takeaway') asks where orders come from instead of the taxi
// dispatch options above. Values are stored in projects.booking_method too.
const FOOD_ORDER_SOURCES = [
  { value: 'phone', label: 'Phone' },
  { value: 'just_eat', label: 'Just Eat' },
  { value: 'uber_eats', label: 'Uber Eats' },
  { value: 'deliveroo', label: 'Deliveroo' },
  { value: 'own_website_app', label: 'Own website/app' },
  { value: 'walk_in', label: 'Walk-ins' },
]
const FOOD_NICHE = 'takeaway'

function defaultBookingMethod(niche) {
  return niche === FOOD_NICHE ? FOOD_ORDER_SOURCES[0].value : 'phone_office'
}

// Price recaps shown above the payment button. /api/start-onboarding always
// charges the SETUP_PRICE_ID + SUBSCRIPTION_PRICE_ID pair, i.e. the AI
// Receptionist Business package — so that is the default recap. A ?package=
// (or ?plan=) URL param can name another homepage package; only the
// checkout-backed one can be paid online.
const CHECKOUT_PACKAGE = 'business'
const PACKAGES = {
  business: {
    name: 'AI Receptionist Business package',
    price: '£299 setup + £99/month including website and number',
  },
  starter: { name: 'Website Starter', price: '£99 one-off' },
  growth: { name: 'Growth', price: '£199 setup + £50/month' },
}

// Dashboard is deliberately excluded — it does not exist yet.
const BOOKING_DELIVERY = [
  { value: 'sms', label: 'By SMS' },
  { value: 'email', label: 'By email' },
  { value: 'decide_together', label: "We'll decide together" },
]

// Sources that need a free-text follow-up to be useful to us.
const NEEDS_DETAIL = ['dispatch_other', 'other']
// Sources where knowing the current site helps us build the new one.
const NEEDS_WEBSITE = ['website', 'app', 'own_website_app']

const initialForm = {
  business_name: '',
  contact_name: '',
  contact_email: '',
  contact_phone: '',
  // Empty on plain /signup so the visitor must pick a business type.
  niche: NICHES.length === 1 ? NICHES[0].value : '',
  city: '',
  business_address: '',
  business_description: '',
  transfer_number: '',
  opening_hours: '',
  booking_required: true,
  style_preset: 'professional',
  booking_method: 'phone_office',
  booking_method_detail: '',
  booking_method_website: '',
  keep_existing_number: true,
  answering_247: true,
  booking_delivery: 'sms',
}

function Field({ label, hint, children, htmlFor }) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="block font-mono text-[11px] tracking-widest text-paper-faint mb-2"
      >
        {label}
      </label>
      {children}
      {hint && <p className="text-paper-faint text-xs mt-1.5">{hint}</p>}
    </div>
  )
}

const inputClass =
  'w-full rounded-xl border border-ink-line bg-ink-surface px-4 py-3.5 text-[15px] text-paper placeholder:text-paper-faint focus:border-signal focus:outline-none transition-colors'

export default function Signup() {
  // /signup/:vertical pre-selects and locks the industry (e.g. /signup/food
  // locks the niche to 'takeaway'). Plain /signup keeps the dropdown open.
  const { vertical: verticalSlug } = useParams()
  const lockedVertical = (() => {
    if (!verticalSlug) return null
    const v = getVertical(verticalSlug)
    return v && v.status === 'live' ? v : null
  })()

  const [searchParams] = useSearchParams()
  const requestedPackage = (searchParams.get('package') || searchParams.get('plan') || '').toLowerCase()
  const packageKey = PACKAGES[requestedPackage] ? requestedPackage : CHECKOUT_PACKAGE
  const selectedPackage = PACKAGES[packageKey]
  const packagePayableOnline = packageKey === CHECKOUT_PACKAGE

  const [form, setForm] = useState(() => {
    const niche = lockedVertical ? lockedVertical.signupValue : initialForm.niche
    return { ...initialForm, niche, booking_method: defaultBookingMethod(niche) }
  })
  const [otherBusinessType, setOtherBusinessType] = useState('')
  const [status, setStatus] = useState('idle') // idle | submitting | error | submitted
  const [error, setError] = useState('')

  const nicheLocked = !!lockedVertical || NICHES.length === 1
  const isOtherBusiness = form.niche === OTHER_BUSINESS_VALUE
  const isFood = form.niche === FOOD_NICHE
  // Website-only packages aren't wired to online checkout, so block payment
  // rather than charge the AI Receptionist price for them.
  const paymentBlocked = !isOtherBusiness && !lockedVertical && !packagePayableOnline

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }))
  }

  // Switching business type swaps the booking/order source list, so reset
  // the answer to that list's default.
  function updateNiche(value) {
    setForm((f) => ({
      ...f,
      niche: value,
      booking_method: defaultBookingMethod(value),
      booking_method_detail: '',
      booking_method_website: '',
    }))
  }

  // "Other Business" leads: captured via Netlify Forms (no code/API keys/DB
  // needed) instead of the paid checkout flow, since no receptionist
  // pathway exists yet for a custom business type. Entirely separate branch
  // from the Taxi/Takeaway path below, which is untouched.
  async function submitOtherBusinessLead() {
    const eventId = newEventId()
    const body = new URLSearchParams({
      'form-name': 'other-business-lead',
      business_name: form.business_name,
      contact_name: form.contact_name,
      contact_email: form.contact_email,
      contact_phone: form.contact_phone,
      city: form.city,
      business_type_other: otherBusinessType,
      business_description: form.business_description,
      opening_hours: form.opening_hours,
      transfer_number: form.transfer_number,
      event_id: eventId,
      attribution: getAttribution(),
    })

    const res = await fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    })

    if (!res.ok) {
      throw new Error('Something went wrong. Please try again.')
    }

    // Meta Lead fires ONLY after the submission was accepted (2xx).
    trackLead(eventId, { content_name: 'other-business-lead' })

    setStatus('submitted')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (paymentBlocked) return
    setStatus('submitting')
    setError('')

    try {
      if (isOtherBusiness) {
        await submitOtherBusinessLead()
        return
      }

      const res = await fetch('/api/start-onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })

      const data = await res.json()

      if (!res.ok || !data.checkout_url) {
        throw new Error(data.message || 'Something went wrong. Please try again.')
      }

      window.location.href = data.checkout_url
    } catch (err) {
      setStatus('error')
      setError(err.message || 'Something went wrong. Please try again.')
    }
  }

  // "Other Business" leads don't go through checkout — show a plain
  // confirmation instead of redirecting to Stripe. Taxi/Takeaway still
  // redirect via window.location.href in handleSubmit above and never
  // reach this branch.
  if (status === 'submitted') {
    return (
      <div className="min-h-dvh flex flex-col">
        <Nav />
        <main className="flex-1">
          <section className="max-w-xl mx-auto px-5 sm:px-8 pt-14 pb-20 text-center">
            <h1 className="font-display text-3xl font-semibold mb-3 text-balance">
              Thanks — got it.
            </h1>
            <p className="text-paper-dim leading-relaxed max-w-sm mx-auto">
              We've received your details. We'll be in touch to confirm we can set up NONSTOP
              AI for your type of business.
            </p>
          </section>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="min-h-dvh flex flex-col">
      <Nav />

      <main className="flex-1">
        <section className="max-w-xl mx-auto px-5 sm:px-8 pt-10 pb-20">
          <div className="mb-8">
            <span className="font-mono text-[11px] tracking-widest text-signal">
              {isOtherBusiness ? 'GET IN TOUCH' : 'STEP 1 OF 2'}
            </span>
            <h1 className="font-display text-3xl font-semibold mt-2 mb-2">
              Tell us about your business
            </h1>
            <p className="text-paper-dim text-sm leading-relaxed">
              {isOtherBusiness
                ? "Takes about two minutes. We'll get back to you to confirm availability for your business type — nothing is charged today."
                : "Takes about two minutes. You'll pay securely on the next screen — nothing is charged until then."}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <Field label="BUSINESS NAME" htmlFor="business_name">
              <input
                id="business_name"
                required
                className={inputClass}
                placeholder={isFood ? 'e.g. Spice Garden Takeaway' : 'e.g. Bolton Taxis Ltd'}
                value={form.business_name}
                onChange={(e) => update('business_name', e.target.value)}
              />
            </Field>

            <div className="grid sm:grid-cols-2 gap-5">
              <Field label="YOUR NAME" htmlFor="contact_name">
                <input
                  id="contact_name"
                  required
                  className={inputClass}
                  placeholder="Full name"
                  value={form.contact_name}
                  onChange={(e) => update('contact_name', e.target.value)}
                />
              </Field>
              <Field label="CITY" htmlFor="city">
                <input
                  id="city"
                  required
                  className={inputClass}
                  placeholder="e.g. Bolton"
                  value={form.city}
                  onChange={(e) => update('city', e.target.value)}
                />
              </Field>
            </div>

            <Field
              label="BUSINESS ADDRESS"
              htmlFor="business_address"
              hint="Optional — used on your website if you want it shown."
            >
              <input
                id="business_address"
                className={inputClass}
                placeholder="e.g. 14 Mill Street, Bolton, BL1 1AA"
                value={form.business_address}
                onChange={(e) => update('business_address', e.target.value)}
              />
            </Field>

            <div className="grid sm:grid-cols-2 gap-5">
              <Field label="EMAIL" htmlFor="contact_email">
                <input
                  id="contact_email"
                  type="email"
                  required
                  className={inputClass}
                  placeholder="you@business.com"
                  value={form.contact_email}
                  onChange={(e) => update('contact_email', e.target.value)}
                />
              </Field>
              <Field label="PHONE" htmlFor="contact_phone">
                <input
                  id="contact_phone"
                  type="tel"
                  required
                  className={inputClass}
                  placeholder="07911 224488"
                  value={form.contact_phone}
                  onChange={(e) => update('contact_phone', e.target.value)}
                />
              </Field>
            </div>

            <Field label="BUSINESS TYPE" htmlFor="niche">
              <select
                id="niche"
                required
                className={inputClass}
                value={form.niche}
                onChange={(e) => updateNiche(e.target.value)}
                disabled={nicheLocked}
              >
                <option value="" disabled>
                  Select your business type
                </option>
                {NICHE_OPTIONS.map((n) => (
                  <option key={n.value} value={n.value}>
                    {n.label}
                  </option>
                ))}
              </select>
              {lockedVertical && (
                <p className="text-paper-faint text-xs mt-1.5">
                  You're signing up for {lockedVertical.name}.
                </p>
              )}
            </Field>

            {isOtherBusiness && (
              <Field
                label="WHAT TYPE OF BUSINESS DO YOU RUN?"
                htmlFor="other_business_type"
              >
                <input
                  id="other_business_type"
                  required
                  className={inputClass}
                  placeholder="e.g. Hotel, dentist, salon, estate agent, plumber…"
                  value={otherBusinessType}
                  onChange={(e) => setOtherBusinessType(e.target.value)}
                />
              </Field>
            )}

            <Field
              label="WHAT SHOULD WE KNOW ABOUT YOUR BUSINESS?"
              htmlFor="business_description"
              hint={
                isFood
                  ? 'Delivery areas, menu highlights, anything the order line should mention.'
                  : 'Areas you cover, services, anything the receptionist should mention.'
              }
            >
              <textarea
                id="business_description"
                required
                rows={3}
                className={`${inputClass} resize-none`}
                placeholder={
                  isFood
                    ? 'e.g. Family-run takeaway in Bolton — mostly phone orders and weekend delivery rushes...'
                    : 'e.g. We cover Bolton and Bury, mostly local and airport runs...'
                }
                value={form.business_description}
                onChange={(e) => update('business_description', e.target.value)}
              />
            </Field>

            <div className="pt-2 border-t border-ink-line">
              <h2 className="font-display text-lg font-semibold mt-6 mb-1">
                {isFood ? 'How you take orders today' : 'How you take bookings today'}
              </h2>
              <p className="text-paper-dim text-sm leading-relaxed mb-5">
                This just helps us build the right system. We’ll confirm your go-live date once
                your receptionist is built and tested.
              </p>
            </div>

            <Field
              label={
                isFood
                  ? 'WHERE DO MOST OF YOUR ORDERS COME FROM TODAY?'
                  : 'WHERE DO MOST OF YOUR BOOKINGS COME FROM TODAY?'
              }
              htmlFor="booking_method"
            >
              <select
                id="booking_method"
                className={inputClass}
                value={form.booking_method}
                onChange={(e) => update('booking_method', e.target.value)}
              >
                {isFood
                  ? FOOD_ORDER_SOURCES.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))
                  : BOOKING_SOURCE_GROUPS.map((g) => (
                      <optgroup key={g.group} label={g.group}>
                        {g.options.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
              </select>
            </Field>

            {NEEDS_DETAIL.includes(form.booking_method) && (
              <Field
                label="WHICH SYSTEM DO YOU USE?"
                htmlFor="booking_method_detail"
                hint="Just the name is fine — we'll look into it from there."
              >
                <input
                  id="booking_method_detail"
                  className={inputClass}
                  placeholder="e.g. Cordic, Ghost, an in-house system"
                  value={form.booking_method_detail}
                  onChange={(e) => update('booking_method_detail', e.target.value)}
                />
              </Field>
            )}

            {NEEDS_WEBSITE.includes(form.booking_method) && (
              <Field
                label="YOUR CURRENT WEBSITE OR APP"
                htmlFor="booking_method_website"
                hint="So we can match what already works for you."
              >
                <input
                  id="booking_method_website"
                  className={inputClass}
                  placeholder={isFood ? 'e.g. spicegardentakeaway.co.uk' : 'e.g. boltontaxis.co.uk'}
                  value={form.booking_method_website}
                  onChange={(e) => update('booking_method_website', e.target.value)}
                />
              </Field>
            )}

            <Field
              label={isFood ? 'HOW SHOULD ORDERS REACH YOU?' : 'HOW SHOULD BOOKINGS REACH YOU?'}
              htmlFor="booking_delivery"
              hint={
                isFood
                  ? 'Orders arrive from day one. You can change this any time.'
                  : 'Bookings arrive from day one. You can change this any time.'
              }
            >
              <select
                id="booking_delivery"
                className={inputClass}
                value={form.booking_delivery}
                onChange={(e) => update('booking_delivery', e.target.value)}
              >
                {BOOKING_DELIVERY.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
            </Field>

            <div className="flex items-start gap-3 rounded-xl border border-ink-line bg-ink-surface px-4 py-4">
              <input
                id="keep_existing_number"
                type="checkbox"
                className="mt-1 w-4 h-4 accent-signal shrink-0"
                checked={form.keep_existing_number}
                onChange={(e) => update('keep_existing_number', e.target.checked)}
              />
              <label
                htmlFor="keep_existing_number"
                className="text-sm text-paper-dim leading-relaxed"
              >
                <span className="text-paper font-medium">Keep my existing number</span>
                <br />
                Your customers carry on calling the same number. Nothing to reprint or
                re-advertise.
              </label>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-ink-line bg-ink-surface px-4 py-4">
              <input
                id="answering_247"
                type="checkbox"
                className="mt-1 w-4 h-4 accent-signal shrink-0"
                checked={form.answering_247}
                onChange={(e) => update('answering_247', e.target.checked)}
              />
              <label htmlFor="answering_247" className="text-sm text-paper-dim leading-relaxed">
                <span className="text-paper font-medium">Answer calls 24/7</span>
                <br />
                Recommended — nights, weekends and the rush are when most calls get missed.
                Untick to answer only during your opening hours.
              </label>
            </div>

            <div className="rounded-xl border border-ink-line bg-ink-surface px-4 py-4">
              <p className="text-sm text-paper font-medium mb-1.5">
                We're not asking for any logins or API keys.
              </p>
              <p className="text-sm text-paper-dim leading-relaxed">
                {isFood
                  ? "Everything above is background so we can build your system properly. If connecting your ordering platforms ever turns out to be worth doing, we'll walk you through it separately — and only ever with credentials you're permitted to share. It never holds up your go-live."
                  : "Everything above is background so we can build your system properly. If connecting your dispatch system ever turns out to be worth doing, we'll walk you through it separately — and only ever with credentials you're permitted to share. It never holds up your go-live."}
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              <Field
                label="TRANSFER NUMBER"
                htmlFor="transfer_number"
                hint="Where to send calls it can't handle."
              >
                <input
                  id="transfer_number"
                  type="tel"
                  className={inputClass}
                  placeholder="Optional"
                  value={form.transfer_number}
                  onChange={(e) => update('transfer_number', e.target.value)}
                />
              </Field>
              <Field label="OPENING HOURS" htmlFor="opening_hours">
                <input
                  id="opening_hours"
                  required
                  className={inputClass}
                  placeholder="e.g. Mon–Sun, 7am–11pm"
                  value={form.opening_hours}
                  onChange={(e) => update('opening_hours', e.target.value)}
                />
              </Field>
            </div>

            <Field label="RECEPTIONIST STYLE" htmlFor="style_preset">
              <select
                id="style_preset"
                className={inputClass}
                value={form.style_preset}
                onChange={(e) => update('style_preset', e.target.value)}
              >
                {STYLE_PRESETS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </Field>

            <div className="flex items-start gap-3 rounded-xl border border-ink-line bg-ink-surface px-4 py-4">
              <input
                id="booking_required"
                type="checkbox"
                className="mt-1 w-4 h-4 accent-signal shrink-0"
                checked={form.booking_required}
                onChange={(e) => update('booking_required', e.target.checked)}
              />
              <label htmlFor="booking_required" className="text-sm text-paper-dim leading-relaxed">
                <span className="text-paper font-medium">
                  {isFood
                    ? "Confirm every order before it's passed on"
                    : "Confirm every booking before it's passed on"}
                </span>
                <br />
                Recommended for most businesses — the receptionist reads the details back to
                the customer before sending them to your team.
              </label>
            </div>

            {status === 'error' && (
              <div className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
                {error}
              </div>
            )}

            {!isOtherBusiness && (lockedVertical ? isFood : true) && (
              <div className="rounded-xl border border-signal/30 bg-ink-surface px-4 py-4">
                <p className="font-mono text-[11px] tracking-widest text-paper-faint mb-1.5">
                  PRICE RECAP
                </p>
                <p className="text-sm text-paper font-medium">
                  {lockedVertical
                    ? 'FOOD OS: £299 setup + £99/month.'
                    : `${selectedPackage.name}: ${selectedPackage.price}.`}
                </p>
                {paymentBlocked && (
                  <p className="text-sm text-paper-dim leading-relaxed mt-1.5">
                    The {selectedPackage.name} package isn't paid online yet.{' '}
                    <a href="/?service=website#enquiry" className="text-signal underline">
                      Send us an enquiry
                    </a>{' '}
                    and we'll set it up with you — no payment up front.
                  </p>
                )}
              </div>
            )}

            <Button
              type="submit"
              className="w-full"
              disabled={status === 'submitting' || paymentBlocked}
            >
              {status === 'submitting'
                ? 'Setting up…'
                : isOtherBusiness
                  ? 'Send my details'
                  : 'Continue to payment'}
            </Button>

            <p className="text-paper-faint text-xs text-center font-mono tracking-wide">
              {isOtherBusiness ? "WE'LL BE IN TOUCH SHORTLY" : 'SECURE CHECKOUT BY STRIPE'}
            </p>
          </form>
        </section>
      </main>

      <Footer />
    </div>
  )
}
