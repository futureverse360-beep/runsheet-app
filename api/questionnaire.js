import { getAgencyFromRequest } from '../../lib/verifyUser';
import { requireActiveSubscription } from '../../lib/subscriptionGuard';
import { generateChecklist } from '../../lib/checklistRules';
import { supabaseAdmin } from '../../lib/supabaseAdmin';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const agencyId = await getAgencyFromRequest(req);
  if (!agencyId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  const active = await requireActiveSubscription(agencyId);
  if (!active) {
    return res.status(403).json({
      error: 'Your subscription is not active. Activate it to generate a checklist.',
    });
  }

  const { answers, occasions } = req.body || {};
  if (!answers || !Array.isArray(occasions) || occasions.length === 0) {
    return res.status(400).json({ error: 'Missing answers or occasions.' });
  }

  const items = generateChecklist(answers, occasions);

  // Clear out previously auto-generated items so re-running the questionnaire
  // never creates duplicates. Anything added manually (source = 'manual')
  // is left untouched.
  const { error: deleteError } = await supabaseAdmin
    .from('checklist_items')
    .delete()
    .eq('agency_id', agencyId)
    .neq('source', 'manual');

  if (deleteError) {
    return res.status(500).json({ error: deleteError.message });
  }

  const rows = items.map((item) => ({
    agency_id: agencyId,
    occasion: item.occasion,
    category: item.category,
    title: item.title,
    status: 'pending',
    source: item.source,
  }));

  if (rows.length > 0) {
    const { error: insertError } = await supabaseAdmin.from('checklist_items').insert(rows);
    if (insertError) {
      return res.status(500).json({ error: insertError.message });
    }
  }

  return res.status(200).json({ success: true, count: rows.length });
}
