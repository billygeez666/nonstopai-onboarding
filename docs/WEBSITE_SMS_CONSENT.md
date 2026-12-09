# Website Machine SMS opt-in

This extends the existing service-enquiry Netlify Form. Only an affirmative, unticked-by-default Website Machine checkbox with a valid UK mobile is recorded. The existing Netlify form submission and notifier remain unchanged.

## Deployment requirements

- On the existing nonstopai Netlify project, keep Forms enabled. Set WEBSITE_ENQUIRY_CRM_WRITES=enabled in the production Functions context only. Set the production, Functions-only, secret WEBSITE_ENQUIRY_CRM_SERVICE_ROLE_KEY to the existing CRM project's legacy service-role credential using a secure environment configuration; never put it in source/browser fields/logs. SUPABASE_URL must point to the existing CRM. If review requires narrower credentials, stop and provision a narrowly scoped intake writer before switching on production capture.
- Verify the preview UI with and without consent before publishing. The event function intentionally does not write in a deploy preview.
- Verify a production receipt from an owner-controlled enquiry separately from SMS tests; exclude this test prospect from outreach. Inspect only the intended CRM record with source website_enquiry_sms_opt_in and raw_payload.sms_opt_in.disposition=pending_manual_review. No message should be sent.
- Check the Netlify form definition includes sms_opt_in and sms_opt_in_ref. Check the Netlify function log for a missing configuration or failed CRM write; the retained verified form submission is the original source for reconciliation.
- The consent row omits top-level email/business name and disables callback so the existing voice-to-follow-up trigger returns without queueing anything. It does not create an active pd_consent_records entry, unsuppress a number, or enroll it. An operator checks the actual opt-in and suppression/duplicate/history before manually releasing an SMS batch.
- Roll back through the app's normal Git deploy path or restore the previous Netlify production deploy. Already captured evidence must not be reinterpreted as enrolment.
