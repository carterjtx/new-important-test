const { getSupabaseAdmin, respond, handleOptions } = require('./utils/helpers');
const crypto = require('crypto');

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return handleOptions();
  if (event.httpMethod !== 'POST') return respond(405, { error: 'Method not allowed' });

  try {
    const { creator_id } = JSON.parse(event.body);
    if (!creator_id) return respond(400, { error: 'creator_id required' });

    const ip = event.headers['x-forwarded-for']?.split(',')[0]?.trim()
      || event.headers['client-ip']
      || 'unknown';

    const ipHash = crypto.createHash('sha256').update(ip + creator_id).digest('hex').substring(0, 32);

    const supabase = getSupabaseAdmin();

    const { error } = await supabase.from('page_view_logs').upsert(
      {
        creator_id,
        ip_hash: ipHash,
        viewed_at: new Date().toISOString().split('T')[0],
      },
      { onConflict: 'creator_id,ip_hash,viewed_at', ignoreDuplicates: true }
    );

    if (error) console.error('Page view tracking error:', error);

    return respond(200, { tracked: true });
  } catch (err) {
    console.error('track-pageview error:', err);
    return respond(200, { tracked: false });
  }
};
