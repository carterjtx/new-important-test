const { getSupabaseAdmin, setCors, getCreatorFromToken } = require('./utils/helpers');
const { sendPayoutRequestEmail } = require('./utils/email');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const user = await getCreatorFromToken(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const supabase = getSupabaseAdmin();
    const { data: creator } = await supabase.from('creators').select('email, display_name').eq('id', user.id).single();
    const { data: sales } = await supabase.from('sales').select('net_amount').eq('creator_id', user.id);

    const totalEarnings = (sales || []).reduce((sum, s) => sum + parseFloat(s.net_amount), 0);
    if (totalEarnings <= 0) return res.status(400).json({ error: 'No earnings available for payout' });

    await sendPayoutRequestEmail({ creatorEmail: creator.email, creatorName: creator.display_name, amount: totalEarnings.toFixed(2), creatorId: user.id });
    return res.status(200).json({ message: 'Payout request sent. We will process it within 5-7 business days.' });
  } catch (err) {
    console.error('request-payout error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
