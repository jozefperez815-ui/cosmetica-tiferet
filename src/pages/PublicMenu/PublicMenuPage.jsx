/**
 * ========================================================
 * PublicMenuPage - Página pública para clientes
 * ========================================================
 * 
 * URL: /sushimathichampoton (o cualquier storeSlug)
 * 
 * Los clientes ven el menú del restaurante y pueden
 * armar un pedido. Al confirmar, el pedido se crea
 * via API y aparece instantáneamente en el POS.
 * 
 * NO requiere autenticación.
 * ========================================================
 */

import { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import { getDeliveryPriceForLocation } from '../../utils/geoUtils';
import { Share2, Copy, Search, ArrowLeft, Send, Phone, Info, LayoutList, LocateFixed, MapPin } from 'lucide-react';
import { supabase } from '../../services/supabaseClient';
import DeliveryMap from '../../components/DeliveryMap/DeliveryMap';
import { Autocomplete } from '@react-google-maps/api';
import GoogleAutocompleteInput from '../../components/Maps/GoogleAutocompleteInput';
import { generateTicketBytes, pushCloudPrintJob } from '../../utils/printerUtils';
import { Plus, Minus, ChevronDown, ChevronUp } from 'lucide-react';
import './PublicMenuPage.css';

export default function PublicMenuPage() {
  const { storeSlug } = useParams();
  const [viewMode, setViewMode] = useState('landing');
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState({});          // { cartKey: { name, price, qty, productId, variantId } }
  const [sending, setSending] = useState(false);
  const [orderResult, setOrderResult] = useState(null); // { orderNumber }
  const [activeVariantProduct, setActiveVariantProduct] = useState(null);
  const [variantQtys, setVariantQtys] = useState({});
  const [storeSettings, setStoreSettings] = useState({});
  const [isCartModalOpen, setIsCartModalOpen] = useState(false);
  
  // Modifiers State
  const [storeModifiers, setStoreModifiers] = useState([]);
  const [productModifiers, setProductModifiers] = useState([]);
  const [activeModifierProduct, setActiveModifierProduct] = useState(null);
  const [selectedModifiers, setSelectedModifiers] = useState({}); // { categoryId: [itemId1, itemId2] }

  // Checkout States
  const [checkoutStep, setCheckoutStep] = useState(null); // null, 'type', 'login', 'address'
  const [orderType, setOrderType] = useState('domicilio'); 
  const [customer, setCustomer] = useState(null); // { id, name, phone, address }
  const [phoneInput, setPhoneInput] = useState('');
  const [nameInput, setNameInput] = useState('');

  const [addressInput, setAddressInput] = useState('');
  const [addressReferences, setAddressReferences] = useState('');
  const [customerLat, setCustomerLat] = useState(null);
  const [customerLng, setCustomerLng] = useState(null);
  const [showMap, setShowMap] = useState(false); // Toggle for map view
  const autocompleteRef = useRef(null);
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [deliveryZones, setDeliveryZones] = useState([]);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [calculatingFee, setCalculatingFee] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Propina y Cupones
  const [tipInput, setTipInput] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('efectivo');

  // Mobile Accordion States
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [expandedCategory, setExpandedCategory] = useState(null);

  const getStoreId = async () => {
    if (storeSlug && storeSlug !== 'default') {
      // Intentar buscar si es un custom slug
      const { data: slugData } = await supabase
        .from('settings')
        .select('store_id')
        .eq('key', 'store_slug')
        .eq('value', storeSlug)
        .maybeSingle();
        
      if (slugData?.store_id) return slugData.store_id;
      
      // Si no, asume que el storeSlug es el propio ID (UUID)
      return storeSlug;
    }

    const { data } = await supabase
      .from('settings')
      .select('store_id')
      .limit(1)
      .maybeSingle();
    return data?.store_id || 'default';
  };

  // Función de carga base para inicial y polling
  const loadMenu = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const storeId = await getStoreId();
      const { data: categories, error } = await supabase
        .from('categories')
        .select('*')
        .eq('store_id', storeId)
        .order('position', { ascending: true });
        
      if (error) throw error;
      
      const { data: allProducts, error: prodError } = await supabase
        .from('products')
        .select('*')
        .eq('store_id', storeId)
        .order('position', { ascending: true });
        
      if (prodError) throw prodError;
      
      const data = categories.map(cat => ({
        ...cat,
        products: allProducts.filter(p => p.category_id === cat.id)
      }));
      
      const visible = (data || [])
        .filter(c => c.visible !== false)
        .map(c => ({
          ...c,
          products: (c.products || []).filter(p => p.visible !== false)
        }))
        .filter(c => c.products.length > 0);
      setCategories(visible);
      
      // Load modifiers
      const { data: modCats } = await supabase
        .from('modifier_categories')
        .select(`*, modifier_items (*)`)
        .eq('store_id', storeId)
        .order('created_at', { ascending: true });
        
      if (modCats) {
        // Sort items by position
        const sortedCats = modCats.map(cat => ({
          ...cat,
          modifier_items: (cat.modifier_items || []).sort((a, b) => a.position - b.position)
        }));
        setStoreModifiers(sortedCats);
      }
      
      // Load associations
      // Fetch all associations for this store's products (we can fetch all and filter locally, or fetch where product_id in visible products)
      // For simplicity, we just fetch all product_modifier_categories since it's a small bridging table.
      // A better approach is fetching only for visible products if there are thousands, but since Supabase doesn't have a direct join without RPC, we can fetch all.
      const { data: assocs } = await supabase
        .from('product_modifier_categories')
        .select('*');
      if (assocs) {
        setProductModifiers(assocs);
      }
      
    } catch (err) {
      console.error('Error cargando menú:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const loadSettings = async () => {
    try {
      const storeId = await getStoreId();
      const { data } = await supabase
        .from('settings')
        .select('key, value')
        .eq('store_id', storeId);

      if (data) {
        const settingsObj = {};
        data.forEach(item => {
          settingsObj[item.key] = item.value;
        });
        setStoreSettings(settingsObj);
        if (settingsObj.delivery_zones) {
          try {
            setDeliveryZones(JSON.parse(settingsObj.delivery_zones));
          } catch(e) {}
        }
      }
    } catch (err) {}
  };

  // Actualizar título del documento
  useEffect(() => {
    if (storeSettings.store_name) {
      document.title = storeSettings.store_name;
    }
  }, [storeSettings.store_name]);

  // Cargar menú inicial, settings, y configurar polling
  useEffect(() => {
    loadMenu();
    loadSettings();

    // Polling cada 3 segundos para obtener actualizaciones en tiempo real
    const intervalId = setInterval(() => {
      loadMenu(true);
      loadSettings();
    }, 3000);

    return () => clearInterval(intervalId);
  }, [storeSlug]);

  const scrollToCategory = (categoryId) => {
    const el = document.getElementById(`category-${categoryId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Funciones del carrito
  const getCartKey = (productId, variantId, selectedMods = null) => {
    let key = variantId ? `${productId}|${variantId}` : productId;
    if (selectedMods && selectedMods.length > 0) {
      const modsKey = selectedMods.map(m => m.id).sort().join(',');
      key += `|mods:${modsKey}`;
    }
    return key;
  };

  const addToCart = (product, variant = null, selectedMods = null, addQty = 1) => {
    if (!variant && product.variants?.options && product.variants.options.length > 0) {
      // Abrir modal de variantes
      setActiveVariantProduct(product);
      setVariantQtys({});
      return;
    }

    // Check if product has modifiers
    const hasModifiers = productModifiers.some(assoc => assoc.product_id === product.id);
    if (hasModifiers && selectedMods === null) {
      if (activeVariantProduct) setActiveVariantProduct(null);
      setActiveModifierProduct({ product, variant });
      setSelectedModifiers({});
      return;
    }

    const key = getCartKey(product.id, variant?.id, selectedMods);
    setCart(prev => {
      const existing = prev[key];
      if (existing) {
        return { ...prev, [key]: { ...existing, qty: existing.qty + addQty } };
      }
      const finalName = variant ? `${product.name} (${variant.name})` : product.name;
      
      let finalPrice = variant ? variant.price : product.price;
      // Add modifier prices
      if (selectedMods && selectedMods.length > 0) {
        finalPrice += selectedMods.reduce((sum, mod) => sum + ((Number(mod.price) || 0) * (mod.qty || 1)), 0);
      }

      return { 
        ...prev, 
        [key]: { 
          name: finalName, 
          price: finalPrice, 
          qty: addQty, 
          productId: product.id,
          variantId: variant?.id || null,
          modifiers: selectedMods || []
        } 
      };
    });
    if (activeVariantProduct) setActiveVariantProduct(null);
    if (activeModifierProduct) setActiveModifierProduct(null);
  };

  const removeFromCart = (cartKey) => {
    setCart(prev => {
      const existing = prev[cartKey];
      if (!existing) return prev;
      if (existing.qty <= 1) {
        const copy = { ...prev };
        delete copy[cartKey];
        return copy;
      }
      return { ...prev, [cartKey]: { ...existing, qty: existing.qty - 1 } };
    });
  };

  // Contar cantidad de un producto específico (sumando todas sus variantes)
  const getProductTotalQty = (productId) => {
    return Object.values(cart).reduce((sum, item) => {
      return item.productId === productId ? sum + item.qty : sum;
    }, 0);
  };

  const cartItems = Object.entries(cart);
  const cartCount = cartItems.reduce((sum, [, item]) => sum + item.qty, 0);
  const cartTotal = cartItems.reduce((sum, [, item]) => sum + (item.price * item.qty), 0);

  // Cálculos de Propinas y Cupones
  const tipAmount = parseFloat(tipInput) || 0;
  let discountAmount = 0;
  if (appliedCoupon) {
    if (appliedCoupon.type === 'percent') {
      discountAmount = cartTotal * (appliedCoupon.value / 100);
    } else {
      discountAmount = appliedCoupon.value;
    }
  }
  // Asegurar que el descuento no sea mayor al total del carrito
  discountAmount = Math.min(discountAmount, cartTotal);

  const handleApplyCoupon = async () => {
    setCouponError('');
    if (!couponInput.trim()) {
      setAppliedCoupon(null);
      return;
    }
    setValidatingCoupon(true);
    try {
      const storeId = await getStoreId();
      const { data, error } = await supabase
        .from('discount_codes')
        .select('*')
        .eq('store_id', storeId)
        .eq('code', couponInput.toUpperCase())
        .eq('active', true)
        .maybeSingle();
      
      if (error || !data) {
        setCouponError('Cupón inválido o no encontrado.');
        setAppliedCoupon(null);
        return;
      }
      
      if (data.expires_at && new Date(data.expires_at) < new Date(new Date().toDateString())) {
        setCouponError('Este cupón ha expirado.');
        setAppliedCoupon(null);
        return;
      }
      
      if (cartTotal < (data.min_order || 0)) {
        setCouponError(`El pedido mínimo para este cupón es de $${data.min_order}`);
        setAppliedCoupon(null);
        return;
      }
      
      if (data.usage_limit && data.used_count >= data.usage_limit) {
        setCouponError('Este cupón ya no tiene usos disponibles.');
        setAppliedCoupon(null);
        return;
      }
      
      setAppliedCoupon(data);
    } catch (err) {
      setCouponError('Error al validar.');
    } finally {
      setValidatingCoupon(false);
    }
  };

  // Iniciar flujo de compra: Abrir Modal de Carrito
  const handleCheckoutClick = () => {
    setIsCartModalOpen(true);
  };

  const handleContinueFromCart = () => {
    setIsCartModalOpen(false);
    // Si ya tenemos un cliente guardado en memoria de pedidos anteriores
    const savedCustomer = localStorage.getItem('pos_customer');
    if (savedCustomer) {
      const cust = JSON.parse(savedCustomer);
      setCustomer(cust);
      setNameInput(cust.sessionName || cust.name?.split(' / ').pop() || '');
      setPhoneInput(cust.phone || '');
    }
    setCheckoutStep('type');
  };

  const handleLoginSubmit = async () => {
    if (!nameInput.trim() || !phoneInput.trim()) {
      setLoginError('Ambos campos son requeridos');
      return;
    }
    setLoginError('');
    setSending(true);
    try {
      const storeId = await getStoreId();
      
      // Buscar cliente
      let { data: existingRecords, error: searchError } = await supabase
        .from('customers')
        .select('*')
        .eq('store_id', storeId)
        .eq('phone', phoneInput)
        .order('created_at', { ascending: false })
        .limit(1);
        
      if (searchError) throw searchError;
      
      let existing = existingRecords && existingRecords.length > 0 ? existingRecords[0] : null;
      let cust = existing;

      if (!existing) {
        // Crear cliente con puntos de bienvenida si aplica
        const newCustomerId = uuidv4();
        const initialPoints = storeSettings.loyalty_new_customer_active === 'true' 
          ? Number(storeSettings.loyalty_new_customer_points || 8) 
          : 0;

        const { data: created, error } = await supabase
          .from('customers')
          .insert({
            id: newCustomerId,
            store_id: storeId,
            name: nameInput,
            phone: phoneInput,
            points: initialPoints,
            created_at: new Date().toISOString()
          })
          .select()
          .single();
          
        if (error) throw error;
        cust = created;
      } else {
        // Concatenar nombre si es diferente
        const currentName = existing.name || '';
        const newNameTrimmed = nameInput.trim();
        const nameList = currentName.split(' / ').map(n => n.toLowerCase());
        
        if (!nameList.includes(newNameTrimmed.toLowerCase())) {
          const updatedName = currentName ? `${currentName} / ${newNameTrimmed}` : newNameTrimmed;
          await supabase.from('customers').update({ name: updatedName }).eq('id', existing.id);
          cust.name = updatedName;
        }
      }

      cust.sessionName = nameInput.trim();

      setCustomer(cust);
      localStorage.setItem('pos_customer', JSON.stringify(cust));
      setCheckoutStep('payment');
    } catch (err) {
      console.error(err);
      setLoginError('Error de red al conectar');
    } finally {
      setSending(false);
    }
  };

  const handleMapLocationChange = ({ lat, lng, addressString }) => {
    if (addressString) {
      setAddressInput(addressString);
    }
    setCustomerLat(lat);
    setCustomerLng(lng);
    
    const price = getDeliveryPriceForLocation({ lat, lng }, deliveryZones);
    if (price !== null) {
      setDeliveryFee(price);
    } else {
      setDeliveryFee(0);
    }
  };

  const onPlaceSelected = (place) => {
    if (!place.geometry) return;

    const lat = place.geometry.location.lat();
    const lng = place.geometry.location.lng();
    
    let street = '';
    let streetNum = '';
    let colonia = '';
    let city = '';

    if (place.address_components) {
      place.address_components.forEach(comp => {
        const types = comp.types;
        if (types.includes('route')) street = comp.long_name;
        if (types.includes('street_number')) streetNum = comp.long_name;
        if (types.includes('sublocality') || types.includes('neighborhood')) colonia = comp.long_name;
        if (types.includes('locality')) city = comp.long_name;
      });
    }

    const formattedAddress = [street, streetNum, colonia, city].filter(Boolean).join(', ');
    
    handleMapLocationChange({ lat, lng, addressString: formattedAddress || place.name });
  };

  const maskInfo = (text) => {
    if (!text) return '';
    if (text.length <= 4) return text;
    return text.substring(0, 3) + '***' + text.substring(text.length - 2);
  };

  // Enviar pedido al POS
  const sendFinalOrder = async () => {
    if (cartCount === 0) return;
    setSending(true);

    try {
      const items = cartItems.map(([, item]) => {
        let nameWithMods = item.name;
        if (item.modifiers && item.modifiers.length > 0) {
          const modsText = item.modifiers.map(m => {
            const itemTotal = (Number(m.price) || 0) * m.qty;
            return `+ ${m.qty > 1 ? m.qty + 'x ' : ''}${m.name}${itemTotal > 0 ? ` ($${itemTotal.toFixed(2)})` : ''}`;
          }).join(', ');
          nameWithMods += ` (${modsText})`;
        }
        return {
          product_name: nameWithMods,
          quantity: item.qty,
          price: item.price,
        };
      });

      const finalName = customer ? (customer.sessionName || customer.name.split(' / ').pop()) : 'Cliente Web';
      const finalAddress = orderType === 'domicilio' ? addressInput : '';

      const finalTotal = (orderType === 'domicilio' ? cartTotal + deliveryFee : cartTotal) + tipAmount - discountAmount;

      let isFuture = storeSettings.accept_orders === 'false' && storeSettings.accept_future_orders === 'true';
      let futureText = isFuture ? `[PEDIDO FUTURO - PARA LAS ${storeSettings.opening_time || 'APERTURA'}] ` : '';

      const storeId = await getStoreId();
      
      let orderNumber = 1; // Default: primer pedido del día
      try {
        // Reinicio diario: solo buscar pedidos de hoy
        const todayMidnight = new Date();
        todayMidnight.setHours(0, 0, 0, 0);
        const todayStartISO = todayMidnight.toISOString();

        const { data: lastOrder, error: queryError } = await supabase
          .from('orders')
          .select('order_number')
          .eq('store_id', storeId)
          .gte('created_at', todayStartISO)
          .order('order_number', { ascending: false })
          .limit(1);

        if (!queryError && lastOrder && lastOrder.length > 0) {
          orderNumber = Number(lastOrder[0].order_number) + 1;
        }
      } catch (err) {
        console.warn("Error obteniendo siguiente número de pedido, usando 1", err);
      }

      const orderId = uuidv4();

      const newOrder = {
        id: orderId,
        store_id: storeId,
        order_number: orderNumber.toString(),
        type: orderType,
        source: 'web',
        reference: isFuture ? 'PEDIDO FUTURO' : null,
        total: finalTotal,
        delivery_fee: orderType === 'domicilio' ? deliveryFee : 0,
        tip: tipAmount,
        discount: discountAmount,
        discount_code: appliedCoupon ? appliedCoupon.code : null,
        customer_name: finalName,
        customer_address: finalAddress,
        customer_address_notes: orderType === 'domicilio' ? futureText + addressReferences : futureText,
        customer_address_lat: customerLat,
        customer_address_lng: customerLng,
        customer_phone: customer ? customer.phone : null,
        status: 'pending',
        payment_status: 'unpaid',
        payment_method: paymentMethod,
        created_at: new Date().toISOString()
      };

      const { error: orderError } = await supabase
        .from('orders')
        .insert(newOrder);

      if (orderError) throw orderError;

      const orderItemsToInsert = items.map(i => ({
        id: uuidv4(),
        order_id: orderId,
        store_id: storeId,
        product_name: i.product_name,
        quantity: i.quantity,
        price: i.price,
        modifiers: i.modifiers || []
      }));

      const { error: itemsError } = await supabase
        .from('order_items')
        .insert(orderItemsToInsert);

      if (itemsError) throw itemsError;

      if (customer && customer.id) {
        let updatedAddressData = customer.address;

        if (orderType === 'domicilio' && finalAddress) {
          let currentAddresses = [];
          if (customer.address) {
            try {
              currentAddresses = JSON.parse(customer.address);
              if (!Array.isArray(currentAddresses)) throw new Error('Not an array');
            } catch (e) {
              currentAddresses = customer.address.split('|').map(a => ({ full: a.trim() })).filter(a => a.full);
            }
          }

          const newAddrObj = {
            full: finalAddress,
            customer_address_notes: futureText + addressReferences,
            customer_address_lat: customerLat,
            customer_address_lng: customerLng,
            created_at: new Date().toISOString()
          };

          currentAddresses = currentAddresses.filter(a => a.full !== newAddrObj.full);
          currentAddresses.push(newAddrObj);
          updatedAddressData = JSON.stringify(currentAddresses);
        }

        await supabase
          .from('customers')
          .update({
            address: updatedAddressData,
            orders_count: (customer.orders_count || 0) + 1,
            last_order_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          })
          .eq('id', customer.id);
      }

      const order = { ...newOrder, items: orderItemsToInsert };

      // Immediate Auto-Print
      if (storeSettings.autoprint_web_mode === 'immediate') {
        try {
          if (storeSettings.autoprint_kitchen_enabled === 'true' && storeSettings.autoprint_kitchen_printer) {
            const ticketBytes = generateTicketBytes(order, 'kitchen', storeSettings);
            await pushCloudPrintJob(supabase, storeId, storeSettings.autoprint_kitchen_printer, order.order_number, ticketBytes);
          }
          if (storeSettings.autoprint_customer_enabled === 'true' && storeSettings.autoprint_customer_printer) {
            const ticketBytes = generateTicketBytes(order, 'customer', storeSettings);
            await pushCloudPrintJob(supabase, storeId, storeSettings.autoprint_customer_printer, order.order_number, ticketBytes);
          }
        } catch (printErr) {
          console.error('Error in immediate auto-print:', printErr);
        }
      }
      // Build summary for WhatsApp
      const itemsForWa = items.map(i => `  • ${i.quantity}x ${i.product_name} ($${(i.price * i.quantity).toFixed(2)})`);
      if (orderType === 'domicilio') {
        itemsForWa.push(`  • Costo de Envío ($${deliveryFee.toFixed(2)})`);
      }
      if (tipAmount > 0) {
        itemsForWa.push(`  • Propina ($${tipAmount.toFixed(2)})`);
      }
      if (discountAmount > 0) {
        itemsForWa.push(`  • Descuento [${appliedCoupon.code}] (-$${discountAmount.toFixed(2)})`);
      }
      setOrderResult({ 
        orderNumber: order.order_number,
        items: itemsForWa,
        total: finalTotal,
        customerName: finalName,
        orderType,
        address: finalAddress,
        references: orderType === 'domicilio' ? addressReferences : '',
      });
      setCart({});
      setCheckoutStep(null);
    } catch (err) {
      console.error('Error enviando pedido:', err);
      alert('Error al enviar el pedido. Inténtalo de nuevo.');
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="public-menu" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: '#94a3b8', fontSize: '16px' }}>Cargando menú...</p>
      </div>
    );
  }

  const currentHour = new Date().getHours();
  const currentMin = new Date().getMinutes();
  const currentTimeStr = `${String(currentHour).padStart(2, '0')}:${String(currentMin).padStart(2, '0')}`;
  
  let isCurrentlyOpen = true;
  if (storeSettings.accept_orders === 'false') {
    isCurrentlyOpen = false;
  } else if (storeSettings.auto_schedule === 'true' && storeSettings.opening_time && storeSettings.closing_time) {
    if (currentTimeStr < storeSettings.opening_time || currentTimeStr >= storeSettings.closing_time) {
      isCurrentlyOpen = false;
    }
  }

  const acceptFutureOrders = storeSettings.accept_future_orders === 'true';

  if (viewMode === 'landing') {
    return (
      <div className="public-landing">
        <div className="public-landing__topbar">
          <div style={{flex: 1}}></div>
          <div className="public-landing__status-box">
            <div className={`public-landing__status-dot ${isCurrentlyOpen ? 'open' : 'closed'}`}></div>
            <div className="public-landing__status-texts">
              <span className="public-landing__status-main">{isCurrentlyOpen ? 'Abierto' : 'Cerrado'}</span>
              {!isCurrentlyOpen && acceptFutureOrders ? (
                <span className="public-landing__status-sub">Solicitar para luego</span>
              ) : isCurrentlyOpen && storeSettings.closing_time ? (
                <span className="public-landing__status-sub">Cierra a las {storeSettings.closing_time}</span>
              ) : null}
            </div>
          </div>
          <button className="public-landing__top-btn" onClick={() => setViewMode('menu')}>Solicitar servicio</button>
        </div>

        <div className="public-landing__content">
          <div className="public-landing__left">
            <div className="public-landing__logo">
              {storeSettings.store_logo ? (
                <img src={storeSettings.store_logo} alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '28px' }} />
              ) : (
                storeSettings.store_emoji || '🍣'
              )}
            </div>
            <h1 className="public-landing__title">{storeSettings.landing_title || storeSettings.store_name || 'Bienvenido a la Tienda'}</h1>
            <p className="public-landing__desc">
              {storeSettings.landing_description || storeSettings.store_description || 'Sushimathi es el punto ideal para disfrutar sushi, ramen y antojos asiáticos en un ambiente familiar y casual con sabores irresistibles y calidad en cada bocado'}
            </p>
            
            <div className="public-landing__options">
              <span>En el local</span>
              <span>Para llevar</span>
              <span>A domicilio</span>
            </div>
            <p className="public-landing__address">
              C. 10 76-193, Ulises Sansores, 24400 Champotón, Camp., México
            </p>
          </div>

          <div className="public-landing__right">
            <button className="public-landing__btn primary" onClick={() => setViewMode('menu')}>📋 Menú</button>
            <button className="public-landing__btn secondary" onClick={() => {
              if(storeSettings.whatsapp_phone) window.open(`https://wa.me/${storeSettings.whatsapp_phone.replace(/\D/g,'')}`, '_blank');
              else alert('WhatsApp no configurado. El administrador debe configurarlo en Ajustes.');
            }}>💬 Whatsapp</button>
            <button className="public-landing__btn disabled">📝 Encuesta</button>
            <button className="public-landing__btn disabled">🔗 Enlace externo</button>
          </div>
        </div>

        {storeSettings.landing_show_gallery !== 'false' && (
          <div className="public-landing__gallery">
            <h2>{storeSettings.landing_gallery_title || 'Galería'}</h2>
            <div className="public-landing__gallery-images">
              {(() => {
                try {
                  if (storeSettings.landing_gallery_images) {
                    const images = JSON.parse(storeSettings.landing_gallery_images);
                    if (images && images.length > 0) {
                      return images.map((imgUrl, idx) => (
                        <img key={idx} src={imgUrl} alt={`Galería ${idx + 1}`} />
                      ));
                    }
                  }
                } catch(e) {}
                
                // Si no hay imágenes configuradas, no mostrar nada
                return null;
              })()}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="public-menu">
      <div className="public-menu__corner-name">
        <button onClick={() => setViewMode('landing')} style={{ background: 'transparent', border: 'none', color: 'white', cursor: 'pointer', padding: 0, fontWeight: 'inherit', fontSize: 'inherit' }}>
          ← Volver
        </button>
        <span style={{ marginLeft: '12px', borderLeft: '1px solid rgba(255,255,255,0.2)', paddingLeft: '12px' }}>{storeSettings.store_name || 'Mi Tienda'}</span>
      </div>

      {/* HERO */}
      <div className="public-menu__hero">
        <div className="public-menu__logo">
          {storeSettings.store_logo ? (
            <img src={storeSettings.store_logo} alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '20px' }} />
          ) : (
            storeSettings.store_emoji || '🍣'
          )}
        </div>
        <h1 className="public-menu__store-name">{storeSettings.landing_title || storeSettings.store_name || 'Bienvenido a la Tienda'}</h1>
        <p className="public-menu__store-desc">
          {storeSettings.landing_description || storeSettings.store_description || 'Sushimathi es el punto ideal para disfrutar sushi, ramen y antojos asiáticos en un ambiente familiar y casual con sabores irresistibles y calidad en cada bocado'}
        </p>
        <div className={`public-menu__status ${!isCurrentlyOpen ? 'public-menu__status--closed' : 'public-menu__status--open'}`}>
          <div className="public-menu__status-dot"></div>
          {!isCurrentlyOpen ? 'Cerrado en este momento' : 'Abierto ahora'}
        </div>
      </div>

      {/* CONTENIDO PRINCIPAL: Layout con Sidebar */}
      {!isCurrentlyOpen && !acceptFutureOrders ? (
        <div className="public-menu__layout" style={{ display: 'block' }}>
          <div className="public-menu__closed-message">
            <div className="public-menu__closed-banner">
              <p>Lo sentimos, no estamos aceptando solicitudes por el momento. Te invitamos a regresar más tarde.</p>
            </div>
          </div>
        </div>
      ) : (
        <>
          {!isCurrentlyOpen && acceptFutureOrders && (
            <div style={{ margin: '16px auto', maxWidth: '800px', backgroundColor: '#fff3cd', color: '#856404', padding: '12px 16px', borderRadius: '8px', border: '1px solid #ffeeba', textAlign: 'center', fontSize: '14px', fontWeight: '500' }}>
              <div className="public-menu__closed-banner">
                <p>
                  {storeSettings.store_name || 'La tienda'} está cerrado. Solo aceptamos solicitudes para después de las {storeSettings.opening_time || 'apertura'}. Puede solicitar para después.
                </p>
              </div>
            </div>
          )}
          <div className="public-menu__layout">
            
            {/* SIDEBAR DE CATEGORÍAS */}
        {!isMobile && (
          <div className="public-menu__sidebar">
            <h3 className="public-menu__sidebar-title">Categorías</h3>
            <ul className="public-menu__sidebar-list">
              {categories.map(category => (
                <li key={category.id}>
                  <button 
                    className="public-menu__sidebar-link"
                    onClick={() => scrollToCategory(category.id)}
                  >
                    {category.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* LISTA DE PRODUCTOS */}
        <div className="public-menu__content">
          {categories.map(category => (
            <div key={category.id} id={`category-${category.id}`} className="public-menu__category">
              {isMobile ? (
                <button 
                  className={`public-menu__category-accordion-btn ${expandedCategory === category.id ? 'active' : ''}`}
                  onClick={() => setExpandedCategory(expandedCategory === category.id ? null : category.id)}
                >
                  {category.name}
                  <span className="public-menu__category-accordion-icon">
                    {expandedCategory === category.id ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                  </span>
                </button>
              ) : (
                <h2 className="public-menu__category-name">{category.name}</h2>
              )}
              
              {(!isMobile || expandedCategory === category.id) && (
                <div className="public-menu__items">
                  {category.products.map(product => {
                    const hasVariants = product.variants?.options && product.variants.options.length > 0;
                    const displayPrice = hasVariants 
                      ? `Variantes (Desde MXN ${(product.variants.options[0]?.price || 0).toFixed(2)})` 
                      : `MXN $${Number(product.price || 0).toFixed(2)}`;
                    const totalQty = getProductTotalQty(product.id);
                    
                    return (
                      <div key={product.id} className="public-menu__item">
                        <div className="public-menu__item-main">
                          {product.image && (
                            <div className="public-menu__item-thumb">
                              <img src={product.image} alt={product.name} />
                            </div>
                          )}
                          <div className="public-menu__item-info">
                            <span className="public-menu__item-name">{product.name}</span>
                            {product.description && (
                              <span className="public-menu__item-desc">{product.description}</span>
                            )}
                            <span className="public-menu__item-price">
                              {displayPrice}
                            </span>
                          </div>
                        </div>
                        
                        {totalQty > 0 && !hasVariants ? (
                          <div className="public-menu__item-qty">
                            <button onClick={() => removeFromCart(product.id)}>−</button>
                            <span>{totalQty}</span>
                            <button onClick={() => addToCart(product)}>+</button>
                          </div>
                        ) : (
                          <button className="public-menu__item-add" onClick={() => addToCart(product)}>
                            {totalQty > 0 ? (
                              <div className="public-menu__badge-add">
                                <span>Agregar más</span>
                                <div className="public-menu__badge-count">{totalQty}</div>
                              </div>
                            ) : (
                              'Agregar'
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>

      </div>

      {/* BARRA DEL CARRITO (solo si hay items) */}
      {cartCount > 0 && (
        <div className="public-menu__cart-bar" onClick={() => setIsCartModalOpen(true)} style={{ cursor: 'pointer' }}>
          <div className="public-menu__cart-info">
            <div className="public-menu__cart-icon-wrapper">
              <span className="public-menu__cart-icon-large">🛒</span>
              <span className="public-menu__cart-badge">{cartCount}</span>
            </div>
            <div className="public-menu__cart-pulse">
              <span className="public-menu__cart-hint">¡Clic aquí para ver tu solicitud!</span>
              <span className="public-menu__cart-total">Total: MXN ${cartTotal.toFixed(2)}</span>
            </div>
          </div>
          <button
            className="public-menu__cart-checkout"
            onClick={(e) => { e.stopPropagation(); handleCheckoutClick(); }}
            disabled={sending}
          >
            {sending ? 'Cargando...' : 'Solicitar servicio'}
          </button>
        </div>
      )}

      {/* MODAL DE RESUMEN DEL CARRITO */}
      {isCartModalOpen && (
        <div className="public-menu__checkout-overlay" onClick={() => setIsCartModalOpen(false)}>
          <div className="public-menu__checkout-modal public-cart-modal" onClick={e => e.stopPropagation()}>
            <div className="public-menu__cart-modal-header">
              <h2>Tu Servicio</h2>
              <button className="public-menu__cart-close" onClick={() => setIsCartModalOpen(false)}>×</button>
            </div>
            
            <div className="public-cart-modal-body">
              {cartItems.length === 0 ? (
                <p style={{ textAlign: 'center', padding: '20px', color: '#666' }}>El carrito está vacío</p>
              ) : (
                <div className="public-cart-items-list">
                  {cartItems.map(([cartKey, item]) => (
                    <div key={cartKey} className="public-cart-item-row">
                      <div className="public-cart-item-info">
                        <div className="public-cart-item-name">{item.name}</div>
                        {item.modifiers && item.modifiers.length > 0 && (
                          <div style={{ fontSize: '0.75rem', color: '#6b7280', margin: '2px 0 4px 0' }}>
                            {item.modifiers.map((mod, idx) => (
                              <div key={idx}>+ {mod.qty > 1 ? `${mod.qty}x ` : ''}{mod.name} {Number(mod.price) > 0 ? `($${Number(mod.price).toFixed(2)})` : ''}</div>
                            ))}
                          </div>
                        )}
                        <div className="public-cart-item-price">${item.price.toFixed(2)} c/u</div>
                      </div>
                      
                      <div className="public-cart-item-controls">
                        <div className="public-cart-item-qty">
                          <button onClick={() => removeFromCart(cartKey)}>-</button>
                          <span>{item.qty}</span>
                          <button onClick={() => addToCart({ id: item.productId, name: item.name, price: item.price }, item.variantId ? { id: item.variantId } : null)}>+</button>
                        </div>
                        <div className="public-cart-item-subtotal">
                          ${(item.price * item.qty).toFixed(2)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="public-checkout-footer" style={{ borderTop: '1px solid #eee', marginTop: '10px', paddingTop: '15px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: '15px', fontSize: '1.2rem', fontWeight: 'bold' }}>
                <span>Subtotal:</span>
                <span>${cartTotal.toFixed(2)}</span>
              </div>
              <button 
                className="public-checkout-btn" 
                onClick={handleContinueFromCart}
                disabled={cartCount === 0}
              >
                Proceder al pago
              </button>
            </div>
          </div>
        </div>
      )}

      {/* COMPONENTES DE WIZARD DE CHECKOUT AQUI */}
      {/* Paso 1: Tipo */}
      {checkoutStep === 'type' && (
        <div className="public-menu__checkout-overlay">
          <div className="public-menu__checkout-modal">
            <div className="public-checkout-header">
              <button className="public-checkout-back" onClick={() => setCheckoutStep(null)}>❮</button>
              <h2>Tipo de servicio</h2>
            </div>
            <div className="public-checkout-section">
              <button 
                className={`public-checkout-opt ${orderType === 'domicilio' ? 'active' : ''}`}
                onClick={() => setOrderType('domicilio')}
              >
                A domicilio
              </button>
              <button 
                className={`public-checkout-opt ${orderType === 'llevar' ? 'active' : ''}`}
                onClick={() => setOrderType('llevar')}
              >
                Para llevar
              </button>
              <button 
                className={`public-checkout-opt ${orderType === 'local' ? 'active' : ''}`}
                onClick={() => setOrderType('local')}
              >
                Comer aquí
              </button>
            </div>
            <div className="public-checkout-footer">
              <button className="public-checkout-btn" onClick={() => {
                setCheckoutStep('login');
              }}>Continuar</button>
            </div>
          </div>
        </div>
      )}

      {/* Paso 2: Login */}
      {checkoutStep === 'login' && (
        <div className="public-menu__checkout-overlay">
          <div className="public-menu__checkout-modal">
            <div className="public-checkout-header">
              <button className="public-checkout-back" onClick={() => setCheckoutStep('type')}>❮</button>
              <h2>Mis datos</h2>
            </div>
            <div className="public-checkout-body">
              {customer && <div style={{ marginBottom: '16px', fontSize: '14px', color: '#0369a1', backgroundColor: '#e0f2fe', padding: '10px', borderRadius: '8px' }}>ℹ️ Estos son tus datos de tu última solicitud. Puedes editarlos si lo necesitas.</div>}
              {loginError && <div className="public-checkout-error">{loginError}</div>}
              <div className="public-checkout-field">
                <label>Número de teléfono</label>
                <input 
                  type="tel" 
                  placeholder="Ej: +529821234567" 
                  value={phoneInput} 
                  onChange={e => setPhoneInput(e.target.value)} 
                />
              </div>
              <div className="public-checkout-field">
                <label>Nombre(s) completo</label>
                <input 
                  type="text" 
                  placeholder="Ej: Juan Pérez" 
                  value={nameInput} 
                  onChange={e => setNameInput(e.target.value)} 
                />
              </div>
            </div>
            <div className="public-checkout-footer">
              <button className="public-checkout__confirm-btn" onClick={handleLoginSubmit} disabled={sending}>
                {sending ? 'Iniciando...' : 'Confirmar Solicitud'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Paso 3: Payment & Tips */}
      {checkoutStep === 'payment' && (
        <div className="public-menu__checkout-overlay">
          <div className="public-menu__checkout-modal">
            <div className="public-checkout-header">
              <button className="public-checkout-back" onClick={() => setCheckoutStep('login')}>❮</button>
              <h2>Método de Pago</h2>
            </div>
            <div className="public-checkout-body">
              <div style={{ marginBottom: '15px', padding: '10px', background: '#f8fafc', borderRadius: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <label style={{ fontSize: '14px', fontWeight: 'bold' }}>Propina (Opcional):</label>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <span style={{ marginRight: '4px', color: '#64748b' }}>$</span>
                    <input 
                      type="number" 
                      style={{ width: '80px', padding: '6px', borderRadius: '4px', border: '1px solid #cbd5e1' }} 
                      placeholder="0.00" 
                      value={tipInput} 
                      onChange={e => setTipInput(e.target.value)} 
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', marginTop: '12px', borderTop: '1px solid #e2e8f0', paddingTop: '12px' }}>
                  <label style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '8px' }}>Método de Pago:</label>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', background: paymentMethod === 'efectivo' ? '#dbeafe' : '#f1f5f9', padding: '8px 12px', borderRadius: '6px', border: `1px solid ${paymentMethod === 'efectivo' ? '#3b82f6' : '#cbd5e1'}`, flex: 1 }}>
                      <input 
                        type="radio" 
                        name="paymentMethod" 
                        value="efectivo" 
                        checked={paymentMethod === 'efectivo'} 
                        onChange={() => setPaymentMethod('efectivo')}
                        style={{ marginRight: '8px' }}
                      />
                      💵 Efectivo
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', background: paymentMethod === 'transferencia' ? '#dbeafe' : '#f1f5f9', padding: '8px 12px', borderRadius: '6px', border: `1px solid ${paymentMethod === 'transferencia' ? '#3b82f6' : '#cbd5e1'}`, flex: 1 }}>
                      <input 
                        type="radio" 
                        name="paymentMethod" 
                        value="transferencia" 
                        checked={paymentMethod === 'transferencia'} 
                        onChange={() => setPaymentMethod('transferencia')}
                        style={{ marginRight: '8px' }}
                      />
                      💳 Transferencia
                    </label>
                    {orderType !== 'domicilio' && (
                      <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', background: paymentMethod === 'tarjeta' ? '#dbeafe' : '#f1f5f9', padding: '8px 12px', borderRadius: '6px', border: `1px solid ${paymentMethod === 'tarjeta' ? '#3b82f6' : '#cbd5e1'}`, flex: 1 }}>
                        <input 
                          type="radio" 
                          name="paymentMethod" 
                          value="tarjeta" 
                          checked={paymentMethod === 'tarjeta'} 
                          onChange={() => setPaymentMethod('tarjeta')}
                          style={{ marginRight: '8px' }}
                        />
                        💳 Tarjeta
                      </label>
                    )}
                  </div>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', marginTop: '12px', borderTop: '1px solid #e2e8f0', paddingTop: '12px' }}>
                  <label style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '4px' }}>Cupón de descuento:</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input 
                      type="text" 
                      style={{ flex: 1, padding: '6px', borderRadius: '4px', border: '1px solid #cbd5e1', textTransform: 'uppercase' }} 
                      placeholder="Código" 
                      value={couponInput} 
                      onChange={e => setCouponInput(e.target.value.toUpperCase())} 
                      disabled={!!appliedCoupon}
                    />
                    {!appliedCoupon ? (
                      <button 
                        style={{ padding: '6px 12px', background: '#e2e8f0', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }} 
                        onClick={handleApplyCoupon}
                        disabled={validatingCoupon}
                      >
                        {validatingCoupon ? '...' : 'Aplicar'}
                      </button>
                    ) : (
                      <button 
                        style={{ padding: '6px 12px', background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }} 
                        onClick={() => { setAppliedCoupon(null); setCouponInput(''); }}
                      >
                        Quitar
                      </button>
                    )}
                  </div>
                  {couponError && <span style={{ color: '#dc2626', fontSize: '12px', marginTop: '4px' }}>{couponError}</span>}
                  {appliedCoupon && <span style={{ color: '#16a34a', fontSize: '12px', marginTop: '4px' }}>¡Descuento aplicado! (-${discountAmount.toFixed(2)})</span>}
                </div>
              </div>
            </div>
            <div className="public-checkout-footer" style={{ borderTop: '1px solid #eee', padding: '15px' }}>
              <div style={{ width: '100%', marginBottom: '12px', textAlign: 'center', fontSize: '1.2rem', fontWeight: 'bold' }}>
                Total a pagar: ${(cartTotal + tipAmount - discountAmount).toFixed(2)}
              </div>
              {orderType === 'domicilio' ? (
                <button 
                  className="public-checkout-btn" 
                  onClick={() => setCheckoutStep('address')}
                >
                  Siguiente: Ubicar en el Mapa
                </button>
              ) : (
                <button 
                  className="public-checkout-btn" 
                  onClick={sendFinalOrder} 
                  disabled={sending}
                >
                  {sending ? 'Enviando Solicitud...' : 'Confirmar Solicitud'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Paso 4: Address (Solo Domicilio) */}
      {checkoutStep === 'address' && (
        <div className="public-menu__checkout-overlay">
          <div className="public-menu__checkout-modal public-menu__checkout-modal--tall" style={{ display: 'flex', flexDirection: 'column', height: '90vh', maxHeight: '800px', width: '95vw', maxWidth: '600px', padding: 0, overflow: 'hidden' }}>
            <div className="public-checkout-header" style={{ padding: '15px', borderBottom: '1px solid #eee' }}>
              <button className="public-checkout-back" onClick={() => setCheckoutStep('payment')}>❮</button>
              <h2 style={{ margin: 0 }}>Ubica tu domicilio</h2>
            </div>
            
            <div className="public-checkout-body" style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: 0, overflowY: 'auto' }}>
              {/* Autocomplete Bar */}
              <div style={{ padding: '10px 15px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', zIndex: 20 }}>
                <label style={{ fontSize: '13px', fontWeight: 'bold', color: '#64748b', marginBottom: '4px', display: 'block' }}>Buscador inteligente</label>
                <GoogleAutocompleteInput 
                  onPlaceSelected={onPlaceSelected}
                  placeholder="Escribe tu calle o colonia y selecciona de la lista..."
                  className="public-checkout-address-input"
                />
              </div>

              {/* Full Map Area */}
              <div style={{ flex: 1, position: 'relative', minHeight: '200px' }}>
                <DeliveryMap
                  initialLat={storeSettings.business_address_lat || 19.3512}
                  initialLng={storeSettings.business_address_lng || -90.7226}
                  centerLat={customerLat}
                  centerLng={customerLng}
                  onLocationChange={handleMapLocationChange}
                />
              </div>

              {/* Address Details Area */}
              <div style={{ padding: '15px', background: '#fff', borderTop: '1px solid #e2e8f0' }}>
                <div className="public-checkout-gps-promo" style={{ marginBottom: '10px' }}>
                  <span>📍 Mueve el mapa si es necesario</span>
                  <p>Asegúrate que el pin rojo marque tu casa con precisión.</p>
                </div>
                
                <textarea
                  className="public-checkout-address-input"
                  placeholder="Calle y Colonia (Edita esto si falta tu número de casa)"
                  value={addressInput}
                  onChange={e => setAddressInput(e.target.value)}
                  rows={2}
                  style={{ marginBottom: '10px' }}
                ></textarea>

                <textarea
                  className="public-checkout-address-input public-checkout-references-input"
                  placeholder="Referencias de entrega: ej. casa azul de dos pisos, portón negro, entre calle 10 y 12..."
                  value={addressReferences}
                  onChange={e => setAddressReferences(e.target.value)}
                  rows={2}
                ></textarea>

                {deliveryFee > 0 && (
                  <div className="public-checkout-delivery-fee" style={{ marginTop: '12px', padding: '12px', background: '#f0fdf4', borderRadius: '8px', border: '1px solid #bbf7d0', color: '#166534', fontWeight: '600', textAlign: 'center' }}>
                    Costo de envío detectado: ${deliveryFee.toFixed(2)}
                  </div>
                )}
                {deliveryFee === 0 && customerLat && (
                  <div className="public-checkout-delivery-fee" style={{ marginTop: '12px', padding: '12px', background: '#fef2f2', borderRadius: '8px', border: '1px solid #fecaca', color: '#991b1b', fontWeight: '600', textAlign: 'center' }}>
                    Fuera de zona. Costo de envío: $0.00 (Podría rechazarse)
                  </div>
                )}
              </div>
            </div>

            <div className="public-checkout-footer" style={{ borderTop: '1px solid #eee', padding: '15px', background: '#fff' }}>
              <div style={{ width: '100%', marginBottom: '12px', textAlign: 'center', fontSize: '1.2rem', fontWeight: 'bold' }}>
                Total final: ${(cartTotal + deliveryFee + tipAmount - discountAmount).toFixed(2)}
              </div>
              <button 
                className="public-checkout-btn" 
                onClick={sendFinalOrder} 
                disabled={sending || addressInput.trim().length < 5}
              >
                {sending ? 'Enviando Solicitud...' : 'Confirmar dirección y solicitar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE ÉXITO */}
      {orderResult && (() => {
        const storeName = storeSettings.store_name || 'Mi Tienda';
        const waPhone = storeSettings.whatsapp_phone;
        const typeLabel = orderResult.orderType === 'domicilio' ? 'A domicilio' : orderResult.orderType === 'llevar' ? 'Para llevar' : 'En local';
        const msg = `🛒 *Nueva Solicitud - ${storeName}*\n\n` +
          `👤 *Cliente:* ${orderResult.customerName}\n` +
          `📍 *Tipo:* ${typeLabel}\n` +
          (orderResult.address ? `📍 *Dirección:* ${orderResult.address}\n` : '') +
          (orderResult.references ? `🏠 *Referencias:* ${orderResult.references}\n` : '') +
          `\n📦 *Productos:*\n${orderResult.items.join('\n')}\n\n` +
          `💰 *Total: MXN $${orderResult.total.toFixed(2)}*\n\n`;
        const whatsappUrl = waPhone
          ? `https://wa.me/52${waPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(msg)}`
          : null;

        return (
          <div className="public-menu__success">
            <div className="public-menu__success-card">
              <div className="public-menu__success-content">
                <div className="public-menu__success-icon">✅</div>
                <h2 className="public-menu__success-title">¡Solicitud enviada!</h2>
                <p className="public-menu__success-text">
                  Tu solicitud ha sido recibida.
                </p>
                
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      padding: '12px 20px',
                      margin: '16px 0',
                      background: '#25D366',
                      color: 'white',
                      borderRadius: '10px',
                      textDecoration: 'none',
                      fontWeight: 600,
                      fontSize: '0.95rem',
                    }}
                  >
                    📲 Confirmar por WhatsApp
                  </a>
                )}

                <button
                  className="public-menu__success-btn"
                  onClick={() => { setViewMode('menu'); window.scrollTo(0, 0); }}
                >
                  Hacer otra solicitud
                </button>
              </div>
            </div>
          </div>
        );
      })()}
      {/* MODAL DE VARIANTES */}
      {activeVariantProduct && (
        <div className="public-menu__variant-overlay">
          <div className="public-menu__variant-modal">
            
            <div className="public-menu__variant-header">
              <button className="public-menu__variant-back" onClick={() => setActiveVariantProduct(null)}>
                ❮
              </button>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                <h2 className="public-menu__variant-title" style={{ fontSize: '1.1rem', marginBottom: '2px' }}>{activeVariantProduct.name}</h2>
                <span style={{ color: '#6b7280', fontSize: '0.85rem' }}>
                  MXN ${Number(activeVariantProduct.price || 0).toFixed(2)}
                </span>
              </div>
            </div>
            
            <div className="public-menu__variant-body">
              <div className="public-menu__variant-section-header">
                <div className="public-menu__variant-instruction">
                  <h3>{activeVariantProduct.variants.title || 'ELIGE TU OPCIÓN'}</h3>
                  <span>Seleccione mínimo 1 opción</span>
                </div>
                <div className="public-menu__variant-badge-req">Requerido</div>
              </div>

              <div className="public-menu__variant-options">
                {activeVariantProduct.variants.options.filter(opt => opt.is_available !== false).map(opt => {
                  const qty = variantQtys[opt.id] || 0;
                  return (
                  <label key={opt.id} className="public-menu__variant-option">
                    <div className="public-menu__variant-option-info">
                      <span className="public-menu__variant-option-name">{opt.name}</span>
                      <span className="public-menu__variant-option-price">MXN ${Number(opt.price).toFixed(2)}</span>
                    </div>
                    <div className="public-menu__variant-actions">
                      {qty === 0 ? (
                        <button 
                          type="button"
                          className="public-menu__variant-add-btn"
                          onClick={() => setVariantQtys(prev => ({ ...prev, [opt.id]: 1 }))}
                        >
                          <Plus size={16} />
                        </button>
                      ) : (
                        <div className="public-menu__variant-qty-ctrl">
                          <button 
                            type="button"
                            className="public-menu__variant-qty-btn"
                            onClick={() => setVariantQtys(prev => ({ ...prev, [opt.id]: qty - 1 }))}
                          >
                            <Minus size={14} />
                          </button>
                          <span className="public-menu__variant-qty">{qty}</span>
                          <button 
                            type="button"
                            className="public-menu__variant-qty-btn"
                            onClick={() => setVariantQtys(prev => ({ ...prev, [opt.id]: qty + 1 }))}
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  </label>
                )})}
              </div>
            </div>

            <div className="public-menu__variant-footer">
              <button 
                className="public-menu__variant-btn-add"
                disabled={Object.values(variantQtys).reduce((sum, qty) => sum + qty, 0) === 0}
                onClick={() => {
                  Object.entries(variantQtys).forEach(([vId, qty]) => {
                    if (qty > 0) {
                      const variant = activeVariantProduct.variants.options.find(v => v.id === vId);
                      addToCart(activeVariantProduct, variant, null, qty);
                    }
                  });
                  setActiveVariantProduct(null);
                  setVariantQtys({});
                }}
              >
                {Object.values(variantQtys).reduce((sum, qty) => sum + qty, 0) > 0 ? 
                  `Agregar ${Object.values(variantQtys).reduce((sum, qty) => sum + qty, 0)} producto(s)` 
                  : 'Selecciona una opción'
                }
              </button>
            </div>

          </div>
        </div>
      )}

      {/* MODAL DE MODIFICADORES */}
      {activeModifierProduct && (() => {
        const { product, variant } = activeModifierProduct;
        const assocCategoryIds = productModifiers.filter(a => a.product_id === product.id).map(a => a.category_id);
        const categories = storeModifiers.filter(c => assocCategoryIds.includes(c.id));
        
        let basePrice = variant ? variant.price : product.price;
        let modsPrice = 0;
        
        // Calculate total selected price
        Object.entries(selectedModifiers).forEach(([catId, itemQtys]) => {
          const cat = categories.find(c => c.id === catId);
          if (cat) {
            Object.entries(itemQtys).forEach(([itemId, qty]) => {
              const item = cat.modifier_items.find(i => i.id === itemId);
              if (item) modsPrice += (Number(item.price) || 0) * qty;
            });
          }
        });
        
        const totalPrice = basePrice + modsPrice;
        
        const isValid = categories.every(cat => {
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

        return (
          <div className="public-menu__variant-overlay">
            <div className="public-menu__variant-modal" style={{ maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
              
              <div className="public-menu__variant-header">
                <button className="public-menu__variant-back" onClick={() => setActiveModifierProduct(null)}>
                  ❮
                </button>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                  <h2 className="public-menu__variant-title" style={{ fontSize: '1.1rem', marginBottom: '2px' }}>{product.name}</h2>
                  <span style={{ color: '#6b7280', fontSize: '0.85rem' }}>
                    MXN ${Number(basePrice).toFixed(2)}
                  </span>
                </div>
              </div>
              
              <div className="public-menu__variant-body" style={{ flex: 1, overflowY: 'auto', padding: 0 }}>
                {categories.map(cat => (
                  <div key={cat.id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                    <div className="public-menu__variant-section-header" style={{ padding: '16px' }}>
                      <div className="public-menu__variant-instruction">
                        <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: '#111827', margin: '0 0 4px 0' }}>{cat.name}</h3>
                        <span style={{ fontSize: '0.8rem', color: '#6b7280' }}>
                          {cat.selection_type === 'single' ? 'Seleccione 1 opción' : 'Seleccione varias opciones'}
                        </span>
                      </div>
                      {cat.is_required ? (
                        <div className="public-menu__variant-badge-req">Obligatorio</div>
                      ) : (
                        <div style={{ fontSize: '0.75rem', color: '#9ca3af', fontWeight: 500 }}>Opcional</div>
                      )}
                    </div>

                    <div className="public-menu__variant-options" style={{ padding: '0 16px 16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {(cat.modifier_items || []).filter(i => i.is_visible).map(item => {
                        const qty = (selectedModifiers[cat.id] || {})[item.id] || 0;
                        const isSelected = qty > 0;
                        return (
                          <div key={item.id} className="public-menu__variant-option" style={{ borderColor: isSelected ? '#0066ff' : '#e5e7eb', backgroundColor: isSelected ? '#f0f7ff' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', border: '1px solid', borderRadius: '8px', cursor: 'pointer' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1 }}>
                              <div style={{ display: 'flex', flexDirection: 'column' }}>
                                <span style={{ fontSize: '0.9rem', color: '#111827', fontWeight: isSelected ? 600 : 400 }}>{item.name}</span>
                                {Number(item.price) > 0 && (
                                  <span style={{ fontSize: '0.85rem', color: '#0066ff', fontWeight: 500 }}>+${Number(item.price).toFixed(2)}</span>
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
                                  style={{ width: '100px', padding: '8px 12px', background: isSelected ? '#0066ff' : '#f3f4f6', color: isSelected ? '#fff' : '#4b5563', border: 'none', borderRadius: '20px', cursor: 'pointer', fontWeight: 600, fontSize: '13px' }}
                                >
                                  {isSelected ? 'Seleccionado' : 'Seleccionar'}
                                </button>
                              ) : (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'white', padding: '4px', borderRadius: '20px', border: '1px solid #e5e7eb' }}>
                                  <button 
                                    onClick={(e) => { e.stopPropagation(); updateModifierQty(cat.id, item.id, -1); }}
                                    style={{ width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f3f4f6', border: 'none', borderRadius: '50%', cursor: 'pointer', color: '#4b5563', fontSize: '18px' }}
                                  >
                                    -
                                  </button>
                                  <span style={{ minWidth: '16px', textAlign: 'center', fontSize: '14px', fontWeight: 600, color: '#111827' }}>{qty}</span>
                                  <button 
                                    onClick={(e) => { e.stopPropagation(); updateModifierQty(cat.id, item.id, 1, item.max_qty || 1); }}
                                    style={{ width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#eff6ff', border: 'none', borderRadius: '50%', cursor: 'pointer', color: '#0066ff', fontSize: '18px', opacity: (qty >= (item.max_qty || 1) || Object.values(selectedModifiers[cat.id] || {}).reduce((a,b)=>a+b,0) >= (cat.max_selection || 999)) ? 0.5 : 1 }}
                                    disabled={qty >= (item.max_qty || 1) || Object.values(selectedModifiers[cat.id] || {}).reduce((a,b)=>a+b,0) >= (cat.max_selection || 999)}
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
              </div>

              <div className="public-menu__variant-footer" style={{ padding: '16px', background: 'white', borderTop: '1px solid #e5e7eb' }}>
                <button 
                  className="public-menu__variant-btn-add"
                  disabled={!isValid}
                  style={{ width: '100%', padding: '14px', borderRadius: '8px', background: isValid ? '#0066ff' : '#e5e7eb', color: isValid ? 'white' : '#9ca3af', fontWeight: 600, border: 'none' }}
                  onClick={() => {
                    // Gather selected modifiers objects
                    const chosenMods = [];
                    Object.entries(selectedModifiers).forEach(([catId, itemQtys]) => {
                      const cat = categories.find(c => c.id === catId);
                      if (cat) {
                        Object.entries(itemQtys).forEach(([itemId, qty]) => {
                          const item = cat.modifier_items.find(i => i.id === itemId);
                          if (item && qty > 0) {
                            chosenMods.push({ ...item, qty });
                          }
                        });
                      }
                    });
                    addToCart(product, variant, chosenMods);
                  }}
                >
                  {isValid ? `Agregar MXN $${totalPrice.toFixed(2)}` : 'Completa las opciones requeridas'}
                </button>
              </div>

            </div>
          </div>
        );
      })()}

        </>
      )}

    </div>
  );
}
