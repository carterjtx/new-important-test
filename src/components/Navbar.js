import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, creator, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="navbar-brand">CreatorDrop</Link>
        <ul className="navbar-nav">
          {user ? (
            <>
              <li><Link to="/dashboard">Dashboard</Link></li>
              {creator && (
                <li><Link to={`/store/${creator.username}`}>My Store</Link></li>
              )}
              <li>
                <button onClick={handleLogout} className="btn btn-sm btn-secondary">
                  Log Out
                </button>
              </li>
            </>
          ) : (
            <>
              <li><Link to="/login">Log In</Link></li>
              <li><Link to="/register" className="btn btn-sm btn-primary">Sign Up</Link></li>
            </>
          )}
        </ul>
      </div>
    </nav>
  );
}
