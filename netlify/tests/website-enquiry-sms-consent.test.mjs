import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import handler, { buildConsentSubmission, signedConsentBody } from '../functions/website-enquiry-sms-consent.mjs'
import { makeConsentWriter } from '../../supabase/functions/website-enquiry-sms-consent/writer.js'
const sample = { service: 'Website Machine', 'form-name': 'service-enquiry', phone: '07700 900123',
  sms_opt_in: 'website_offer_v1', sms_opt_in_ref: '12345678-1234-4123-8123-123456789abc' }
const { publicKey, privateKey } = generateKeyPairSync('ed25519')
const pub = publicKey.export({ format: 'der', type: 'spki' }).toString('base64')
const key = privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64')
const time = '1796842440000'
const url = 'https://lqywsbqctoydtdqvjzzw.supabase.co/functions/v1/website-enquiry-sms-consent'
const record = { id: sample.sms_opt_in_ref, mobile: '+447700900123' }
const signed = (p = record, t = time) => new Request(url, { method: 'POST', ...signedConsentBody(p, key, t) })

test('only a checked Website Machine opt-in with valid UK mobile and request ID generates a submission', () => {
  assert.deepEqual(buildConsentSubmission(sample), record)
  for (const patch of [
    { sms_opt_in: undefined }, { sms_opt_in: 'true' }, { service: 'AI Receptionist' },
    { 'form-name': 'other' }, { 'bot-field': 'filled' }, { phone: '01733234567' },
    { phone: '07000900123' }, { phone: '+1 415 555 0101' }, { sms_opt_in_ref: 'not-a-uuid' },
  ]) assert.equal(buildConsentSubmission({ ...sample, ...patch }), null)
})

test('rejects missing, tampered, expired, malformed or oversize payloads without touching CRM', async () => {
  let calls = 0
  const receive = makeConsentWriter({ publicKey: pub, now: () => +time, getServiceRole: () => 'test-role',
    fetchImpl: async () => { calls++; return new Response(null, { status: 201 }) } })
  assert.equal((await receive(new Request(url, { method: 'POST', body: '{}', headers: { 'Content-Type': 'application/json' } }))).status, 401)
  assert.equal((await receive(signed(record, String(+time - 301000)))).status, 401)
  assert.equal((await receive(signed(record, String(+time + 301000)))).status, 401)
  const initial = signedConsentBody(record, key, time)
  assert.equal((await receive(new Request(url, { method: 'POST', headers: initial.headers, body: initial.body.replace('900123', '900124') }))).status, 401)
  assert.equal((await receive(signed({ ...record, status: 'active' }))).status, 400)
  assert.equal((await receive(signed({ ...record, mobile: '0123' }))).status, 400)
  assert.equal((await receive(signed({ ...record, mobile: 'X'.repeat(300) }))).status, 400)
  assert.equal(calls, 0)
})

test('accepts current signatures; replay keeps one record; no callback, active consent, or returned personal data', async () => {
  const saved = new Map()
  let calls = 0
  const receive = makeConsentWriter({ publicKey: pub, now: () => +time, getServiceRole: () => 'test-role',
    fetchImpl: async (dest, req) => {
      assert.equal(dest, 'https://lqywsbqctoydtdqvjzzw.supabase.co/rest/v1/wm_inbound_enquiries?on_conflict=id')
      assert.equal(req.headers.Prefer, 'resolution=ignore-duplicates,return=minimal')
      const row = JSON.parse(req.body)
      if (!saved.has(row.id)) saved.set(row.id, row)
      calls++
      return new Response(null, { status: 201 })
    } })
  const res = await receive(signed())
  assert.equal(res.status, 204)
  assert.equal(await res.text(), '')
  assert.equal((await receive(signed())).status, 204)
  assert.equal(saved.size, 1)
  assert.equal(calls, 2)
  assert.equal(saved.get(record.id).lead_status, 'internal_test')
  assert.equal(saved.get(record.id).raw_payload.sms_opt_in.disposition, 'internal_test')
  const normal = { id: '27272727-2727-4727-8727-272727272727', mobile: '+447700900124' }
  assert.equal((await receive(signed(normal))).status, 204)
  const row = saved.get(normal.id)
  assert.equal(row.raw_payload.sms_opt_in.disposition, 'pending_manual_review')
  assert.equal(row.raw_payload.sms_opt_in.wording, 'I’d like NONSTOP AI to text me about its £99 website offer.')
  assert.equal(row.callback_requested, false)
  assert.equal(row.email, undefined)
  assert.equal(row.business_name, undefined)
  assert.equal(row.raw_payload.sms_opt_in.recorded_at, new Date(+time).toISOString())
})

test('Netlify writer only signs for the production site and reports a non-success', async (t) => {
  const envNames = ['SITE_ID','WEBSITE_ENQUIRY_CRM_WRITES','WEBSITE_ENQUIRY_CRM_SIGNING_KEY']
  const initialEnv = { ...process.env }
  t.after(() => {
    for (const name of envNames) {
      if (initialEnv[name] === undefined) delete process.env[name]
      else process.env[name] = initialEnv[name]
    }
  })
  const calls = []
  let status = 204
  t.mock.method(globalThis, 'fetch', async (...args) => { calls.push(args); return new Response(null, { status }) })
  process.env.SITE_ID = '4a307b70-9085-44cc-9419-3cb02b0def1d'
  delete process.env.WEBSITE_ENQUIRY_CRM_WRITES
  await handler.formSubmitted({ data: sample })
  assert.equal(calls.length, 0)
  process.env.WEBSITE_ENQUIRY_CRM_WRITES = 'enabled'
  delete process.env.WEBSITE_ENQUIRY_CRM_SIGNING_KEY
  await assert.rejects(() => handler.formSubmitted({ data: sample }), /signing key missing/)
  process.env.WEBSITE_ENQUIRY_CRM_SIGNING_KEY = key
  await handler.formSubmitted({ data: sample })
  assert.equal(calls.length, 1)
  assert.equal(calls[0][0], url)
  assert.deepEqual(JSON.parse(calls[0][1].body), record)
  assert.match(calls[0][1].headers['x-nsai-signature'], /^[A-Za-z0-9+/]{86}==$/)
  assert.equal(calls[0][1].headers.Authorization, undefined)
  status = 502
  await assert.rejects(() => handler.formSubmitted({ data: sample }), /write failed \(502\)/)
})
