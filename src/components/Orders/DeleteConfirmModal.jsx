import { AlertTriangle } from 'lucide-react';
import './DeleteConfirmModal.css';

export default function DeleteConfirmModal({ isOpen, onClose, onConfirm, title = "Eliminar pedido", message = "¿Estás seguro de que deseas eliminar permanentemente este pedido?" }) {
  if (!isOpen) return null;

  return (
    <div className="delete-modal-overlay" onClick={onClose}>
      <div className="delete-modal" onClick={e => e.stopPropagation()}>
        <div className="delete-modal__body">
          <div className="delete-modal__icon-wrapper">
            <AlertTriangle size={32} />
          </div>
          <h2 className="delete-modal__title">{title}</h2>
          <p className="delete-modal__text">{message}</p>
        </div>
        <div className="delete-modal__footer">
          <button className="delete-modal__btn delete-modal__btn--cancel" onClick={onClose}>
            Cancelar
          </button>
          <button className="delete-modal__btn delete-modal__btn--confirm" onClick={onConfirm}>
            Eliminar permanentemente
          </button>
        </div>
      </div>
    </div>
  );
}
