import {
  Bell,
  MessageSquare,
  ChevronDown,
  Search,
  Menu,
  LogOut,
  User,
} from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useSettings } from '../../contexts/SettingsContext';
import './AppHeader.css';

export default function AppHeader({ onToggleSidebar }) {
  const { user, logout } = useAuth();
  const { settings } = useSettings();
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const popoverRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target)) {
        setIsPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const userName = settings?.business_name || user?.name || 'Usuario';
  const userInitials = userName.substring(0, 2).toUpperCase();

  return (
    <header className="app-header">
      <div className="app-header__left">
        <button className="app-header__menu-btn" onClick={onToggleSidebar}>
          <Menu size={22} />
        </button>
        <div className="app-header__logo">
          <span className="app-header__logo-icon">🍣</span>
          <span className="app-header__logo-text">Beauty and Clean</span>
        </div>
      </div>

      <div className="app-header__right">
        <button className="app-header__icon-btn">
          <Bell size={20} />
        </button>
        <button className="app-header__icon-btn app-header__icon-btn--badge">
          <MessageSquare size={20} />
          <span className="app-header__badge">1</span>
        </button>

        <div className="app-header__profile-container" ref={popoverRef}>
          <div 
            className="app-header__profile"
            onClick={() => setIsPopoverOpen(!isPopoverOpen)}
          >
            <div className="app-header__avatar">{userInitials}</div>
            <span className="app-header__profile-name">{userName}</span>
            <ChevronDown size={16} />
          </div>

          {isPopoverOpen && (
            <div className="app-header__popover">
              <div className="app-header__popover-header">
                <div className="app-header__popover-avatar">{userInitials}</div>
                <div className="app-header__popover-info">
                  <span className="app-header__popover-name">{userName}</span>
                  <span className="app-header__popover-email">{user?.email || 'correo@ejemplo.com'}</span>
                </div>
              </div>
              <div className="app-header__popover-actions">
                <button className="app-header__popover-btn">
                  <User size={16} />
                  Mi Perfil
                </button>
                <button className="app-header__popover-btn app-header__popover-btn--danger" onClick={logout}>
                  <LogOut size={16} />
                  Cerrar sesión
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
