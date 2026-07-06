import { createClient } from '@supabase/supabase-js';

// This client uses the SECRET service-role key and must never be imported
// into any file that runs in the browser. It is only ever used inside
// pages/api/*.js files, which run on the server.
// The service role key bypasses Row Level Security, which is what lets
// our API routes write data on the agency's behalf after checking
// authentication and subscription status themselves.
export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);
