const { getSupabaseAdmin, setCors, getCreatorFromToken } = require('./utils/helpers');

const ALLOWED_FILE_TYPES = [
  'application/pdf', 'application/zip', 'application/x-zip-compressed', 'application/epub+zip', 'application/json',
  'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4', 'audio/flac',
  'video/mp4', 'video/webm',
  'image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml',
  'text/plain', 'text/csv', 'text/html', 'text/css', 'text/javascript',
  'application/x-rar-compressed', 'application/x-7z-compressed',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'font/ttf', 'font/otf', 'font/woff', 'font/woff2',
];

const MAX_FILE_SIZE = 500 * 1024 * 1024;
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_PREVIEW_SIZE = 50 * 1024 * 1024;

module.exports = async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const user = await getCreatorFromToken(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const { file_name, file_type, file_size, upload_type } = req.body;
    if (!file_name || !file_type || !file_size || !upload_type) return res.status(400).json({ error: 'file_name, file_type, file_size, and upload_type are required' });
    if (!['product', 'cover', 'avatar', 'preview'].includes(upload_type)) return res.status(400).json({ error: 'Invalid upload_type' });

    let bucket, maxSize;
    const timestamp = Date.now();
    const safeFileName = file_name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = `${user.id}/${timestamp}_${safeFileName}`;

    switch (upload_type) {
      case 'product': bucket = 'product-files'; maxSize = MAX_FILE_SIZE; break;
      case 'cover':
        bucket = 'cover-images'; maxSize = MAX_IMAGE_SIZE;
        if (!file_type.startsWith('image/')) return res.status(400).json({ error: 'Cover image must be an image file' });
        break;
      case 'avatar':
        bucket = 'avatars'; maxSize = 5 * 1024 * 1024;
        if (!file_type.startsWith('image/')) return res.status(400).json({ error: 'Avatar must be an image file' });
        break;
      case 'preview': bucket = 'product-previews'; maxSize = MAX_PREVIEW_SIZE; break;
    }

    if (file_size > maxSize) return res.status(400).json({ error: `File size exceeds ${Math.round(maxSize / 1024 / 1024)}MB limit` });
    if (upload_type === 'product' && !ALLOWED_FILE_TYPES.includes(file_type)) return res.status(400).json({ error: 'File type not allowed' });

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.storage.from(bucket).createSignedUploadUrl(filePath);
    if (error) return res.status(500).json({ error: 'Failed to create upload URL: ' + error.message });

    let publicUrl = '';
    if (bucket !== 'product-files') {
      const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(filePath);
      publicUrl = urlData?.publicUrl || '';
    }

    return res.status(200).json({ upload_url: data.signedUrl, token: data.token, file_path: filePath, public_url: publicUrl, bucket });
  } catch (err) {
    console.error('upload-url error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
