import { useState, useEffect, useRef } from 'react';
import {
  Clock,
  Calendar,
  CalendarClock,
  Truck,
  Store,
  UtensilsCrossed,
  MapPin,
  Phone,
  Printer,
  CircleDot,
  DollarSign,
  CheckCircle2,
  MoreVertical,
  AlertTriangle,
  MessageCircle,
  ExternalLink,
  Landmark,
  Share2,
  FileText,
  XCircle,
  Trash2,
  Bot,
} from 'lucide-react';
import { useSettings } from '../../contexts/SettingsContext';
import { orderStatuses, paymentStatuses, paymentMethods, orderSources } from '../../data/ordersData';
import './OrderRow.css';

const typeIcons = {
  mostrador: Store,
  domicilio: Truck,
  mesas: UtensilsCrossed,
};

const typeLabels = {
  mostrador: 'Mostrador',
  domicilio: 'A domicilio',
  mesas: 'Mesa',
};

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = String(d.getFullYear()).slice(2);
  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  return `${day}/${month}/${year} ${hours}:${mins}`;
}

function StopwatchTimer({ startTime }) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!startTime) return;
    
    const start = new Date(startTime).getTime();
    
    const updateElapsed = () => {
      const now = Date.now();
      const diff = Math.max(0, Math.floor((now - start) / 1000));
      setElapsed(diff);
    };

    updateElapsed();
    const interval = setInterval(updateElapsed, 1000);
    return () => clearInterval(interval);
  }, [startTime]);

  const mins = Math.floor(elapsed / 60);
  const secs = elapsed % 60;
  const isUrgent = mins >= 15;

  return (
    <span className={`order-row__timer ${isUrgent ? 'order-row__timer--urgent' : ''}`} style={{ color: '#ef4444' }}>
      <Clock size={13} />
      <span>{String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')} min</span>
    </span>
  );
}

