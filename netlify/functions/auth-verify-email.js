const { getSupabaseAdmin, respond, handleOptions } = require('./utils/helpers');

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return handleOptions();
  if (event.httpMethod !== 'POST') return respond(405, { error: 'Method not allowed' });

  try {
    const user = await require('./utils/helpers').getCreatorFromToken(event);
    if (!user) return respond(401, { error: 'Unauthorized' });

    const supabase = getSupabaseAdmin();

    const { data: authUser } = await supabase.auth.admin.getUserById(user.id);

    if (authUser?.user?.email_confirmed_at) {
      await supabase
        .from('creators')
        .update({ email_verified: true })
        .eq('id', user.id);

      return respond(200, { verified: true });
    }

    return respond(200, { verified: false, message: 'Email not yet verified. Please check your inbox.' });
  } catch (err) {
    console.error('auth-verify-email error:', err);
    return respond(500, { error: 'Internal server error' });
  }
};
