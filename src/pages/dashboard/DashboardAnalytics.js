import React, { useState, useEffect, useCallback } from 'react';
import { Line, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, Title, Tooltip, Legend, Filler,
} from 'chart.js';
import { useApi } from '../../hooks/useApi';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend, Filler);

export default function DashboardAnalytics() {
  const { apiFetch } = useApi();
  const [dailyRevenue, setDailyRevenue] = useState(null);
  const [topProducts, setTopProducts] = useState(null);
  const [buyerCountries, setBuyerCountries] = useState(null);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    try {
      const [daily, top, countries, stats] = await Promise.all([
        apiFetch('analytics?section=daily-revenue'),
        apiFetch('analytics?section=top-products'),
        apiFetch('analytics?section=buyer-countries'),
        apiFetch('analytics?section=overview'),
      ]);
      setDailyRevenue(daily);
      setTopProducts(top);
      setBuyerCountries(countries);
      setOverview(stats);
    } catch (err) {
      console.error('Analytics error:', err);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => { loadAnalytics(); }, [loadAnalytics]);

  if (loading) return <div className="loading-page"><div className="spinner" /></div>;

  const revenueChartData = {
    labels: dailyRevenue?.labels?.map(d => {
      const date = new Date(d + 'T00:00:00');
      return date.toLocaleDateString('en', { month: 'short', day: 'numeric' });
    }) || [],
    datasets: [{
      label: 'Revenue ($)',
      data: dailyRevenue?.values || [],
      fill: true,
      borderColor: '#6c5ce7',
      backgroundColor: 'rgba(108, 92, 231, 0.1)',
      tension: 0.4,
      pointRadius: 2,
    }],
  };

  const productChartData = {
    labels: topProducts?.labels || [],
    datasets: [{
      label: 'Sales',
      data: topProducts?.values || [],
      backgroundColor: ['#6c5ce7', '#a29bfe', '#00cec9', '#fdcb6e', '#e17055'],
      borderRadius: 8,
    }],
  };

  const countryChartData = {
    labels: buyerCountries?.labels || [],
    datasets: [{
      label: 'Buyers',
      data: buyerCountries?.values || [],
      backgroundColor: '#6c5ce7',
      borderRadius: 8,
    }],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.05)' } },
      x: { grid: { display: false } },
    },
  };

  return (
    <div>
      <h1>Analytics</h1>

      <div className="data-cards">
        <div className="data-card">
          <div className="label">Net Revenue</div>
          <div className="value revenue">${overview?.total_revenue || '0.00'}</div>
        </div>
        <div className="data-card">
          <div className="label">Total Sales</div>
          <div className="value">{overview?.total_sales || 0}</div>
        </div>
        <div className="data-card">
          <div className="label">Page Views</div>
          <div className="value">{overview?.page_views || 0}</div>
        </div>
        <div className="data-card">
          <div className="label">Tips Received</div>
          <div className="value revenue">${overview?.total_tips || '0.00'}</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: '24px' }}>
        <h3 style={{ marginBottom: '16px' }}>Revenue — Last 30 Days</h3>
        <div style={{ height: '300px' }}>
          <Line data={revenueChartData} options={chartOptions} />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '24px' }}>
        <div className="card">
          <h3 style={{ marginBottom: '16px' }}>Top Products (by sales)</h3>
          <div style={{ height: '250px' }}>
            {topProducts?.labels?.length ? (
              <Bar data={productChartData} options={chartOptions} />
            ) : (
              <div className="empty-state"><p>No sales data yet</p></div>
            )}
          </div>
        </div>
        <div className="card">
          <h3 style={{ marginBottom: '16px' }}>Buyers by Country</h3>
          <div style={{ height: '250px' }}>
            {buyerCountries?.labels?.length ? (
              <Bar data={countryChartData} options={chartOptions} />
            ) : (
              <div className="empty-state"><p>No country data yet</p></div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
