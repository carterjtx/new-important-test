import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';

export default function EmbedPage() {
  const { productId } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`/api/products?id=${productId}`);
        const data = await res.json();
        if (res.ok && data.product) {
          setProduct(data.product);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [productId]);

  if (loading) {
    return (
      <div style={styles.container}>
        <div style={styles.loading}>Loading...</div>
      </div>
    );
  }

  if (!product) {
    return (
      <div style={styles.container}>
        <div style={styles.error}>Product not found</div>
      </div>
    );
  }

  const productUrl = `${window.location.origin}/store/${product.creator_id}/${product.slug}`;

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        {product.cover_image_url ? (
          <img src={product.cover_image_url} alt={product.title} style={styles.image} />
        ) : (
          <div style={{ ...styles.image, background: '#f0f0f5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem' }}>
            📦
          </div>
        )}
        <div style={styles.info}>
          <h2 style={styles.title}>{product.title}</h2>
          <p style={styles.desc}>
            {product.description?.substring(0, 80)}{product.description?.length > 80 ? '...' : ''}
          </p>
          <div style={styles.priceRow}>
            <span style={styles.price}>
              {product.is_pay_what_you_want ? `From $${product.minimum_price}` : `$${product.price}`}
            </span>
          </div>
          <a
            href={productUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={styles.buyBtn}
          >
            Buy on CreatorDrop
          </a>
        </div>
        <div style={styles.footer}>
          Powered by <strong>CreatorDrop</strong>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    width: '100%',
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'center',
    padding: '0',
    margin: '0',
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    background: 'transparent',
  },
  card: {
    width: '100%',
    maxWidth: '320px',
    background: '#fff',
    borderRadius: '16px',
    overflow: 'hidden',
    boxShadow: '0 2px 16px rgba(0,0,0,0.1)',
    border: '1px solid #e9ecef',
  },
  image: {
    width: '100%',
    height: '180px',
    objectFit: 'cover',
  },
  info: {
    padding: '16px',
  },
  title: {
    fontSize: '1.1rem',
    fontWeight: '700',
    margin: '0 0 6px',
    color: '#2d3436',
    lineHeight: '1.3',
  },
  desc: {
    fontSize: '0.85rem',
    color: '#636e72',
    margin: '0 0 12px',
    lineHeight: '1.4',
  },
  priceRow: {
    marginBottom: '16px',
  },
  price: {
    fontSize: '1.25rem',
    fontWeight: '700',
    color: '#6c5ce7',
  },
  buyBtn: {
    display: 'block',
    width: '100%',
    padding: '12px',
    background: '#6c5ce7',
    color: '#fff',
    textAlign: 'center',
    borderRadius: '8px',
    fontWeight: '600',
    fontSize: '0.95rem',
    textDecoration: 'none',
    boxSizing: 'border-box',
  },
  footer: {
    padding: '10px 16px',
    textAlign: 'center',
    fontSize: '0.7rem',
    color: '#b2bec3',
    borderTop: '1px solid #f0f0f0',
  },
  loading: {
    padding: '40px',
    textAlign: 'center',
    color: '#636e72',
  },
  error: {
    padding: '40px',
    textAlign: 'center',
    color: '#d63031',
  },
};
