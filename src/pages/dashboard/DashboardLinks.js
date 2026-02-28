import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useApi } from '../../hooks/useApi';
import { ICON_OPTIONS } from '../../components/LinkIcons';

export default function DashboardLinks() {
  const { apiFetch } = useApi();
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ label: '', url: '', icon: 'website' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const dragItem = useRef(null);
  const dragOverItem = useRef(null);

  const loadLinks = useCallback(async () => {
    try {
      const { data: { session } } = await (await import('../../utils/supabaseClient')).supabase.auth.getSession();
      if (!session) return;
      const { data: creator } = await (await import('../../utils/supabaseClient')).supabase
        .from('creators').select('id').eq('id', session.user.id).single();
      if (creator) {
        const data = await apiFetch(`creator-links?creator_id=${creator.id}`);
        setLinks(data.links);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => { loadLinks(); }, [loadLinks]);

  const handleChange = (e) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const openCreate = () => {
    setEditing(null);
    setForm({ label: '', url: '', icon: 'website' });
    setShowForm(true);
    setError('');
  };

  const openEdit = (link) => {
    setEditing(link.id);
    setForm({ label: link.label, url: link.url, icon: link.icon });
    setShowForm(true);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (editing) {
        await apiFetch('creator-links', { method: 'PUT', body: JSON.stringify({ id: editing, ...form }) });
      } else {
        await apiFetch('creator-links', { method: 'POST', body: JSON.stringify(form) });
      }
      setShowForm(false);
      loadLinks();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteLink = async (link) => {
    if (!window.confirm(`Delete link "${link.label}"?`)) return;
    try {
      await apiFetch('creator-links', { method: 'DELETE', body: JSON.stringify({ id: link.id }) });
      loadLinks();
    } catch (err) { alert(err.message); }
  };

  const handleDragStart = (index) => {
    dragItem.current = index;
  };

  const handleDragEnter = (index) => {
    dragOverItem.current = index;
  };

  const handleDragEnd = async () => {
    const newLinks = [...links];
    const draggedItem = newLinks[dragItem.current];
    newLinks.splice(dragItem.current, 1);
    newLinks.splice(dragOverItem.current, 0, draggedItem);
    dragItem.current = null;
    dragOverItem.current = null;
    setLinks(newLinks);

    try {
      await apiFetch('creator-links', {
        method: 'PUT',
        body: JSON.stringify({ reorder: true, links: newLinks.map((l, i) => ({ id: l.id, sort_order: i })) }),
      });
    } catch (err) {
      console.error('Reorder failed:', err);
      loadLinks();
    }
  };

  if (loading) return <div className="loading-page"><div className="spinner" /></div>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h1 style={{ margin: 0 }}>Bio Links</h1>
        <button className="btn btn-primary" onClick={openCreate} disabled={links.length >= 8}>
          Add Link {links.length >= 8 ? '(Max 8)' : ''}
        </button>
      </div>

      <p style={{ color: 'var(--text-secondary)', marginBottom: '20px' }}>
        Add up to 8 custom links to your storefront. Drag to reorder.
      </p>

      {showForm && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowForm(false); }}>
          <div className="modal">
            <h2>{editing ? 'Edit Link' : 'Add Link'}</h2>
            {error && <div className="alert alert-error">{error}</div>}
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Label *</label>
                <input name="label" className="form-control" value={form.label} onChange={handleChange} placeholder="My YouTube Channel" required />
              </div>
              <div className="form-group">
                <label>URL *</label>
                <input name="url" type="url" className="form-control" value={form.url} onChange={handleChange} placeholder="https://youtube.com/@yourchannel" required />
              </div>
              <div className="form-group">
                <label>Icon</label>
                <select name="icon" className="form-control" value={form.icon} onChange={handleChange}>
                  {ICON_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                </select>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Update Link' : 'Add Link'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {links.length === 0 ? (
        <div className="empty-state card">
          <h3>No links yet</h3>
          <p>Add your social media, website, or other links to your storefront.</p>
          <button className="btn btn-primary" onClick={openCreate}>Add Your First Link</button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {links.map((link, index) => (
            <div
              key={link.id}
              draggable
              onDragStart={() => handleDragStart(index)}
              onDragEnter={() => handleDragEnter(index)}
              onDragEnd={handleDragEnd}
              onDragOver={(e) => e.preventDefault()}
              className="card"
              style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '16px', cursor: 'grab' }}
            >
              <div style={{ color: 'var(--text-muted)', fontSize: '1.2rem' }}>&#8942;&#8942;</div>
              <div style={{ flex: 1 }}>
                <strong>{link.label}</strong>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{link.url}</div>
              </div>
              <span className="badge badge-primary">{link.icon}</span>
              <button className="btn btn-sm btn-secondary" onClick={() => openEdit(link)}>Edit</button>
              <button className="btn btn-sm btn-danger" onClick={() => deleteLink(link)}>Delete</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
