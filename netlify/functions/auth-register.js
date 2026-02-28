const { getSupabaseAdmin, getStripe, respond, handleOptions, slugify } = require('./utils/helpers');

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return handleOptions();
  if (event.httpMethod !== 'POST') return respond(405, { error: 'Method not allowed' });

  try {
    const { email, password, username, display_name } = JSON.parse(event.body);

    if (!email || !password || !username || !display_name) {
      return respond(400, { error: 'Missing required fields: email, password, username, display_name' });
    }

    if (password.length < 8) {
      return respond(400, { error: 'Password must be at least 8 characters' });
    }

    const slug = slugify(username);
    if (slug.length < 3) {
      return respond(400, { error: 'Username must be at least 3 characters and URL-safe' });
    }

    const supabase = getSupabaseAdmin();

    const { data: existing } = await supabase
      .from('creators')
      .select('id')
      .eq('username', slug)
      .single();

    if (existing) {
      return respond(409, { error: 'Username already taken' });
    }

    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: false,
    });

    if (authError) {
      return respond(400, { error: authError.message });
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
      return respond(500, { error: 'Failed to create creator profile: ' + insertError.message });
    }

    return respond(201, {
      message: 'Account created. Please check your email to verify your account.',
      user: { id: authData.user.id, email, username: slug },
    });
  } catch (err) {
    console.error('auth-register error:', err);
    return respond(500, { error: 'Internal server error' });
  }
};
