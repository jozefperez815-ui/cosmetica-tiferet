import { useState, useEffect, useRef } from 'react';
import {
  X,
  User,
  Phone,
  MapPin,
  Clock,
  Printer,
  DollarSign,
  Check,
  CheckSquare,
  CreditCard,
  Banknote,
  MoreVertical,
  XCircle,
  Trash2,
  ChefHat,
  ShoppingBag,
  StickyNote,
  Pencil,
  Plus,
  CheckCircle2
} from 'lucide-react';
import { orderStatuses, paymentStatuses } from '../../data/ordersData';
import './OrderDetailsPanel.css';
import PaymentModal from './PaymentModal';

function ElapsedTime({ createdAt }) {
  const [elapsed, setElapsed] = useState('');

  useEffect(() => {
    if (!createdAt) return;
    const start = new Date(createdAt).getTime();

    const update = () => {
      const now = Date.now();
      const diffSecs = Math.floor((now - start) / 1000);
      if (diffSecs < 0) return setElapsed('0m');
      
      const hours = Math.floor(diffSecs / 3600);
      const minutes = Math.floor((diffSecs % 3600) / 60);
      
      if (hours > 0) {
        setElapsed(`${hours}h ${minutes}m`);
      } else {
        setElapsed(`${minutes}m`);
      }
    };

    update();
    const interval = setInterval(update, 60000);
    return () => clearInterval(interval);
  }, [createdAt]);

  return <span style={{ color: 'var(--danger-color)', fontWeight: 600 }}>{elapsed}</span>;
}

