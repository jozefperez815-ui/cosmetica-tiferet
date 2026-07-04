import { useState, useRef, useEffect } from 'react';
import { EyeOff, Eye, MoreVertical, Edit2, Trash2 } from 'lucide-react';
import './ProductItem.css';

export default function ProductItem({ product, onToggleVisibility, onDragStart, onDragOver, onDrop, onEdit, onDelete }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [menuOpen]);
  return (
    <div
      className="product-item"
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <div className="product-item__thumb">
        {product.image && product.image.includes('/') ? (
          <img src={product.image} alt="" />
        ) : (
          <span className="product-item__no-image">{product.image || 'Sin imagen'}</span>
        )}
        <div className="product-item__actions-overlay">
          <div className="product-item__drag-handle" title="Arrastrar para reordenar">
            <span className="product-item__drag-dots">⠿</span>
          </div>
          <div className="product-item__actions-right">
            <button
              className={`product-item__visibility ${!product.visible ? 'product-item__visibility--hidden' : ''}`}
              onClick={() => onToggleVisibility(product.id)}
              title={product.visible ? 'Ocultar tratamiento' : 'Mostrar tratamiento'}
            >
              {product.visible ? <Eye size={18} /> : <EyeOff size={18} />}
            </button>
            <div className="product-item__menu-wrapper" ref={menuRef}>
              <button 
                className="product-item__menu" 
                title="Más opciones"
                onClick={() => setMenuOpen(!menuOpen)}
              >
                <MoreVertical size={18} />
              </button>
              {menuOpen && (
                <div className="product-item__dropdown">
                  <button 
                    className="product-item__dropdown-item product-item__dropdown-item--danger" 
                    onClick={() => {
                      if (window.confirm('¿Está seguro que desea eliminar este tratamiento?')) {
                        onDelete();
                      }
                      setMenuOpen(false);
                    }}
                  >
                    <Trash2 size={16} /> Eliminar
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="product-item__content">
        <div className="product-item__info">
          <span className="product-item__name">{product.name}</span>
          {product.description && (
            <span className="product-item__desc">{product.description}</span>
          )}
        </div>
        
        <div className="product-item__footer">
          <span className="product-item__price">
            {product.variants?.options 
              ? `Variantes (Desde MXN ${Number(product.variants.options[0]?.price || 0).toFixed(2)})` 
              : `MXN ${Number(product.price || 0).toFixed(2)}`}
          </span>
          <button
            className="product-item__edit"
            onClick={onEdit}
            title="Editar tratamiento"
          >
            <Edit2 size={16} /> Editar
          </button>
        </div>
      </div>
    </div>


  );
}
