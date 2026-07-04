/**
 * ========================================================
 * App - Enrutador principal
 * ========================================================
 * 
 * Define todas las rutas de la aplicación:
 * - Públicas: /login
 * - Privadas (POS): /pos/* protegidas por ProtectedRoute
 * 
 * 🔄 MIGRACIÓN A SUPABASE: No requiere cambios.
 * ========================================================
 */

import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import LoginPage from './components/Auth/LoginPage';
import ProtectedRoute from './components/Auth/ProtectedRoute';
import LicenseGate from './components/Auth/LicenseGate';
import PosLayout from './layouts/PosLayout';
import OrdersPage from './components/Orders/OrdersPage';
import HistoryPage from './components/History/HistoryPage';
import ReportsPage from './components/Reports/ReportsPage';
import FinancialRecordsPage from './components/FinancialRecords/FinancialRecordsPage';
import CashSessionsPage from './components/CashSessions/CashSessionsPage';
import InventoryPage from './components/Inventory/InventoryPage';
import LandingsPage from './components/Landings/LandingsPage';
import CustomersPage from './components/Customers/CustomersPage';
import OrderConfigPage from './components/OrderConfig/OrderConfigPage';
import MenuPage from './pages/MenuPage';
import ModifiersPage from './pages/ModifiersPage/ModifiersPage';
import PublicMenuPage from './pages/PublicMenu/PublicMenuPage';
import BusinessConfigPage from './components/BusinessConfig/BusinessConfigPage';
import PrinterConfigPage from './components/PrinterConfig/PrinterConfigPage';
import ReloadPrompt from './components/ReloadPrompt/ReloadPrompt';
import './App.css';

export default function App() {
  const location = useLocation();
  const isPublicRoute = location.pathname.startsWith('/menu') || location.pathname.startsWith('/marketplace');

  return (
    <>
      {!isPublicRoute && <ReloadPrompt />}
      <Routes>
      {/* Ruta raíz → redirige al POS */}
      <Route path="/" element={<Navigate to="/pos" replace />} />

      {/* Login (pública) */}
      <Route path="/login" element={<LoginPage />} />

      {/* Menú público para clientes (NO requiere login) */}
      <Route path="/menu/:storeSlug" element={<PublicMenuPage />} />

      {/* Rutas protegidas del POS */}
      <Route element={<ProtectedRoute />}>
        <Route path="/pos" element={<PosLayout />}>
          <Route index element={<Navigate to="pedidos" replace />} />

          {/* Módulos libres (licencia básica y completa) */}
          <Route path="pedidos" element={<OrdersPage />} />
          <Route path="menu" element={<MenuPage />} />
          <Route path="modificadores" element={<ModifiersPage />} />

          {/* Módulos con gate de licencia */}
          <Route path="historial" element={<LicenseGate><HistoryPage /></LicenseGate>} />
          <Route path="reportes" element={<LicenseGate><ReportsPage /></LicenseGate>} />
          <Route path="registros-financieros" element={<LicenseGate><FinancialRecordsPage /></LicenseGate>} />
          <Route path="cajas" element={<LicenseGate><CashSessionsPage /></LicenseGate>} />
          <Route path="inventario" element={<LicenseGate><InventoryPage /></LicenseGate>} />
          <Route path="landings" element={<LicenseGate><LandingsPage /></LicenseGate>} />
          <Route path="clientes" element={<LicenseGate><CustomersPage /></LicenseGate>} />
          <Route path="configuracion-pedidos" element={<LicenseGate><OrderConfigPage /></LicenseGate>} />
          <Route path="configuracion-negocio" element={<LicenseGate><BusinessConfigPage /></LicenseGate>} />
          <Route path="configuracion-impresoras" element={<LicenseGate><PrinterConfigPage /></LicenseGate>} />
        </Route>
      </Route>

      {/* 404 */}
      <Route path="*" element={<Navigate to="/pos" replace />} />
    </Routes>
    </>
  );
}
