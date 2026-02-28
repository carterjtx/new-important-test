import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { marked } from 'marked';

export default function ProductSalesPage() {
  const { username, slug } = useParams();
  const [searchParams] = useSearchParams();
  const [product, setProduct] = useState(null);
  const [creator, setCreator] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [discountCode, setDiscountCode] = useState('');
  const [discountInfo, setDiscountInfo] = useState(null);
  const [customAmount, setCustomAmount] = useState('');
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const loadProduct = useCallback(async () => {
    try {
      const creatorRes = await fetch(`/api/creator-profile?username=${username}`);
      const creatorData = await creatorRes.json();
      if (!creatorRes.ok) { setError('Creator not found'); setLoading(false); return; }
      setCreator(creatorData.creator);

      const productRes = await fetch(`/api/products?creator_id=${creatorData.creator.id}&slug=${slug}`);
      const productData = await productRes.json();
      if (!productRes.ok) { setError('Product not found'); setLoading(false); return; }
      setProduct(productData.product);

      if (productData.product.is_pay_what_you_want) {
        setCustomAmount(String(productData.product.minimum_price || 1));
      }
    } catch (err) {
      setError('Failed to load product');
    } finally {
      setLoading(false);
    }
  }, [username, slug]);

  useEffect(() => { loadProduct(); }, [loadProduct]);

  useEffect(() => {
    if (product && creator) {
      document.title = `${product.title} — ${creator.display_name} — CreatorDrop`;
      setMeta('description', product.description);
      setMeta('og:title', product.title);
      setMeta('og:description', product.description);
      setMeta('og:image', product.cover_image_url || creator.avatar_url || '');
      setMeta('og:url', window.location.href);
    }
  }, [product, creator]);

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
    el.setAttribute('content', content || '');
  };

  const validateDiscount = async () => {
    if (!discountCode) return;
    try {
      const res = await fetch(`/api/discount-codes?validate=1&creator_username=${username}&code=${discountCode}&product_id=${product.id}`);
      const data = await res.json();
      if (res.ok && data.valid) {
        setDiscountInfo(data);
      } else {
        setDiscountInfo(null);
        alert(data.error || 'Invalid discount code');
      }
    } catch {
      alert('Failed to validate code');
    }
  };

  const getDisplayPrice = () => {
    let price = product.is_pay_what_you_want ? parseFloat(customAmount) || 0 : product.price;
    if (discountInfo) {
      if (discountInfo.discount_type === 'percentage') {
        price = price * (1 - discountInfo.discount_value / 100);
      } else {
        price = price - discountInfo.discount_value;
      }
      price = Math.max(price, 0.50);
    }
    return price.toFixed(2);
  };

  const handleBuy = async (e) => {
    e.preventDefault();
    if (!buyerEmail) { alert('Please enter your email'); return; }

    setCheckoutLoading(true);
    try {
      const body = {
        product_id: product.id,
        buyer_email: buyerEmail,
      };
      if (discountCode) body.discount_code = discountCode;
      if (product.is_pay_what_you_want) body.custom_amount = parseFloat(customAmount);

      const res = await fetch('/api/create-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      window.location.href = data.url;
    } catch (err) {
      alert(err.message);
    } finally {
      setCheckoutLoading(false);
    }
  };

  const shareTwitter = () => {
    const text = `Check out "${product.title}" by ${creator.display_name} on CreatorDrop!`;
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(window.location.href)}`, '_blank');
  };

  const copyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) return <div className="loading-page"><div className="spinner" /></div>;
  if (error) return <div className="container" style={{ paddingTop: '64px', textAlign: 'center' }}><h2>{error}</h2></div>;

  const theme = creator.theme_name || 'minimal';

  return (
    <div className={`storefront theme-${theme}`} style={{ minHeight: 'calc(100vh - 64px)' }}>
      {searchParams.get('purchase') === 'success' && (
        <div className="alert alert-success" style={{ margin: '16px auto', maxWidth: '700px', textAlign: 'center' }}>
          Purchase successful! Check your email for the download link.
        </div>
      )}

      <div className="container" style={{ maxWidth: '700px', padding: '40px 24px 80px' }}>
        {product.cover_image_url && (
          <img
            src={product.cover_image_url}
            alt={product.title}
            style={{ width: '100%', borderRadius: 'var(--sf-radius)', marginBottom: '24px', boxShadow: 'var(--sf-card-shadow)' }}
          />
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px', flexWrap: 'wrap' }}>
          <span className="badge badge-primary">{product.category}</span>
          {product.sales_count > 0 && (
            <span style={{ fontSize: '0.85rem', color: 'var(--sf-text-secondary)' }}>
              Sold {product.sales_count} time{product.sales_count !== 1 ? 's' : ''}
            </span>
          )}
        </div>

        <h1 style={{ fontSize: '2rem', marginBottom: '8px', color: 'var(--sf-text)' }}>{product.title}</h1>
        <p style={{ color: 'var(--sf-text-secondary)', marginBottom: '8px' }}>
          by <a href={`/store/${username}`} style={{ color: 'var(--sf-accent)' }}>{creator.display_name}</a>
        </p>

        {product.long_description ? (
          <div
            style={{ color: 'var(--sf-text)', lineHeight: 1.7, marginBottom: '32px' }}
            dangerouslySetInnerHTML={{ __html: marked(product.long_description, { breaks: true }) }}
          />
        ) : (
          <p style={{ color: 'var(--sf-text)', lineHeight: 1.7, marginBottom: '32px' }}>{product.description}</p>
        )}

        {product.preview_file_url && (
          <div style={{ background: 'var(--sf-bg-secondary)', borderRadius: 'var(--sf-radius)', padding: '20px', marginBottom: '32px' }}>
            <h3 style={{ color: 'var(--sf-text)', marginBottom: '12px' }}>Free Preview</h3>
            <p style={{ color: 'var(--sf-text-secondary)', marginBottom: '12px', fontSize: '0.9rem' }}>
              Download a free sample before you buy.
            </p>
            <a href={product.preview_file_url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
              Download Preview
            </a>
          </div>
        )}

        <div style={{ background: 'var(--sf-card-bg)', border: '1px solid var(--sf-card-border)', borderRadius: 'var(--sf-radius)', padding: '24px', marginBottom: '24px' }}>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--sf-accent)', marginBottom: '20px' }}>
            {product.is_pay_what_you_want ? `From $${product.minimum_price}` : `$${product.price}`}
            {discountInfo && (
              <span style={{ fontSize: '1rem', marginLeft: '12px', color: 'var(--sf-text-secondary)', textDecoration: 'line-through' }}>
                ${product.price}
              </span>
            )}
            {discountInfo && (
              <span style={{ fontSize: '1rem', marginLeft: '8px', color: 'var(--sf-accent)' }}>
                → ${getDisplayPrice()}
              </span>
            )}
          </div>

          <form onSubmit={handleBuy}>
            <div className="form-group">
              <label style={{ color: 'var(--sf-text)' }}>Your Email *</label>
              <input
                type="email"
                className="form-control"
                value={buyerEmail}
                onChange={(e) => setBuyerEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>

            {product.is_pay_what_you_want && (
              <div className="form-group">
                <label style={{ color: 'var(--sf-text)' }}>Your Price (min ${product.minimum_price})</label>
                <input
                  type="number"
                  min={product.minimum_price}
                  step="0.01"
                  className="form-control"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="form-group">
              <label style={{ color: 'var(--sf-text)' }}>Discount Code</label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  className="form-control"
                  value={discountCode}
                  onChange={(e) => setDiscountCode(e.target.value.toUpperCase())}
                  placeholder="Enter code"
                  style={{ flex: 1 }}
                />
                <button type="button" className="btn btn-secondary" onClick={validateDiscount}>Apply</button>
              </div>
              {discountInfo && (
                <div className="form-hint" style={{ color: 'var(--success)' }}>
                  Discount applied: {discountInfo.discount_type === 'percentage' ? `${discountInfo.discount_value}% off` : `$${discountInfo.discount_value} off`}
                </div>
              )}
            </div>

            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={checkoutLoading}
              style={{ background: 'var(--sf-accent)', fontSize: '1.1rem' }}>
              {checkoutLoading ? 'Processing...' : `Buy Now — $${getDisplayPrice()}`}
            </button>
          </form>
        </div>

        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
          <button onClick={shareTwitter} className="btn btn-secondary btn-sm">
            Share on X
          </button>
          <button onClick={copyLink} className="btn btn-secondary btn-sm">
            {copied ? 'Copied!' : 'Copy Link'}
          </button>
        </div>
      </div>
    </div>
  );
}
