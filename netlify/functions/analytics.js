const { getSupabaseAdmin, getStripe, respond, handleOptions, getCreatorFromToken, maskEmail } = require('./utils/helpers');

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return handleOptions();
  if (event.httpMethod !== 'GET') return respond(405, { error: 'Method not allowed' });

  try {
    const user = await getCreatorFromToken(event);
    if (!user) return respond(401, { error: 'Unauthorized' });

    const supabase = getSupabaseAdmin();
    const section = (event.queryStringParameters || {}).section || 'overview';

    if (section === 'overview') {
      const { data: sales } = await supabase
        .from('sales')
        .select('gross_amount, net_amount, platform_fee, created_at, product_id, buyer_email')
        .eq('creator_id', user.id)
        .order('created_at', { ascending: false });

      const { data: tips } = await supabase
        .from('tips')
        .select('amount')
        .eq('creator_id', user.id);

      const { count: productCount } = await supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('creator_id', user.id);

      const { count: pageViews } = await supabase
        .from('page_view_logs')
        .select('id', { count: 'exact', head: true })
        .eq('creator_id', user.id);

      const totalRevenue = (sales || []).reduce((sum, s) => sum + parseFloat(s.net_amount), 0);
      const totalTips = (tips || []).reduce((sum, t) => sum + parseFloat(t.amount), 0);
      const totalSales = (sales || []).length;

      return respond(200, {
        total_revenue: totalRevenue.toFixed(2),
        total_tips: totalTips.toFixed(2),
        total_sales: totalSales,
        product_count: productCount || 0,
        page_views: pageViews || 0,
      });
    }

    if (section === 'recent-sales') {
      const page = parseInt((event.queryStringParameters || {}).page) || 1;
      const perPage = 20;
      const offset = (page - 1) * perPage;

      const { data: sales, count } = await supabase
        .from('sales')
        .select('*, products(title)', { count: 'exact' })
        .eq('creator_id', user.id)
        .order('created_at', { ascending: false })
        .range(offset, offset + perPage - 1);

      const formattedSales = (sales || []).map(s => ({
        id: s.id,
        product_name: s.products?.title || 'Bundle/Deleted',
        buyer_email: maskEmail(s.buyer_email),
        gross_amount: s.gross_amount,
        net_amount: s.net_amount,
        platform_fee: s.platform_fee,
        discount_code: s.discount_code,
        created_at: s.created_at,
      }));

      return respond(200, {
        sales: formattedSales,
        total: count || 0,
        page,
        per_page: perPage,
        total_pages: Math.ceil((count || 0) / perPage),
      });
    }

    if (section === 'daily-revenue') {
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

      const { data: sales } = await supabase
        .from('sales')
        .select('net_amount, created_at')
        .eq('creator_id', user.id)
        .gte('created_at', thirtyDaysAgo)
        .order('created_at', { ascending: true });

      const dailyRevenue = {};
      for (let i = 29; i >= 0; i--) {
        const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
        const key = date.toISOString().split('T')[0];
        dailyRevenue[key] = 0;
      }

      (sales || []).forEach(s => {
        const key = new Date(s.created_at).toISOString().split('T')[0];
        if (dailyRevenue[key] !== undefined) {
          dailyRevenue[key] += parseFloat(s.net_amount);
        }
      });

      return respond(200, {
        labels: Object.keys(dailyRevenue),
        values: Object.values(dailyRevenue).map(v => Math.round(v * 100) / 100),
      });
    }

    if (section === 'top-products') {
      const { data: sales } = await supabase
        .from('sales')
        .select('product_id, products(title)')
        .eq('creator_id', user.id)
        .not('product_id', 'is', null);

      const productSales = {};
      (sales || []).forEach(s => {
        const name = s.products?.title || 'Unknown';
        productSales[name] = (productSales[name] || 0) + 1;
      });

      const sorted = Object.entries(productSales)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

      return respond(200, {
        labels: sorted.map(s => s[0]),
        values: sorted.map(s => s[1]),
      });
    }

    if (section === 'buyer-countries') {
      try {
        const stripe = getStripe();
        const { data: creator } = await supabase
          .from('creators')
          .select('stripe_customer_id')
          .eq('id', user.id)
          .single();

        const { data: sales } = await supabase
          .from('sales')
          .select('stripe_payment_intent')
          .eq('creator_id', user.id)
          .not('stripe_payment_intent', 'is', null)
          .order('created_at', { ascending: false })
          .limit(100);

        const countryCounts = {};
        for (const sale of (sales || [])) {
          if (!sale.stripe_payment_intent) continue;
          try {
            const pi = await stripe.paymentIntents.retrieve(sale.stripe_payment_intent);
            const country = pi.charges?.data?.[0]?.billing_details?.address?.country
              || pi.latest_charge?.billing_details?.address?.country
              || 'Unknown';
            countryCounts[country] = (countryCounts[country] || 0) + 1;
          } catch (e) {
            continue;
          }
        }

        const sorted = Object.entries(countryCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 10);

        return respond(200, {
          labels: sorted.map(s => s[0]),
          values: sorted.map(s => s[1]),
        });
      } catch (err) {
        return respond(200, { labels: [], values: [] });
      }
    }

    return respond(400, { error: 'Invalid section' });
  } catch (err) {
    console.error('analytics error:', err);
    return respond(500, { error: 'Internal server error' });
  }
};
