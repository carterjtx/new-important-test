const { getSupabaseAdmin, respond, handleOptions, getCreatorFromToken } = require('./utils/helpers');

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return handleOptions();

  const supabase = getSupabaseAdmin();

  if (event.httpMethod === 'GET') {
    const params = event.queryStringParameters || {};
    const creatorId = params.creator_id;

    if (!creatorId) return respond(400, { error: 'creator_id is required' });

    const { data: links } = await supabase
      .from('creator_links')
      .select('*')
      .eq('creator_id', creatorId)
      .order('sort_order', { ascending: true });

    return respond(200, { links: links || [] });
  }

  const user = await getCreatorFromToken(event);
  if (!user) return respond(401, { error: 'Unauthorized' });

  if (event.httpMethod === 'POST') {
    const { label, url, icon } = JSON.parse(event.body);

    if (!label || !url) {
      return respond(400, { error: 'Label and URL are required' });
    }

    const { count } = await supabase
      .from('creator_links')
      .select('id', { count: 'exact', head: true })
      .eq('creator_id', user.id);

    if (count >= 8) {
      return respond(400, { error: 'Maximum 8 links allowed' });
    }

    const { data: link, error } = await supabase.from('creator_links').insert({
      creator_id: user.id,
      label,
      url,
      icon: icon || 'website',
      sort_order: count || 0,
    }).select().single();

    if (error) return respond(500, { error: error.message });
    return respond(201, { link });
  }

  if (event.httpMethod === 'PUT') {
    const body = JSON.parse(event.body);

    if (body.reorder && Array.isArray(body.links)) {
      for (let i = 0; i < body.links.length; i++) {
        await supabase
          .from('creator_links')
          .update({ sort_order: i })
          .eq('id', body.links[i].id)
          .eq('creator_id', user.id);
      }
      return respond(200, { success: true });
    }

    const { id, label, url, icon } = body;
    if (!id) return respond(400, { error: 'Link ID required' });

    const updates = {};
    if (label !== undefined) updates.label = label;
    if (url !== undefined) updates.url = url;
    if (icon !== undefined) updates.icon = icon;

    const { data: link, error } = await supabase
      .from('creator_links')
      .update(updates)
      .eq('id', id)
      .eq('creator_id', user.id)
      .select()
      .single();

    if (error) return respond(500, { error: error.message });
    return respond(200, { link });
  }

  if (event.httpMethod === 'DELETE') {
    const { id } = JSON.parse(event.body);
    if (!id) return respond(400, { error: 'Link ID required' });

    await supabase
      .from('creator_links')
      .delete()
      .eq('id', id)
      .eq('creator_id', user.id);

    return respond(200, { deleted: true });
  }

  return respond(405, { error: 'Method not allowed' });
};
