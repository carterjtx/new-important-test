import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardOverview from './pages/dashboard/DashboardOverview';
import DashboardProducts from './pages/dashboard/DashboardProducts';
import DashboardBundles from './pages/dashboard/DashboardBundles';
import DashboardDiscounts from './pages/dashboard/DashboardDiscounts';
import DashboardLinks from './pages/dashboard/DashboardLinks';
import DashboardAnalytics from './pages/dashboard/DashboardAnalytics';
import DashboardSettings from './pages/dashboard/DashboardSettings';
import StorefrontPage from './pages/StorefrontPage';
import ProductSalesPage from './pages/ProductSalesPage';
import EmbedPage from './pages/EmbedPage';
import DashboardLayout from './components/DashboardLayout';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-page"><div className="spinner" /></div>;
  if (!user) return <Navigate to="/login" />;
  return children;
}

function GuestRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-page"><div className="spinner" /></div>;
  if (user) return <Navigate to="/dashboard" />;
  return children;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/embed/:productId" element={<EmbedPage />} />
      <Route path="/store/:username/:slug" element={<><Navbar /><ProductSalesPage /></>} />
      <Route path="/store/:username" element={<><Navbar /><StorefrontPage /></>} />
      <Route path="/login" element={<GuestRoute><Navbar /><LoginPage /></GuestRoute>} />
      <Route path="/register" element={<GuestRoute><Navbar /><RegisterPage /></GuestRoute>} />
      <Route path="/dashboard" element={<ProtectedRoute><Navbar /><DashboardLayout /></ProtectedRoute>}>
        <Route index element={<DashboardOverview />} />
        <Route path="products" element={<DashboardProducts />} />
        <Route path="bundles" element={<DashboardBundles />} />
        <Route path="discounts" element={<DashboardDiscounts />} />
        <Route path="links" element={<DashboardLinks />} />
        <Route path="analytics" element={<DashboardAnalytics />} />
        <Route path="settings" element={<DashboardSettings />} />
      </Route>
      <Route path="/" element={<><Navbar /><HomePage /></>} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <div className="app-container">
          <div className="main-content">
            <AppRoutes />
          </div>
        </div>
      </AuthProvider>
    </BrowserRouter>
  );
}
