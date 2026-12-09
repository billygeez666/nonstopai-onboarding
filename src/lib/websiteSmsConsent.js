export const WEBSITE_SMS_CONSENT_VERSION = 'website_offer_v1'
export const WEBSITE_SMS_CONSENT_WORDING = 'I’d like NONSTOP AI to text me about its £99 website offer.'

export function normaliseWebsiteSmsMobile(input) {
  const value = String(input ?? '').trim().replace(/[\s().-]/g, '')
  const match = /^(?:0|\+44|0044)(7[1-57-9]\d{8})$/.exec(value)
  return match ? `+44${match[1]}` : null
}
