import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../services/supabaseClient';

function getStoreId() {
  try {
    const session = JSON.parse(localStorage.getItem('pos_session') || '{}');
    return session.id || 'default';
  } catch {
    return 'default';
  }
}

export default function useRooms() {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchRooms = useCallback(async () => {
    try {
      setLoading(true);
      const storeId = getStoreId();

      // Fetch rooms
      const { data: roomsData, error: roomsError } = await supabase
        .from('rooms')
        .select('*')
        .eq('store_id', storeId)
        .order('position', { ascending: true });

      if (roomsError) throw roomsError;

      // Fetch tables for all rooms
      const roomIds = (roomsData || []).map(r => r.id);
      let tablesData = [];
      if (roomIds.length > 0) {
        const { data, error: tablesError } = await supabase
          .from('tables')
          .select('*')
          .in('room_id', roomIds)
          .order('position', { ascending: true });

        if (tablesError) throw tablesError;
        tablesData = data || [];
      }

      // Merge tables into rooms
      const merged = (roomsData || []).map(room => ({
        ...room,
        tables: tablesData.filter(t => t.room_id === room.id)
      }));

      setRooms(merged);
    } catch (err) {
      console.error('Error in fetchRooms:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRooms();

    const storeId = getStoreId();
    const tablesSubscription = supabase
      .channel('public:tables')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tables', filter: `store_id=eq.${storeId}` }, (payload) => {
        // En lugar de hacer una actualización manual compleja, 
        // simplemente recargamos las mesas para mantener la consistencia
        fetchRooms();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(tablesSubscription);
    };
  }, [fetchRooms]);

  const addRoom = async (name = 'Nueva sala') => {
    const storeId = getStoreId();
    const newId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const position = rooms.length;

    const { data, error } = await supabase
      .from('rooms')
      .insert({ id: newId, store_id: storeId, name, position })
      .select()
      .single();

    if (error) {
      console.error('Error adding room:', error);
      return null;
    }

    const newRoom = { ...data, tables: [] };
    setRooms(prev => [...prev, newRoom]);
    return newRoom;
  };

  const updateRoom = async (id, name) => {
    const { error } = await supabase
      .from('rooms')
      .update({ name, updated_at: new Date().toISOString() })
      .eq('id', id);

    if (error) {
      console.error('Error updating room:', error);
      return;
    }
    setRooms(prev => prev.map(r => r.id === id ? { ...r, name } : r));
  };

  const deleteRoom = async (id) => {
    const { error } = await supabase
      .from('rooms')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting room:', error);
      return;
    }
    setRooms(prev => prev.filter(r => r.id !== id));
  };

  const addTable = async (roomId, name) => {
    const storeId = getStoreId();
    const room = rooms.find(r => r.id === roomId);
    const tableCount = room?.tables?.length || 0;
    const tableName = name || `${tableCount + 1}`;
    const newId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    const { data, error } = await supabase
      .from('tables')
      .insert({
        id: newId,
        store_id: storeId,
        room_id: roomId,
        name: tableName,
        position: tableCount
      })
      .select()
      .single();

    if (error) {
      console.error('Error adding table:', error);
      return null;
    }

    setRooms(prev => prev.map(r => {
      if (r.id === roomId) {
        return { ...r, tables: [...(r.tables || []), data] };
      }
      return r;
    }));
    return data;
  };

  const updateTable = async (tableId, roomId, updateData) => {
    const { error } = await supabase
      .from('tables')
      .update({ ...updateData, updated_at: new Date().toISOString() })
      .eq('id', tableId);

    if (error) {
      console.error('Error updating table:', error);
      return;
    }
    setRooms(prev => prev.map(r => {
      if (r.id === roomId) {
        return {
          ...r,
          tables: r.tables.map(t => t.id === tableId ? { ...t, ...updateData } : t)
        };
      }
      return r;
    }));
  };

  const deleteTable = async (tableId, roomId) => {
    const { error } = await supabase
      .from('tables')
      .delete()
      .eq('id', tableId);

    if (error) {
      console.error('Error deleting table:', error);
      return;
    }
    setRooms(prev => prev.map(r => {
      if (r.id === roomId) {
        return {
          ...r,
          tables: r.tables.filter(t => t.id !== tableId)
        };
      }
      return r;
    }));
  };

  return {
    rooms,
    loading,
    fetchRooms,
    addRoom,
    updateRoom,
    deleteRoom,
    addTable,
    updateTable,
    deleteTable
  };
}
