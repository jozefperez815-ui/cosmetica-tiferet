import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Plus, Minus } from 'lucide-react';
import './JointStorePage.css';

const API_BASE = '/api';

export default function JointStorePage() {
  const { storeSlug } = useParams();
  
  const [storeData, setStoreData] = useState(null); // { store, sellers, categories, products }
  const [storeSettings, setStoreSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState({}); // { cartKey: { name, price, qty, productId, variantId, sellerId } }
  const [sending, setSending] = useState(false);
  const [orderResult, setOrderResult] = useState(null);
  const [activeVariantProduct, setActiveVariantProduct] = useState(null);
  const [variantQtys, setVariantQtys] = useState({});

  // Filtros
  const [selectedSeller, setSelectedSeller] = useState('all');

  // Checkout States
  const [checkoutStep, setCheckoutStep] = useState(null); // null, 'checkout'
  // Custom fields answers: { fieldName: answer }
  const [checkoutAnswers, setCheckoutAnswers] = useState({});

  const loadStore = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await fetch(`${API_BASE}/joint-stores/slug/${storeSlug}`);
      if (!res.ok) {
        throw new Error('Tienda no encontrada');
      }
      const data = await res.json();
      setStoreData(data);
    } catch (err) {
      console.error('Error cargando tienda conjunta:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const getStoreId = async () => {
    if (storeSlug && storeSlug !== 'default') {
      const { data: slugData } = await supabase
        .from('settings')
        .select('store_id')
        .eq('key', 'store_slug')
        .eq('value', storeSlug)
        .maybeSingle();
      if (slugData?.store_id) return slugData.store_id;
      return storeSlug;
    }

    const { data } = await supabase
      .from('settings')
      .select('store_id')
      .limit(1)
      .maybeSingle();
    return data?.store_id || 'default';
  };

  const loadSettings = async () => {
    try {
      const res = await fetch(`${API_BASE}/settings`);
      const data = await res.json();
      setStoreSettings(data);
    } catch (err) {}
  };

  useEffect(() => {
    loadStore();
    loadSettings();

    const intervalId = setInterval(() => {
      loadStore(true);
      loadSettings();
    }, 3000);

    return () => clearInterval(intervalId);
  }, [storeSlug]);

  if (loading) {
    return (
      <div className="joint-store" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: '#94a3b8', fontSize: '16px' }}>Cargando tienda...</p>
      </div>
    );
  }

  if (!storeData || !storeData.store) {
    return (
      <div className="joint-store" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: '#94a3b8', fontSize: '16px' }}>Tienda no encontrada o no disponible.</p>
      </div>
    );
  }

  const { store, sellers, categories, products } = storeData;

  // Filtrar productos
  let visibleProducts = products;
  if (selectedSeller !== 'all') {
    visibleProducts = products.filter(p => p.user_id === selectedSeller);
  }

  // Agrupar productos por categoría para renderizar
  const categoriesWithProducts = categories.map(c => ({
    ...c,
    products: visibleProducts.filter(p => p.category_id === c.id)
  })).filter(c => c.products.length > 0);

  const getCartKey = (productId, variantId, selectedMods) => variantId ? `${productId}|${variantId}` : productId;

  const addToCart = (product, variant = null, selectedMods = null, addQty = 1) => {
    if (!variant && product.variants?.options && product.variants.options.length > 0) {
      setActiveVariantProduct(product);
      setVariantQtys({});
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
          sellerId: product.user_id
        } 
      };
    });
    if (activeVariantProduct) setActiveVariantProduct(null);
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

  const getProductTotalQty = (productId) => {
    return Object.values(cart).reduce((sum, item) => item.productId === productId ? sum + item.qty : sum, 0);
  };

  const cartItems = Object.entries(cart);
  const cartCount = cartItems.reduce((sum, [, item]) => sum + item.qty, 0);
  const cartTotal = cartItems.reduce((sum, [, item]) => sum + (item.price * item.qty), 0);

  // Obtener los IDs de los vendedores que están en el carrito
  const sellersInCart = [...new Set(cartItems.map(([, item]) => item.sellerId))];

  // Unique fields for checkout based on cart
  const allRequiredFields = [...new Set(
    sellersInCart.flatMap(sellerId => {
      const s = sellers.find(s => s.user_id === sellerId);
      return s?.checkout_fields || [];
    })
  )];

  const handleCheckoutClick = () => {
    const saved = localStorage.getItem('joint_store_checkout');
    if (saved) {
      setCheckoutAnswers(JSON.parse(saved));
    }
    setCheckoutStep('checkout');
  };

  const handleFieldChange = (field, value) => {
    setCheckoutAnswers(prev => ({ ...prev, [field]: value }));
  };

  const sendFinalOrders = async () => {
    // Validate required fields
    for (const field of allRequiredFields) {
      if (!checkoutAnswers[field] || !checkoutAnswers[field].trim()) {
        alert(`Por favor llena el campo: ${field}`);
        return;
      }
    }

    setSending(true);
    try {
      localStorage.setItem('joint_store_checkout', JSON.stringify(checkoutAnswers));

      const customerName = checkoutAnswers['Nombre'] || checkoutAnswers['Nombre completo'] || 'Cliente Web';
      const customerPhone = checkoutAnswers['Teléfono'] || checkoutAnswers['Telefono'] || null;
      
      const notesLines = Object.entries(checkoutAnswers).map(([key, val]) => `${key}: ${val}`);
      const finalNotes = notesLines.join(' | ');

      // Create one order per seller
      const ordersToCreate = sellersInCart.map(sellerId => {
        const items = cartItems
          .filter(([, item]) => item.sellerId === sellerId)
          .map(([, item]) => ({
            product_name: item.name,
            quantity: item.qty,
            price: item.price,
          }));

        const total = items.reduce((sum, i) => sum + (i.price * i.quantity), 0);
        
        return {
          type: 'mostrador',
          source: 'web',
          total,
          customer_name: customerName,
          customer_phone: customerPhone,
          customer_address_notes: finalNotes,
          seller_id: sellerId,
          items,
        };
      });

      // Send all orders to API
      const promises = ordersToCreate.map(orderData => 
        fetch(`${API_BASE}/orders`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(orderData)
        }).then(r => r.json())
      );

      const results = await Promise.all(promises);

      // Build order summary for WhatsApp
      const orderSummaries = ordersToCreate.map((orderData, idx) => {
        const sellerInfo = sellers.find(s => s.user_id === orderData.seller_id);
        return {
          sellerName: sellerInfo?.seller_name || 'Vendedor',
          sellerPhone: sellerInfo?.seller_phone || null,
          items: orderData.items,
          total: orderData.total,
          customerName: customerName,
          customerData: checkoutAnswers,
          orderNumber: results[idx]?.order_number || null,
        };
      });

      setOrderResult({ multiple: promises.length > 1, summaries: orderSummaries });
      setCart({});
      setCheckoutStep(null);
    } catch (err) {
      console.error('Error enviando pedidos:', err);
      alert('Error al enviar el pedido. Inténtalo de nuevo.');
    } finally {
      setSending(false);
    }
  };

  const scrollToCategory = (categoryId) => {
    const el = document.getElementById(`category-${categoryId}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="joint-store">
      {/* HERO */}
      <div className="joint-store__hero">
        <h1 className="joint-store__store-name">{store.name}</h1>
        <p className="joint-store__store-desc">Tienda Conjunta</p>
        <div className={`joint-store__status ${storeSettings.accept_orders === 'false' ? 'joint-store__status--closed' : 'joint-store__status--open'}`}>
          <div className="joint-store__status-dot"></div>
          {storeSettings.accept_orders === 'false' ? 'Cerrado en este momento' : 'Abierto ahora'}
        </div>
      </div>

      {storeSettings.accept_orders === 'false' ? (
        <div className="joint-store__layout" style={{ display: 'block' }}>
          <div className="joint-store__closed-message">
            <h2>Cerrado en este momento</h2>
            <p>Lo sentimos, no estamos aceptando pedidos por el momento. Te invitamos a regresar más tarde.</p>
          </div>
        </div>
      ) : (
        <>
          {/* FILTER BAR */}
      <div className="joint-store__filters">
        <button 
          className={`joint-store__filter-btn ${selectedSeller === 'all' ? 'active' : ''}`}
          onClick={() => setSelectedSeller('all')}
        >
          Todos los Vendedores
        </button>
        {sellers.map(s => (
          <button 
            key={s.user_id}
            className={`joint-store__filter-btn ${selectedSeller === s.user_id ? 'active' : ''}`}
            onClick={() => setSelectedSeller(s.user_id)}
          >
            {s.seller_name || 'Vendedor'}
          </button>
        ))}
      </div>

      <div className="joint-store__layout">
        <div className="joint-store__sidebar">
          <h3 className="joint-store__sidebar-title">Categorías</h3>
          <ul className="joint-store__sidebar-list">
            {categoriesWithProducts.map(category => (
              <li key={category.id}>
                <button 
                  className="joint-store__sidebar-link"
                  onClick={() => scrollToCategory(category.id)}
                >
                  {category.name}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="joint-store__content">
          {categoriesWithProducts.length === 0 && (
            <p style={{ padding: '20px', color: '#94a3b8' }}>No hay productos para mostrar.</p>
          )}

          {categoriesWithProducts.map(category => (
            <div key={category.id} id={`category-${category.id}`} className="joint-store__category">
              <h2 className="joint-store__category-name">{category.name}</h2>
              <div className="joint-store__items">
                {category.products.map(product => {
                  const hasVariants = product.variants?.options && product.variants.options.length > 0;
                  const displayPrice = hasVariants ? 'Variantes' : `MXN $${Number(product.price || 0).toFixed(2)}`;
                  const totalQty = getProductTotalQty(product.id);
                  const sellerInfo = sellers.find(s => s.user_id === product.user_id);
                  
                  return (
                    <div key={product.id} className="joint-store__item">
                      <div className="joint-store__item-main">
                        {product.image && (
                          <div className="joint-store__item-thumb">
                            <img src={product.image} alt={product.name} />
                          </div>
                        )}
                        <div className="joint-store__item-info">
                          <span className="joint-store__item-name">{product.name}</span>
                          <span className="joint-store__item-seller">por {sellerInfo?.seller_name || 'Vendedor'}</span>
                          <span className="joint-store__item-price">{displayPrice}</span>
                        </div>
                      </div>
                      
                      {totalQty > 0 && !hasVariants ? (
                        <div className="joint-store__item-qty">
                          <button onClick={() => removeFromCart(product.id)}>−</button>
                          <span>{totalQty}</span>
                          <button onClick={() => addToCart(product)}>+</button>
                        </div>
                      ) : (
                        <button className="joint-store__item-add" onClick={() => addToCart(product)}>
                          {totalQty > 0 ? (
                            <div className="joint-store__badge-add">
                              <span>+</span>
                              <div className="joint-store__badge-count">{totalQty}</div>
                            </div>
                          ) : '+'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {cartCount > 0 && (
        <div className="joint-store__cart-bar">
          <div className="joint-store__cart-info">
            <span className="joint-store__cart-count">{cartCount} producto(s)</span>
            <span className="joint-store__cart-total">MXN ${cartTotal.toFixed(2)}</span>
          </div>
          <button
            className="joint-store__cart-btn"
            onClick={handleCheckoutClick}
            disabled={sending}
          >
            {sending ? 'Enviando...' : '🛒 Hacer pedido'}
          </button>
        </div>
      )}

      {/* Checkout Unified Step */}
      {checkoutStep === 'checkout' && (
        <div className="joint-store__checkout-overlay">
          <div className="joint-store__checkout-modal" style={{ maxHeight: '80vh', overflowY: 'auto' }}>
            <div className="public-checkout-header">
              <button className="public-checkout-back" onClick={() => setCheckoutStep(null)}>❮</button>
              <h2>Datos de Entrega</h2>
            </div>
            <div className="public-checkout-body">
              <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
                Por favor, llena los siguientes datos para procesar tu pedido.
              </p>
              
              {allRequiredFields.map(field => (
                <div key={field} className="public-checkout-field" style={{ marginBottom: '16px' }}>
                  <label>{field}</label>
                  <input 
                    type="text" 
                    placeholder={`Escribe ${field}`}
                    value={checkoutAnswers[field] || ''}
                    onChange={e => handleFieldChange(field, e.target.value)}
                  />
                </div>
              ))}
            </div>
            <div className="public-checkout-footer">
              <button className="public-checkout-btn" onClick={sendFinalOrders} disabled={sending}>
                {sending ? 'Enviando...' : 'Confirmar Pedido'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success Modal */}
      {orderResult && (
        <div className="public-menu__success" style={{ zIndex: 10000 }}>
          <div className="public-menu__success-card">
            <div className="public-menu__success-icon">✅</div>
            <h2 className="public-menu__success-title">¡Pedido enviado!</h2>
            <p className="public-menu__success-text">
              Tu pedido ha sido recibido por {orderResult.multiple ? 'los vendedores' : 'el vendedor'}.
            </p>
            
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: '12px 0 16px' }}>
              Confirma tu pedido por WhatsApp para que el vendedor te contacte:
            </p>

            {orderResult.summaries?.map((summary, idx) => {
              const itemsText = summary.items.map(i => `  • ${i.quantity}x ${i.product_name} ($${(i.price * i.quantity).toFixed(2)})`).join('\n');
              const dataText = Object.entries(summary.customerData || {}).map(([k, v]) => `${k}: ${v}`).join('\n');
              const msg = `🛒 *Nuevo Pedido - ${store.name}*\n\n` +
                `👤 *Cliente:* ${summary.customerName}\n` +
                `${dataText}\n\n` +
                `📦 *Productos:*\n${itemsText}\n\n` +
                `💰 *Total: MXN $${summary.total.toFixed(2)}*\n\n` +
                (summary.orderNumber ? `📋 Pedido #${summary.orderNumber}` : '');
              
              const whatsappUrl = summary.sellerPhone 
                ? `https://wa.me/${summary.sellerPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(msg)}`
                : null;

              return (
                <div key={idx} style={{ marginBottom: '10px' }}>
                  {whatsappUrl ? (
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
                        background: '#25D366',
                        color: 'white',
                        borderRadius: '10px',
                        textDecoration: 'none',
                        fontWeight: 600,
                        fontSize: '0.95rem',
                      }}
                    >
                      📲 Confirmar con {summary.sellerName}
                    </a>
                  ) : (
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {summary.sellerName} no tiene WhatsApp configurado.
                    </p>
                  )}
                </div>
              );
            })}

            <br />
            <button
              className="public-menu__success-close"
              onClick={() => setOrderResult(null)}
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {/* MODAL DE VARIANTES */}
      {activeVariantProduct && (
        <div className="public-menu__variant-overlay">
          <div className="public-menu__variant-modal">
            
            <div className="public-menu__variant-header">
              <button className="public-menu__variant-back" onClick={() => setActiveVariantProduct(null)}>
                ❮
              </button>
              <h2 className="public-menu__variant-title">{activeVariantProduct.name}</h2>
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

        </>
      )}

    </div>
  );
}
