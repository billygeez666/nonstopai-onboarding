import { makeConsentWriter } from './writer.js'

Deno.serve(makeConsentWriter({
  publicKey: 'MCowBQYDK2VwAyEAsWs0EWe8Z0ACqBLLjhl17AkO9lVwm97UZrMjQRSb8MQ=',
  getServiceRole: () => Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
}))
