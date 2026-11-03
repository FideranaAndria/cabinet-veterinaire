import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { http } from '../api/http.js';
import { formatMoney } from '../utils/currency.js';
import { useAuth } from '../auth/AuthContext.jsx';

const STATUS_LABELS = {
  DRAFT: 'Brouillon',
  SENT: 'Envoyée',
  PARTIALLY_PAID: 'Partiel',
  PAID: 'Payée',
  CANCELLED: 'Annulée',
  OVERDUE: 'En retard',
};

export default function InvoicesPage() {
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
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [formData, setFormData] = useState({
    client_id: '',
    animal_id: '',
    issue_date: new Date().toISOString().slice(0, 10),
    due_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    notes: '',
  });
  const [lines, setLines] = useState([{ description: '', quantity: 1, unit_price: 0, vat_rate: 0 }]);

  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [paymentData, setPaymentData] = useState({ amount: '', payment_method: 'CASH', notes: '' });
  const [paymentError, setPaymentError] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);

  const totalEncaisse = invoices.reduce((sum, inv) => sum + Number(inv.paid_amount), 0);
  const totalImpaye = invoices.reduce((sum, inv) => sum + Number(inv.balance_amount), 0);
  const facturesEnRetard = invoices.filter(inv => inv.status === 'OVERDUE' || (inv.status !== 'PAID' && inv.status !== 'CANCELLED' && new Date(inv.due_date) < new Date())).length;

  function loadInvoices() {
    http.get('/invoices', {
      params: { 
        status: filterStatus || undefined, 
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        page: pagination.page, 
        pageSize: pagination.pageSize 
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

  useEffect(() => {
    if (!showModal) return;
    Promise.all([
      http.get('/clients', { params: { pageSize: 100 } }),
      http.get('/invoices/services/prices'),
    ]).then(([clientsRes, servicesRes]) => {
      setClients(clientsRes.data.data || []);
      setServices(servicesRes.data.data || []);
    }).catch(() => setFormError('Impossible de charger les données pour le formulaire.'));
  }, [showModal]);

  useEffect(() => {
    if (!formData.client_id) { setAnimals([]); return; }
    http.get(`/clients/${formData.client_id}`)
      .then(({ data }) => {
        setAnimals(data.data.animals || []);
        setFormData(prev => ({ ...prev, animal_id: '' }));
      })
      .catch(() => setAnimals([]));
  }, [formData.client_id]);

  function handleAddLine() { setLines([...lines, { description: '', quantity: 1, unit_price: 0, vat_rate: 0 }]); }
  function handleRemoveLine(index) { setLines(lines.filter((_, i) => i !== index)); }
  function handleLineChange(index, field, value) {
    const newLines = [...lines];
    newLines[index][field] = value;
    setLines(newLines);
  }
  function handleServiceSelect(index, serviceId) {
    const service = services.find(s => s.id === Number(serviceId));
    if (!service) return;
    const newLines = [...lines];
    newLines[index] = { ...newLines[index], description: service.label, unit_price: Number(service.price), vat_rate: Number(service.vat_rate) };
    setLines(newLines);
  }

  async function handleCreateInvoice(e) {
    e.preventDefault();
    setSaving(true); setFormError('');
    try {
      await http.post('/invoices', {
        ...formData,
        client_id: Number(formData.client_id),
        animal_id: Number(formData.animal_id),
        lines: lines.map(l => ({ ...l, quantity: Number(l.quantity), unit_price: Number(l.unit_price), vat_rate: Number(l.vat_rate) }))
      });
      setShowModal(false);
      setFormData({ ...formData, client_id: '', animal_id: '', notes: '' });
      setLines([{ description: '', quantity: 1, unit_price: 0, vat_rate: 0 }]);
      loadInvoices();
    } catch (err) {
      setFormError(err.response?.data?.message ?? 'Erreur lors de la création de la facture.');
    } finally { setSaving(false); }
  }

  function openPaymentModal(invoice) {
    setSelectedInvoice(invoice);
    setPaymentData({ amount: invoice.balance_amount, payment_method: 'CASH', notes: '' });
    setPaymentError('');
    setShowPaymentModal(true);
  }

  async function handlePaymentSubmit(e) {
    e.preventDefault();
    setSavingPayment(true); setPaymentError('');
    try {
      await http.post(`/invoices/${selectedInvoice.id}/payments`, {
        amount: Number(paymentData.amount),
        payment_method: paymentData.payment_method,
        notes: paymentData.notes || null
      });
      setShowPaymentModal(false);
      loadInvoices();
    } catch (err) {
      setPaymentError(err.response?.data?.message ?? 'Erreur lors de l\'enregistrement du paiement.');
    } finally { setSavingPayment(false); }
  }

  const getBadgeStyle = (status, dueDate) => {
    if (status === 'PAID') return { background: '#dcfce7', color: '#166534' };
    if (status === 'CANCELLED') return { background: '#f3f4f6', color: '#4b5563' };
    if (dueDate && new Date(dueDate) < new Date() && status !== 'PAID') return { background: '#fee2e2', color: '#991b1b' };
    if (status === 'PARTIALLY_PAID') return { background: '#ffedd5', color: '#c2410c' };
    return { background: '#dbeafe', color: '#1e40af' };
  };

  const handlePrint = () => { window.print(); };

  return (
    <section className="print-section">
      <style>
        {`
          @media print {
            body * { visibility: hidden; }
            .print-section, .print-section * { visibility: visible; }
            .print-section { position: absolute; left: 0; top: 0; width: 100%; }
            .no-print { display: none !important; }
            .table-wrap { box-shadow: none !important; border: 1px solid #000; }
            th, td { border-bottom: 1px solid #ccc; padding: 8px !important; }
          }
        `}
      </style>

      <div className="page-heading records-heading no-print" style={{ marginBottom: '1.5rem' }}>
        <div>
          <p className="eyebrow">FINANCES · FACTURATION</p>
          <h1>Gestion des factures</h1>
          <p className="muted">Suivez vos encaissements et relancez vos impayés.</p>
        </div>
        <div style={{ display: 'flex', gap: '1rem' }}>
           <button className="button secondary-button" type="button" onClick={handlePrint}>
             🖨️ Imprimer
           </button>
           {canCreate && (
             <button className="button primary-button" type="button" onClick={() => setShowModal(true)}>
               ＋ Nouvelle facture
             </button>
           )}
        </div>
      </div>

      <div className="no-print" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginBottom: '2rem' }}>
        <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '8px', borderLeft: '4px solid #10b981', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
          <p style={{ margin: 0, fontSize: '0.875rem', color: '#6b7280', fontWeight: 500 }}>Total Encaissé (Page)</p>
          <h2 style={{ margin: '0.5rem 0 0 0', color: '#111827' }}>{formatMoney(totalEncaisse)}</h2>
        </div>
        <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '8px', borderLeft: '4px solid #ef4444', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
          <p style={{ margin: 0, fontSize: '0.875rem', color: '#6b7280', fontWeight: 500 }}>Reste à percevoir</p>
          <h2 style={{ margin: '0.5rem 0 0 0', color: '#111827' }}>{formatMoney(totalImpaye)}</h2>
        </div>
        <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '8px', borderLeft: '4px solid #f59e0b', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
          <p style={{ margin: 0, fontSize: '0.875rem', color: '#6b7280', fontWeight: 500 }}>Factures en retard</p>
          <h2 style={{ margin: '0.5rem 0 0 0', color: '#111827' }}>{facturesEnRetard}</h2>
        </div>
      </div>

      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'flex-start', paddingTop: '2rem', overflowY: 'auto' }}>
          <div style={{ background: '#fff', width: '100%', maxWidth: '900px', borderRadius: '8px', padding: '2rem', margin: '0 1rem 2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ margin: 0 }}>Créer une facture manuelle</h2>
              <button className="icon-button" type="button" onClick={() => setShowModal(false)}>×</button>
            </div>
            <form onSubmit={handleCreateInvoice}>
              <div className="form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                <label>Client
                  <select required value={formData.client_id} onChange={e => setFormData({ ...formData, client_id: e.target.value })}>
                    <option value="">-- Sélectionner --</option>
                    {clients.map(c => <option key={c.id} value={c.id}>{c.first_name} {c.last_name}</option>)}
                  </select>
                </label>
                <label>Animal
                  <select required value={formData.animal_id} onChange={e => setFormData({ ...formData, animal_id: e.target.value })} disabled={!formData.client_id}>
                    <option value="">-- Sélectionner --</option>
                    {animals.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </label>
                <label>Date d'émission<input type="date" required value={formData.issue_date} onChange={e => setFormData({ ...formData, issue_date: e.target.value })} /></label>
                <label>Date d'échéance<input type="date" required value={formData.due_date} onChange={e => setFormData({ ...formData, due_date: e.target.value })} /></label>
              </div>
              <h3 style={{ fontSize: '1rem', marginBottom: '0.5rem' }}>Lignes de facturation</h3>
              <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '1rem' }}>
                <thead style={{ background: '#f9fafb' }}>
                  <tr>
                    <th style={{ padding: '0.5rem', textAlign: 'left', width: '30%' }}>Tarif</th>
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
                        <select onChange={e => handleServiceSelect(index, e.target.value)} style={{ width: '100%' }}>
                          <option value="">-- Libre --</option>
                          {services.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                        </select>
                      </td>
                      <td style={{ padding: '0.5rem' }}><input required style={{ width: '100%' }} value={line.description} onChange={e => handleLineChange(index, 'description', e.target.value)} /></td>
                      <td style={{ padding: '0.5rem' }}><input type="number" min="1" required style={{ width: '100%' }} value={line.quantity} onChange={e => handleLineChange(index, 'quantity', e.target.value)} /></td>
                      <td style={{ padding: '0.5rem' }}><input type="number" step="1" min="0" required style={{ width: '100%' }} value={line.unit_price} onChange={e => handleLineChange(index, 'unit_price', e.target.value)} /></td>
                      <td style={{ padding: '0.5rem' }}><input type="number" step="0.01" min="0" required style={{ width: '100%' }} value={line.vat_rate} onChange={e => handleLineChange(index, 'vat_rate', e.target.value)} /></td>
                      <td style={{ padding: '0.5rem', textAlign: 'center' }}>
                        {lines.length > 1 && <button type="button" onClick={() => handleRemoveLine(index)} style={{ color: '#ef4444', background: 'none', border: 'none', cursor: 'pointer' }}>✕</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button type="button" className="button secondary-button" onClick={handleAddLine} style={{ marginBottom: '1.5rem' }}>+ Ajouter une ligne</button>
              <div className="form-grid">
                <label className="field-wide">Notes<textarea rows={2} value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })} /></label>
              </div>
              {formError && <p className="form-error" role="alert">{formError}</p>}
              <div className="form-actions" style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
                <button className="button secondary-button" type="button" onClick={() => setShowModal(false)}>Annuler</button>
                <button className="button primary-button" type="submit" disabled={saving}>{saving ? 'Création…' : 'Créer la facture'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showPaymentModal && selectedInvoice && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <div style={{ background: '#fff', width: '100%', maxWidth: '500px', borderRadius: '8px', padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2 style={{ margin: 0 }}>Enregistrer un paiement</h2>
              <button className="icon-button" type="button" onClick={() => setShowPaymentModal(false)}>×</button>
            </div>
            <p className="muted" style={{ marginBottom: '1.5rem' }}>Facture {selectedInvoice.invoice_number} - Reste à payer : <strong>{formatMoney(selectedInvoice.balance_amount)}</strong></p>
            <form onSubmit={handlePaymentSubmit}>
              <div className="form-grid" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <label>Montant (Ar)
                  <input type="number" required min="1" max={selectedInvoice.balance_amount} value={paymentData.amount} onChange={e => setPaymentData({ ...paymentData, amount: e.target.value })} />
                </label>
                <label>Méthode de paiement
                  <select value={paymentData.payment_method} onChange={e => setPaymentData({ ...paymentData, payment_method: e.target.value })}>
                    <option value="CASH">Espèces (CASH)</option>
                    <option value="CARD">Carte bancaire (CARD)</option>
                    <option value="BANK_TRANSFER">Virement (BANK_TRANSFER)</option>
                    <option value="CHEQUE">Chèque (CHEQUE)</option>
                  </select>
                </label>
                <label>Notes (optionnel)
                  <input type="text" value={paymentData.notes} onChange={e => setPaymentData({ ...paymentData, notes: e.target.value })} />
                </label>
              </div>
              {paymentError && <p className="form-error" role="alert" style={{ marginTop: '1rem' }}>{paymentError}</p>}
              <div className="form-actions" style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
                <button className="button secondary-button" type="button" onClick={() => setShowPaymentModal(false)}>Annuler</button>
                <button className="button primary-button" type="submit" disabled={savingPayment}>{savingPayment ? 'Enregistrement…' : 'Valider le paiement'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', gap: '1rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <button onClick={() => setFilterStatus('')} className={`button ${filterStatus === '' ? 'primary-button' : 'secondary-button'}`} style={{ padding: '0.5rem 1rem', fontSize: '0.875rem' }}>Toutes</button>
          <button onClick={() => setFilterStatus('SENT')} className={`button ${filterStatus === 'SENT' ? 'primary-button' : 'secondary-button'}`} style={{ padding: '0.5rem 1rem', fontSize: '0.875rem' }}>À encaisser</button>
          <button onClick={() => setFilterStatus('PARTIALLY_PAID')} className={`button ${filterStatus === 'PARTIALLY_PAID' ? 'primary-button' : 'secondary-button'}`} style={{ padding: '0.5rem 1rem', fontSize: '0.875rem' }}>Partielles</button>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginLeft: '1rem', background: '#fff', padding: '0.25rem 0.5rem', borderRadius: '4px', border: '1px solid #d1d5db' }}>
            <span style={{ fontSize: '0.875rem', color: '#6b7280' }}>Du</span>
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} style={{ border: 'none', outline: 'none', fontSize: '0.875rem' }} />
            <span style={{ fontSize: '0.875rem', color: '#6b7280' }}>au</span>
            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} style={{ border: 'none', outline: 'none', fontSize: '0.875rem' }} />
            {(startDate || endDate) && (
              <button onClick={() => { setStartDate(''); setEndDate(''); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444', fontSize: '0.75rem' }}>✕</button>
            )}
          </div>
        </div>
        <span className="result-count">{pagination.total} facture{pagination.total === 1 ? '' : 's'}</span>
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="table-wrap" style={{ background: '#fff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', overflow: 'hidden' }}>
        <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
            <tr>
              <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.875rem', color: '#6b7280' }}>N° Facture</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.875rem', color: '#6b7280' }}>Date</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.875rem', color: '#6b7280' }}>Client</th>
              <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.875rem', color: '#6b7280' }}>Statut</th>
              <th style={{ padding: '1rem', textAlign: 'right', fontSize: '0.875rem', color: '#6b7280' }}>Total</th>
              <th style={{ padding: '1rem', textAlign: 'right', fontSize: '0.875rem', color: '#6b7280' }}>Reste</th>
              <th className="no-print" style={{ padding: '1rem' }}></th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((invoice) => (
              <tr key={invoice.id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                <td style={{ padding: '1rem' }}>
                  <Link className="primary-cell no-print" to={`/invoices/${invoice.id}`} style={{ fontWeight: 600, color: '#0f766e' }}>{invoice.invoice_number}</Link>
                  <span className="print-only" style={{ display: 'none' }}>{invoice.invoice_number}</span>
                </td>
                <td style={{ padding: '1rem', fontSize: '0.875rem', color: '#4b5563' }}>
                  {new Date(invoice.issue_date).toLocaleDateString('fr-FR')}
                </td>
                <td style={{ padding: '1rem' }}>
                  <div style={{ fontWeight: 500 }}>{invoice.client_first_name} {invoice.client_last_name}</div>
                  <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>{invoice.animal_name || '—'}</div>
                </td>
                <td style={{ padding: '1rem' }}>
                  <span style={{ padding: '0.25rem 0.75rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 600, ...getBadgeStyle(invoice.status, invoice.due_date) }}>
                    {STATUS_LABELS[invoice.status] || invoice.status}
                  </span>
                </td>
                <td style={{ padding: '1rem', textAlign: 'right', fontSize: '0.875rem' }}>{formatMoney(invoice.total_amount)}</td>
                <td style={{ padding: '1rem', textAlign: 'right' }}>
                  <span style={{ fontWeight: 700, color: Number(invoice.balance_amount) > 0 ? '#dc2626' : '#16a34a' }}>{formatMoney(invoice.balance_amount)}</span>
                </td>
                <td className="no-print" style={{ padding: '1rem', textAlign: 'right', display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                  {canPay && Number(invoice.balance_amount) > 0 && invoice.status !== 'CANCELLED' && (
                    <button className="text-button" onClick={() => openPaymentModal(invoice)} style={{ fontSize: '0.875rem', color: '#0f766e', fontWeight: 600 }}>+ Paiement</button>
                  )}
                  <Link className="text-button" to={`/invoices/${invoice.id}`} style={{ fontSize: '0.875rem' }}>Ouvrir</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {invoices.length === 0 && !error && (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#6b7280' }}>Aucune facture trouvée.</div>
        )}
      </div>

      <div className="pagination no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem' }}>
        <span style={{ fontSize: '0.875rem', color: '#6b7280' }}>Page {pagination.page} sur {Math.max(pagination.totalPages, 1)}</span>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="button secondary-button" type="button" disabled={pagination.page <= 1} onClick={() => setPagination((current) => ({ ...current, page: current.page - 1 }))}>Précédent</button>
          <button className="button secondary-button" type="button" disabled={pagination.page >= pagination.totalPages} onClick={() => setPagination((current) => ({ ...current, page: current.page + 1 }))}>Suivant</button>
        </div>
      </div>
    </section>
  );
}