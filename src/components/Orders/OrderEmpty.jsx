import { UtensilsCrossed, Plus, ChevronDown } from 'lucide-react';
import './OrderEmpty.css';

export default function OrderEmpty({ type, onCreateOrder }) {
  return (
    <div className="order-empty">
      <div className="order-empty__icon">
        <UtensilsCrossed size={48} strokeWidth={1.5} />
      </div>
      <p className="order-empty__text">Crea pedidos para cada tipo de servicio</p>
      <button className="order-empty__btn" onClick={onCreateOrder}>
        <Plus size={18} />
        <span>Nuevo pedido</span>
      </button>
    </div>
  );
}
