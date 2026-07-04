/**
 * ========================================================
 * OrderEditor - Editor completo de pedidos
 * ========================================================
 * 
 * Layout 3 paneles como GastroNode:
 * - Izquierda: Categorías del menú
 * - Centro: Grid de productos
 * - Derecha: Panel con datos del pedido, items, totales
 * ========================================================
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Search,
  X,
  User,
  Phone,
  MapPin,
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  Clock,
  Package,
  DollarSign,
  Check,
  XCircle,
  ChefHat,
  Info,
  ChevronDown,
  Printer,
  StickyNote,
  Edit2
} from 'lucide-react';
import AddressEditor from './AddressEditor';
import { getDeliveryPriceForLocation } from '../../utils/geoUtils';
import ProductModifierModal from './ProductModifierModal';
import PaymentModal from './PaymentModal';
import OrderSettingsModal from './OrderSettingsModal';
import './OrderEditor.css';

const parseAddressString = (fullString) => {
  if (!fullString || typeof fullString !== 'string') return { street: '', city: '', state: '', zip: '', colonia: '' };
  if (!fullString.includes(',')) return { street: fullString, city: '', state: '', zip: '', colonia: '' };
  
  const parts = fullString.split(',').map(s => s.trim());
  const parsed = { street: fullString, city: '', state: '', zip: '', colonia: '' };
  
  if (parts.length >= 3) {
    const last = parts[parts.length - 1].toLowerCase();
    let offset = 1;
    if (last === 'méxico' || last === 'mexico') offset = 2;
    
    const possibleZip = parts[parts.length - offset];
    if (possibleZip && /^\d{4,5}$/.test(possibleZip)) {
      parsed.zip = possibleZip;
      offset++;
    }
    
    parsed.state = parts[parts.length - offset] || '';
    offset++;
    parsed.city = parts[parts.length - offset] || '';
    offset++;
    
    const remaining = parts.slice(0, parts.length - offset + 1);
    if (remaining.length > 1) {
      parsed.colonia = remaining[remaining.length - 1];
      parsed.street = remaining.slice(0, remaining.length - 1).join(', ');
    } else if (remaining.length === 1) {
      parsed.street = remaining[0];
    }
  }
  return parsed;
};

const fillAddressData = (addrObj) => {
  let parsed = { street: addrObj.customer_address_street || addrObj.full, city: '', state: '', zip: '', colonia: '' };
  if (!addrObj.customer_address_street && addrObj.full) {
    parsed = parseAddressString(addrObj.full);
  }
  return {
    customer_address: addrObj.full,
    customer_address_street: parsed.street,
    customer_address_ext_num: addrObj.customer_address_ext_num || '',
    customer_address_int_num: addrObj.customer_address_int_num || '',
    customer_address_colonia: addrObj.customer_address_colonia || parsed.colonia,
    customer_address_city: addrObj.customer_address_city || parsed.city,
    customer_address_state: addrObj.customer_address_state || parsed.state,
    customer_address_zip: addrObj.customer_address_zip || parsed.zip,
    customer_address_notes: addrObj.customer_address_notes || '',
    customer_address_landmarks: addrObj.customer_address_landmarks || '',
    customer_address_lat: addrObj.customer_address_lat || null,
    customer_address_lng: addrObj.customer_address_lng || null
  };
};

import db from '../../services/database';
import { useSettings } from '../../contexts/SettingsContext';

export default function OrderEditor({ order, onSave, onCancel, onDelete, onPrint }) {
  const [categories, setCategories] = useState([]);
  const [activeCat, setActiveCat] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [items, setItems] = useState([]); // { id, name, price, quantity }
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [showNotes, setShowNotes] = useState(false);
  // Default payment method for 'Aceptar' without paying
  const [paymentMethod, setPaymentMethod] = useState('efectivo');
  const [isSaving, setIsSaving] = useState(false);
  
  // Datos de entrega
  const [addressData, setAddressData] = useState(null);
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [tip, setTip] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [discountCode, setDiscountCode] = useState(null);
  const [deliveryZones, setDeliveryZones] = useState([]);
  const [showAddressEditor, setShowAddressEditor] = useState(false);

  const [allCustomers, setAllCustomers] = useState([]);
  const [showCustomerSuggestion, setShowCustomerSuggestion] = useState(false);
  const [showNameDropdown, setShowNameDropdown] = useState(false);
  const [showAddressDropdown, setShowAddressDropdown] = useState(false);

  const [loading, setLoading] = useState(true);

  // Modifier modal states
  const [showModifierModal, setShowModifierModal] = useState(false);
  const [selectedProductForModifier, setSelectedProductForModifier] = useState(null);

  // Manual item state
  const [showManualItemModal, setShowManualItemModal] = useState(false);
  const [manualItemDesc, setManualItemDesc] = useState('');
  const [manualItemPrice, setManualItemPrice] = useState('');

  // Payment modal state
  const [showPaymentModal, setShowPaymentModal] = useState(false);

  // Order settings state
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [orderType, setOrderType] = useState(order?.type || 'mostrador');
  const [scheduledAt, setScheduledAt] = useState(order?.scheduled_at || null);
  const [deliveryPerson, setDeliveryPerson] = useState(order?.delivery_person || null);

  // Settings from context
  const { settings } = useSettings();

  // Load delivery zones from settings context
  useEffect(() => {
    if (settings?.delivery_zones) {
      try {
        setDeliveryZones(JSON.parse(settings.delivery_zones));
      } catch (e) {
        console.error('Error parseando zonas de entrega:', e);
      }
    }
  }, [settings]);

  // Load categories and customers via Supabase adapter
  useEffect(() => {
    const loadData = async () => {
      try {
        const [catData, custData] = await Promise.all([
          db.categories.getAll(),
          db.customers.getAll()
        ]);
        
        setCategories(catData || []);
        if (catData && catData.length > 0) setActiveCat(catData[0].id);

        setAllCustomers(custData || []);
      } catch (err) {
        console.error('Error cargando datos iniciales:', err);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  // Initialize from existing order
  useEffect(() => {
    if (order) {
      setCustomerName(order.customer_name || '');
      setCustomerPhone(order.customer_phone || '');
      if (order.items && order.items.length > 0) {
        setItems(order.items.map(i => ({
          id: i.product_id || i.id,
          name: i.product_name || i.name,
          price: i.price,
          quantity: i.quantity || 1,
          notes: i.notes || '',
          modifiers: i.modifiers || [],
          showNote: !!i.notes,
          isDeleted: i.is_deleted || i.isDeleted || false,
        })));
      }
      if (order.type === 'domicilio') {
        const initAddress = {
          customer_address_street: order.customer_address_street || '',
          customer_address_ext_num: order.customer_address_ext_num || '',
          customer_address_int_num: order.customer_address_int_num || '',
          customer_address_colonia: order.customer_address_colonia || '',
          customer_address_city: order.customer_address_city || '',
          customer_address_state: order.customer_address_state || '',
          customer_address_zip: order.customer_address_zip || '',
          customer_address_notes: order.customer_address_notes || '',
          customer_address_landmarks: order.customer_address_landmarks || '',
          customer_address_lat: order.customer_address_lat || null,
          customer_address_lng: order.customer_address_lng || null,
          customer_address: order.customer_address || ''
        };
        setAddressData(initAddress);
        setDeliveryFee(order.delivery_fee || 0);
      }
      if (order.notes) {
        setOrderNotes(order.notes);
        setShowNotes(true);
      }
      if (order.payment_method) {
        setPaymentMethod(order.payment_method);
      }
      if (order.tip) setTip(Number(order.tip) || 0);
      if (order.discount) setDiscount(Number(order.discount) || 0);
      if (order.discount_code) setDiscountCode(order.discount_code);

      setOrderType(order.type || 'mostrador');
      setScheduledAt(order.scheduled_at || null);
      setDeliveryPerson(order.delivery_person || null);
    }
  }, [order]);

  // Get products for active category
  const activeCategory = useMemo(() =>
    categories.find(c => c.id === activeCat),
    [categories, activeCat]
  );

  // All products flattened for search
  const allProducts = useMemo(() =>
    categories.flatMap(c => (c.products || []).map(p => ({ ...p, categoryName: c.name }))),
    [categories]
  );

  // Filtered products
  const displayProducts = useMemo(() => {
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      return allProducts.filter(p =>
        p.name.toLowerCase().includes(term) ||
        (p.categoryName || '').toLowerCase().includes(term)
      );
    }
    return activeCategory?.products || [];
  }, [searchTerm, activeCategory, allProducts]);

  // Autocomplete customer matching
  const matchedCustomer = useMemo(() => {
    if (!customerPhone || customerPhone.length < 5) return null;
    return allCustomers.find(c => c.phone.includes(customerPhone) || (c.name && c.name.toLowerCase().includes(customerPhone.toLowerCase())));
  }, [customerPhone, allCustomers]);

  const getCalculatedSegment = (points = 0) => {
    const tFrecuente = Number(settings.loyalty_tier_frecuente) || 50;
    const tTop = Number(settings.loyalty_tier_top) || 100;
    const tElite = Number(settings.loyalty_tier_elite) || 200;

    if (points >= tElite) return { name: 'Comprador Élite', color: '#eab308' }; // Gold
    if (points >= tTop) return { name: 'Comprador Top', color: '#a855f7' }; // Purple
    if (points >= tFrecuente) return { name: 'Comprador Frecuente', color: '#3b82f6' }; // Blue
    if (points > 0) return { name: 'Comprador', color: '#3b82f6' };
    return null;
  };

  const availableNames = useMemo(() => {
    if (!matchedCustomer?.name) return [];
    return matchedCustomer.name.split(/,|\//).map(n => n.trim()).filter(Boolean);
  }, [matchedCustomer]);

  const availableAddresses = useMemo(() => {
    if (!matchedCustomer?.address) return [];
    try {
      const parsed = JSON.parse(matchedCustomer.address);
      if (Array.isArray(parsed)) return parsed;
    } catch(e) {
      // Fallback
      return matchedCustomer.address.split('|').map(a => ({ full: a.trim() })).filter(a => a.full);
    }
    return [];
  }, [matchedCustomer]);

  // Add product to order
  const addProduct = useCallback(async (product) => {
    let hasModifiers = false;
    try {
      const catIds = await db.modifiers.getProductCategories(product.id);
      if (catIds && catIds.length > 0) hasModifiers = true;
    } catch (e) {
      console.error(e);
    }

    let hasVariants = false;
    try {
      if (product.variants) {
        const parsed = typeof product.variants === 'string' ? JSON.parse(product.variants) : product.variants;
        if (parsed) {
          if (Array.isArray(parsed) && parsed.length > 0) hasVariants = true;
          else if (typeof parsed === 'object' && parsed.options && parsed.options.length > 0) hasVariants = true;
        }
      }
    } catch (e) {}

    if (hasVariants || hasModifiers) {
      setSelectedProductForModifier(product);
      setShowModifierModal(true);
      return;
    }

    setItems(prev => {
      const existing = prev.find(i => !i.isDeleted && i.name === product.name && !i.notes && (!i.modifiers || i.modifiers.length === 0));
      if (existing) {
        return prev.map(i =>
          (!i.isDeleted && i.name === product.name && !i.notes && (!i.modifiers || i.modifiers.length === 0)) ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, {
        id: product.id,
        name: product.name,
        price: product.price,
        quantity: 1,
        notes: '',
        showNote: false,
      }];
    });
  }, []);

  const handleModifierAdd = useCallback((modifiedProduct) => {
    setItems(prev => {
      const existingIdx = prev.findIndex(i => 
        !i.isDeleted &&
        i.name === modifiedProduct.name && 
        i.notes === modifiedProduct.notes &&
        JSON.stringify(i.modifiers || []) === JSON.stringify(modifiedProduct.modifiers || [])
      );
      if (existingIdx >= 0) {
        const newItems = [...prev];
        newItems[existingIdx].quantity += 1;
        return newItems;
      }
      return [...prev, {
        id: modifiedProduct.id,
        name: modifiedProduct.name,
        price: modifiedProduct.price,
        quantity: 1,
        notes: modifiedProduct.notes || '',
        modifiers: modifiedProduct.modifiers || [],
        showNote: !!modifiedProduct.notes,
      }];
    });
    setShowModifierModal(false);
    setSelectedProductForModifier(null);
  }, []);

  // Update item quantity
  const updateQty = useCallback((idx, delta) => {
    setItems(prev => {
      return prev
        .map((i, index) => index === idx ? { ...i, quantity: i.quantity + delta } : i)
        .filter(i => i.quantity > 0);
    });
  }, []);

  // Toggle item note visibility
  const toggleItemNote = useCallback((idx) => {
    setItems(prev => prev.map((i, index) => index === idx ? { ...i, showNote: !i.showNote } : i));
  }, []);

  // Update item note content
  const updateItemNote = useCallback((idx, text) => {
    setItems(prev => prev.map((i, index) => index === idx ? { ...i, notes: text } : i));
  }, []);

  // Remove item
  const removeItem = useCallback((idx) => {
    setItems(prev => prev.map((i, index) => index === idx ? { ...i, isDeleted: true } : i));
  }, []);

  // Add manual item
  const handleAddManualItem = (e) => {
    e.preventDefault();
    if (!manualItemDesc.trim()) return;
    const price = parseFloat(manualItemPrice) || 0;
    
    setItems(prev => {
      const existingIdx = prev.findIndex(i => i.name === manualItemDesc.trim() && i.price === price && !i.isDeleted);
      if (existingIdx >= 0) {
        const newItems = [...prev];
        newItems[existingIdx].quantity += 1;
        return newItems;
      }
      return [...prev, { name: manualItemDesc.trim(), price, quantity: 1, showNote: false, isDeleted: false }];
    });
    
    setShowManualItemModal(false);
    setManualItemDesc('');
    setManualItemPrice('');
  };

  // Totals
  const subtotal = useMemo(() =>
    items.reduce((sum, i) => sum + (i.isDeleted ? 0 : (i.price * i.quantity)), 0),
    [items]
  );

  const totalItems = useMemo(() =>
    items.reduce((sum, i) => sum + (i.isDeleted ? 0 : i.quantity), 0),
    [items]
  );

  // Save handler
  const handleSave = async (paymentDetails = null) => {
    if (isSaving) return;
    setIsSaving(true);
    const finalData = {
      customer_name: customerName || null,
      customer_phone: customerPhone || null,
      total: subtotal + deliveryFee + tip - discount,
      tip: tip,
      discount: discount,
      discount_code: discountCode,
      notes: orderNotes || null,
      type: orderType,
      scheduled_at: scheduledAt,
      delivery_person: deliveryPerson,
      payment_method: paymentMethod, // default si no se paga ahora
      items: items.map(i => ({
        product_name: i.name,
        quantity: i.quantity,
        price: i.price,
        notes: i.notes || null,
        modifiers: i.modifiers || [],
        isDeleted: i.isDeleted || false,
      })),
    };

    if (paymentDetails && typeof paymentDetails === 'object') {
      finalData.payment_status = paymentDetails.payment_status || 'paid';
      finalData.payment_method = paymentDetails.payment_method;
      finalData.payment_amount = paymentDetails.payment_amount;
      finalData.amount_tendered = paymentDetails.payment_amount;
      finalData.change = paymentDetails.change;
    } else if (paymentDetails === true) {
      finalData.payment_status = 'paid';
    }

    if (orderType === 'domicilio' && addressData) {
      Object.assign(finalData, addressData);
      
      if (!finalData.customer_address && finalData.customer_address_street) {
        const parts = [
          finalData.customer_address_street,
          finalData.customer_address_ext_num ? `#${finalData.customer_address_ext_num}` : null,
          finalData.customer_address_int_num ? `Int. ${finalData.customer_address_int_num}` : null,
        ].filter(Boolean).join(' ');
        const locality = [
          finalData.customer_address_colonia,
          finalData.customer_address_city,
          finalData.customer_address_state,
          finalData.customer_address_zip,
        ].filter(Boolean).join(', ');
        
        finalData.customer_address = [parts, locality].filter(Boolean).join(', ');
      }
      
      finalData.delivery_fee = deliveryFee;
    }

    try {
      await onSave(finalData);
    } finally {
      setIsSaving(false);
    }
  };

  // Cancel handler
  const handleCancel = () => {
    if (items.length === 0) {
      // If no items were added, delete the empty order
      onDelete?.();
    } else {
      onCancel?.();
    }
  };

  const typeLabels = {
    mostrador: 'Mostrador',
    domicilio: 'A domicilio',
    mesas: 'Mesa',
  };

  return (
    <div className="order-editor">
      {/* =================== LEFT: Categories =================== */}
      <div className="oe-categories">
        {categories.map(cat => (
          <button
            key={cat.id}
            className={`oe-categories__item ${activeCat === cat.id ? 'oe-categories__item--active' : ''}`}
            onClick={() => { setActiveCat(cat.id); setSearchTerm(''); }}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* =================== CENTER: Products =================== */}
      <div className="oe-products">
        <div className="oe-products__header" style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <div className="oe-products__search" style={{ flex: 1 }}>
            <Search size={16} />
            <input
              placeholder="Buscar producto..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button onClick={() => setSearchTerm('')} style={{ padding: 2, color: 'var(--text-muted)' }}>
                <X size={14} />
              </button>
            )}
          </div>
          <button 
            onClick={() => setShowManualItemModal(true)}
            className="oe-btn" 
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 12px', background: '#3b82f6', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 500, whiteSpace: 'nowrap' }}
          >
            <Plus size={16} /> Manual
          </button>
        </div>

        {!searchTerm && activeCategory && (
          <div className="oe-products__title">{activeCategory.name}</div>
        )}
        {searchTerm && (
          <div className="oe-products__title">Resultados para "{searchTerm}"</div>
        )}

        <div className="oe-products__grid">
          {loading ? (
            <div className="oe-products__empty">Cargando productos...</div>
          ) : displayProducts.length === 0 ? (
            <div className="oe-products__empty">No se encontraron productos</div>
          ) : (
            displayProducts.map(product => (
              <button
                key={product.id}
                className="oe-product-card"
                onClick={() => addProduct(product)}
              >
                {product.image && product.image.includes('/') ? (
                  <img
                    className="oe-product-card__img"
                    src={product.image}
                    alt={product.name}
                    loading="lazy"
                    onError={(e) => {
                      e.target.style.display = 'none';
                      e.target.parentElement.innerHTML = '<div class="oe-product-card__placeholder"><span>📦</span></div>';
                    }}
                  />
                ) : (
                  <div className="oe-product-card__placeholder">
                    {product.image ? <span>{product.image}</span> : <Package size={24} />}
                  </div>
                )}
                <div className="oe-product-card__info">
                  <span className="oe-product-card__name">{product.name}</span>
                  <span className="oe-product-card__price">
                    MXN {Number(product.price > 0 ? product.price : (product.variants?.options?.[0]?.price || 0)).toFixed(2)}
                    <Info size={12} style={{ color: 'var(--text-muted)' }} />
                  </span>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* =================== RIGHT: Order Panel =================== */}
      <div className="oe-panel">
        {showPaymentModal ? (
          <PaymentModal
            inline={true}
            total={finalTotal}
            defaultMethod={paymentMethod}
            order={order}
            onClose={() => setShowPaymentModal(false)}
            onSave={async (details) => {
              // Same onSave logic as OrdersPage for the new order/editing order
              // Wait, in OrderEditor, onSave does not exist as a prop!
              // The OrderEditor handles saving when they click "Accept".
              // Let's implement onSave properly:
              setPaymentMethod(details.payment_method);
              
              // Now we need to save the order with these payment details
              try {
                // we call handleSave and pass the details
                await handleSave(details);
              } catch (err) {
                console.error("Error saving payment", err);
              }
              setShowPaymentModal(false);
            }}
          />
        ) : (
          <>
        {/* Header */}
        <div className="oe-panel__header">
          <div 
            className="oe-panel__order-info" 
            style={{ cursor: 'pointer' }}
            onClick={() => setShowSettingsModal(true)}
            title="Editar ajustes del pedido"
          >
            <span className="oe-panel__order-num">#{order?.order_number}</span>
            <span className="oe-panel__type-badge">
              {typeLabels[orderType] || 'Mostrador'}
            </span>
            <span className="oe-panel__status-badge">Pendiente</span>
          </div>
          <div className="oe-panel__timer">
            <Clock size={13} />
            <span>{order?.timer_minutes || 30}:00</span>
          </div>
          <button className="oe-panel__close" onClick={handleCancel} title="Cerrar">
            <X size={16} />
          </button>
        </div>

        {/* Customer info */}
        <div className="oe-panel__customer">
          <div className="oe-panel__input-group" style={{ position: 'relative' }}>
            <User size={14} />
            <input
              placeholder="Agregar un nombre de cliente"
              value={customerName}
              onChange={e => setCustomerName(e.target.value)}
              onFocus={() => { if (availableNames.length > 0) setShowNameDropdown(true); }}
              onBlur={() => setTimeout(() => setShowNameDropdown(false), 200)}
            />
            {availableNames.length > 0 && (
              <button 
                className="oe-dropdown-arrow" 
                onClick={() => setShowNameDropdown(!showNameDropdown)}
                style={{ position: 'absolute', right: '8px', background: 'none', border: 'none', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center' }}
              >
                <ChevronDown size={14} style={{ color: 'var(--text-muted)' }} />
              </button>
            )}
            {showNameDropdown && availableNames.length > 0 && (
              <div 
                className="oe-panel__suggestion-card" 
                style={{ 
                  position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100,
                  backgroundColor: '#ffffff', border: '1px solid var(--border-color)',
                  borderRadius: '6px', marginTop: '4px', boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                  overflow: 'hidden'
                }}
              >
                {availableNames.map((n, i) => (
                  <div 
                    key={i} 
                    onClick={() => { setCustomerName(n); setShowNameDropdown(false); }} 
                    style={{ padding: '8px 12px', cursor: 'pointer', borderBottom: '1px solid var(--border-color)', fontSize: '13px', color: 'var(--text-primary)' }}
                  >
                    {n}
                  </div>
                ))}
                <div 
                  onClick={() => { setCustomerName(''); setShowNameDropdown(false); }} 
                  style={{ padding: '8px 12px', cursor: 'pointer', color: 'var(--primary-color)', fontWeight: '600', fontSize: '12px' }}
                >
                  ¿No ves el nombre? Agregar nuevo
                </div>
              </div>
            )}
          </div>
          <div className="oe-panel__input-group" style={{ position: 'relative' }}>
            <Phone size={14} />
            <input
              placeholder="Teléfono del cliente"
              value={customerPhone}
              onChange={e => {
                setCustomerPhone(e.target.value);
                setShowCustomerSuggestion(true);
              }}
              onFocus={() => setShowCustomerSuggestion(true)}
              onBlur={() => setTimeout(() => setShowCustomerSuggestion(false), 200)}
            />
            {showCustomerSuggestion && matchedCustomer && (
              <div 
                className="oe-panel__suggestion-card"
                onClick={() => {
                  setCustomerName(matchedCustomer.name || '');
                  setCustomerPhone(matchedCustomer.phone || '');
                  if (availableAddresses.length > 0) {
                    const addrObj = availableAddresses[availableAddresses.length - 1];
                    const newAddressData = {
                      ...addressData,
                      ...fillAddressData(addrObj)
                    };
                    setAddressData(newAddressData);

                    if (orderType === 'domicilio') {
                      if (newAddressData.customer_address_lat && newAddressData.customer_address_lng) {
                        const price = getDeliveryPriceForLocation(
                          { lat: newAddressData.customer_address_lat, lng: newAddressData.customer_address_lng },
                          deliveryZones
                        );
                        if (price !== null) setDeliveryFee(price);
                        else setDeliveryFee(0);
                      } else {
                        setDeliveryFee(0);
                      }
                    } else {
                      setDeliveryFee(0);
                    }
                  }
                  setShowCustomerSuggestion(false);
                }}
                style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  backgroundColor: '#ffffff',
                  border: '1px solid var(--border-color)',
                  borderRadius: '6px',
                  padding: '8px 12px',
                  marginTop: '4px',
                  zIndex: 100,
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ fontWeight: '600', fontSize: '13px', color: 'var(--text-primary)' }}>
                    {matchedCustomer.name}
                  </div>
                  {getCalculatedSegment(matchedCustomer.points) && (
                    <span style={{ 
                      fontSize: '10px', 
                      fontWeight: 'bold', 
                      color: getCalculatedSegment(matchedCustomer.points).color,
                      backgroundColor: `${getCalculatedSegment(matchedCustomer.points).color}15`,
                      padding: '2px 6px',
                      borderRadius: '10px',
                      whiteSpace: 'nowrap'
                    }}>
                      {getCalculatedSegment(matchedCustomer.points).name === 'Comprador Élite' ? '👑 ' : ''}
                      {getCalculatedSegment(matchedCustomer.points).name === 'Comprador Top' ? '⭐ ' : ''}
                      {getCalculatedSegment(matchedCustomer.points).name}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  {matchedCustomer.phone}
                </div>
                {availableAddresses.length > 0 && (
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px', display: 'flex', alignItems: 'flex-start', gap: '4px' }}>
                    <MapPin size={12} style={{ flexShrink: 0, marginTop: '1px' }}/> 
                    <span style={{ lineHeight: '1.2' }}>{availableAddresses[availableAddresses.length - 1].full}</span>
                  </div>
                )}
              </div>
            )}
          </div>
          {orderType === 'domicilio' && (
            <div className="oe-panel__input-group" style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <div style={{ position: 'relative', flex: 1, display: 'flex', alignItems: 'center' }}>
                <MapPin size={14} style={{ position: 'absolute', left: '12px', zIndex: 2, color: 'var(--text-muted)' }} />
                <input
                  placeholder="Dirección (Clic para editar)"
                  value={addressData?.customer_address_street ? `${addressData.customer_address_street} ${addressData.customer_address_ext_num || ''}` : ''}
                  readOnly
                  style={{ cursor: 'pointer', outline: 'none', width: '100%', paddingLeft: '36px', paddingRight: availableAddresses.length > 0 ? '36px' : '12px' }}
                  onClick={() => setShowAddressEditor(true)}
                  onBlur={() => setTimeout(() => setShowAddressDropdown(false), 200)}
                />
                {availableAddresses.length > 0 && (
                  <button 
                    className="oe-dropdown-arrow" 
                    onClick={(e) => { 
                      e.stopPropagation(); 
                      setShowAddressDropdown(!showAddressDropdown); 
                    }}
                    style={{ position: 'absolute', right: '4px', background: 'none', border: 'none', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center' }}
                  >
                    <ChevronDown size={14} style={{ color: 'var(--text-muted)' }} />
                  </button>
                )}
              </div>
              <button
                onClick={() => setShowAddressEditor(true)}
                title="Agregar dirección"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '36px',
                  height: '36px',
                  background: 'var(--surface-light)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '6px',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  marginLeft: '8px',
                  flexShrink: 0
                }}
              >
                <Plus size={16} />
              </button>
              {showAddressDropdown && availableAddresses.length > 0 && (
                <div 
                  className="oe-panel__suggestion-card" 
                  style={{ 
                    position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100,
                    backgroundColor: '#ffffff', border: '1px solid var(--border-color)',
                    borderRadius: '6px', marginTop: '4px', boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                    overflow: 'hidden'
                  }}
                >
                  {availableAddresses.map((addrObj, i) => (
                    <div 
                      key={i} 
                      onClick={(e) => { 
                        e.stopPropagation();
                        const newAddressData = { 
                          ...addressData, 
                          ...fillAddressData(addrObj)
                        };
                        setAddressData(newAddressData);

                        if (newAddressData.customer_address_lat && newAddressData.customer_address_lng) {
                          const price = getDeliveryPriceForLocation(
                            { lat: newAddressData.customer_address_lat, lng: newAddressData.customer_address_lng },
                            deliveryZones
                          );
                          if (price !== null) setDeliveryFee(price);
                          else setDeliveryFee(0);
                        } else {
                          setDeliveryFee(0);
                        }

                        setShowAddressDropdown(false);
                      }}
                      style={{ padding: '8px 12px', cursor: 'pointer', borderBottom: '1px solid var(--border-color)', fontSize: '12px', lineHeight: '1.3', color: 'var(--text-primary)' }}
                    >
                      {addrObj.full}
                    </div>
                  ))}
                  <div 
                    onClick={(e) => { 
                      e.stopPropagation();
                      setShowAddressDropdown(false);
                      setShowAddressEditor(true);
                    }} 
                    style={{ padding: '8px 12px', cursor: 'pointer', color: 'var(--primary-color)', fontWeight: '600', fontSize: '12px' }}
                  >
                    ¿No ves la dirección? Agregar nueva
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Items header */}
        <div className="oe-panel__items-header">
          <span className="oe-panel__items-title">
            <ShoppingBag size={14} />
            Productos
            {totalItems > 0 && (
              <span className="oe-panel__items-count">{totalItems}</span>
            )}
          </span>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button 
              onClick={() => setShowNotes(!showNotes)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', color: showNotes ? 'var(--primary)' : 'var(--text-muted)' }}
              title="Notas del pedido"
            >
              <StickyNote size={14} />
            </button>
            <span style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
              <ChefHat size={12} /> Cocina
            </span>
          </div>
        </div>

        {/* Notes Area */}
        {showNotes && (
          <div style={{ padding: '0 16px', marginBottom: '8px' }}>
            <textarea
              placeholder="Descripción de qué es diferente en el pedido, alergias, notas para cocina..."
              value={orderNotes}
              onChange={e => setOrderNotes(e.target.value)}
              style={{
                width: '100%',
                padding: '8px',
                borderRadius: '6px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-color)',
                color: 'var(--text-primary)',
                fontSize: '12px',
                resize: 'vertical',
                minHeight: '50px',
                outline: 'none'
              }}
            />
          </div>
        )}

        {/* Items list */}
        <div className="oe-panel__items-list">
          {items.length === 0 ? (
            <div className="oe-panel__items-empty">
              Agrega productos antes de<br />aceptar el pedido
            </div>
          ) : (
            items.map((item, idx) => (
              <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '8px', opacity: item.isDeleted ? 0.5 : 1 }}>
                <div className="oe-item">
                  <div className="oe-item__qty">
                    <button className="oe-item__qty-btn" onClick={() => updateQty(idx, -1)} disabled={item.isDeleted}>
                      <Minus size={12} />
                    </button>
                    <span className="oe-item__qty-val" style={{ textDecoration: item.isDeleted ? 'line-through' : 'none' }}>{item.quantity}</span>
                    <button className="oe-item__qty-btn" onClick={() => updateQty(idx, 1)} disabled={item.isDeleted}>
                      <Plus size={12} />
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', flex: 1, textDecoration: item.isDeleted ? 'line-through' : 'none' }}>
                    <span className="oe-item__name">{item.name}</span>
                    {item.modifiers && item.modifiers.length > 0 && (
                      <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '2px', lineHeight: '1.2' }}>
                        {item.modifiers.map((m, i) => (
                          <div key={i}>+ {m.qty > 1 ? `${m.qty}x ` : ''}{m.name}</div>
                        ))}
                      </div>
                    )}
                    <button 
                      onClick={() => toggleItemNote(idx)} 
                      disabled={item.isDeleted}
                      style={{ background: 'none', border: 'none', padding: 0, margin: 0, textAlign: 'left', color: 'var(--primary-color)', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px', cursor: item.isDeleted ? 'default' : 'pointer', marginTop: '2px' }}
                    >
                      <StickyNote size={10} /> {item.showNote ? 'Ocultar nota' : 'Nota'}
                    </button>
                  </div>
                  <span className="oe-item__price" style={{ textDecoration: item.isDeleted ? 'line-through' : 'none' }}>
                    {(item.price * item.quantity).toFixed(2)}
                  </span>
                  {!item.isDeleted && (
                    <button className="oe-item__remove" onClick={() => removeItem(idx)}>
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
                {(item.showNote || item.notes) && (
                  <textarea
                    placeholder="Nota para este producto..."
                    value={item.notes || ''}
                    onChange={(e) => updateItemNote(idx, e.target.value)}
                    style={{
                      width: '100%',
                      padding: '6px',
                      borderRadius: '4px',
                      border: '1px solid var(--border-color)',
                      backgroundColor: 'var(--bg-color)',
                      color: 'var(--text-primary)',
                      fontSize: '11px',
                      resize: 'vertical',
                      minHeight: '35px',
                      outline: 'none'
                    }}
                  />
                )}
              </div>
            ))
          )}
        </div>

        {/* Totals */}
        <div className="oe-panel__footer">
          <div className="oe-panel__totals">
            <div className="oe-panel__total-row">
              <span>Subtotal Productos ({totalItems})</span>
              <span>{subtotal.toFixed(2)}</span>
            </div>
            {orderType === 'domicilio' && (
              <div className="oe-panel__total-row">
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  Entrega 
                  <span style={{ fontSize: '10px', color: '#3b82f6', background: '#eff6ff', padding: '2px 6px', borderRadius: '10px', fontWeight: 600 }}>
                    <Edit2 size={10} style={{ marginRight: '2px' }} /> Editable
                  </span>
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span>MXN</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={deliveryFee === 0 ? '' : deliveryFee}
                    onChange={(e) => setDeliveryFee(parseFloat(e.target.value) || 0)}
                    onFocus={(e) => e.target.select()}
                    style={{
                      width: '75px',
                      background: '#fff',
                      border: '1px solid #3b82f6',
                      color: 'var(--text-primary)',
                      borderRadius: '6px',
                      padding: '4px 6px',
                      textAlign: 'right',
                      outline: 'none',
                      fontWeight: 'bold',
                      boxShadow: '0 0 0 2px rgba(59, 130, 246, 0.1)'
                    }}
                    title="Modificar precio manualmente"
                  />
                </div>
              </div>
            )}
            
            {(tip > 0 || orderType !== 'domicilio') && (
              <div className="oe-panel__total-row">
                <span>Propina</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span>MXN</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={tip === 0 ? '' : tip}
                    onChange={(e) => setTip(parseFloat(e.target.value) || 0)}
                    onFocus={(e) => e.target.select()}
                    style={{
                      width: '70px',
                      background: 'var(--bg-color)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-primary)',
                      borderRadius: '4px',
                      padding: '2px 4px',
                      textAlign: 'right',
                      outline: 'none'
                    }}
                  />
                </div>
              </div>
            )}

            {(discount > 0 || orderType !== 'domicilio') && (
              <div className="oe-panel__total-row" style={{ color: '#dc2626' }}>
                <span>Descuento {discountCode ? `[${discountCode}]` : ''}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span>-MXN</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={discount === 0 ? '' : discount}
                    onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                    onFocus={(e) => e.target.select()}
                    style={{
                      width: '70px',
                      background: 'var(--bg-color)',
                      border: '1px solid #fca5a5',
                      color: '#dc2626',
                      borderRadius: '4px',
                      padding: '2px 4px',
                      textAlign: 'right',
                      outline: 'none'
                    }}
                  />
                </div>
              </div>
            )}

            <div className="oe-panel__total-row oe-panel__total-row--main">
              <span>
                <span className="oe-panel__payment-status">No pagado</span>
                {' '}Total
              </span>
              <span>MXN {(subtotal + deliveryFee + tip - discount).toFixed(2)}</span>
            </div>
          </div>
          
          {/* Action buttons */}
          <div className="oe-panel__actions">
            <button className="oe-panel__action oe-panel__action--cancel" onClick={handleCancel}>
              <XCircle size={18} />
              <span>Cancelar</span>
            </button>
            <button 
              className="oe-panel__action oe-panel__action--print" 
              onClick={(e) => {
                e.preventDefault();
                if (onPrint) onPrint();
              }}
              style={{ backgroundColor: '#6366f1', color: 'white' }}
            >
              <Printer size={18} />
              <span>Imprimir</span>
            </button>
            <button 
              className="oe-panel__action oe-panel__action--payment"
              onClick={() => setShowPaymentModal(true)}
              disabled={items.length === 0 || isSaving}
            >
              <DollarSign size={18} />
              <span>Pago</span>
            </button>
            <button
              className="oe-panel__action oe-panel__action--accept"
              onClick={() => handleSave(false)}
              disabled={items.length === 0 || isSaving}
            >
              <Check size={18} />
              <span>{isSaving ? 'Guardando...' : 'Aceptar'}</span>
            </button>
          </div>
        </div>
        </>
        )}
      </div>

      {/* Address Editor Modal */}
      {showAddressEditor && (
        <AddressEditor
          order={addressData || order}
          onClose={() => setShowAddressEditor(false)}
          onSave={(newAddressData) => {
            setAddressData(newAddressData);
            
            // Si tenemos coordenadas, calcular costo basado en zonas
            if (newAddressData.customer_address_lat && newAddressData.customer_address_lng) {
              const price = getDeliveryPriceForLocation(
                { lat: newAddressData.customer_address_lat, lng: newAddressData.customer_address_lng },
                deliveryZones
              );
              
              if (price !== null) {
                setDeliveryFee(price);
              } else {
                setDeliveryFee(0);
                alert('La dirección está fuera de las zonas de entrega definidas.');
              }
            } else {
              setDeliveryFee(0);
            }
            
            setShowAddressEditor(false);
          }}
        />
      )}

      {/* Product Modifier Modal */}
      {showModifierModal && selectedProductForModifier && (
        <ProductModifierModal
          product={selectedProductForModifier}
          onClose={() => {
            setShowModifierModal(false);
            setSelectedProductForModifier(null);
          }}
          onAdd={handleModifierAdd}
        />
      )}

      {/* Payment Modal */}
      {/* PaymentModal removed, now rendered inline in oe-panel */}

      {/* Settings Modal */}
      {showSettingsModal && (
        <OrderSettingsModal
          order={{ ...order, type: orderType, scheduled_at: scheduledAt, delivery_person: deliveryPerson }}
          onClose={() => setShowSettingsModal(false)}
          onSave={(settings) => {
            setOrderType(settings.type);
            setScheduledAt(settings.scheduled_at);
            setDeliveryPerson(settings.delivery_person);

            if (settings.type === 'domicilio') {
              if (addressData?.customer_address_lat && addressData?.customer_address_lng) {
                const price = getDeliveryPriceForLocation(
                  { lat: addressData.customer_address_lat, lng: addressData.customer_address_lng },
                  deliveryZones
                );
                if (price !== null) setDeliveryFee(price);
                else setDeliveryFee(0);
              }
            } else {
              setDeliveryFee(0);
            }

            setShowSettingsModal(false);
          }}
        />
      )}

      {/* Manual Item Modal */}
      {showManualItemModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <div style={{ backgroundColor: 'var(--surface-color)', padding: '24px', borderRadius: '12px', width: '90%', maxWidth: '400px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: '18px', color: 'var(--text-primary)' }}>Agregar Adicional Manual</h3>
            <form onSubmit={handleAddManualItem}>
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '13px', color: 'var(--text-muted)', marginBottom: '4px' }}>Descripción</label>
                <input
                  type="text"
                  autoFocus
                  required
                  placeholder="Ej. Extra de arroz"
                  value={manualItemDesc}
                  onChange={(e) => setManualItemDesc(e.target.value)}
                  style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #d1d5db', background: '#ffffff', color: '#000000', outline: 'none' }}
                />
              </div>
              <div style={{ marginBottom: '24px' }}>
                <label style={{ display: 'block', fontSize: '13px', color: 'var(--text-muted)', marginBottom: '4px' }}>Precio (MXN)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  placeholder="0.00"
                  value={manualItemPrice}
                  onChange={(e) => setManualItemPrice(e.target.value)}
                  style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #d1d5db', background: '#ffffff', color: '#000000', outline: 'none' }}
                />
              </div>
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setShowManualItemModal(false)}
                  style={{ padding: '10px 16px', background: 'transparent', border: '1px solid var(--border-color)', color: 'var(--text-primary)', borderRadius: '8px', cursor: 'pointer', fontWeight: 500 }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  style={{ padding: '10px 16px', background: '#3b82f6', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 500 }}
                >
                  Agregar a la cuenta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
