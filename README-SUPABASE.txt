ABD FAMILY WEB v2.0 — Multi-user private project workspaces

Supabase project: ABD FAMILY WEB v2.0 (Mumbai / ap-south-1)
Supabase project ref: wfalfjckzfibvrvpnfhx
Supabase URL: https://wfalfjckzfibvrvpnfhx.supabase.co
Production website: https://abdfamilywebcom.vercel.app

AUTHENTICATION CONFIGURATION
- Login method: Supabase email OTP (6-digit code), not a clickable Magic Link.
- Supabase Authentication > Email Templates > Magic Link subject:
  Your ABD FAMILY WEB Login Code
- Magic Link email body must include {{ .Token }} (not {{ .ConfirmationURL }}).
- Supabase Authentication > URL Configuration:
  Site URL: https://abdfamilywebcom.vercel.app
  Additional Redirect URL: https://abdfamilywebcom.vercel.app/**
- OTP sign-in uses signInWithOtp({ email, options: { shouldCreateUser: true } }).
- OTP verification uses verifyOtp({ email, token, type: 'email' }).
- The OTP flow does not set emailRedirectTo because users enter the code on the website.
- SMTP is configured separately in the Supabase Dashboard using the verified Brevo sender and SMTP credentials. Never put SMTP passwords/keys in this ZIP or browser code.

Access model:
- Anyone can open the website and create an account or sign in with their own email.
- Each authenticated account has a private workspace.
- Users can create, view, edit, save, share, and delete their own projects using the existing app features.
- One user's projects are not visible or editable by another user through the cloud database.

Cloud storage and security:
- Each account's projects are stored in public.user_family_projects, keyed by auth.users.id.
- Row Level Security is enabled. SELECT, INSERT, UPDATE, and DELETE policies require auth.uid() = owner_id.
- The previous public.family_web_data and public.family_web_backups tables are retained unchanged.
- The original owner account migrates its legacy cloud data, or its local projects on first sign-in, into its private workspace if no workspace row exists. Other accounts start with an empty workspace.
- The publishable Supabase key is client-side and is protected by RLS. Never add a service-role key to browser code.

Deployment / verification notes:
- This ZIP is a source package only; it does not deploy itself to Vercel or change Supabase Dashboard settings.
- Deploy the contents of this folder to the existing Vercel project only if an update is intended. Do not create a new project.
- The Site URL, Redirect URL, email template, and SMTP values above are dashboard settings and must remain configured in the Supabase project.
- Test with the owner email first and confirm the owner's existing projects are present.
- Test with a second email account. It should open an empty private workspace; create a test project and confirm it is not visible from the owner account.
- Do not delete the legacy tables or old browser/local backups until both account tests and the owner's project migration are verified.

This package includes the website-side 6-digit OTP login implementation and documents the production Site URL and Redirect URL values. It does not contain SMTP secrets.


GOOGLE EMAIL OTP (DEC 2026)
---------------------------
See GOOGLE-EMAIL-OTP-SETUP.md for the deployed Google email second-factor flow.
The Supabase Edge Function `google-email-otp` is deployed separately and is not part
of the browser bundle. Never place OTP_SHARED_SECRET, a Supabase secret key, or a
service-role key in script.js or any other public website file.
This updated website ZIP has not been deployed to Vercel.
