const { getSupabaseAdmin, respond, handleOptions } = require('./utils/helpers');

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return handleOptions();
  if (event.httpMethod !== 'POST') return respond(405, { error: 'Method not allowed' });

  try {
    const { email, password } = JSON.parse(event.body);

    if (!email || !password) {
      return respond(400, { error: 'Email and password are required' });
    }

    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      return respond(401, { error: 'Invalid email or password' });
    }

    const { data: creator } = await supabase
      .from('creators')
      .select('*')
      .eq('id', data.user.id)
      .single();

    return respond(200, {
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at,
      },
      user: data.user,
      creator,
    });
  } catch (err) {
    console.error('auth-login error:', err);
    return respond(500, { error: 'Internal server error' });
  }
};
