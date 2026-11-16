# TalkNow — fresh PBL website

This is a clean replacement starter in its own folder. It does not overwrite the existing `TALKNOW-PBL` project.

## Run it
1. Extract `talknow-fresh.zip` (or open this folder in VS Code).
2. In VS Code, open `index.html` and choose **Open with Live Server**.
3. Use the Live Server URL, normally `http://127.0.0.1:5500/`.

## Supabase
`config.js` is prefilled with the TalkNow project URL and the publishable browser key supplied earlier. A publishable key is intended for frontend use; never put a Supabase `service_role` or secret key in this folder.

The site uses Supabase Auth for sign-up/login and inserts appointment requests into `public.appointments` with `patient_id`, `appointment_date`, `status`, and `notes`.

Expected tables/columns:
- `profiles`: `id`, `full_name`, `email`, `role` (the existing auth trigger should create the patient row)
- `appointments`: `patient_id`, `appointment_date`, `status`, `notes`

The therapist directory is sample front-end content for the prototype; it is not read from the empty `therapists` table. Appointment notes record which sample therapist was requested. To show live therapist records later, add therapist rows and connect them to profiles.

If signup requires email confirmation, confirm the email before logging in. If appointment insert fails, the exact Supabase error is shown below the form and in the browser console. Check the `appointments` table's Row Level Security insert policy for authenticated patients.

Speech practice completion history is stored locally in the browser in this prototype; appointment records are stored in Supabase.
