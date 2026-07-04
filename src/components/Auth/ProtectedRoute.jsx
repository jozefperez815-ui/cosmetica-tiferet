/**
 * ========================================================
 * ProtectedRoute - Guardia de rutas privadas
 * ========================================================
 * 
 * Envuelve las rutas del POS. Si no hay sesión activa,
 * redirige automáticamente a /login.
 * ========================================================
 */

import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

export default function ProtectedRoute() {
  const { user, loading, logout } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        background: '#f3f4f6',
        color: '#6b7280',
        fontSize: '16px'
      }}>
        Verificando sesión...
      </div>
    );
  }

  if (!user) {
    // Guarda la ruta intentada para redirigir después del login
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Si el usuario acaba de registrarse y no tiene permisos
  if (user.roles?.includes('pending')) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        background: '#111827',
        color: '#f9fafb',
        fontFamily: 'Inter, sans-serif',
        textAlign: 'center',
        padding: '20px'
      }}>
        <div style={{ fontSize: '48px', marginBottom: '20px' }}>⏳</div>
        <h1 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '12px' }}>Cuenta en Revisión</h1>
        <p style={{ color: '#9ca3af', maxWidth: '400px', marginBottom: '30px', lineHeight: '1.6' }}>
          Tu registro se ha completado exitosamente. Por favor, espera a que el administrador del sistema asigne tus permisos para poder acceder al Punto de Venta.
        </p>
        <button 
          onClick={async () => {
            await logout();
            window.location.href = '/login';
          }}
          style={{
            background: '#374151',
            color: '#fff',
            border: 'none',
            padding: '10px 20px',
            borderRadius: '8px',
            cursor: 'pointer',
            fontWeight: '500',
            transition: 'background 0.2s'
          }}
          onMouseOver={(e) => e.target.style.background = '#4b5563'}
          onMouseOut={(e) => e.target.style.background = '#374151'}
        >
          Cerrar sesión
        </button>
      </div>
    );
  }

  return <Outlet />;
}
