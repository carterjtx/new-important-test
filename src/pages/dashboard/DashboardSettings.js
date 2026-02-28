import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApi } from '../../hooks/useApi';
import FileUpload from '../../components/FileUpload';

const THEMES = [
  { name: 'minimal', label: 'Minimal', desc: 'Clean and simple with neutral tones', colors: ['#f8f9fa', '#6c5ce7', '#2d3436'] },
  { name: 'bold', label: 'Bold', desc: 'Dark background with vibrant reds', colors: ['#1a1a2e', '#e94560', '#ffffff'] },
  { name: 'sunset', label: 'Sunset', desc: 'Warm pinks and oranges', colors: ['#fff5f5', '#e17055', '#3d2c2c'] },
  { name: 'night', label: 'Night', desc: 'Deep dark theme with purple accents', colors: ['#0f0f1a', '#a29bfe', '#e0e0e0'] },
  { name: 'forest', label: 'Forest', desc: 'Natural greens and earthy tones', colors: ['#f0f7f0', '#27ae60', '#2d3a2d'] },
];

export default function DashboardSettings() {
  const { creator, refreshCreator } = useAuth();
  const { apiFetch } = useApi();
  const [form, setForm] = useState({ display_name: '', bio: '', avatar_url: '', theme_name: 'minimal' });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [payoutLoading, setPayoutLoading] = useState(false);

  useEffect(() => {
    if (creator) {
      setForm({
        display_name: creator.display_name || '',
        bio: creator.bio || '',
        avatar_url: creator.avatar_url || '',
        theme_name: creator.theme_name || 'minimal',
      });
    }
  }, [creator]);

  const handleChange = (e) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      await apiFetch('creator-profile', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      await refreshCreator();
      setMessage('Settings saved successfully!');
    } catch (err) {
      setError(err.data?.upgrade_required ? 'Custom themes require Pro plan. Upgrade to unlock all themes!' : err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleUpgrade = async () => {
    try {
      const data = await apiFetch('create-subscription', { method: 'POST' });
      window.location.href = data.url;
    } catch (err) {
      alert(err.message);
    }
  };

  const handleManageBilling = async () => {
    try {
      const data = await apiFetch('manage-subscription', { method: 'POST' });
      window.location.href = data.url;
    } catch (err) {
      alert(err.message);
    }
  };

  const handlePayout = async () => {
    setPayoutLoading(true);
    try {
      const data = await apiFetch('request-payout', { method: 'POST' });
      alert(data.message);
    } catch (err) {
      alert(err.message);
    } finally {
      setPayoutLoading(false);
    }
  };

  const handleVerifyEmail = async () => {
    try {
      const data = await apiFetch('auth-verify-email', { method: 'POST' });
      if (data.verified) {
        setMessage('Email verified!');
        refreshCreator();
      } else {
        setMessage(data.message);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  if (!creator) return <div className="loading-page"><div className="spinner" /></div>;

  return (
    <div>
      <h1>Settings</h1>

      {!creator.email_verified && (
        <div className="alert alert-warning" style={{ background: 'rgba(253,203,110,0.2)', color: '#e17055', marginBottom: '20px' }}>
          Your email is not verified. Your storefront won't be visible in search.
          <button className="btn btn-sm btn-secondary" style={{ marginLeft: '12px' }} onClick={handleVerifyEmail}>
            Check Verification Status
          </button>
        </div>
      )}

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="card" style={{ marginBottom: '24px' }}>
        <h2 style={{ marginBottom: '16px' }}>Subscription Plan</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '16px' }}>
          <span className={`badge ${creator.plan === 'pro' ? 'badge-primary' : 'badge-warning'}`} style={{ fontSize: '0.9rem', padding: '6px 14px' }}>
            {creator.plan.toUpperCase()} Plan
          </span>
          {creator.plan === 'pro' ? (
            <span style={{ color: 'var(--text-secondary)' }}>$12/month — 3% platform fee — Unlimited products</span>
          ) : (
            <span style={{ color: 'var(--text-secondary)' }}>Free — 10% platform fee — Up to 3 products</span>
          )}
        </div>
        {creator.plan === 'free' ? (
          <button className="btn btn-primary" onClick={handleUpgrade}>Upgrade to Pro — $12/mo</button>
        ) : (
          <button className="btn btn-secondary" onClick={handleManageBilling}>Manage Billing</button>
        )}
      </div>

      <form onSubmit={handleSave}>
        <div className="card" style={{ marginBottom: '24px' }}>
          <h2 style={{ marginBottom: '16px' }}>Profile</h2>
          <div className="form-group">
            <label>Display Name</label>
            <input name="display_name" className="form-control" value={form.display_name} onChange={handleChange} />
          </div>
          <div className="form-group">
            <label>Bio</label>
            <textarea name="bio" className="form-control" value={form.bio} onChange={handleChange} rows={3} />
          </div>
          <div className="form-group">
            <label>Username</label>
            <input className="form-control" value={creator.username} disabled />
            <div className="form-hint">Your storefront URL: /store/{creator.username}</div>
          </div>
          <FileUpload
            uploadType="avatar"
            label="Avatar"
            accept="image/*"
            maxSizeMB={5}
            onUploadComplete={(data) => setForm(prev => ({ ...prev, avatar_url: data.public_url }))}
          />
          {form.avatar_url && (
            <img src={form.avatar_url} alt="Avatar" style={{ width: '80px', height: '80px', borderRadius: '50%', objectFit: 'cover', marginBottom: '12px' }} />
          )}
        </div>

        <div className="card" style={{ marginBottom: '24px' }}>
          <h2 style={{ marginBottom: '16px' }}>
            Theme
            {creator.plan === 'free' && <span className="badge badge-warning" style={{ marginLeft: '8px' }}>Pro Only</span>}
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '12px' }}>
            {THEMES.map(theme => {
              const locked = creator.plan === 'free' && theme.name !== 'minimal';
              return (
                <label
                  key={theme.name}
                  style={{
                    border: form.theme_name === theme.name ? '2px solid var(--primary)' : '2px solid var(--border)',
                    borderRadius: '12px',
                    padding: '16px',
                    cursor: locked ? 'not-allowed' : 'pointer',
                    opacity: locked ? 0.5 : 1,
                    textAlign: 'center',
                    transition: 'border-color 0.2s',
                  }}
                >
                  <input
                    type="radio"
                    name="theme_name"
                    value={theme.name}
                    checked={form.theme_name === theme.name}
                    onChange={handleChange}
                    disabled={locked}
                    style={{ display: 'none' }}
                  />
                  <div style={{ display: 'flex', gap: '4px', justifyContent: 'center', marginBottom: '8px' }}>
                    {theme.colors.map((c, i) => (
                      <div key={i} style={{ width: '20px', height: '20px', borderRadius: '50%', background: c, border: '1px solid rgba(0,0,0,0.1)' }} />
                    ))}
                  </div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{theme.label}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{theme.desc}</div>
                  {locked && <div style={{ fontSize: '0.7rem', color: 'var(--danger)', marginTop: '4px' }}>Upgrade to Pro</div>}
                </label>
              );
            })}
          </div>
        </div>

        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>

      <div className="card" style={{ marginTop: '24px' }}>
        <h2 style={{ marginBottom: '16px' }}>Earnings & Payout</h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '16px' }}>
          Request a payout of your earnings. We'll process it within 5-7 business days.
        </p>
        <button className="btn btn-success" onClick={handlePayout} disabled={payoutLoading}>
          {payoutLoading ? 'Requesting...' : 'Request Payout'}
        </button>
      </div>

      <div className="card" style={{ marginTop: '24px' }}>
        <h2 style={{ marginBottom: '16px' }}>Embed Widget</h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '12px' }}>
          Copy and paste this code on your website to embed product widgets. Replace PRODUCT_ID with your product's ID.
        </p>
        <div style={{ background: 'var(--bg)', padding: '12px', borderRadius: '8px', fontFamily: 'monospace', fontSize: '0.85rem', wordBreak: 'break-all' }}>
          {`<iframe src="${window.location.origin}/embed/PRODUCT_ID" width="320" height="420" frameborder="0"></iframe>`}
        </div>
      </div>
    </div>
  );
}
