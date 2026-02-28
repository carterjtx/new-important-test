const { getSupabaseAdmin, getStripe, getSiteUrl, setCors, getCreatorFromToken } = require('./utils/helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const user = await getCreatorFromToken(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const supabase = getSupabaseAdmin();
    const { data: creator } = await supabase
      .from('creators')
      .select('stripe_customer_id')
      .eq('id', user.id)
      .single();

    if (!creator?.stripe_customer_id) {
      return res.status(404).json({ error: 'No Stripe customer found' });
    }

    const stripe = getStripe();
    const session = await stripe.billingPortal.sessions.create({
      customer: creator.stripe_customer_id,
      return_url: `${getSiteUrl()}/dashboard/settings`,
    });

    return res.status(200).json({ url: session.url });
  } catch (err) {
    console.error('manage-subscription error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
