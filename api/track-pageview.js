const { getSupabaseAdmin, setCors } = require('./utils/helpers');
const crypto = require('crypto');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { creator_id } = req.body;
    if (!creator_id) return res.status(400).json({ error: 'creator_id required' });

    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim()
      || req.headers['x-real-ip']
      || 'unknown';

    const ipHash = crypto.createHash('sha256').update(ip + creator_id).digest('hex').substring(0, 32);

    const supabase = getSupabaseAdmin();
    await supabase.from('page_view_logs').upsert(
      { creator_id, ip_hash: ipHash, viewed_at: new Date().toISOString().split('T')[0] },
      { onConflict: 'creator_id,ip_hash,viewed_at', ignoreDuplicates: true }
    );

    return res.status(200).json({ tracked: true });
  } catch (err) {
    console.error('track-pageview error:', err);
    return res.status(200).json({ tracked: false });
  }
};
