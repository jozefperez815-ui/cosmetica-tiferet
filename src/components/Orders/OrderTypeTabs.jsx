import { Store, Truck, UtensilsCrossed, GripVertical, SlidersHorizontal } from 'lucide-react';
import './OrderTypeTabs.css';

const typeIcons = {
  counter: Store,
  delivery: Truck,
  table: UtensilsCrossed,
};

export default function OrderTypeTabs({ types, activeType, onTypeChange }) {
  return (
    <div className="order-type-tabs">
      <div className="order-type-tabs__list">
        {types.map((type) => {
          const Icon = typeIcons[type.icon] || Store;
          const isActive = activeType === type.id;
          return (
            <button
              key={type.id}
              className={`order-type-tab ${isActive ? 'order-type-tab--active' : ''}`}
              onClick={() => onTypeChange(type.id)}
            >
              <span className="order-type-tab__drag">
                <GripVertical size={14} />
              </span>
              <Icon size={20} className="order-type-tab__icon" />
              <span className="order-type-tab__label">{type.label}</span>
              <span className={`order-type-tab__count ${type.count > 0 ? 'order-type-tab__count--has' : ''}`}>
                {type.count}
              </span>
            </button>
          );
        })}
        <button className="order-type-tab order-type-tab--config" title="Configurar tipos">
          <SlidersHorizontal size={18} />
        </button>
      </div>
    </div>
  );
}
