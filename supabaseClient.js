import { createClient } from '@supabase/supabase-js';

// This client runs in the browser and uses the public "anon" key.
// It is safe to expose — Row Level Security in Postgres (see supabase/schema.sql)
// makes sure it can only ever read the logged-in agency's own data.
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);
