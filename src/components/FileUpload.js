import React, { useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';

export default function FileUpload({ uploadType, onUploadComplete, accept, label, maxSizeMB }) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState('');
  const fileRef = useRef();
  const { getToken } = useAuth();

  const maxSize = (maxSizeMB || 500) * 1024 * 1024;

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > maxSize) {
      alert(`File too large. Max size: ${maxSizeMB || 500}MB`);
      return;
    }

    setUploading(true);
    setProgress('Getting upload URL...');

    try {
      const token = await getToken();
      const res = await fetch('/api/upload-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          file_name: file.name,
          file_type: file.type,
          file_size: file.size,
          upload_type: uploadType,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setProgress('Uploading file...');

      const uploadRes = await fetch(data.upload_url, {
        method: 'PUT',
        headers: { 'Content-Type': file.type },
        body: file,
      });

      if (!uploadRes.ok) throw new Error('Upload failed');

      setProgress('Done!');
      onUploadComplete({
        file_path: data.file_path,
        public_url: data.public_url,
        file_name: file.name,
        file_size: file.size,
        bucket: data.bucket,
      });
    } catch (err) {
      alert('Upload failed: ' + err.message);
    } finally {
      setUploading(false);
      setTimeout(() => setProgress(''), 2000);
    }
  };

  return (
    <div className="form-group">
      {label && <label>{label}</label>}
      <input
        ref={fileRef}
        type="file"
        accept={accept}
        onChange={handleUpload}
        disabled={uploading}
        className="form-control"
        style={{ padding: '8px' }}
      />
      {progress && <div className="form-hint">{progress}</div>}
    </div>
  );
}
