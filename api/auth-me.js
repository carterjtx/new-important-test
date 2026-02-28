const { getSupabaseAdmin, setCors, getCreatorFromToken } = require('./utils/helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const user = await getCreatorFromToken(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const supabase = getSupabaseAdmin();
    const { data: creator, error } = await supabase
      .from('creators')
      .select('*')
      .eq('id', user.id)
      .single();

    if (error || !creator) {
      return res.status(404).json({ error: 'Creator profile not found' });
    }

    return res.status(200).json({ user, creator });
  } catch (err) {
    console.error('auth-me error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
