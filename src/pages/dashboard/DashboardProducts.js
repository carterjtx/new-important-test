import React, { useState, useEffect, useCallback } from 'react';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import FileUpload from '../../components/FileUpload';

const CATEGORIES = ['Template', 'Audio', 'eBook', 'Software', 'Art', 'Other'];

const emptyProduct = {
  title: '', description: '', long_description: '', price: '', file_path: '', file_name: '',
  file_size: 0, cover_image_url: '', preview_file_url: '', category: 'Other',
  download_limit_per_purchase: 3, is_pay_what_you_want: false, minimum_price: '',
};

export default function DashboardProducts() {
  const { apiFetch } = useApi();
  const { creator } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyProduct);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadProducts = useCallback(async () => {
    try {
      const data = await apiFetch('products');
      setProducts(data.products);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => { loadProducts(); }, [loadProducts]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const openCreate = () => {
    if (creator?.plan === 'free' && products.length >= 3) {
      setError('Free plan limited to 3 products. Upgrade to Pro for unlimited products!');
      return;
    }
    setEditing(null);
    setForm(emptyProduct);
    setShowForm(true);
    setError('');
  };

  const openEdit = (product) => {
    setEditing(product.id);
    setForm({
      title: product.title,
      description: product.description,
      long_description: product.long_description || '',
      price: product.price,
      file_path: product.file_path,
      file_name: product.file_name,
      file_size: product.file_size,
      cover_image_url: product.cover_image_url || '',
      preview_file_url: product.preview_file_url || '',
      category: product.category,
      download_limit_per_purchase: product.download_limit_per_purchase,
      is_pay_what_you_want: product.is_pay_what_you_want,
      minimum_price: product.minimum_price || '',
    });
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
        price: parseFloat(form.price) || 0,
        download_limit_per_purchase: parseInt(form.download_limit_per_purchase) || 3,
        minimum_price: parseFloat(form.minimum_price) || 0,
      };

      if (!form.is_pay_what_you_want && payload.price < 0.99) {
        setError('Minimum price is $0.99');
        setSaving(false);
        return;
      }

      if (!form.file_path) {
        setError('Please upload a product file');
        setSaving(false);
        return;
      }

      if (editing) {
        await apiFetch('products', {
          method: 'PUT',
          body: JSON.stringify({ id: editing, ...payload }),
        });
      } else {
        await apiFetch('products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }

      setShowForm(false);
      loadProducts();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (product) => {
    try {
      await apiFetch('products', {
        method: 'PUT',
        body: JSON.stringify({ id: product.id, is_published: !product.is_published }),
      });
      loadProducts();
    } catch (err) {
      alert(err.message);
    }
  };

  const deleteProduct = async (product) => {
    if (!window.confirm(`Delete "${product.title}"? This cannot be undone.`)) return;
    try {
      await apiFetch('products', {
        method: 'DELETE',
        body: JSON.stringify({ id: product.id }),
      });
      loadProducts();
    } catch (err) {
      alert(err.message);
    }
  };

  if (loading) return <div className="loading-page"><div className="spinner" /></div>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h1 style={{ margin: 0 }}>Products</h1>
        <button className="btn btn-primary" onClick={openCreate}>Add Product</button>
      </div>

      {error && !showForm && <div className="alert alert-error">{error}</div>}

      {creator?.plan === 'free' && (
        <div className="alert alert-info" style={{ marginBottom: '20px' }}>
          Free plan: {products.length}/3 products used.
          {products.length >= 3 && ' Upgrade to Pro for unlimited products!'}
        </div>
      )}

      {showForm && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowForm(false); }}>
          <div className="modal" style={{ maxWidth: '600px', maxHeight: '90vh', overflowY: 'auto' }}>
            <h2>{editing ? 'Edit Product' : 'New Product'}</h2>
            {error && <div className="alert alert-error">{error}</div>}
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Title *</label>
                <input name="title" className="form-control" value={form.title} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Short Description</label>
                <input name="description" className="form-control" value={form.description} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label>Long Description (Markdown supported)</label>
                <textarea name="long_description" className="form-control" value={form.long_description} onChange={handleChange} rows={4} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div className="form-group">
                  <label>Price (USD) *</label>
                  <input name="price" type="number" step="0.01" min="0" className="form-control" value={form.price} onChange={handleChange} required />
                </div>
                <div className="form-group">
                  <label>Category</label>
                  <select name="category" className="form-control" value={form.category} onChange={handleChange}>
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input type="checkbox" name="is_pay_what_you_want" checked={form.is_pay_what_you_want} onChange={handleChange} />
                  Pay What You Want pricing
                </label>
              </div>
              {form.is_pay_what_you_want && (
                <div className="form-group">
                  <label>Minimum Price (USD)</label>
                  <input name="minimum_price" type="number" step="0.01" min="0.50" className="form-control" value={form.minimum_price} onChange={handleChange} />
                </div>
              )}
              <div className="form-group">
                <label>Download Limit Per Purchase</label>
                <input name="download_limit_per_purchase" type="number" min="1" max="100" className="form-control" value={form.download_limit_per_purchase} onChange={handleChange} />
              </div>
              <FileUpload
                uploadType="product"
                label="Product File *"
                onUploadComplete={(data) => setForm(prev => ({ ...prev, file_path: data.file_path, file_name: data.file_name, file_size: data.file_size }))}
              />
              {form.file_name && <div className="form-hint" style={{ marginTop: '-12px', marginBottom: '12px' }}>Current: {form.file_name}</div>}
              <FileUpload
                uploadType="cover"
                label="Cover Image"
                accept="image/*"
                maxSizeMB={10}
                onUploadComplete={(data) => setForm(prev => ({ ...prev, cover_image_url: data.public_url }))}
              />
              {form.cover_image_url && <img src={form.cover_image_url} alt="Cover" style={{ width: '100px', borderRadius: '8px', marginBottom: '12px' }} />}
              <FileUpload
                uploadType="preview"
                label="Preview File (optional free sample)"
                maxSizeMB={50}
                onUploadComplete={(data) => setForm(prev => ({ ...prev, preview_file_url: data.public_url }))}
              />
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Update Product' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {products.length === 0 ? (
        <div className="empty-state card">
          <h3>No products yet</h3>
          <p>Create your first digital product to start selling.</p>
          <button className="btn btn-primary" onClick={openCreate}>Add Your First Product</button>
        </div>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Price</th>
                <th>Category</th>
                <th>Sales</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map(product => (
                <tr key={product.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      {product.cover_image_url && (
                        <img src={product.cover_image_url} alt="" style={{ width: '40px', height: '40px', borderRadius: '6px', objectFit: 'cover' }} />
                      )}
                      <div>
                        <strong>{product.title}</strong>
                        {product.is_pay_what_you_want && <span className="badge badge-primary" style={{ marginLeft: '6px' }}>PWYW</span>}
                      </div>
                    </div>
                  </td>
                  <td>${product.price}</td>
                  <td><span className="badge badge-primary">{product.category}</span></td>
                  <td>{product.sales_count}</td>
                  <td>
                    <label className="toggle">
                      <input type="checkbox" checked={product.is_published} onChange={() => togglePublish(product)} />
                      <span className="toggle-slider" />
                    </label>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button className="btn btn-sm btn-secondary" onClick={() => openEdit(product)}>Edit</button>
                      <button className="btn btn-sm btn-danger" onClick={() => deleteProduct(product)}>Delete</button>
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
