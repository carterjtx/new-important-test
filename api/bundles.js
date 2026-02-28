const { getSupabaseAdmin, setCors, getCreatorFromToken, slugify } = require('./utils/helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();

  const supabase = getSupabaseAdmin();

  if (req.method === 'GET') {
    const params = req.query || {};

    if (params.creator_username) {
      const { data: creator } = await supabase.from('creators').select('id').eq('username', params.creator_username).single();
      if (!creator) return res.status(404).json({ error: 'Creator not found' });

      const { data: bundles } = await supabase.from('bundles').select('*').eq('creator_id', creator.id).eq('is_published', true).order('created_at', { ascending: false });
      return res.status(200).json({ bundles: bundles || [] });
    }

    if (params.id) {
      const { data: bundle } = await supabase.from('bundles').select('*').eq('id', params.id).single();
      return bundle ? res.status(200).json({ bundle }) : res.status(404).json({ error: 'Bundle not found' });
    }

    const user = await getCreatorFromToken(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const { data: bundles } = await supabase.from('bundles').select('*').eq('creator_id', user.id).order('created_at', { ascending: false });
    return res.status(200).json({ bundles: bundles || [] });
  }

  const user = await getCreatorFromToken(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });

  if (req.method === 'POST') {
    const { title, description, cover_image_url, bundle_price, product_ids } = req.body;
    if (!title || !bundle_price || !product_ids || product_ids.length < 2) {
      return res.status(400).json({ error: 'Title, bundle_price, and at least 2 product_ids are required' });
    }

    const slug = slugify(title);
    let uniqueSlug = slug;
    let counter = 1;
    while (true) {
      const { data: existing } = await supabase.from('bundles').select('id').eq('creator_id', user.id).eq('slug', uniqueSlug).single();
      if (!existing) break;
      uniqueSlug = `${slug}-${counter++}`;
    }

    const { data: bundle, error } = await supabase.from('bundles').insert({
      creator_id: user.id, title, slug: uniqueSlug, description: description || '',
      cover_image_url: cover_image_url || '', bundle_price, product_ids,
    }).select().single();

    if (error) return res.status(500).json({ error: error.message });
    return res.status(201).json({ bundle });
  }

  if (req.method === 'PUT') {
    const { id, ...updates } = req.body;
    if (!id) return res.status(400).json({ error: 'Bundle ID required' });

    const { data: bundle, error } = await supabase.from('bundles').update(updates).eq('id', id).eq('creator_id', user.id).select().single();
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ bundle });
  }

  if (req.method === 'DELETE') {
    const { id } = req.body;
    if (!id) return res.status(400).json({ error: 'Bundle ID required' });
    await supabase.from('bundles').delete().eq('id', id).eq('creator_id', user.id);
    return res.status(200).json({ deleted: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
