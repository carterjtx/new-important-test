import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';

const sidebarItems = [
  { to: '/dashboard', label: 'Overview', icon: 'grid', end: true },
  { to: '/dashboard/products', label: 'Products', icon: 'package' },
  { to: '/dashboard/bundles', label: 'Bundles', icon: 'layers' },
  { to: '/dashboard/discounts', label: 'Discounts', icon: 'tag' },
  { to: '/dashboard/links', label: 'Links', icon: 'link' },
  { to: '/dashboard/analytics', label: 'Analytics', icon: 'bar-chart' },
  { to: '/dashboard/settings', label: 'Settings', icon: 'settings' },
];

export default function DashboardLayout() {
  return (
    <div className="dashboard-layout">
      <aside className="dashboard-sidebar">
        <ul className="sidebar-nav">
          {sidebarItems.map(item => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) => isActive ? 'active' : ''}
              >
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </aside>
      <main className="dashboard-main">
        <Outlet />
      </main>
    </div>
  );
}
