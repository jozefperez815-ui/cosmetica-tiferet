/**
 * ========================================================
 * ProductDrawer — Panel lateral para crear/editar productos
 * ========================================================
 */

import { useState, useEffect, useRef } from 'react';
import { X, ImagePlus, Trash2, Plus, GripVertical, Edit2, ChevronDown, ChevronUp } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import db from '../../services/database';
import ModifiersDrawer from '../ModifiersDrawer/ModifiersDrawer';
import './ProductDrawer.css';

const CONFIG_TABS = [
  { key: 'available', label: 'Disponible' },
  { key: 'discount', label: 'Descuento' },
];

export default function ProductDrawer({
  isOpen,
  onClose,
  product,       // null = create, object = edit
  categoryId,
  onSaved,
  onDeleted,
}) {
  const { user } = useAuth();
  const fileInputRef = useRef(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [configTab, setConfigTab] = useState('available');
  const [isModifiersOpen, setIsModifiersOpen] = useState(false);
  const [associatedModifiers, setAssociatedModifiers] = useState([]);
  const [pendingAssociatedModifierIds, setPendingAssociatedModifierIds] = useState([]);

  useEffect(() => {
    if (product?.id && !isModifiersOpen && isOpen) {
      loadAssociatedModifiers();
    }
  }, [product?.id, isModifiersOpen, isOpen]);

  const loadAssociatedModifiers = async () => {
    try {
      const associatedIds = await db.modifiers.getProductCategories(product.id);
      if (!associatedIds || associatedIds.length === 0) {
        setAssociatedModifiers([]);
        return;
      }
      const allCategories = await db.modifiers.getCategories();
      const filtered = allCategories.filter(c => associatedIds.includes(c.id));
      setAssociatedModifiers(filtered);
    } catch (e) {
      console.error(e);
    }
  };

  // Form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [imagePreview, setImagePreview] = useState(null);
  const [imageFile, setImageFile] = useState(null); // base64 string if new image
  const [available, setAvailable] = useState(true);
  const [discountPercent, setDiscountPercent] = useState('');
  const [cost, setCost] = useState('');
  const [sku, setSku] = useState('');

  // Variants state
  const [priceType, setPriceType] = useState('simple');
  const [variantsTitle, setVariantsTitle] = useState('');
  const [variantsList, setVariantsList] = useState([]);
  const [expandedVariants, setExpandedVariants] = useState({});

  const toggleVariantExpand = (index) => {
    setExpandedVariants(prev => ({ ...prev, [index]: !prev[index] }));
  };

  // Reset form when opening
  useEffect(() => {
    if (isOpen) {
      if (product) {
        // Edit mode: pre-fill
        setName(product.name || '');
        setDescription(product.description || '');
        setPrice(product.price != null ? String(product.price) : '');
        setImagePreview(product.image || null);
        setImageFile(null);
        setAvailable(product.available !== false && product.available !== 0);
        setDiscountPercent(product.discount_percent ? String(product.discount_percent) : '');
        setCost(product.cost != null ? String(product.cost) : '');
        setSku(product.sku || '');
        
        let parsedVariants = product.variants;
        if (typeof parsedVariants === 'string') {
          try { parsedVariants = JSON.parse(parsedVariants); } catch(e){}
        }

        if (parsedVariants && parsedVariants.options && parsedVariants.options.length > 0) {
          setPriceType('variants');
          setVariantsTitle(parsedVariants.title || '');
          setVariantsList(parsedVariants.options);
        } else {
          setPriceType('simple');
          setVariantsTitle('');
          setVariantsList([]);
        }
      } else {
        // Create mode: empty
        setName('');
        setDescription('');
        setPrice('');
        setImagePreview(null);
        setImageFile(null);
        setAvailable(true);
        setDiscountPercent('');
        setCost('');
        setSku('');
        setPriceType('simple');
        setVariantsTitle('');
        setVariantsList([]);
        setAssociatedModifiers([]);
        setPendingAssociatedModifierIds([]);
      }
      setConfigTab('available');
      setSaving(false);
      setDeleting(false);
    }
  }, [isOpen, product]);

  // Prevent body scroll when drawer is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      setImagePreview(ev.target.result);
      setImageFile(ev.target.result); // base64
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = (e) => {
    e.stopPropagation();
    setImagePreview(null);
    setImageFile('__remove__');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);

    try {
      let finalPrice = parseFloat(price) || 0;
      let finalVariants = null;

      if (priceType === 'variants' && variantsList.length > 0) {
        finalPrice = 0; // O el mínimo: Math.min(...variantsList.map(v => v.price))
        finalVariants = {
          title: variantsTitle.trim(),
          options: variantsList.map(v => ({
            id: v.id || Date.now().toString() + Math.random().toString(36).substr(2, 5),
            name: v.name.trim(),
            price: parseFloat(v.price) || 0
          }))
        };
      }

      const data = {
        name: name.trim(),
        description: description.trim() || null,
        price: finalPrice,
        variants: finalVariants,
        available,
        discount_percent: parseFloat(discountPercent) || 0,
        cost: cost ? parseFloat(cost) : null,
        sku: sku.trim() || null,
        user_id: user?.id || null, // <- Añadir user_id
      };

      let savedProduct;

      if (product) {
        // Edit
        savedProduct = await db.products.update(product.id, data);

        // Handle image
        if (imageFile === '__remove__') {
          await db.products.deleteImage(product.id);
        } else if (imageFile) {
          await db.products.uploadImage(product.id, imageFile);
        }
      } else {
        // Create
        data.category_id = categoryId;
        savedProduct = await db.products.create(data);

        // Upload image if selected
        if (imageFile && imageFile !== '__remove__') {
          await db.products.uploadImage(savedProduct.id, imageFile);
        }

        // Save pending associations
        if (pendingAssociatedModifierIds && pendingAssociatedModifierIds.length > 0) {
          for (const catId of pendingAssociatedModifierIds) {
            await db.modifiers.associateCategory(savedProduct.id, catId);
          }
        }
      }

      onSaved?.();
      onClose();
    } catch (err) {
      console.error('Error guardando producto:', err);
      alert('Error al guardar el producto');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!product) return;
    if (!confirm('¿Eliminar este producto? Esta acción no se puede deshacer.')) return;

    setDeleting(true);
    try {
      await db.products.delete(product.id);
      onDeleted?.();
      onClose();
    } catch (err) {
      console.error('Error eliminando producto:', err);
      alert('Error al eliminar el producto');
    } finally {
      setDeleting(false);
    }
  };

  const isEditing = !!product;

  return (
    <>
      {/* Overlay */}
      <div
        className={`product-drawer-overlay ${isOpen ? 'product-drawer-overlay--visible' : ''}`}
        onClick={onClose}
      />

      {/* Drawer */}
      <div className={`product-drawer ${isOpen ? 'product-drawer--open' : ''}`}>
        {/* Header */}
        <div className="product-drawer__header">
          <h2 className="product-drawer__title">
            {isEditing ? 'Editar producto' : 'Nuevo producto'}
          </h2>
          <button className="product-drawer__close-btn" onClick={onClose}>
            <X size={22} />
          </button>
        </div>

        {/* Body */}
        <div className="product-drawer__body">
          <div className="product-drawer__top-row">
            {/* Image */}
            <div className="product-drawer__image-section">
            <span className="product-drawer__image-label">Foto del producto</span>
            <div
              className={`product-drawer__image-drop ${imagePreview ? 'product-drawer__image-drop--has-image' : ''}`}
              onClick={() => fileInputRef.current?.click()}
            >
              {imagePreview ? (
                <>
                  <img src={imagePreview} alt="Preview" className="product-drawer__image-preview" />
                  <button
                    className="product-drawer__image-remove"
                    onClick={handleRemoveImage}
                    title="Eliminar imagen"
                  >
                    <Trash2 size={16} />
                  </button>
                </>
              ) : (
                <>
                  <ImagePlus size={32} className="product-drawer__image-icon" />
                  <span className="product-drawer__image-text">Haz clic para subir una imagen</span>
                  <span className="product-drawer__image-hint">PNG, JPG, WebP hasta 5MB</span>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          </div>

          <div className="product-drawer__fields-col">
            {/* Name */}
            <div className="product-drawer__field">
            <label className="product-drawer__label">Nombre del producto</label>
            <input
              type="text"
              className="product-drawer__input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Roll de salmón"
              maxLength={100}
            />
            <span className="product-drawer__char-count">{name.length}/100</span>
          </div>

          {/* Description */}
          <div className="product-drawer__field">
            <label className="product-drawer__label">Descripción</label>
            <textarea
              className="product-drawer__textarea"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe el producto..."
              maxLength={500}
            />
            <span className="product-drawer__char-count">{description.length}/500</span>
          </div>
          </div>
          </div>

          {/* Price & Variants */}
          <div className="product-drawer__price-section">
            <div className="product-drawer__price-header">
              <span className="product-drawer__label">Precio(s)</span>
              
              <div className="product-drawer__price-toggle">
                <button 
                  className={`product-drawer__toggle-btn ${priceType === 'simple' ? 'active' : ''}`}
                  onClick={() => setPriceType('simple')}
                >
                  Simple
                </button>
                <button 
                  className={`product-drawer__toggle-btn ${priceType === 'variants' ? 'active' : ''}`}
                  onClick={() => setPriceType('variants')}
                >
                  Variantes {variantsList.length > 0 ? <span className="product-drawer__variants-badge">{variantsList.length}</span> : ''}
                </button>
              </div>
            </div>

            {priceType === 'simple' ? (
              <div className="product-drawer__price-input-wrapper">
                <span className="product-drawer__price-prefix">MXN $</span>
                <input
                  type="number"
                  className="product-drawer__price-input"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="0.00"
                  min="0"
                  step="0.01"
                />
              </div>
            ) : (
              <div className="product-drawer__variants-section">
                <div className="product-drawer__field">
                  <span className="product-drawer__variants-hint">Decir a mis clientes</span>
                  <input 
                    type="text" 
                    className="product-drawer__input" 
                    placeholder="ELIGE EL SABOR DE..." 
                    value={variantsTitle}
                    onChange={(e) => setVariantsTitle(e.target.value)}
                  />
                </div>

                <div className="product-drawer__variants-list">
                  {variantsList.map((variant, index) => {
                    const isExpanded = !!expandedVariants[index];
                    return (
                    <div key={variant.id || index} className="product-drawer__variant-item">
                      <div className="product-drawer__variant-row" style={{ zIndex: 2, position: 'relative' }}>
                        <div className="product-drawer__variant-drag">
                          <GripVertical size={16} />
                        </div>
                        <input 
                          className="product-drawer__input product-drawer__variant-name" 
                          placeholder="Nombre de opción" 
                          value={variant.name}
                          onChange={(e) => {
                            const newList = [...variantsList];
                            newList[index].name = e.target.value;
                            setVariantsList(newList);
                          }}
                        />
                        <div className="product-drawer__variant-price-wrap">
                          <span className="product-drawer__variant-price-prefix">MXN</span>
                          <input 
                            type="number" 
                            className="product-drawer__input product-drawer__variant-price" 
                            placeholder="0.00" 
                            value={variant.price}
                            step="0.01"
                            min="0"
                            onChange={(e) => {
                              const newList = [...variantsList];
                              newList[index].price = e.target.value;
                              setVariantsList(newList);
                            }}
                          />
                        </div>
                        <button 
                          className="product-drawer__variant-action-btn"
                          onClick={() => toggleVariantExpand(index)}
                        >
                          {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                        </button>
                        <button 
                          className="product-drawer__variant-action-btn"
                          onClick={() => {
                            setVariantsList(variantsList.filter((_, i) => i !== index));
                          }}
                        >
                          <X size={16} />
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="product-drawer__variant-expanded">
                          <button
                            className={`product-drawer__variant-status-btn ${variant.is_available === false ? 'agotado' : 'disponible'}`}
                            onClick={() => {
                              const newList = [...variantsList];
                              newList[index].is_available = variant.is_available === false ? true : false;
                              setVariantsList(newList);
                            }}
                          >
                            {variant.is_available === false ? 'Agotado' : 'Disponible'}
                            <ChevronDown size={14} style={{ marginLeft: 6 }} />
                          </button>
                        </div>
                      )}
                    </div>
                  )})}
                </div>

                <button 
                  className="product-drawer__add-variant-btn"
                  onClick={() => {
                    setVariantsList([...variantsList, { id: Date.now().toString(), name: '', price: '' }]);
                  }}
                >
                  <Plus size={16} /> Agregar variante
                </button>
              </div>
            )}
          </div>

          {/* Config Tabs */}
          <div className="product-drawer__config">
            <span className="product-drawer__label">Configuración</span>
            <div className="product-drawer__config-tabs">
              {CONFIG_TABS.map((tab) => (
                <button
                  key={tab.key}
                  className={`product-drawer__config-tab ${configTab === tab.key ? 'product-drawer__config-tab--active' : ''}`}
                  onClick={() => setConfigTab(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="product-drawer__config-content">
              {configTab === 'available' && (
                <div className="product-drawer__toggle-row">
                  <span className="product-drawer__toggle-label">Producto disponible</span>
                  <label className="product-drawer__toggle">
                    <input
                      type="checkbox"
                      checked={available}
                      onChange={(e) => setAvailable(e.target.checked)}
                    />
                    <span className="product-drawer__toggle-slider" />
                  </label>
                </div>
              )}

              {configTab === 'discount' && (
                <div className="product-drawer__field">
                  <label className="product-drawer__label">Descuento (%)</label>
                  <input
                    type="number"
                    className="product-drawer__input"
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(e.target.value)}
                    placeholder="0"
                    min="0"
                    max="100"
                    step="1"
                  />
                </div>
              )}

            </div>
          </div>

          {/* Modifiers (Visual Placeholder) */}
          <div className="product-drawer__modifiers">
            <div className="product-drawer__modifiers-header">
              <div className="product-drawer__modifiers-text">
                <span className="product-drawer__label">Agregar modificadores</span>
                <span className="product-drawer__modifiers-hint">Ingredientes, sabores, cubiertos...</span>
              </div>
              <button type="button"
                className="product-drawer__add-modifier-btn"
                onClick={(e) => { e.preventDefault(); setIsModifiersOpen(true); }}
              >
                <Plus size={16} />
              </button>
            </div>
            
            {associatedModifiers.length > 0 && (
              <div className="product-drawer__associated-modifiers-list" style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {associatedModifiers.map(mod => (
                  <div key={mod.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f4f4f5', padding: '8px 12px', borderRadius: '6px', fontSize: '0.85rem' }}>
                    <span style={{ fontWeight: 500 }}>{mod.name}</span>
                    <span style={{ color: '#6b7280', fontSize: '0.8rem' }}>{mod.modifier_items?.length || 0} opciones</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="product-drawer__footer">
          {isEditing && (
            <button
              className="product-drawer__delete-btn"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? 'Eliminando...' : 'Eliminar'}
            </button>
          )}
          <button
            className="product-drawer__save-btn"
            onClick={handleSave}
            disabled={saving || !name.trim()}
          >
            {saving ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Crear producto'}
          </button>
        </div>
      </div>

      <ModifiersDrawer 
        isOpen={isModifiersOpen} 
        onClose={() => setIsModifiersOpen(false)}
        productId={product?.id}
        onAssociationsChange={(ids, objs) => {
          if (!product?.id) {
            setPendingAssociatedModifierIds(ids);
            setAssociatedModifiers(objs);
          }
        }}
      />
    </>
  );
}
