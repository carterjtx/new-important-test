const { getSupabaseAdmin, getSiteUrl, corsHeaders } = require('./utils/helpers');

exports.handler = async (event) => {
  if (event.httpMethod !== 'GET') {
    return { statusCode: 405, body: 'Method not allowed' };
  }

  try {
    const supabase = getSupabaseAdmin();
    const siteUrl = getSiteUrl();

    const { data: creators } = await supabase
      .from('creators')
      .select('username, updated_at')
      .eq('email_verified', true);

    const { data: products } = await supabase
      .from('products')
      .select('slug, creator_id, updated_at, creators!inner(username)')
      .eq('is_published', true);

    let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${siteUrl}</loc>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>`;

    (creators || []).forEach(c => {
      xml += `
  <url>
    <loc>${siteUrl}/store/${c.username}</loc>
    <lastmod>${new Date(c.updated_at).toISOString().split('T')[0]}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`;
    });

    (products || []).forEach(p => {
      xml += `
  <url>
    <loc>${siteUrl}/store/${p.creators.username}/${p.slug}</loc>
    <lastmod>${new Date(p.updated_at).toISOString().split('T')[0]}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.6</priority>
  </url>`;
    });

    xml += '\n</urlset>';

    return {
      statusCode: 200,
      headers: { ...corsHeaders(), 'Content-Type': 'application/xml' },
      body: xml,
    };
  } catch (err) {
    console.error('sitemap error:', err);
    return { statusCode: 500, body: 'Internal server error' };
  }
};
