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

      const { data: products } = await supabase
        .from('products')
        .select('id, title, slug, description, price, cover_image_url, category, is_pay_what_you_want, minimum_price, sales_count, preview_file_url')
        .eq('creator_id', creator.id)
        .eq('is_published', true)
        .order('created_at', { ascending: false });

      return res.status(200).json({ products: products || [] });
    }

    if (params.id) {
      const { data: product } = await supabase.from('products').select('*').eq('id', params.id).single();
      return product ? res.status(200).json({ product }) : res.status(404).json({ error: 'Product not found' });
    }

    if (params.creator_id && params.slug) {
      const { data: product } = await supabase.from('products').select('*').eq('creator_id', params.creator_id).eq('slug', params.slug).single();
      return product ? res.status(200).json({ product }) : res.status(404).json({ error: 'Product not found' });
    }

    const user = await getCreatorFromToken(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const { data: products } = await supabase
      .from('products')
      .select('*')
      .eq('creator_id', user.id)
      .order('created_at', { ascending: false });

    return res.status(200).json({ products: products || [] });
  }

  if (req.method === 'POST') {
    const user = await getCreatorFromToken(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const body = req.body;
    const { title, description, long_description, price, file_path, file_name, file_size, cover_image_url, preview_file_url, category, download_limit_per_purchase, is_pay_what_you_want, minimum_price } = body;

    if (!title || !file_path) return res.status(400).json({ error: 'Title and file are required' });
    if (price < 0) return res.status(400).json({ error: 'Price must be non-negative' });
    if (file_size && file_size > 500 * 1024 * 1024) return res.status(400).json({ error: 'File size exceeds 500MB limit' });

    const { data: creator } = await supabase.from('creators').select('plan').eq('id', user.id).single();

    if (creator?.plan === 'free') {
      const { count } = await supabase.from('products').select('id', { count: 'exact', head: true }).eq('creator_id', user.id);
      if (count >= 3) return res.status(403).json({ error: 'Free plan is limited to 3 products. Upgrade to Pro for unlimited products.', upgrade_required: true });
    }

    const slug = slugify(title);
    let uniqueSlug = slug;
    let counter = 1;
    while (true) {
      const { data: existing } = await supabase.from('products').select('id').eq('creator_id', user.id).eq('slug', uniqueSlug).single();
      if (!existing) break;
      uniqueSlug = `${slug}-${counter++}`;
    }

    const { data: product, error } = await supabase.from('products').insert({
      creator_id: user.id, title, slug: uniqueSlug, description: description || '', long_description: long_description || '',
      price: price || 0, file_path, file_name: file_name || '', file_size: file_size || 0,
      cover_image_url: cover_image_url || '', preview_file_url: preview_file_url || '', category: category || 'Other',
      download_limit_per_purchase: download_limit_per_purchase || 3, is_pay_what_you_want: is_pay_what_you_want || false, minimum_price: minimum_price || 0,
    }).select().single();

    if (error) return res.status(500).json({ error: error.message });
    return res.status(201).json({ product });
  }

  if (req.method === 'PUT') {
    const user = await getCreatorFromToken(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const { id, ...updates } = req.body;
    if (!id) return res.status(400).json({ error: 'Product ID required' });
    if (updates.file_size && updates.file_size > 500 * 1024 * 1024) return res.status(400).json({ error: 'File size exceeds 500MB limit' });

    const { data: product, error } = await supabase.from('products').update(updates).eq('id', id).eq('creator_id', user.id).select().single();
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ product });
  }

  if (req.method === 'DELETE') {
    const user = await getCreatorFromToken(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const { id } = req.body;
    if (!id) return res.status(400).json({ error: 'Product ID required' });

    const { error } = await supabase.from('products').delete().eq('id', id).eq('creator_id', user.id);
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ deleted: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
