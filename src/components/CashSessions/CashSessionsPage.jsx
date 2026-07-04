import { useState, useEffect } from 'react';
import db from '../../services/database';
import { History, RefreshCw, Settings, CheckCircle2,
  X, Info, Plus, Lock,
  DollarSign, PlusCircle, ChevronRight, ChevronDown, ChevronLeft,
  Clock, Calendar as CalendarIcon, Clock as ClockIcon,
  Monitor, User, MoreVertical
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import './CashSessionsPage.css';

export default function CashSessionsPage() {
  const { user } = useAuth();
  const userEmail = user?.email || 'Admin';
  const [cashRegisters, setCashRegisters] = useState([
    { id: 'principal', name: 'Caja principal', is_default: true, assigned_rooms: [] }
  ]);
  const [activeTabId, setActiveTabId] = useState('principal');
  const [showConfig, setShowConfig] = useState(false);
  const [cashOpen, setCashOpen] = useState(false);
  const [showOpenModal, setShowOpenModal] = useState(false);
  const [showRecordDrawer, setShowRecordDrawer] = useState(false);
  const [showDetailsDrawer, setShowDetailsDrawer] = useState(false);
  const [detailsExpanded, setDetailsExpanded] = useState({ efectivo: true, tarjeta: true, ingresos: false, gastosEfectivo: false, gastosTarjeta: false });
  const [autoReminder, setAutoReminder] = useState(true);

  // Modals & Views
  const [viewMode, setViewMode] = useState('dashboard'); // 'dashboard' | 'history'
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [closeForm, setCloseForm] = useState({ manualCount: '', comments: '' });
  const [historyPeriod, setHistoryPeriod] = useState('30d');
  const [showPeriodDropdown, setShowPeriodDropdown] = useState(false);

  // History data (dynamic state)
  const [cashHistory, setCashHistory] = useState([]);

  // New config states
  const [isCreatingRegister, setIsCreatingRegister] = useState(false);
  const [editingRegisterId, setEditingRegisterId] = useState(null);
  const [registerForm, setRegisterForm] = useState({ name: '', assignRooms: false, rooms: [] });
  const [activeDropdown, setActiveDropdown] = useState(null); // For 3-dots menu

  // Mock rooms available to assign
  const mockRooms = [
    { id: 'r1', name: 'Salón Principal' },
    { id: 'r2', name: 'Terraza' },
    { id: 'r3', name: 'Barra' }
  ];

  const activeRegister = cashRegisters.find(r => r.id === activeTabId) || cashRegisters[0];

  /* ─── Form data for open modal & new record ─── */
  const now = new Date();
  const todayStr = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getFullYear()).slice(2)}`;
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const [openForm, setOpenForm] = useState({
    name: '',
    date: todayStr,
    time: timeStr,
    amount: 0,
  });

  const [recordForm, setRecordForm] = useState({
    type: 'Gastos', // 'Gastos' | 'Ingresos'
    date: todayStr,
    time: timeStr,
    amount: 0,
    category: 'Registro manual',
    method: 'Efectivo',
    notes: ''
  });

  /* ─── Financial Records & Categories States ─── */
  const [financialRecords, setFinancialRecords] = useState([]);
  const [expenseCategories, setExpenseCategories] = useState(['Registro manual', 'Reembolsos', 'Pago a repartidores', 'Pago de propinas', 'Insumos', 'Otros']);
  const [incomeCategories, setIncomeCategories] = useState(['Registro manual']);
  const [showCategoryDrawer, setShowCategoryDrawer] = useState(false);
  const [newExpenseCategory, setNewExpenseCategory] = useState('');
  const [newIncomeCategory, setNewIncomeCategory] = useState('');
  const [showCommentInput, setShowCommentInput] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null); // For record details drawer

  /* ─── Datos visuales de ejemplo ─── */
  const [salesIncome, setSalesIncome] = useState(0);
  
  // Calcular Gastos en Efectivo e Ingresos Manuales en Efectivo
  const manualCashIncome = financialRecords.filter(r => r.type === 'income' && r.category === 'Efectivo').reduce((sum, r) => sum + parseFloat(r.amount), 0);
  const manualCashExpense = financialRecords.filter(r => r.type === 'expense' && r.category === 'Efectivo').reduce((sum, r) => sum + parseFloat(r.amount), 0);
  const manualCardExpense = financialRecords.filter(r => r.type === 'expense' && r.category === 'Tarjeta').reduce((sum, r) => sum + parseFloat(r.amount), 0);
  const manualCardIncome = financialRecords.filter(r => r.type === 'income' && r.category === 'Tarjeta').reduce((sum, r) => sum + parseFloat(r.amount), 0);
  
  const cashAmount = (parseFloat(openForm.amount) || 0) + salesIncome + manualCashIncome - manualCashExpense;
  const cardAmount = manualCardIncome - manualCardExpense; // Tarjeta base calc
  const systemTotal = cashAmount + cardAmount;

  const [itemsPerPage, setItemsPerPage] = useState(25);

  // Group expenses for details drawer
  const getExpensesByCategory = (method) => {
    const expenses = financialRecords.filter(r => r.type === 'expense' && r.category === method);
    const grouped = {};
    expenses.forEach(e => {
      grouped[e.concept] = (grouped[e.concept] || 0) + parseFloat(e.amount);
    });
    return grouped;
  };
  const gastosEfectivoByCategory = getExpensesByCategory('Efectivo');
  const gastosTarjetaByCategory = getExpensesByCategory('Tarjeta');

  /* ─── Period filter helpers ─── */
  const periodOptions = [
    { key: 'today', label: 'Hoy' },
    { key: 'yesterday', label: 'Ayer' },
    { key: '7d', label: 'Últimos 7 días' },
    { key: '14d', label: 'Últimos 14 días' },
    { key: '30d', label: 'Últimos 30 días' },
  ];

  const getPeriodLabel = (key) => periodOptions.find(o => o.key === key)?.label || 'Últimos 30 días';

  const getDateRange = (key) => {
    const end = new Date();
    const start = new Date();
    const fmt = (d) => {
      const day = String(d.getDate()).padStart(2, '0');
      const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
      return `${day} ${months[d.getMonth()]} ${d.getFullYear()}`;
    };
    switch (key) {
      case 'today':
        return fmt(end);
      case 'yesterday':
        start.setDate(start.getDate() - 1);
        return fmt(start);
      case '7d':
        start.setDate(start.getDate() - 7);
        return `${fmt(start)} - ${fmt(end)}`;
      case '14d':
        start.setDate(start.getDate() - 14);
        return `${fmt(start)} - ${fmt(end)}`;
      case '30d':
      default:
        start.setDate(start.getDate() - 30);
        return `${fmt(start)} - ${fmt(end)}`;
    }
  };

  /* ─── Database Integration ─── */
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedSession, setSelectedSession] = useState(null);

  // Load open session for active register
  useEffect(() => {
    const loadOpenSession = async () => {
      try {
        const session = await db.cashSessions.getOpen(activeRegister.name);
        if (session) {
          setCashOpen(true);
          setCurrentSessionId(session.id);
          // Set form values based on session
          const dateObj = new Date(session.opened_at);
          setOpenForm(prev => ({
            ...prev,
            date: `${String(dateObj.getDate()).padStart(2, '0')}/${String(dateObj.getMonth() + 1).padStart(2, '0')}/${String(dateObj.getFullYear()).slice(2)}`,
            time: `${String(dateObj.getHours()).padStart(2, '0')}:${String(dateObj.getMinutes()).padStart(2, '0')}`,
            amount: session.open_amount,
            openedBy: session.opened_by || 'Admin'
          }));

          // Fetch incomes (sales) since opening
          const income = await db.orders.getSalesSince(session.opened_at);
          setSalesIncome(income);

          // Fetch financial records since opening
          const records = await db.financialRecords.getSince(session.opened_at);
          setFinancialRecords(records);
        } else {
          setCashOpen(false);
          setCurrentSessionId(null);
          setSalesIncome(0);
          setFinancialRecords([]);
        }
        
        // Load custom categories from settings
        try {
          const expCats = await db.settings.getSetting('expense_categories');
          if (expCats) setExpenseCategories(expCats);
          
          const incCats = await db.settings.getSetting('income_categories');
          if (incCats) setIncomeCategories(incCats);
        } catch(e) {
          console.error("Error loading categories", e);
        }
        
      } catch (err) {
        console.error("Error loading open session:", err);
      }
    };
    loadOpenSession();
  }, [activeRegister.name, viewMode]);

  const handleRefresh = async () => {
    if (viewMode !== 'dashboard') return;
    try {
      const session = await db.cashSessions.getOpen(activeRegister.name);
      if (session) {
        const income = await db.orders.getSalesSince(session.opened_at);
        setSalesIncome(income);
        const records = await db.financialRecords.getSince(session.opened_at);
        setFinancialRecords(records);
      }
    } catch(e) {
      console.error("Error refreshing", e);
    }
  };

  // Load history when in history mode
  useEffect(() => {
    const loadHistory = async () => {
      if (viewMode !== 'history') return;
      try {
        const end = new Date();
        const start = new Date();
        switch (historyPeriod) {
          case 'yesterday':
            start.setDate(start.getDate() - 1);
            end.setDate(end.getDate() - 1);
            break;
          case '7d':
            start.setDate(start.getDate() - 7);
            break;
          case '14d':
            start.setDate(start.getDate() - 14);
            break;
          case '30d':
          default:
            start.setDate(start.getDate() - 30);
            break;
        }
        start.setHours(0, 0, 0, 0);
        end.setHours(23, 59, 59, 999);

        const data = await db.cashSessions.getAll({
          startDate: start.toISOString(),
          endDate: end.toISOString()
        });

        const formattedHistory = data.map(s => {
          const oDate = new Date(s.opened_at);
          const cDate = s.closed_at ? new Date(s.closed_at) : null;
          const fmtDate = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(2)}`;
          const fmtTime = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

          return {
            id: s.id,
            openTime: fmtTime(oDate),
            openDate: fmtDate(oDate),
            closeTime: cDate ? fmtTime(cDate) : '--:--',
            closeDate: cDate ? fmtDate(cDate) : '--/--/--',
            register: s.register_name,
            sysCount: s.system_count || 0,
            manualCount: s.manual_count || 0,
            diff: s.difference || 0,
            status: s.status === 'open' ? 'Abierto' : 'Cerrado',
            openedBy: s.opened_by || 'EMILIANO 698',
            openAmount: s.open_amount || 0,
            comments: s.comments || ''
          };
        });
        setCashHistory(formattedHistory);
      } catch (err) {
        console.error("Error loading history:", err);
      }
    };
    loadHistory();
  }, [viewMode, historyPeriod]);

  /* ─── Categories Management Logic ─── */
  const handleAddCategory = async (type) => {
    try {
      if (type === 'expense' && newExpenseCategory.trim()) {
        const updated = [...expenseCategories, newExpenseCategory.trim()];
        setExpenseCategories(updated);
        setNewExpenseCategory('');
        await db.settings.setSetting('expense_categories', updated);
      } else if (type === 'income' && newIncomeCategory.trim()) {
        const updated = [...incomeCategories, newIncomeCategory.trim()];
        setIncomeCategories(updated);
        setNewIncomeCategory('');
        await db.settings.setSetting('income_categories', updated);
      }
    } catch(e) {
      console.error("Error saving category", e);
    }
  };

  const handleDeleteCategory = async (type, categoryToDelete) => {
    try {
      if (type === 'expense') {
        const updated = expenseCategories.filter(c => c !== categoryToDelete);
        setExpenseCategories(updated);
        if (recordForm.category === categoryToDelete) setRecordForm({...recordForm, category: updated[0] || 'Registro manual'});
        await db.settings.setSetting('expense_categories', updated);
      } else if (type === 'income') {
        const updated = incomeCategories.filter(c => c !== categoryToDelete);
        setIncomeCategories(updated);
        if (recordForm.category === categoryToDelete) setRecordForm({...recordForm, category: updated[0] || 'Registro manual'});
        await db.settings.setSetting('income_categories', updated);
      }
    } catch(e) {
      console.error("Error deleting category", e);
    }
  };

  /* ─── Financial Record Submit Logic ─── */
  const handleRecordSubmit = async () => {
    if (!recordForm.amount || parseFloat(recordForm.amount) <= 0) return;
    setIsSubmitting(true);
    try {
      await db.financialRecords.create({
        type: recordForm.type,
        amount: recordForm.amount,
        category: recordForm.category,
        method: recordForm.method,
        notes: recordForm.notes
      });
      // Update local state by fetching again
      if (currentSessionId) {
        const session = await db.cashSessions.getOpen(activeRegister.name);
        if (session) {
          const records = await db.financialRecords.getSince(session.opened_at);
          setFinancialRecords(records);
        }
      }
      setShowRecordDrawer(false);
      setRecordForm({ ...recordForm, amount: 0, notes: '' });
      setShowCommentInput(false);
    } catch(err) {
      console.error("Error creating financial record", err);
    }
    setIsSubmitting(false);
  };

  const currentCategories = recordForm.type === 'Gastos' ? expenseCategories : incomeCategories;

  return (
    <div className="cash-page">
      {/* ── Top Bar ── */}
      <div className="cash-topbar">
        {viewMode === 'dashboard' ? (
          <>
            <div className="cash-tabs">
              {cashRegisters.map(reg => (
                <button
                  key={reg.id}
                  className={`cash-tab ${activeTabId === reg.id ? 'cash-tab--active' : ''}`}
                  onClick={() => setActiveTabId(reg.id)}
                >
                  {reg.name}
                  {activeTabId === reg.id && <span className="cash-tab__dot" />}
                </button>
              ))}
            </div>

            <div className="cash-topbar__actions">
              <button 
                className="cash-topbar__btn cash-topbar__btn--text"
                onClick={() => setViewMode('history')}
              >
                <History size={16} />
                Historial de cajas
              </button>
              <button 
                className="cash-topbar__btn cash-topbar__btn--icon"
                onClick={handleRefresh}
              >
                <RefreshCw size={16} />
              </button>
              <button
                className="cash-topbar__btn cash-topbar__btn--icon"
                onClick={() => setShowConfig(true)}
              >
                <Settings size={16} />
              </button>
            </div>
          </>
        ) : (
          <div className="cash-history-header">
            <button 
              className="cash-history-back"
              onClick={() => setViewMode('dashboard')}
            >
              <ChevronLeft size={20} className="cash-history-back-icon" /> Historial de cajas
            </button>
          </div>
        )}
      </div>

      {/* ── Main Content ── */}
      {viewMode === 'history' ? (
        <div className="cash-history">
          <div className="cash-history__filters">
            <div className="cash-history__filter-group" onClick={() => setShowPeriodDropdown(!showPeriodDropdown)}>
              <CalendarIcon size={16} className="text-gray" />
              <span className="cash-history__filter-val">{getPeriodLabel(historyPeriod)}</span>
              <ChevronDown size={14} className={`text-gray cash-history__chevron ${showPeriodDropdown ? 'cash-history__chevron--open' : ''}`} />
              {showPeriodDropdown && (
                <div className="cash-history__dropdown">
                  {periodOptions.map(opt => (
                    <button
                      key={opt.key}
                      className={`cash-history__dropdown-item ${historyPeriod === opt.key ? 'cash-history__dropdown-item--active' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setHistoryPeriod(opt.key);
                        setShowPeriodDropdown(false);
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <span className="cash-history__filter-sep">{getDateRange(historyPeriod)}</span>
            <div className="cash-history__filter-select-wrap">
              <select className="cash-history__filter-select">
                <option>Todas las cajas</option>
                {cashRegisters.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
          </div>
          
          <div className="cash-history__table-wrap">
            <table className="cash-history__table">
              <thead>
                <tr>
                  <th>FECHA DE APERTURA <Info size={12} className="inline-icon" /></th>
                  <th>FECHA DE CIERRE <Info size={12} className="inline-icon" /></th>
                  <th>CAJA <Info size={12} className="inline-icon" /></th>
                  <th>INFORMACIÓN DEL SISTEMA <Info size={12} className="inline-icon" /></th>
                  <th>CONTEO MANUAL <Info size={12} className="inline-icon" /></th>
                  <th>DIFERENCIA <Info size={12} className="inline-icon" /></th>
                  <th>ESTADO <Info size={12} className="inline-icon" /></th>
                </tr>
              </thead>
              <tbody>
                {cashHistory.map(row => (
                  <tr 
                    key={row.id} 
                    style={{ cursor: 'pointer' }}
                    className="cash-history__row--clickable"
                    onClick={() => {
                      setSelectedSession(row);
                      setShowDetailsDrawer(true);
                    }}
                  >
                    <td>
                      <div className="font-semibold">{row.openTime}</div>
                      <div className="text-sub">{row.openDate}</div>
                    </td>
                    <td>
                      <div className="font-semibold">{row.closeTime}</div>
                      <div className="text-sub">{row.closeDate}</div>
                    </td>
                    <td>{row.register}</td>
                    <td className={row.sysCount > 0 ? 'text-success' : ''}>
                      {row.sysCount > 0 ? '+' : ''}MXN {row.sysCount.toFixed(2)}
                    </td>
                    <td>MXN {row.manualCount.toFixed(2)}</td>
                    <td className={row.diff > 0 ? 'text-success' : row.diff < 0 ? 'text-danger' : 'text-primary'}>
                      {row.diff > 0 ? '+' : ''}MXN {row.diff.toFixed(2)}
                    </td>
                    <td>
                      <span className={`cash-history__badge ${row.diff === 0 ? 'cash-history__badge--blue' : 'cash-history__badge--red'}`}>
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <>
          {!cashOpen ? (
        /* ── Welcome / Empty State (caja cerrada) ── */
        <div className="cash-welcome">
          <div className="cash-welcome__content">
            {/* Cash register illustration */}
            <div className="cash-welcome__illustration">
              <svg width="120" height="120" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect x="20" y="50" width="80" height="50" rx="6" fill="#D4A76A" />
                <rect x="20" y="50" width="80" height="50" rx="6" fill="url(#registerGrad)" />
                <rect x="25" y="75" width="70" height="22" rx="3" fill="#C4955A" />
                <rect x="45" y="83" width="30" height="6" rx="3" fill="#B8864A" />
                <rect x="30" y="30" width="50" height="22" rx="4" fill="#E8E8E0" stroke="#C4955A" strokeWidth="2" />
                <rect x="34" y="34" width="42" height="14" rx="2" fill="#D0E8D0" />
                <text x="55" y="44" textAnchor="middle" fontSize="8" fill="#4A7A4A" fontWeight="600">$0.00</text>
                <g>
                  <rect x="62" y="55" width="8" height="6" rx="1.5" fill="#E0C89A" />
                  <rect x="73" y="55" width="8" height="6" rx="1.5" fill="#E0C89A" />
                  <rect x="84" y="55" width="8" height="6" rx="1.5" fill="#E0C89A" />
                  <rect x="62" y="64" width="8" height="6" rx="1.5" fill="#E0C89A" />
                  <rect x="73" y="64" width="8" height="6" rx="1.5" fill="#E0C89A" />
                  <rect x="84" y="64" width="8" height="6" rx="1.5" fill="#E0C89A" />
                </g>
                <path d="M40 30 L40 14 Q40 10 44 10 L56 10 Q60 10 60 14 L60 30" fill="#FAFAFA" stroke="#DDD" strokeWidth="1" />
                <line x1="44" y1="15" x2="56" y2="15" stroke="#CCC" strokeWidth="1" />
                <line x1="44" y1="19" x2="54" y2="19" stroke="#CCC" strokeWidth="1" />
                <line x1="44" y1="23" x2="52" y2="23" stroke="#CCC" strokeWidth="1" />
                <defs>
                  <linearGradient id="registerGrad" x1="20" y1="50" x2="20" y2="100" gradientUnits="userSpaceOnUse">
                    <stop stopColor="rgba(255,255,255,0.15)" />
                    <stop offset="1" stopColor="rgba(0,0,0,0.08)" />
                  </linearGradient>
                </defs>
              </svg>
            </div>

            {/* Text content */}
            <div className="cash-welcome__text">
              <h2 className="cash-welcome__title">¡Todo listo para empezar el día!</h2>
              <ul className="cash-welcome__checklist">
                <li className="cash-welcome__check-item">
                  <CheckCircle2 size={18} className="cash-welcome__check-icon" />
                  Suma tus ventas automáticamente.
                </li>
                <li className="cash-welcome__check-item">
                  <CheckCircle2 size={18} className="cash-welcome__check-icon" />
                  Mantén el control total de tu efectivo al cerrar el turno.
                </li>
                <li className="cash-welcome__check-item">
                  <CheckCircle2 size={18} className="cash-welcome__check-icon" />
                  Simplifica la pantalla de tu mozo y cajero sin cálculos del sistema.
                </li>
              </ul>
              <button className="cash-welcome__cta" onClick={() => setShowOpenModal(true)}>
                Abrir caja
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* ── Open Cash Dashboard (caja abierta) ── */
        <div className="cash-dashboard">
          {/* ── Blue Summary Card ── */}
          <div className="cash-summary">
            <div className="cash-summary__top">
              <div className="cash-summary__left">
                <div className="cash-summary__icon">
                  <DollarSign size={22} />
                </div>
                <div className="cash-summary__amount-group">
                  <span className="cash-summary__label">Efectivo en caja:</span>
                  <span className="cash-summary__amount">MXN {cashAmount.toFixed(2)}</span>
                </div>
              </div>
              <button
                className="cash-summary__detail-btn"
                onClick={() => {
                  setSelectedRecord(null);
                  setShowDetailsDrawer(true);
                }}
              >
                Ver detalle <ChevronRight size={16} />
              </button>
            </div>
            <div className="cash-summary__bottom">
              <span className="cash-summary__meta">
                <Clock size={13} />
                Apertura de caja: {openForm.date} {openForm.time}
              </span>
              <span className="cash-summary__meta">
                <User size={13} />
                Creado por: <strong>{openForm.openedBy || userEmail}</strong>
              </span>
              <span className="cash-summary__status">
                <Monitor size={13} />
                Estado: <span className="cash-summary__status-dot" /> Abierta
              </span>
            </div>
          </div>

          {/* ── Action Cards ── */}
          <div className="cash-actions">
            <button
              className="cash-action-card"
              onClick={() => setShowRecordDrawer(true)}
            >
              <div className="cash-action-card__icon cash-action-card__icon--blue">
                <PlusCircle size={22} />
              </div>
              <div className="cash-action-card__text">
                <span className="cash-action-card__title">Registrar ingreso/gasto</span>
                <span className="cash-action-card__desc">Reembolsos, insumos y más</span>
              </div>
              <ChevronRight size={18} className="cash-action-card__arrow" />
            </button>

            <button 
              className="cash-action-card cash-action-card--danger"
              onClick={() => setShowCloseModal(true)}
            >
              <div className="cash-action-card__icon cash-action-card__icon--red">
                <Lock size={22} />
              </div>
              <div className="cash-action-card__text">
                <span className="cash-action-card__title">Cerrar caja</span>
                <span className="cash-action-card__desc">Finaliza tu turno y cuenta tu dinero</span>
              </div>
              <ChevronRight size={18} className="cash-action-card__arrow" />
            </button>
          </div>

          {/* ── Financial Records Table ── */}
          <div className="cash-records">
            <h3 className="cash-records__title">Registros financieros</h3>
            <div className="cash-records__table-wrap">
              <table className="cash-records__table">
                <thead>
                  <tr>
                    <th>FECHA DEL MOVIMIENTO</th>
                    <th>USUARIO</th>
                    <th>TIPO</th>
                    <th>CATEGORÍA</th>
                    <th>MÉTODO DE PAGO</th>
                    <th>MONTO</th>
                  </tr>
                </thead>
                <tbody>
                  {financialRecords.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="cash-records__empty">
                        No se han registrado movimientos.
                      </td>
                    </tr>
                  ) : (
                    financialRecords.map(record => {
                      const recDate = new Date(record.created_at);
                      const isExpense = record.type === 'expense';
                      return (
                        <tr 
                          key={record.id} 
                          className="cash-records__row-clickable"
                          onClick={() => setSelectedRecord(record)}
                        >
                          <td>{String(recDate.getDate()).padStart(2, '0')}/{String(recDate.getMonth() + 1).padStart(2, '0')}/{String(recDate.getFullYear()).slice(2)} {String(recDate.getHours()).padStart(2, '0')}:{String(recDate.getMinutes()).padStart(2, '0')}</td>
                          <td>{openForm.openedBy || userEmail}</td>
                          <td>{record.type}</td>
                          <td>{record.concept}</td>
                          <td>{record.category}</td>
                          <td className={isExpense ? "text-danger" : "text-success"}>
                            {isExpense ? '-' : '+'}MXN {parseFloat(record.amount).toFixed(2)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <div className="cash-records__pagination">
              <div className="cash-records__per-page">
                <span>Items per page:</span>
                <select
                  value={itemsPerPage}
                  onChange={e => setItemsPerPage(Number(e.target.value))}
                  className="cash-records__select"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </div>
              <div className="cash-records__page-info">
                <span>0 0 of 0</span>
                <div className="cash-records__page-btns">
                  <button disabled className="cash-records__page-btn">|&lt;</button>
                  <button disabled className="cash-records__page-btn">&lt;</button>
                  <button disabled className="cash-records__page-btn">&gt;</button>
                  <button disabled className="cash-records__page-btn">&gt;|</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      </>
      )}

      {/* ── Open Cash Modal ── */}
      {showOpenModal && (
        <>
          <div className="cash-modal-overlay" onClick={() => setShowOpenModal(false)} />
          <div className="cash-modal">
            <div className="cash-modal__header">
              <h3 className="cash-modal__title">Abrir caja</h3>
              <button className="cash-modal__close" onClick={() => setShowOpenModal(false)}>
                <X size={18} />
              </button>
            </div>

            <div className="cash-modal__body">
              <div className="cash-modal__field">
                <label className="cash-modal__label">Caja a abrir</label>
                <input
                  className="cash-modal__input cash-modal__input--readonly"
                  type="text"
                  value={activeRegister.name}
                  readOnly
                />
              </div>

              {/* Fecha y hora de apertura */}
              <div className="cash-modal__field">
                <label className="cash-modal__label">Fecha y hora de apertura</label>
                <div className="cash-modal__datetime">
                  <div className="cash-modal__input-wrap">
                    <input
                      className="cash-modal__input"
                      type="text"
                      value={openForm.date}
                      onChange={e => setOpenForm({ ...openForm, date: e.target.value })}
                    />
                    <CalendarIcon size={16} className="cash-modal__input-icon" />
                  </div>
                  <div className="cash-modal__input-wrap">
                    <input
                      className="cash-modal__input"
                      type="text"
                      value={openForm.time}
                      onChange={e => setOpenForm({ ...openForm, time: e.target.value })}
                    />
                    <ClockIcon size={16} className="cash-modal__input-icon" />
                  </div>
                </div>
              </div>

              {/* Monto inicial */}
              <div className="cash-modal__field">
                <label className="cash-modal__label">Monto inicial</label>
                <div className="cash-modal__input-wrap">
                  <span className="cash-modal__input-prefix">MX$</span>
                  <input
                    className="cash-modal__input cash-modal__input--prefixed"
                    type="number"
                    min="0"
                    step="0.01"
                    value={openForm.amount}
                    onChange={e => setOpenForm({ ...openForm, amount: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <div className="cash-modal__footer">
              <button
                className="cash-modal__btn cash-modal__btn--cancel"
                onClick={() => setShowOpenModal(false)}
              >
                Cancelar
              </button>
              <button
                className="cash-modal__btn cash-modal__btn--primary"
                disabled={isSubmitting}
                onClick={async () => {
                  if (isSubmitting) return;
                  setIsSubmitting(true);
                  try {
                    await db.cashSessions.open({
                      registerName: activeRegister.name,
                      openAmount: openForm.amount,
                      openedBy: userEmail
                    });
                    setShowOpenModal(false);
                    setCashOpen(true);
                    // trigger reload by toggling view mode or let useEffect handle it
                    setViewMode('dashboard');
                  } catch(err) {
                    console.error("Error opening register:", err);
                    alert("Error al abrir la caja");
                  } finally {
                    setIsSubmitting(false);
                  }
                }}
              >
                {isSubmitting ? 'Abriendo...' : 'Abrir caja'}
              </button>
            </div>
          </div>
        </>
      )}

      {/* ── Configuration Drawer ── */}
      {showConfig && (
        <>
          <div className="cash-config-overlay" onClick={() => setShowConfig(false)} />
          <div className="cash-config-drawer">
            <div className="cash-config__header">
              <h3 className="cash-config__title">Configuración de caja</h3>
              <button className="cash-config__close" onClick={() => setShowConfig(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="cash-config__body">
              {/* Auto-reminder toggle */}
              <div className="cash-config__option">
                <div className="cash-config__option-text">
                  <span className="cash-config__option-label">Aviso automático para abrir caja</span>
                  <span className="cash-config__option-desc">
                    Te avisaremos al recibir tu primer pedido si olvidaste abrir la caja.
                  </span>
                </div>
                <button
                  className={`cash-config__toggle ${autoReminder ? 'cash-config__toggle--on' : ''}`}
                  onClick={() => setAutoReminder(!autoReminder)}
                >
                  <span className="cash-config__toggle-knob" />
                </button>
              </div>

              {/* Info Banner */}
              <div className="cash-config__info-banner">
                <Info size={16} className="cash-config__info-icon" />
                <span>
                  Crea una nueva caja para separar las ventas del salón o gestionar ingresos y gastos por separado.
                </span>
              </div>

              {/* Cash Register List */}
              <div className="cash-config__registers">
                {cashRegisters.map(reg => (
                  <div key={reg.id} className="cash-config__register">
                    <div className="cash-config__register-info">
                      <span className="cash-config__register-name">
                        {reg.name} {reg.is_default && <span className="cash-config__badge">principal</span>}
                      </span>
                      {reg.is_default ? (
                        <span className="cash-config__register-desc">
                          Todos los pagos por pedidos (salvo los de Aplicativos) y movimientos de dinero.
                        </span>
                      ) : (
                        <span className="cash-config__register-desc">
                          Salas asignadas: {reg.assigned_rooms.length > 0 
                            ? reg.assigned_rooms.map(rid => mockRooms.find(r => r.id === rid)?.name).join(', ')
                            : 'Ninguna'
                          }
                        </span>
                      )}
                    </div>
                    {!reg.is_default && (
                      <div className="cash-config__register-actions">
                        <button 
                          className="cash-config__dots-btn"
                          onClick={() => setActiveDropdown(activeDropdown === reg.id ? null : reg.id)}
                        >
                          <MoreVertical size={16} />
                        </button>
                        {activeDropdown === reg.id && (
                          <div className="cash-config__dropdown">
                            <button onClick={() => {
                              setEditingRegisterId(reg.id);
                              setRegisterForm({ name: reg.name, assignRooms: reg.assigned_rooms.length > 0, rooms: reg.assigned_rooms });
                              setIsCreatingRegister(true);
                              setActiveDropdown(null);
                            }}>Editar</button>
                            <button className="text-danger" onClick={() => {
                              setCashRegisters(prev => prev.filter(r => r.id !== reg.id));
                              setActiveDropdown(null);
                              if (activeTabId === reg.id) setActiveTabId('principal');
                            }}>Eliminar</button>
                          </div>
                        )}
                        <ChevronDown size={16} className="cash-config__register-chevron" />
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Add / Edit New Cash Register Form */}
              {isCreatingRegister ? (
                <div className="cash-config__form">
                  <label className="cash-config__form-label">Nombre de la caja:</label>
                  <input 
                    type="text" 
                    className="cash-config__form-input" 
                    placeholder="Ingrese un nombre"
                    value={registerForm.name}
                    onChange={(e) => setRegisterForm({ ...registerForm, name: e.target.value })}
                  />
                  
                  <div className="cash-config__toggle-row">
                    <button
                      className={`cash-config__toggle ${registerForm.assignRooms ? 'cash-config__toggle--on' : ''}`}
                      onClick={() => setRegisterForm({ ...registerForm, assignRooms: !registerForm.assignRooms })}
                    >
                      <span className="cash-config__toggle-knob" />
                    </button>
                    <span>Asignar a salas específicas</span>
                  </div>

                  {registerForm.assignRooms && (
                    <div className="cash-config__rooms-list">
                      {mockRooms.map(room => (
                        <label key={room.id} className="cash-config__room-item">
                          <input 
                            type="checkbox" 
                            checked={registerForm.rooms.includes(room.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setRegisterForm({ ...registerForm, rooms: [...registerForm.rooms, room.id] });
                              } else {
                                setRegisterForm({ ...registerForm, rooms: registerForm.rooms.filter(id => id !== room.id) });
                              }
                            }}
                          />
                          {room.name}
                        </label>
                      ))}
                    </div>
                  )}

                  <div className="cash-config__form-actions">
                    <button 
                      className="cash-config__form-btn cash-config__form-btn--outline"
                      onClick={() => {
                        setIsCreatingRegister(false);
                        setEditingRegisterId(null);
                        setRegisterForm({ name: '', assignRooms: false, rooms: [] });
                      }}
                    >
                      Atrás
                    </button>
                    <button 
                      className="cash-config__form-btn cash-config__form-btn--primary"
                      disabled={!registerForm.name.trim()}
                      onClick={() => {
                        if (editingRegisterId) {
                          setCashRegisters(prev => prev.map(r => r.id === editingRegisterId ? {
                            ...r, 
                            name: registerForm.name, 
                            assigned_rooms: registerForm.assignRooms ? registerForm.rooms : []
                          } : r));
                        } else {
                          const newReg = {
                            id: `caja_${Date.now()}`,
                            name: registerForm.name,
                            is_default: false,
                            assigned_rooms: registerForm.assignRooms ? registerForm.rooms : []
                          };
                          setCashRegisters([...cashRegisters, newReg]);
                        }
                        setIsCreatingRegister(false);
                        setEditingRegisterId(null);
                        setRegisterForm({ name: '', assignRooms: false, rooms: [] });
                      }}
                    >
                      Guardar cambios
                    </button>
                  </div>
                </div>
              ) : (
                <button 
                  className="cash-config__add-btn"
                  onClick={() => setIsCreatingRegister(true)}
                >
                  <Plus size={16} />
                  Nueva caja
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {/* ── New Record Drawer (Ingreso/Gasto) ── */}
      {showRecordDrawer && (
        <>
          <div className="cash-config-overlay" onClick={() => setShowRecordDrawer(false)} />
          <div className="cash-config-drawer">
            <div className="cash-config__header">
              <h3 className="cash-config__title">Nuevo registro</h3>
              <button className="cash-config__close" onClick={() => setShowRecordDrawer(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="cash-config__body cash-record__body">
              {/* Tabs Gastos / Ingresos */}
              <div className="cash-record__tabs">
                <button
                  className={`cash-record__tab ${recordForm.type === 'Gastos' ? 'cash-record__tab--active' : ''}`}
                  onClick={() => setRecordForm({ ...recordForm, type: 'Gastos', category: expenseCategories[0] || 'Registro manual' })}
                >
                  Gastos
                </button>
                <button
                  className={`cash-record__tab ${recordForm.type === 'Ingresos' ? 'cash-record__tab--active' : ''}`}
                  onClick={() => setRecordForm({ ...recordForm, type: 'Ingresos', category: incomeCategories[0] || 'Registro manual' })}
                >
                  Ingresos
                </button>
              </div>

              {/* Fecha del movimiento */}
              <div className="cash-modal__field">
                <label className="cash-modal__label">Fecha del movimiento</label>
                <div className="cash-modal__datetime">
                  <div className="cash-modal__input-wrap">
                    <input
                      className="cash-modal__input"
                      type="text"
                      value={recordForm.date}
                      onChange={e => setRecordForm({ ...recordForm, date: e.target.value })}
                    />
                    <CalendarIcon size={16} className="cash-modal__input-icon" />
                  </div>
                  <div className="cash-modal__input-wrap">
                    <input
                      className="cash-modal__input"
                      type="text"
                      value={recordForm.time}
                      onChange={e => setRecordForm({ ...recordForm, time: e.target.value })}
                    />
                    <ClockIcon size={16} className="cash-modal__input-icon" />
                  </div>
                </div>
              </div>

              {/* Monto */}
              <div className="cash-modal__field">
                <label className="cash-modal__label">Monto</label>
                <div className="cash-modal__input-wrap">
                  <span className="cash-modal__input-prefix">MX$</span>
                  <input
                    className="cash-modal__input cash-modal__input--prefixed"
                    type="number"
                    min="0"
                    step="0.01"
                    value={recordForm.amount}
                    onChange={e => setRecordForm({ ...recordForm, amount: e.target.value })}
                  />
                </div>
              </div>

              {/* Categoría */}
              <div className="cash-modal__field cash-record__field-group">
                <label className="cash-modal__label">Categoría</label>
                <div className="cash-record__radios">
                  {currentCategories.map(cat => (
                    <label key={cat} className="cash-record__radio-label">
                      <input
                        type="radio"
                        name="recordCategory"
                        value={cat}
                        checked={recordForm.category === cat}
                        onChange={e => setRecordForm({ ...recordForm, category: e.target.value })}
                        className="cash-record__radio"
                      />
                      <span>{cat}</span>
                    </label>
                  ))}
                </div>
                <button 
                  className="cash-record__link-btn"
                  onClick={() => setShowCategoryDrawer(true)}
                >
                  <Plus size={14} />
                  Añadir categoría
                </button>
              </div>

              {/* Método de pago */}
              <div className="cash-modal__field cash-record__field-group">
                <label className="cash-modal__label">Método de pago</label>
                <div className="cash-record__radios cash-record__radios--row">
                  {['Efectivo', 'Tarjeta'].map(method => (
                    <label key={method} className="cash-record__radio-label">
                      <input
                        type="radio"
                        name="recordMethod"
                        value={method}
                        checked={recordForm.method === method}
                        onChange={e => setRecordForm({ ...recordForm, method: e.target.value })}
                        className="cash-record__radio"
                      />
                      <span>{method}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Añadir comentario */}
              <div className="cash-modal__field">
                {!showCommentInput ? (
                  <button 
                    className="cash-record__link-btn"
                    onClick={() => setShowCommentInput(true)}
                  >
                    <Plus size={14} />
                    Añadir comentario
                  </button>
                ) : (
                  <textarea 
                    className="cash-modal__input" 
                    placeholder="Opcional"
                    rows="3"
                    value={recordForm.notes}
                    onChange={(e) => setRecordForm({ ...recordForm, notes: e.target.value })}
                  />
                )}
              </div>

              {/* Bottom Action */}
              <button 
                className="cash-record__submit-btn"
                disabled={isSubmitting || !recordForm.amount || parseFloat(recordForm.amount) <= 0}
                onClick={handleRecordSubmit}
              >
                {isSubmitting ? 'Guardando...' : 'Nuevo registro'}
              </button>
            </div>
          </div>
        </>
      )}

      {/* ── Details Drawer ── */}
      {showDetailsDrawer && (
        <>
          <div className="cash-config-overlay" onClick={() => {
            setShowDetailsDrawer(false);
            setSelectedSession(null);
          }} />
          <div className="cash-config-drawer">
            <div className="cash-details__header">
              <h3 className="cash-config__title">Detalles de caja</h3>
              <div className="cash-details__header-actions">
                <button className="cash-config__close"><MoreVertical size={20} /></button>
                <button className="cash-config__close" onClick={() => {
                  setShowDetailsDrawer(false);
                  setSelectedSession(null);
                }}>
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="cash-details__body">
              <div className="cash-details__meta">
                <div className="cash-details__meta-row">
                  <span className="cash-details__meta-label">Caja</span>
                  <span className="cash-details__meta-value">
                    {selectedSession ? selectedSession.register : openForm.name || 'Caja principal'}
                    <span className={`cash-details__meta-badge ${selectedSession && selectedSession.status === 'Cerrado' ? 'cash-details__meta-badge--red' : ''}`}>
                      {selectedSession ? selectedSession.status : 'Abierto'}
                    </span>
                  </span>
                </div>
                <div className="cash-details__meta-row">
                  <span className="cash-details__meta-label">Fecha de apertura</span>
                  <span className="cash-details__meta-value">
                    {selectedSession ? `${selectedSession.openDate} ${selectedSession.openTime}` : `${openForm.date} ${openForm.time}`}
                  </span>
                </div>
                <div className="cash-details__meta-row">
                  <span className="cash-details__meta-label">Fecha de cierre</span>
                  <span className="cash-details__meta-value">
                    {selectedSession ? (selectedSession.closeDate !== '--/--/--' ? `${selectedSession.closeDate} ${selectedSession.closeTime}` : '--/--/--') : '--/--/--'}
                  </span>
                </div>
                <div className="cash-details__meta-row">
                  <span className="cash-details__meta-label">Creado por</span>
                  <span className="cash-details__meta-value">
                    {selectedSession ? selectedSession.openedBy : (openForm.openedBy || userEmail)}
                  </span>
                </div>
              </div>

              <h4 className="cash-details__section-title">
                Cálculos del sistema <Info size={14} className="cash-details__info-icon" />
              </h4>

              <div className="cash-details__calc-box">
                {/* ── EFECTIVO ── */}
                <div className="cash-details__calc-row cash-details__calc-row--highlight" style={{cursor: 'pointer'}} onClick={() => setDetailsExpanded({ ...detailsExpanded, efectivo: !detailsExpanded.efectivo })}>
                  <span>Efectivo</span>
                  <span className="cash-details__expand-val">
                    {(selectedSession ? selectedSession.sysCount : cashAmount) < 0 ? '-' : ''}MXN {Math.abs(selectedSession ? selectedSession.sysCount : cashAmount).toFixed(2)} {detailsExpanded.efectivo ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  </span>
                </div>
                {detailsExpanded.efectivo && (
                  <>
                    <div className="cash-details__calc-row cash-details__calc-row--sub">
                      <span>Monto inicial en efectivo</span>
                      <span>MXN {(selectedSession ? selectedSession.openAmount : (parseFloat(openForm.amount) || 0)).toFixed(2)}</span>
                    </div>
                    
                    <div className="cash-details__calc-row cash-details__calc-row--sub cash-details__calc-row--expandable" onClick={() => setDetailsExpanded({ ...detailsExpanded, ingresos: !detailsExpanded.ingresos })}>
                      <span>Ingresos</span>
                      <span className="cash-details__expand-val">MXN {(selectedSession ? (selectedSession.sysCount - selectedSession.openAmount + manualCashExpense) : (salesIncome + manualCashIncome)).toFixed(2)} {detailsExpanded.ingresos ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</span>
                    </div>
                    {detailsExpanded.ingresos && (
                      <div className="cash-details__expanded-content">
                        <div className="cash-details__calc-row cash-details__calc-row--sub2">
                          <span className="bullet-point">• Ventas</span><span>MXN {(selectedSession ? (selectedSession.sysCount - selectedSession.openAmount + manualCashExpense) : salesIncome).toFixed(2)}</span>
                        </div>
                        {!selectedSession && manualCashIncome > 0 && (
                          <div className="cash-details__calc-row cash-details__calc-row--sub2">
                            <span className="bullet-point">• Manuales</span><span>MXN {manualCashIncome.toFixed(2)}</span>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="cash-details__calc-row cash-details__calc-row--sub cash-details__calc-row--expandable" onClick={() => setDetailsExpanded({ ...detailsExpanded, gastosEfectivo: !detailsExpanded.gastosEfectivo })}>
                      <span>Gastos</span>
                      <span className="cash-details__expand-val">-MXN {(!selectedSession ? manualCashExpense : 0).toFixed(2)} {detailsExpanded.gastosEfectivo ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</span>
                    </div>
                    {detailsExpanded.gastosEfectivo && !selectedSession && Object.keys(gastosEfectivoByCategory).length > 0 && (
                      <div className="cash-details__expanded-content">
                        {Object.entries(gastosEfectivoByCategory).map(([cat, amount]) => (
                          <div key={cat} className="cash-details__calc-row cash-details__calc-row--sub2">
                            <span className="bullet-point">• {cat}</span><span>MXN {amount.toFixed(2)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
                
                {/* ── TARJETA ── */}
                {(!selectedSession && manualCardExpense > 0) && (
                  <div style={{marginTop: '10px', borderTop: '1px solid #E5E7EB', paddingTop: '10px'}}>
                    <div className="cash-details__calc-row cash-details__calc-row--highlight" style={{cursor: 'pointer'}} onClick={() => setDetailsExpanded({ ...detailsExpanded, tarjeta: !detailsExpanded.tarjeta })}>
                      <span>Tarjeta</span>
                      <span className="cash-details__expand-val">
                        {cardAmount < 0 ? '-' : ''}MXN {Math.abs(cardAmount).toFixed(2)} {detailsExpanded.tarjeta ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      </span>
                    </div>
                    {detailsExpanded.tarjeta && (
                      <>
                        <div className="cash-details__calc-row cash-details__calc-row--sub cash-details__calc-row--expandable" onClick={() => setDetailsExpanded({ ...detailsExpanded, gastosTarjeta: !detailsExpanded.gastosTarjeta })}>
                          <span>Gastos</span>
                          <span className="cash-details__expand-val">-MXN {manualCardExpense.toFixed(2)} {detailsExpanded.gastosTarjeta ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</span>
                        </div>
                        {detailsExpanded.gastosTarjeta && Object.keys(gastosTarjetaByCategory).length > 0 && (
                          <div className="cash-details__expanded-content">
                            {Object.entries(gastosTarjetaByCategory).map(([cat, amount]) => (
                              <div key={cat} className="cash-details__calc-row cash-details__calc-row--sub2">
                                <span className="bullet-point">• {cat}</span><span>MXN {amount.toFixed(2)}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="cash-details__calc-row cash-details__calc-row--total">
                <span>Total <em>(Cálculos del sistema)</em></span>
                <span className="cash-details__total-val">{(selectedSession ? selectedSession.sysCount : systemTotal) < 0 ? '-' : ''}MXN {Math.abs(selectedSession ? selectedSession.sysCount : systemTotal).toFixed(2)}</span>
              </div>

              <h4 className="cash-details__section-title" style={{ marginTop: '24px' }}>
                Conteo manual <Info size={14} className="cash-details__info-icon" />
              </h4>

              <div className="cash-details__calc-box">
                <div className="cash-details__calc-row cash-details__calc-row--highlight">
                  <span>Efectivo</span>
                  <div className="cash-details__manual-val">
                    <span className="text-danger"><X size={12} className="inline-icon" /> MXN {(selectedSession ? selectedSession.manualCount : 0).toFixed(2)}</span>
                    <span className="text-success text-xs">+{selectedSession && selectedSession.diff > 0 ? 'MXN ' + selectedSession.diff.toFixed(2) : 'MXN 0.00'}</span>
                  </div>
                </div>
              </div>

              <div className="cash-details__calc-row cash-details__calc-row--total">
                <span>Total <em>(Conteo manual)</em></span>
                <span className="cash-details__total-val">MXN {(selectedSession ? selectedSession.manualCount : 0).toFixed(2)}</span>
              </div>

              <div className="cash-details__comment-box" style={{ marginTop: '20px' }}>
                <label className="cash-modal__label">Comentario</label>
                <textarea 
                  className="cash-modal__input"
                  value={selectedSession ? selectedSession.comments : ''}
                  readOnly
                  disabled
                  rows={3}
                  style={{ resize: 'none', backgroundColor: '#F9FAFB', color: '#6B7280' }}
                />
              </div>

              <div className="cash-details__calc-row cash-details__calc-row--diff" style={{ marginTop: '20px' }}>
                <span>Diferencia total <Info size={14} className="inline-icon" /></span>
                <span className={`cash-details__diff-val ${(selectedSession ? selectedSession.diff : 0) > 0 ? 'text-success' : (selectedSession ? selectedSession.diff : 0) < 0 ? 'text-danger' : 'text-primary'}`}>
                  {(selectedSession ? selectedSession.diff : 0) > 0 ? '+' : ''}MXN {(selectedSession ? selectedSession.diff : 0).toFixed(2)}
                </span>
              </div>

              <div style={{ marginTop: '24px', paddingBottom: '24px' }}>
                <button className="cash-modal__btn cash-modal__btn--primary" style={{ width: '100%' }}>
                  Imprimir
                </button>
              </div>

            </div>
          </div>
        </>
      )}
      
      {/* ── Record Details Drawer ── */}
      {selectedRecord && !showDetailsDrawer && (
        <>
          <div className="cash-config-overlay" onClick={() => setSelectedRecord(null)} />
          <div className="cash-config-drawer">
            <div className="cash-details__header">
              <h3 className="cash-config__title">Detalles del movimiento</h3>
              <div className="cash-details__header-actions">
                <button className="cash-config__close" onClick={() => setSelectedRecord(null)}>
                  <X size={20} />
                </button>
              </div>
            </div>
            <div className="cash-config__body cash-details__body">
              <div className="cash-details__calc-row cash-details__calc-row--sub2">
                <span>Fecha de registro</span>
                <span>{new Date(selectedRecord.created_at).toLocaleString('es-MX')}</span>
              </div>
              <div className="cash-details__calc-row cash-details__calc-row--sub2">
                <span>Usuario</span>
                <span>{openForm.openedBy || userEmail}</span>
              </div>
              <div className="cash-details__calc-row cash-details__calc-row--sub2">
                <span>Tipo</span>
                <span>{selectedRecord.type}</span>
              </div>
              <div className="cash-details__calc-row cash-details__calc-row--sub2">
                <span>Categoría</span>
                <span>{selectedRecord.concept}</span>
              </div>
              <div className="cash-details__calc-row cash-details__calc-row--sub2">
                <span>Método de pago</span>
                <span>{selectedRecord.category}</span>
              </div>
              <div className="cash-details__calc-row cash-details__calc-row--sub2">
                <span>Comentario</span>
                <span>{selectedRecord.notes || '-'}</span>
              </div>
              <div className="cash-details__calc-row cash-details__calc-row--total" style={{marginTop: '20px'}}>
                <span>Monto</span>
                <span className={selectedRecord.type === 'expense' ? 'text-danger' : 'text-success'}>
                  {selectedRecord.type === 'expense' ? '-' : '+'}MXN {parseFloat(selectedRecord.amount).toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ── Categories Config Drawer ── */}
      {showCategoryDrawer && (
        <>
          <div className="cash-config-overlay" style={{zIndex: 1000}} onClick={() => setShowCategoryDrawer(false)} />
          <div className="cash-config-drawer" style={{zIndex: 1001}}>
            <div className="cash-details__header">
              <h3 className="cash-config__title">Configuración de movimientos</h3>
              <button className="cash-config__close" onClick={() => setShowCategoryDrawer(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="cash-config__body" style={{padding: '20px', overflowY: 'auto'}}>
              <h4 style={{marginBottom: '10px'}}>Gastos</h4>
              {expenseCategories.map((cat, idx) => (
                <div key={idx} style={{display: 'flex', marginBottom: '10px', alignItems: 'center', gap: '8px'}}>
                  <input className="cash-modal__input" value={cat} readOnly style={{flex: 1}} />
                  <button onClick={() => handleDeleteCategory('expense', cat)} style={{background: 'none', border: 'none', color: '#EF4444', cursor: 'pointer'}}>
                    <X size={16} />
                  </button>
                </div>
              ))}
              <div style={{display: 'flex', marginTop: '10px', gap: '8px'}}>
                <input 
                  className="cash-modal__input" 
                  placeholder="Nueva categoría..." 
                  value={newExpenseCategory}
                  onChange={e => setNewExpenseCategory(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleAddCategory('expense')}
                  style={{flex: 1}} 
                />
                <button 
                  className="cash-modal__btn cash-modal__btn--primary" 
                  style={{padding: '0 12px'}}
                  onClick={() => handleAddCategory('expense')}
                  disabled={!newExpenseCategory.trim()}
                >
                  <Plus size={16} />
                </button>
              </div>
              
              <h4 style={{marginTop: '30px', marginBottom: '10px'}}>Ingresos</h4>
              {incomeCategories.map((cat, idx) => (
                <div key={idx} style={{display: 'flex', marginBottom: '10px', alignItems: 'center', gap: '8px'}}>
                  <input className="cash-modal__input" value={cat} readOnly style={{flex: 1}} />
                  <button onClick={() => handleDeleteCategory('income', cat)} style={{background: 'none', border: 'none', color: '#EF4444', cursor: 'pointer'}}>
                    <X size={16} />
                  </button>
                </div>
              ))}
              <div style={{display: 'flex', marginTop: '10px', gap: '8px'}}>
                <input 
                  className="cash-modal__input" 
                  placeholder="Nueva categoría..." 
                  value={newIncomeCategory}
                  onChange={e => setNewIncomeCategory(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleAddCategory('income')}
                  style={{flex: 1}} 
                />
                <button 
                  className="cash-modal__btn cash-modal__btn--primary" 
                  style={{padding: '0 12px'}}
                  onClick={() => handleAddCategory('income')}
                  disabled={!newIncomeCategory.trim()}
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>
          </div>
        </>
      )}
      {/* ── Close Cash Session Modal ── */}
      {showCloseModal && (
        <>
          <div className="cash-modal-overlay" onClick={() => setShowCloseModal(false)} />
          <div className="cash-modal cash-modal--large">
            <div className="cash-modal__header">
              <h3 className="cash-modal__title">Cerrar caja</h3>
              <button className="cash-modal__close" onClick={() => setShowCloseModal(false)}>
                <X size={18} />
              </button>
            </div>

            <div className="cash-close-body">
              <table className="cash-close-table">
                <thead>
                  <tr>
                    <th>Método de pago</th>
                    <th>Cálculos del sistema</th>
                    <th>Conteo manual</th>
                    <th>Diferencia total</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Efectivo</td>
                    <td>MXN {cashAmount.toFixed(2)}</td>
                    <td>
                      <input 
                        type="number" 
                        className="cash-close-input"
                        placeholder={`MXN ${cashAmount.toFixed(2)}`}
                        value={closeForm.manualCount}
                        onChange={(e) => setCloseForm({ ...closeForm, manualCount: e.target.value })}
                      />
                    </td>
                    <td>
                      {(() => {
                        const m = parseFloat(closeForm.manualCount) || 0;
                        const diff = m - cashAmount;
                        if (diff > 0) return <span className="text-success">+MXN {diff.toFixed(2)}</span>;
                        if (diff < 0) return <span className="text-danger">-MXN {Math.abs(diff).toFixed(2)}</span>;
                        return <span className="text-primary">--</span>;
                      })()}
                    </td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr>
                    <td>Total</td>
                    <td>MXN {cashAmount.toFixed(2)}</td>
                    <td>MXN {(parseFloat(closeForm.manualCount) || 0).toFixed(2)}</td>
                    <td>
                      {(() => {
                        const m = parseFloat(closeForm.manualCount) || 0;
                        const diff = m - cashAmount;
                        if (diff > 0) return <span className="text-success">+MXN {diff.toFixed(2)}</span>;
                        if (diff < 0) return <span className="text-danger">-MXN {Math.abs(diff).toFixed(2)}</span>;
                        return <span className="text-primary">MXN 0.00</span>;
                      })()}
                    </td>
                  </tr>
                </tfoot>
              </table>
              
              <button className="cash-close-toggle">
                <ChevronDown size={16} /> Ocultar otros métodos de pago
              </button>

              <div className="cash-modal__field mt-4">
                <textarea 
                  className="cash-modal__input" 
                  placeholder="Comentarios"
                  rows={3}
                  value={closeForm.comments}
                  onChange={(e) => setCloseForm({ ...closeForm, comments: e.target.value })}
                ></textarea>
              </div>
            </div>

            <div className="cash-modal__footer cash-modal__footer--split">
              <button 
                className="cash-modal__btn cash-modal__btn--outline"
                onClick={() => alert('La función de impresión de arqueo está pendiente')}
              >
                Cerrar caja e Imprimir
              </button>
              <button 
                className="cash-modal__btn cash-modal__btn--primary"
                disabled={isSubmitting}
                onClick={async () => {
                  if (isSubmitting) return;
                  setIsSubmitting(true);
                  const manualVal = parseFloat(closeForm.manualCount) || 0;
                  const diff = manualVal - cashAmount;

                  try {
                    if (currentSessionId) {
                      await db.cashSessions.close(currentSessionId, {
                        systemCount: cashAmount,
                        manualCount: manualVal,
                        difference: diff,
                        comments: closeForm.comments
                      });
                    }

                    setCashOpen(false);
                    setCurrentSessionId(null);
                    setShowCloseModal(false);
                    setCloseForm({ manualCount: '', comments: '' });
                    setViewMode('history');
                  } catch (err) {
                    console.error("Error closing register:", err);
                    alert("Error al cerrar la caja");
                  } finally {
                    setIsSubmitting(false);
                  }
                }}
              >
                {isSubmitting ? 'Cerrando...' : 'Cerrar caja'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
