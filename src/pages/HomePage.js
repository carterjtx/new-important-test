import React from 'react';
import { Link } from 'react-router-dom';

export default function HomePage() {
  return (
    <div style={{ background: 'linear-gradient(135deg, #6c5ce7 0%, #a29bfe 100%)', minHeight: 'calc(100vh - 64px)' }}>
      <div className="container" style={{ paddingTop: '80px', paddingBottom: '80px' }}>
        <div style={{ maxWidth: '680px', margin: '0 auto', textAlign: 'center' }}>
          <h1 style={{ fontSize: '3rem', color: '#fff', marginBottom: '20px', fontFamily: 'var(--font-display)', lineHeight: 1.1 }}>
            Sell your digital products from a single link
          </h1>
          <p style={{ fontSize: '1.2rem', color: 'rgba(255,255,255,0.85)', marginBottom: '40px', lineHeight: 1.6 }}>
            CreatorDrop gives creators, artists, and developers a beautiful storefront to sell PDFs, audio, templates, courses, and more. Set up in minutes, start earning today.
          </p>
          <div style={{ display: 'flex', gap: '16px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/register" className="btn btn-lg" style={{ background: '#fff', color: '#6c5ce7', fontWeight: 700 }}>
              Get Started Free
            </Link>
            <Link to="/login" className="btn btn-lg btn-outline" style={{ borderColor: '#fff', color: '#fff' }}>
              Log In
            </Link>
          </div>
        </div>

        <div style={{ marginTop: '80px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '24px', maxWidth: '900px', margin: '80px auto 0' }}>
          {[
            { title: 'Your Storefront', desc: 'A beautiful, customizable page to showcase and sell your digital products.' },
            { title: 'Instant Payments', desc: 'Get paid via Stripe. Accept credit cards from customers worldwide.' },
            { title: 'Secure Downloads', desc: 'Files are delivered securely with time-limited, count-limited download links.' },
            { title: '5 Themes', desc: 'Choose from Minimal, Bold, Sunset, Night, or Forest themes to match your brand.' },
            { title: 'Link-in-Bio', desc: 'Add your social links below your products for a complete link-in-bio experience.' },
            { title: 'Accept Tips', desc: 'Let your audience support you with a built-in tip jar on your storefront.' },
          ].map((f, i) => (
            <div key={i} style={{ background: 'rgba(255,255,255,0.12)', backdropFilter: 'blur(10px)', borderRadius: '16px', padding: '24px', color: '#fff' }}>
              <h3 style={{ marginBottom: '8px', color: '#fff', fontSize: '1.1rem' }}>{f.title}</h3>
              <p style={{ fontSize: '0.9rem', color: 'rgba(255,255,255,0.75)', lineHeight: 1.5 }}>{f.desc}</p>
            </div>
          ))}
        </div>

        <div style={{ marginTop: '64px', textAlign: 'center' }}>
          <h2 style={{ color: '#fff', marginBottom: '24px' }}>Simple Pricing</h2>
          <div style={{ display: 'flex', gap: '24px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <div style={{ background: '#fff', borderRadius: '16px', padding: '32px', minWidth: '260px', textAlign: 'center' }}>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '4px' }}>Free</h3>
              <div style={{ fontSize: '2.5rem', fontWeight: 800, color: '#6c5ce7', marginBottom: '16px' }}>$0</div>
              <ul style={{ listStyle: 'none', textAlign: 'left', fontSize: '0.9rem', color: '#636e72', marginBottom: '24px' }}>
                <li style={{ padding: '6px 0' }}>Up to 3 products</li>
                <li style={{ padding: '6px 0' }}>Default theme only</li>
                <li style={{ padding: '6px 0' }}>10% platform fee</li>
              </ul>
              <Link to="/register" className="btn btn-primary btn-block">Start Free</Link>
            </div>
            <div style={{ background: '#fff', borderRadius: '16px', padding: '32px', minWidth: '260px', textAlign: 'center', border: '3px solid #6c5ce7' }}>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '4px' }}>Pro</h3>
              <div style={{ fontSize: '2.5rem', fontWeight: 800, color: '#6c5ce7', marginBottom: '16px' }}>$12<span style={{ fontSize: '1rem', fontWeight: 400, color: '#636e72' }}>/mo</span></div>
              <ul style={{ listStyle: 'none', textAlign: 'left', fontSize: '0.9rem', color: '#636e72', marginBottom: '24px' }}>
                <li style={{ padding: '6px 0' }}>Unlimited products</li>
                <li style={{ padding: '6px 0' }}>All 5 themes</li>
                <li style={{ padding: '6px 0' }}>Only 3% platform fee</li>
              </ul>
              <Link to="/register" className="btn btn-primary btn-block">Start Pro</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
