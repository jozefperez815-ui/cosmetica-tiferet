import React, { useState, useEffect } from 'react';
import { Search, X, ChevronDown, ChevronUp, Plus, GripVertical, MoreVertical, Copy, Trash2, Eye, EyeOff } from 'lucide-react';
import './ModifiersDrawer.css';
import db from '../../services/database';

export default function ModifiersDrawer({ isOpen, onClose, productId, onAssociationsChange }) {
  const [categories, setCategories] = useState([]);
  const [expandedCategory, setExpandedCategory] = useState(null);
  const [dropdownOpenId, setDropdownOpenId] = useState(null);
  
  // States for Association and Dirty tracking
  const [associatedCategories, setAssociatedCategories] = useState([]);
  const [dirtyCategories, setDirtyCategories] = useState({});
  const [savingCategories, setSavingCategories] = useState({});

  // Load from DB (conector)
  useEffect(() => {
    if (isOpen) {
      loadCategories();
      if (productId) {
        loadAssociations();
      } else {
        setAssociatedCategories([]);
      }
    }
  }, [isOpen, productId]);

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
      console.error("Error loading categories (tal vez las tablas no existen todavía)", e);
    }
  };

  const loadAssociations = async () => {
    try {
      const associatedIds = await db.modifiers.getProductCategories(productId);
      setAssociatedCategories(associatedIds || []);
    } catch (e) {
      console.error("Error loading associations", e);
    }
  };

  const handleClose = () => {
    onClose();
    setTimeout(() => {
      setExpandedCategory(null);
      setDropdownOpenId(null);
      setDirtyCategories({});
    }, 300);
  };

  const toggleCategory = (id) => {
    if (expandedCategory === id) {
      setExpandedCategory(null);
    } else {
      setExpandedCategory(id);
      setTimeout(() => {
        const el = document.getElementById(`modifier-cat-${id}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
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
    if (confirm("¿Estás seguro de que deseas eliminar esta categoría? Se eliminará de todos los productos asociados.")) {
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

  // --- GUARDADO Y ASOCIACION ---

  const handleSaveCategory = async (catId) => {
    if (savingCategories[catId]) return;
    setSavingCategories(prev => ({ ...prev, [catId]: true }));
    try {
      const cat = categories.find(c => c.id === catId);
      if (!cat) return;

      const itemsWithPosition = (cat.modifier_items || []).map((item, index) => ({ ...item, position: index }));
      
      const realCatId = await db.modifiers.saveFullCategory(cat, itemsWithPosition);
      
      // If it was a temp category, we need to update the ID in the UI state
      if (catId.startsWith('temp_')) {
        setCategories(prev => prev.map(c => c.id === catId ? { ...c, id: realCatId } : c));
        if (expandedCategory === catId) setExpandedCategory(realCatId);
        
        // Also update association if it was associated while temp
        if (associatedCategories.includes(catId)) {
          const newAssoc = [...associatedCategories.filter(id => id !== catId), realCatId];
          setAssociatedCategories(newAssoc);
          if (productId) {
            await db.modifiers.associateCategory(productId, realCatId);
          }
          if (onAssociationsChange) {
            const associatedObjs = categories.filter(c => newAssoc.includes(c.id));
            onAssociationsChange(newAssoc, associatedObjs);
          }
        }
      }

      setDirtyCategories(prev => {
        const next = { ...prev };
        delete next[catId];
        delete next[realCatId];
        return next;
      });
      
      // Reload categories to get real DB IDs for all items (preserve temp categories)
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

  const toggleAssociation = async (catId) => {
    // If it's a temp category, wait until they click "Guardar cambios" to actually associate in DB
    // But we mark it in UI state so it associates upon save.
    const isAssociated = associatedCategories.includes(catId);
    
    // Optimistic UI update
    let newAssociated;
    if (isAssociated) {
      newAssociated = associatedCategories.filter(id => id !== catId);
    } else {
      newAssociated = [...associatedCategories, catId];
    }
    setAssociatedCategories(newAssociated);
    
    if (onAssociationsChange) {
      const associatedObjs = categories.filter(c => newAssociated.includes(c.id));
      onAssociationsChange(newAssociated, associatedObjs);
    }
    
    if (productId && !catId.startsWith('temp_')) {
      try {
        if (isAssociated) {
          await db.modifiers.disassociateCategory(productId, catId);
        } else {
          await db.modifiers.associateCategory(productId, catId);
        }
      } catch(e) {
        console.error(e);
        loadAssociations(); // rollback
      }
    }
  };

  return (
    <>
      <div className={`modifiers-drawer-overlay ${isOpen ? 'modifiers-drawer-overlay--visible' : ''}`} onClick={handleClose} />
      <div className={`modifiers-drawer-wrapper ${isOpen ? 'modifiers-drawer-wrapper--open' : ''}`}>
        <div className={`modifiers-drawer ${isOpen ? 'modifiers-drawer--open' : ''}`}>
          {/* Header */}
          <div className="modifiers-drawer__header">
            <h2 className="modifiers-drawer__title">Editar modificadores</h2>
            <button type="button" className="modifiers-drawer__close" onClick={handleClose}>
              <X size={20} />
            </button>
          </div>

          <div className="modifiers-drawer__body">
            <div className="modifiers-drawer__topbar">
              <div className="modifiers-drawer__header-label">
              Categorías de modificadores <span className="modifiers-drawer__count">{categories.length}</span>
            </div>
            <div className="modifiers-drawer__search">
              <Search size={16} className="modifiers-drawer__search-icon" />
              <input type="text" placeholder="Buscar categoría" className="modifiers-drawer__search-input" />
            </div>
            <button type="button" className="modifiers-drawer__create-btn" onClick={createCategory}>
              <Plus size={16} /> Crear categoría
            </button>
          </div>

          {/* List of categories */}
          <div className="modifiers-drawer__categories">
            {categories.map((cat) => {
              const isDirty = !!dirtyCategories[cat.id];
              const isAssociated = associatedCategories.includes(cat.id);
              
              return (
                <div id={`modifier-cat-${cat.id}`} key={cat.id} className="modifier-cat" style={{ marginBottom: expandedCategory === cat.id ? '16px' : '8px' }}>
                  <div className="modifier-cat__header" onClick={() => toggleCategory(cat.id)}>
                    <span className="modifier-cat__title">{cat.name}</span>
                    <div className="modifier-cat__header-actions">
                      <button 
                        type="button"
                        className="modifier-cat__options-btn" 
                        onClick={(e) => { e.stopPropagation(); deleteCategory(cat.id); }}
                        title="Eliminar categoría"
                      >
                        <Trash2 size={16} color="#ef4444" />
                      </button>
                      <div className="modifier-cat__toggle-btn">
                        {expandedCategory === cat.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </div>
                    </div>
                  </div>
                  
                  {expandedCategory === cat.id && (
                    <div className="modifier-cat__content">
                      
                      {/* Category Name Input */}
                      <div className="modifier-cat__input-group">
                        <span className="modifier-cat__input-label">Categoría</span>
                        <input 
                          type="text" 
                          className="modifier-cat__input" 
                          value={cat.name} 
                          onChange={(e) => updateCategory(cat.id, 'name', e.target.value)}
                        />
                        <span className="modifier-cat__char-count">{cat.name.length}/150</span>
                      </div>

                      <div className="modifier-cat__section-title" style={{marginTop: '16px'}}>Editar categoría de modificadores</div>
                      
                      <div className="modifier-cat__action-buttons" style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                        <button 
                          type="button" 
                          className="modifier-cat__associate-btn"
                          style={{ backgroundColor: isAssociated ? '#10b981' : '#0066ff' }}
                          onClick={() => toggleAssociation(cat.id)}
                        >
                          {isAssociated ? 'Asociado' : 'Asociar / Desasociar'} <span className="modifier-cat__associate-badge">{cat.modifier_items?.length || 0}</span> <ChevronDown size={14} />
                        </button>
                        <button 
                          type="button" 
                          className="modifier-cat__save-btn"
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
                      <div className="modifier-cat__radio-group" style={{marginTop: '16px'}}>
                        <span className="modifier-cat__section-title" style={{ margin: 0, marginRight: '8px', fontSize: '0.85rem' }}>Seleccionar la condición</span>
                        <label className="modifier-cat__radio-label">
                          <input 
                            type="radio" 
                            name={`condition_${cat.id}`} 
                            checked={cat.is_required === true}
                            onChange={() => updateCategory(cat.id, 'is_required', true)}
                          /> Obligatorio
                        </label>
                        <label className="modifier-cat__radio-label">
                          <input 
                            type="radio" 
                            name={`condition_${cat.id}`} 
                            checked={cat.is_required === false}
                            onChange={() => updateCategory(cat.id, 'is_required', false)}
                          /> Opcional
                        </label>
                      </div>

                      {/* Selection Radios */}
                      <div className="modifier-cat__radio-group" style={{ flexWrap: 'wrap' }}>
                        <span className="modifier-cat__section-title" style={{ margin: 0, marginRight: '8px', fontSize: '0.85rem' }}>En esta categoría se puede seleccionar</span>
                        <label className="modifier-cat__radio-label">
                          <input 
                            type="radio" 
                            name={`selection_${cat.id}`} 
                            checked={cat.selection_type === 'single'}
                            onChange={() => updateCategory(cat.id, 'selection_type', 'single')}
                          /> Sólo un modificador
                        </label>
                        <label className="modifier-cat__radio-label">
                          <input 
                            type="radio" 
                            name={`selection_${cat.id}`} 
                            checked={cat.selection_type === 'multiple'}
                            onChange={() => updateCategory(cat.id, 'selection_type', 'multiple')}
                          /> Varios
                        </label>

                        {cat.selection_type === 'multiple' && (
                          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginLeft: '8px' }}>
                            <div className="modifier-cat__input-group" style={{ padding: '4px 8px', width: '70px' }}>
                              <span className="modifier-cat__input-label">Min</span>
                              <input 
                                type="number" 
                                className="modifier-cat__input" 
                                style={{ padding: 0 }}
                                value={cat.min_selection || 1} 
                                onChange={(e) => updateCategory(cat.id, 'min_selection', parseInt(e.target.value) || 1)}
                                min="1"
                              />
                            </div>
                            <div className="modifier-cat__input-group" style={{ padding: '4px 8px', width: '70px' }}>
                              <span className="modifier-cat__input-label">Max</span>
                              <input 
                                type="number" 
                                className="modifier-cat__input" 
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
                        <div className="modifier-cat__items-header">
                          <span className="modifier-cat__section-title" style={{ margin: 0 }}>Agregar los modificadores de esta categoría</span>
                          <span className="modifier-cat__items-count">{cat.modifier_items?.length || 0}</span>
                        </div>

                        <div className="modifier-cat__items-list" style={{ marginTop: '16px' }}>
                          {(cat.modifier_items || []).map((item) => (
                            <div key={item.id} className="modifier-item">
                              <div className="modifier-item__drag">
                                <GripVertical size={16} />
                              </div>
                              <div className="modifier-item__fields">
                                <div className="modifier-item__inputs-row">
                                  <div className="modifier-item__input-box modifier-item__input-box--name">
                                    <span className="modifier-item__label">Nombre de modificador</span>
                                    <input 
                                      type="text" 
                                      className="modifier-item__input" 
                                      value={item.name} 
                                      onChange={(e) => updateItem(cat.id, item.id, 'name', e.target.value)}
                                    />
                                  </div>
                                  <div className="modifier-item__input-box modifier-item__input-box--price" style={{ maxWidth: '80px' }}>
                                    <span className="modifier-item__label">Precio</span>
                                    <input 
                                      type="number" 
                                      className="modifier-item__input" 
                                      value={item.price} 
                                      onChange={(e) => updateItem(cat.id, item.id, 'price', e.target.value)}
                                    />
                                  </div>
                                  {/* Item max_qty (only show if multiple) */}
                                  {cat.selection_type !== 'single' && (
                                    <div className="modifier-item__input-box" style={{ flex: 1, maxWidth: '80px' }}>
                                      <span className="modifier-item__label">Cant. máx</span>
                                      <input 
                                        type="number" 
                                        className="modifier-item__input" 
                                        value={item.max_qty !== undefined ? item.max_qty : 1} 
                                        onChange={(e) => updateItem(cat.id, item.id, 'max_qty', parseInt(e.target.value) || 1)}
                                        placeholder="1"
                                        min="1"
                                      />
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="modifier-item__actions">
                                <button 
                                  type="button"
                                  className="modifier-item__icon-btn" 
                                  onClick={() => updateItem(cat.id, item.id, 'is_visible', !item.is_visible)}
                                  title={item.is_visible ? "Ocultar" : "Mostrar"}
                                >
                                  {item.is_visible ? <Eye size={18} color="#2563eb" /> : <EyeOff size={18} color="#9ca3af" />}
                                </button>
                                <div className="modifier-item__menu-wrapper">
                                  <button type="button" className="modifier-item__icon-btn modifier-item__icon-btn--dots" onClick={(e) => toggleDropdown(item.id, e)}>
                                    <MoreVertical size={18} />
                                  </button>
                                  {dropdownOpenId === item.id && (
                                    <div className="modifier-item__dropdown">
                                      <button type="button" className="modifier-item__dropdown-btn" onClick={() => duplicateItem(cat.id, item)}><Copy size={16} /> Duplicar</button>
                                      <button type="button" className="modifier-item__dropdown-btn modifier-item__dropdown-btn--danger" onClick={() => deleteItem(cat.id, item.id)}><Trash2 size={16} /> Eliminar</button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>

                        <button type="button" className="modifier-cat__add-btn" onClick={(e) => { e.preventDefault(); e.stopPropagation(); addItem(cat.id); }}>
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
      </div>
    </>
  );
}
