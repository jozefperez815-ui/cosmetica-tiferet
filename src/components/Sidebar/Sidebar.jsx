import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  ShoppingBag,
  DollarSign,
  UtensilsCrossed,
  ChefHat,
  Package,
  Users,
  Sparkles,
  Settings,
  Eye,
  QrCode,
  ChevronDown,
  ChevronRight,
  LogOut,
  Lock,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useSettings } from '../../contexts/SettingsContext';
import { useIsLocked } from '../Auth/LicenseGate';
import './Sidebar.css';

const menuItems = [
  { id: 'pedidos', label: 'Pedidos', icon: ShoppingBag, path: '/pos/pedidos' },
  {
    id: 'ventas', label: 'Ventas', icon: DollarSign, hasSubmenu: true,
    children: [
      { id: 'ventas-historial', label: 'Historial de pedidos', path: '/pos/historial' },
      { id: 'ventas-reportes', label: 'Reportes', path: '/pos/reportes' },
      { id: 'ventas-financieros', label: 'Registros financieros', path: '/pos/registros-financieros' },
      { id: 'ventas-cajas', label: 'Cajas', path: '/pos/cajas' },
    ],
  },
  {
    id: 'menu', label: 'Menú', icon: UtensilsCrossed, hasSubmenu: true, path: '/pos/menu',
    children: [
      { id: 'menu-productos', label: 'Servicios y Productos', path: '/pos/menu' },
      { id: 'menu-modificadores', label: 'Modificadores', path: '/pos/modificadores' },
      { id: 'menu-landings', label: 'Página de Bienvenida', path: '/pos/landings' },
    ],
  },
  { id: 'inventario', label: 'Inventario', icon: Package, path: '/pos/inventario' },
  { id: 'clientes', label: 'Clientes', icon: Users, path: '/pos/clientes' },
  {
    id: 'configuraciones', label: 'Configuraciones', icon: Settings, hasSubmenu: true,
    children: [
      { id: 'config-pedidos', label: 'Configuración de pedidos', path: '/pos/configuracion-pedidos' },
      { id: 'config-negocio', label: 'Información del negocio', path: '/pos/configuracion-negocio' },
      { id: 'config-equipo', label: 'Equipo y roles' },
      { id: 'config-impresoras', label: 'Impresoras y tickets', path: '/pos/configuracion-impresoras' }
    ],
  },
];

// Paths allowed for basic license
const BASIC_PATHS = ['/pos/pedidos', '/pos/menu', '/pos/modificadores'];

function isItemLocked(item, isBasic) {
  if (!isBasic) return false;
  // Check if the item itself or all its children are outside basic paths
  if (item.path && BASIC_PATHS.some(p => item.path.startsWith(p))) return false;
  if (item.children) {
    // If at least one child is allowed, the parent is not fully locked
    const hasAllowed = item.children.some(c => c.path && BASIC_PATHS.some(p => c.path.startsWith(p)));
    if (hasAllowed) return false;
  }
  // Items without path (placeholder items) are locked if parent group is locked
  if (!item.path && !item.children) return true;
  return true;
}

function isChildLocked(child, isBasic) {
  if (!isBasic) return false;
  if (!child.path) return true;
  return !BASIC_PATHS.some(p => child.path.startsWith(p));
}

export default function Sidebar({ isOpen, onClose }) {
  const [expandedItems, setExpandedItems] = useState(['menu']);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  const { settings } = useSettings();
  
  const isMenuOpen = settings?.accept_orders !== 'false';

  const roles = user?.roles || [];
  const isBasic = roles.includes('licencia_basica') && !roles.includes('admin') && !roles.includes('licencia_completa');

  const toggleExpand = (id) => {
    setExpandedItems((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const isActive = (item) => {
    if (item.path && location.pathname === item.path) return true;
    if (item.children) {
      return item.children.some((c) => c.path && location.pathname === c.path);
    }
    return false;
  };

  const handleItemClick = (item) => {
    if (item.hasSubmenu) {
      toggleExpand(item.id);
    }
    if (item.path) {
      navigate(item.path);
      onClose && onClose();
    }
  };

  const handleSubItemClick = (child) => {
    if (child.path) {
      navigate(child.path);
      onClose && onClose();
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      {isOpen && <div className="sidebar-overlay" onClick={onClose} />}
      <aside className={`sidebar ${isOpen ? 'sidebar--open' : ''}`}>
        <nav className="sidebar__nav">
          <ul className="sidebar__menu">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isExpanded = expandedItems.includes(item.id);
              const active = isActive(item);
              const locked = isItemLocked(item, isBasic);
              return (
                <li key={item.id} className="sidebar__item-wrapper">
                  <button
                    className={`sidebar__item ${active ? 'sidebar__item--active' : ''} ${locked ? 'sidebar__item--locked' : ''}`}
                    onClick={() => handleItemClick(item)}
                  >
                    <Icon size={20} className="sidebar__icon" />
                    <span className="sidebar__label">{item.label}</span>
                    {locked && <Lock size={13} className="sidebar__lock-icon" />}
                    {item.hasSubmenu && (
                      <span className={`sidebar__chevron ${isExpanded ? 'sidebar__chevron--open' : ''}`}>
                        <ChevronDown size={16} />
                      </span>
                    )}
                  </button>
                  {item.hasSubmenu && isExpanded && item.children && (
                    <ul className="sidebar__submenu">
                      {item.children.map((child) => {
                        const childLocked = isChildLocked(child, isBasic);
                        return (
                          <li key={child.id}>
                            <button
                              className={`sidebar__subitem ${child.path && location.pathname === child.path ? 'sidebar__subitem--active' : ''} ${childLocked ? 'sidebar__subitem--locked' : ''}`}
                              onClick={() => handleSubItemClick(child)}
                            >
                              {child.label}
                              {childLocked && <Lock size={11} className="sidebar__lock-icon" />}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="sidebar__status-indicator" 
          onClick={() => { navigate('/pos/landings'); onClose && onClose(); }}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 14px',
            margin: '0 16px 12px',
            borderRadius: '10px',
            backgroundColor: '#ffffff',
            boxShadow: '0 2px 5px rgba(0,0,0,0.1)',
            cursor: 'pointer',
            transition: 'all 0.2s ease'
        }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
            <div style={{
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              backgroundColor: isMenuOpen ? '#10b981' : '#ef4444',
              marginTop: '5px'
            }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '14px', fontWeight: '700', color: '#111827' }}>
                Menú Digital: {isMenuOpen ? 'Abierto' : 'Cerrado'}
              </span>
              <span style={{ fontSize: '12px', color: '#6b7280' }}>
                Configurar estado
              </span>
            </div>
          </div>
          <ChevronRight size={18} color="#111827" />
        </div>
        <div className="sidebar__footer">
          <button 
            className={`sidebar__footer-btn ${location.pathname === '/pos/landings' ? 'sidebar__footer-btn--active' : ''}`}
            onClick={() => { navigate('/pos/landings'); onClose && onClose(); }}
          >
            <Eye size={18} />
            <span>Vista previa</span>
          </button>
          <button className="sidebar__footer-btn">
            <QrCode size={18} />
            <span>QR y enlaces</span>
          </button>
        </div>
        <div className="sidebar__connection">
          <button 
            className="sidebar__logout-btn"
            onClick={handleLogout}
            title="Cerrar sesión"
          >
            <LogOut size={14} />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>
    </>
  );
}
