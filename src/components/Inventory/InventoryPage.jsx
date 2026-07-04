import { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2, AlertTriangle, Package, Search } from 'lucide-react';
import db from '../../services/database';
import './InventoryPage.css';

export default function InventoryPage() {
  const [items, setItems] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [addModal, setAddModal] = useState(false);
  const [adjustModal, setAdjustModal] = useState(null); // null or inventory item
  const [form, setForm] = useState({ product_id: '', product_name: '', current_stock: '', min_stock: '', unit: 'unidades' });
  const [adjustForm, setAdjustForm] = useState({ adjustment: '', reason: '', isAdd: true });
  const [searchTerm, setSearchTerm] = useState('');

  const fetchInventory = useCallback(async () => {
    try {
      const data = await db.inventory.getAll();
      setItems(data || []);
    } catch (err) {
      console.error(err);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchProducts = useCallback(async () => {
    try {
      const categories = await db.categories.getAll();
      const allProducts = Array.isArray(categories) ? categories.flatMap(c => c.products || []) : [];
      setProducts(allProducts);
    } catch (err) {
      console.error(err);
      setProducts([]);
    }
  }, []);

  useEffect(() => {
    fetchInventory();
    fetchProducts();
  }, [fetchInventory, fetchProducts]);

  const handleAdd = async () => {
    if (!form.product_name) return;
    try {
      await db.inventory.create({
        product_id: form.product_id || `manual-${Date.now()}`,
        product_name: form.product_name,
        current_stock: parseFloat(form.current_stock) || 0,
        min_stock: parseFloat(form.min_stock) || 0,
        unit: form.unit,
      });
      setAddModal(false);
      setForm({ product_id: '', product_name: '', current_stock: '', min_stock: '', unit: 'unidades' });
      fetchInventory();
    } catch (err) {
      console.error(err);
    }
  };

  const handleAdjust = async () => {
    if (!adjustModal || !adjustForm.adjustment) return;
    const adj = parseFloat(adjustForm.adjustment) * (adjustForm.isAdd ? 1 : -1);
    try {
      await db.inventory.adjust(adjustModal.id, adj, adjustForm.reason || null);
      setAdjustModal(null);
      setAdjustForm({ adjustment: '', reason: '', isAdd: true });
      fetchInventory();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id) => {
    try {
      await db.inventory.delete(id);
      fetchInventory();
    } catch (err) {
      console.error(err);
    }
  };

  const filteredItems = searchTerm
    ? items.filter(i => i.product_name.toLowerCase().includes(searchTerm.toLowerCase()))
    : items;

  const totalItems = items.length;
  const lowStockCount = items.filter(i => i.current_stock <= i.min_stock && i.min_stock > 0).length;
  const outOfStockCount = items.filter(i => i.current_stock <= 0).length;

  return (
    <div className="inventory-page">
      <div className="inventory-page__header">
        <h1 className="inventory-page__title">Inventario</h1>
        <div className="inventory-page__actions">
          <button className="inventory-btn inventory-btn--outline" onClick={() => setSearchTerm(searchTerm ? '' : ' ')}>
            <Search size={16} /> Buscar
          </button>
          <button className="inventory-btn inventory-btn--primary" onClick={() => setAddModal(true)}>
            <Plus size={16} /> Agregar producto
          </button>
        </div>
      </div>

      {/* Summary */}
      <div className="inventory-summary">
        <div className="inventory-summary__card">
          <div className="inventory-summary__label">Productos en inventario</div>
          <div className="inventory-summary__value">{totalItems}</div>
        </div>
        <div className="inventory-summary__card">
          <div className="inventory-summary__label">Stock bajo</div>
          <div className={`inventory-summary__value ${lowStockCount > 0 ? 'inventory-summary__value--warning' : ''}`}>
            {lowStockCount}
          </div>
        </div>
        <div className="inventory-summary__card">
          <div className="inventory-summary__label">Sin stock</div>
          <div className={`inventory-summary__value ${outOfStockCount > 0 ? 'inventory-summary__value--danger' : ''}`}>
            {outOfStockCount}
          </div>
        </div>
      </div>

      {/* Search bar */}
      {searchTerm !== '' && (
        <div style={{ marginBottom: 16 }}>
          <input
            style={{
              width: '100%', padding: '10px 14px', fontSize: '14px',
              borderRadius: 'var(--radius-md)', border: '1px solid var(--border-light)',
              background: 'var(--bg-surface)', fontFamily: 'inherit'
            }}
            placeholder="Buscar producto..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            autoFocus
          />
        </div>
      )}

      {/* Table */}
      <div className="inventory-content">
        <table className="inventory-table">
          <thead>
            <tr>
              <th>PRODUCTO</th>
              <th>STOCK ACTUAL</th>
              <th>STOCK MÍNIMO</th>
              <th>UNIDAD</th>
              <th>ALERTA</th>
              <th>ACCIONES</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="6" className="inventory-empty">Cargando...</td></tr>
            ) : filteredItems.length === 0 ? (
              <tr><td colSpan="6" className="inventory-empty">
                {items.length === 0 ? 'No hay productos en inventario. Agrega uno para empezar.' : 'Sin resultados'}
              </td></tr>
            ) : (
              filteredItems.map(item => {
                const isLow = item.min_stock > 0 && item.current_stock <= item.min_stock;
                const isOut = item.current_stock <= 0;
                return (
                  <tr key={item.id}>
                    <td style={{ fontWeight: 500 }}>{item.product_name}</td>
                    <td>
                      <span className={`inventory-stock ${isOut ? 'inventory-stock--low' : isLow ? 'inventory-stock--low' : 'inventory-stock--ok'}`}>
                        {item.current_stock}
                      </span>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{item.min_stock}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{item.unit}</td>
                    <td>
                      {isOut ? (
                        <span className="inventory-alert-badge inventory-alert-badge--low">
                          <AlertTriangle size={10} /> Sin stock
                        </span>
                      ) : isLow ? (
                        <span className="inventory-alert-badge inventory-alert-badge--low">
                          <AlertTriangle size={10} /> Stock bajo
                        </span>
                      ) : (
                        <span className="inventory-alert-badge inventory-alert-badge--ok">
                          <Package size={10} /> OK
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="inventory-actions">
                        <button
                          className="inventory-adjust-btn inventory-adjust-btn--add"
                          onClick={() => { setAdjustModal(item); setAdjustForm({ adjustment: '', reason: '', isAdd: true }); }}
                        >
                          + Agregar
                        </button>
                        <button
                          className="inventory-adjust-btn inventory-adjust-btn--sub"
                          onClick={() => { setAdjustModal(item); setAdjustForm({ adjustment: '', reason: '', isAdd: false }); }}
                        >
                          − Retirar
                        </button>
                        <button className="inventory-delete-btn" onClick={() => handleDelete(item.id)}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Add Product Modal */}
      {addModal && (
        <div className="inventory-modal-overlay" onClick={() => setAddModal(false)}>
          <div className="inventory-modal" onClick={e => e.stopPropagation()}>
            <h2 className="inventory-modal__title">Agregar al inventario</h2>
            <div className="inventory-modal__group">
              <label className="inventory-modal__label">Producto</label>
              {products.length > 0 ? (
                <select
                  className="inventory-modal__select"
                  value={form.product_id}
                  onChange={e => {
                    const p = products.find(p => p.id === e.target.value);
                    setForm({ ...form, product_id: e.target.value, product_name: p ? p.name : '' });
                  }}
                >
                  <option value="">Seleccionar producto...</option>
                  {products.map(p => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              ) : (
                <input
                  className="inventory-modal__input"
                  placeholder="Nombre del producto"
                  value={form.product_name}
                  onChange={e => setForm({ ...form, product_name: e.target.value })}
                />
              )}
            </div>
            <div className="inventory-modal__row">
              <div className="inventory-modal__group">
                <label className="inventory-modal__label">Stock inicial</label>
                <input
                  className="inventory-modal__input"
                  type="number"
                  placeholder="0"
                  value={form.current_stock}
                  onChange={e => setForm({ ...form, current_stock: e.target.value })}
                />
              </div>
              <div className="inventory-modal__group">
                <label className="inventory-modal__label">Stock mínimo</label>
                <input
                  className="inventory-modal__input"
                  type="number"
                  placeholder="0"
                  value={form.min_stock}
                  onChange={e => setForm({ ...form, min_stock: e.target.value })}
                />
              </div>
            </div>
            <div className="inventory-modal__group">
              <label className="inventory-modal__label">Unidad de medida</label>
              <select
                className="inventory-modal__select"
                value={form.unit}
                onChange={e => setForm({ ...form, unit: e.target.value })}
              >
                <option value="unidades">Unidades</option>
                <option value="kg">Kilogramos</option>
                <option value="litros">Litros</option>
                <option value="piezas">Piezas</option>
                <option value="cajas">Cajas</option>
              </select>
            </div>
            <div className="inventory-modal__actions">
              <button className="inventory-btn inventory-btn--outline" onClick={() => setAddModal(false)}>
                Cancelar
              </button>
              <button className="inventory-btn inventory-btn--primary" onClick={handleAdd}>
                Agregar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Adjust Stock Modal */}
      {adjustModal && (
        <div className="inventory-modal-overlay" onClick={() => setAdjustModal(null)}>
          <div className="inventory-modal" onClick={e => e.stopPropagation()}>
            <h2 className="inventory-modal__title">
              {adjustForm.isAdd ? 'Agregar stock' : 'Retirar stock'}: {adjustModal.product_name}
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>
              Stock actual: <strong>{adjustModal.current_stock} {adjustModal.unit}</strong>
            </p>
            <div className="inventory-modal__group">
              <label className="inventory-modal__label">Cantidad</label>
              <div className="inventory-adjust-modal__amount">
                <button
                  className={`inventory-adjust-modal__sign-btn ${adjustForm.isAdd ? 'inventory-adjust-modal__sign-btn--active-add' : ''}`}
                  onClick={() => setAdjustForm({ ...adjustForm, isAdd: true })}
                >+</button>
                <button
                  className={`inventory-adjust-modal__sign-btn ${!adjustForm.isAdd ? 'inventory-adjust-modal__sign-btn--active-sub' : ''}`}
                  onClick={() => setAdjustForm({ ...adjustForm, isAdd: false })}
                >−</button>
                <input
                  className="inventory-modal__input"
                  type="number"
                  placeholder="0"
                  value={adjustForm.adjustment}
                  onChange={e => setAdjustForm({ ...adjustForm, adjustment: e.target.value })}
                  style={{ flex: 1 }}
                />
              </div>
            </div>
            <div className="inventory-modal__group">
              <label className="inventory-modal__label">Razón (opcional)</label>
              <input
                className="inventory-modal__input"
                placeholder="Ej: Compra de insumos, Merma..."
                value={adjustForm.reason}
                onChange={e => setAdjustForm({ ...adjustForm, reason: e.target.value })}
              />
            </div>
            <div className="inventory-modal__actions">
              <button className="inventory-btn inventory-btn--outline" onClick={() => setAdjustModal(null)}>
                Cancelar
              </button>
              <button className="inventory-btn inventory-btn--primary" onClick={handleAdjust}>
                {adjustForm.isAdd ? 'Agregar' : 'Retirar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
