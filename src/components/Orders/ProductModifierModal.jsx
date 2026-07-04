import { useState, useMemo, useEffect } from 'react';
import { X } from 'lucide-react';
import db from '../../services/database';
import './ProductModifierModal.css';

export default function ProductModifierModal({ product, onClose, onAdd }) {
  const [categories, setCategories] = useState([]);
  const [selectedModifiers, setSelectedModifiers] = useState({});
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);

  // Fallback for old variants if no relational modifiers exist
  const oldVariants = useMemo(() => {
    if (!product?.variants) return [];
    try {
      const parsed = typeof product.variants === 'string' 
        ? JSON.parse(product.variants) 
        : product.variants;

      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return [{ name: parsed.title || 'Elige una opción', options: parsed.options || [] }];
      }
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }, [product]);
  
  const [selectedOldVariants, setSelectedOldVariants] = useState({});

  useEffect(() => {
    if (oldVariants.length > 0 && Object.keys(selectedOldVariants).length === 0) {
      const initial = {};
      oldVariants.forEach(vg => {
        if (vg.options && vg.options.length > 0) {
          initial[vg.name] = vg.options[0];
        }
      });
      setSelectedOldVariants(initial);
    }
  }, [oldVariants]);

  useEffect(() => {
    const loadModifiers = async () => {
      try {
        const catIds = await db.modifiers.getProductCategories(product.id);
        if (catIds && catIds.length > 0) {
          const allCats = await db.modifiers.getCategories();
          const productCats = allCats
            .filter(c => catIds.includes(c.id))
            .map(cat => ({
              ...cat,
              modifier_items: (cat.modifier_items || [])
                .filter(i => i.is_visible)
                .sort((a, b) => a.position - b.position)
            }));
          setCategories(productCats);
        }
      } catch (err) {
        console.error("Error cargando modificadores:", err);
      } finally {
        setLoading(false);
      }
    };
    loadModifiers();
  }, [product]);

  const updateModifierQty = (catId, itemId, delta, maxQty = null) => {
    setSelectedModifiers(prev => {
      const cat = categories.find(c => c.id === catId);
      if (!cat) return prev;

      const catSelection = prev[catId] || {};
      const currentQty = catSelection[itemId] || 0;
      let newQty = currentQty + delta;
      if (newQty < 0) newQty = 0;
      
      const newCatSelection = { ...catSelection };

      if (cat.selection_type === 'single') {
        if (delta > 0) {
          Object.keys(newCatSelection).forEach(k => delete newCatSelection[k]);
          newCatSelection[itemId] = 1;
        } else {
          delete newCatSelection[itemId];
        }
      } else {
        if (maxQty !== null && newQty > maxQty) newQty = maxQty;
        
        const totalSelected = Object.values(catSelection).reduce((sum, qty) => sum + qty, 0);
        const newTotalSelected = totalSelected - currentQty + newQty;
        
        if (delta > 0 && newTotalSelected > (cat.max_selection || 1)) {
          return prev;
        }

        if (newQty === 0) {
          delete newCatSelection[itemId];
        } else {
          newCatSelection[itemId] = newQty;
        }
      }
      
      return { ...prev, [catId]: newCatSelection };
    });
  };

  const handleOldVariantChange = (variantName, option) => {
    setSelectedOldVariants(prev => ({ ...prev, [variantName]: option }));
  };

  const totalPrice = useMemo(() => {
    let total = Number(product.price) || 0;
    
    // Add relational modifiers price
    Object.entries(selectedModifiers).forEach(([catId, itemQtys]) => {
      const cat = categories.find(c => c.id === catId);
      if (cat) {
        Object.entries(itemQtys).forEach(([itemId, qty]) => {
          const item = cat.modifier_items.find(i => i.id === itemId);
          if (item) total += (Number(item.price) || 0) * qty;
        });
      }
    });

    // Add old variants price
    Object.values(selectedOldVariants).forEach(option => {
      if (option && option.price) total += Number(option.price);
    });

    return total;
  }, [product, selectedModifiers, categories, selectedOldVariants]);

  const isValid = useMemo(() => {
    return categories.every(cat => {
      const catSelection = selectedModifiers[cat.id] || {};
      const totalSelected = Object.values(catSelection).reduce((sum, qty) => sum + qty, 0);

      if (cat.selection_type === 'single') {
        if (cat.is_required) return totalSelected === 1;
        return totalSelected <= 1;
      } else {
        const min = cat.min_selection !== undefined ? cat.min_selection : 1;
        const max = cat.max_selection !== undefined ? cat.max_selection : 1;
        
        if (cat.is_required) {
          return totalSelected >= min && totalSelected <= max;
        } else {
          return totalSelected === 0 || (totalSelected >= min && totalSelected <= max);
        }
      }
    });
  }, [categories, selectedModifiers]);

  const handleAdd = () => {
    let finalNotes = '';
    const chosenMods = [];
    
    // Gather relational modifiers
    Object.entries(selectedModifiers).forEach(([catId, itemQtys]) => {
      const cat = categories.find(c => c.id === catId);
      if (cat) {
        Object.entries(itemQtys).forEach(([itemId, qty]) => {
          const item = cat.modifier_items.find(i => i.id === itemId);
          if (item && qty > 0) {
            chosenMods.push({ ...item, qty });
            const qtyText = qty > 1 ? `${qty}x ` : '';
            const itemTotal = (Number(item.price) || 0) * qty;
            finalNotes += `+ ${qtyText}${item.name}${itemTotal > 0 ? ` ($${itemTotal.toFixed(2)})` : ''}\n`;
          }
        });
      }
    });

    // Gather old variants into chosenMods too
    Object.entries(selectedOldVariants).forEach(([vName, option]) => {
      if (option && option.name) {
        chosenMods.push({
           id: `var-${vName.replace(/\s+/g, '-')}`,
           name: `${vName}: ${option.name}`,
           price: Number(option.price) || 0,
           qty: 1
        });
      }
    });

    onAdd({
      ...product,
      price: totalPrice,
      notes: notes.trim(),
      modifiers: chosenMods
    });
  };

  if (!product) return null;

  return (
    <div className="modifier-modal-overlay" onClick={onClose}>
      <div className="modifier-modal" onClick={e => e.stopPropagation()}>
        <div className="modifier-modal__header">
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <h2 className="modifier-modal__title">{product.name}</h2>
            <span style={{ color: '#6b7280', fontSize: '14px' }}>
              {Number(product.price) > 0 
                ? `MXN $${Number(product.price).toFixed(2)}` 
                : (oldVariants.length > 0 
                    ? `Variantes (Desde MXN $${Number(oldVariants[0]?.options?.[0]?.price || 0).toFixed(2)})`
                    : 'MXN $0.00'
                  )
              }
            </span>
          </div>
          <button className="modifier-modal__close" onClick={onClose}><X size={20} /></button>
        </div>

        <div className="modifier-modal__body" style={{ padding: 0 }}>
          {loading ? (
            <div style={{ padding: '20px', textAlign: 'center', color: '#6b7280' }}>Cargando opciones...</div>
          ) : (
            <>
              {/* Old variants FIRST */}
              {oldVariants.length > 0 && oldVariants.map((variantGroup, idx) => (
                <div key={idx} className="modifier-modal__group" style={{ padding: '16px', borderBottom: '1px solid #e5e7eb' }}>
                  <label className="modifier-modal__group-title">{variantGroup.name || 'Selecciona una opción'}</label>
                  <div className="modifier-modal__options">
                    {(variantGroup.options || []).map((opt, i) => (
                      <label key={i} className="modifier-modal__option">
                        <input 
                          type="radio" 
                          name={`variant-${idx}`}
                          checked={selectedOldVariants[variantGroup.name]?.name === opt.name}
                          onChange={() => handleOldVariantChange(variantGroup.name, opt)}
                        />
                        <span className="modifier-modal__option-label">
                          {opt.name} {opt.price ? `(+MXN $${opt.price})` : ''}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}

              {/* Modifiers SECOND */}
              {categories.map(cat => (
                <div key={cat.id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                  <div style={{ padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <h3 style={{ margin: '0 0 4px 0', fontSize: '15px', color: '#111827' }}>{cat.name}</h3>
                      <span style={{ fontSize: '13px', color: '#6b7280' }}>
                        {cat.selection_type === 'single' ? 'Selecciona 1 opción' : 'Puedes seleccionar varias opciones'}
                      </span>
                    </div>
                    {cat.is_required ? (
                      <span style={{ fontSize: '11px', fontWeight: 600, color: '#b91c1c', background: '#fee2e2', padding: '2px 8px', borderRadius: '12px' }}>Obligatorio</span>
                    ) : (
                      <span style={{ fontSize: '12px', color: '#9ca3af', fontWeight: 500 }}>Opcional</span>
                    )}
                  </div>
                  <div style={{ padding: '0 16px 16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {cat.modifier_items.map(item => {
                      const qty = (selectedModifiers[cat.id] || {})[item.id] || 0;
                      const isSelected = qty > 0;
                      
                      return (
                        <div key={item.id} className="modifier-modal__option" style={{ borderColor: isSelected ? '#4f46e5' : '#e5e7eb', backgroundColor: isSelected ? '#eef2ff' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1 }}>
                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                              <span style={{ fontSize: '14px', color: '#111827', fontWeight: isSelected ? 600 : 400 }}>{item.name}</span>
                              {Number(item.price) > 0 && (
                                <span style={{ fontSize: '13px', color: '#4f46e5', fontWeight: 500 }}>+${Number(item.price).toFixed(2)}</span>
                              )}
                            </div>
                          </div>
                          
                            {cat.selection_type === 'single' ? (
                              <button 
                                onClick={(e) => { 
                                  e.stopPropagation(); 
                                  if (isSelected) {
                                    updateModifierQty(cat.id, item.id, -1);
                                  } else {
                                    updateModifierQty(cat.id, item.id, 1);
                                  }
                                }}
                                style={{ width: '100%', padding: '6px 12px', background: isSelected ? '#4f46e5' : '#f3f4f6', color: isSelected ? '#fff' : '#4b5563', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 600, fontSize: '14px' }}
                              >
                                {isSelected ? 'Seleccionado' : 'Seleccionar'}
                              </button>
                            ) : (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'white', padding: '4px', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
                                <button 
                                  onClick={(e) => { e.stopPropagation(); updateModifierQty(cat.id, item.id, -1); }}
                                  style={{ width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f3f4f6', border: 'none', borderRadius: '6px', cursor: 'pointer', color: '#4b5563', fontSize: '18px' }}
                                >
                                  -
                                </button>
                                <span style={{ minWidth: '16px', textAlign: 'center', fontSize: '14px', fontWeight: 600, color: '#111827' }}>{qty}</span>
                                <button 
                                  onClick={(e) => { e.stopPropagation(); updateModifierQty(cat.id, item.id, 1, item.max_qty || 1); }}
                                  style={{ width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#eef2ff', border: 'none', borderRadius: '6px', cursor: 'pointer', color: '#4f46e5', fontSize: '18px', opacity: (qty >= (item.max_qty || 1) || Object.values(selectedModifiers[cat.id] || {}).reduce((a,b)=>a+b,0) >= (cat.max_selection || 1)) ? 0.5 : 1 }}
                                  disabled={qty >= (item.max_qty || 1) || Object.values(selectedModifiers[cat.id] || {}).reduce((a,b)=>a+b,0) >= (cat.max_selection || 1)}
                                >
                                  +
                                </button>
                              </div>
                            )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="modifier-modal__group" style={{ padding: '16px' }}>
                <label className="modifier-modal__group-title" style={{ marginBottom: '8px', display: 'block' }}>Comentarios adicionales</label>
                <textarea
                  className="modifier-modal__notes-input"
                  placeholder="Ej. Sin cebolla, aderezo aparte..."
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                />
              </div>
            </>
          )}
        </div>

        <div className="modifier-modal__footer">
          <button 
            className="modifier-modal__add-btn" 
            onClick={handleAdd}
            disabled={!isValid || loading}
            style={{ opacity: (!isValid || loading) ? 0.5 : 1, cursor: (!isValid || loading) ? 'not-allowed' : 'pointer' }}
          >
            {isValid ? `Agregar MXN ${(totalPrice || 0).toFixed(2)}` : 'Completa opciones requeridas'}
          </button>
        </div>
      </div>
    </div>
  );
}
