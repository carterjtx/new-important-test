const { getSupabaseAdmin, respond, handleOptions, getCreatorFromToken } = require('./utils/helpers');

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return handleOptions();
  if (event.httpMethod !== 'GET') return respond(405, { error: 'Method not allowed' });

  try {
    const user = await getCreatorFromToken(event);
    if (!user) return respond(401, { error: 'Unauthorized' });

    const supabase = getSupabaseAdmin();
    const { data: creator, error } = await supabase
      .from('creators')
      .select('*')
      .eq('id', user.id)
      .single();

    if (error || !creator) {
      return respond(404, { error: 'Creator profile not found' });
    }

    return respond(200, { user, creator });
  } catch (err) {
    console.error('auth-me error:', err);
    return respond(500, { error: 'Internal server error' });
  }
};
