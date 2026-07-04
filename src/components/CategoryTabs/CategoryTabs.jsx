import { useRef, useState, useEffect } from 'react';
import { Menu, ChevronLeft, ChevronRight, Plus, ChevronsUp, ChevronsDown } from 'lucide-react';
import './CategoryTabs.css';

export default function CategoryTabs({ categories, activeTab, onTabChange, onCreateCategory }) {
  const scrollRef = useRef(null);
  const dropdownRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const checkScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 5);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 5);
  };

  useEffect(() => {
    checkScroll();
    const el = scrollRef.current;
    if (el) {
      el.addEventListener('scroll', checkScroll);
      window.addEventListener('resize', checkScroll);
    }
    return () => {
      if (el) el.removeEventListener('scroll', checkScroll);
      window.removeEventListener('resize', checkScroll);
    };
  }, [categories]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const scroll = (direction) => {
    const el = scrollRef.current;
    if (el) {
      el.scrollBy({ left: direction * 200, behavior: 'smooth' });
    }
  };

  const scrollToTab = (id) => {
    onTabChange(id);
    setIsDropdownOpen(false);
    const tabEl = document.getElementById(`tab-${id}`);
    if (tabEl) {
      tabEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  };

  const handleExpandAll = () => {
    window.dispatchEvent(new Event('category-expand-all'));
    setIsDropdownOpen(false);
  };

  const handleCollapseAll = () => {
    window.dispatchEvent(new Event('category-collapse-all'));
    setIsDropdownOpen(false);
  };

  const totalProducts = categories.reduce((sum, cat) => sum + (cat.products?.length || 0), 0);

  return (
    <div className="category-tabs">
      <div className="category-tabs__dropdown-container" ref={dropdownRef}>
        <button 
          className={`category-tabs__btn-categories ${isDropdownOpen ? 'category-tabs__btn-categories--active' : ''}`}
          onClick={() => setIsDropdownOpen(!isDropdownOpen)}
        >
          <Menu size={18} />
          <span>Categorías</span>
        </button>

        {isDropdownOpen && (
          <div className="category-tabs__dropdown">
            <button 
              className="category-tabs__dropdown-item category-tabs__dropdown-item--add"
              onClick={() => {
                if (onCreateCategory) onCreateCategory();
                setIsDropdownOpen(false);
              }}
            >
              <Plus size={16} />
              <span>Añadir categoría</span>
            </button>
            <button className="category-tabs__dropdown-item category-tabs__dropdown-item--action" onClick={handleCollapseAll}>
              <ChevronsUp size={16} />
              <span>Cerrar todas las categorías</span>
            </button>
            <button className="category-tabs__dropdown-item category-tabs__dropdown-item--action" onClick={handleExpandAll}>
              <ChevronsDown size={16} />
              <span>Abrir todas las categorías</span>
            </button>
            
            <div className="category-tabs__dropdown-divider"></div>
            
            <div className="category-tabs__dropdown-stats">
              {categories.length} Categorías | {totalProducts} Productos
            </div>

            <div className="category-tabs__dropdown-list">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  className="category-tabs__dropdown-list-item"
                  onClick={() => scrollToTab(cat.id)}
                >
                  <span className="category-tabs__dropdown-list-item-name">{cat.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {canScrollLeft && (
        <button className="category-tabs__arrow category-tabs__arrow--left" onClick={() => scroll(-1)}>
          <ChevronLeft size={18} />
        </button>
      )}

      <div className="category-tabs__scroll" ref={scrollRef}>
        {categories.map((cat) => (
          <button
            key={cat.id}
            id={`tab-${cat.id}`}
            className={`category-tabs__tab ${activeTab === cat.id ? 'category-tabs__tab--active' : ''}`}
            onClick={() => scrollToTab(cat.id)}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {canScrollRight && (
        <button className="category-tabs__arrow category-tabs__arrow--right" onClick={() => scroll(1)}>
          <ChevronRight size={18} />
        </button>
      )}
    </div>
  );
}
