import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import { LinkIcon } from '../components/LinkIcons';

export default function StorefrontPage() {
  const { username } = useParams();
  const [searchParams] = useSearchParams();
  const [creator, setCreator] = useState(null);
  const [products, setProducts] = useState([]);
  const [bundles, setBundles] = useState([]);
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showTipModal, setShowTipModal] = useState(false);
  const [tipForm, setTipForm] = useState({ email: '', amount: '5' });
  const [tipLoading, setTipLoading] = useState(false);

  const loadStorefront = useCallback(async () => {
    try {
      const creatorRes = await fetch(`/api/creator-profile?username=${username}`);
      const creatorData = await creatorRes.json();
      if (!creatorRes.ok) { setError('Creator not found'); setLoading(false); return; }
      setCreator(creatorData.creator);

      const [productRes, bundleRes, linkRes] = await Promise.all([
        fetch(`/api/products?creator_username=${username}`),
        fetch(`/api/bundles?creator_username=${username}`),
        fetch(`/api/creator-links?creator_id=${creatorData.creator.id}`),
      ]);

      const productData = await productRes.json();
      const bundleData = await bundleRes.json();
      const linkData = await linkRes.json();

      setProducts(productData.products || []);
      setBundles(bundleData.bundles || []);
      setLinks(linkData.links || []);

      fetch('/api/track-pageview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ creator_id: creatorData.creator.id }),
      }).catch(() => {});
    } catch (err) {
      setError('Failed to load storefront');
    } finally {
      setLoading(false);
    }
  }, [username]);

  useEffect(() => { loadStorefront(); }, [loadStorefront]);

  useEffect(() => {
    if (creator) {
      document.title = `${creator.display_name} — CreatorDrop`;
      setMeta('description', creator.bio || `Check out ${creator.display_name}'s digital products on CreatorDrop`);
      setMeta('og:title', `${creator.display_name} — CreatorDrop`);
      setMeta('og:description', creator.bio || `Digital products by ${creator.display_name}`);
      setMeta('og:image', creator.avatar_url || '');
      setMeta('og:url', window.location.href);
    }
  }, [creator]);

  const setMeta = (name, content) => {
    const isOg = name.startsWith('og:');
    const selector = isOg ? `meta[property="${name}"]` : `meta[name="${name}"]`;
    let el = document.querySelector(selector);
    if (!el) {
      el = document.createElement('meta');
      if (isOg) el.setAttribute('property', name);
      else el.setAttribute('name', name);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  const handleTip = async (e) => {
    e.preventDefault();
    setTipLoading(true);
    try {
      const res = await fetch('/api/create-tip-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          creator_id: creator.id,
          tipper_email: tipForm.email,
          amount: parseFloat(tipForm.amount),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      window.location.href = data.url;
    } catch (err) {
      alert(err.message);
    } finally {
      setTipLoading(false);
    }
  };

  if (loading) return <div className="loading-page"><div className="spinner" /></div>;
  if (error) return <div className="container" style={{ paddingTop: '64px', textAlign: 'center' }}><h2>{error}</h2></div>;

  const theme = creator.theme_name || 'minimal';
  const isHorizontal = theme === 'sunset';

  return (
    <div className={`storefront theme-${theme}`}>
      {searchParams.get('purchase') === 'success' && (
        <div className="alert alert-success" style={{ margin: '16px 24px', textAlign: 'center' }}>
          Purchase successful! Check your email for the download link.
        </div>
      )}
      {searchParams.get('tip') === 'success' && (
        <div className="alert alert-success" style={{ margin: '16px 24px', textAlign: 'center' }}>
          Thank you for your tip! {creator.display_name} appreciates your support.
        </div>
      )}

      <div className="storefront-header">
        {creator.avatar_url ? (
          <img src={creator.avatar_url} alt={creator.display_name} className="storefront-avatar" />
        ) : (
          <div className="storefront-avatar-placeholder">
            {creator.display_name?.charAt(0)?.toUpperCase()}
          </div>
        )}
        <h1 className="storefront-name">{creator.display_name}</h1>
        {creator.bio && <p className="storefront-bio">{creator.bio}</p>}
        <button className="storefront-tip-btn" onClick={() => setShowTipModal(true)}>
          Support {creator.display_name}
        </button>
      </div>

      <div className="storefront-body">
        {products.length === 0 && bundles.length === 0 ? (
          <div className="empty-state">
            <h3>No products yet</h3>
            <p>This creator hasn't published any products yet. Check back soon!</p>
          </div>
        ) : (
          <>
            {bundles.length > 0 && (
              <>
                <h2 className="storefront-section-title">Bundles</h2>
                <div className="product-grid" style={{ marginBottom: '32px' }}>
                  {bundles.map(bundle => (
                    <div key={bundle.id} className={`sf-product-card ${isHorizontal ? 'horizontal' : ''}`}>
                      {bundle.cover_image_url && (
                        <img src={bundle.cover_image_url} alt={bundle.title} className="sf-product-image" />
                      )}
                      <div className="sf-product-info">
                        <div className="sf-product-title">{bundle.title}</div>
                        <div className="sf-product-desc">{bundle.description}</div>
                        <div className="sf-product-footer">
                          <span className="sf-product-price">${bundle.bundle_price}</span>
                          <span className="badge badge-primary">{bundle.product_ids?.length} items</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            <h2 className="storefront-section-title">Products</h2>
            <div className="product-grid">
              {products.map(product => (
                <Link
                  key={product.id}
                  to={`/store/${username}/${product.slug}`}
                  className={`sf-product-card ${isHorizontal ? 'horizontal' : ''}`}
                >
                  {product.cover_image_url ? (
                    <img src={product.cover_image_url} alt={product.title} className="sf-product-image" />
                  ) : (
                    <div className="sf-product-image" style={{ background: 'var(--sf-bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--sf-text-secondary)', fontSize: '2rem' }}>
                      {product.category === 'Audio' ? '🎵' : product.category === 'eBook' ? '📚' : product.category === 'Software' ? '💻' : product.category === 'Art' ? '🎨' : '📦'}
                    </div>
                  )}
                  <div className="sf-product-info">
                    <div className="sf-product-title">{product.title}</div>
                    <div className="sf-product-desc">{product.description}</div>
                    <div className="sf-product-footer">
                      <span className="sf-product-price">
                        {product.is_pay_what_you_want ? `From $${product.minimum_price}` : `$${product.price}`}
                      </span>
                      <span className="sf-buy-btn">View</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </>
        )}

        {links.length > 0 && (
          <>
            <h2 className="storefront-section-title" style={{ marginTop: '40px' }}>Links</h2>
            <div className="storefront-links">
              {links.map(link => (
                <a key={link.id} href={link.url} target="_blank" rel="noopener noreferrer" className="sf-link-btn">
                  <LinkIcon type={link.icon} />
                  {link.label}
                </a>
              ))}
            </div>
          </>
        )}
      </div>

      {showTipModal && (
        <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowTipModal(false); }}>
          <div className="modal" style={{ background: 'var(--sf-card-bg, #fff)', color: 'var(--sf-text, #2d3436)' }}>
            <h2>Support {creator.display_name}</h2>
            <p style={{ color: 'var(--sf-text-secondary)', marginBottom: '20px' }}>
              Show your appreciation by leaving a tip!
            </p>
            <form onSubmit={handleTip}>
              <div className="form-group">
                <label>Your Email</label>
                <input
                  type="email"
                  className="form-control"
                  value={tipForm.email}
                  onChange={(e) => setTipForm(prev => ({ ...prev, email: e.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label>Tip Amount (USD, min $1)</label>
                <input
                  type="number"
                  min="1"
                  step="0.50"
                  className="form-control"
                  value={tipForm.amount}
                  onChange={(e) => setTipForm(prev => ({ ...prev, amount: e.target.value }))}
                  required
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowTipModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={tipLoading}>
                  {tipLoading ? 'Processing...' : `Send $${tipForm.amount} Tip`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
