# ABD FAMILY WEB — Google email OTP

## Current backend status

The Supabase Edge Function `google-email-otp` is deployed and ACTIVE in project `wfalfjckzfibvrvpnfhx`.

Endpoint:

`https://wfalfjckzfibvrvpnfhx.supabase.co/functions/v1/google-email-otp`

JWT verification is enabled. The website invokes this function only after Supabase has authenticated the user with Google.

## Google sign-in flow

1. The user chooses **Continue with Google**.
2. Supabase completes Google OAuth and returns the authenticated session.
3. The website asks the Edge Function to send a 6-digit code to the verified Google account email.
4. The user enters the code in the website.
5. The Edge Function checks the code hash, session ID, and 5-minute expiry.
6. On success, the server records that exact Supabase session as verified. RLS then permits that session to access the user's project data.

Incorrect OTP attempts are not capped. A code expires after 5 minutes. A verified session remains verified for up to 30 days, or until its Supabase session is no longer valid.

## Secrets required in Supabase Edge Function secrets

These values must be configured in Supabase and must never be added to frontend JavaScript:

- `GOOGLE_SCRIPT_URL` — the deployed Google Apps Script Web App URL.
- `OTP_SHARED_SECRET` — the same private random secret stored in the Apps Script Script Properties.

Supabase provides its own project URL and server-side key to Edge Functions. Do not copy a service-role/secret key into the website.

## Google Apps Script expectations

The deployed Apps Script endpoint must accept a JSON POST body with `secret`, `email`, and `otp`, compare `secret` with Script Property `OTP_SHARED_SECRET`, and send the six-digit code using `MailApp.sendEmail`. The Apps Script must have been authorized to send email.

## Website integration

The updated `script.js` calls `google-email-otp` for Google-linked accounts, shows the OTP verification screen, and checks the server-side verified-session record after page reload. Existing email/password, signup verification, forgot-password, and guest flows remain available. Accounts that do not have Google as an authentication provider are not required to use this Google-specific second factor.

## Deployment note

This ZIP is a local website build. It has **not** been deployed to Vercel. Upload/deploy the updated website files only when you are ready. The Supabase Edge Function is already deployed separately.

## Important testing

After publishing this website build, test with a Google account:

- Sign in with Google and confirm the code arrives at that same account's email.
- Enter a wrong code and confirm access remains locked.
- Enter the correct code within five minutes and confirm the private projects load.
- Refresh the page and confirm the same verified session does not ask for another code.
- Sign out and sign in again to confirm a new session asks for a fresh code.
