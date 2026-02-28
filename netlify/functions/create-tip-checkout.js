const { getSupabaseAdmin, getStripe, getSiteUrl, respond, handleOptions } = require('./utils/helpers');

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return handleOptions();
  if (event.httpMethod !== 'POST') return respond(405, { error: 'Method not allowed' });

  try {
    const { creator_id, tipper_email, amount } = JSON.parse(event.body);

    if (!creator_id || !tipper_email || !amount) {
      return respond(400, { error: 'creator_id, tipper_email, and amount are required' });
    }

    const tipAmount = parseFloat(amount);
    if (isNaN(tipAmount) || tipAmount < 1) {
      return respond(400, { error: 'Minimum tip amount is $1.00' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(tipper_email)) {
      return respond(400, { error: 'Invalid email address' });
    }

    const supabase = getSupabaseAdmin();
    const { data: creator } = await supabase
      .from('creators')
      .select('username, display_name')
      .eq('id', creator_id)
      .single();

    if (!creator) return respond(404, { error: 'Creator not found' });

    const stripe = getStripe();
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      customer_email: tipper_email,
      line_items: [{
        price_data: {
          currency: 'usd',
          product_data: {
            name: `Tip for ${creator.display_name}`,
            description: `Support ${creator.display_name} on CreatorDrop`,
          },
          unit_amount: Math.round(tipAmount * 100),
        },
        quantity: 1,
      }],
      metadata: {
        type: 'tip',
        creator_id,
        tipper_email,
      },
      success_url: `${getSiteUrl()}/store/${creator.username}?tip=success`,
      cancel_url: `${getSiteUrl()}/store/${creator.username}`,
    });

    return respond(200, { url: session.url, session_id: session.id });
  } catch (err) {
    console.error('create-tip-checkout error:', err);
    return respond(500, { error: 'Internal server error' });
  }
};
