const { getSupabaseAdmin, respond, handleOptions, getCreatorFromToken } = require('./utils/helpers');

const ALLOWED_FILE_TYPES = [
  'application/pdf', 'application/zip', 'application/x-zip-compressed',
  'application/epub+zip', 'application/json',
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

const MAX_FILE_SIZE = 500 * 1024 * 1024; // 500MB
const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_PREVIEW_SIZE = 50 * 1024 * 1024; // 50MB

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return handleOptions();
  if (event.httpMethod !== 'POST') return respond(405, { error: 'Method not allowed' });

  try {
    const user = await getCreatorFromToken(event);
    if (!user) return respond(401, { error: 'Unauthorized' });

    const { file_name, file_type, file_size, upload_type } = JSON.parse(event.body);

    if (!file_name || !file_type || !file_size || !upload_type) {
      return respond(400, { error: 'file_name, file_type, file_size, and upload_type are required' });
    }

    if (!['product', 'cover', 'avatar', 'preview'].includes(upload_type)) {
      return respond(400, { error: 'upload_type must be product, cover, avatar, or preview' });
    }

    let bucket, maxSize, filePath;
    const timestamp = Date.now();
    const safeFileName = file_name.replace(/[^a-zA-Z0-9._-]/g, '_');

    switch (upload_type) {
      case 'product':
        bucket = 'product-files';
        maxSize = MAX_FILE_SIZE;
        filePath = `${user.id}/${timestamp}_${safeFileName}`;
        break;
      case 'cover':
        bucket = 'cover-images';
        maxSize = MAX_IMAGE_SIZE;
        if (!file_type.startsWith('image/')) {
          return respond(400, { error: 'Cover image must be an image file' });
        }
        filePath = `${user.id}/${timestamp}_${safeFileName}`;
        break;
      case 'avatar':
        bucket = 'avatars';
        maxSize = 5 * 1024 * 1024;
        if (!file_type.startsWith('image/')) {
          return respond(400, { error: 'Avatar must be an image file' });
        }
        filePath = `${user.id}/${timestamp}_${safeFileName}`;
        break;
      case 'preview':
        bucket = 'product-previews';
        maxSize = MAX_PREVIEW_SIZE;
        filePath = `${user.id}/${timestamp}_${safeFileName}`;
        break;
    }

    if (file_size > maxSize) {
      return respond(400, { error: `File size exceeds ${Math.round(maxSize / 1024 / 1024)}MB limit` });
    }

    if (upload_type === 'product' && !ALLOWED_FILE_TYPES.includes(file_type)) {
      return respond(400, { error: 'File type not allowed. Supported: PDF, ZIP, audio, video, images, documents, fonts' });
    }

    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUploadUrl(filePath);

    if (error) {
      return respond(500, { error: 'Failed to create upload URL: ' + error.message });
    }

    let publicUrl = '';
    if (bucket !== 'product-files') {
      const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(filePath);
      publicUrl = urlData?.publicUrl || '';
    }

    return respond(200, {
      upload_url: data.signedUrl,
      token: data.token,
      file_path: filePath,
      public_url: publicUrl,
      bucket,
    });
  } catch (err) {
    console.error('upload-url error:', err);
    return respond(500, { error: 'Internal server error' });
  }
};
