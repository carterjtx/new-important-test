const { getSupabaseAdmin, respond, handleOptions, getCreatorFromToken } = require('./utils/helpers');
const { sendPayoutRequestEmail } = require('./utils/email');

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return handleOptions();
  if (event.httpMethod !== 'POST') return respond(405, { error: 'Method not allowed' });

  try {
    const user = await getCreatorFromToken(event);
    if (!user) return respond(401, { error: 'Unauthorized' });

    const supabase = getSupabaseAdmin();

    const { data: creator } = await supabase
      .from('creators')
      .select('email, display_name')
      .eq('id', user.id)
      .single();

    const { data: sales } = await supabase
      .from('sales')
      .select('net_amount')
      .eq('creator_id', user.id);

    const totalEarnings = (sales || []).reduce((sum, s) => sum + parseFloat(s.net_amount), 0);

    if (totalEarnings <= 0) {
      return respond(400, { error: 'No earnings available for payout' });
    }

    await sendPayoutRequestEmail({
      creatorEmail: creator.email,
      creatorName: creator.display_name,
      amount: totalEarnings.toFixed(2),
      creatorId: user.id,
    });

    return respond(200, { message: 'Payout request sent. We will process it within 5-7 business days.' });
  } catch (err) {
    console.error('request-payout error:', err);
    return respond(500, { error: 'Internal server error' });
  }
};
