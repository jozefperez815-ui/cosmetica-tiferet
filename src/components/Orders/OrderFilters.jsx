import {
  Filter,
  Check,
  RefreshCw,
  Search,
  Columns3,
  Pause,
  MapPin,
  Eye,
} from 'lucide-react';
import './OrderFilters.css';

export default function OrderFilters({
  activeFilter,
  onFilterChange,
  pendingCount,
  inProgressCount,
  total,
  currency,
  showMap,
  activeType,
}) {
  const filters = [
    { id: 'all', label: 'Todo', icon: Check },
    { id: 'pending', label: 'Pendiente', count: pendingCount, countColor: '#FB8C00' },
    { id: 'inProgress', label: 'En curso', count: inProgressCount, countColor: '#4CAF50' },
    { id: 'pdv_web', label: 'PDV / WEB' },
    { id: 'apps', label: 'Aplicaciones' },
  ];

  return (
    <div className="order-filters">
      <div className="order-filters__left">
        <span className="order-filters__filter-icon">
          <Filter size={16} />
        </span>
        {filters.map((f) => (
          <button
            key={f.id}
            className={`order-filters__chip ${activeFilter === f.id ? 'order-filters__chip--active' : ''}`}
            onClick={() => onFilterChange(f.id)}
          >
            {f.icon && <f.icon size={14} />}
            <span>{f.label}</span>
            {f.count !== undefined && (
              <span
                className="order-filters__chip-count"
                style={{ background: f.countColor }}
              >
                {f.count}
              </span>
            )}
          </button>
        ))}

        {activeType === 'domicilio' && showMap && (
          <button className="order-filters__map-btn">
            <MapPin size={16} />
            <span>Mapa de entregas</span>
          </button>
        )}
      </div>

      <div className="order-filters__right">
        <span className="order-filters__total">
          Total: <strong>{currency} {Number(total || 0).toFixed(2)}</strong>
        </span>
        <button className="order-filters__eye-btn" title="Mostrar/Ocultar totales">
          <Eye size={16} />
        </button>
      </div>
    </div>
  );
}
