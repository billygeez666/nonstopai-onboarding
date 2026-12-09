import { makeConsentWriter } from './writer.js'

Deno.serve(makeConsentWriter({
  publicKey: 'MCowBQYDK2VwAyEA7oPzdFPciQuOrliQCpL5RrLbz/5aCofCJqW2jn9y3pw=',
  getServiceRole: () => Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
}))
