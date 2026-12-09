# Website Machine SMS opt-in

Extends the existing service-enquiry Netlify Form. The opt-in is optional and only offered for the Website Machine. An unchecked form still uses the same enquiry and notifier path.

## Production rollout

- Deploy the existing-CRM Edge Function website-enquiry-sms-consent from supabase/functions/website-enquiry-sms-consent. Its application-level Ed25519 signature authenticates the only caller; configure its platform verify_jwt flag off for this function only. No SQL privileges are granted or changed.
- The adapter contains only the public verification key. Keep the paired PKCS8 DER-base64 private signing key in Netlify's WEBSITE_ENQUIRY_CRM_SIGNING_KEY, marked secret and scoped to production only. The signing key can only create a review-only entry through this adapter. Do not put a CRM service-role key on Netlify.
- Set WEBSITE_ENQUIRY_CRM_WRITES=enabled in the existing nonstopai site's production context once the Netlify preview and signed CRM integration pass. Context absence and site-ID mismatch fail closed. No writer key is required on previews.
- Replay the same request UUID to verify that the existing CRM's UUID primary key and PostgREST ignore-duplicates prevent a duplicate. The reserved test mobile +447700900123 is always recorded as internal_test, never eligible for outreach. Do not use a third-party number.
- Confirm consent appears as source website_enquiry_sms_opt_in and raw_payload.sms_opt_in.disposition=pending_manual_review for a real opted-in enquiry. No SMS is sent. Keep the existing manual eligibility, suppression, duplicate and prior-contact checks before release.
- If delivery fails, Netlify retains the verified original submission. The handler throws a status-only error and the operator can review the exact submission and reconcile by the same UUID, without printing personal details.
- To disable capture, remove WEBSITE_ENQUIRY_CRM_WRITES and redeploy the previous approved site version; do not reinterpret proof records as consent to other campaigns.
