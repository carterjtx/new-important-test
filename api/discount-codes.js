const { getSupabaseAdmin, setCors, getCreatorFromToken } = require('./utils/helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();

  const supabase = getSupabaseAdmin();

  if (req.method === 'GET') {
    const params = req.query || {};

    if (params.validate) {
      const { data: creator } = await supabase.from('creators').select('id').eq('username', params.creator_username).single();
      if (!creator) return res.status(404).json({ error: 'Creator not found' });

      const { data: dc } = await supabase.from('discount_codes').select('*').eq('creator_id', creator.id).eq('code', params.code).eq('is_active', true).single();
      if (!dc) return res.status(404).json({ error: 'Invalid discount code' });
      if (dc.expires_at && new Date(dc.expires_at) < new Date()) return res.status(400).json({ error: 'Discount code has expired' });
      if (dc.max_uses && dc.current_uses >= dc.max_uses) return res.status(400).json({ error: 'Discount code usage limit reached' });
      if (params.product_id && dc.applies_to === 'specific' && !dc.product_ids.includes(params.product_id)) {
        return res.status(400).json({ error: 'Code does not apply to this product' });
      }

      return res.status(200).json({ valid: true, discount_type: dc.discount_type, discount_value: dc.discount_value });
    }

    const user = await getCreatorFromToken(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const { data: codes } = await supabase.from('discount_codes').select('*').eq('creator_id', user.id).order('created_at', { ascending: false });
    return res.status(200).json({ codes: codes || [] });
  }

  const user = await getCreatorFromToken(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });

  if (req.method === 'POST') {
    const { code, discount_type, discount_value, applies_to, product_ids, max_uses, expires_at } = req.body;
    if (!code || !discount_type || !discount_value) return res.status(400).json({ error: 'code, discount_type, and discount_value are required' });
    if (!['percentage', 'fixed'].includes(discount_type)) return res.status(400).json({ error: 'discount_type must be percentage or fixed' });
    if (discount_type === 'percentage' && (discount_value < 1 || discount_value > 100)) return res.status(400).json({ error: 'Percentage discount must be between 1 and 100' });

    const { data: dc, error } = await supabase.from('discount_codes').insert({
      creator_id: user.id, code: code.toUpperCase(), discount_type, discount_value,
      applies_to: applies_to || 'all', product_ids: product_ids || [], max_uses: max_uses || null, expires_at: expires_at || null,
    }).select().single();

    if (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'Discount code already exists' });
      return res.status(500).json({ error: error.message });
    }
    return res.status(201).json({ discount_code: dc });
  }

  if (req.method === 'PUT') {
    const { id, ...updates } = req.body;
    if (!id) return res.status(400).json({ error: 'Discount code ID required' });
    if (updates.code) updates.code = updates.code.toUpperCase();

    const { data: dc, error } = await supabase.from('discount_codes').update(updates).eq('id', id).eq('creator_id', user.id).select().single();
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ discount_code: dc });
  }

  if (req.method === 'DELETE') {
    const { id } = req.body;
    if (!id) return res.status(400).json({ error: 'Discount code ID required' });
    await supabase.from('discount_codes').delete().eq('id', id).eq('creator_id', user.id);
    return res.status(200).json({ deleted: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
