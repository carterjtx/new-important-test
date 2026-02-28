const { getSupabaseAdmin, respond, handleOptions, getCreatorFromToken } = require('./utils/helpers');

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return handleOptions();

  const supabase = getSupabaseAdmin();

  if (event.httpMethod === 'GET') {
    const params = event.queryStringParameters || {};

    if (params.username) {
      const { data: creator } = await supabase
        .from('creators')
        .select('id, username, display_name, bio, avatar_url, theme_name')
        .eq('username', params.username)
        .single();

      if (!creator) return respond(404, { error: 'Creator not found' });
      return respond(200, { creator });
    }

    return respond(400, { error: 'Username parameter required' });
  }

  if (event.httpMethod === 'PUT') {
    const user = await getCreatorFromToken(event);
    if (!user) return respond(401, { error: 'Unauthorized' });

    const body = JSON.parse(event.body);
    const allowedFields = ['display_name', 'bio', 'avatar_url', 'theme_name'];
    const updates = {};
    for (const field of allowedFields) {
      if (body[field] !== undefined) updates[field] = body[field];
    }

    if (updates.theme_name) {
      const validThemes = ['minimal', 'bold', 'sunset', 'night', 'forest'];
      if (!validThemes.includes(updates.theme_name)) {
        return respond(400, { error: 'Invalid theme name' });
      }

      const { data: creator } = await supabase
        .from('creators')
        .select('plan')
        .eq('id', user.id)
        .single();

      if (creator?.plan === 'free' && updates.theme_name !== 'minimal') {
        return respond(403, { error: 'Custom themes require Pro plan', upgrade_required: true });
      }
    }

    const { data: updated, error } = await supabase
      .from('creators')
      .update(updates)
      .eq('id', user.id)
      .select()
      .single();

    if (error) return respond(500, { error: error.message });
    return respond(200, { creator: updated });
  }

  return respond(405, { error: 'Method not allowed' });
};
