const { getSupabaseAdmin, getStripe, setCors, slugify } = require('./utils/helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { email, password, username, display_name } = req.body;

    if (!email || !password || !username || !display_name) {
      return res.status(400).json({ error: 'Missing required fields: email, password, username, display_name' });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    const slug = slugify(username);
    if (slug.length < 3) {
      return res.status(400).json({ error: 'Username must be at least 3 characters and URL-safe' });
    }

    const supabase = getSupabaseAdmin();

    const { data: existing } = await supabase
      .from('creators')
      .select('id')
      .eq('username', slug)
      .single();

    if (existing) {
      return res.status(409).json({ error: 'Username already taken' });
    }

    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: false,
    });

    if (authError) {
      return res.status(400).json({ error: authError.message });
    }

    const stripe = getStripe();
    const customer = await stripe.customers.create({
      email,
      metadata: { creator_id: authData.user.id, username: slug },
    });

    const { error: insertError } = await supabase.from('creators').insert({
      id: authData.user.id,
      email,
      username: slug,
      display_name,
      stripe_customer_id: customer.id,
      plan: 'free',
      email_verified: false,
    });

    if (insertError) {
      await supabase.auth.admin.deleteUser(authData.user.id);
      await stripe.customers.del(customer.id);
      return res.status(500).json({ error: 'Failed to create creator profile: ' + insertError.message });
    }

    return res.status(201).json({
      message: 'Account created. Please check your email to verify your account.',
      user: { id: authData.user.id, email, username: slug },
    });
  } catch (err) {
    console.error('auth-register error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