export default function OrderRow({ order, onStatusChange, onPaymentChange, onFinalize, onEditAddress, onPrint, onCancel, onDelete, onClick }) {
  const [printMenuOpen, setPrintMenuOpen] = useState(false);
  const printMenuRef = useRef(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const moreMenuRef = useRef(null);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const statusMenuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (printMenuRef.current && !printMenuRef.current.contains(e.target)) {
        setPrintMenuOpen(false);
      }
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target)) {
        setMoreMenuOpen(false);
      }
      if (statusMenuRef.current && !statusMenuRef.current.contains(e.target)) {
        setStatusMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);
  const status = orderStatuses[order.status] || orderStatuses.pending;
  const source = orderSources[order.source] || orderSources.pdv;
  const payment = paymentStatuses[order.payment_status] || paymentStatuses.unpaid;
  const method = paymentMethods[order.payment_method] || 'Efectivo';
  const TypeIcon = typeIcons[order.type] || Store;
  const { settings } = useSettings();

  const handleSendToDriver = () => {
    const bName = settings?.business_name || 'SushiMathi Asian Kitchen';
    const bAddress = settings?.business_address || 'C. 10 76-193, Ulises Sansores, 24400 Champotón, Camp., México';

    let destStr = '';
    if (order.customer_address_lat && order.customer_address_lng) {
      destStr = `${order.customer_address_lat},${order.customer_address_lng}`;
    } else {
      destStr = encodeURIComponent(order.customer_address || '');
    }

    const originStr = encodeURIComponent(`${bName} ${bAddress}`);
    const gmapsLink = `https://www.google.com/maps/dir/?api=1&origin=${originStr}&destination=${destStr}`;
    const customerPhoneLink = order.customer_phone ? `https://api.whatsapp.com/send?phone=${order.customer_phone.replace(/\\s+/g, '')}` : 'No disponible';

    let destAddressHuman = order.customer_address_street || '';
    if (order.customer_address_ext_num) destAddressHuman += ` ${order.customer_address_ext_num}`;
    if (order.customer_address_colonia) destAddressHuman += `, ${order.customer_address_colonia}`;
    if (!destAddressHuman) destAddressHuman = order.customer_address || 'Sin dirección';

    const total = order.total || 0;
    const delivery = order.delivery_fee || order.delivery || 0;
    const subtotal = total - delivery;

    let msg = `🔥 NUEVO PEDIDO EN:
*${bName}*
🛵 TOTAL: (En linea recta)

🗺️ ITINERARIO
Hora: ahora
Inicio: ${bName} - ${bAddress}
Destino: ${destAddressHuman}
Itinerario: ${gmapsLink}

👤 CLIENTE
Nombre: ${order.customer_name || 'Sin nombre'}
Teléfono: ${customerPhoneLink}

Subtotal: ${order.currency || 'MXN'} ${subtotal.toFixed(2)}
Entrega: ${order.currency || 'MXN'} ${delivery.toFixed(2)}
Total: ${order.currency || 'MXN'} ${total.toFixed(2)}

💲 Pago
Estado del pago: ${paymentStatuses[order.payment_status]?.label || 'No pagado'}
Total a pagar: ${order.currency || 'MXN'} ${Number(total).toFixed(2)}`;

    if (order.customer_address_landmarks) {
      msg += `\n\n📌 Referencias del domicilio:\n${order.customer_address_landmarks}`;
    }
    
    if (order.customer_address_notes) {
      msg += `\n\n📝 Notas adicionales:\n${order.customer_address_notes}`;
    }

    msg += `\n\nDescárgate la APP Beauty and Clean para seguir tus pedidos.`;

    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
    window.open(waUrl, '_blank');
  };

  return (
    <div className="order-row" onClick={() => onClick && onClick(order)} style={{ cursor: onClick ? 'pointer' : 'default' }}>
      {/* FECHA Column */}
      <div className="order-row__col order-row__col--date">
        <div className="order-row__order-id" style={{ color: order.status === 'pending' ? '#f59e0b' : '#22c55e' }}>
          <span className="order-row__number" style={{ color: 'inherit' }}>#{order.order_number}</span>
          <TypeIcon size={14} style={{ color: 'inherit' }} />
          <span className="order-row__type-label" style={{ color: 'inherit' }}>{typeLabels[order.type]}</span>
        </div>
        <StopwatchTimer startTime={order.created_at} />
        <div className="order-row__date-info">
          <Calendar size={12} />
          <span>{formatDate(order.created_at)}</span>
        </div>
        {order.scheduled_at && (
          <div className="order-row__scheduled">
            <CalendarClock size={12} />
            <span>{formatDate(order.scheduled_at)}</span>
          </div>
        )}
      </div>

      {/* ESTADO Column */}
      <div className="order-row__col order-row__col--status">
        <span
          className="order-row__status-badge"
          style={{ color: status.color, background: status.bgColor, borderColor: status.color }}
        >
          {status.label}
        </span>
        <span
          className="order-row__source-badge"
          style={{ color: source.color, background: source.bgColor }}
        >
          {source.label}
        </span>
        {order.reference && (
          <span className="order-row__reference">{order.reference}</span>
        )}
      </div>

      {/* TOTAL Column */}
      <div className="order-row__col order-row__col--total">
        <span className="order-row__amount">
          {order.currency} {Number(order.total || 0).toFixed(2)}
        </span>
        <span
          className="order-row__payment-status"
          style={{ color: payment.color, background: payment.bgColor, borderColor: payment.color }}
        >
          {payment.label}
        </span>
        <span className="order-row__payment-method">
          <AlertTriangle size={12} />
          <span>{method} {Number(order.payment_amount || 0).toFixed(2)}</span>
        </span>
      </div>

      {/* CLIENTE Column */}
      <div className="order-row__col order-row__col--customer">
        <span className="order-row__customer-name">{order.customer_name || 'Sin nombre'}</span>
        {order.customer_phone && (
          <a className="order-row__customer-phone" href={`https://wa.me/${order.customer_phone.replace(/\s+/g, '')}`} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={13} />
            <span>{order.customer_phone}</span>
          </a>
        )}
        {order.customer_address ? (
          <a
            className="order-row__customer-address order-row__customer-address--link"
            href={
              order.customer_address_lat && order.customer_address_lng
                ? `https://www.google.com/maps?q=${order.customer_address_lat},${order.customer_address_lng}`
                : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.customer_address)}`
            }
            target="_blank"
            rel="noopener noreferrer"
            title="Ver en Google Maps"
          >
            <MapPin size={12} />
            <span>{order.customer_address}</span>
            <ExternalLink size={10} className="order-row__maps-icon" />
          </a>
        ) : order.type === 'domicilio' ? (
          <button
            className="order-row__add-address"
            onClick={(e) => { e.stopPropagation(); onEditAddress && onEditAddress(order); }}
          >
            <MapPin size={13} />
            <span>Agregar dirección</span>
          </button>
        ) : null}
        {order.customer_address_landmarks && (
          <div className="order-row__landmarks">
            <Landmark size={11} />
            <span>{order.customer_address_landmarks}</span>
          </div>
        )}
        {order.customer_address_notes && (
          <div className="order-row__address-notes">
            <span>📋 {order.customer_address_notes}</span>
          </div>
        )}
        {order.customer_address && order.type === 'domicilio' && (
          <button
            className="order-row__edit-address"
            onClick={(e) => { e.stopPropagation(); onEditAddress && onEditAddress(order); }}
          >
            ✏️ Editar dirección
          </button>
        )}
        {order.type === 'domicilio' && (
          <button 
            className="order-row__assign-driver" 
            onClick={(e) => { e.stopPropagation(); handleSendToDriver(); }}
            style={{ backgroundColor: '#25D366', color: 'white', borderColor: '#25D366' }}
            title="Enviar a repartidor por WhatsApp"
          >
            <Share2 size={13} />
            <span>Enviar WhatsApp a Repartidor</span>
          </button>
        )}
      </div>

      <div className="order-row__col order-row__col--actions">
        {(order.source === 'web' || order.source === 'digital_menu') && order.status === 'pending' ? (
          <div style={{ display: 'flex', gap: '8px', height: '100%', alignItems: 'center' }}>
            <button 
              className="order-row__btn-web order-row__btn-web--reject"
              onClick={(e) => { e.stopPropagation(); onCancel && onCancel(order.id); }}
            >
              <XCircle size={16} />
              Rechazar
            </button>
            <button 
              className="order-row__btn-web order-row__btn-web--pay"
              onClick={(e) => { e.stopPropagation(); onPaymentChange && onPaymentChange(order.id); }}
            >
              <DollarSign size={16} />
              Pago
            </button>
            <button 
              className="order-row__btn-web order-row__btn-web--accept"
              onClick={(e) => { 
                e.stopPropagation(); 
                if (onStatusChange) onStatusChange(order.id); 
                if (onPrint) onPrint('kitchen'); 
              }}
            >
              <CheckCircle2 size={16} />
              Aceptar
            </button>
          </div>
        ) : (
          <>
            <div className="order-row__print-wrapper" ref={printMenuRef}>
              <button 
                className="order-row__action-btn order-row__action-btn--print" 
                onClick={(e) => { e.stopPropagation(); setPrintMenuOpen(!printMenuOpen); }}
                title="Imprimir"
              >
                <Printer size={16} />
              </button>
              {printMenuOpen && (
                <div className="order-row__print-dropdown">
                  <button onClick={(e) => { e.stopPropagation(); onPrint && onPrint('kitchen'); setPrintMenuOpen(false); }}>
                    <Printer size={14} style={{ marginRight: '6px' }} />
                    Ticket de cocina
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); onPrint && onPrint('pdf'); setPrintMenuOpen(false); }}>
                    <FileText size={14} style={{ marginRight: '6px' }} />
                    Descargar ticket de cliente en PDF
                  </button>
                  <button onClick={(e) => { e.stopPropagation(); onPrint && onPrint('customer'); setPrintMenuOpen(false); }}>
                    <Printer size={14} style={{ marginRight: '6px' }} />
                    Ticket de cliente
                  </button>
                </div>
              )}
            </div>
            <div className="order-row__status-wrapper" ref={statusMenuRef}>
              <button
                className="order-row__action-btn order-row__action-btn--status"
                onClick={(e) => { e.stopPropagation(); setStatusMenuOpen(!statusMenuOpen); }}
                title="Cambiar estado"
              >
                <CircleDot size={16} />
                <span>Estado</span>
              </button>
              {statusMenuOpen && (
                <div className="order-row__status-dropdown">
                  <button 
                    className={`order-row__status-item ${['preparation', 'ready', 'onTheWay', 'delivered'].includes(order.status) ? 'order-row__status-item--selected' : ''}`}
                    onClick={(e) => { 
                      e.stopPropagation(); 
                      const isSelected = ['preparation', 'ready', 'onTheWay', 'delivered'].includes(order.status);
                      if (onStatusChange) onStatusChange(order.id, isSelected ? 'pending' : 'preparation');
                      setStatusMenuOpen(false);
                    }}
                  >
                    <CheckCircle2 size={16} className="order-row__status-check" />
                    <span>En preparación</span>
                  </button>
                  <button 
                    className={`order-row__status-item ${['ready', 'onTheWay', 'delivered'].includes(order.status) ? 'order-row__status-item--selected' : ''}`}
                    onClick={(e) => { 
                      e.stopPropagation(); 
                      const isSelected = ['ready', 'onTheWay', 'delivered'].includes(order.status);
                      if (onStatusChange) onStatusChange(order.id, isSelected ? 'preparation' : 'ready');
                      setStatusMenuOpen(false);
                    }}
                  >
                    <CheckCircle2 size={16} className="order-row__status-check" />
                    <span>Listo</span>
                  </button>
                  <button 
                    className={`order-row__status-item ${order.status === 'delivered' ? 'order-row__status-item--selected' : ''}`}
                    onClick={(e) => { 
                      e.stopPropagation(); 
                      const isSelected = order.status === 'delivered';
                      if (onStatusChange) onStatusChange(order.id, isSelected ? 'ready' : 'delivered');
                      setStatusMenuOpen(false);
                    }}
                  >
                    <CheckCircle2 size={16} className="order-row__status-check" />
                    <span>Entregado</span>
                  </button>
                </div>
              )}
            </div>
            <button
              className="order-row__action-btn order-row__action-btn--payment"
              onClick={(e) => { e.stopPropagation(); onPaymentChange && onPaymentChange(order.id); }}
              title="Gestionar pago"
            >
              <DollarSign size={16} />
              <span>Pago</span>
            </button>
            <button
              className="order-row__action-btn order-row__action-btn--finalize"
              onClick={(e) => { e.stopPropagation(); onFinalize && onFinalize(order.id); }}
              title="Finalizar pedido"
            >
              <CheckCircle2 size={16} />
              <span>Finalizar</span>
            </button>
            <div className="order-row__more-wrapper" ref={moreMenuRef}>
              <button 
                className="order-row__action-btn order-row__action-btn--more" 
                title="Más opciones"
                onClick={(e) => { e.stopPropagation(); setMoreMenuOpen(!moreMenuOpen); }}
              >
                <MoreVertical size={16} />
              </button>
              {moreMenuOpen && (
                <div className="order-row__more-dropdown">
                  <button onClick={(e) => { e.stopPropagation(); onCancel && onCancel(order.id); setMoreMenuOpen(false); }}>
                    <XCircle size={14} style={{ marginRight: '6px' }} />
                    Cancelar
                  </button>
                  <button className="btn-danger" onClick={(e) => { e.stopPropagation(); onDelete && onDelete(order.id); setMoreMenuOpen(false); }}>
                    <Trash2 size={14} style={{ marginRight: '6px' }} />
                    Eliminar
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
