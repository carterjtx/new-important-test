const { getSupabaseAdmin, getStripe, getSiteUrl, respond, handleOptions, getCreatorFromToken } = require('./utils/helpers');

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return handleOptions();
  if (event.httpMethod !== 'POST') return respond(405, { error: 'Method not allowed' });

  try {
    const user = await getCreatorFromToken(event);
    if (!user) return respond(401, { error: 'Unauthorized' });

    const supabase = getSupabaseAdmin();
    const { data: creator } = await supabase
      .from('creators')
      .select('stripe_customer_id, plan')
      .eq('id', user.id)
      .single();

    if (!creator) return respond(404, { error: 'Creator not found' });

    if (creator.plan === 'pro') {
      return respond(400, { error: 'Already on Pro plan' });
    }

    const stripe = getStripe();
    const priceId = process.env.STRIPE_PRO_PRICE_ID;
    if (!priceId) return respond(500, { error: 'Stripe Pro price not configured' });

    const session = await stripe.checkout.sessions.create({
      customer: creator.stripe_customer_id,
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${getSiteUrl()}/dashboard/settings?subscription=success`,
      cancel_url: `${getSiteUrl()}/dashboard/settings?subscription=canceled`,
      metadata: { creator_id: user.id },
    });

    return respond(200, { url: session.url });
  } catch (err) {
    console.error('create-subscription error:', err);
    return respond(500, { error: 'Internal server error' });
  }
};
