const { getSupabaseAdmin, getStripe, getSiteUrl, respond, handleOptions } = require('./utils/helpers');

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return handleOptions();
  if (event.httpMethod !== 'POST') return respond(405, { error: 'Method not allowed' });

  try {
    const { product_id, buyer_email, discount_code, custom_amount } = JSON.parse(event.body);

    if (!product_id || !buyer_email) {
      return respond(400, { error: 'product_id and buyer_email are required' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(buyer_email)) {
      return respond(400, { error: 'Invalid email address' });
    }

    const supabase = getSupabaseAdmin();

    const { data: product } = await supabase
      .from('products')
      .select('*, creators!inner(id, plan, username, display_name, stripe_customer_id)')
      .eq('id', product_id)
      .eq('is_published', true)
      .single();

    if (!product) return respond(404, { error: 'Product not found' });

    let finalPrice = product.price;

    if (product.is_pay_what_you_want) {
      const amount = parseFloat(custom_amount);
      if (!amount || amount < product.minimum_price) {
        return respond(400, { error: `Amount must be at least $${product.minimum_price}` });
      }
      finalPrice = amount;
    }

    const metadata = {
      product_id: product.id,
      creator_id: product.creator_id,
      buyer_email,
    };

    if (discount_code) {
      const { data: dc } = await supabase
        .from('discount_codes')
        .select('*')
        .eq('creator_id', product.creator_id)
        .eq('code', discount_code)
        .eq('is_active', true)
        .single();

      if (!dc) return respond(400, { error: 'Invalid discount code' });

      if (dc.expires_at && new Date(dc.expires_at) < new Date()) {
        return respond(400, { error: 'Discount code has expired' });
      }

      if (dc.max_uses && dc.current_uses >= dc.max_uses) {
        return respond(400, { error: 'Discount code has reached its usage limit' });
      }

      if (dc.applies_to === 'specific' && !dc.product_ids.includes(product_id)) {
        return respond(400, { error: 'Discount code does not apply to this product' });
      }

      if (dc.discount_type === 'percentage') {
        finalPrice = finalPrice * (1 - dc.discount_value / 100);
      } else {
        finalPrice = finalPrice - dc.discount_value;
      }

      finalPrice = Math.max(finalPrice, 0.50);
      metadata.discount_code = discount_code;
    }

    const stripe = getStripe();
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      customer_email: buyer_email,
      line_items: [{
        price_data: {
          currency: 'usd',
          product_data: {
            name: product.title,
            description: product.description ? product.description.substring(0, 200) : undefined,
            images: product.cover_image_url ? [product.cover_image_url] : undefined,
          },
          unit_amount: Math.round(finalPrice * 100),
        },
        quantity: 1,
      }],
      metadata,
      success_url: `${getSiteUrl()}/store/${product.creators.username}/${product.slug}?purchase=success`,
      cancel_url: `${getSiteUrl()}/store/${product.creators.username}/${product.slug}?purchase=canceled`,
    });

    return respond(200, { url: session.url, session_id: session.id });
  } catch (err) {
    console.error('create-checkout error:', err);
    return respond(500, { error: 'Internal server error' });
  }
};
