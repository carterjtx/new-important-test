const { getSupabaseAdmin, respond, handleOptions, getCreatorFromToken } = require('./utils/helpers');

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return handleOptions();

  const supabase = getSupabaseAdmin();

  if (event.httpMethod === 'GET') {
    const params = event.queryStringParameters || {};

    if (params.validate) {
      const { data: creator } = await supabase
        .from('creators')
        .select('id')
        .eq('username', params.creator_username)
        .single();

      if (!creator) return respond(404, { error: 'Creator not found' });

      const { data: dc } = await supabase
        .from('discount_codes')
        .select('*')
        .eq('creator_id', creator.id)
        .eq('code', params.code)
        .eq('is_active', true)
        .single();

      if (!dc) return respond(404, { error: 'Invalid discount code' });

      if (dc.expires_at && new Date(dc.expires_at) < new Date()) {
        return respond(400, { error: 'Discount code has expired' });
      }

      if (dc.max_uses && dc.current_uses >= dc.max_uses) {
        return respond(400, { error: 'Discount code usage limit reached' });
      }

      if (params.product_id && dc.applies_to === 'specific') {
        if (!dc.product_ids.includes(params.product_id)) {
          return respond(400, { error: 'Code does not apply to this product' });
        }
      }

      return respond(200, {
        valid: true,
        discount_type: dc.discount_type,
        discount_value: dc.discount_value,
      });
    }

    const user = await getCreatorFromToken(event);
    if (!user) return respond(401, { error: 'Unauthorized' });

    const { data: codes } = await supabase
      .from('discount_codes')
      .select('*')
      .eq('creator_id', user.id)
      .order('created_at', { ascending: false });

    return respond(200, { codes: codes || [] });
  }

  const user = await getCreatorFromToken(event);
  if (!user) return respond(401, { error: 'Unauthorized' });

  if (event.httpMethod === 'POST') {
    const body = JSON.parse(event.body);
    const { code, discount_type, discount_value, applies_to, product_ids, max_uses, expires_at } = body;

    if (!code || !discount_type || !discount_value) {
      return respond(400, { error: 'code, discount_type, and discount_value are required' });
    }

    if (!['percentage', 'fixed'].includes(discount_type)) {
      return respond(400, { error: 'discount_type must be percentage or fixed' });
    }

    if (discount_type === 'percentage' && (discount_value < 1 || discount_value > 100)) {
      return respond(400, { error: 'Percentage discount must be between 1 and 100' });
    }

    const { data: dc, error } = await supabase.from('discount_codes').insert({
      creator_id: user.id,
      code: code.toUpperCase(),
      discount_type,
      discount_value,
      applies_to: applies_to || 'all',
      product_ids: product_ids || [],
      max_uses: max_uses || null,
      expires_at: expires_at || null,
    }).select().single();

    if (error) {
      if (error.code === '23505') return respond(409, { error: 'Discount code already exists' });
      return respond(500, { error: error.message });
    }
    return respond(201, { discount_code: dc });
  }

  if (event.httpMethod === 'PUT') {
    const body = JSON.parse(event.body);
    const { id, ...updates } = body;
    if (!id) return respond(400, { error: 'Discount code ID required' });

    if (updates.code) updates.code = updates.code.toUpperCase();

    const { data: dc, error } = await supabase
      .from('discount_codes')
      .update(updates)
      .eq('id', id)
      .eq('creator_id', user.id)
      .select()
      .single();

    if (error) return respond(500, { error: error.message });
    return respond(200, { discount_code: dc });
  }

  if (event.httpMethod === 'DELETE') {
    const { id } = JSON.parse(event.body);
    if (!id) return respond(400, { error: 'Discount code ID required' });

    await supabase.from('discount_codes').delete().eq('id', id).eq('creator_id', user.id);
    return respond(200, { deleted: true });
  }

  return respond(405, { error: 'Method not allowed' });
};
