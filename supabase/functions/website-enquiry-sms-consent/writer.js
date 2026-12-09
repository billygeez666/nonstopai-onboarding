const PROJECT_ORIGIN = 'https://lqywsbqctoydtdqvjzzw.supabase.co'
export const WRITER_PATH = '/functions/v1/website-enquiry-sms-consent'
export const SCOPE = 'nonstopai.website-sms-opt-in.v1'
const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000
const MAX_BODY = 256
const CONTROL_MOBILE = '+447700900123'
const encoder = new TextEncoder()
const bad = (status) => new Response(null, { status })
const fromBase64 = (value) => Uint8Array.from(atob(value), (ch) => ch.charCodeAt(0))
const signedBytes = (timestamp, body) => encoder.encode(SCOPE + '\n' + timestamp + '\n' + body)

async function readBoundedBody(request) {
  const reader = request.body?.getReader()
  if (!reader) return null
  const full = new Uint8Array(MAX_BODY)
  let total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    if (total + value.length > MAX_BODY) {
      await reader.cancel()
      return null
    }
    full.set(value, total)
    total += value.length
  }
  try { return new TextDecoder('utf-8', { fatal: true }).decode(full.subarray(0, total)) }
  catch { return null }
}

export function makeConsentWriter({ publicKey, getServiceRole, fetchImpl = fetch, now = Date.now }) {
  let cryptoKey
  return async (request) => {
    if (request.method !== 'POST') return bad(405)
    if (request.headers.get('content-type')?.split(';')[0]?.trim() !== 'application/json') return bad(415)
    const timestamp = request.headers.get('x-nsai-time') ?? ''
    const signature = request.headers.get('x-nsai-signature') ?? ''
    if (!/^\d{13}$/.test(timestamp) || !/^[A-Za-z0-9+/]{86}==$/.test(signature) ||
        Math.abs(now() - Number(timestamp)) > MAX_CLOCK_SKEW_MS) return bad(401)
    const body = await readBoundedBody(request)
    if (!body) return bad(400)
    try {
      cryptoKey ??= crypto.subtle.importKey('spki', fromBase64(publicKey), 'Ed25519', false, ['verify'])
      if (!await crypto.subtle.verify('Ed25519', await cryptoKey, fromBase64(signature), signedBytes(timestamp, body))) return bad(401)
    } catch { return bad(401) }

    let parsed
    try { parsed = JSON.parse(body) } catch { return bad(400) }
    if (!parsed || typeof parsed !== 'object' || Object.keys(parsed).length !== 2 ||
        typeof parsed.id !== 'string' || typeof parsed.mobile !== 'string' ||
        !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(parsed.id) ||
        !/^\+447[1-57-9]\d{8}$/.test(parsed.mobile)) return bad(400)

    const serviceRole = getServiceRole()
    if (!serviceRole) return bad(503)
    const internalControl = parsed.mobile === CONTROL_MOBILE
    // Review evidence only; no callback fields which could trigger the CRM's voice follow-up flow.
    const record = {
      id: parsed.id.toLowerCase(),
      source: 'website_enquiry_sms_opt_in',
      caller_phone: parsed.mobile,
      lead_status: internalControl ? 'internal_test' : 'new',
      callback_requested: false,
      raw_payload: { sms_opt_in: {
        disposition: internalControl ? 'internal_test' : 'pending_manual_review',
        version: 'website_offer_v1',
        wording: 'I’d like NONSTOP AI to text me about its £99 website offer.',
        recorded_at: new Date(Number(timestamp)).toISOString(),
        channel: 'sms',
        scope: 'website_machine_99',
        source_form: 'service-enquiry',
      } },
    }
    try {
      const result = await fetchImpl(PROJECT_ORIGIN + '/rest/v1/wm_inbound_enquiries?on_conflict=id', {
        method: 'POST',
        headers: {
          apikey: serviceRole,
          Authorization: 'Bearer ' + serviceRole,
          'Content-Type': 'application/json',
          Prefer: 'resolution=ignore-duplicates,return=minimal',
        },
        body: JSON.stringify(record),
      })
      return bad(result.ok ? 204 : 502)
    } catch { return bad(502) }
  }
}
