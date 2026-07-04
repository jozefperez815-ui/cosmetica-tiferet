import React, { useState, useEffect } from 'react';
import { Search, ChevronDown, ChevronUp, Plus, GripVertical, MoreVertical, Copy, Trash2, Eye, EyeOff } from 'lucide-react';
import './ModifiersPage.css';
import db from '../../services/database';

export default function ModifiersPage() {
  const [categories, setCategories] = useState([]);
  const [expandedCategory, setExpandedCategory] = useState(null);
  const [dropdownOpenId, setDropdownOpenId] = useState(null);
  
  // States for Dirty tracking
  const [dirtyCategories, setDirtyCategories] = useState({});
  const [savingCategories, setSavingCategories] = useState({});

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async (preserveTemp = false) => {
    try {
      const data = await db.modifiers.getCategories();
      if (data) {
        setCategories(prev => {
          if (!preserveTemp) return data;
          const temps = prev.filter(c => c.id.startsWith('temp_'));
          return [...temps, ...data];
        });
      }
    } catch (e) {
      console.error("Error loading categories", e);
    }
  };

  const toggleCategory = (id) => {
    if (expandedCategory === id) {
      setExpandedCategory(null);
    } else {
      setExpandedCategory(id);
      setTimeout(() => {
        const el = document.getElementById(`modifier-page-cat-${id}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    }
    setDropdownOpenId(null);
  };

  const toggleDropdown = (id, e) => {
    e.stopPropagation();
    setDropdownOpenId(dropdownOpenId === id ? null : id);
  };

  const markDirty = (catId) => {
    setDirtyCategories(prev => ({ ...prev, [catId]: true }));
  };

  // --- ACCIONES DE CATEGORÍAS ---
  
  const createCategory = async () => {
    const tempId = `temp_${Date.now()}`;
    const newCat = {
      id: tempId,
      name: 'Nueva Categoría',
      is_required: false,
      selection_type: 'single',
      modifier_items: [
        { id: `item_${Date.now()}_1`, name: 'Sin nombre', price: 0, is_visible: true, position: 0 },
        { id: `item_${Date.now()}_2`, name: 'Sin nombre', price: 0, is_visible: true, position: 1 }
      ]
    };
    
    setCategories([newCat, ...categories]);
    setExpandedCategory(tempId);
    markDirty(tempId);
  };

  const updateCategory = (id, field, value) => {
    setCategories(categories.map(c => c.id === id ? { ...c, [field]: value } : c));
    markDirty(id);
  };

  const deleteCategory = async (id) => {
    if (window.confirm("¿Estás seguro de que deseas eliminar esta categoría? Se eliminará de todos los productos asociados.")) {
      if (!id.startsWith('temp_')) {
        try {
          await db.modifiers.deleteCategory(id);
        } catch (e) {
          console.error("Error eliminando categoría", e);
          alert("Error al eliminar la categoría.");
          return;
        }
      }
      setCategories(prev => prev.filter(c => c.id !== id));
      if (expandedCategory === id) setExpandedCategory(null);
    }
  };

  // --- ACCIONES DE MODIFICADORES ---

  const updateItem = (catId, itemId, field, value) => {
    setCategories(categories.map(c => {
      if (c.id === catId) {
        return {
          ...c,
          modifier_items: c.modifier_items.map(item => item.id === itemId ? { ...item, [field]: value } : item)
        };
      }
      return c;
    }));
    markDirty(catId);
  };

  const addItem = (catId) => {
    const newItem = { id: `item_${Date.now()}`, name: 'Sin nombre', price: 0, is_visible: true, position: 0 };
    setCategories(categories.map(c => {
      if (c.id === catId) {
        return { ...c, modifier_items: [...(c.modifier_items || []), newItem] };
      }
      return c;
    }));
    markDirty(catId);
  };

  const deleteItem = (catId, itemId) => {
    setCategories(categories.map(c => {
      if (c.id === catId) {
        return { ...c, modifier_items: c.modifier_items.filter(item => item.id !== itemId) };
      }
      return c;
    }));
    setDropdownOpenId(null);
    markDirty(catId);
  };

  const duplicateItem = (catId, item) => {
    const duplicated = { ...item, id: `item_${Date.now()}` };
    setCategories(categories.map(c => {
      if (c.id === catId) {
        return { ...c, modifier_items: [...c.modifier_items, duplicated] };
      }
      return c;
    }));
    setDropdownOpenId(null);
    markDirty(catId);
  };

  // --- GUARDADO ---

  const handleSaveCategory = async (catId) => {
    if (savingCategories[catId]) return;
    setSavingCategories(prev => ({ ...prev, [catId]: true }));
    try {
      const cat = categories.find(c => c.id === catId);
      if (!cat) return;

      const itemsWithPosition = (cat.modifier_items || []).map((item, index) => ({ ...item, position: index }));
      
      const realCatId = await db.modifiers.saveFullCategory(cat, itemsWithPosition);
      
      if (catId.startsWith('temp_')) {
        setCategories(prev => prev.map(c => c.id === catId ? { ...c, id: realCatId } : c));
        if (expandedCategory === catId) setExpandedCategory(realCatId);
      }

      setDirtyCategories(prev => {
        const next = { ...prev };
        delete next[catId];
        delete next[realCatId];
        return next;
      });
      
      await loadCategories(true);
      
    } catch (e) {
      console.error("Error guardando categoría", e);
      alert("Hubo un error al guardar la categoría.");
    } finally {
      setSavingCategories(prev => {
        const next = { ...prev };
        delete next[catId];
        return next;
      });
    }
  };

  return (
    <div className="oe-page modifiers-page">
      <div className="oe-page__header">
        <h1 className="oe-page__title">Modificadores</h1>
      </div>

      <div className="modifiers-page__content">
        <div className="modifiers-page__topbar">
          <div className="modifiers-page__header-label">
            Categorías de modificadores <span className="modifiers-page__count">{categories.length}</span>
          </div>
          <div className="modifiers-page__search">
            <Search size={16} className="modifiers-page__search-icon" />
            <input type="text" placeholder="Buscar categoría..." className="modifiers-page__search-input" />
          </div>
          <button type="button" className="oe-btn oe-btn--primary" onClick={createCategory}>
            <Plus size={16} style={{marginRight: '8px'}} /> Crear categoría
          </button>
        </div>

        <div className="modifiers-page__categories">
          {categories.map((cat) => {
            const isDirty = !!dirtyCategories[cat.id];
            
            return (
              <div id={`modifier-page-cat-${cat.id}`} key={cat.id} className="modifier-page-cat" style={{ marginBottom: expandedCategory === cat.id ? '16px' : '8px' }}>
                <div className="modifier-page-cat__header" onClick={() => toggleCategory(cat.id)}>
                  <span className="modifier-page-cat__title">{cat.name}</span>
                  <div className="modifier-page-cat__header-actions">
                    <button 
                      type="button"
                      className="modifier-page-cat__options-btn" 
                      onClick={(e) => { e.stopPropagation(); deleteCategory(cat.id); }}
                      title="Eliminar categoría"
                    >
                      <Trash2 size={16} color="#ef4444" />
                    </button>
                    <div className="modifier-page-cat__toggle-btn">
                      {expandedCategory === cat.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </div>
                  </div>
                </div>
                
                {expandedCategory === cat.id && (
                  <div className="modifier-page-cat__content">
                    
                    {/* Category Name Input */}
                    <div className="modifier-page-cat__input-group">
                      <span className="modifier-page-cat__input-label">Nombre de Categoría</span>
                      <input 
                        type="text" 
                        className="modifier-page-cat__input" 
                        value={cat.name} 
                        onChange={(e) => updateCategory(cat.id, 'name', e.target.value)}
                      />
                      <span className="modifier-page-cat__char-count">{cat.name.length}/150</span>
                    </div>

                    <div className="modifier-page-cat__section-title" style={{marginTop: '16px'}}>Configuración de la categoría</div>
                    
                    <div className="modifier-page-cat__action-buttons" style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                      <button 
                        type="button" 
                        className="modifier-page-cat__save-btn"
                        style={{ 
                          backgroundColor: isDirty && !savingCategories[cat.id] ? '#18181b' : '#d1d5db',
                          color: isDirty && !savingCategories[cat.id] ? '#ffffff' : '#9ca3af',
                          cursor: isDirty && !savingCategories[cat.id] ? 'pointer' : 'not-allowed'
                        }}
                        onClick={() => isDirty && !savingCategories[cat.id] && handleSaveCategory(cat.id)}
                        disabled={!isDirty || savingCategories[cat.id]}
                      >
                        {savingCategories[cat.id] ? 'Guardando...' : 'Guardar cambios'}
                      </button>
                    </div>

                    {/* Condition Radios */}
                    <div className="modifier-page-cat__radio-group" style={{marginTop: '16px'}}>
                      <span className="modifier-page-cat__section-title" style={{ margin: 0, marginRight: '8px', fontSize: '0.85rem' }}>Seleccionar la condición</span>
                      <label className="modifier-page-cat__radio-label">
                        <input 
                          type="radio" 
                          name={`condition_${cat.id}`} 
                          checked={cat.is_required === true}
                          onChange={() => updateCategory(cat.id, 'is_required', true)}
                        /> Obligatorio
                      </label>
                      <label className="modifier-page-cat__radio-label">
                        <input 
                          type="radio" 
                          name={`condition_${cat.id}`} 
                          checked={cat.is_required === false}
                          onChange={() => updateCategory(cat.id, 'is_required', false)}
                        /> Opcional
                      </label>
                    </div>

                    {/* Selection Radios */}
                    <div className="modifier-page-cat__radio-group" style={{ flexWrap: 'wrap' }}>
                      <span className="modifier-page-cat__section-title" style={{ margin: 0, marginRight: '8px', fontSize: '0.85rem' }}>En esta categoría se puede seleccionar</span>
                      <label className="modifier-page-cat__radio-label">
                        <input 
                          type="radio" 
                          name={`selection_${cat.id}`} 
                          checked={cat.selection_type === 'single'}
                          onChange={() => updateCategory(cat.id, 'selection_type', 'single')}
                        /> Sólo un modificador
                      </label>
                      <label className="modifier-page-cat__radio-label">
                        <input 
                          type="radio" 
                          name={`selection_${cat.id}`} 
                          checked={cat.selection_type === 'multiple'}
                          onChange={() => updateCategory(cat.id, 'selection_type', 'multiple')}
                        /> Varios
                      </label>

                      {cat.selection_type === 'multiple' && (
                        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginLeft: '8px' }}>
                          <div className="modifier-page-cat__input-group" style={{ padding: '4px 8px', width: '70px', marginBottom: 0 }}>
                            <span className="modifier-page-cat__input-label">Min</span>
                            <input 
                              type="number" 
                              className="modifier-page-cat__input" 
                              style={{ padding: 0 }}
                              value={cat.min_selection || 1} 
                              onChange={(e) => updateCategory(cat.id, 'min_selection', parseInt(e.target.value) || 1)}
                              min="1"
                            />
                          </div>
                          <div className="modifier-page-cat__input-group" style={{ padding: '4px 8px', width: '70px', marginBottom: 0 }}>
                            <span className="modifier-page-cat__input-label">Max</span>
                            <input 
                              type="number" 
                              className="modifier-page-cat__input" 
                              style={{ padding: 0 }}
                              value={cat.max_selection || 1} 
                              onChange={(e) => updateCategory(cat.id, 'max_selection', parseInt(e.target.value) || 1)}
                              min={cat.min_selection || 1}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Modifiers Items */}
                    <div style={{marginTop: '24px'}}>
                      <div className="modifier-page-cat__items-header">
                        <span className="modifier-page-cat__section-title" style={{ margin: 0 }}>Agregar los modificadores de esta categoría</span>
                        <span className="modifier-page-cat__items-count">{cat.modifier_items?.length || 0}</span>
                      </div>

                      <div className="modifier-page-cat__items-list" style={{ marginTop: '16px' }}>
                        {(cat.modifier_items || []).map((item) => (
                          <div key={item.id} className="modifier-page-item">
                            <div className="modifier-page-item__drag">
                              <GripVertical size={16} />
                            </div>
                            <div className="modifier-page-item__fields">
                              <div className="modifier-page-item__inputs-row">
                                <div className="modifier-page-item__input-box modifier-page-item__input-box--name">
                                  <span className="modifier-page-item__label">Nombre de modificador</span>
                                  <input 
                                    type="text" 
                                    className="modifier-page-item__input" 
                                    value={item.name} 
                                    onChange={(e) => updateItem(cat.id, item.id, 'name', e.target.value)}
                                  />
                                </div>
                                <div className="modifier-page-item__input-box" style={{ maxWidth: '100px' }}>
                                  <span className="modifier-page-item__label">Precio</span>
                                  <input 
                                    type="number" 
                                    className="modifier-page-item__input" 
                                    value={item.price} 
                                    onChange={(e) => updateItem(cat.id, item.id, 'price', e.target.value)}
                                  />
                                </div>
                                {/* Item max_qty (only show if multiple) */}
                                {cat.selection_type !== 'single' && (
                                  <div className="modifier-page-item__input-box" style={{ flex: 1, maxWidth: '100px' }}>
                                    <span className="modifier-page-item__label">Cant. máx</span>
                                    <input 
                                      type="number" 
                                      className="modifier-page-item__input" 
                                      value={item.max_qty !== undefined ? item.max_qty : 1} 
                                      onChange={(e) => updateItem(cat.id, item.id, 'max_qty', parseInt(e.target.value) || 1)}
                                      placeholder="1"
                                      min="1"
                                    />
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="modifier-page-item__actions">
                              <button 
                                type="button"
                                className="modifier-page-item__icon-btn" 
                                onClick={() => updateItem(cat.id, item.id, 'is_visible', !item.is_visible)}
                                title={item.is_visible ? "Ocultar" : "Mostrar"}
                              >
                                {item.is_visible ? <Eye size={18} color="#2563eb" /> : <EyeOff size={18} color="#9ca3af" />}
                              </button>
                              <div className="modifier-page-item__menu-wrapper">
                                <button type="button" className="modifier-page-item__icon-btn" onClick={(e) => toggleDropdown(item.id, e)}>
                                  <MoreVertical size={18} />
                                </button>
                                {dropdownOpenId === item.id && (
                                  <div className="modifier-page-item__dropdown">
                                    <button type="button" className="modifier-page-item__dropdown-btn" onClick={() => duplicateItem(cat.id, item)}><Copy size={16} /> Duplicar</button>
                                    <button type="button" className="modifier-page-item__dropdown-btn modifier-page-item__dropdown-btn--danger" onClick={() => deleteItem(cat.id, item.id)}><Trash2 size={16} /> Eliminar</button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      <button type="button" className="modifier-page-cat__add-btn" onClick={(e) => { e.preventDefault(); e.stopPropagation(); addItem(cat.id); }}>
                        <Plus size={16} /> Agregar modificadores
                      </button>
                    </div>

                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
