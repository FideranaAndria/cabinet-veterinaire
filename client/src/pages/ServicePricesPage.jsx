import { useEffect, useState } from 'react';
import { http } from '../api/http.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { formatMoney } from '../utils/currency.js';
import { Plus, Tag, Search, X } from 'lucide-react';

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
  const canUpdate = hasPermission('prices.write');

  const [prices, setPrices] = useState([]);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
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

  function handleCreateClick() {
    setEditingId(null);
    setFormData(emptyForm);
    setFormError('');
    setShowForm(true);
  }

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
        await http.put(`/invoices/services/prices/${editingId}`, payload);
      } else {
        await http.post('/invoices/services/prices', payload);
      }
      setShowForm(false);
      setFormData(emptyForm);
      setEditingId(null);
      loadPrices();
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
    <div style={{ background: '#f9fafb', minHeight: '100vh', padding: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700, color: '#111827' }}>Catalogue de tarifs</h1>
          <p style={{ margin: 0, color: '#6b7280', fontSize: '0.875rem' }}>
            {filtered.length} tarif{filtered.length === 1 ? '' : 's'}
            {filter ? ` dans la catégorie « ${CATEGORY_LABELS[filter]} »` : ''}
          </p>
        </div>
        {canUpdate && (
          <button onClick={handleCreateClick} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#0f766e', color: 'white', border: 'none', padding: '0.6rem 1.2rem', borderRadius: '8px', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer' }}>
            <Plus size={18} /> Nouveau tarif
          </button>
        )}
      </div>

      {showForm && canUpdate && (
        <div style={{ background: '#fff', padding: '2rem', borderRadius: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', marginBottom: '2rem', position: 'relative' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600, color: '#111827' }}>{editingId ? 'Modifier le tarif' : 'Ajouter un nouveau tarif'}</h2>
            <button onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280' }}><X size={24} /></button>
          </div>
          <form onSubmit={handleSubmit}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Code<input required value={formData.service_code} onChange={e => setFormData({ ...formData, service_code: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Libellé<input required value={formData.label} onChange={e => setFormData({ ...formData, label: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Catégorie
                <select value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}>
                  {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Unité<input required value={formData.unit} onChange={e => setFormData({ ...formData, unit: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Prix HT (Ar)<input type="number" step="1" min="0" required value={formData.price} onChange={e => setFormData({ ...formData, price: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>TVA (%)<input type="number" step="0.01" min="0" required value={formData.vat_rate} onChange={e => setFormData({ ...formData, vat_rate: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563', gridColumn: 'span 2' }}>Description<input type="text" value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
            </div>
            {formError && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '1rem' }}>{formError}</p>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '2rem' }}>
              <button type="button" onClick={() => setShowForm(false)} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#4b5563', cursor: 'pointer', fontWeight: 500 }}>Annuler</button>
              <button type="submit" disabled={saving} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: 'none', background: '#0f766e', color: 'white', cursor: 'pointer', fontWeight: 600 }}>{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
            </div>
          </form>
        </div>
      )}

      {!showForm && (
        <>
          <div style={{ marginBottom: '1.5rem' }}>
            <select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ padding: '0.6rem 1rem', borderRadius: '8px', border: '1px solid #e5e7eb', background: 'white', fontSize: '0.875rem', color: '#4b5563', outline: 'none' }}>
              <option value="">Toutes les catégories</option>
              {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>

          {error && <p style={{ color: '#dc2626', fontSize: '0.875rem' }}>{error}</p>}
          {loading && <p className="muted">Chargement…</p>}

          {!loading && filtered.length === 0 && !error && (
            <p className="muted">Aucun tarif trouvé.</p>
          )}

          {!loading && filtered.length > 0 && (
            <>
              {Object.entries(grouped).map(([category, items]) => (
                <div key={category} style={{ marginBottom: '2rem' }}>
                  <h2 style={{ fontSize: '1rem', fontWeight: 600, color: '#111827', marginBottom: '1rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    {CATEGORY_LABELS[category] ?? category} <span style={{ color: '#9ca3af', fontSize: '0.875rem', fontWeight: 400 }}>({items.length})</span>
                  </h2>
                  <div style={{ background: '#fff', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6', overflow: 'hidden' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
                        <tr>
                          <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Code</th>
                          <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Libellé</th>
                          <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Unité</th>
                          <th style={{ padding: '1rem', textAlign: 'right', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Prix HT</th>
                          <th style={{ padding: '1rem', textAlign: 'right', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>TVA</th>
                          <th style={{ padding: '1rem', textAlign: 'right', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Prix TTC</th>
                          {canUpdate && <th style={{ padding: '1rem', textAlign: 'right' }}></th>}
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((price) => {
                          const priceHT = Number(price.price);
                          const vatRate = Number(price.vat_rate);
                          const priceTTC = priceHT * (1 + vatRate / 100);
                          return (
                            <tr key={price.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                              <td style={{ padding: '1rem', fontSize: '0.875rem', color: '#6b7280' }}><code>{price.service_code}</code></td>
                              <td style={{ padding: '1rem' }}>
                                <strong style={{ color: '#111827' }}>{price.label}</strong>
                                {price.description && <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>{price.description}</div>}
                              </td>
                              <td style={{ padding: '1rem', fontSize: '0.875rem', color: '#4b5563' }}>{price.unit}</td>
                              <td style={{ padding: '1rem', textAlign: 'right', fontSize: '0.875rem', color: '#111827' }}>{formatMoney(priceHT)}</td>
                              <td style={{ padding: '1rem', textAlign: 'right', fontSize: '0.875rem', color: '#4b5563' }}>{vatRate.toFixed(2)} %</td>
                              <td style={{ padding: '1rem', textAlign: 'right', fontSize: '0.875rem', color: '#0f766e', fontWeight: 600 }}>{formatMoney(priceTTC)}</td>
                              {canUpdate && (
                                <td style={{ padding: '1rem', textAlign: 'right' }}>
                                  <button onClick={() => handleEditClick(price)} style={{ background: '#f3f4f6', border: 'none', padding: '0.4rem', borderRadius: '6px', cursor: 'pointer', color: '#4b5563' }}>
                                    <Tag size={16} />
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
        </>
      )}
    </div>
  );
}