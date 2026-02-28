const { getSupabaseAdmin, respond, handleOptions } = require('./utils/helpers');

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return handleOptions();
  if (event.httpMethod !== 'GET') return respond(405, { error: 'Method not allowed' });

  try {
    const token = (event.queryStringParameters || {}).token;

    if (!token) {
      return respond(400, { error: 'Download token is required' });
    }

    const supabase = getSupabaseAdmin();

    const { data: dl, error } = await supabase
      .from('download_tokens')
      .select('*, products(file_path, file_name)')
      .eq('token', token)
      .single();

    if (error || !dl) {
      return respond(404, { error: 'Invalid download token' });
    }

    if (new Date(dl.expires_at) < new Date()) {
      return respond(410, { error: 'Download link has expired' });
    }

    if (dl.download_count >= dl.max_downloads) {
      return respond(410, { error: `Download limit reached (${dl.max_downloads} downloads)` });
    }

    await supabase.rpc('increment_download_count', { t_id: dl.id });

    const { data: signedUrl, error: signError } = await supabase.storage
      .from('product-files')
      .createSignedUrl(dl.products.file_path, 60);

    if (signError || !signedUrl?.signedUrl) {
      return respond(500, { error: 'Failed to generate download URL' });
    }

    return {
      statusCode: 302,
      headers: { Location: signedUrl.signedUrl },
      body: '',
    };
  } catch (err) {
    console.error('download error:', err);
    return respond(500, { error: 'Internal server error' });
  }
};
