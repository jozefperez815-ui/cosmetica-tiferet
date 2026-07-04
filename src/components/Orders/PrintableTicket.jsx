import React from 'react';
import './PrintableTicket.css';
import { useSettings } from '../../contexts/SettingsContext';

const PrintableTicket = React.forwardRef(({ order }, ref) => {
  const { settings } = useSettings();

  if (!order) return null;

  const businessName = settings?.business_name || order.businessName || 'Mi Negocio';
  const businessAddress = settings?.business_address || 'Dirección no configurada';
  const orderDate = new Date(order.created_at || new Date());
  
  const dateStr = new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }).format(orderDate);

  const deliveryFee = parseFloat(order.delivery_fee || order.deliveryFee || 0);
  const discount = parseFloat(order.discount || 0);
  const total = parseFloat(order.total || 0);
  const isPaid = order.payment_status === 'paid';
  const paymentMethodStr = order.payment_method ? order.payment_method.toUpperCase() : 'NO ESPECIFICADO';

  let customerAddress = order.customer_address;
  if (order.customer_address_street) {
    customerAddress = `${order.customer_address_street} ${order.customer_address_ext_num || ''} ${order.customer_address_colonia || ''}`;
  }

  // Format Items
  const formatItems = (items) => {
    if (!Array.isArray(items)) return [];
    let result = [];
    items.forEach((item, idx) => {
      const itemQty = item.quantity || item.qty || 1;
      const modifiers = item.modifiers || item.selectedModifiers || [];
      
      const modsTotalUnitPrice = modifiers.reduce((sum, mod) => sum + (parseFloat(mod.price || 0) * (mod.qty || 1)), 0);
      let baseUnitPrice = parseFloat(item.price || item.unit_price || 0) - modsTotalUnitPrice;
      if (baseUnitPrice < 0) baseUnitPrice = 0;

      result.push({
        id: `item-${idx}`,
        qty: itemQty,
        name: item.name || item.product_name || 'Producto',
        price: baseUnitPrice * itemQty
      });
      
      modifiers.forEach((mod, mIdx) => {
        const modQty = mod.qty || 1;
        const modTotalQty = modQty * itemQty;
        const modNamePrefix = modTotalQty > 1 ? `x${modTotalQty} ` : '';
        result.push({
          id: `mod-${idx}-${mIdx}`,
          qty: '',
          name: `+ ${modNamePrefix}${mod.name}`,
          price: parseFloat(mod.price || 0) * modTotalQty
        });
      });
    });
    return result;
  };

  const formattedItems = formatItems(order.items || []);

  return (
    <div className="printable-ticket" ref={ref}>
      <div className="pt-header">
        <h2 className="pt-business-name">{businessName}</h2>
        <p className="pt-business-address">{businessAddress}</p>
      </div>

      <div className="pt-divider">........................................</div>

      <div className="pt-meta">
        <p className="pt-date">{dateStr}</p>
        <h1 className="pt-order-title">#{order.order_number || 'S/N'} - {order.type ? order.type.toUpperCase() : ''} - {order.source ? order.source.toUpperCase() : 'PDV'}</h1>
        <p className="pt-reference">{order.reference || `MX-${order.id?.substring(0,10) || '0000'}`}</p>
      </div>

      <div className="pt-divider">........................................</div>

      {(order.customer_name || order.customer_phone) && (
        <>
          <div className="pt-customer">
            {order.customer_name && <p>{order.customer_name}</p>}
            {order.customer_phone && <p>{order.customer_phone}</p>}
            {customerAddress && <p>{customerAddress.substring(0, 42)}</p>}
          </div>
          <div className="pt-divider">........................................</div>
        </>
      )}

      <div className="pt-items-list">
        {formattedItems.map(item => (
          <div key={item.id} className={`pt-item-row ${item.qty === '' ? 'pt-item-modifier' : ''}`}>
            <span className="pt-item-name">
              {item.qty !== '' ? `X${item.qty} ` : ''}{item.name}
            </span>
            <span className="pt-item-price">
              {item.price > 0 ? `MXN ${item.price.toFixed(2)}` : ''}
            </span>
          </div>
        ))}
      </div>

      <div className="pt-divider">........................................</div>

      <div className="pt-totals">
        <div className="pt-total-row">
          <span>Subtotal Productos:</span>
          <span>MXN {(order.items || []).filter(i => !i.isDeleted).reduce((sum, i) => sum + ((parseFloat(i.price || 0)) * (i.quantity || 1)), 0).toFixed(2)}</span>
        </div>
        {deliveryFee > 0 ? (
          <div className="pt-total-row">
            <span>Costo de envío:</span>
            <span>MXN {deliveryFee.toFixed(2)}</span>
          </div>
        ) : (
          <div className="pt-total-row">
            <span>Entrega:</span>
            <span>MXN 0.00</span>
          </div>
        )}
        {discount > 0 && (
          <div className="pt-total-row">
            <span>Descuento:</span>
            <span>-MXN {discount.toFixed(2)}</span>
          </div>
        )}
        <div className="pt-total-row pt-total-final">
          <strong>Total a pagar:</strong>
          <strong>MXN {total.toFixed(2)}</strong>
        </div>
        
        {/* Partial Payments Section */}
        {order.partial_payments && order.partial_payments.length > 0 && (
          <div className="pt-partial-payments">
            {order.partial_payments.map((p, idx) => (
              <div key={idx} className="pt-total-row" style={{ fontWeight: 'normal', fontSize: '13px' }}>
                <span style={{ textTransform: 'capitalize' }}>
                  {p.method} {p.amount.toFixed(2)} (monto recibido {p.given?.toFixed(2) || p.amount.toFixed(2)})
                </span>
                <span></span>
              </div>
            ))}
          </div>
        )}

        <div className="pt-divider">........................................</div>
      </div>

      <div className="pt-payment-info">
        <p style={{ fontStyle: 'italic', marginBottom: '8px' }}>Este documento no tiene valor fiscal.</p>
        <div className="pt-divider">........................................</div>
        <p>Estado de pago: {isPaid ? 'Pagado' : (order.payment_status === 'partial' ? 'Pago parcial' : 'Pendiente de pago')}</p>
        
        {(!order.partial_payments || order.partial_payments.length === 0) && (
          <>
            <p>Método: {paymentMethodStr}</p>
            {order.amount_tendered && order.payment_method === 'efectivo' && (
              <>
                <p>Dinero Recibido: ${order.amount_tendered.toFixed(2)}</p>
                <p>Su Cambio: ${order.change ? order.change.toFixed(2) : '0.00'}</p>
              </>
            )}
          </>
        )}
      </div>

      <div className="pt-footer">
        <p>¡Gracias por su compra!</p>
      </div>
    </div>
  );
});

export default PrintableTicket;
