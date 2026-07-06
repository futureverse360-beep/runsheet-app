import { supabaseAdmin } from './supabaseAdmin';

// This is the single source of truth for "is this agency allowed to use
// paid features right now?" Every route that should be locked behind a
// subscription calls this function and refuses to continue if it returns false.
export async function requireActiveSubscription(agencyId) {
  const { data, error } = await supabaseAdmin
    .from('agencies')
    .select('is_subscribed')
    .eq('id', agencyId)
    .single();

  if (error || !data) return false;
  return data.is_subscribed === true;
}
