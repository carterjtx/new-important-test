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
      .select('stripe_customer_id, plan')
      .eq('id', user.id)
      .single();

    if (!creator) return res.status(404).json({ error: 'Creator not found' });

    if (creator.plan === 'pro') {
      return res.status(400).json({ error: 'Already on Pro plan' });
    }

    const stripe = getStripe();
    const priceId = process.env.STRIPE_PRO_PRICE_ID;
    if (!priceId) return res.status(500).json({ error: 'Stripe Pro price not configured' });

    const session = await stripe.checkout.sessions.create({
      customer: creator.stripe_customer_id,
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${getSiteUrl()}/dashboard/settings?subscription=success`,
      cancel_url: `${getSiteUrl()}/dashboard/settings?subscription=canceled`,
      metadata: { creator_id: user.id },
    });

    return res.status(200).json({ url: session.url });
  } catch (err) {
    console.error('create-subscription error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
