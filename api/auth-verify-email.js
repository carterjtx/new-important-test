const { getSupabaseAdmin, setCors, getCreatorFromToken } = require('./utils/helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const user = await getCreatorFromToken(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const supabase = getSupabaseAdmin();
    const { data: authUser } = await supabase.auth.admin.getUserById(user.id);

    if (authUser?.user?.email_confirmed_at) {
      await supabase
        .from('creators')
        .update({ email_verified: true })
        .eq('id', user.id);

      return res.status(200).json({ verified: true });
    }

    return res.status(200).json({ verified: false, message: 'Email not yet verified. Please check your inbox.' });
  } catch (err) {
    console.error('auth-verify-email error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
