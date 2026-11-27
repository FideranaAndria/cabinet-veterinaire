import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { http } from '../api/http.js';
import { formatMoney } from '../utils/currency.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { Plus, Search } from 'lucide-react';

const STATUS_LABELS = {
  DRAFT: 'Brouillon',
  SENT: 'Envoyée',
  PARTIALLY_PAID: 'Partiel',
  PAID: 'Payée',
  CANCELLED: 'Annulée',
  OVERDUE: 'En retard',
};

export default function InvoicesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('invoices.create');
  const canPay = hasPermission('invoices.payments.create');

  const [invoices, setInvoices] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20, total: 0, totalPages: 0 });
  const [filterStatus, setFilterStatus] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [error, setError] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [clients, setClients] = useState([]);
  const [animals, setAnimals] = useState([]);
  const [services, setServices] = useState([]);
  const [products, setProducts] = useState([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [clientSearch, setClientSearch] = useState('');

  const [formData, setFormData] = useState({
    client_id: '',
    animal_id: '',
    issue_date: new Date().toISOString().slice(0, 10),
    due_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    notes: '',
  });
  const [lines, setLines] = useState([{ product_id: null, description: '', quantity: 1, unit_price: 0, vat_rate: 0 }]);

  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [paymentData, setPaymentData] = useState({ amount: '', payment_method: 'CASH', notes: '' });
  const [paymentError, setPaymentError] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);

  const activeInvoices = invoices.filter((inv) => inv.status !== 'CANCELLED');
  const totalEncaisse = activeInvoices.reduce((sum, inv) => sum + Number(inv.paid_amount), 0);
  const totalImpaye = activeInvoices.reduce((sum, inv) => sum + Number(inv.balance_amount), 0);
  const facturesEnRetard = invoices.filter(
    (inv) =>
      inv.status === 'OVERDUE' ||
      (inv.status !== 'PAID' && inv.status !== 'CANCELLED' && inv.due_date && new Date(inv.due_date) < new Date()),
  ).length;

  const filteredClients = clients.filter((c) =>
    `${c.first_name} ${c.last_name}`.toLowerCase().includes(clientSearch.toLowerCase()),
  );

  function loadInvoices() {
    http
      .get('/invoices', {
        params: {
          status: filterStatus || undefined,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
          page: pagination.page,
          pageSize: pagination.pageSize,
        },
      })
      .then(({ data }) => {
        setInvoices(data.data);
        setPagination(data.pagination);
        setError('');
      })
      .catch((requestError) => {
        setError(requestError.response?.data?.message ?? 'Impossible de charger les factures.');
      });
  }

  useEffect(() => {
    loadInvoices();
  }, [filterStatus, startDate, endDate, pagination.page, pagination.pageSize]);

  // --- 1er passage : Détecter l'action create et ouvrir la modale
  useEffect(() => {
    if (!canCreate || searchParams.get('action') !== 'create') return;
    
    setShowModal(true);
    
    const clientId = searchParams.get('client_id');
    const animalId = searchParams.get('animal_id');
    if (clientId && animalId) setFormData((prev) => ({ ...prev, client_id: clientId, animal_id: animalId }));

    const prefillDesc = searchParams.get('prefill_desc');
    const prefillQty = searchParams.get('prefill_qty');
    const prefillProductId = Number(searchParams.get('prefill_product_id'));

    if (prefillDesc) {
      const qty = prefillQty && !isNaN(Number(prefillQty)) && Number(prefillQty) > 0 
        ? Number(prefillQty) 
        : 1;
      
      setLines([{
        product_id: Number.isInteger(prefillProductId) && prefillProductId > 0 ? prefillProductId : null,
        description: prefillDesc,
        quantity: qty,
        unit_price: 0,
        vat_rate: 0
      }]);
    }

    // Nettoyage de l'URL
    const next = new URLSearchParams(searchParams);
    next.delete('action');
    next.delete('client_id');
    next.delete('animal_id');
    next.delete('prefill_desc');
    next.delete('prefill_qty');
    next.delete('prefill_product_id');
    setSearchParams(next, { replace: true });
  }, [canCreate, searchParams, setSearchParams]);

  useEffect(() => {
    if (!products.length) return;
    setLines((currentLines) => {
      let changed = false;
      const nextLines = currentLines.map((line) => {
        if (line.product_id == null || Number(line.unit_price) !== 0) return line;
        const product = products.find((item) => Number(item.id) === Number(line.product_id));
        if (!product) return line;
        changed = true;
        return { ...line, unit_price: Number(product.sale_price) };
      });
      return changed ? nextLines : currentLines;
    });
  }, [products]);

  useEffect(() => {
    if (!formData.client_id || !clients.length) return;
    const client = clients.find((c) => c.id === Number(formData.client_id));
    if (client && !clientSearch) setClientSearch(`${client.first_name} ${client.last_name}`);
  }, [formData.client_id, clients, clientSearch]);

  useEffect(() => {
    if (!showModal) return;
    Promise.all([
      http.get('/clients', { params: { pageSize: 100 } }),
      http.get('/invoices/services/prices'),
      http.get('/products', { params: { pageSize: 100, status: 'active' } }),
    ])
      .then(([clientsRes, servicesRes, productsRes]) => {
        setClients(clientsRes.data.data || []);
        setServices(servicesRes.data.data || []);
        setProducts(productsRes.data.data || []);
      })
      .catch(() => setFormError('Impossible de charger les données pour le formulaire.'));
  }, [showModal]);

  useEffect(() => {
    if (!formData.client_id) {
      setAnimals([]);
      return;
    }
    http
      .get(`/clients/${formData.client_id}`)
      .then(({ data }) => {
        const list = data.data.animals || [];
        setAnimals(list);
        if (list.length > 0 && !formData.animal_id) setFormData((prev) => ({ ...prev, animal_id: list[0].id }));
      })
      .catch(() => setAnimals([]));
  }, [formData.client_id]);

  function handleAddLine() {
    setLines([...lines, { product_id: null, description: '', quantity: 1, unit_price: 0, vat_rate: 0 }]);
  }
  function handleRemoveLine(index) {
    setLines(lines.filter((_, i) => i !== index));
  }
  function handleLineChange(index, field, value) {
    const next = [...lines];
    next[index][field] = value;
    setLines(next);
  }
  function handleItemSelect(index, itemValue) {
    if (!itemValue) return;
    const isProduct = itemValue.startsWith('prod-');
    const id = Number(itemValue.replace('prod-', '').replace('serv-', ''));
    const next = [...lines];
    if (isProduct) {
      const product = products.find((item) => Number(item.id) === id);
      if (product) next[index] = { ...next[index], product_id: product.id, description: product.name, unit_price: Number(product.sale_price), vat_rate: 0 };
    } else {
      const service = services.find((s) => s.id === id);
      if (service) next[index] = { ...next[index], product_id: null, description: service.label, unit_price: Number(service.price), vat_rate: Number(service.vat_rate) };
    }
    setLines(next);
  }

  async function handleCreateInvoice(e) {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      await http.post('/invoices', {
        ...formData,
        client_id: Number(formData.client_id),
        animal_id: Number(formData.animal_id),
        lines: lines.map((line) => ({
          ...line,
          product_id: line.product_id == null ? null : Number(line.product_id),
          quantity: Number(line.quantity),
          unit_price: Number(line.unit_price),
          vat_rate: Number(line.vat_rate),
        })),
      });
      setShowModal(false);
      setFormData({ ...formData, client_id: '', animal_id: '', notes: '' });
      setLines([{ product_id: null, description: '', quantity: 1, unit_price: 0, vat_rate: 0 }]);
      setClientSearch('');
      loadInvoices();
    } catch (err) {
      setFormError(err.response?.data?.message ?? 'Erreur lors de la création de la facture.');
    } finally {
      setSaving(false);
    }
  }

  function openPaymentModal(invoice) {
    setSelectedInvoice(invoice);
    setPaymentData({ amount: invoice.balance_amount, payment_method: 'CASH', notes: '' });
    setPaymentError('');
    setShowPaymentModal(true);
  }

  async function handlePaymentSubmit(e) {
    e.preventDefault();
    setSavingPayment(true);
    setPaymentError('');
    try {
      await http.post(`/invoices/${selectedInvoice.id}/payments`, {
        amount: Number(paymentData.amount),
        payment_method: paymentData.payment_method,
        notes: paymentData.notes || null,
      });
      setShowPaymentModal(false);
      loadInvoices();
    } catch (err) {
      setPaymentError(err.response?.data?.message ?? "Erreur lors de l'enregistrement du paiement.");
    } finally {
      setSavingPayment(false);
    }
  }

  const getBadgeStyle = (status, dueDate) => {
    if (status === 'PAID') return { background: '#dcfce7', color: '#166534' };
    if (status === 'CANCELLED') return { background: '#f3f4f6', color: '#4b5563' };
    if (dueDate && new Date(dueDate) < new Date() && status !== 'PAID') return { background: '#fee2e2', color: '#991b1b' };
    if (status === 'PARTIALLY_PAID') return { background: '#ffedd5', color: '#c2410c' };
    return { background: '#dbeafe', color: '#1e40af' };
  };
  const getStatusLabel = (invoice) => {
    if (invoice.status === 'CANCELLED') return 'Annulée';
    if (invoice.status === 'PAID') return 'Payée';
    if (invoice.due_date && new Date(invoice.due_date) < new Date() && invoice.status !== 'PAID') return 'En retard';
    return STATUS_LABELS[invoice.status] || invoice.status;
  };

  return (
    <div style={{ background: '#f9fafb', minHeight: '100vh', padding: '2rem' }}>
      {/* HEADER */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700, color: '#111827' }}>Gestion des factures</h1>
          <p style={{ margin: 0, color: '#6b7280', fontSize: '0.875rem' }}>Suivez vos encaissements et relancez vos impayés.</p>
        </div>
        {canCreate && (
          <button onClick={() => setShowModal(true)} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#0f766e', color: 'white', border: 'none', padding: '0.6rem 1.2rem', borderRadius: '8px', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer' }}>
            <Plus size={18} /> Nouvelle facture
          </button>
        )}
      </div>

      {/* STATS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.5rem', marginBottom: '2rem' }}>
        {[
          { label: 'Total Encaissé', value: formatMoney(totalEncaisse), color: '#10b981', valueColor: '#111827' },
          { label: 'Reste à percevoir', value: formatMoney(totalImpaye), color: '#ef4444', valueColor: '#111827' },
          { label: 'Factures en retard', value: facturesEnRetard, color: '#f59e0b', valueColor: '#dc2626' },
        ].map((s) => (
          <div key={s.label} style={{ background: '#fff', padding: '1.5rem', borderRadius: '16px', borderLeft: `4px solid ${s.color}`, boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6' }}>
            <p style={{ margin: 0, fontSize: '0.875rem', color: '#6b7280', fontWeight: 500 }}>{s.label}</p>
            <h2 style={{ margin: '0.5rem 0 0 0', color: s.valueColor, fontSize: '2rem', fontWeight: 700 }}>{s.value}</h2>
          </div>
        ))}
      </div>

      {/* FILTRES */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', marginBottom: '1.5rem' }}>
        {[
          { key: '', label: 'Toutes' },
          { key: 'SENT', label: 'À encaisser' },
          { key: 'PARTIALLY_PAID', label: 'Partielles' },
        ].map((f) => (
          <button
            key={f.key}
            onClick={() => setFilterStatus(f.key)}
            style={{
              padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #e5e7eb',
              background: filterStatus === f.key ? '#0f766e' : 'white',
              color: filterStatus === f.key ? 'white' : '#4b5563',
              fontWeight: 500, cursor: 'pointer',
            }}
          >
            {f.label}
          </button>
        ))}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginLeft: 'auto', background: '#fff', padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
          <span style={{ fontSize: '0.875rem', color: '#6b7280' }}>Du</span>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} style={{ border: 'none', outline: 'none', fontSize: '0.875rem' }} />
          <span style={{ fontSize: '0.875rem', color: '#6b7280' }}>au</span>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} style={{ border: 'none', outline: 'none', fontSize: '0.875rem' }} />
        </div>
      </div>

      {error && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginBottom: '1rem' }}>{error}</p>}

      {/* TABLEAU */}
      <div style={{ background: '#fff', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
            <tr>
              <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>N° Facture</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Date</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Client</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Statut</th>
              <th style={{ padding: '1rem', textAlign: 'right', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Total</th>
              <th style={{ padding: '1rem', textAlign: 'right', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Reste</th>
              <th style={{ padding: '1rem' }}></th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((invoice) => (
              <tr key={invoice.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                <td style={{ padding: '1rem' }}>
                  <Link to={`/invoices/${invoice.id}`} style={{ fontWeight: 600, color: '#0f766e', textDecoration: 'none' }}>{invoice.invoice_number}</Link>
                </td>
                <td style={{ padding: '1rem', fontSize: '0.875rem', color: '#4b5563' }}>{new Date(invoice.issue_date).toLocaleDateString('fr-FR')}</td>
                <td style={{ padding: '1rem' }}>
                  <div style={{ fontWeight: 500, color: '#111827' }}>{invoice.client_first_name} {invoice.client_last_name}</div>
                  <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>{invoice.animal_name || '—'}</div>
                </td>
                <td style={{ padding: '1rem' }}>
                  <span style={{ padding: '0.25rem 0.75rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 600, ...getBadgeStyle(invoice.status, invoice.due_date) }}>{getStatusLabel(invoice)}</span>
                </td>
                <td style={{ padding: '1rem', textAlign: 'right', fontSize: '0.875rem', color: '#111827' }}>{formatMoney(invoice.total_amount)}</td>
                <td style={{ padding: '1rem', textAlign: 'right', fontSize: '0.875rem', fontWeight: 600, color: Number(invoice.balance_amount) > 0 ? '#dc2626' : '#16a34a' }}>{formatMoney(invoice.balance_amount)}</td>
                <td style={{ padding: '1rem', textAlign: 'right' }}>
                  <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                    {canPay && Number(invoice.balance_amount) > 0 && invoice.status !== 'CANCELLED' && (
                      <button onClick={() => openPaymentModal(invoice)} style={{ padding: '0.4rem 0.8rem', borderRadius: '6px', background: '#f0fdfa', color: '#0f766e', border: 'none', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}>+ Paiement</button>
                    )}
                    <Link to={`/invoices/${invoice.id}`} style={{ padding: '0.4rem 0.8rem', borderRadius: '6px', background: '#f3f4f6', color: '#4b5563', textDecoration: 'none', fontSize: '0.75rem', fontWeight: 500 }}>Ouvrir</Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {invoices.length === 0 && !error && <div style={{ padding: '3rem', textAlign: 'center', color: '#6b7280' }}>Aucune facture trouvée.</div>}
      </div>

      {/* PAGINATION */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem' }}>
        <span style={{ fontSize: '0.875rem', color: '#6b7280' }}>Page {pagination.page} sur {Math.max(pagination.totalPages, 1)}</span>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button onClick={() => setPagination((p) => ({ ...p, page: p.page - 1 }))} disabled={pagination.page <= 1} style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #e5e7eb', background: 'white', cursor: pagination.page <= 1 ? 'not-allowed' : 'pointer', color: pagination.page <= 1 ? '#d1d5db' : '#4b5563', fontWeight: 500 }}>Précédent</button>
          <button onClick={() => setPagination((p) => ({ ...p, page: p.page + 1 }))} disabled={pagination.page >= pagination.totalPages} style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #e5e7eb', background: 'white', cursor: pagination.page >= pagination.totalPages ? 'not-allowed' : 'pointer', color: pagination.page >= pagination.totalPages ? '#d1d5db' : '#4b5563', fontWeight: 500 }}>Suivant</button>
        </div>
      </div>

      {/* MODAL CRÉATION */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'flex-start', paddingTop: '2rem', overflowY: 'auto' }}>
          <div style={{ background: '#fff', width: '100%', maxWidth: '900px', borderRadius: '16px', padding: '2rem', margin: '0 1rem 2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>Créer une facture manuelle</h2>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: '#6b7280' }}>×</button>
            </div>
            <form onSubmit={handleCreateInvoice}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                <label style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                  Client
                  <input
                    type="text"
                    placeholder="Rechercher un client..."
                    value={clientSearch}
                    onChange={(e) => {
                      setClientSearch(e.target.value);
                      setFormData({ ...formData, client_id: '', animal_id: '' });
                    }}
                    style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}
                  />
                  {clientSearch && !formData.client_id && (
                    <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px', zIndex: 10, maxHeight: '200px', overflowY: 'auto', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
                      {filteredClients.length > 0 ? (
                        filteredClients.map((c) => (
                          <div
                            key={c.id}
                            onClick={() => {
                              setFormData({ ...formData, client_id: c.id, animal_id: '' });
                              setClientSearch(`${c.first_name} ${c.last_name}`);
                            }}
                            style={{ padding: '0.6rem', cursor: 'pointer', borderBottom: '1px solid #f3f4f6' }}
                            onMouseEnter={(e) => (e.currentTarget.style.background = '#f0fdfa')}
                            onMouseLeave={(e) => (e.currentTarget.style.background = '#fff')}
                          >
                            <div style={{ fontWeight: 500 }}>{c.first_name} {c.last_name}</div>
                            <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>{c.phone || c.email || '—'}</div>
                          </div>
                        ))
                      ) : (
                        <div style={{ padding: '0.6rem', color: '#6b7280', fontSize: '0.875rem' }}>Aucun client trouvé</div>
                      )}
                    </div>
                  )}
                  <select required value={formData.client_id} onChange={(e) => setFormData({ ...formData, client_id: e.target.value })} style={{ display: 'none' }}>
                    <option value="">-- Sélectionner --</option>
                    {clients.map((c) => <option key={c.id} value={c.id}>{c.first_name} {c.last_name}</option>)}
                  </select>
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                  Animal
                  <select required value={formData.animal_id} onChange={(e) => setFormData({ ...formData, animal_id: e.target.value })} disabled={!formData.client_id} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}>
                    <option value="">-- Sélectionner --</option>
                    {animals.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.species})</option>)}
                  </select>
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                  Date d'émission
                  <input type="date" required value={formData.issue_date} onChange={(e) => setFormData({ ...formData, issue_date: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                  Date d'échéance
                  <input type="date" required value={formData.due_date} onChange={(e) => setFormData({ ...formData, due_date: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
                </label>
              </div>

              <h3 style={{ fontSize: '1rem', marginBottom: '0.5rem', color: '#111827' }}>Lignes de facturation</h3>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead style={{ background: '#f9fafb' }}>
                  <tr>
                    <th style={{ padding: '0.5rem', textAlign: 'left', width: '30%' }}>Sélection</th>
                    <th style={{ padding: '0.5rem', textAlign: 'left' }}>Description</th>
                    <th style={{ padding: '0.5rem', width: '80px' }}>Qté</th>
                    <th style={{ padding: '0.5rem', width: '100px' }}>Prix U.</th>
                    <th style={{ padding: '0.5rem', width: '80px' }}>TVA %</th>
                    <th style={{ padding: '0.5rem', width: '50px' }}></th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line, index) => (
                    <tr key={index} style={{ borderBottom: '1px solid #e5e7eb' }}>
                      <td style={{ padding: '0.5rem' }}>
                        <select 
                          onChange={(e) => handleItemSelect(index, e.target.value)} 
                          value={
                            line.product_id != null
                              ? `prod-${line.product_id}`
                              : (services.find((service) => service.label === line.description) ? `serv-${services.find((service) => service.label === line.description).id}` : '')
                          }
                          style={{ width: '100%', padding: '0.4rem', borderRadius: '4px', border: '1px solid #d1d5db' }}
                        >
                          <option value="">-- Choisir --</option>
                          <optgroup label="Actes (Tarifs)">
                            {services.map((s) => <option key={`serv-${s.id}`} value={`serv-${s.id}`}>{s.label}</option>)}
                          </optgroup>
                          <optgroup label="Produits (Stock)">
                            {products.map((p) => <option key={`prod-${p.id}`} value={`prod-${p.id}`}>{p.name} · {p.sku} (Stock: {p.stock_quantity})</option>)}
                          </optgroup>
                        </select>
                      </td>
                      <td style={{ padding: '0.5rem' }}><input required style={{ width: '100%', padding: '0.4rem', borderRadius: '4px', border: '1px solid #d1d5db' }} value={line.description} onChange={(e) => handleLineChange(index, 'description', e.target.value)} /></td>
                      <td style={{ padding: '0.5rem' }}><input type="number" min="1" required style={{ width: '100%', padding: '0.4rem', borderRadius: '4px', border: '1px solid #d1d5db' }} value={line.quantity} onChange={(e) => handleLineChange(index, 'quantity', e.target.value)} /></td>
                      <td style={{ padding: '0.5rem' }}><input type="number" step="1" min="0" required style={{ width: '100%', padding: '0.4rem', borderRadius: '4px', border: '1px solid #d1d5db' }} value={line.unit_price} onChange={(e) => handleLineChange(index, 'unit_price', e.target.value)} /></td>
                      <td style={{ padding: '0.5rem' }}><input type="number" step="0.01" min="0" required style={{ width: '100%', padding: '0.4rem', borderRadius: '4px', border: '1px solid #d1d5db' }} value={line.vat_rate} onChange={(e) => handleLineChange(index, 'vat_rate', e.target.value)} /></td>
                      <td style={{ padding: '0.5rem', textAlign: 'center' }}>
                        {lines.length > 1 && <button type="button" onClick={() => handleRemoveLine(index)} style={{ color: '#ef4444', background: 'none', border: 'none', cursor: 'pointer', fontSize: '1rem' }}>✕</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button type="button" onClick={handleAddLine} style={{ marginTop: '1rem', padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #e5e7eb', background: 'white', color: '#4b5563', cursor: 'pointer', fontWeight: 500 }}>+ Ajouter une ligne</button>
              <div style={{ marginTop: '1.5rem' }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                  Notes
                  <textarea rows={2} value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
                </label>
              </div>
              {formError && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '1rem' }}>{formError}</p>}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '2rem' }}>
                <button type="button" onClick={() => setShowModal(false)} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#4b5563', cursor: 'pointer', fontWeight: 500 }}>Annuler</button>
                <button type="submit" disabled={saving} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: 'none', background: '#0f766e', color: 'white', cursor: 'pointer', fontWeight: 600 }}>{saving ? 'Création…' : 'Créer la facture'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PAIEMENT */}
      {showPaymentModal && selectedInvoice && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <div style={{ background: '#fff', width: '100%', maxWidth: '500px', borderRadius: '16px', padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>Enregistrer un paiement</h2>
              <button onClick={() => setShowPaymentModal(false)} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: '#6b7280' }}>×</button>
            </div>
            <p style={{ color: '#6b7280', marginBottom: '1.5rem', fontSize: '0.875rem' }}>Facture {selectedInvoice.invoice_number} - Reste à payer : <strong>{formatMoney(selectedInvoice.balance_amount)}</strong></p>
            <form onSubmit={handlePaymentSubmit}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                  Montant (Ar)
                  <input type="number" required min="1" max={selectedInvoice.balance_amount} value={paymentData.amount} onChange={(e) => setPaymentData({ ...paymentData, amount: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                  Méthode de paiement
                  <select value={paymentData.payment_method} onChange={(e) => setPaymentData({ ...paymentData, payment_method: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}>
                    <option value="CASH">Espèces (CASH)</option>
                    <option value="CARD">Carte bancaire (CARD)</option>
                    <option value="BANK_TRANSFER">Virement (BANK_TRANSFER)</option>
                    <option value="CHEQUE">Chèque (CHEQUE)</option>
                  </select>
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                  Notes (optionnel)
                  <input type="text" value={paymentData.notes} onChange={(e) => setPaymentData({ ...paymentData, notes: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
                </label>
              </div>
              {paymentError && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '1rem' }}>{paymentError}</p>}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '2rem' }}>
                <button type="button" onClick={() => setShowPaymentModal(false)} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#4b5563', cursor: 'pointer', fontWeight: 500 }}>Annuler</button>
                <button type="submit" disabled={savingPayment} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: 'none', background: '#0f766e', color: 'white', cursor: 'pointer', fontWeight: 600 }}>{savingPayment ? 'Enregistrement…' : 'Valider le paiement'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}