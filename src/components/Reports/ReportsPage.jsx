import { useState, useEffect, useCallback } from 'react';
import { Calendar, ChevronDown, Info, BarChart3, Clock, CreditCard, TrendingUp } from 'lucide-react';
import './ReportsPage.css';
import db from '../../services/database';

const DAY_NAMES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const HOUR_LABELS = [
  '00:00 - 02:00', '02:00 - 04:00', '04:00 - 06:00', '06:00 - 08:00',
  '08:00 - 10:00', '10:00 - 12:00', '12:00 - 14:00', '14:00 - 16:00',
  '16:00 - 18:00', '18:00 - 20:00', '20:00 - 22:00', '22:00 - 24:00',
];

export default function ReportsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      // Get all orders from the start of the current month
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      const startDateStr = startOfMonth.toISOString().split('T')[0];
      const orders = await db.orders.getAll({ startDate: startDateStr });

      const completedOrders = orders.filter(o => o.status !== 'cancelled');
      
      const total_orders = completedOrders.length;
      const total_revenue = completedOrders.reduce((sum, o) => sum + (o.total || 0), 0);
      const avg_ticket = total_orders > 0 ? total_revenue / total_orders : 0;

      const by_hour_map = {};
      const by_day_map = {};
      const by_payment_map = {};

      completedOrders.forEach(o => {
        const d = new Date(o.created_at);
        const hour = d.getHours();
        const block = Math.floor(hour / 2) * 2;
        by_hour_map[block] = (by_hour_map[block] || 0) + 1;

        const day = d.getDay();
        by_day_map[day] = (by_day_map[day] || 0) + 1;

        const pMethod = o.payment_method || 'efectivo';
        by_payment_map[pMethod] = (by_payment_map[pMethod] || 0) + 1;
      });

      setData({
        total_orders,
        total_revenue,
        avg_ticket,
        by_hour: Object.keys(by_hour_map).map(k => ({ hour_block: parseInt(k), count: by_hour_map[k] })),
        by_day: Object.keys(by_day_map).map(k => ({ weekday: parseInt(k), count: by_day_map[k] })),
        by_payment: Object.keys(by_payment_map).map(k => ({ method: k, count: by_payment_map[k] }))
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  if (loading || !data) {
    return (
      <div className="reports-page">
        <div className="reports-page__header">
          <h1 className="reports-page__title">Reportes</h1>
        </div>
        <div className="reports-empty">Cargando reportes...</div>
      </div>
    );
  }

  // Build full hour blocks (all 12 slots)
  const hourMap = new Map(data.by_hour.map(h => [h.hour_block, h.count]));
  const allHours = Array.from({ length: 12 }, (_, i) => ({
    label: HOUR_LABELS[i],
    count: hourMap.get(i * 2) || 0,
  }));
  const maxHour = Math.max(...allHours.map(h => h.count), 1);

  // Build full week days
  const dayMap = new Map(data.by_day.map(d => [d.weekday, d.count]));
  const allDays = Array.from({ length: 7 }, (_, i) => ({
    label: DAY_NAMES[i],
    count: dayMap.get(i) || 0,
  }));
  // Reorder: Mon-Sun
  const orderedDays = [...allDays.slice(1), allDays[0]];
  const maxDay = Math.max(...orderedDays.map(d => d.count), 1);

  // Payment methods
  const maxPayment = Math.max(...data.by_payment.map(p => p.count), 1);

  return (
    <div className="reports-page">
      <div className="reports-page__header">
        <h1 className="reports-page__title">Reportes</h1>
        <div className="reports-page__toolbar">
          <button className="reports-page__date-btn">
            <Calendar size={16} />
            <span>Hoy</span>
            <ChevronDown size={14} />
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="reports-summary">
        <div className="reports-summary__card">
          <div className="reports-summary__label">Cantidad de pedidos</div>
          <div className="reports-summary__value">{data.total_orders}</div>
        </div>
        <div className="reports-summary__card">
          <div className="reports-summary__label">Total vendido</div>
          <div className="reports-summary__value reports-summary__value--money">
            {data.total_revenue.toFixed(2)}
          </div>
        </div>
        <div className="reports-summary__card">
          <div className="reports-summary__label">Ticket promedio</div>
          <div className="reports-summary__value reports-summary__value--money">
            {data.avg_ticket.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="reports-charts">
        {/* Orders by Hour */}
        <div className="reports-chart-card">
          <div className="reports-chart-card__title">
            <Clock size={16} /> Pedidos por horario
          </div>
          <div className="reports-hbar">
            {allHours.map((h, i) => (
              <div key={i} className="reports-hbar__row">
                <span className="reports-hbar__label">{h.label}</span>
                <div className="reports-hbar__track">
                  <div
                    className="reports-hbar__fill"
                    style={{ width: `${(h.count / maxHour) * 100}%` }}
                  />
                </div>
                <span className="reports-hbar__count" style={{ color: h.count === 0 ? 'var(--accent-warning)' : 'var(--text-primary)' }}>
                  {h.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Orders by Day */}
        <div className="reports-chart-card">
          <div className="reports-chart-card__title">
            <BarChart3 size={16} /> Pedidos por día
          </div>
          <div className="reports-vbar">
            {orderedDays.map((d, i) => (
              <div key={i} className="reports-vbar__col">
                <div className="reports-vbar__bar-wrap">
                  <div
                    className="reports-vbar__bar"
                    style={{ height: `${(d.count / maxDay) * 160}px` }}
                  >
                    <span className="reports-vbar__value">{d.count}</span>
                  </div>
                </div>
                <span className="reports-vbar__label">{d.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Payment Methods */}
        <div className="reports-chart-card reports-chart-card--full">
          <div className="reports-chart-card__title">
            <CreditCard size={16} /> Métodos de pago <Info size={14} style={{ color: 'var(--text-muted)' }} />
          </div>
          {data.by_payment.length === 0 ? (
            <div className="reports-empty">Sin datos de pago aún</div>
          ) : (
            <div className="reports-payment-chart">
              {data.by_payment.map((p, i) => (
                <div key={i} className="reports-payment__row">
                  <span className="reports-payment__label">{p.method}</span>
                  <div className="reports-payment__track">
                    <div
                      className="reports-payment__fill"
                      style={{ width: `${(p.count / maxPayment) * 100}%` }}
                    />
                  </div>
                  <span className="reports-payment__count">{p.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
