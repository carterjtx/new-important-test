const { getSupabaseAdmin, setCors, getCreatorFromToken } = require('./utils/helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();

  const supabase = getSupabaseAdmin();

  if (req.method === 'GET') {
    const username = req.query?.username;
    if (!username) return res.status(400).json({ error: 'Username parameter required' });

    const { data: creator } = await supabase
      .from('creators')
      .select('id, username, display_name, bio, avatar_url, theme_name')
      .eq('username', username)
      .single();

    if (!creator) return res.status(404).json({ error: 'Creator not found' });
    return res.status(200).json({ creator });
  }

  if (req.method === 'PUT') {
    const user = await getCreatorFromToken(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const body = req.body;
    const allowedFields = ['display_name', 'bio', 'avatar_url', 'theme_name'];
    const updates = {};
    for (const field of allowedFields) {
      if (body[field] !== undefined) updates[field] = body[field];
    }

    if (updates.theme_name) {
      const validThemes = ['minimal', 'bold', 'sunset', 'night', 'forest'];
      if (!validThemes.includes(updates.theme_name)) return res.status(400).json({ error: 'Invalid theme name' });

      const { data: creator } = await supabase.from('creators').select('plan').eq('id', user.id).single();
      if (creator?.plan === 'free' && updates.theme_name !== 'minimal') {
        return res.status(403).json({ error: 'Custom themes require Pro plan', upgrade_required: true });
      }
    }

    const { data: updated, error } = await supabase.from('creators').update(updates).eq('id', user.id).select().single();
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ creator: updated });
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