export default function OrderDetailsPanel({
  order,
  onClose,
  onStatusChange,
  onPaymentChange,
  onFinalize,
  onPrint,
  onCancel,
  onDelete,
  onEdit,
  onNewOrderForTable,
  onAccept,
  onCancelItem,
  onSavePayment,
  initialPaymentView = false
}) {
  const [showPaymentView, setShowPaymentView] = useState(initialPaymentView || false);
  const [printMenuOpen, setPrintMenuOpen] = useState(false);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  
  const printMenuRef = useRef(null);
  const statusMenuRef = useRef(null);
  const moreMenuRef = useRef(null);

  useEffect(() => {
    setShowPaymentView(initialPaymentView);
  }, [initialPaymentView]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (printMenuRef.current && !printMenuRef.current.contains(event.target)) {
        setPrintMenuOpen(false);
      }
      if (statusMenuRef.current && !statusMenuRef.current.contains(event.target)) {
        setStatusMenuOpen(false);
      }
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target)) {
        setMoreMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!order) return null;

  const totalItems = order.items?.reduce((sum, i) => sum + i.quantity, 0) || 0;
  // Solo los activos para el subtotal visual
  const activeItems = order.items?.filter(i => !i.isDeleted) || [];
  const subtotal = activeItems.reduce((sum, i) => sum + (i.price * i.quantity), 0);

  return (
    <div className="order-details-overlay" onClick={onClose}>
      <div className="order-details-panel" onClick={(e) => e.stopPropagation()}>
        {showPaymentView ? (
          <PaymentModal
            inline={true}
            total={order.total}
            defaultMethod={order.payment_method || 'efectivo'}
            order={order}
            onClose={() => setShowPaymentView(false)}
            onAddPartialPayment={(payments) => {
              if (onSavePayment) {
                const validPayments = payments.filter(p => p.status !== 'annulled');
                const totalPaid = validPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
                const newStatus = totalPaid >= order.total ? 'paid' : (totalPaid > 0 ? 'partial' : 'unpaid');
                
                // Call onSavePayment with the updated payments array, but don't finalize
                onSavePayment(order.id, {
                  payment_status: newStatus,
                  payment_method: payments[payments.length - 1]?.method || 'efectivo',
                  payments: payments,
                  actionType: 'partial_payment'
                });
              }
            }}
            onSave={async (details) => {
              if (onSavePayment) {
                await onSavePayment(order.id, details);
              }
              setShowPaymentView(false);
            }}
          />
        ) : (
          <>
        {/* Header */}
      <div className="odp-header-wrapper">
        <div className="odp-header-top">
          <span className="odp-order-num">#{order.order_number}</span>
          <span className="odp-type-badge">{order.type}</span>
          <span className="odp-status-badge">{orderStatuses[order.status]?.label || order.status}</span>
          <div className="odp-header-actions">
            {onEdit && (
              <button className="odp-btn-edit" onClick={() => onEdit(order)} title="Editar pedido">
                <Pencil size={18} />
              </button>
            )}
            <button className="odp-close" onClick={onClose}><X size={20} /></button>
          </div>
        </div>
        <div className="odp-header-date">
          <span className="odp-date-badge">{order.source?.toUpperCase() || 'PDV'}</span>
          <span>{new Date(order.created_at).toLocaleString()}</span>
          <span className="odp-timer">
            <Clock size={14} /> <ElapsedTime createdAt={order.created_at} /> transcurrido
          </span>
        </div>
      </div>

      {/* Customer Info */}
      <div className="odp-customer">
        {order.customer_name && (
          <div className="odp-customer-row">
            <User size={16} /> <span>{order.customer_name}</span>
          </div>
        )}
        {order.customer_phone && (
          <div className="odp-customer-row">
            <Phone size={16} /> <span>{order.customer_phone}</span>
          </div>
        )}
        {order.customer_address && (
          <div className="odp-customer-row odp-customer-address">
            <MapPin size={16} />
            <div>
              <span>{order.customer_address}</span>
              {order.customer_address_notes && <div className="odp-customer-notes">{order.customer_address_notes}</div>}
            </div>
          </div>
        )}
      </div>

      {/* Order Notes */}
      {order.notes && (
        <div className="odp-notes">
          <strong>Notas del pedido:</strong>
          <p>{order.notes}</p>
        </div>
      )}

      {/* Items */}
      <div className="odp-items-header">
        <button className="odp-btn-add-products" onClick={() => onEdit && onEdit(order)}>
          <Plus size={14} /> Productos
        </button>
        <button className="odp-btn-kitchen" onClick={() => onPrint && onPrint('kitchen')}>
          <ChefHat size={14} /> Cocina
        </button>
      </div>

      <div className="odp-items-list">
        {order.items?.map((item, idx) => (
          <div key={idx} className={`odp-item-container ${item.isDeleted ? 'odp-item-deleted' : ''}`} style={item.isDeleted ? { opacity: 0.5, textDecoration: 'line-through' } : {}}>
            <div className="odp-item">
              <span className="odp-item-qty">{item.quantity}</span>
              <div style={{ display: 'flex', flexDirection: 'column', flex: 1, paddingLeft: '8px', paddingRight: '8px' }}>
                <span className="odp-item-name">{item.product_name || item.name}</span>
                {item.modifiers && item.modifiers.length > 0 && (
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px', lineHeight: '1.2' }}>
                    {item.modifiers.map((m, i) => (
                      <div key={i}>+ {m.qty > 1 ? `${m.qty}x ` : ''}{m.name}</div>
                    ))}
                  </div>
                )}
              </div>
              <span className="odp-item-price">{(item.price * item.quantity).toFixed(2)}</span>
              {onCancelItem && !item.isDeleted && (
                <button 
                  className="odp-btn-cancel-item" 
                  onClick={() => onCancelItem(order, idx)}
                  style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0 4px' }}
                  title="Eliminar producto"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
            {item.notes && (
              <div className="odp-item-note">
                <StickyNote size={12} /> {item.notes}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="odp-footer">
        <div className="odp-totals">
          <div className="odp-total-row">
            <span>Subtotal Productos</span>
            <span>{subtotal.toFixed(2)}</span>
          </div>
          {order.type === 'domicilio' && (
            <div className="odp-total-row">
              <span>Entrega</span>
              <span>{order.delivery_fee?.toFixed(2) || '0.00'}</span>
            </div>
          )}
          <div className="odp-total-row odp-total-main" style={{ alignItems: 'flex-start' }}>
            <div 
              style={{ display: 'flex', flexDirection: 'column', gap: '4px', cursor: 'pointer', padding: '6px', margin: '-6px', borderRadius: '6px', transition: 'background-color 0.2s' }}
              onClick={() => setShowPaymentView(true)}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-hover)'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
              title="Ver o agregar pagos parciales"
            >
              <span className={`odp-payment-badge odp-payment-${order.payment_status}`}>
                {order.payment_status === 'partial' ? 'Pago parcial' : paymentStatuses[order.payment_status]?.label}
              </span>
              
              {/* Partial Payments Summary */}
              {order.partial_payments && order.partial_payments.length > 0 && order.payment_status !== 'paid' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  {order.partial_payments.length > 1 && <span>{order.partial_payments.length}</span>}
                  <DollarSign size={14} />
                  <span>{order.partial_payments.length === 1 ? order.partial_payments[0].method : ''} {order.partial_payments.reduce((sum, p) => sum + (p.amount || 0), 0).toFixed(2)}</span>
                </div>
              )}
            </div>

            <div className="odp-total-right">
              <span className="odp-total-label">Total </span>
              <span className="odp-total-amount">MXN {order.total.toFixed(2)}</span>
              <div className="odp-print-menu-wrap" ref={printMenuRef}>
                <button className="odp-btn-print-inline" onClick={() => setPrintMenuOpen(!printMenuOpen)}>
                  <Printer size={18} />
                </button>
                {printMenuOpen && (
                  <div className="odp-print-dropdown">
                    <button className="odp-print-dropdown-item" onClick={() => { onPrint('customer'); setPrintMenuOpen(false); }}>
                      <ShoppingBag size={14} />
                      <span>Imprimir ticket de cliente</span>
                    </button>
                    <button className="odp-print-dropdown-item" onClick={() => { onPrint('kitchen'); setPrintMenuOpen(false); }}>
                      <ChefHat size={14} />
                      <span>Imprimir ticket de cocina</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="odp-actions">
          {order.status === 'pending' && order.type !== 'mesas' ? (
            <div style={{ display: 'flex', gap: '8px', width: '100%', flexDirection: 'column' }}>
              <button 
                className="odp-btn" 
                style={{ width: '100%', backgroundColor: '#22c55e', color: 'white', justifyContent: 'center', fontSize: '16px', fontWeight: 'bold', padding: '12px' }}
                onClick={() => onAccept && onAccept(order)}
              >
                <Check size={20} style={{ marginRight: '8px' }} /> Aceptar e Imprimir
              </button>
              <button 
                className="odp-btn-danger" 
                style={{ width: '100%', justifyContent: 'center', padding: '10px' }}
                onClick={() => { onCancel(order.id); onClose(); }}
              >
                <XCircle size={16} style={{ marginRight: '8px' }} /> Denegar Pedido
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '100%' }}>
              <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
                <div style={{ position: 'relative', flex: 1 }} ref={statusMenuRef}>
                  <button
                    className="odp-action-btn-outline odp-action-btn-outline--status"
                    style={{ width: '100%' }}
                    onClick={(e) => { e.stopPropagation(); setStatusMenuOpen(!statusMenuOpen); }}
                    title="Cambiar estado"
                  >
                    {order.status === 'pending' && <Clock size={16} />}
                    {order.status === 'preparation' && <ChefHat size={16} />}
                    {order.status === 'ready' && <CheckCircle2 size={16} />}
                    {order.status === 'delivered' && <CheckCircle2 size={16} />}
                    <span>Estado</span>
                  </button>
                  {statusMenuOpen && (
                    <div className="odp-print-dropdown" style={{ bottom: '100%', top: 'auto', left: 0, marginBottom: '8px', minWidth: '150px' }}>
                      <button 
                        className={`odp-print-dropdown-item ${['preparation', 'ready', 'delivered'].includes(order.status) ? 'selected' : ''}`}
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          const isSelected = ['preparation', 'ready', 'delivered'].includes(order.status);
                          if (onStatusChange) onStatusChange(order.id, isSelected ? 'pending' : 'preparation');
                          setStatusMenuOpen(false);
                        }}
                      >
                        <CheckCircle2 size={16} style={{ color: ['preparation', 'ready', 'delivered'].includes(order.status) ? 'var(--primary-color)' : 'var(--text-muted)' }} />
                        <span>En preparación</span>
                      </button>
                      <button 
                        className={`odp-print-dropdown-item ${['ready', 'delivered'].includes(order.status) ? 'selected' : ''}`}
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          const isSelected = ['ready', 'delivered'].includes(order.status);
                          if (onStatusChange) onStatusChange(order.id, isSelected ? 'preparation' : 'ready');
                          setStatusMenuOpen(false);
                        }}
                      >
                        <CheckCircle2 size={16} style={{ color: ['ready', 'delivered'].includes(order.status) ? 'var(--primary-color)' : 'var(--text-muted)' }} />
                        <span>Listo</span>
                      </button>
                      <button 
                        className={`odp-print-dropdown-item ${order.status === 'delivered' ? 'selected' : ''}`}
                        onClick={(e) => { 
                          e.stopPropagation(); 
                          const isSelected = order.status === 'delivered';
                          if (onStatusChange) onStatusChange(order.id, isSelected ? 'ready' : 'delivered');
                          setStatusMenuOpen(false);
                        }}
                      >
                        <CheckCircle2 size={16} style={{ color: order.status === 'delivered' ? 'var(--primary-color)' : 'var(--text-muted)' }} />
                        <span>Entregado</span>
                      </button>
                    </div>
                  )}
                </div>
                
                <button 
                  className="odp-action-btn-outline odp-action-btn-outline--pay" 
                  style={{ flex: 1 }}
                  onClick={() => setShowPaymentView(true)}
                >
                  <DollarSign size={16} /> <span>Pago</span>
                </button>
                
                <button 
                  className="odp-action-btn-solid--finalize" 
                  style={{ flex: 1 }}
                  onClick={() => { if (onFinalize) onFinalize(order.id); }}
                >
                  <Check size={16} /> <span>Finalizar</span>
                </button>
                
                <div style={{ position: 'relative' }} ref={moreMenuRef}>
                  <button 
                    className="odp-action-btn-outline odp-action-btn-outline--more" 
                    onClick={(e) => { e.stopPropagation(); setMoreMenuOpen(!moreMenuOpen); }}
                  >
                    <MoreVertical size={16} />
                  </button>
                  {moreMenuOpen && (
                    <div className="odp-print-dropdown" style={{ bottom: '100%', top: 'auto', right: 0, marginBottom: '8px' }}>
                      <button className="odp-print-dropdown-item" onClick={() => { onCancel(order.id); setMoreMenuOpen(false); onClose(); }}>
                        <XCircle size={14} />
                        <span>Cancelar</span>
                      </button>
                      <button className="odp-print-dropdown-item" style={{ color: 'var(--danger-color)' }} onClick={() => { onDelete(order.id); setMoreMenuOpen(false); onClose(); }}>
                        <Trash2 size={14} />
                        <span>Eliminar</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
              
              {/* Botón de nueva ronda/nuevo pedido para la mesa */}
              {order.type === 'mesas' && onNewOrderForTable && (
                <div style={{ width: '100%' }}>
                  <button 
                    className="odp-btn" 
                    style={{ width: '100%', backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', justifyContent: 'center' }}
                    onClick={() => onNewOrderForTable(order)}
                  >
                    <Plus size={16} style={{ color: 'var(--primary-color)' }} /> Nuevo pedido en esta mesa
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
        </div>
        </>
        )}
      </div>
    </div>
  );
}
