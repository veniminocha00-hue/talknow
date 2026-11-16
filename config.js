// TalkNow Supabase client configuration.
// This is a publishable key intended for browser use. Never put a service_role/secret key here.
const SUPABASE_URL = "https://cvnhkhppuvjrntvfnrnr.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_CwHsUF7Se5JPRDIK8s-MCA_TKx-lOyl";

if (!window.supabase) {
  console.error("Supabase library did not load. Check your internet connection.");
} else {
  window.supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
  );
}
