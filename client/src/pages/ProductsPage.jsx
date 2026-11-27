import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { http } from '../api/http.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { formatMoney } from '../utils/currency.js';
import { Plus, X, PackageSearch, AlertTriangle, Edit, Trash2, ArrowUpRight } from 'lucide-react';

export default function ProductsPage() {
  const { hasPermission } = useAuth();
  const [searchParams] = useSearchParams();
  
  const canCreate = hasPermission('products.create');
  const canUpdate = hasPermission('products.update');
  const canWriteInventory = hasPermission('inventory.write');
  const canDelete = hasPermission('products.delete');

  const [products, setProducts] = useState([]);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  
  const [showAlertOnly, setShowAlertOnly] = useState(searchParams.get('alert') === 'true'); 
  
  const [showProductModal, setShowProductModal] = useState(false);
  const [showMovementModal, setShowMovementModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [saving, setSaving] = useState(false);

  const [productForm, setProductForm] = useState({ name: '', category: 'Médicament', sale_price: '', purchase_price: '', stock_quantity: 0, stock_alert_threshold: 5, unit: 'unité', sku: '' });
  const [movementForm, setMovementForm] = useState({ type: 'ENTRY', quantity: 1, reason: '' });
  const [editForm, setEditForm] = useState({ name: '', sale_price: '', stock_alert_threshold: 5, category: '', sku: '', unit: '', purchase_price: '' });

  function loadProducts() {
    http.get('/products', { params: { pageSize: 100 } })
      .then(({ data }) => setProducts(data.data || []))
      .catch((err) => setError(err.response?.data?.message ?? 'Impossible de charger le stock.'));
  }

  useEffect(() => { loadProducts(); }, []);

  async function handleCreateProduct(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await http.post('/products', { 
        ...productForm, 
        sale_price: Number(productForm.sale_price),
        purchase_price: productForm.purchase_price ? Number(productForm.purchase_price) : null,
        stock_quantity: Number(productForm.stock_quantity),
        stock_alert_threshold: Number(productForm.stock_alert_threshold),
        sku: productForm.sku || `MED-${Date.now()}` 
      });
      setShowProductModal(false);
      setProductForm({ name: '', category: 'Médicament', sale_price: '', purchase_price: '', stock_quantity: 0, stock_alert_threshold: 5, unit: 'unité', sku: '' });
      loadProducts();
    } catch (err) {
      setError(err.response?.data?.message ?? 'Erreur lors de la création.');
    } finally { setSaving(false); }
  }

  async function handleMovement(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await http.post(`/products/${selectedProduct.id}/stock-movements`, {
        movement_type: movementForm.type,
        quantity: Number(movementForm.quantity),
        reason: movementForm.reason || null
      });
      setShowMovementModal(false);
      loadProducts();
    } catch (err) {
      setError(err.response?.data?.message ?? 'Erreur lors du mouvement de stock.');
    } finally { setSaving(false); }
  }

  async function handleEditProduct(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await http.put(`/products/${selectedProduct.id}`, {
        name: editForm.name,
        sale_price: Number(editForm.sale_price),
        stock_alert_threshold: Number(editForm.stock_alert_threshold),
        category: editForm.category,
        sku: editForm.sku,
        unit: editForm.unit,
        purchase_price: editForm.purchase_price ? Number(editForm.purchase_price) : null,
      });
      setShowEditModal(false);
      loadProducts();
    } catch (err) {
      setError(err.response?.data?.message ?? 'Erreur lors de la modification.');
    } finally { setSaving(false); }
  }

  // ✅ NOUVELLE FONCTION : Suppression avec confirmation
  async function handleDelete(product) {
    if (window.confirm(`Voulez-vous vraiment supprimer le produit "${product.name}" ?`)) {
      try {
        await http.delete(`/products/${product.id}`);
        loadProducts(); // Recharge la liste
      } catch (err) {
        setError(err.response?.data?.message ?? 'Erreur lors de la suppression.');
      }
    }
  }

  const openMovementModal = (product) => {
    setSelectedProduct(product);
    setMovementForm({ type: 'ENTRY', quantity: 1, reason: '' });
    setShowMovementModal(true);
  };

  const openEditModal = (product) => {
    setSelectedProduct(product);
    setEditForm({ 
      name: product.name, 
      sale_price: product.sale_price, 
      stock_alert_threshold: product.stock_alert_threshold,
      category: product.category,
      sku: product.sku,
      unit: product.unit,
      purchase_price: product.purchase_price || ''
    });
    setShowEditModal(true);
  };

  const filteredProducts = products
    .filter(p => p.name.toLowerCase().includes(searchTerm.toLowerCase()) || p.sku.toLowerCase().includes(searchTerm.toLowerCase()))
    .filter(p => showAlertOnly ? p.stock_quantity <= p.stock_alert_threshold : true);

  const stockValue = products.reduce((sum, p) => sum + (Number(p.purchase_price || 0) * p.stock_quantity), 0);
  const alertCount = products.filter(p => p.stock_quantity <= p.stock_alert_threshold).length;

  return (
    <div style={{ background: '#f9fafb', minHeight: '100vh', padding: '2rem' }}>
      
      {/* HEADER */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700, color: '#111827' }}>Produits et stock</h1>
          <p style={{ margin: 0, color: '#6b7280', fontSize: '0.875rem' }}>Gérez vos médicaments et évitez les ruptures.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {/* URL de l'historique (côté React) */}
          <Link to="/records/movements" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1.2rem', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#4b5563', textDecoration: 'none', fontWeight: 500 }}>
            <PackageSearch size={18} /> Historique
          </Link>
          {canCreate && (
            <button onClick={() => setShowProductModal(true)} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#0f766e', color: 'white', border: 'none', padding: '0.6rem 1.2rem', borderRadius: '8px', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer' }}>
              <Plus size={18} /> Nouveau produit
            </button>
          )}
        </div>
      </div>

      {/* STATS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.5rem', marginBottom: '2rem' }}>
        <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '16px', border: '1px solid #f3f4f6' }}>
          <p style={{ margin: 0, fontSize: '0.875rem', color: '#6b7280', fontWeight: 500 }}>Valeur du stock</p>
          <h2 style={{ margin: '0.5rem 0 0 0', color: '#111827', fontSize: '2rem', fontWeight: 700 }}>{formatMoney(stockValue)}</h2>
        </div>
        <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '16px', border: '1px solid #f3f4f6' }}>
          <p style={{ margin: 0, fontSize: '0.875rem', color: '#6b7280', fontWeight: 500 }}>Produits total</p>
          <h2 style={{ margin: '0.5rem 0 0 0', color: '#111827', fontSize: '2rem', fontWeight: 700 }}>{products.length}</h2>
        </div>
        <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '16px', border: '1px solid #f3f4f6' }}>
          <p style={{ margin: 0, fontSize: '0.875rem', color: '#6b7280', fontWeight: 500 }}>Alertes de rupture</p>
          <h2 style={{ margin: '0.5rem 0 0 0', color: alertCount > 0 ? '#dc2626' : '#111827', fontSize: '2rem', fontWeight: 700 }}>{alertCount}</h2>
        </div>
      </div>

      {/* BARRE DE RECHERCHE */}
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
        <div style={{ position: 'relative', flex: 1, maxWidth: '400px' }}>
          <PackageSearch size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
          <input 
            type="text" 
            placeholder="Rechercher un produit..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '10px', border: '1px solid #e5e7eb', fontSize: '0.875rem', outline: 'none' }}
          />
        </div>
        <button 
          onClick={() => setShowAlertOnly(!showAlertOnly)}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0 1rem', borderRadius: '10px', border: '1px solid #e5e7eb', background: showAlertOnly ? '#fef2f2' : 'white', color: showAlertOnly ? '#dc2626' : '#4b5563', fontWeight: 500, cursor: 'pointer' }}
        >
          <AlertTriangle size={18} /> Alertes uniquement
        </button>
      </div>

      {error && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginBottom: '1rem' }}>{error}</p>}

      {/* TABLEAU */}
      <div style={{ background: '#fff', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
            <tr>
              <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Produit</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>SKU</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Catégorie</th>
              <th style={{ padding: '1rem', textAlign: 'right', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Prix</th>
              <th style={{ padding: '1rem', textAlign: 'right', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Stock</th>
              <th style={{ padding: '1rem', textAlign: 'center', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>État</th>
              <th style={{ padding: '1rem', textAlign: 'right', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredProducts.map((p) => (
              <tr key={p.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                <td style={{ padding: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{ background: '#f0fdfa', color: '#0f766e', padding: '0.5rem', borderRadius: '8px' }}>
                      <PackageSearch size={18} />
                    </div>
                    <span style={{ fontWeight: 600, color: '#111827' }}>{p.name}</span>
                  </div>
                </td>
                <td style={{ padding: '1rem', fontSize: '0.875rem', color: '#6b7280' }}>{p.sku}</td>
                <td style={{ padding: '1rem', fontSize: '0.875rem', color: '#4b5563' }}>{p.category}</td>
                <td style={{ padding: '1rem', textAlign: 'right', fontSize: '0.875rem', color: '#111827' }}>{formatMoney(p.sale_price)}</td>
                <td style={{ padding: '1rem', textAlign: 'right', fontSize: '0.875rem', fontWeight: 600, color: '#111827' }}>{p.stock_quantity}</td>
                <td style={{ padding: '1rem', textAlign: 'center' }}>
                  {p.stock_quantity <= p.stock_alert_threshold ? (
                    <span style={{ background: '#fee2e2', color: '#dc2626', padding: '0.25rem 0.75rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 600 }}>Alerte</span>
                  ) : (
                    <span style={{ background: '#dcfce7', color: '#166534', padding: '0.25rem 0.75rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 600 }}>OK</span>
                  )}
                </td>
                <td style={{ padding: '1rem', textAlign: 'right' }}>
                  <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                    
                    {canWriteInventory && (
                      <button onClick={() => openMovementModal(p)} style={{ padding: '0.4rem 0.8rem', borderRadius: '6px', background: '#f0fdfa', color: '#0f766e', border: 'none', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        <ArrowUpRight size={14} /> Mouvement
                      </button>
                    )}

                    {canUpdate && (
                      <button onClick={() => openEditModal(p)} style={{ background: '#f3f4f6', border: 'none', padding: '0.4rem', borderRadius: '6px', cursor: 'pointer', color: '#4b5563' }} title="Modifier les infos">
                        <Edit size={16} />
                      </button>
                    )}

                    {canDelete && (
                      <button onClick={() => handleDelete(p)} style={{ background: '#fef2f2', border: 'none', padding: '0.4rem', borderRadius: '6px', cursor: 'pointer', color: '#dc2626' }} title="Supprimer">
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filteredProducts.length === 0 && <div style={{ padding: '3rem', textAlign: 'center', color: '#6b7280' }}>Aucun produit trouvé.</div>}
      </div>

      {/* MODAL NOUVEAU PRODUIT */}
      {showProductModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <div style={{ background: '#fff', width: '100%', maxWidth: '600px', borderRadius: '16px', padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>Nouveau produit</h2>
              <button onClick={() => setShowProductModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280' }}><X size={24} /></button>
            </div>
            <form onSubmit={handleCreateProduct} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563', gridColumn: 'span 2' }}>Nom du produit<input required value={productForm.name} onChange={e => setProductForm({ ...productForm, name: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Catégorie<select value={productForm.category} onChange={e => setProductForm({ ...productForm, category: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}><option value="Médicament">Médicament</option><option value="Vaccin">Vaccin</option><option value="Alimentation">Alimentation</option><option value="Hygiène">Hygiène</option><option value="Antiparasitaire">Antiparasitaire</option></select></label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>SKU (Code)<input value={productForm.sku} onChange={e => setProductForm({ ...productForm, sku: e.target.value })} placeholder="Auto-généré si vide" style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Prix de vente (Ar)<input type="number" required value={productForm.sale_price} onChange={e => setProductForm({ ...productForm, sale_price: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Prix d'achat (Ar)<input type="number" value={productForm.purchase_price} onChange={e => setProductForm({ ...productForm, purchase_price: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Stock initial<input type="number" required value={productForm.stock_quantity} onChange={e => setProductForm({ ...productForm, stock_quantity: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Seuil d'alerte<input type="number" required value={productForm.stock_alert_threshold} onChange={e => setProductForm({ ...productForm, stock_alert_threshold: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1rem' }}>
                <button type="button" onClick={() => setShowProductModal(false)} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#4b5563', cursor: 'pointer', fontWeight: 500 }}>Annuler</button>
                <button type="submit" disabled={saving} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: 'none', background: '#0f766e', color: 'white', cursor: 'pointer', fontWeight: 600 }}>{saving ? 'Création…' : 'Créer'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL MOUVEMENT DE STOCK */}
      {showMovementModal && selectedProduct && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <div style={{ background: '#fff', width: '100%', maxWidth: '450px', borderRadius: '16px', padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>Mouvement de stock</h2>
              <button onClick={() => setShowMovementModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280' }}><X size={24} /></button>
            </div>
            <p style={{ color: '#6b7280', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
              Produit : <strong>{selectedProduct.name}</strong><br/>
              Stock actuel : <strong>{selectedProduct.stock_quantity}</strong>
            </p>
            <form onSubmit={handleMovement} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Type de mouvement
                <select value={movementForm.type} onChange={e => setMovementForm({ ...movementForm, type: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}>
                  <option value="ENTRY">Entrée (+ Ajouter)</option>
                  <option value="EXIT">Sortie (- Retirer)</option>
                </select>
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Quantité
                <input type="number" min="1" required value={movementForm.quantity} onChange={e => setMovementForm({ ...movementForm, quantity: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Motif (optionnel)
                <input type="text" value={movementForm.reason} onChange={e => setMovementForm({ ...movementForm, reason: e.target.value })} placeholder="Ex: Livraison, casse..." style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1rem' }}>
                <button type="button" onClick={() => setShowMovementModal(false)} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#4b5563', cursor: 'pointer', fontWeight: 500 }}>Annuler</button>
                <button type="submit" disabled={saving} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: 'none', background: '#0f766e', color: 'white', cursor: 'pointer', fontWeight: 600 }}>{saving ? 'Enregistrement…' : 'Valider'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL MODIFIER PRODUIT */}
      {showEditModal && selectedProduct && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <div style={{ background: '#fff', width: '100%', maxWidth: '500px', borderRadius: '16px', padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>Modifier le produit</h2>
              <button onClick={() => setShowEditModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280' }}><X size={24} /></button>
            </div>
            <form onSubmit={handleEditProduct} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Nom du produit
                <input required value={editForm.name} onChange={e => setEditForm({ ...editForm, name: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Prix de vente (Ar)
                <input type="number" required value={editForm.sale_price} onChange={e => setEditForm({ ...editForm, sale_price: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Seuil d'alerte
                <input type="number" required value={editForm.stock_alert_threshold} onChange={e => setEditForm({ ...editForm, stock_alert_threshold: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1rem' }}>
                <button type="button" onClick={() => setShowEditModal(false)} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#4b5563', cursor: 'pointer', fontWeight: 500 }}>Annuler</button>
                <button type="submit" disabled={saving} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: 'none', background: '#0f766e', color: 'white', cursor: 'pointer', fontWeight: 600 }}>{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}