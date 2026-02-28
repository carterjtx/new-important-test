const { getSupabaseAdmin, setCors } = require('./utils/helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const token = (req.query || {}).token;
    if (!token) return res.status(400).json({ error: 'Download token is required' });

    const supabase = getSupabaseAdmin();
    const { data: dl, error } = await supabase
      .from('download_tokens')
      .select('*, products(file_path, file_name)')
      .eq('token', token)
      .single();

    if (error || !dl) return res.status(404).json({ error: 'Invalid download token' });
    if (new Date(dl.expires_at) < new Date()) return res.status(410).json({ error: 'Download link has expired' });
    if (dl.download_count >= dl.max_downloads) return res.status(410).json({ error: `Download limit reached (${dl.max_downloads} downloads)` });

    await supabase.rpc('increment_download_count', { t_id: dl.id });

    const { data: signedUrl, error: signError } = await supabase.storage
      .from('product-files')
      .createSignedUrl(dl.products.file_path, 60);

    if (signError || !signedUrl?.signedUrl) return res.status(500).json({ error: 'Failed to generate download URL' });

    return res.redirect(302, signedUrl.signedUrl);
  } catch (err) {
    console.error('download error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
