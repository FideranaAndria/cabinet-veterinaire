import { useEffect, useState } from 'react';
import { http } from '../api/http.js';
import { useAuth } from '../auth/AuthContext.jsx'; // ⚠️ adapte le chemin
import { formatMoney } from '../utils/currency.js';

const emptyProductForm = {
  sku: '', name: '', category: '', description: '', unit: 'unité',
  purchase_price: '', sale_price: '', stock_quantity: 0,
  stock_alert_threshold: 0, status: 'active',
};

export default function ProductsPage() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('products.create');
  const canWriteInventory = hasPermission('inventory.write');

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [showOnlyAlerts, setShowOnlyAlerts] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState(null);
  const [movementForm, setMovementForm] = useState({ movement_type: 'ENTRY', quantity: 1, reason: '' });
  const [saving, setSaving] = useState(false);

  // Création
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
    <section>
      <div
        className="page-heading records-heading"
        style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}
      >
        <div>
          <p className="eyebrow">LOGISTIQUE · INVENTAIRE</p>
          <h1>Produits et stock</h1>
          <p className="muted">Gérez vos médicaments et évitez les ruptures.</p>
        </div>
        {canCreate && (
          <button
            className="button primary-button"
            onClick={() => { setShowCreate(true); setCreateError(''); }}
          >
            + Ajouter un produit
          </button>
        )}
      </div>

      {/* FORMULAIRE DE CRÉATION */}
      {canCreate && showCreate && (
        <form
          onSubmit={submitCreate}
          style={{ marginBottom: '2rem', background: '#f9fafb', padding: '1.5rem', borderRadius: '8px', border: '1px solid #e5e7eb' }}
        >
          <div className="record-form-heading">
            <h2>Nouveau produit</h2>
            <button className="icon-button" type="button" onClick={() => setShowCreate(false)}>×</button>
          </div>
          <div className="form-grid">
            <label>SKU<input required maxLength={80} value={createForm.sku} onChange={e => setCreateForm({ ...createForm, sku: e.target.value })} /></label>
            <label>Nom<input required maxLength={180} value={createForm.name} onChange={e => setCreateForm({ ...createForm, name: e.target.value })} /></label>
            <label>Catégorie<input required maxLength={120} value={createForm.category} onChange={e => setCreateForm({ ...createForm, category: e.target.value })} /></label>
            <label>Unité<input required maxLength={40} value={createForm.unit} onChange={e => setCreateForm({ ...createForm, unit: e.target.value })} /></label>
            <label>Prix d'achat (Ar)<input type="number" min="0" step="1" value={createForm.purchase_price} onChange={e => setCreateForm({ ...createForm, purchase_price: e.target.value })} /></label>
            <label>Prix de vente (Ar)<input type="number" min="0" step="1" value={createForm.sale_price} onChange={e => setCreateForm({ ...createForm, sale_price: e.target.value })} /></label>
            <label>Stock initial<input type="number" min="0" value={createForm.stock_quantity} onChange={e => setCreateForm({ ...createForm, stock_quantity: e.target.value })} /></label>
            <label>Seuil d'alerte<input type="number" min="0" value={createForm.stock_alert_threshold} onChange={e => setCreateForm({ ...createForm, stock_alert_threshold: e.target.value })} /></label>
            <label>Statut
              <select value={createForm.status} onChange={e => setCreateForm({ ...createForm, status: e.target.value })}>
                <option value="active">Actif</option>
                <option value="discontinued">Discontinué</option>
              </select>
            </label>
            <label className="field-wide">Description
              <textarea maxLength={5000} rows={3} value={createForm.description} onChange={e => setCreateForm({ ...createForm, description: e.target.value })} />
            </label>
          </div>
          {createError && <p className="form-error" role="alert">{createError}</p>}
          <div className="form-actions">
            <button className="button secondary-button" type="button" onClick={() => setShowCreate(false)}>Annuler</button>
            <button className="button primary-button" type="submit" disabled={creating}>
              {creating ? 'Création…' : 'Créer le produit'}
            </button>
          </div>
        </form>
      )}

      {/* FORMULAIRE DE MOUVEMENT (existant) */}
      {selectedProduct && (
        <form className="record-form" onSubmit={saveMovement} style={{ marginBottom: '2rem', background: '#f9fafb', padding: '1.5rem', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
          <div className="record-form-heading">
            <h2>Mouvement de stock : {selectedProduct.name}</h2>
            <button className="icon-button" type="button" onClick={() => setSelectedProduct(null)}>×</button>
          </div>
          <div className="form-grid">
            <label>Type de mouvement
              <select value={movementForm.movement_type} onChange={(e) => setMovementForm({ ...movementForm, movement_type: e.target.value })}>
                <option value="ENTRY">Entrée (Réception)</option>
                <option value="EXIT">Sortie (Utilisation)</option>
                <option value="ADJUSTMENT">Ajustement</option>
              </select>
            </label>
            <label>Quantité
              <input type="number" min="1" required value={movementForm.quantity} onChange={(e) => setMovementForm({ ...movementForm, quantity: e.target.value })} />
            </label>
            <label className="field-wide">Motif (optionnel)
              <input type="text" maxLength={255} value={movementForm.reason} onChange={(e) => setMovementForm({ ...movementForm, reason: e.target.value })} />
            </label>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="form-actions">
            <button className="button secondary-button" type="button" onClick={() => setSelectedProduct(null)}>Annuler</button>
            <button className="button primary-button" type="submit" disabled={saving}>{saving ? 'Enregistrement…' : 'Valider le mouvement'}</button>
          </div>
        </form>
      )}

      {/* STATS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginBottom: '2rem' }}>
        <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '8px', borderLeft: '4px solid #10b981', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
          <p style={{ margin: 0, fontSize: '0.875rem', color: '#6b7280', fontWeight: 500 }}>Valeur du stock</p>
          <h2 style={{ margin: '0.5rem 0 0 0', color: '#111827' }}>{formatMoney(totalValue)}</h2>
        </div>
        <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '8px', borderLeft: '4px solid #f59e0b', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
          <p style={{ margin: 0, fontSize: '0.875rem', color: '#6b7280', fontWeight: 500 }}>Produits total</p>
          <h2 style={{ margin: '0.5rem 0 0 0', color: '#111827' }}>{products.length}</h2>
        </div>
        <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '8px', borderLeft: '4px solid #ef4444', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
          <p style={{ margin: 0, fontSize: '0.875rem', color: '#6b7280', fontWeight: 500 }}>Alertes de rupture</p>
          <h2 style={{ margin: '0.5rem 0 0 0', color: '#dc2626' }}>{totalAlerts}</h2>
        </div>
      </div>

      {error && !selectedProduct && <p className="form-error" role="alert">{error}</p>}

      {/* FILTRES */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', width: '100%', maxWidth: '600px' }}>
          <input
            type="text"
            placeholder="Rechercher un médicament ou un code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: 1, padding: '0.5rem 1rem', borderRadius: '4px', border: '1px solid #d1d5db' }}
          />
          <button
            onClick={() => setShowOnlyAlerts(!showOnlyAlerts)}
            className={`button ${showOnlyAlerts ? 'primary-button' : 'secondary-button'}`}
            style={{ padding: '0.5rem 1rem', fontSize: '0.875rem', whiteSpace: 'nowrap' }}
          >
            ⚠️ Alertes uniquement
          </button>
        </div>
        <span className="result-count">{filteredProducts.length} produit(s)</span>
      </div>

      {/* TABLEAU */}
      <div className="table-wrap" style={{ background: '#fff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', overflow: 'hidden' }}>
        <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
            <tr>
              <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.875rem', color: '#6b7280' }}>Code SKU</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.875rem', color: '#6b7280' }}>Produit</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.875rem', color: '#6b7280' }}>Catégorie</th>
              <th style={{ padding: '1rem', textAlign: 'right', fontSize: '0.875rem', color: '#6b7280' }}>Prix Vente</th>
              <th style={{ padding: '1rem', textAlign: 'center', fontSize: '0.875rem', color: '#6b7280' }}>Stock</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.875rem', color: '#6b7280' }}>État</th>
              <th style={{ padding: '1rem' }}></th>
            </tr>
          </thead>
          <tbody>
            {filteredProducts.map((product) => {
              const isOutOfStock = product.stock_quantity === 0;
              const isAlert = product.stock_quantity <= product.stock_alert_threshold;
              return (
                <tr key={product.id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                  <td style={{ padding: '1rem', fontSize: '0.875rem', color: '#6b7280' }}>{product.sku}</td>
                  <td style={{ padding: '1rem', fontWeight: 500 }}>{product.name}</td>
                  <td style={{ padding: '1rem', fontSize: '0.875rem', color: '#4b5563' }}>{product.category}</td>
                  <td style={{ padding: '1rem', textAlign: 'right', fontSize: '0.875rem' }}>{formatMoney(product.sale_price)}</td>
                  <td style={{ padding: '1rem', textAlign: 'center', fontWeight: 700, color: isAlert ? '#dc2626' : '#111827' }}>{product.stock_quantity}</td>
                  <td style={{ padding: '1rem' }}>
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
                      <button
                        className="text-button"
                        style={{ fontSize: '0.875rem', color: '#0f766e' }}
                        onClick={() => setSelectedProduct(product)}
                      >
                        Gérer le stock
                      </button>
                    ) : (
                      <span className="muted" style={{ fontSize: '0.875rem' }}>—</span>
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
    </section>
  );
}