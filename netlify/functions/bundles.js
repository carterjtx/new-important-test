const { getSupabaseAdmin, respond, handleOptions, getCreatorFromToken, slugify } = require('./utils/helpers');

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return handleOptions();

  const supabase = getSupabaseAdmin();

  if (event.httpMethod === 'GET') {
    const params = event.queryStringParameters || {};

    if (params.creator_username) {
      const { data: creator } = await supabase
        .from('creators')
        .select('id')
        .eq('username', params.creator_username)
        .single();

      if (!creator) return respond(404, { error: 'Creator not found' });

      const { data: bundles } = await supabase
        .from('bundles')
        .select('*')
        .eq('creator_id', creator.id)
        .eq('is_published', true)
        .order('created_at', { ascending: false });

      return respond(200, { bundles: bundles || [] });
    }

    if (params.id) {
      const { data: bundle } = await supabase
        .from('bundles')
        .select('*')
        .eq('id', params.id)
        .single();
      return bundle ? respond(200, { bundle }) : respond(404, { error: 'Bundle not found' });
    }

    const user = await getCreatorFromToken(event);
    if (!user) return respond(401, { error: 'Unauthorized' });

    const { data: bundles } = await supabase
      .from('bundles')
      .select('*')
      .eq('creator_id', user.id)
      .order('created_at', { ascending: false });

    return respond(200, { bundles: bundles || [] });
  }

  const user = await getCreatorFromToken(event);
  if (!user) return respond(401, { error: 'Unauthorized' });

  if (event.httpMethod === 'POST') {
    const body = JSON.parse(event.body);
    const { title, description, cover_image_url, bundle_price, product_ids } = body;

    if (!title || !bundle_price || !product_ids || product_ids.length < 2) {
      return respond(400, { error: 'Title, bundle_price, and at least 2 product_ids are required' });
    }

    const slug = slugify(title);
    let uniqueSlug = slug;
    let counter = 1;
    while (true) {
      const { data: existing } = await supabase
        .from('bundles')
        .select('id')
        .eq('creator_id', user.id)
        .eq('slug', uniqueSlug)
        .single();
      if (!existing) break;
      uniqueSlug = `${slug}-${counter++}`;
    }

    const { data: bundle, error } = await supabase.from('bundles').insert({
      creator_id: user.id,
      title,
      slug: uniqueSlug,
      description: description || '',
      cover_image_url: cover_image_url || '',
      bundle_price,
      product_ids,
    }).select().single();

    if (error) return respond(500, { error: error.message });
    return respond(201, { bundle });
  }

  if (event.httpMethod === 'PUT') {
    const body = JSON.parse(event.body);
    const { id, ...updates } = body;
    if (!id) return respond(400, { error: 'Bundle ID required' });

    const { data: bundle, error } = await supabase
      .from('bundles')
      .update(updates)
      .eq('id', id)
      .eq('creator_id', user.id)
      .select()
      .single();

    if (error) return respond(500, { error: error.message });
    return respond(200, { bundle });
  }

  if (event.httpMethod === 'DELETE') {
    const { id } = JSON.parse(event.body);
    if (!id) return respond(400, { error: 'Bundle ID required' });

    await supabase.from('bundles').delete().eq('id', id).eq('creator_id', user.id);
    return respond(200, { deleted: true });
  }

  return respond(405, { error: 'Method not allowed' });
};
