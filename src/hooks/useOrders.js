/**
 * ========================================================
 * useOrders - Hook para gestión de pedidos
 * ========================================================
 * 
 * Maneja: carga, creación, cambio de estado, pago, finalización.
 * Conectado a: src/services/database.js → Adaptador activo
 * 
 * ✅ PROTECCIÓN: Guards contra bucles infinitos de fetch.
 * 🔄 MIGRACIÓN A SUPABASE: No requiere cambios.
 *    Opcionalmente, agregar supabase.channel('orders')
 *    para recibir pedidos en tiempo real.
 * ========================================================
 */

import React, { useEffect, useCallback, useMemo, useRef } from 'react';
import db from '../services/database';
import { supabase } from '../services/supabaseClient';
import { isActiveOrder } from '../data/ordersData';

/**
 * Flujo de estados de un pedido.
 * El método advanceStatus usa este orden para avanzar al siguiente.
 */
const STATUS_FLOW = ['pending', 'preparation', 'ready', 'onTheWay', 'delivered'];

export default function useOrders(options = {}) {
  const { skipInitialFetch = false } = options;
  const [orders, setOrders] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(null);

  const lastFilters = useRef({});

  // Guard: evita doble fetch por StrictMode y re-renders
  const isFetching = useRef(false);

  /**
   * Carga todos los pedidos desde la DB.
   * Protegido contra ejecuciones concurrentes.
   */
  const fetchOrders = useCallback(async (filters = {}) => {
    // Evitar fetch concurrente (StrictMode ejecuta effects 2 veces)
    if (isFetching.current) return;
    isFetching.current = true;
    lastFilters.current = filters;

    try {
      setLoading(true);
      setError(null);
      const data = await db.orders.getAll(filters);
      setOrders(data);
    } catch (err) {
      setError(err.message);
      console.error('Error cargando pedidos:', err.message);
    } finally {
      setLoading(false);
      isFetching.current = false;
    }
  }, []);

  // Carga inicial (solo si el componente no gestiona sus propios filtros)
  useEffect(() => {
    if (!skipInitialFetch) {
      fetchOrders();
    }
  }, [fetchOrders, skipInitialFetch]);

  // Polling silencioso: cada 10s busca pedidos nuevos sin mostrar loading
  useEffect(() => {
    const pollOrders = async () => {
      if (isFetching.current) return;
      isFetching.current = true;
      try {
        const data = await db.orders.getAll(lastFilters.current);
        setOrders(data);
      } catch (_) {
        // Silencioso: no interrumpir al usuario
      } finally {
        isFetching.current = false;
      }
    };

    const intervalId = setInterval(pollOrders, 10000);
    return () => clearInterval(intervalId);
  }, []);

  /**
   * Crea un nuevo pedido.
   * @param {Object} orderData - Datos del pedido
   * @returns {Promise<Object>} Pedido creado
   */
  const createOrder = useCallback(async (orderData) => {
    try {
      const created = await db.orders.create(orderData);
      setOrders((prev) => [created, ...prev]);
      
      // Actualizar estado de la mesa a 'ocupada' si tiene table_id
      if (orderData.table_id) {
        await supabase.from('tables').update({ status: 'occupied' }).eq('id', orderData.table_id);
      }
      
      return created;
    } catch (err) {
      console.error('Error creando pedido:', err.message);
      throw err;
    }
  }, []);

  /**
   * Avanza el estado de un pedido al siguiente en el flujo.
   * pending → preparation → ready → onTheWay → delivered
   */
  const advanceStatus = useCallback(async (orderId, forceStatus = null) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;

    let nextStatus;
    if (forceStatus) {
      nextStatus = forceStatus;
    } else {
      const currentIndex = STATUS_FLOW.indexOf(order.status);
      nextStatus = STATUS_FLOW[Math.min(currentIndex + 1, STATUS_FLOW.length - 1)];
    }
    
    const prevOrders = orders;

    // Actualización optimista
    setOrders((prev) =>
      prev.map((o) => o.id === orderId ? { ...o, status: nextStatus } : o)
    );

    try {
      await db.orders.updateStatus(orderId, nextStatus);
      
      // Liberar la mesa si se entrega y no hay otros pedidos activos en la misma mesa
      if (nextStatus === 'delivered' && order.table_id) {
        const otherActiveOrders = prevOrders.filter(o => 
          o.table_id === order.table_id && 
          o.id !== order.id && 
          isActiveOrder(o)
        );
        if (otherActiveOrders.length === 0) {
          await supabase.from('tables').update({ status: 'available' }).eq('id', order.table_id);
        }
      }
      
    } catch (err) {
      console.error('Error cambiando estado:', err.message);
      setOrders(prevOrders);
    }
  }, [orders]);

  /**
   * Alterna el estado de pago (paid ↔ unpaid).
   */
  const togglePayment = useCallback(async (orderId, forceStatus = null) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;

    const newStatus = forceStatus || (order.payment_status === 'unpaid' ? 'paid' : 'unpaid');
    const prevOrders = orders;

    setOrders((prev) =>
      prev.map((o) => o.id === orderId ? { ...o, payment_status: newStatus } : o)
    );

    try {
      await db.orders.updatePayment(orderId, { payment_status: newStatus });
    } catch (err) {
      console.error('Error cambiando pago:', err.message);
      setOrders(prevOrders);
    }
  }, [orders]);

  /**
   * Finaliza un pedido (delivered + paid).
   */
  const finalizeOrder = useCallback(async (orderId) => {
    const prevOrders = orders;

    setOrders((prev) =>
      prev.map((o) => o.id === orderId ? { ...o, status: 'completed', payment_status: 'paid' } : o)
    );

    try {
      await db.orders.finalize(orderId);
      
      // Liberar mesa al finalizar
      const order = prevOrders.find(o => o.id === orderId);
      if (order && order.table_id) {
        const otherActiveOrders = prevOrders.filter(o => 
          o.table_id === order.table_id && 
          o.id !== order.id && 
          isActiveOrder(o)
        );
        if (otherActiveOrders.length === 0) {
          await supabase.from('tables').update({ status: 'available' }).eq('id', order.table_id);
        }
      }
      
    } catch (err) {
      console.error('Error finalizando pedido:', err.message);
      setOrders(prevOrders);
    }
  }, [orders]);

  /**
   * Cancela un pedido.
   */
  const cancelOrder = useCallback(async (orderId) => {
    const prevOrders = orders;

    setOrders((prev) =>
      prev.map((o) => o.id === orderId ? { ...o, status: 'cancelled' } : o)
    );

    try {
      await db.orders.updateStatus(orderId, 'cancelled');
      
      // Liberar mesa al cancelar
      const order = prevOrders.find(o => o.id === orderId);
      if (order && order.table_id) {
        const otherActiveOrders = prevOrders.filter(o => 
          o.table_id === order.table_id && 
          o.id !== order.id && 
          isActiveOrder(o)
        );
        if (otherActiveOrders.length === 0) {
          await supabase.from('tables').update({ status: 'available' }).eq('id', order.table_id);
        }
      }
      
    } catch (err) {
      console.error('Error cancelando pedido:', err.message);
      setOrders(prevOrders);
    }
  }, [orders]);

  /**
   * Finaliza todos los pedidos de un tipo.
   */
  const finalizeAllByType = useCallback(async (type) => {
    const toFinalize = orders.filter((o) => o.type === type && isActiveOrder(o));
    const prevOrders = orders;

    setOrders((prev) =>
      prev.map((o) => {
        if (o.type === type) return { ...o, status: 'completed', payment_status: 'paid' };
        return o;
      })
    );

    try {
      await Promise.all(toFinalize.map((o) => db.orders.finalize(o.id)));
    } catch (err) {
      console.error('Error finalizando todos:', err.message);
      setOrders(prevOrders);
    }
  }, [orders]);

  /**
   * Conteos computados para filtros.
   */
  const getCounts = useCallback((type) => {
    const typeOrders = orders.filter((o) => {
      if (type === 'mostrador') {
        return o.type === 'mostrador' || o.type === 'llevar' || o.type === 'local';
      }
      return o.type === type;
    });
    return {
      total: typeOrders.length,
      pending: typeOrders.filter((o) => o.status === 'pending').length,
      inProgress: typeOrders.filter((o) => ['preparation', 'ready', 'onTheWay'].includes(o.status)).length,
      totalAmount: typeOrders.reduce((sum, o) => sum + (o.total || 0), 0),
    };
  }, [orders]);

  /**
   * Actualiza la dirección de entrega de un pedido.
   */
  const updateAddress = useCallback(async (orderId, addressData) => {
    try {
      const updated = await db.orders.updateAddress(orderId, addressData);
      setOrders((prev) =>
        prev.map((o) => o.id === orderId ? { ...o, ...updated } : o)
      );
      return updated;
    } catch (err) {
      console.error('Error actualizando dirección:', err.message);
      throw err;
    }
  }, []);

  /**
   * Actualiza un pedido completo (cliente, items, total).
   */
  const updateOrder = useCallback(async (orderId, data) => {
    try {
      const updated = await db.orders.update(orderId, data);
      setOrders((prev) =>
        prev.map((o) => o.id === orderId ? { ...o, ...updated } : o)
      );
      return updated;
    } catch (err) {
      console.error('Error actualizando pedido:', err.message);
      throw err;
    }
  }, []);

  /**
   * Elimina un pedido.
   */
  const deleteOrder = useCallback(async (orderId) => {
    try {
      await db.orders.delete(orderId);
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
    } catch (err) {
      console.error('Error eliminando pedido:', err.message);
      throw err;
    }
  }, []);

  return {
    orders,
    loading,
    error,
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
  };
}

