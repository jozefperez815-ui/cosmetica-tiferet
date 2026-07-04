/**
 * ========================================================
 * OrdersPage - Página principal de gestión de pedidos
 * ========================================================
 * 
 * Usa useOrders hook para CRUD real contra la DB.
 * 
 * 🔄 MIGRACIÓN A SUPABASE: No requiere cambios.
 * ========================================================
 */

import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  ChevronDown,
  RefreshCw,
  Search,
  Zap,
  Store,
  ShoppingBag,
  Truck,
  Pause,
  FileText,
  CheckSquare,
  AlertTriangle,
  Monitor,
  X
} from 'lucide-react';
import OrderTypeTabs from './OrderTypeTabs';
import OrderFilters from './OrderFilters';
import OrderRow from './OrderRow';
import OrderEmpty from './OrderEmpty';
import OrderEditor from './OrderEditor';
import OrderDetailsPanel from './OrderDetailsPanel';
import AddressEditor from './AddressEditor';
import DeleteConfirmModal from './DeleteConfirmModal';
import PrintableTicket from './PrintableTicket';
import TablesView from './Tables/TablesView';

import PaymentModal from './PaymentModal';
import useOrders from '../../hooks/useOrders';
import { orderTypes, isActiveOrder } from '../../data/ordersData';
import { useTicketPrinter } from '../../hooks/useTicketPrinter';
import { useSettings } from '../../contexts/SettingsContext';
import { supabase } from '../../services/supabaseClient';
import db from '../../services/database';
import PrinterConnector from './PrinterConnector';
import './OrdersPage.css';

