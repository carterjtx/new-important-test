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
      .select('stripe_customer_id')
      .eq('id', user.id)
      .single();

    if (!creator?.stripe_customer_id) {
      return respond(404, { error: 'No Stripe customer found' });
    }

    const stripe = getStripe();
    const session = await stripe.billingPortal.sessions.create({
      customer: creator.stripe_customer_id,
      return_url: `${getSiteUrl()}/dashboard/settings`,
    });

    return respond(200, { url: session.url });
  } catch (err) {
    console.error('manage-subscription error:', err);
    return respond(500, { error: 'Internal server error' });
  }
};
