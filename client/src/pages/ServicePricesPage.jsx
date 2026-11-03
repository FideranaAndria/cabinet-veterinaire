import { useEffect, useState } from 'react';
import { http } from '../api/http.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { formatMoney } from '../utils/currency.js';

const CATEGORY_LABELS = {
  CONSULTATION: 'Consultation',
  ACTE_MEDICAL: 'Acte médical',
  ACTE_CHIRURGICAL: 'Acte chirurgical',
  VACCINATION: 'Vaccination',
  HOSPITALISATION: 'Hospitalisation',
  ANALYSE: 'Analyse',
  DOCUMENT: 'Document',
  AUTRE: 'Autre',
};

const emptyForm = {
  service_code: '',
  label: '',
  category: 'CONSULTATION',
  description: '',
  price: '',
  vat_rate: 0,
  unit: 'acte'
};

export default function ServicePricesPage() {
  const { hasPermission } = useAuth();
  const canUpdate = hasPermission('invoices.update');

  const [prices, setPrices] = useState([]);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);

  // États pour le formulaire
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null); // <-- NOUVEAU : Stocke l'ID en cours de modification
  const [formData, setFormData] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  function loadPrices() {
    setLoading(true);
    http.get('/invoices/services/prices')
      .then(({ data }) => {
        setPrices(data.data ?? []);
        setError('');
      })
      .catch((requestError) => {
        setError(requestError.response?.data?.message ?? 'Impossible de charger les tarifs.');
      })
      .finally(() => {
        setLoading(false);
      });
  }

  useEffect(() => {
    loadPrices();
  }, []);

  // Ouvrir le formulaire pour créer
  function handleCreateClick() {
    setEditingId(null);
    setFormData(emptyForm);
    setFormError('');
    setShowForm(true);
  }

  // Ouvrir le formulaire pour modifier
  function handleEditClick(price) {
    setEditingId(price.id);
    setFormData({
      service_code: price.service_code,
      label: price.label,
      category: price.category,
      description: price.description || '',
      price: price.price,
      vat_rate: price.vat_rate,
      unit: price.unit
    });
    setFormError('');
    setShowForm(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    
    const payload = {
      ...formData,
      price: Number(formData.price),
      vat_rate: Number(formData.vat_rate)
    };

    try {
      if (editingId) {
        // Mode Modification (PUT)
        await http.put(`/invoices/services/prices/${editingId}`, payload);
      } else {
        // Mode Création (POST)
        await http.post('/invoices/services/prices', payload);
      }
      setShowForm(false);
      setFormData(emptyForm);
      setEditingId(null);
      loadPrices(); // Recharger la liste
    } catch (err) {
      setFormError(err.response?.data?.message ?? 'Erreur lors de l\'enregistrement du tarif.');
    } finally {
      setSaving(false);
    }
  }

  const filtered = filter ? prices.filter((p) => p.category === filter) : prices;

  const grouped = filtered.reduce((acc, price) => {
    const cat = price.category ?? 'AUTRE';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(price);
    return acc;
  }, {});

  return (
    <section>
      <div className="page-heading records-heading" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <p className="eyebrow">FINANCES · TARIFS</p>
          <h1>Catalogue de tarifs</h1>
          <p className="muted">
            {filtered.length} tarif{filtered.length === 1 ? '' : 's'}
            {filter ? ` dans la catégorie « ${CATEGORY_LABELS[filter]} »` : ''}
          </p>
        </div>
        {canUpdate && (
          <button className="button primary-button" onClick={handleCreateClick}>
            + Nouveau tarif
          </button>
        )}
      </div>

      {/* FORMULAIRE (Création & Modification) */}
      {showForm && canUpdate && (
        <form onSubmit={handleSubmit} style={{ marginBottom: '2rem', background: '#f9fafb', padding: '1.5rem', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
          <div className="record-form-heading">
            <h2>{editingId ? 'Modifier le tarif' : 'Ajouter un nouveau tarif'}</h2>
            <button className="icon-button" type="button" onClick={() => setShowForm(false)}>×</button>
          </div>
          <div className="form-grid">
            <label>Code (ex: CONS-004)<input required value={formData.service_code} onChange={e => setFormData({ ...formData, service_code: e.target.value })} /></label>
            <label>Libellé<input required value={formData.label} onChange={e => setFormData({ ...formData, label: e.target.value })} /></label>
            <label>Catégorie
              <select value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })}>
                {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </label>
            <label>Unité (ex: acte, dose)<input required value={formData.unit} onChange={e => setFormData({ ...formData, unit: e.target.value })} /></label>
            <label>Prix HT (Ar)<input type="number" step="1" min="0" required value={formData.price} onChange={e => setFormData({ ...formData, price: e.target.value })} /></label>
            <label>TVA (%)<input type="number" step="0.01" min="0" required value={formData.vat_rate} onChange={e => setFormData({ ...formData, vat_rate: e.target.value })} /></label>
            <label className="field-wide">Description (optionnel)
              <input type="text" value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} />
            </label>
          </div>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="form-actions">
            <button className="button secondary-button" type="button" onClick={() => setShowForm(false)}>Annuler</button>
            <button className="button primary-button" type="submit" disabled={saving}>
              {saving ? 'Enregistrement…' : (editingId ? 'Enregistrer les modifications' : 'Créer le tarif')}
            </button>
          </div>
        </form>
      )}

      <div className="toolbar-row">
        <label className="search-field">
          <span aria-hidden="true">⚙</span>
          <select value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filtrer par catégorie">
            <option value="">Toutes les catégories</option>
            {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </label>
        <span className="result-count">
          {filtered.length} résultat{filtered.length === 1 ? '' : 's'}
        </span>
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}
      {loading && <p className="muted">Chargement du catalogue…</p>}

      {!loading && filtered.length === 0 && !error && (
        <p className="table-empty">Aucun tarif trouvé.</p>
      )}

      {!loading && filtered.length > 0 && (
        <>
          {Object.entries(grouped).map(([category, items]) => (
            <div key={category} style={{ marginBottom: 24 }}>
              <h2 style={{ marginTop: 16, marginBottom: 8, fontSize: '1rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#4a5568' }}>
                {CATEGORY_LABELS[category] ?? category} <span className="muted" style={{ fontWeight: 400, fontSize: '0.85rem' }}>({items.length})</span>
              </h2>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Libellé</th>
                      <th>Unité</th>
                      <th>Prix HT</th>
                      <th>TVA</th>
                      <th>Prix TTC</th>
                      {canUpdate && <th style={{ textAlign: 'right' }}>Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((price) => {
                      const priceHT = Number(price.price);
                      const vatRate = Number(price.vat_rate);
                      const priceTTC = priceHT * (1 + vatRate / 100);
                      return (
                        <tr key={price.id}>
                          <td><code>{price.service_code}</code></td>
                          <td>
                            <strong>{price.label}</strong>
                            {price.description && <small>{price.description}</small>}
                          </td>
                          <td>{price.unit}</td>
                          <td>{formatMoney(priceHT)}</td>
                          <td>{vatRate.toFixed(2)} %</td>
                          <td><strong>{formatMoney(priceTTC)}</strong></td>
                          {canUpdate && (
                            <td style={{ textAlign: 'right' }}>
                              <button 
                                className="text-button" 
                                onClick={() => handleEditClick(price)}
                                style={{ color: '#0f766e', fontWeight: 600 }}
                              >
                                 Modifier
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </>
      )}
    </section>
  );
}