const { getSupabaseAdmin, getStripe, getSiteUrl, generateToken, maskEmail } = require('./utils/helpers');
const { sendPurchaseEmail, sendBundlePurchaseEmail, sendSaleNotification, sendTipNotification, sendSubscriptionEmail } = require('./utils/email');

// Disable body parsing — Stripe needs the raw body for signature verification
export const config = {
  api: {
    bodyParser: false,
  },
};

function getRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const stripe = getStripe();
  const sig = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!sig || !webhookSecret) {
    return res.status(400).json({ error: 'Missing signature or webhook secret' });
  }

  let stripeEvent;
  try {
    const rawBody = await getRawBody(req);
    stripeEvent = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).json({ error: `Webhook Error: ${err.message}` });
  }

  const supabase = getSupabaseAdmin();
  const siteUrl = getSiteUrl();

  try {
    switch (stripeEvent.type) {
      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const subscription = stripeEvent.data.object;
        const customerId = subscription.customer;
        const status = subscription.status;
        const planStatus = (status === 'active' || status === 'trialing') ? 'pro' : 'free';

        await supabase
          .from('creators')
          .update({ stripe_subscription_id: subscription.id, plan: planStatus })
          .eq('stripe_customer_id', customerId);

        if (status === 'active') {
          const { data: creator } = await supabase
            .from('creators')
            .select('email')
            .eq('stripe_customer_id', customerId)
            .single();
          if (creator) {
            await sendSubscriptionEmail({ creatorEmail: creator.email, event: 'renewed', planName: 'Pro' }).catch(e => console.error('Email failed:', e));
          }
        }
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = stripeEvent.data.object;
        const customerId = subscription.customer;
        const { data: creator } = await supabase
          .from('creators')
          .select('email')
          .eq('stripe_customer_id', customerId)
          .single();

        await supabase
          .from('creators')
          .update({ plan: 'free', stripe_subscription_id: null })
          .eq('stripe_customer_id', customerId);

        if (creator) {
          await sendSubscriptionEmail({ creatorEmail: creator.email, event: 'canceled', planName: 'Pro' }).catch(e => console.error('Email failed:', e));
        }
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = stripeEvent.data.object;
        const { data: creator } = await supabase
          .from('creators')
          .select('email')
          .eq('stripe_customer_id', invoice.customer)
          .single();
        if (creator) {
          await sendSubscriptionEmail({ creatorEmail: creator.email, event: 'failed', planName: 'Pro' }).catch(e => console.error('Email failed:', e));
        }
        break;
      }

      case 'checkout.session.completed': {
        const session = stripeEvent.data.object;
        const metadata = session.metadata || {};
        if (metadata.type === 'tip') {
          await handleTipCompleted(supabase, session, metadata);
        } else if (metadata.type === 'bundle') {
          await handleBundlePurchase(supabase, session, metadata, siteUrl);
        } else if (metadata.product_id) {
          await handleProductPurchase(supabase, session, metadata, siteUrl);
        }
        break;
      }

      default:
        console.log('Unhandled event type:', stripeEvent.type);
    }

    return res.status(200).json({ received: true });
  } catch (err) {
    console.error('Webhook processing error:', err);
    return res.status(500).json({ error: 'Webhook processing failed' });
  }
};

