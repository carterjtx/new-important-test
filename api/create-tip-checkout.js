const { getSupabaseAdmin, getStripe, getSiteUrl, setCors } = require('./utils/helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { creator_id, tipper_email, amount } = req.body;

    if (!creator_id || !tipper_email || !amount) return res.status(400).json({ error: 'creator_id, tipper_email, and amount are required' });
    const tipAmount = parseFloat(amount);
    if (isNaN(tipAmount) || tipAmount < 1) return res.status(400).json({ error: 'Minimum tip amount is $1.00' });
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(tipper_email)) return res.status(400).json({ error: 'Invalid email address' });

    const supabase = getSupabaseAdmin();
    const { data: creator } = await supabase.from('creators').select('username, display_name').eq('id', creator_id).single();
    if (!creator) return res.status(404).json({ error: 'Creator not found' });

    const stripe = getStripe();
    const siteUrl = getSiteUrl();
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      customer_email: tipper_email,
      line_items: [{
        price_data: {
          currency: 'usd',
          product_data: { name: `Tip for ${creator.display_name}`, description: `Support ${creator.display_name} on CreatorDrop` },
          unit_amount: Math.round(tipAmount * 100),
        },
        quantity: 1,
      }],
      metadata: { type: 'tip', creator_id, tipper_email },
      success_url: `${siteUrl}/store/${creator.username}?tip=success`,
      cancel_url: `${siteUrl}/store/${creator.username}`,
    });

    return res.status(200).json({ url: session.url, session_id: session.id });
  } catch (err) {
    console.error('create-tip-checkout error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
