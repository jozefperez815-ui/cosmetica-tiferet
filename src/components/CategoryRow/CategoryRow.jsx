import { useState, useRef, useEffect } from 'react';
import {
  ChevronDown,
  ChevronUp,
  MoreVertical,
  Plus,
  Info,
  EyeOff,
  Eye,
  Copy,
  Link,
  Trash2
} from 'lucide-react';
import ProductItem from '../ProductItem/ProductItem';
import './CategoryRow.css';

export default function CategoryRow({
  category,
  onUpdateName,
  onToggleProductVisibility,
  onReorderProducts,
  onDragStart,
  onDragOver,
  onDrop,
  onAddProduct,
  onEditProduct,
  onToggleVisibility,
  onDuplicate,
  onDelete,
  onDeleteProduct,
}) {
  const [expanded, setExpanded] = useState(false);
  const [categoryName, setCategoryName] = useState(category.name);
  const [menuOpen, setMenuOpen] = useState(false);
  const dragItem = useRef(null);
  const dragOverItem = useRef(null);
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

  useEffect(() => {
    const handleExpandAll = () => setExpanded(true);
    const handleCollapseAll = () => setExpanded(false);
    window.addEventListener('category-expand-all', handleExpandAll);
    window.addEventListener('category-collapse-all', handleCollapseAll);
    return () => {
      window.removeEventListener('category-expand-all', handleExpandAll);
      window.removeEventListener('category-collapse-all', handleCollapseAll);
    };
  }, []);

  const productCount = category.products?.length || 0;

  const handleProductDragStart = (index) => {
    dragItem.current = index;
  };

  const handleProductDragOver = (e, index) => {
    e.preventDefault();
    dragOverItem.current = index;
  };

  const handleProductDrop = () => {
    if (dragItem.current !== null && dragOverItem.current !== null && dragItem.current !== dragOverItem.current) {
      onReorderProducts(category.id, dragItem.current, dragOverItem.current);
    }
    dragItem.current = null;
    dragOverItem.current = null;
  };

  const handleNameBlur = () => {
    if (categoryName.trim() !== '' && categoryName !== category.name) {
      if (onUpdateName) {
        onUpdateName(category.id, categoryName.trim());
      }
    } else {
      setCategoryName(category.name); // Revert if empty
    }
  };

  const handleNameKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.target.blur();
    }
  };

  return (
    <div
      className={`category-row ${expanded ? 'category-row--expanded' : ''}`}
      id={`category-${category.id}`}
      draggable
      onDragStart={(e) => onDragStart && onDragStart(e)}
      onDragOver={(e) => onDragOver && onDragOver(e)}
      onDrop={(e) => onDrop && onDrop(e)}
    >
      <div className="category-row__header">
        <div className="category-row__drag-handle" title="Arrastrar para reordenar">
          <span className="category-row__drag-dots">⠿</span>
        </div>

        {category.isHighlighted && (
          <div className="category-row__highlight-icon">
            <span>⭐</span>
          </div>
        )}

        <div className="category-row__name-field">
          <label className="category-row__name-label">
            {category.isHighlighted ? 'Categoría destacados' : 'Nombre de categoría'}
          </label>
          <input
            type="text"
            className="category-row__name-input"
            value={categoryName}
            onChange={(e) => setCategoryName(e.target.value)}
            onBlur={handleNameBlur}
            onKeyDown={handleNameKeyDown}
          />
        </div>

        {category.isHighlighted && (
          <>
            <button className="category-row__info-btn" title="Información">
              <Info size={16} />
            </button>
            <span className="category-row__new-badge">Nuevo</span>
          </>
        )}

        <div className="category-row__meta">
          {category.isHighlighted ? (
            <span className="category-row__count-text">
              <span className="category-row__count-current">{productCount}</span>
              <span className="category-row__count-separator"> / </span>
              <span>{category.maxProducts || 10}</span>
            </span>
          ) : (
            <span className="category-row__count-badge">{productCount}</span>
          )}
        </div>

        {category.isHighlighted ? (
          <button className="category-row__add-btn category-row__add-btn--highlight" onClick={onAddProduct}>
            <Plus size={16} />
            <span>Destacado</span>
          </button>
        ) : (
          <button className="category-row__add-btn" onClick={onAddProduct}>
            <Plus size={16} />
            <span>Producto</span>
          </button>
        )}

        {!category.isHighlighted && (
          <div className="category-row__options-wrapper" ref={menuRef}>
            <button 
              className="category-row__options-btn" 
              title="Más opciones"
              onClick={() => setMenuOpen(!menuOpen)}
            >
              <MoreVertical size={18} />
            </button>
            {menuOpen && (
              <div className="category-row__dropdown">
                <button 
                  className="category-row__dropdown-item" 
                  onClick={() => {
                    onToggleVisibility();
                    setMenuOpen(false);
                  }}
                >
                  {category.visible === false ? (
                    <><Eye size={16} /> Cambiar a visible</>
                  ) : (
                    <><EyeOff size={16} /> Cambiar a invisible</>
                  )}
                </button>
                <button 
                  className="category-row__dropdown-item" 
                  onClick={() => {
                    onDuplicate();
                    setMenuOpen(false);
                  }}
                >
                  <Copy size={16} /> Duplicar
                </button>
                <button 
                  className="category-row__dropdown-item" 
                  onClick={() => {
                    const slug = 'sushimathichampoton';
                    const url = `${window.location.origin}/menu/${slug}#category-${category.id}`;
                    navigator.clipboard.writeText(url);
                    setMenuOpen(false);
                    // Opcionalmente agregar toast de confirmación aquí
                  }}
                >
                  <Link size={16} /> Copiar enlace
                </button>
                <button 
                  className="category-row__dropdown-item category-row__dropdown-item--danger" 
                  onClick={() => {
                    if (window.confirm('¿Seguro que deseas eliminar esta categoría y todos sus productos de forma permanente?')) {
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
        )}

        {category.isHighlighted && (
          <button className="category-row__visibility-btn" title="Visibilidad">
            <EyeOff size={18} />
          </button>
        )}

        <button
          className="category-row__expand-btn"
          onClick={() => setExpanded(!expanded)}
          title={expanded ? 'Contraer' : 'Expandir'}
        >
          {expanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
        </button>
      </div>

      <div className={`category-row__products ${expanded ? 'category-row__products--open' : ''}`}>
        {expanded && productCount > 0 && (
          <>
            <div className="category-row__add-product-row">
              <button className="category-row__add-product-btn" onClick={onAddProduct}>
                <Plus size={16} />
                <span>Producto</span>
              </button>
            </div>
            {category.products.map((product, index) => (
              <ProductItem
                key={product.id}
                product={product}
                onToggleVisibility={onToggleProductVisibility}
                onDragStart={() => handleProductDragStart(index)}
                onDragOver={(e) => handleProductDragOver(e, index)}
                onDrop={handleProductDrop}
                onEdit={() => onEditProduct?.(product)}
                onDelete={() => onDeleteProduct?.(product.id)}
              />
            ))}
          </>
        )}
        {expanded && productCount === 0 && (
          <div className="category-row__empty">
            <p>No hay productos en esta categoría</p>
            <button className="category-row__add-first-btn" onClick={onAddProduct}>
              <Plus size={16} />
              <span>Agregar primer producto</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
