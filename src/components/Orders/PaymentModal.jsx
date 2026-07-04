import { useState, useEffect } from 'react';
import { ArrowLeft, Bookmark, Info, Check, Divide, DollarSign, Store, Truck, UtensilsCrossed, MoreVertical } from 'lucide-react';
import './PaymentModal.css';
import { orderStatuses, orderTypes } from '../../data/ordersData';

const getTypeIcon = (type) => {
  switch (type) {
    case 'domicilio': return <Truck size={14} />;
    case 'mesas': return <UtensilsCrossed size={14} />;
    default: return <Store size={14} />;
  }
};

export default function PaymentModal({ total, defaultMethod = 'efectivo', onClose, onSave, order, inline = false, onAddPartialPayment }) {
  const [paymentMethod, setPaymentMethod] = useState(defaultMethod);
  const [amountReceivedStr, setAmountReceivedStr] = useState(total.toString());
  const [tipAmountStr, setTipAmountStr] = useState('0');
  const [givenAmountStr, setGivenAmountStr] = useState(total.toString());
  const [splitCount, setSplitCount] = useState(1);
  const [showSplitMenu, setShowSplitMenu] = useState(false);
  
  const [payments, setPayments] = useState(order?.partial_payments || []);
  const [showInputs, setShowInputs] = useState(false);
  const [showMenuId, setShowMenuId] = useState(null);

  const activePayments = payments.filter(p => p.status !== 'annulled');
  const totalPaid = activePayments.reduce((sum, p) => sum + p.amount, 0);
  const totalTip = activePayments.reduce((sum, p) => sum + (p.tip || 0), 0);
  const remaining = Math.max(0, total - totalPaid);

  // Helper for formatting date like '22/06/26 20:26'
  const formatDate = (isoString) => {
    const d = new Date(isoString);
    const yy = d.getFullYear().toString().slice(-2);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yy} ${hh}:${min}`;
  };

  const handleRegisterPayment = () => {
    const amt = parseFloat(amountReceivedStr) || 0;
    const tip = parseFloat(tipAmountStr) || 0;
    const given = parseFloat(givenAmountStr) || 0;

    if (amt <= 0 && tip <= 0) return;

    const newPayment = {
      id: Date.now().toString(),
      method: paymentMethod,
      amount: amt,
      tip: tip,
      given: given,
      date: new Date().toISOString(),
      status: 'active'
    };

    const updatedPayments = [...payments, newPayment];
    setPayments(updatedPayments);
    
    // Guardar inmediatamente en la base de datos
    if (onAddPartialPayment) {
      onAddPartialPayment(updatedPayments);
    }
    
    // Always hide inputs and return to history view
    setShowInputs(false);
  };

  const handleAnnulPayment = (id) => {
    const updatedPayments = payments.map(p => p.id === id ? { ...p, status: 'annulled' } : p);
    setPayments(updatedPayments);
    
    if (onAddPartialPayment) {
      onAddPartialPayment(updatedPayments);
    }
    
    setShowMenuId(null);
  };

  const handleAddAnotherPayment = () => {
    // If remaining is 0, we are just adding a tip
    if (remaining === 0) {
      setAmountReceivedStr('0');
      setTipAmountStr('0');
      setGivenAmountStr('0');
    } else {
      setAmountReceivedStr(remaining.toString());
      if (paymentMethod === 'efectivo') setGivenAmountStr(remaining.toString());
      setTipAmountStr('0');
    }
    setSplitCount(1);
    setShowInputs(true);
  };

  const handleSplitSelect = (count) => {
    setSplitCount(count);
    setShowSplitMenu(false);
    if (count === 1) {
      setAmountReceivedStr(total.toString());
      if (paymentMethod === 'efectivo') setGivenAmountStr(total.toString());
    } else {
      const splitAmount = (total / count).toFixed(2);
      setAmountReceivedStr(splitAmount);
      if (paymentMethod === 'efectivo') setGivenAmountStr(splitAmount);
    }
  };

  useEffect(() => {
    const input = document.getElementById('payment-given-input');
    if (input) {
      input.focus();
      input.select();
    }
  }, []);

  const amountReceived = parseFloat(amountReceivedStr) || 0;
  const tipAmount = parseFloat(tipAmountStr) || 0;
  const givenAmount = parseFloat(givenAmountStr) || 0;
  
  const vuelto = Math.max(0, givenAmount - (amountReceived + tipAmount));

  const modalContent = (
    <div className="payment-modal">
      {/* HEADER */}
      <div className="pm-header">
          <div className="pm-header-left">
            <button className="pm-back-btn" onClick={onClose}>
              <ArrowLeft size={20} />
            </button>
            <h2 className="pm-title">Registrar pago</h2>
            
            {order && (
              <>
                <span className="pm-order-number">#{order.order_number || order.id}</span>
                <div className="pm-order-type">
                  {getTypeIcon(order.type)}
                  <span>{orderTypes.find(t => t.id === order.type)?.label || 'En el local'}</span>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="pm-body" style={{ padding: 0, backgroundColor: payments.length > 0 && !showInputs ? '#e2e8f0' : '#ffffff' }}>
          {/* SUMMARY BOX */}
          <div className="pm-summary-box" style={{ padding: '20px', borderBottom: payments.length > 0 && !showInputs ? 'none' : '1px solid #e2e8f0' }}>
            <div className="pm-summary-left">
              <div className="pm-summary-title">
                <span className="pm-total-label">Total</span>
                {payments.length === 0 ? (
                  <span className="pm-status-tag pm-status-unpaid">No pagado</span>
                ) : remaining > 0 ? (
                  <span className="pm-status-tag pm-status-partial" style={{ backgroundColor: '#0066ff' }}>Pagado</span>
                ) : (
                  <span className="pm-status-tag pm-status-paid" style={{ backgroundColor: '#0066ff' }}>Pagado</span>
                )}
              </div>
              <div className="pm-total-amount" style={{ display: 'flex', alignItems: 'center' }}>
                MXN {total.toFixed(2)}
                {totalPaid >= total && (
                  <div style={{ marginLeft: '8px', background: '#0066ff', borderRadius: '50%', width: '18px', height: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Check size={12} color="white" strokeWidth={3} />
                  </div>
                )}
              </div>
              {totalTip > 0 && (
                <div className="pm-total-tip-display">
                  Propina +{totalTip.toFixed(2)}
                </div>
              )}
            </div>
          </div>

          {payments.length > 0 && (
            <div className="pm-history-container" style={{ marginBottom: showInputs ? '16px' : '0', padding: '16px', flex: 1 }}>
              {payments.map(p => {
                const isAnnulled = p.status === 'annulled';
                return (
                  <div key={p.id} className={`pm-payment-card ${isAnnulled ? 'annulled' : ''}`}>
                    <div className="pm-payment-card-top">
                      <span className="pm-payment-method" style={{ textDecoration: isAnnulled ? 'line-through' : 'none' }}>
                        {p.method.charAt(0).toUpperCase() + p.method.slice(1)}
                      </span>
                      <div className="pm-payment-card-right">
                        <span className="pm-payment-date" style={{ textDecoration: isAnnulled ? 'line-through' : 'none' }}>
                          {formatDate(p.date)}
                        </span>
                        {isAnnulled ? (
                          <span className="pm-payment-annulled-text">Anulado</span>
                        ) : (
                          <div className="pm-payment-menu-wrapper">
                            <button 
                              className="pm-payment-menu-btn"
                              onClick={() => setShowMenuId(showMenuId === p.id ? null : p.id)}
                            >
                              <MoreVertical size={16} color="#64748b" />
                            </button>
                            {showMenuId === p.id && (
                              <>
                                <div className="pm-dropdown-backdrop" onClick={() => setShowMenuId(null)}></div>
                                <div className="pm-dropdown-menu pm-menu-small">
                                  <button 
                                    className="pm-dropdown-item pm-text-red"
                                    onClick={() => handleAnnulPayment(p.id)}
                                  >
                                    Anular
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="pm-payment-card-bottom">
                      <div className="pm-payment-amount" style={{ textDecoration: isAnnulled ? 'line-through' : 'none', color: isAnnulled ? '#94a3b8' : '#3b82f6' }}>
                        {!isAnnulled && <span className="pm-check-circle"><Check size={10} /></span>}
                        MXN {p.amount.toFixed(2)}
                      </div>
                      {p.tip > 0 && !isAnnulled && (
                        <div className="pm-payment-tip-row">
                          <span>Propina {p.tip.toFixed(2)}</span>
                          {p.method === 'efectivo' && p.given > p.amount + p.tip && (
                            <span>Vuelto {Math.max(0, p.given - (p.amount + p.tip)).toFixed(2)}</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {showInputs && (
            <div style={{ padding: '0 20px 20px 20px' }}>
              {/* PAYMENT METHODS */}
          <div className="pm-methods">
            <button 
              className={`pm-method-btn ${paymentMethod === 'efectivo' ? 'selected' : ''}`}
              onClick={() => setPaymentMethod('efectivo')}
            >
              {paymentMethod === 'efectivo' && <div className="pm-method-check"><Check size={12} /></div>}
              Efectivo
            </button>
            <button 
              className={`pm-method-btn ${paymentMethod === 'tarjeta' ? 'selected' : ''}`}
              onClick={() => setPaymentMethod('tarjeta')}
            >
              {paymentMethod === 'tarjeta' && <div className="pm-method-check"><Check size={12} /></div>}
              Tarjeta
            </button>
            <button 
              className={`pm-method-btn ${paymentMethod === 'transferencia' ? 'selected' : ''}`}
              onClick={() => setPaymentMethod('transferencia')}
            >
              {paymentMethod === 'transferencia' && <div className="pm-method-check"><Check size={12} /></div>}
              Transferencia
            </button>
          </div>

          {/* INPUTS */}
          <div className="pm-inputs-container">
            
            <div className="pm-input-wrapper">
              <label>Pago</label>
              <div className="pm-input-inner">
                <input 
                  type="number" 
                  value={amountReceivedStr}
                  onChange={(e) => {
                    setAmountReceivedStr(e.target.value);
                    setSplitCount(1); // manual input breaks the split lock
                  }}
                  disabled={remaining === 0}
                  className={remaining === 0 ? 'pm-input-locked' : ''}
                />
                <button 
                  className={`pm-input-action-btn ${splitCount > 1 ? 'active' : ''}`}
                  onClick={() => setShowSplitMenu(!showSplitMenu)}
                  disabled={remaining === 0}
                >
                  <Divide size={16} />
                  {splitCount > 1 && <span className="pm-split-badge">/{splitCount}</span>}
                  <span className="pm-caret">▼</span>
                </button>
                
                {showSplitMenu && (
                  <>
                    <div className="pm-dropdown-backdrop" onClick={() => setShowSplitMenu(false)}></div>
                    <div className="pm-dropdown-menu">
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(num => (
                        <button 
                          key={num} 
                          className={`pm-dropdown-item ${splitCount === num ? 'active' : ''}`}
                          onClick={() => handleSplitSelect(num)}
                        >
                          Dividir entre {num}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="pm-input-wrapper">
              <label>Propina</label>
              <div className="pm-input-inner">
                <input 
                  type="number" 
                  value={tipAmountStr}
                  onChange={(e) => setTipAmountStr(e.target.value)}
                />
                <button className="pm-input-action-btn">
                  <DollarSign size={16} />
                  <span className="pm-caret">▼</span>
                </button>
              </div>
            </div>

            {paymentMethod === 'efectivo' && (
              <div className="pm-input-wrapper">
                <label>Monto entregado</label>
                <div className="pm-input-inner">
                  <input 
                    id="payment-given-input"
                    type="number" 
                    value={givenAmountStr}
                    onChange={(e) => setGivenAmountStr(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="pm-vuelto-legend">
              <span className="pm-italic-text">Pago y Propina {(amountReceived + tipAmount).toFixed(2)}</span>
              {paymentMethod === 'efectivo' && vuelto > 0 && (
                <span className="pm-italic-text"> • Vuelto {vuelto.toFixed(2)}</span>
              )}
            </div>
          </div>
            </div>
          )}
        </div>

        {/* FOOTER */}
        <div className="pm-footer">
          {!showInputs ? (
            <>
              <button 
                className="pm-btn-outline"
                onClick={handleAddAnotherPayment}
              >
                + Añadir otro pago
              </button>
              <button 
                className={`pm-btn-solid ${remaining > 0 ? 'disabled' : ''}`}
                disabled={remaining > 0}
                onClick={() => onSave && onSave({
                  payment_status: remaining === 0 ? 'paid' : 'partial',
                  payment_method: payments[0]?.method || 'efectivo',
                  payment_amount: totalPaid,
                  change: 0,
                  actionType: 'pay_and_finalize',
                  payments: payments // Asegurarnos de mandar la lista completa al finalizar
                })}
              >
                Finalizar pedido
              </button>
            </>
          ) : (
            <>
              <button 
                className="pm-btn-outline"
                onClick={handleRegisterPayment}
              >
                Registrar pago
              </button>
              <button 
                className="pm-btn-solid"
                onClick={() => onSave && onSave({
                  payment_method: paymentMethod,
                  payment_amount: amountReceived,
                  change: vuelto,
                  payment_status: amountReceived >= remaining ? 'paid' : 'unpaid',
                  actionType: 'pay_and_finalize'
                })}
              >
                Registrar y finalizar pedido
              </button>
            </>
          )}
        </div>
    </div>
  );

  if (inline) {
    return (
      <div className="payment-modal-inline">
        {modalContent}
      </div>
    );
  }

  return (
    <div className="payment-modal-overlay" onClick={onClose}>
      {modalContent}
    </div>
  );
}
