import { supabaseAdmin } from './supabaseAdmin';

// Every protected API route calls this first. It reads the "Authorization:
// Bearer <token>" header the frontend sends (the user's real Supabase login
// session token), asks Supabase to verify it, and returns the verified
// agency's id. We NEVER trust an agencyId sent in the request body directly —
// that would let anyone impersonate any agency just by editing a number.
export async function getAgencyFromRequest(req) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) return null;

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data?.user) return null;

  return data.user.id;
}
