import { getAgencyFromRequest } from '../../../lib/verifyUser';
import { supabaseAdmin } from '../../../lib/supabaseAdmin';

const NEXT_STATUS = {
  pending: 'in_progress',
  in_progress: 'done',
  done: 'pending',
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const agencyId = await getAgencyFromRequest(req);
  if (!agencyId) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  const { itemId } = req.body || {};
  if (!itemId) {
    return res.status(400).json({ error: 'Missing itemId' });
  }

  const { data: item, error: fetchError } = await supabaseAdmin
    .from('checklist_items')
    .select('id, status, agency_id')
    .eq('id', itemId)
    .single();

  if (fetchError || !item) {
    return res.status(404).json({ error: 'Checklist item not found' });
  }
  if (item.agency_id !== agencyId) {
    return res.status(403).json({ error: 'This item does not belong to your agency' });
  }

  const newStatus = NEXT_STATUS[item.status] || 'pending';

  const { error: updateError } = await supabaseAdmin
    .from('checklist_items')
    .update({ status: newStatus })
    .eq('id', itemId);

  if (updateError) {
    return res.status(500).json({ error: updateError.message });
  }

  return res.status(200).json({ success: true, status: newStatus });
}
