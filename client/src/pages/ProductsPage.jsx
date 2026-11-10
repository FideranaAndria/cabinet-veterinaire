import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { http } from '../api/http.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { formatMoney } from '../utils/currency.js';
import { Plus, Search, AlertTriangle, History, X, Package } from 'lucide-react';

const emptyProductForm = {
  sku: '', name: '', category: '', description: '', unit: 'unité',
  purchase_price: '', sale_price: '', stock_quantity: 0,
  stock_alert_threshold: 0, status: 'active',
};

export default function ProductsPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('products.create');
  const canWriteInventory = hasPermission('inventory.write');
  const canReadMovements = hasPermission('inventory.movements.read');

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [showOnlyAlerts, setShowOnlyAlerts] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState(null);
  const [movementForm, setMovementForm] = useState({ movement_type: 'ENTRY', quantity: 1, reason: '' });
  const [saving, setSaving] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState(emptyProductForm);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  function loadProducts() {
    setLoading(true);
    http.get('/products')
      .then(({ data }) => { setProducts(data.data || []); setError(''); })
      .catch((err) => setError(err.response?.data?.message ?? 'Impossible de charger le stock.'))
      .finally(() => setLoading(false));
  }

  useEffect(() => { loadProducts(); }, []);

  const filteredProducts = products.filter(p => {
    const matchesSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase());
    const isLowStock = p.stock_quantity <= p.stock_alert_threshold;
    return matchesSearch && (showOnlyAlerts ? isLowStock : true);
  });

  const totalAlerts = products.filter(p => p.stock_quantity <= p.stock_alert_threshold).length;
  const totalValue = products.reduce((s, p) => s + Number(p.stock_quantity) * Number(p.sale_price || 0), 0);

  async function saveMovement(event) {
    event.preventDefault();
    if (!selectedProduct) return;
    setSaving(true); setError('');
    try {
      await http.post(`/products/${selectedProduct.id}/stock-movements`, {
        movement_type: movementForm.movement_type,
        quantity: Number(movementForm.quantity),
        reason: movementForm.reason || null,
      });
      setSelectedProduct(null);
      setMovementForm({ movement_type: 'ENTRY', quantity: 1, reason: '' });
      loadProducts();
    } catch (requestError) {
      setError(requestError.response?.data?.message ?? 'Erreur lors du mouvement de stock.');
    } finally { setSaving(false); }
  }

  async function submitCreate(event) {
    event.preventDefault();
    setCreating(true); setCreateError('');
    try {
      const payload = {
        ...createForm,
        purchase_price: createForm.purchase_price === '' ? null : Number(createForm.purchase_price),
        sale_price: createForm.sale_price === '' ? null : Number(createForm.sale_price),
        stock_quantity: Number(createForm.stock_quantity) || 0,
        stock_alert_threshold: Number(createForm.stock_alert_threshold) || 0,
        description: createForm.description || null,
      };
      await http.post('/products', payload);
      setShowCreate(false);
      setCreateForm(emptyProductForm);
      loadProducts();
    } catch (requestError) {
      const data = requestError.response?.data;
      const msg = data?.message
        ?? data?.errors?.map(e => e.message).join(' · ')
        ?? 'Erreur lors de la création du produit.';
      setCreateError(msg);
    } finally { setCreating(false); }
  }

  if (loading && products.length === 0) return <p className="muted">Chargement de l'inventaire...</p>;

  return (
    <div style={{ background: '#f9fafb', minHeight: '100vh', padding: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700, color: '#111827' }}>Produits et stock</h1>
          <p style={{ margin: 0, color: '#6b7280', fontSize: '0.875rem' }}>Gérez vos médicaments et évitez les ruptures.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {canReadMovements && (
            <Link to="/records/movements" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1rem', borderRadius: '8px', border: '1px solid #e5e7eb', background: 'white', color: '#4b5563', textDecoration: 'none', fontWeight: 500, fontSize: '0.875rem' }}>
              <History size={16} /> Historique
            </Link>
          )}
          {canCreate && (
            <button onClick={() => { setShowCreate(true); setCreateError(''); }} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#0f766e', color: 'white', border: 'none', padding: '0.6rem 1.2rem', borderRadius: '8px', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer' }}>
              <Plus size={18} /> Nouveau produit
            </button>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.5rem', marginBottom: '2rem' }}>
        <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '16px', borderLeft: '4px solid #10b981', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6' }}>
          <p style={{ margin: 0, fontSize: '0.875rem', color: '#6b7280', fontWeight: 500 }}>Valeur du stock</p>
          <h2 style={{ margin: '0.5rem 0 0 0', color: '#111827', fontSize: '2rem', fontWeight: 700 }}>{formatMoney(totalValue)}</h2>
        </div>
        <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '16px', borderLeft: '4px solid #f59e0b', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6' }}>
          <p style={{ margin: 0, fontSize: '0.875rem', color: '#6b7280', fontWeight: 500 }}>Produits total</p>
          <h2 style={{ margin: '0.5rem 0 0 0', color: '#111827', fontSize: '2rem', fontWeight: 700 }}>{products.length}</h2>
        </div>
        <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '16px', borderLeft: '4px solid #ef4444', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6' }}>
          <p style={{ margin: 0, fontSize: '0.875rem', color: '#6b7280', fontWeight: 500 }}>Alertes de rupture</p>
          <h2 style={{ margin: '0.5rem 0 0 0', color: '#dc2626', fontSize: '2rem', fontWeight: 700 }}>{totalAlerts}</h2>
        </div>
      </div>

      {showCreate && canCreate && (
        <div style={{ background: '#fff', padding: '2rem', borderRadius: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', marginBottom: '2rem', position: 'relative' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600, color: '#111827' }}>Nouveau produit</h2>
            <button onClick={() => setShowCreate(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280' }}><X size={24} /></button>
          </div>
          <form onSubmit={submitCreate}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>SKU<input required maxLength={80} value={createForm.sku} onChange={e => setCreateForm({ ...createForm, sku: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Nom<input required maxLength={180} value={createForm.name} onChange={e => setCreateForm({ ...createForm, name: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Catégorie<input required maxLength={120} value={createForm.category} onChange={e => setCreateForm({ ...createForm, category: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Unité<input required maxLength={40} value={createForm.unit} onChange={e => setCreateForm({ ...createForm, unit: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Prix d'achat (Ar)<input type="number" min="0" step="1" value={createForm.purchase_price} onChange={e => setCreateForm({ ...createForm, purchase_price: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Prix de vente (Ar)<input type="number" min="0" step="1" value={createForm.sale_price} onChange={e => setCreateForm({ ...createForm, sale_price: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Stock initial<input type="number" min="0" value={createForm.stock_quantity} onChange={e => setCreateForm({ ...createForm, stock_quantity: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Seuil d'alerte<input type="number" min="0" value={createForm.stock_alert_threshold} onChange={e => setCreateForm({ ...createForm, stock_alert_threshold: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Statut
                <select value={createForm.status} onChange={e => setCreateForm({ ...createForm, status: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}>
                  <option value="active">Actif</option>
                  <option value="discontinued">Discontinué</option>
                </select>
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563', gridColumn: 'span 2' }}>Description<textarea maxLength={5000} rows={3} value={createForm.description} onChange={e => setCreateForm({ ...createForm, description: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
            </div>
            {createError && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '1rem' }}>{createError}</p>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '2rem' }}>
              <button type="button" onClick={() => setShowCreate(false)} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#4b5563', cursor: 'pointer', fontWeight: 500 }}>Annuler</button>
              <button type="submit" disabled={creating} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: 'none', background: '#0f766e', color: 'white', cursor: 'pointer', fontWeight: 600 }}>{creating ? 'Création…' : 'Créer'}</button>
            </div>
          </form>
        </div>
      )}

      {selectedProduct && (
        <div style={{ background: '#fff', padding: '2rem', borderRadius: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', marginBottom: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600, color: '#111827' }}>Mouvement : {selectedProduct.name}</h2>
            <button onClick={() => setSelectedProduct(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280' }}><X size={24} /></button>
          </div>
          <form onSubmit={saveMovement}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Type de mouvement
                <select value={movementForm.movement_type} onChange={(e) => setMovementForm({ ...movementForm, movement_type: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}>
                  <option value="ENTRY">Entrée (Réception)</option>
                  <option value="EXIT">Sortie (Utilisation)</option>
                  <option value="ADJUSTMENT">Ajustement</option>
                </select>
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Quantité
                <input type="number" min="1" required value={movementForm.quantity} onChange={(e) => setMovementForm({ ...movementForm, quantity: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563', gridColumn: 'span 2' }}>Motif (optionnel)
                <input type="text" maxLength={255} value={movementForm.reason} onChange={(e) => setMovementForm({ ...movementForm, reason: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '2rem' }}>
              <button type="button" onClick={() => setSelectedProduct(null)} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#4b5563', cursor: 'pointer', fontWeight: 500 }}>Annuler</button>
              <button type="submit" disabled={saving} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: 'none', background: '#0f766e', color: 'white', cursor: 'pointer', fontWeight: 600 }}>{saving ? 'Enregistrement…' : 'Valider'}</button>
            </div>
          </form>
        </div>
      )}

      {!showCreate && !selectedProduct && (
        <>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: 1, maxWidth: '400px' }}>
              <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
              <input type="text" placeholder="Rechercher un produit..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '10px', border: '1px solid #e5e7eb', fontSize: '0.875rem', outline: 'none' }} />
            </div>
            <button onClick={() => setShowOnlyAlerts(!showOnlyAlerts)} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1rem', borderRadius: '8px', border: '1px solid', borderColor: showOnlyAlerts ? '#fca5a5' : '#e5e7eb', background: showOnlyAlerts ? '#fee2e2' : 'white', color: showOnlyAlerts ? '#991b1b' : '#4b5563', cursor: 'pointer', fontWeight: 500, fontSize: '0.875rem' }}>
              <AlertTriangle size={16} /> Alertes uniquement
            </button>
          </div>

          <div style={{ background: '#fff', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6', overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
                <tr>
                  <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Produit</th>
                  <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>SKU</th>
                  <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Catégorie</th>
                  <th style={{ padding: '1rem', textAlign: 'right', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Prix</th>
                  <th style={{ padding: '1rem', textAlign: 'center', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Stock</th>
                  <th style={{ padding: '1rem', textAlign: 'center', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>État</th>
                  <th style={{ padding: '1rem', textAlign: 'right', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((product) => {
                  const isOutOfStock = product.stock_quantity === 0;
                  const isAlert = product.stock_quantity <= product.stock_alert_threshold;
                  return (
                    <tr key={product.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                      <td style={{ padding: '1rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#f0fdfa', color: '#0f766e', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Package size={18} />
                          </div>
                          <div>
                            <strong style={{ color: '#111827' }}>{product.name}</strong>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '1rem', fontSize: '0.875rem', color: '#6b7280' }}>{product.sku}</td>
                      <td style={{ padding: '1rem', fontSize: '0.875rem', color: '#4b5563' }}>{product.category}</td>
                      <td style={{ padding: '1rem', textAlign: 'right', fontSize: '0.875rem', color: '#111827', fontWeight: 600 }}>{formatMoney(product.sale_price)}</td>
                      <td style={{ padding: '1rem', textAlign: 'center', fontWeight: 700, color: isAlert ? '#dc2626' : '#111827' }}>{product.stock_quantity}</td>
                      <td style={{ padding: '1rem', textAlign: 'center' }}>
                        {isOutOfStock ? (
                          <span style={{ padding: '0.25rem 0.75rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 600, background: '#fee2e2', color: '#991b1b' }}>Rupture</span>
                        ) : isAlert ? (
                          <span style={{ padding: '0.25rem 0.75rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 600, background: '#fef3c7', color: '#92400e' }}>Stock bas</span>
                        ) : (
                          <span style={{ padding: '0.25rem 0.75rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 600, background: '#dcfce7', color: '#166534' }}>OK</span>
                        )}
                      </td>
                      <td style={{ padding: '1rem', textAlign: 'right' }}>
                        {canWriteInventory ? (
                          <button onClick={() => setSelectedProduct(product)} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', background: '#f0fdfa', border: 'none', padding: '0.4rem 0.8rem', borderRadius: '6px', cursor: 'pointer', color: '#0f766e', fontWeight: 500, fontSize: '0.8rem' }}>
                            Gérer le stock
                          </button>
                        ) : (
                          <span style={{ color: '#d1d5db' }}>—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filteredProducts.length === 0 && (
              <div style={{ padding: '3rem', textAlign: 'center', color: '#6b7280' }}>Aucun produit trouvé.</div>
            )}
          </div>
        </>
      )}
    </div>
  );
}