const { getSupabaseAdmin, getStripe, getSiteUrl, setCors } = require('./utils/helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { bundle_id, buyer_email } = req.body;

    if (!bundle_id || !buyer_email) return res.status(400).json({ error: 'bundle_id and buyer_email are required' });
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(buyer_email)) return res.status(400).json({ error: 'Invalid email address' });

    const supabase = getSupabaseAdmin();
    const { data: bundle } = await supabase.from('bundles').select('*, creators!inner(id, username, display_name)').eq('id', bundle_id).eq('is_published', true).single();
    if (!bundle) return res.status(404).json({ error: 'Bundle not found' });

    const stripe = getStripe();
    const siteUrl = getSiteUrl();
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      customer_email: buyer_email,
      line_items: [{
        price_data: {
          currency: 'usd',
          product_data: { name: bundle.title, description: bundle.description ? bundle.description.substring(0, 200) : undefined, images: bundle.cover_image_url ? [bundle.cover_image_url] : undefined },
          unit_amount: Math.round(bundle.bundle_price * 100),
        },
        quantity: 1,
      }],
      metadata: { type: 'bundle', bundle_id: bundle.id, creator_id: bundle.creator_id, buyer_email },
      success_url: `${siteUrl}/store/${bundle.creators.username}?purchase=success`,
      cancel_url: `${siteUrl}/store/${bundle.creators.username}`,
    });

    return res.status(200).json({ url: session.url, session_id: session.id });
  } catch (err) {
    console.error('create-bundle-checkout error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
