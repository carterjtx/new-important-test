const { getSupabaseAdmin, getStripe, getSiteUrl, respond, handleOptions } = require('./utils/helpers');

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return handleOptions();
  if (event.httpMethod !== 'POST') return respond(405, { error: 'Method not allowed' });

  try {
    const { bundle_id, buyer_email } = JSON.parse(event.body);

    if (!bundle_id || !buyer_email) {
      return respond(400, { error: 'bundle_id and buyer_email are required' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(buyer_email)) {
      return respond(400, { error: 'Invalid email address' });
    }

    const supabase = getSupabaseAdmin();

    const { data: bundle } = await supabase
      .from('bundles')
      .select('*, creators!inner(id, username, display_name)')
      .eq('id', bundle_id)
      .eq('is_published', true)
      .single();

    if (!bundle) return respond(404, { error: 'Bundle not found' });

    const stripe = getStripe();
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      customer_email: buyer_email,
      line_items: [{
        price_data: {
          currency: 'usd',
          product_data: {
            name: bundle.title,
            description: bundle.description ? bundle.description.substring(0, 200) : undefined,
            images: bundle.cover_image_url ? [bundle.cover_image_url] : undefined,
          },
          unit_amount: Math.round(bundle.bundle_price * 100),
        },
        quantity: 1,
      }],
      metadata: {
        type: 'bundle',
        bundle_id: bundle.id,
        creator_id: bundle.creator_id,
        buyer_email,
      },
      success_url: `${getSiteUrl()}/store/${bundle.creators.username}?purchase=success`,
      cancel_url: `${getSiteUrl()}/store/${bundle.creators.username}`,
    });

    return respond(200, { url: session.url, session_id: session.id });
  } catch (err) {
    console.error('create-bundle-checkout error:', err);
    return respond(500, { error: 'Internal server error' });
  }
};
