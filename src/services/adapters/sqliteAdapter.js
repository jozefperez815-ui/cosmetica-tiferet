import { supabase } from './localSupabaseClient';
import { v4 as uuidv4 } from 'uuid';

/**
 * ========================================================
 * Supabase Adapter - Reemplazo directo de SQLite
 * ========================================================
 */

// Helper para obtener el store_id actual
const getStoreId = () => {
  try {
    const sessionStr = localStorage.getItem('pos_session');
    if (sessionStr) {
      const session = JSON.parse(sessionStr);
      return session.id;
    }
  } catch (e) {
    console.error('Error parseando pos_session', e);
  }
  return null;
};

// Helper: obtener la medianoche de hoy (hora local) en formato ISO UTC
// Esto permite reiniciar la numeración de pedidos cada día a las 12:00 AM
const getTodayStartISO = () => {
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return todayMidnight.toISOString();
};

const supabaseAdapter = {
  // =============================================
  // CATEGORÍAS
  // =============================================
  categories: {
    getAll: async () => {
      const storeId = getStoreId();
      let query = supabase
        .from('categories')
        .select('*')
        .order('position', { ascending: true });
        
      if (storeId) {
        query = query.eq('store_id', storeId);
      }
      
      const { data: categories, error } = await query;
      if (error) throw error;
      
      let productsQuery = supabase
        .from('products')
        .select('*')
        .order('position', { ascending: true });
        
      if (storeId) {
        productsQuery = productsQuery.eq('store_id', storeId);
      }
      
      const { data: allProducts, error: prodError } = await productsQuery;
      if (prodError) throw prodError;
      
      // Attach products to their categories
      const data = categories.map(cat => ({
        ...cat,
        products: allProducts.filter(p => p.category_id === cat.id)
      }));
      
      return data;
    },

    create: async (data) => {
      const storeId = getStoreId();
      const insertData = { ...data, id: uuidv4(), store_id: storeId };
      const { data: created, error } = await supabase
        .from('categories')
        .insert(insertData)
        .select()
        .single();
      if (error) throw error;
      return created;
    },

    update: async (id, data) => {
      const { data: updated, error } = await supabase
        .from('categories')
        .update(data)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return updated;
    },

    delete: async (id) => {
      const { error } = await supabase
        .from('categories')
        .delete()
        .eq('id', id);
      if (error) throw error;
      return { success: true };
    },

    reorder: async (ids) => {
      // Supabase no tiene un endpoint batch update simple, iteramos
      // En un entorno real, sería mejor usar un RPC en Postgres
      const promises = ids.map((id, index) => 
        supabase.from('categories').update({ position: index }).eq('id', id)
      );
      await Promise.all(promises);
      return { success: true };
    },
  },

  // =============================================
  // PRODUCTOS
  // =============================================
  products: {
    create: async (data) => {
      const storeId = getStoreId();
      const insertData = { ...data, id: uuidv4(), store_id: storeId };
      const { data: created, error } = await supabase
        .from('products')
        .insert(insertData)
        .select()
        .single();
      if (error) throw error;
      return created;
    },

    update: async (id, data) => {
      const { data: updated, error } = await supabase
        .from('products')
        .update(data)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return updated;
    },

    toggleVisibility: async (id) => {
      const { data: curr, error: err1 } = await supabase
        .from('products')
        .select('visible')
        .eq('id', id)
        .single();
      if (err1) throw err1;

      const { data: updated, error: err2 } = await supabase
        .from('products')
        .update({ visible: !curr.visible })
        .eq('id', id)
        .select()
        .single();
      if (err2) throw err2;
      return updated;
    },

    delete: async (id) => {
      const { error } = await supabase
        .from('products')
        .delete()
        .eq('id', id);
      if (error) throw error;
      return { success: true };
    },

    reorder: async (ids) => {
      const promises = ids.map((id, index) => 
        supabase.from('products').update({ position: index }).eq('id', id)
      );
      await Promise.all(promises);
      return { success: true };
    },

    uploadImage: async (id, base64) => {
      // 1. Convertir base64 a un Blob compatible con fetch
      const base64Data = base64.replace(/^data:image\/\w+;base64,/, "");
      const byteCharacters = atob(base64Data);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: 'image/png' });

      // 2. Obtener Signed URL de Supabase Edge Function
      const { data: uploadData, error: fnError } = await supabase.functions.invoke('get-r2-upload-url', {
        body: { filename: `${id}_${Date.now()}.png`, contentType: 'image/png', type: 'products' }
      });
      if (fnError || !uploadData) throw new Error(`Error invocando Edge Function: ${fnError?.message}`);

      // 3. Subir directamente a Cloudflare R2 con PUT
      if (uploadData.signedUrl !== 'mock_url') {
        const uploadRes = await fetch(uploadData.signedUrl, {
          method: 'PUT',
          body: blob,
          headers: { 'Content-Type': 'image/png' }
        });
        if (!uploadRes.ok) throw new Error(`Error subiendo a R2: ${uploadRes.statusText}`);
      }

      const publicUrl = uploadData.signedUrl === 'mock_url' ? base64 : uploadData.publicUrl;

      // 4. Actualizar producto con la nueva URL pública de R2
      const { data: updated, error: err2 } = await supabase
        .from('products')
        .update({ image: publicUrl })
        .eq('id', id)
        .select()
        .single();
      if (err2) throw err2;
      return updated;
    },

    deleteImage: async (id) => {
      // 1. Obtener la URL actual para borrarla de R2
      const { data: product } = await supabase.from('products').select('image').eq('id', id).single();
      
      if (product && product.image) {
        try {
          if (product.image.includes('public_assets/')) {
            const urlParts = product.image.split('public_assets/');
            if (urlParts.length > 1) {
              const objectPath = urlParts[1];
              const { error } = await supabase.storage
                .from('public_assets')
                .remove([objectPath]);
              if (error) throw error;
            }
          }
        } catch(e) {
          console.error("No se pudo borrar el archivo de Storage", e);
        }
      }

      // 2. Limpiar la base de datos de Supabase
      const { data: updated, error } = await supabase
        .from('products')
        .update({ image: null })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return updated;
    },
  },

  // =============================================
  // PEDIDOS
  // =============================================
  orders: {
    getAll: async (filters = {}) => {
      const storeId = getStoreId();
      let query = supabase
        .from('orders')
        .select('*, order_items(*)')
        .order('created_at', { ascending: false });
        
      if (storeId) {
        query = query.eq('store_id', storeId);
      }
      
      if (filters.type) query = query.eq('type', filters.type);
      if (filters.status) query = query.eq('status', filters.status);
      
      if (filters.startDate) {
        const [year, month, day] = filters.startDate.split('-').map(Number);
        const start = new Date(year, month - 1, day, 0, 0, 0, 0);
        query = query.gte('created_at', start.toISOString());
      }
      if (filters.endDate) {
        const [year, month, day] = filters.endDate.split('-').map(Number);
        const end = new Date(year, month - 1, day, 23, 59, 59, 999);
        query = query.lte('created_at', end.toISOString());
      }
      
      const { data, error } = await query;
      if (error) throw error;
      
      return data.map(order => ({
        ...order,
        items: (order.order_items || []).map(item => ({
          ...item,
          isDeleted: item.is_deleted || false
        }))
      }));
    },

    getFirstOrderDate: async () => {
      const storeId = getStoreId();
      let query = supabase
        .from('orders')
        .select('created_at')
        .order('created_at', { ascending: true })
        .limit(1);
        
      if (storeId) {
        query = query.eq('store_id', storeId);
      }
      
      const { data, error } = await query;
      if (error || !data || data.length === 0) {
        return new Date().toISOString().split('T')[0];
      }
      return data[0].created_at.split('T')[0];
    },

    getSalesSince: async (timestamp) => {
      const storeId = getStoreId();
      let query = supabase
        .from('orders')
        .select('total')
        .eq('store_id', storeId)
        .gte('created_at', timestamp)
        .neq('status', 'cancelled');
      
      const { data, error } = await query;
      if (error) throw error;
      
      // Sum the total of all non-cancelled orders
      return data.reduce((sum, order) => sum + (parseFloat(order.total) || 0), 0);
    },

    create: async (data) => {
      const storeId = getStoreId();
      // Extraer items y propiedades de frontend que no existen en la DB
      const { items, isNew, table_name, ...orderData } = data;
      const orderId = uuidv4();
      
      // Obtener siguiente numero (reinicio diario a las 12 AM)
      const todayStart = getTodayStartISO();
      const { data: lastOrder } = await supabase
        .from('orders')
        .select('order_number')
        .eq('store_id', storeId)
        .gte('created_at', todayStart)
        .order('order_number', { ascending: false })
        .limit(1);
      
      const nextNumber = (lastOrder && lastOrder.length > 0) ? (lastOrder[0].order_number + 1) : 1;

      // ─── AUTO-REGISTRO DE CLIENTE (FIDELIDAD) ───
      if (orderData.customer_phone) {
        try {
          const phone = orderData.customer_phone.trim();
          const { data: existingCustomerRecords } = await supabase
            .from('customers')
            .select('id, name, orders_count, address')
            .eq('store_id', storeId)
            .eq('phone', phone)
            .order('created_at', { ascending: false })
            .limit(1);

          const existingCustomer = existingCustomerRecords && existingCustomerRecords.length > 0 ? existingCustomerRecords[0] : null;

          if (existingCustomer) {
            // Lógica de anexar nombre si es diferente
            let updatedName = existingCustomer.name || '';
            const newNameTrimmed = (orderData.customer_name || '').trim();
            if (newNameTrimmed) {
              const nameList = updatedName.split(' / ').map(n => n.toLowerCase());
              if (!nameList.includes(newNameTrimmed.toLowerCase())) {
                updatedName = updatedName ? `${updatedName} / ${newNameTrimmed}` : newNameTrimmed;
              }
            }

            // Handle addresses array
            let currentAddresses = [];
            if (existingCustomer.address) {
              try {
                currentAddresses = JSON.parse(existingCustomer.address);
                if (!Array.isArray(currentAddresses)) throw new Error('Not an array');
              } catch (e) {
                // Fallback from old string
                currentAddresses = existingCustomer.address.split('|').map(a => ({ full: a.trim() })).filter(a => a.full);
              }
            }

            // Extract address object from orderData
            if (orderData.type === 'domicilio' && orderData.customer_address) {
              const addressObj = {
                full: orderData.customer_address,
                customer_address_street: orderData.customer_address_street || '',
                customer_address_ext_num: orderData.customer_address_ext_num || '',
                customer_address_int_num: orderData.customer_address_int_num || '',
                customer_address_colonia: orderData.customer_address_colonia || '',
                customer_address_city: orderData.customer_address_city || '',
                customer_address_state: orderData.customer_address_state || '',
                customer_address_zip: orderData.customer_address_zip || '',
                customer_address_notes: orderData.customer_address_notes || '',
                customer_address_lat: orderData.customer_address_lat || null,
                customer_address_lng: orderData.customer_address_lng || null,
                created_at: new Date().toISOString()
              };

              // Prevent duplicates and keep chronological order by moving to end
              currentAddresses = currentAddresses.filter(a => a.full !== addressObj.full);
              currentAddresses.push(addressObj);
            }

            // Actualizar cliente existente
            await supabase
              .from('customers')
              .update({
                name: updatedName,
                address: JSON.stringify(currentAddresses),
                orders_count: (existingCustomer.orders_count || 0) + 1,
                last_order_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
              })
              .eq('id', existingCustomer.id);
            orderData.customer_id = existingCustomer.id;
          } else {
            // Crear nuevo cliente
            const newCustomerId = uuidv4();
            let addressArray = [];
            if (orderData.type === 'domicilio' && orderData.customer_address) {
              addressArray = [{
                full: orderData.customer_address,
                customer_address_street: orderData.customer_address_street || '',
                customer_address_ext_num: orderData.customer_address_ext_num || '',
                customer_address_int_num: orderData.customer_address_int_num || '',
                customer_address_colonia: orderData.customer_address_colonia || '',
                customer_address_city: orderData.customer_address_city || '',
                customer_address_state: orderData.customer_address_state || '',
                customer_address_zip: orderData.customer_address_zip || '',
                customer_address_notes: orderData.customer_address_notes || '',
                customer_address_lat: orderData.customer_address_lat || null,
                customer_address_lng: orderData.customer_address_lng || null,
                created_at: new Date().toISOString()
              }];
            } else if (orderData.customer_address) {
              addressArray = [{ full: orderData.customer_address, created_at: new Date().toISOString() }];
            }

            let initialPoints = 0;
            try {
              const { data: settingsData } = await supabase
                .from('settings')
                .select('key, value')
                .eq('store_id', storeId)
                .in('key', ['loyalty_new_customer_active', 'loyalty_new_customer_points']);
              
              if (settingsData) {
                const isActive = settingsData.find(s => s.key === 'loyalty_new_customer_active')?.value === 'true';
                if (isActive) {
                  const ptsStr = settingsData.find(s => s.key === 'loyalty_new_customer_points')?.value;
                  initialPoints = ptsStr ? Number(ptsStr) : 8;
                }
              }
            } catch (err) {
              console.error("Error fetching loyalty settings for new customer", err);
            }

            await supabase
              .from('customers')
              .insert({
                id: newCustomerId,
                store_id: storeId,
                name: orderData.customer_name || 'Cliente no registrado',
                phone: phone,
                address: JSON.stringify(addressArray),
                orders_count: 1,
                points: initialPoints,
                last_order_at: new Date().toISOString(),
                created_at: new Date().toISOString(),
                channel: orderData.source === 'digital_menu' ? 'Menú Digital' : 'Mostrador/Teléfono'
              });
            orderData.customer_id = newCustomerId;
          }
        } catch (err) {
          console.error('Error auto-registrando cliente:', err);
          // Continuar con el pedido aunque falle el registro del cliente
        }
      }
      // ─────────────────────────────────────────────

      const newOrder = {
        ...orderData,
        id: orderId,
        order_number: nextNumber,
        store_id: storeId
      };

      const { data: created, error: err1 } = await supabase
        .from('orders')
        .insert(newOrder)
        .select()
        .single();
      if (err1) throw err1;

      if (items && items.length > 0) {
        const orderItems = items.map(item => {
          const { isDeleted, ...restItem } = item;
          return {
            ...restItem,
            id: uuidv4(),
            order_id: orderId,
            store_id: storeId,
            is_deleted: isDeleted || false
          };
        });
        
        const { error: err2 } = await supabase
          .from('order_items')
          .insert(orderItems);
        if (err2) throw err2;
      }

      const { data: completeOrder, error: err3 } = await supabase
        .from('orders')
        .select('*, order_items(*)')
        .eq('id', orderId)
        .single();
        
      if (err3) throw err3;
      return {
        ...completeOrder,
        items: completeOrder.order_items || []
      };
    },

    updateStatus: async (id, status) => {
      const { data, error } = await supabase
        .from('orders')
        .update({ status })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    updatePayment: async (id, paymentData) => {
      const { data, error } = await supabase
        .from('orders')
        .update(paymentData)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    finalize: async (id) => {
      const { data, error } = await supabase
        .from('orders')
        .update({ status: 'completed', payment_status: 'paid' })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    updateAddress: async (id, addressData) => {
      const { data, error } = await supabase
        .from('orders')
        .update(addressData)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    update: async (id, data) => {
      // Extraer items
      const { items, ...orderData } = data;
      
      const { data: updated, error: err1 } = await supabase
        .from('orders')
        .update(orderData)
        .eq('id', id)
        .select()
        .single();
      if (err1) throw err1;

      if (items) {
        // Borrar actuales e insertar nuevos (simplificado)
        await supabase.from('order_items').delete().eq('order_id', id);
        
        if (items.length > 0) {
          const storeId = getStoreId();
          const orderItems = items.map(item => {
            const { isDeleted, ...restItem } = item;
            return {
              ...restItem,
              id: uuidv4(),
              order_id: id,
              store_id: storeId,
              is_deleted: isDeleted || false
            };
          });
          await supabase.from('order_items').insert(orderItems);
        }
      }

      // LÓGICA DE MESAS: Liberar mesa si el pedido se cancela o se finaliza
      if (updated.table_id && (updated.status === 'cancelled' || updated.status === 'completed')) {
         await supabase.from('tables').update({ status: 'free' }).eq('id', updated.table_id);
      }

      return {
        ...updated,
        ...(items !== undefined && { items })
      };
    },

    delete: async (id) => {
      // Obtener el order antes de borrarlo para saber si tenía mesa
      const { data: orderToDelete } = await supabase.from('orders').select('table_id').eq('id', id).maybeSingle();

      const { error } = await supabase
        .from('orders')
        .delete()
        .eq('id', id);
      if (error) throw error;

      // LÓGICA DE MESAS: Liberar mesa al eliminar pedido
      if (orderToDelete && orderToDelete.table_id) {
         await supabase.from('tables').update({ status: 'free' }).eq('id', orderToDelete.table_id);
      }

      return { success: true };
    },

    getNextNumber: async () => {
      const storeId = getStoreId();
      const todayStart = getTodayStartISO();
      const { data } = await supabase
        .from('orders')
        .select('order_number')
        .eq('store_id', storeId)
        .gte('created_at', todayStart)
        .order('order_number', { ascending: false })
        .limit(1);
      
      return (data && data.length > 0) ? (data[0].order_number + 1) : 1;
    },
  },

  // =============================================
  // CLIENTES
  // =============================================
  customers: {
    getAll: async () => {
      const storeId = getStoreId();
      let query = supabase
        .from('customers')
        .select('*')
        .order('created_at', { ascending: false });
        
      if (storeId) {
        query = query.eq('store_id', storeId);
      }
      
      const { data, error } = await query;
      if (error) throw error;
      return data;
    }
  },

  // MODIFICADORES
  // =============================================
  modifiers: {
    getCategories: async () => {
      const storeId = getStoreId();
      if (!storeId) return [];
      const { data, error } = await supabase
        .from('modifier_categories')
        .select(`
          *,
          modifier_items (*)
        `)
        .eq('store_id', storeId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data;
    },
    createCategory: async (category) => {
      const storeId = getStoreId();
      if (!storeId) throw new Error("No store ID found");
      const { data, error } = await supabase
        .from('modifier_categories')
        .insert([{ ...category, store_id: storeId }])
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    updateCategory: async (id, updates) => {
      const { data, error } = await supabase
        .from('modifier_categories')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    deleteCategory: async (id) => {
      const { error } = await supabase
        .from('modifier_categories')
        .delete()
        .eq('id', id);
      if (error) throw error;
      return true;
    },
    createItem: async (item) => {
      const { data, error } = await supabase
        .from('modifier_items')
        .insert([item])
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    updateItem: async (id, updates) => {
      const { data, error } = await supabase
        .from('modifier_items')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    deleteItem: async (id) => {
      const { error } = await supabase
        .from('modifier_items')
        .delete()
        .eq('id', id);
      if (error) throw error;
      return true;
    },
    saveFullCategory: async (category, items) => {
      const storeId = getStoreId();
      let finalCatId = category.id;
      
      if (category.id.startsWith('temp_')) {
        const { data, error } = await supabase.from('modifier_categories')
          .insert([{ 
            store_id: storeId, 
            name: category.name, 
            is_required: category.is_required, 
            selection_type: category.selection_type,
            min_selection: category.min_selection !== undefined ? category.min_selection : 1,
            max_selection: category.max_selection !== undefined ? category.max_selection : 1
          }])
          .select().single();
        if (error) throw error;
        finalCatId = data.id;
      } else {
        const { error } = await supabase.from('modifier_categories')
          .update({ 
            name: category.name, 
            is_required: category.is_required, 
            selection_type: category.selection_type,
            min_selection: category.min_selection !== undefined ? category.min_selection : 1,
            max_selection: category.max_selection !== undefined ? category.max_selection : 1
          })
          .eq('id', category.id);
        if (error) throw error;
      }

      // Handle items
      // 1. Get existing items from DB to delete the ones removed by user
      const { data: existingItems } = await supabase.from('modifier_items').select('id').eq('category_id', finalCatId);
      const incomingItemIds = items.map(i => i.id).filter(id => !id.startsWith('item_'));
      if (existingItems) {
        const toDelete = existingItems.filter(e => !incomingItemIds.includes(e.id)).map(e => e.id);
        if (toDelete.length > 0) {
          await supabase.from('modifier_items').delete().in('id', toDelete);
        }
      }

      // 2. Insert or update items
      for (const item of items) {
        if (item.id.startsWith('item_')) {
          await supabase.from('modifier_items').insert([{
            category_id: finalCatId,
            name: item.name,
            price: Number(item.price) || 0,
            is_visible: item.is_visible,
            position: item.position,
            max_qty: Number(item.max_qty) || 1
          }]);
        } else {
          await supabase.from('modifier_items').update({
            name: item.name,
            price: Number(item.price) || 0,
            is_visible: item.is_visible,
            position: item.position,
            max_qty: Number(item.max_qty) || 1
          }).eq('id', item.id);
        }
      }

      return finalCatId;
    },
    getProductCategories: async (productId) => {
      if (!productId) return [];
      const { data, error } = await supabase
        .from('product_modifier_categories')
        .select('category_id')
        .eq('product_id', productId);
      if (error) throw error;
      return data.map(item => item.category_id);
    },
    associateCategory: async (productId, categoryId) => {
      const { data, error } = await supabase
        .from('product_modifier_categories')
        .insert([{ product_id: productId, category_id: categoryId }]);
      if (error) throw error;
      return true;
    },
    disassociateCategory: async (productId, categoryId) => {
      const { error } = await supabase
        .from('product_modifier_categories')
        .delete()
        .match({ product_id: productId, category_id: categoryId });
      if (error) throw error;
      return true;
    }
  },

  // =============================================
  // SESIONES DE CAJA
  // =============================================
  cashSessions: {
    getAll: async (filters = {}) => {
      const storeId = getStoreId();
      let query = supabase
        .from('cash_sessions')
        .select('*')
        .eq('store_id', storeId)
        .order('opened_at', { ascending: false });

      if (filters.status) {
        query = query.eq('status', filters.status);
      }
      if (filters.registerName) {
        query = query.eq('register_name', filters.registerName);
      }
      if (filters.startDate) {
        query = query.gte('opened_at', filters.startDate);
      }
      if (filters.endDate) {
        query = query.lte('opened_at', filters.endDate);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },

    getOpen: async (registerName) => {
      const storeId = getStoreId();
      let query = supabase
        .from('cash_sessions')
        .select('*')
        .eq('store_id', storeId)
        .eq('status', 'open');

      if (registerName) {
        query = query.eq('register_name', registerName);
      }

      // Evitar error PGRST116 si por accidente hay múltiples cajas abiertas
      const { data, error } = await query
        .order('opened_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      
      if (error) throw error;
      return data;
    },

    open: async (data) => {
      const storeId = getStoreId();
      const sessionData = {
        id: uuidv4(),
        store_id: storeId,
        register_name: data.registerName || 'Caja principal',
        opened_at: data.openedAt || new Date().toISOString(),
        open_amount: parseFloat(data.openAmount) || 0,
        opened_by: data.openedBy || '',
        status: 'open'
      };

      const { data: created, error } = await supabase
        .from('cash_sessions')
        .insert(sessionData)
        .select()
        .single();
      if (error) throw error;
      return created;
    },

    close: async (id, data) => {
      const closeData = {
        closed_at: data.closedAt || new Date().toISOString(),
        system_count: parseFloat(data.systemCount) || 0,
        manual_count: parseFloat(data.manualCount) || 0,
        difference: parseFloat(data.difference) || 0,
        comments: data.comments || '',
        status: 'closed',
        updated_at: new Date().toISOString()
      };

      const { data: updated, error } = await supabase
        .from('cash_sessions')
        .update(closeData)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return updated;
    },

    delete: async (id) => {
      const { error } = await supabase
        .from('cash_sessions')
        .delete()
        .eq('id', id);
      if (error) throw error;
      return { success: true };
    }
  },

  // =============================================
  // FINANCIAL RECORDS (Gastos e Ingresos)
  // =============================================
  financialRecords: {
    getAll: async (typeFilter) => {
      const storeId = getStoreId();
      let query = supabase
        .from('financial_records')
        .select('*')
        .eq('store_id', storeId)
        .order('created_at', { ascending: false });
        
      if (typeFilter && typeFilter !== 'all') {
        query = query.eq('type', typeFilter);
      }
      
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    create: async (data) => {
      const storeId = getStoreId();
      
      let recordType = data.type;
      if (data.type === 'Gastos') recordType = 'expense';
      if (data.type === 'Ingresos') recordType = 'income';
      
      const record = {
        id: uuidv4(),
        store_id: storeId,
        type: recordType,
        concept: data.concept || (data.type === 'Gastos' || data.type === 'Ingresos' ? data.category : 'Registro manual') || 'Registro manual',
        amount: parseFloat(data.amount) || 0,
        category: (data.type === 'Gastos' || data.type === 'Ingresos' ? data.method : data.category) || 'Efectivo',
        notes: data.notes || '',
      };
      
      const { data: createdRecord, error } = await supabase
        .from('financial_records')
        .insert([record])
        .select()
        .single();
        
      if (error) throw error;
      return createdRecord;
    },
    delete: async (id) => {
      const { error } = await supabase
        .from('financial_records')
        .delete()
        .eq('id', id);
      if (error) throw error;
      return { success: true };
    },
    
    getSince: async (timestamp) => {
      const storeId = getStoreId();
      const { data, error } = await supabase
        .from('financial_records')
        .select('*')
        .eq('store_id', storeId)
        .gte('created_at', timestamp)
        .order('created_at', { ascending: false });
        
      if (error) throw error;
      return data || [];
    }
  },

  // =============================================
  // INVENTARIO / INVENTORY
  // =============================================
  inventory: {
    getAll: async () => {
      const storeId = getStoreId();
      const { data, error } = await supabase
        .from('inventory')
        .select('*')
        .eq('store_id', storeId)
        .order('product_name');
      if (error) throw error;
      return data;
    },
    create: async (item) => {
      const storeId = getStoreId();
      const { data, error } = await supabase
        .from('inventory')
        .insert([{ ...item, id: uuidv4(), store_id: storeId }])
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    adjust: async (id, adjustment, reason) => {
      const storeId = getStoreId();
      const { data: item, error: fetchErr } = await supabase
        .from('inventory')
        .select('current_stock')
        .eq('id', id)
        .single();
      if (fetchErr) throw fetchErr;

      const newStock = Number(item.current_stock) + Number(adjustment);
      const { data, error } = await supabase
        .from('inventory')
        .update({ current_stock: newStock })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      
      await supabase.from('inventory_history').insert([{
        id: uuidv4(),
        store_id: storeId,
        inventory_id: id,
        adjustment: adjustment,
        reason: reason
      }]);
      return data;
    },
    delete: async (id) => {
      const { error } = await supabase.from('inventory').delete().eq('id', id);
      if (error) throw error;
      return { success: true };
    }
  },

  // =============================================
  // TIENDAS CONJUNTAS / JOINT STORES
  // =============================================
  jointStores: {
    getAll: async () => {
      const { data, error } = await supabase.from('joint_stores').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    create: async (storeData) => {
      const { data, error } = await supabase.from('joint_stores').insert([storeData]).select().single();
      if (error) throw error;
      return data;
    },
    getSellers: async (storeId) => {
      const { data, error } = await supabase.from('joint_store_sellers').select('*').eq('store_id', storeId);
      if (error) throw error;
      return data || [];
    },
    updateSellers: async (storeId, sellersData) => {
      await supabase.from('joint_store_sellers').delete().eq('store_id', storeId);
      if (sellersData && sellersData.length > 0) {
        const payload = sellersData.map(s => ({
          store_id: storeId,
          user_id: s.user_id,
          checkout_fields: s.checkout_fields || ['Nombre', 'Teléfono']
        }));
        const { error } = await supabase.from('joint_store_sellers').insert(payload);
        if (error) throw error;
      }
      return { success: true };
    }
  },

  // =============================================
  // USUARIOS / USERS (Profiles)
  // =============================================
  users: {
    getAll: async () => {
      const { data, error } = await supabase.from('profiles').select('*');
      if (error) throw error;
      return data || [];
    },
    updatePhone: async (userId, phone) => {
      const { error } = await supabase.from('profiles').update({ phone }).eq('id', userId);
      if (error) throw error;
      return { success: true };
    }
  },

  // =============================================
  // CONFIGURACIÓN / SETTINGS
  // =============================================
  settings: {
    getSetting: async (key) => {
      const storeId = getStoreId();
      const { data, error } = await supabase
        .from('settings')
        .select('value')
        .eq('store_id', storeId)
        .eq('key', key)
        .maybeSingle();
      if (error && error.code !== 'PGRST116') throw error; // PGRST116 is 0 rows which is fine
      return data ? JSON.parse(data.value) : null;
    },
    setSetting: async (key, value) => {
      const storeId = getStoreId();
      const { error } = await supabase
        .from('settings')
        .upsert({ store_id: storeId, key: key, value: JSON.stringify(value) }, { onConflict: 'store_id,key' });
      if (error) throw error;
    }
  }
};

export default supabaseAdapter;
