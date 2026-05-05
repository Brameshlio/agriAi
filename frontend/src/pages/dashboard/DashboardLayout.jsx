import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { FiCamera, FiHome, FiMapPin, FiUser, FiUsers } from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import './DashboardLayout.css';

const NAV_ITEMS = [
  { to: '/dashboard', icon: FiHome, label: 'Home', end: true },
  { to: '/dashboard/upload', icon: FiCamera, label: 'Scan' },
  { to: '/dashboard/create-post', icon: FiUsers, label: 'Community' },
  { to: '/dashboard/profile', icon: FiUser, label: 'Profile' },
];

export default function DashboardLayout() {
  const { currentUser, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const initials = (currentUser?.displayName || currentUser?.email || 'U').charAt(0).toUpperCase();
  const displayName = currentUser?.displayName || 'Farmer';


  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Logged out successfully');
      navigate('/');
    } catch {
      toast.error('Logout failed');
    }
  };

  return (
    <div className="dash-shell">
      <div className="dash-main">
        <header className="dash-topbar">
          <div className="dash-topbar-left">
            <div className="dash-app-name">AgriAI</div>
            <div className="dash-user-greeting">Hi, {displayName}</div>
            <div className="dash-location">
              <FiMapPin aria-hidden="true" />
              Karnataka,India

            </div>
          </div>

          <div className="dash-topbar-right">
            <div
              className="dash-avatar"
              onClick={() => navigate('/dashboard/profile')}
              role="button"
              tabIndex={0}
              aria-label="Go to profile"
            >
              {initials}
            </div>
            <button className="dash-logout-pill" onClick={handleLogout} type="button">
              Logout
            </button>
          </div>
        </header>

        <main className="dash-page">
          <Outlet />
        </main>
      </div>

      <nav className="dash-bottom-nav" aria-label="Primary">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isCommunityActive = item.to === '/dashboard/create-post' && location.pathname === '/dashboard/map';

          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `dash-bottom-nav-item ${isActive || isCommunityActive ? 'active' : ''}`}
            >
              <Icon className="dash-bottom-nav-icon" aria-hidden="true" />
              <span className="dash-bottom-nav-label">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
