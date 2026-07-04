/**
 * ========================================================
 * AuthContext - Proveedor de autenticación
 * ========================================================
 * 
 * Maneja el estado de sesión de forma global.
 * Modificado para usar Supabase Auth.
 * ========================================================
 */

import { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../services/supabaseClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = async (sessionUser, isInitialLoad = false) => {
    try {
      // Intentar obtener el perfil usando maybeSingle para evitar error 406 en consola
      let { data: profile, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', sessionUser.id)
        .maybeSingle();

      if (error) {
        console.error("Error al obtener perfil (posible falla de red):", error);
        // Si falló la red pero ya tenemos el usuario en memoria, mantenemos la sesión intacta
        if (!isInitialLoad) return; 
      }

      if (!profile && !error) {
        // Si realmente no existe en la base de datos (recién registrado o borrado manual)
        profile = {
          name: sessionUser.user_metadata?.name || '',
          roles: ['pending']
        };
      }

      // Consultar a qué tienda pertenece este usuario
      let storeId = sessionUser.id; // Fallback por si es dueño y aún no tiene registro en sellers
      const { data: sellerData } = await supabase
        .from('joint_store_sellers')
        .select('store_id')
        .eq('user_id', sessionUser.id)
        .maybeSingle();

      if (sellerData && sellerData.store_id) {
        storeId = sellerData.store_id;
      }

      if (profile) {
        setUser(prevUser => {
          // Solo actualizamos el estado si realmente hubo cambios para evitar renders innecesarios
          if (prevUser && prevUser.id === sessionUser.id && prevUser.roles?.join(',') === profile.roles?.join(',')) {
            return prevUser;
          }
          return {
            id: sessionUser.id,
            email: sessionUser.email,
            name: profile.name,
            roles: profile.roles,
            store_id: storeId,
          };
        });
        
        // EL SECRETO DEL MULTI-TENANT: 
        // pos_session guarda el storeId como 'id' para que supabaseAdapter apunte a la tienda correcta.
        localStorage.setItem('pos_session', JSON.stringify({ 
          id: storeId, 
          user_id: sessionUser.id,
          email: sessionUser.email 
        }));
      }
    } catch (err) {
      console.error("Error loading profile:", err);
    } finally {
      if (isInitialLoad) setLoading(false);
    }
  };

  useEffect(() => {
    let mounted = true;

    // 1. Revisar sesión actual de Supabase al cargar la app
    supabase.auth.getSession().then(({ data: { session }, error }) => {
      if (!mounted) return;
      if (error) console.error("Error getSession:", error);
      
      if (session) {
        loadProfile(session.user, true);
      } else {
        setLoading(false);
      }
    });

    // 2. Escuchar cambios de autenticación en segundo plano
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      console.log('Evento Auth de Supabase:', event);

      if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') {
        if (session) loadProfile(session.user, true);
      } else if (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        // En background (refrescos de token cada hora), actualizamos silenciosamente
        if (session) loadProfile(session.user, false);
      } else if (event === 'SIGNED_OUT') {
        // PREVENCIÓN DE CIERRE FORZADO (Anti-kick)
        // Solo limpiamos la sesión local si el usuario apretó explícitamente "Cerrar Sesión"
        const isIntentional = sessionStorage.getItem('intentional_logout') === 'true';
        if (isIntentional) {
          setUser(null);
          localStorage.removeItem('pos_session');
          sessionStorage.removeItem('intentional_logout');
          setLoading(false);
        } else {
          console.warn('⚠️ Supabase emitió SIGNED_OUT inesperadamente (posible falla de red/token). Sesión retenida en UI para evitar pérdida de datos.');
          // Intentamos restaurar silenciosamente si fue un glitch
          supabase.auth.getSession().then(({ data }) => {
             if (data?.session) {
               console.log('✅ Sesión recuperada tras glitch de SIGNED_OUT');
             }
          });
        }
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const login = async (email, password) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (err) {
      return { success: false, error: 'Error de conexión con el servidor' };
    }
  };

  const register = async (email, password, name) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            name: name
          }
        }
      });

      if (error) {
        return { success: false, error: error.message };
      }
      
      return { success: true };
    } catch (err) {
      return { success: false, error: 'Error de conexión con el servidor' };
    }
  };

  const logout = async () => {
    sessionStorage.setItem('intentional_logout', 'true');
    await supabase.auth.signOut();
    setUser(null);
    localStorage.removeItem('pos_session');
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  }
  return context;
}

export default AuthContext;
