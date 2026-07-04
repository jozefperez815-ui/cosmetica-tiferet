/**
 * ========================================================
 * LicenseGate - Control de acceso por licencia
 * ========================================================
 * 
 * Envuelve páginas del POS. Si el usuario tiene
 * licencia_basica y el módulo no está permitido,
 * muestra el contenido opaco con un candado encima.
 * 
 * Usuarios con licencia_completa o admin: acceso total.
 * ========================================================
 */

import { useAuth } from '../../contexts/AuthContext';
import { Lock, Sparkles } from 'lucide-react';
import './LicenseGate.css';

// Rutas permitidas para licencia básica
const BASIC_ALLOWED_PATHS = [
  '/pos/pedidos',
  '/pos/menu',
];

function hasFullAccess(roles = []) {
  return roles.includes('admin') || roles.includes('licencia_completa');
}

function isBasicLicense(roles = []) {
  return roles.includes('licencia_basica') && !hasFullAccess(roles);
}

export function useIsLocked(path) {
  const { user } = useAuth();
  const roles = user?.roles || [];
  if (!isBasicLicense(roles)) return false;
  return !BASIC_ALLOWED_PATHS.some(p => path.startsWith(p));
}

export default function LicenseGate({ children }) {
  const { user } = useAuth();
  const roles = user?.roles || [];

  // Full access: render normally
  if (hasFullAccess(roles)) {
    return children;
  }

  // Not basic license (e.g., only vendedor without license roles): render normally
  if (!isBasicLicense(roles)) {
    return children;
  }

  // Basic license: check current path
  const currentPath = window.location.pathname;
  const isAllowed = BASIC_ALLOWED_PATHS.some(p => currentPath.startsWith(p));

  if (isAllowed) {
    return children;
  }

  // Locked: show content behind opaque overlay
  return (
    <div className="license-gate">
      <div className="license-gate__content">
        {children}
      </div>
      <div className="license-gate__overlay">
        <div className="license-gate__card">
          <div className="license-gate__icon">
            <Lock size={32} />
          </div>
          <h2>Módulo Bloqueado</h2>
          <p>Tu licencia básica solo incluye acceso a <strong>Pedidos</strong> y <strong>Productos</strong>.</p>
          <div className="license-gate__upgrade">
            <Sparkles size={16} />
            <span>Actualiza a Licencia Completa para desbloquear todos los módulos</span>
          </div>
        </div>
      </div>
    </div>
  );
}
