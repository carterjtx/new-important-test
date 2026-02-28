const { getSupabaseAdmin, setCors, getCreatorFromToken } = require('./utils/helpers');

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();

  const supabase = getSupabaseAdmin();

  if (req.method === 'GET') {
    const creatorId = req.query?.creator_id;
    if (!creatorId) return res.status(400).json({ error: 'creator_id is required' });

    const { data: links } = await supabase.from('creator_links').select('*').eq('creator_id', creatorId).order('sort_order', { ascending: true });
    return res.status(200).json({ links: links || [] });
  }

  const user = await getCreatorFromToken(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });

  if (req.method === 'POST') {
    const { label, url, icon } = req.body;
    if (!label || !url) return res.status(400).json({ error: 'Label and URL are required' });

    const { count } = await supabase.from('creator_links').select('id', { count: 'exact', head: true }).eq('creator_id', user.id);
    if (count >= 8) return res.status(400).json({ error: 'Maximum 8 links allowed' });

    const { data: link, error } = await supabase.from('creator_links').insert({
      creator_id: user.id, label, url, icon: icon || 'website', sort_order: count || 0,
    }).select().single();

    if (error) return res.status(500).json({ error: error.message });
    return res.status(201).json({ link });
  }

  if (req.method === 'PUT') {
    const body = req.body;
    if (body.reorder && Array.isArray(body.links)) {
      for (let i = 0; i < body.links.length; i++) {
        await supabase.from('creator_links').update({ sort_order: i }).eq('id', body.links[i].id).eq('creator_id', user.id);
      }
      return res.status(200).json({ success: true });
    }

    const { id, label, url, icon } = body;
    if (!id) return res.status(400).json({ error: 'Link ID required' });

    const updates = {};
    if (label !== undefined) updates.label = label;
    if (url !== undefined) updates.url = url;
    if (icon !== undefined) updates.icon = icon;

    const { data: link, error } = await supabase.from('creator_links').update(updates).eq('id', id).eq('creator_id', user.id).select().single();
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ link });
  }

  if (req.method === 'DELETE') {
    const { id } = req.body;
    if (!id) return res.status(400).json({ error: 'Link ID required' });
    await supabase.from('creator_links').delete().eq('id', id).eq('creator_id', user.id);
    return res.status(200).json({ deleted: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
