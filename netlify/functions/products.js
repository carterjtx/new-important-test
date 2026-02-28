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

      const { data: products } = await supabase
        .from('products')
        .select('id, title, slug, description, price, cover_image_url, category, is_pay_what_you_want, minimum_price, sales_count, preview_file_url')
        .eq('creator_id', creator.id)
        .eq('is_published', true)
        .order('created_at', { ascending: false });

      return respond(200, { products: products || [] });
    }

    if (params.id) {
      const { data: product } = await supabase
        .from('products')
        .select('*')
        .eq('id', params.id)
        .single();
      return product ? respond(200, { product }) : respond(404, { error: 'Product not found' });
    }

    if (params.creator_id && params.slug) {
      const { data: product } = await supabase
        .from('products')
        .select('*')
        .eq('creator_id', params.creator_id)
        .eq('slug', params.slug)
        .single();
      return product ? respond(200, { product }) : respond(404, { error: 'Product not found' });
    }

    const user = await getCreatorFromToken(event);
    if (!user) return respond(401, { error: 'Unauthorized' });

    const { data: products } = await supabase
      .from('products')
      .select('*')
      .eq('creator_id', user.id)
      .order('created_at', { ascending: false });

    return respond(200, { products: products || [] });
  }

  if (event.httpMethod === 'POST') {
    const user = await getCreatorFromToken(event);
    if (!user) return respond(401, { error: 'Unauthorized' });

    const body = JSON.parse(event.body);
    const { title, description, long_description, price, file_path, file_name, file_size, cover_image_url, preview_file_url, category, download_limit_per_purchase, is_pay_what_you_want, minimum_price } = body;

    if (!title || !file_path) {
      return respond(400, { error: 'Title and file are required' });
    }

    if (price < 0) {
      return respond(400, { error: 'Price must be non-negative' });
    }

    if (file_size && file_size > 500 * 1024 * 1024) {
      return respond(400, { error: 'File size exceeds 500MB limit' });
    }

    const { data: creator } = await supabase
      .from('creators')
      .select('plan')
      .eq('id', user.id)
      .single();

    if (creator?.plan === 'free') {
      const { count } = await supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('creator_id', user.id);

      if (count >= 3) {
        return respond(403, { error: 'Free plan is limited to 3 products. Upgrade to Pro for unlimited products.', upgrade_required: true });
      }
    }

    const slug = slugify(title);
    let uniqueSlug = slug;
    let counter = 1;
    while (true) {
      const { data: existing } = await supabase
        .from('products')
        .select('id')
        .eq('creator_id', user.id)
        .eq('slug', uniqueSlug)
        .single();
      if (!existing) break;
      uniqueSlug = `${slug}-${counter++}`;
    }

    const { data: product, error } = await supabase.from('products').insert({
      creator_id: user.id,
      title,
      slug: uniqueSlug,
      description: description || '',
      long_description: long_description || '',
      price: price || 0,
      file_path,
      file_name: file_name || '',
      file_size: file_size || 0,
      cover_image_url: cover_image_url || '',
      preview_file_url: preview_file_url || '',
      category: category || 'Other',
      download_limit_per_purchase: download_limit_per_purchase || 3,
      is_pay_what_you_want: is_pay_what_you_want || false,
      minimum_price: minimum_price || 0,
    }).select().single();

    if (error) return respond(500, { error: error.message });
    return respond(201, { product });
  }

  if (event.httpMethod === 'PUT') {
    const user = await getCreatorFromToken(event);
    if (!user) return respond(401, { error: 'Unauthorized' });

    const body = JSON.parse(event.body);
    const { id, ...updates } = body;
    if (!id) return respond(400, { error: 'Product ID required' });

    if (updates.file_size && updates.file_size > 500 * 1024 * 1024) {
      return respond(400, { error: 'File size exceeds 500MB limit' });
    }

    const { data: product, error } = await supabase
      .from('products')
      .update(updates)
      .eq('id', id)
      .eq('creator_id', user.id)
      .select()
      .single();

    if (error) return respond(500, { error: error.message });
    return respond(200, { product });
  }

  if (event.httpMethod === 'DELETE') {
    const user = await getCreatorFromToken(event);
    if (!user) return respond(401, { error: 'Unauthorized' });

    const { id } = JSON.parse(event.body);
    if (!id) return respond(400, { error: 'Product ID required' });

    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', id)
      .eq('creator_id', user.id);

    if (error) return respond(500, { error: error.message });
    return respond(200, { deleted: true });
  }

  return respond(405, { error: 'Method not allowed' });
};
