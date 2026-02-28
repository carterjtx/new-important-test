import React, { useState, useEffect, useCallback } from 'react';
import { useApi } from '../../hooks/useApi';
import FileUpload from '../../components/FileUpload';

export default function DashboardBundles() {
  const { apiFetch } = useApi();
  const [bundles, setBundles] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ title: '', description: '', cover_image_url: '', bundle_price: '', product_ids: [] });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [bundleData, productData] = await Promise.all([
        apiFetch('bundles'),
        apiFetch('products'),
      ]);
      setBundles(bundleData.bundles);
      setProducts(productData.products);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleChange = (e) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const toggleProductId = (id) => {
    setForm(prev => ({
      ...prev,
      product_ids: prev.product_ids.includes(id)
        ? prev.product_ids.filter(p => p !== id)
        : [...prev.product_ids, id],
    }));
  };

  const openCreate = () => {
    setEditing(null);
    setForm({ title: '', description: '', cover_image_url: '', bundle_price: '', product_ids: [] });
    setShowForm(true);
    setError('');
  };

  const openEdit = (bundle) => {
    setEditing(bundle.id);
    setForm({
      title: bundle.title,
      description: bundle.description,
      cover_image_url: bundle.cover_image_url || '',
      bundle_price: bundle.bundle_price,
      product_ids: bundle.product_ids || [],
    });
    setShowForm(true);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.product_ids.length < 2) {
      setError('A bundle needs at least 2 products');
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form, bundle_price: parseFloat(form.bundle_price) };
      if (editing) {
        await apiFetch('bundles', { method: 'PUT', body: JSON.stringify({ id: editing, ...payload }) });
      } else {
        await apiFetch('bundles', { method: 'POST', body: JSON.stringify(payload) });
      }
      setShowForm(false);
      loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (bundle) => {
    try {
      await apiFetch('bundles', { method: 'PUT', body: JSON.stringify({ id: bundle.id, is_published: !bundle.is_published }) });
      loadData();
    } catch (err) { alert(err.message); }
  };

  const deleteBundle = async (bundle) => {
    if (!window.confirm(`Delete bundle "${bundle.title}"?`)) return;
    try {
      await apiFetch('bundles', { method: 'DELETE', body: JSON.stringify({ id: bundle.id }) });
      loadData();
    } catch (err) { alert(err.message); }
  };

  if (loading) return <div className="loading-page"><div className="spinner" /></div>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h1 style={{ margin: 0 }}>Bundles</h1>
        <button className="btn btn-primary" onClick={openCreate}>Create Bundle</button>
      </div>

      {showForm && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowForm(false); }}>
          <div className="modal" style={{ maxWidth: '560px' }}>
            <h2>{editing ? 'Edit Bundle' : 'New Bundle'}</h2>
            {error && <div className="alert alert-error">{error}</div>}
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Bundle Title *</label>
                <input name="title" className="form-control" value={form.title} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea name="description" className="form-control" value={form.description} onChange={handleChange} rows={3} />
              </div>
              <div className="form-group">
                <label>Bundle Price (USD) *</label>
                <input name="bundle_price" type="number" step="0.01" min="0.99" className="form-control" value={form.bundle_price} onChange={handleChange} required />
              </div>
              <FileUpload
                uploadType="cover"
                label="Bundle Cover Image"
                accept="image/*"
                maxSizeMB={10}
                onUploadComplete={(data) => setForm(prev => ({ ...prev, cover_image_url: data.public_url }))}
              />
              <div className="form-group">
                <label>Select Products (minimum 2) *</label>
                <div style={{ maxHeight: '200px', overflowY: 'auto', border: '1px solid var(--border)', borderRadius: '8px', padding: '8px' }}>
                  {products.map(p => (
                    <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 8px', cursor: 'pointer' }}>
                      <input type="checkbox" checked={form.product_ids.includes(p.id)} onChange={() => toggleProductId(p.id)} />
                      {p.title} (${p.price})
                    </label>
                  ))}
                  {products.length === 0 && <p style={{ color: 'var(--text-muted)', padding: '8px' }}>No products available. Create products first.</p>}
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Update Bundle' : 'Create Bundle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {bundles.length === 0 ? (
        <div className="empty-state card">
          <h3>No bundles yet</h3>
          <p>Create a bundle to sell multiple products at a discounted price.</p>
          <button className="btn btn-primary" onClick={openCreate}>Create Your First Bundle</button>
        </div>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr><th>Bundle</th><th>Price</th><th>Products</th><th>Sales</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {bundles.map(b => (
                <tr key={b.id}>
                  <td><strong>{b.title}</strong></td>
                  <td>${b.bundle_price}</td>
                  <td>{b.product_ids?.length || 0} items</td>
                  <td>{b.sales_count}</td>
                  <td>
                    <label className="toggle">
                      <input type="checkbox" checked={b.is_published} onChange={() => togglePublish(b)} />
                      <span className="toggle-slider" />
                    </label>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button className="btn btn-sm btn-secondary" onClick={() => openEdit(b)}>Edit</button>
                      <button className="btn btn-sm btn-danger" onClick={() => deleteBundle(b)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
