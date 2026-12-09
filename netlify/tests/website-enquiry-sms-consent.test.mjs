import test from 'node:test'
import assert from 'node:assert/strict'
import handler, { buildConsentEvidence } from '../functions/website-enquiry-sms-consent.mjs'

const valid = {
  'form-name': 'service-enquiry', service: 'Website Machine', phone: '07700 900123',
  sms_opt_in: 'website_offer_v1', sms_opt_in_ref: '12345678-1234-4123-8123-123456789abc',
  wording: 'untrusted client wording', callback_requested: true,
}
const time = '2026-12-09T18:54:00.000Z'

test('affirmative website consent writes only review evidence for the submitted mobile', () => {
  const row = buildConsentEvidence(valid, time)
  assert.equal(row.id, valid.sms_opt_in_ref)
  assert.equal(row.caller_phone, '+447700900123')
  assert.equal(row.raw_payload.sms_opt_in.disposition, 'pending_manual_review')
  assert.equal(row.raw_payload.sms_opt_in.recorded_at, time)
  assert.equal(row.raw_payload.sms_opt_in.wording, 'I’d like NONSTOP AI to text me about its £99 website offer.')
  assert.equal(row.callback_requested, false)
  assert.equal(row.email, undefined)
  assert.equal(row.business_name, undefined)
})

test('unchecked, irrelevant, bot or invalid mobile never writes consent', () => {
  for (const patch of [
    { sms_opt_in: undefined }, { sms_opt_in: 'true' }, { service: 'AI Receptionist' },
    { 'form-name': 'other' }, { 'bot-field': 'filled' }, { phone: '01733234567' },
    { phone: '07000900123' }, { phone: '+1 415 555 0101' }, { sms_opt_in_ref: 'not-a-uuid' },
  ]) assert.equal(buildConsentEvidence({ ...valid, ...patch }, time), null)
})

test('server ignores previews, writes idempotently in production, and reports failed writes', async (t) => {
  const old = { ...process.env }
  t.after(() => {
    for (const key of ['SITE_ID','WEBSITE_ENQUIRY_CRM_WRITES','SUPABASE_URL','WEBSITE_ENQUIRY_CRM_SERVICE_ROLE_KEY']) {
      if (old[key] === undefined) delete process.env[key]
      else process.env[key] = old[key]
    }
  })
  const calls = []
  let status = 201
  t.mock.method(globalThis, 'fetch', async (...args) => { calls.push(args); return new Response(null, { status }) })
  process.env.SITE_ID = '4a307b70-9085-44cc-9419-3cb02b0def1d'
  delete process.env.WEBSITE_ENQUIRY_CRM_WRITES
  await handler.formSubmitted({ data: valid })
  assert.equal(calls.length, 0)
  process.env.WEBSITE_ENQUIRY_CRM_WRITES = 'enabled'
  process.env.SUPABASE_URL = 'https://lqywsbqctoydtdqvjzzw.supabase.co'
  delete process.env.WEBSITE_ENQUIRY_CRM_SERVICE_ROLE_KEY
  await assert.rejects(() => handler.formSubmitted({ data: valid }), /configuration missing/)
  process.env.WEBSITE_ENQUIRY_CRM_SERVICE_ROLE_KEY = 'fake-test-value'
  await handler.formSubmitted({ data: valid })
  await handler.formSubmitted({ data: valid })
  assert.equal(calls.length, 2)
  assert.equal(calls[0][1].headers.Prefer, 'resolution=ignore-duplicates,return=minimal')
  assert.equal(JSON.parse(calls[0][1].body).id, JSON.parse(calls[1][1].body).id)
  assert.match(String(calls[0][0]), /wm_inbound_enquiries\?on_conflict=id$/)
  status = 500
  await assert.rejects(() => handler.formSubmitted({ data: valid }), /write failed \(500\)/)
})