async function handleProductPurchase(supabase, session, metadata, siteUrl) {
  const productId = metadata.product_id;
  const creatorId = metadata.creator_id;
  const buyerEmail = metadata.buyer_email || session.customer_details?.email || '';
  const discountCode = metadata.discount_code || '';

  const { data: creator } = await supabase.from('creators').select('plan, email, display_name').eq('id', creatorId).single();
  const { data: product } = await supabase.from('products').select('title, file_path, download_limit_per_purchase').eq('id', productId).single();
  if (!creator || !product) return;

  const grossAmount = (session.amount_total || 0) / 100;
  const feeRate = creator.plan === 'pro' ? 0.03 : 0.10;
  const platformFee = Math.round(grossAmount * feeRate * 100) / 100;
  const netAmount = Math.round((grossAmount - platformFee) * 100) / 100;

  const { data: sale } = await supabase.from('sales').insert({
    product_id: productId, creator_id: creatorId, buyer_email: buyerEmail,
    gross_amount: grossAmount, platform_fee: platformFee, net_amount: netAmount,
    discount_code: discountCode, stripe_session_id: session.id, stripe_payment_intent: session.payment_intent,
  }).select().single();

  await supabase.rpc('increment_sales_count', { p_id: productId });

  if (discountCode) {
    const { data: dc } = await supabase.from('discount_codes').select('id').eq('creator_id', creatorId).eq('code', discountCode).single();
    if (dc) await supabase.rpc('increment_discount_usage', { d_id: dc.id });
  }

  const token = generateToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  await supabase.from('download_tokens').insert({ token, sale_id: sale.id, product_id: productId, max_downloads: product.download_limit_per_purchase, expires_at: expiresAt });

  const downloadUrl = `${siteUrl}/api/download?token=${token}`;
  await sendPurchaseEmail({ buyerEmail, productName: product.title, creatorName: creator.display_name, downloadUrl }).catch(e => console.error('Email failed:', e));
  await sendSaleNotification({ creatorEmail: creator.email, productName: product.title, netAmount: netAmount.toFixed(2), buyerEmailMasked: maskEmail(buyerEmail) }).catch(e => console.error('Email failed:', e));
}

async function handleBundlePurchase(supabase, session, metadata, siteUrl) {
  const bundleId = metadata.bundle_id;
  const creatorId = metadata.creator_id;
  const buyerEmail = metadata.buyer_email || session.customer_details?.email || '';

  const { data: bundle } = await supabase.from('bundles').select('*').eq('id', bundleId).single();
  const { data: creator } = await supabase.from('creators').select('plan, email, display_name').eq('id', creatorId).single();
  if (!bundle || !creator) return;

  const grossAmount = (session.amount_total || 0) / 100;
  const feeRate = creator.plan === 'pro' ? 0.03 : 0.10;
  const platformFee = Math.round(grossAmount * feeRate * 100) / 100;
  const netAmount = Math.round((grossAmount - platformFee) * 100) / 100;

  const { data: sale } = await supabase.from('sales').insert({
    bundle_id: bundleId, creator_id: creatorId, buyer_email: buyerEmail,
    gross_amount: grossAmount, platform_fee: platformFee, net_amount: netAmount,
    stripe_session_id: session.id, stripe_payment_intent: session.payment_intent,
  }).select().single();

  await supabase.rpc('increment_bundle_sales_count', { b_id: bundleId });

  const { data: products } = await supabase.from('products').select('id, title, download_limit_per_purchase').in('id', bundle.product_ids);
  const downloads = [];
  for (const product of (products || [])) {
    const token = generateToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    await supabase.from('download_tokens').insert({ token, sale_id: sale.id, product_id: product.id, max_downloads: product.download_limit_per_purchase, expires_at: expiresAt });
    downloads.push({ productName: product.title, downloadUrl: `${siteUrl}/api/download?token=${token}` });
  }

  await sendBundlePurchaseEmail({ buyerEmail, bundleTitle: bundle.title, creatorName: creator.display_name, downloads }).catch(e => console.error('Email failed:', e));
  await sendSaleNotification({ creatorEmail: creator.email, productName: `Bundle: ${bundle.title}`, netAmount: netAmount.toFixed(2), buyerEmailMasked: maskEmail(buyerEmail) }).catch(e => console.error('Email failed:', e));
}

async function handleTipCompleted(supabase, session, metadata) {
  const creatorId = metadata.creator_id;
  const tipperEmail = metadata.tipper_email || session.customer_details?.email || '';
  const amount = (session.amount_total || 0) / 100;

  await supabase.from('tips').insert({ creator_id: creatorId, tipper_email: tipperEmail, amount, stripe_session_id: session.id, stripe_payment_intent: session.payment_intent });

  const { data: creator } = await supabase.from('creators').select('email').eq('id', creatorId).single();
  if (creator) {
    await sendTipNotification({ creatorEmail: creator.email, tipAmount: amount.toFixed(2), tipperEmail }).catch(e => console.error('Email failed:', e));
  }
}
