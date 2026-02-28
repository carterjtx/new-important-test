import React, { useState, useEffect, useCallback } from 'react';
import { useApi } from '../../hooks/useApi';

export default function DashboardDiscounts() {
  const { apiFetch } = useApi();
  const [codes, setCodes] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    code: '', discount_type: 'percentage', discount_value: '',
    applies_to: 'all', product_ids: [], max_uses: '', expires_at: '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [codeData, productData] = await Promise.all([
        apiFetch('discount-codes'),
        apiFetch('products'),
      ]);
      setCodes(codeData.codes);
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

  const openCreate = () => {
    setEditing(null);
    setForm({ code: '', discount_type: 'percentage', discount_value: '', applies_to: 'all', product_ids: [], max_uses: '', expires_at: '' });
    setShowForm(true);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        ...form,
        discount_value: parseFloat(form.discount_value),
        max_uses: form.max_uses ? parseInt(form.max_uses) : null,
        expires_at: form.expires_at || null,
      };
      if (editing) {
        await apiFetch('discount-codes', { method: 'PUT', body: JSON.stringify({ id: editing, ...payload }) });
      } else {
        await apiFetch('discount-codes', { method: 'POST', body: JSON.stringify(payload) });
      }
      setShowForm(false);
      loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (code) => {
    try {
      await apiFetch('discount-codes', { method: 'PUT', body: JSON.stringify({ id: code.id, is_active: !code.is_active }) });
      loadData();
    } catch (err) { alert(err.message); }
  };

  const deleteCode = async (code) => {
    if (!window.confirm(`Delete code "${code.code}"?`)) return;
    try {
      await apiFetch('discount-codes', { method: 'DELETE', body: JSON.stringify({ id: code.id }) });
      loadData();
    } catch (err) { alert(err.message); }
  };

  if (loading) return <div className="loading-page"><div className="spinner" /></div>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h1 style={{ margin: 0 }}>Discount Codes</h1>
        <button className="btn btn-primary" onClick={openCreate}>Create Code</button>
      </div>

      {showForm && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowForm(false); }}>
          <div className="modal">
            <h2>{editing ? 'Edit Discount Code' : 'New Discount Code'}</h2>
            {error && <div className="alert alert-error">{error}</div>}
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Code *</label>
                <input name="code" className="form-control" value={form.code} onChange={handleChange} placeholder="SUMMER20" required style={{ textTransform: 'uppercase' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>Type</label>
                  <select name="discount_type" className="form-control" value={form.discount_type} onChange={handleChange}>
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed ($)</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Value *</label>
                  <input name="discount_value" type="number" step="0.01" min="0.01" className="form-control" value={form.discount_value} onChange={handleChange} required />
                </div>
              </div>
              <div className="form-group">
                <label>Applies To</label>
                <select name="applies_to" className="form-control" value={form.applies_to} onChange={handleChange}>
                  <option value="all">All Products</option>
                  <option value="specific">Specific Products</option>
                </select>
              </div>
              {form.applies_to === 'specific' && (
                <div className="form-group">
                  <label>Select Products</label>
                  <div style={{ maxHeight: '150px', overflowY: 'auto', border: '1px solid var(--border)', borderRadius: '8px', padding: '8px' }}>
                    {products.map(p => (
                      <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 8px', cursor: 'pointer' }}>
                        <input type="checkbox" checked={form.product_ids.includes(p.id)}
                          onChange={() => setForm(prev => ({
                            ...prev,
                            product_ids: prev.product_ids.includes(p.id)
                              ? prev.product_ids.filter(id => id !== p.id) : [...prev.product_ids, p.id]
                          }))} />
                        {p.title}
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>Max Uses (optional)</label>
                  <input name="max_uses" type="number" min="1" className="form-control" value={form.max_uses} onChange={handleChange} placeholder="Unlimited" />
                </div>
                <div className="form-group">
                  <label>Expires At (optional)</label>
                  <input name="expires_at" type="datetime-local" className="form-control" value={form.expires_at} onChange={handleChange} />
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Update' : 'Create Code'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {codes.length === 0 ? (
        <div className="empty-state card">
          <h3>No discount codes yet</h3>
          <p>Create discount codes to offer special deals to your customers.</p>
          <button className="btn btn-primary" onClick={openCreate}>Create Your First Code</button>
        </div>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr><th>Code</th><th>Discount</th><th>Usage</th><th>Expires</th><th>Active</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {codes.map(c => (
                <tr key={c.id}>
                  <td><strong>{c.code}</strong></td>
                  <td>{c.discount_type === 'percentage' ? `${c.discount_value}%` : `$${c.discount_value}`}</td>
                  <td>{c.current_uses}{c.max_uses ? ` / ${c.max_uses}` : ''}</td>
                  <td>{c.expires_at ? new Date(c.expires_at).toLocaleDateString() : 'Never'}</td>
                  <td>
                    <label className="toggle">
                      <input type="checkbox" checked={c.is_active} onChange={() => toggleActive(c)} />
                      <span className="toggle-slider" />
                    </label>
                  </td>
                  <td><button className="btn btn-sm btn-danger" onClick={() => deleteCode(c)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
