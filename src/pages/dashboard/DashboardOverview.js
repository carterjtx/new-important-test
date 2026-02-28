import React, { useState, useEffect, useCallback } from 'react';
import { useApi } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';

export default function DashboardOverview() {
  const { apiFetch } = useApi();
  const { creator } = useAuth();
  const [stats, setStats] = useState(null);
  const [sales, setSales] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [overview, recentSales] = await Promise.all([
        apiFetch('analytics?section=overview'),
        apiFetch(`analytics?section=recent-sales&page=${page}`),
      ]);
      setStats(overview);
      setSales(recentSales.sales);
      setTotalPages(recentSales.total_pages);
    } catch (err) {
      console.error('Failed to load dashboard:', err);
    } finally {
      setLoading(false);
    }
  }, [apiFetch, page]);

  useEffect(() => { loadData(); }, [loadData]);

  if (loading) return <div className="loading-page"><div className="spinner" /></div>;

  return (
    <div>
      <h1>Dashboard</h1>
      {creator && (
        <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>
          Welcome back, {creator.display_name}!
          <span className={`badge ${creator.plan === 'pro' ? 'badge-primary' : 'badge-warning'}`} style={{ marginLeft: '8px' }}>
            {creator.plan.toUpperCase()} Plan
          </span>
        </p>
      )}

      <div className="data-cards">
        <div className="data-card">
          <div className="label">Net Revenue</div>
          <div className="value revenue">${stats?.total_revenue || '0.00'}</div>
        </div>
        <div className="data-card">
          <div className="label">Total Sales</div>
          <div className="value">{stats?.total_sales || 0}</div>
        </div>
        <div className="data-card">
          <div className="label">Products</div>
          <div className="value">{stats?.product_count || 0}</div>
        </div>
        <div className="data-card">
          <div className="label">Tips Received</div>
          <div className="value revenue">${stats?.total_tips || '0.00'}</div>
        </div>
        <div className="data-card">
          <div className="label">Page Views</div>
          <div className="value">{stats?.page_views || 0}</div>
        </div>
      </div>

      <h2 style={{ marginBottom: '16px' }}>Recent Sales</h2>
      {sales.length === 0 ? (
        <div className="empty-state">
          <h3>No sales yet</h3>
          <p>When customers purchase your products, sales will appear here.</p>
        </div>
      ) : (
        <>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Buyer</th>
                  <th>Product</th>
                  <th>Amount</th>
                  <th>Net</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {sales.map(sale => (
                  <tr key={sale.id}>
                    <td>{sale.buyer_email}</td>
                    <td>{sale.product_name}</td>
                    <td>${sale.gross_amount}</td>
                    <td style={{ color: 'var(--success)' }}>${sale.net_amount}</td>
                    <td>{new Date(sale.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="pagination">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Previous</button>
              <span>Page {page} of {totalPages}</span>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>Next</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