export default function OrdersPage() {
  const navigate = useNavigate();
  const {
    orders,
    loading,
    fetchOrders,
    createOrder,
    advanceStatus,
    togglePayment,
    finalizeOrder,
    finalizeAllByType,
    updateAddress,
    updateOrder,
    deleteOrder,
    cancelOrder,
    getCounts,
  } = useOrders();

  const { settings } = useSettings();
  const printerState = useTicketPrinter();

  // Helper function to handle auto-printing based on settings
  const handleAutoPrint = async (order, manual = false, customType = null) => {
    let printed = false;

    // Si es manual (click en imprimir) y no hay auto-impresión configurada, imprimir local
    if (manual) {
      if (printerState.isConnected) {
        await printerState.printOrder(order);
        return;
      }
    }

    // Si es un ticket de "Agregados" u otro tipo específico
    if (customType) {
      const target = settings?.autoprint_kitchen_printer || null;
      await printerState.printOrder(order, customType, target);
      return;
    }

    // Auto-Print Cocina
    if (settings?.autoprint_kitchen_enabled === 'true') {
      const target = settings.autoprint_kitchen_printer || null;
      await printerState.printOrder(order, 'kitchen', target);
      printed = true;
    }

    // Auto-Print Cliente
    if (settings?.autoprint_customer_enabled === 'true') {
      const target = settings.autoprint_customer_printer || null;
      await printerState.printOrder(order, 'customer', target);
      printed = true;
    }

    // Si no imprimió nada automáticamente y fue manual, intentamos imprimir local
    if (manual && !printed) {
      if (printerState.isConnected) {
        await printerState.printOrder(order);
      } else {
        alert('Conecte la impresora primero o configure el auto-envío.');
      }
    }
  };

  const [editingAddressOrder, setEditingAddressOrder] = useState(null);
  const [orderToDelete, setOrderToDelete] = useState(null);
  const [editingOrder, setEditingOrder] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedTable, setSelectedTable] = useState(null);
  const [initialPaymentView, setInitialPaymentView] = useState(false);
  const [activeType, setActiveType] = useState('mostrador');
  const [activeFilter, setActiveFilter] = useState('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [printingOrder, setPrintingOrder] = useState(null);
  const [isCashClosed, setIsCashClosed] = useState(false);
  const newOrderRef = useRef(null);

  useEffect(() => {
    const checkCashSession = async () => {
      try {
        const session = await db.cashSessions.getOpen();
        setIsCashClosed(!session);
      } catch (err) {
        console.error('Error checking cash session:', err);
      }
    };
    checkCashSession();
  }, []);

  // Cerrar dropdown al clickear fuera
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (newOrderRef.current && !newOrderRef.current.contains(e.target)) {
        setNewOrderOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Notificaciones de audio en tiempo real
  useEffect(() => {
    if (!settings) return;
    const soundId = settings.notification_sound || 'doorbell';
    if (soundId === 'none') return;
    const volume = parseFloat(settings.notification_volume || '0.5');

    // Mapeo de sonidos
    const SOUNDS = {
      doorbell: 'https://actions.google.com/sounds/v1/doors/doorbell_ring.ogg',
      beep: 'https://actions.google.com/sounds/v1/alarms/beep_short.ogg',
      chime: 'https://actions.google.com/sounds/v1/cartoon/woodblock_or_metal_chime.ogg'
    };

    const channel = supabase
      .channel('orders_audio_alerts')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, (payload) => {
        // Reproducir sonido solo si es un pedido nuevo (pending) y no fue creado localmente por este POS 
        // (asumimos que si source es 'web' o 'whatsapp' es un pedido entrante).
        if (payload.new && payload.new.status === 'pending' && payload.new.source !== 'pdv') {
          try {
            const url = SOUNDS[soundId];
            if (url) {
              const audio = new Audio(url);
              audio.volume = volume;
              audio.play().catch(e => console.warn('Bloqueo de audio por navegador (requiere interacción previa):', e));
            }
          } catch (e) {}
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [settings]);

  // Tipos con conteo en vivo desde la DB (excluir finalizados)
  const types = useMemo(() =>
    orderTypes.map((t) => ({
      ...t,
      count: orders.filter((o) => o.type === t.id && isActiveOrder(o)).length,
    })),
    [orders]
  );

  // Filtrar pedidos por tipo (excluir finalizados - esos van al historial)
  // Los pedidos 'llevar' y 'local' de la web se muestran en 'mostrador'
  const typeOrders = useMemo(() =>
    orders.filter((o) => {
      if (!isActiveOrder(o)) return false;
      if (activeType === 'mostrador') {
        return o.type === 'mostrador' || o.type === 'llevar' || o.type === 'local';
      }
      return o.type === activeType;
    }),
    [orders, activeType]
  );

  // Filtrar por estado y búsqueda
  const filteredOrders = useMemo(() => {
    let result = typeOrders;

    if (activeFilter === 'pending') {
      result = result.filter((o) => o.status === 'pending');
    } else if (activeFilter === 'inProgress') {
      result = result.filter((o) => ['preparation', 'ready', 'onTheWay'].includes(o.status));
    } else if (activeFilter === 'pdv_web') {
      result = result.filter((o) => ['pdv', 'web'].includes(o.source));
    } else if (activeFilter === 'apps') {
      result = result.filter((o) => ['whatsapp'].includes(o.source));
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      result = result.filter((o) =>
        (o.customer_name || '').toLowerCase().includes(term) ||
        `#${o.order_number}`.includes(term) ||
        (o.reference || '').toLowerCase().includes(term)
      );
    }

    return result;
  }, [typeOrders, activeFilter, searchTerm]);

  const counts = getCounts(activeType);
  const total = filteredOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);

  const handleOpenPayment = useCallback((orderIdOrArray, isAll = false) => {
    // Si viene desde la vista de lista, seleccionamos la orden y activamos la vista de pago
    if (!Array.isArray(orderIdOrArray)) {
      const order = orders.find(o => o.id === orderIdOrArray);
      if (order) {
        setSelectedOrder(order);
        setInitialPaymentView(true);
      }
    }
  }, [orders]);

  const handleClearTable = useCallback(async (tableToClear, tableOrders) => {
    try {
      for (const o of tableOrders) {
        await advanceStatus(o.id, 'delivered');
      }
      setSelectedTable(null);
    } catch (err) {
      console.error('Error al desalojar mesa:', err);
    }
  }, [advanceStatus]);

  /**
   * Crea un nuevo pedido del tipo seleccionado y abre el editor.
   */
  const handleCreateOrder = async (orderType) => {
    setNewOrderOpen(false);
    try {
      const tempOrder = {
        isNew: true,
        type: orderType === 'flash' ? 'mostrador' : orderType,
        source: 'pdv',
        status: 'preparation',
        total: 0,
        currency: 'MXN',
        payment_status: 'unpaid',
        timer_minutes: orderType === 'flash' ? 15 : 30,
        customer_name: null,
        items: [],
      };
      setActiveType(orderType === 'flash' ? 'mostrador' : orderType);
      // Open the editor with the temporary order
      setEditingOrder(tempOrder);
    } catch (err) {
      console.error('Error preparando pedido:', err);
    }
  };

  // If we're editing an order, show the OrderEditor full-screen
  if (editingOrder) {
    return (
      <OrderEditor
        order={editingOrder}
        onSave={async (data) => {
          try {
            let savedOrder;
            let isDiffPrint = false;
            let addedItems = [];

            if (editingOrder.isNew) {
              savedOrder = await createOrder({ ...editingOrder, ...data });
            } else {
              // Computar diff de items
              const oldItemsMap = new Map();
              (editingOrder.items || []).forEach(i => {
                if (i.isDeleted) return;
                const name = i.product_name || i.name;
                oldItemsMap.set(name, (oldItemsMap.get(name) || 0) + (i.quantity || 1));
              });

              (data.items || []).forEach(i => {
                if (i.isDeleted) return; 
                
                const name = i.product_name || i.name;
                const oldQty = oldItemsMap.get(name) || 0;
                const newQty = i.quantity || 1;
                
                if (newQty > oldQty) {
                  addedItems.push({ ...i, quantity: newQty - oldQty });
                  oldItemsMap.set(name, newQty); // Update so next identical item is counted correctly if any
                } else {
                  oldItemsMap.set(name, oldQty - newQty);
                }
              });

              savedOrder = await updateOrder(editingOrder.id, data);
              if (addedItems.length > 0) isDiffPrint = true;
            }
            
            if (editingOrder.isNew) {
              // Auto-imprimir normal para pedido nuevo
              await handleAutoPrint(savedOrder || { ...editingOrder, ...data }, false);
            } else if (isDiffPrint) {
              // Auto-imprimir diff en cocina para agregados
              await handleAutoPrint({ ...savedOrder, items: addedItems }, false, 'diff');
              // Auto-imprimir cliente normal si está activado
              if (settings?.autoprint_customer_enabled === 'true') {
                const target = settings.autoprint_customer_printer || null;
                await printerState.printOrder(savedOrder, 'customer', target);
              }
            }

            setEditingOrder(null);
          } catch (err) {
            console.error('Error guardando pedido:', err);
          }
        }}
        onCancel={() => setEditingOrder(null)}
        onPrint={() => handleAutoPrint(editingOrder, true)}

        onDelete={async () => {
          if (!editingOrder.isNew && editingOrder.id) {
            setOrderToDelete(editingOrder.id);
          } else {
            setEditingOrder(null);
          }
        }}
      />
    );
  }

  return (
    <div className="orders-page">
      {/* ── Warning Banner for Closed Cash Register ── */}
      {isCashClosed && (
        <div className="orders-page__cash-warning">
          <div className="orders-page__cash-warning-content">
            <div className="orders-page__cash-warning-icon">
              <Monitor size={24} />
              <AlertTriangle size={14} className="orders-page__cash-warning-alert" />
            </div>
            <div className="orders-page__cash-warning-text">
              <h4>Tu caja está cerrada y ya empezaste tu turno</h4>
              <p>
                Para empezar a registrar pedidos y llevar un control exacto de tus ventas de hoy, necesitas abrir tu caja.{' '}
                <a href="#" onClick={(e) => { e.preventDefault(); setIsCashClosed(false); }}>
                  Desactivar aviso automático
                </a>
              </p>
            </div>
          </div>
          <button className="orders-page__cash-warning-btn" onClick={() => navigate('/pos/cajas')}>
            Abrir caja
          </button>
          <button className="orders-page__cash-warning-close" onClick={() => setIsCashClosed(false)}>
            <X size={16} />
          </button>
        </div>
      )}

      {/* Top: Tabs + Toolbar */}
      <div className="orders-page__top">
        <OrderTypeTabs
          types={types}
          activeType={activeType}
          onTypeChange={setActiveType}
        />
        <div className="orders-page__toolbar">
          <button className="orders-page__toolbar-btn" title="Vista de lista">
            <FileText size={18} />
          </button>
          <button className="orders-page__toolbar-btn" title="Refrescar" onClick={fetchOrders}>
            <RefreshCw size={18} />
          </button>
          <button
            className={`orders-page__toolbar-btn ${searchOpen ? 'orders-page__toolbar-btn--active' : ''}`}
            onClick={() => setSearchOpen(!searchOpen)}
            title="Buscar"
          >
            <Search size={18} />
          </button>
          <div className="orders-page__printer-wrap" style={{ display: 'flex', alignItems: 'center', marginLeft: '12px', marginRight: '12px' }}>
            <PrinterConnector printerState={printerState} />
          </div>
          <button className="orders-page__toolbar-btn" title="Pausar recepción">
            <Pause size={18} />
          </button>
          <div className="orders-page__new-order-wrap" ref={newOrderRef}>
            <button
              className="orders-page__new-order-btn"
              onClick={() => setNewOrderOpen(!newOrderOpen)}
            >
              <Plus size={18} />
              <span>Nuevo pedido</span>
              <ChevronDown size={14} className={newOrderOpen ? 'orders-page__chevron--open' : ''} />
            </button>
            {newOrderOpen && (
              <div className="orders-page__new-order-dropdown">
                <button className="orders-page__dropdown-item" onClick={() => handleCreateOrder('flash')}>
                  <Zap size={16} className="orders-page__dropdown-icon orders-page__dropdown-icon--flash" />
                  <span className="orders-page__dropdown-label">Pedido Flash</span>
                  <span className="orders-page__dropdown-badge orders-page__dropdown-badge--new">Nuevo</span>
                  <span className="orders-page__dropdown-badge orders-page__dropdown-badge--type">Mostrador</span>
                </button>
                <button className="orders-page__dropdown-item" onClick={() => handleCreateOrder('mostrador')}>
                  <Store size={16} className="orders-page__dropdown-icon" />
                  <span className="orders-page__dropdown-label">En el local</span>
                  <span className="orders-page__dropdown-badge orders-page__dropdown-badge--type">Mostrador</span>
                </button>
                <button className="orders-page__dropdown-item" onClick={() => handleCreateOrder('mostrador')}>
                  <ShoppingBag size={16} className="orders-page__dropdown-icon" />
                  <span className="orders-page__dropdown-label">Para llevar</span>
                  <span className="orders-page__dropdown-badge orders-page__dropdown-badge--type">Mostrador</span>
                </button>
                <button className="orders-page__dropdown-item" onClick={() => handleCreateOrder('domicilio')}>
                  <Truck size={16} className="orders-page__dropdown-icon" />
                  <span className="orders-page__dropdown-label">A domicilio</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Contenido condicional basado en activeType */}
      {activeType === 'mesas' ? (
        <div className="orders-page__tables-wrapper" style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden' }}>
          <TablesView 
            orders={orders}
            onTableClick={(table) => {
              const activeOrders = orders.filter(o => o.table_id === table.id && isActiveOrder(o));
              if (activeOrders.length > 0) {
                 setSelectedOrder(activeOrders[0]); // Open OrderDetailsPanel instead of TableDetailsPanel
              } else {
                 setEditingOrder({ isNew: true, type: 'mesas', table_id: table.id, reference: `Mesa ${table.name}` });
              }
            }} 
          />
        </div>
      ) : (
        <>
          {/* Búsqueda */}
          {searchOpen && (
            <div className="orders-page__search-bar">
              <Search size={16} />
              <input
                type="text"
                placeholder="Buscar por nombre, # de pedido o referencia..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                autoFocus
              />
            </div>
          )}

          {/* Filtros */}
          <OrderFilters
            activeFilter={activeFilter}
            onFilterChange={setActiveFilter}
            pendingCount={counts.pending}
            inProgressCount={counts.inProgress}
            total={total}
            currency="MXN"
            showMap={filteredOrders.length > 0}
            activeType={activeType}
          />

          {/* Header de tabla */}
          <div className="orders-page__table-header">
            <span className="orders-page__th orders-page__th--date">FECHA</span>
            <span className="orders-page__th orders-page__th--status">ESTADO</span>
            <span className="orders-page__th orders-page__th--total">TOTAL</span>
            <span className="orders-page__th orders-page__th--customer">CLIENTE</span>
            <span className="orders-page__th orders-page__th--actions"></span>
          </div>

          {/* Lista de pedidos */}
          <div className="orders-page__list">
            {loading ? (
              <div className="orders-page__loading">Cargando pedidos...</div>
            ) : filteredOrders.length === 0 ? (
              <OrderEmpty type={activeType} onCreateOrder={() => setNewOrderOpen(true)} />
            ) : (
              filteredOrders.map((order) => (
                <OrderRow
                  key={order.id}
                  order={order}
                  onClick={() => setSelectedOrder(order)}
                  onStatusChange={advanceStatus}
                  onPaymentChange={(orderId) => handleOpenPayment(orderId, false)}
                  onFinalize={(orderId) => {
                    const orderToFinalize = orders.find(o => o.id === orderId);
                    if (orderToFinalize && orderToFinalize.payment_status === 'paid') {
                      finalizeOrder(orderId);
                    } else {
                      handleOpenPayment(orderId, false);
                    }
                  }}
                  onPrint={(type = 'customer') => {
                    if (type === 'pdf') {
                      setPrintingOrder(order);
                      setTimeout(() => {
                        const originalTitle = document.title;
                        document.title = `MX-${order.order_number || 'TICKET'}`;
                        window.print();
                        document.title = originalTitle;
                        setPrintingOrder(null);
                      }, 100);
                    } else if (printerState.isConnected) {
                      printerState.printOrder(order, type);
                    } else {
                      alert('Conecte la impresora primero o instale el Print Daemon.');
                    }
                  }}
                  onCancel={(id) => cancelOrder(id)}
                  onDelete={(id) => setOrderToDelete(id)}
                />
              ))
            )}
          </div>

          {/* Footer */}
          {filteredOrders.length > 0 && (
            <div className="orders-page__footer">
              <button className="orders-page__finalize-all" onClick={() => finalizeAllByType(activeType)}>
                <CheckSquare size={16} />
                <span>Finalizar todo</span>
              </button>
            </div>
          )}
        </>
      )}
      {/* Address Editor Modal */}
      {editingAddressOrder && (
        <AddressEditor
          order={editingAddressOrder}
          onClose={() => setEditingAddressOrder(null)}
          onSave={async (addressData) => {
            try {
              await updateAddress(editingAddressOrder.id, addressData);
              setEditingAddressOrder(null);
            } catch (err) {
              console.error('Error guardando dirección:', err);
            }
          }}
        />
      )}

      {/* Side Panel for details */}
      <OrderDetailsPanel
        order={selectedOrder ? orders.find(o => o.id === selectedOrder.id) || selectedOrder : null}
        initialPaymentView={initialPaymentView}
        onClose={() => {
          setSelectedOrder(null);
          setInitialPaymentView(false);
        }}
        onEdit={(order) => {
          setEditingOrder(order);
          setSelectedOrder(null);
        }}
        onFinalize={(orderId) => {
          const orderToFinalize = orders.find(o => o.id === orderId);
          if (orderToFinalize && orderToFinalize.payment_status === 'paid') {
            finalizeOrder(orderId);
            setSelectedOrder(null);
          } else {
            handleOpenPayment(orderId, false);
          }
        }}
        onStatusChange={advanceStatus}
        onSavePayment={async (orderId, details) => {
          const o = orders.find(x => x.id === orderId);
          if (!o) return;
          await updateOrder(o.id, {
            payment_status: details.payment_status,
            payment_method: details.payment_method,
            payment_amount: o.total,
            amount_tendered: details.payment_amount,
            change: details.change,
            ...(details.payments ? { partial_payments: details.payments } : {})
          });
          if (details.actionType === 'pay_and_finalize') {
            await finalizeOrder(o.id);
            setSelectedOrder(null);
          }
        }}
        onPrint={(type = 'customer') => {
          if (type === 'pdf') {
            setPrintingOrder(selectedOrder);
            setTimeout(() => {
              const originalTitle = document.title;
              document.title = `MX-${selectedOrder.order_number || 'TICKET'}`;
              window.print();
              document.title = originalTitle;
              setPrintingOrder(null);
            }, 100);
          } else if (printerState.isConnected) {
            printerState.printOrder(selectedOrder, type);
          } else {
            alert('Conecte la impresora primero o instale el Print Daemon.');
          }
        }}
        onCancel={cancelOrder}
        onCancelItem={async (orderToUpdate, itemIndex) => {
          const newItems = [...(orderToUpdate.items || [])];
          newItems[itemIndex] = { ...newItems[itemIndex], isDeleted: true };
          // Calculate new total
          const newTotal = newItems.reduce((sum, item) => {
            if (item.isDeleted) return sum;
            return sum + (item.price * item.quantity);
          }, 0) + (orderToUpdate.delivery_fee || 0) + (orderToUpdate.tip || 0) - (orderToUpdate.discount || 0);
          
          await updateOrder(orderToUpdate.id, { items: newItems, total: newTotal });
          // Force UI refresh if needed by updating selectedOrder
          const updatedSelected = { ...orderToUpdate, items: newItems, total: newTotal };
          setSelectedOrder(updatedSelected);
        }}
        onDelete={(id) => {
          setOrderToDelete(id);
          setSelectedOrder(null);
        }}
        onNewOrderForTable={(existingOrder) => {
          setSelectedOrder(null);
          
          let referenceName = '';
          if (existingOrder.table_name) {
            referenceName = `Mesa ${existingOrder.table_name}`;
          } else if (existingOrder.reference) {
            referenceName = existingOrder.reference.includes('Mesa') ? existingOrder.reference : `Mesa ${existingOrder.reference}`;
          } else {
            referenceName = 'Mesa';
          }
          
          setEditingOrder({
            isNew: true,
            type: 'mesas',
            table_id: existingOrder.table_id,
            reference: referenceName,
            customer_id: existingOrder.customer_id,
            customer_name: existingOrder.customer_name,
            customer_phone: existingOrder.customer_phone,
            order_number: existingOrder.order_number
          });
        }}
        onAccept={async (orderToAccept) => {
          await advanceStatus(orderToAccept.id, 'preparation');
          const updatedOrder = { ...orderToAccept, status: 'preparation' };
          await handleAutoPrint(updatedOrder, false);
          setSelectedOrder(updatedOrder);
        }}
      />

      {/* Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={!!orderToDelete}
        onClose={() => setOrderToDelete(null)}
        onConfirm={async () => {
          if (orderToDelete) {
            await deleteOrder(orderToDelete);
            if (editingOrder && editingOrder.id === orderToDelete) {
              setEditingOrder(null);
            }
            setOrderToDelete(null);
          }
        }}
      />



      {/* Printable Ticket Container (Hidden except on print) */}
      <div id="printable-ticket-container">
        <PrintableTicket order={printingOrder} />
      </div>
    </div>
  );
}
