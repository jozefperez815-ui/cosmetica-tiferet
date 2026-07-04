import { useNavigate, useLocation } from 'react-router-dom';
import { ShoppingBag, DollarSign, UtensilsCrossed, MoreHorizontal } from 'lucide-react';
import './BottomNav.css';

const navItems = [
  { id: 'pedidos', label: 'Pedidos', icon: ShoppingBag, path: '/pos/pedidos' },
  { id: 'ventas', label: 'Ventas', icon: DollarSign },
  { id: 'menu', label: 'Menú', icon: UtensilsCrossed, path: '/pos/menu' },
  { id: 'mas', label: 'Más', icon: MoreHorizontal },
];

export default function BottomNav() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <nav className="bottom-nav">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = item.path && location.pathname === item.path;
        return (
          <button
            key={item.id}
            className={`bottom-nav__item ${isActive ? 'bottom-nav__item--active' : ''}`}
            onClick={() => item.path && navigate(item.path)}
          >
            <Icon size={22} />
            <span className="bottom-nav__label">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
