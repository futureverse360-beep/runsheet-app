import { getAgencyFromRequest } from '../../../lib/verifyUser';
import { supabaseAdmin } from '../../../lib/supabaseAdmin';

// IMPORTANT: This route lets a logged-in agency flip its OWN subscription
// on and off, with no real payment involved. That is exactly what you asked
// for as a way to test the app for free. Before you ever charge real
// customers, replace this route with a webhook from a real payment
// processor (Stripe, Razorpay, etc.) that sets is_subscribed based on an
// actual successful payment — and delete or lock down this file.
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const agencyId = await getAgencyFromRequest(req);
  if (!agencyId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  const { data: agency, error: fetchError } = await supabaseAdmin
    .from('agencies')
    .select('is_subscribed')
    .eq('id', agencyId)
    .single();

  if (fetchError || !agency) {
    return res.status(404).json({ error: 'Agency not found' });
  }

  const newValue = !agency.is_subscribed;

  const { error: updateError } = await supabaseAdmin
    .from('agencies')
    .update({ is_subscribed: newValue })
    .eq('id', agencyId);

  if (updateError) {
    return res.status(500).json({ error: updateError.message });
  }

  return res.status(200).json({ success: true, is_subscribed: newValue });
}
