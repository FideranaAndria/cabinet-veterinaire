import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { http } from '../api/http.js';
import { formatMoney } from '../utils/currency.js';
import { Printer, ArrowLeft, Plus } from 'lucide-react';

const STATUS_LABELS = {
  DRAFT: 'Brouillon', SENT: 'Envoyée', PARTIALLY_PAID: 'Partiellement payée',
  PAID: 'Payée', CANCELLED: 'Annulée', OVERDUE: 'En retard',
};

const PAYMENT_METHODS = {
  CASH: 'Espèces', CARD: 'Carte', BANK_TRANSFER: 'Virement', CHEQUE: 'Chèque',
};

export default function InvoiceDetailPage() {
  const { id } = useParams();
  const [invoice, setInvoice] = useState(null);
  const [error, setError] = useState('');
  const [paymentForm, setPaymentForm] = useState({ amount: '', payment_method: 'CASH', notes: '' });
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  async function loadInvoice() {
    try {
      const { data } = await http.get(`/invoices/${id}`);
      setInvoice(data.data);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message ?? 'Impossible de charger la facture.');
    }
  }

  useEffect(() => { loadInvoice(); }, [id]);

  async function submitPayment(event) {
    event.preventDefault();
    setSaving(true); setError('');
    try {
      await http.post(`/invoices/${id}/payments`, {
        amount: Number(paymentForm.amount),
        payment_method: paymentForm.payment_method,
        notes: paymentForm.notes || null,
      });
      setPaymentOpen(false);
      setPaymentForm({ amount: '', payment_method: 'CASH', notes: '' });
      await loadInvoice();
    } catch (requestError) {
      setError(requestError.response?.data?.message ?? 'Impossible d’enregistrer le paiement.');
    } finally { setSaving(false); }
  }

  async function cancelInvoice() {
    if (!window.confirm('Annuler cette facture ? Cette action est irréversible.')) return;
    try {
      await http.post(`/invoices/${id}/cancel`);
      await loadInvoice();
    } catch (requestError) {
      setError(requestError.response?.data?.message ?? 'Annulation impossible.');
    }
  }

  const handlePrint = () => { window.print(); };

  if (error && !invoice) return <p style={{ color: '#dc2626' }}>{error}</p>;
  if (!invoice) return <p style={{ color: '#6b7280' }}>Chargement…</p>;

  const remaining = Number(invoice.balance_amount);

  return (
    <div className="print-section" style={{ background: '#f9fafb', minHeight: '100vh', padding: '2rem' }}>
      <style>{`
        @media print {
          @page { margin: 0.5cm; size: A4 portrait; }
          body * { visibility: hidden; }
          .print-section, .print-section * { visibility: visible; }
          .print-section { position: absolute; left: 0; top: 0; width: 100%; padding: 0 !important; margin: 0 !important; }
          .no-print { display: none !important; }
          .detail-grid { display: block !important; }
          .detail-section { border: none !important; padding: 0 !important; margin-bottom: 1rem !important; }
          .table-wrap { box-shadow: none !important; border: 1px solid #000; margin-top: 1rem; page-break-inside: avoid; }
          th, td { border-bottom: 1px solid #ccc; padding: 4px !important; font-size: 12px; }
          .payment-history-table { border: 1px solid #000 !important; margin-top: 1rem !important; page-break-inside: avoid; }
          .payment-history-table th, .payment-history-table td { border-bottom: 1px solid #ccc !important; padding: 4px !important; font-size: 11px !important; }
          .totals-block { page-break-inside: avoid; margin-top: 1rem !important; border: 1px solid #000 !important; background: transparent !important; }
          .totals-block * { color: #000 !important; }
          .invoice-header-print { display: flex !important; justify-content: space-between; align-items: flex-end; margin-bottom: 1.5rem !important; border-bottom: 2px solid #000; padding-bottom: 1rem; }
          .invoice-header-print .brand-print img { width: 220px !important; max-width: 100% !important; height: auto !important; display: block !important; }
          .invoice-header-print .invoice-title-print h2 { margin: 0; font-size: 2rem; color: #000; text-transform: uppercase; }
        }
      `}</style>

      {/* EN-TÊTE IMPRESSION */}
      <div className="invoice-header-print" style={{ display: 'none' }}>
        <div className="brand-print" style={{ display: 'flex', alignItems: 'center' }}>
          <div style={{ height: '165px', overflow: 'hidden', display: 'flex', alignItems: 'flex-start' }}>
            <img src="/logo.svg" alt="Logo" style={{ width: '280px', height: 'auto', display: 'block', marginTop: '-5px' }} />
          </div>
        </div>
        <div className="invoice-title-print" style={{ textAlign: 'right' }}>
          <h2 style={{ fontSize: '2.5rem', margin: 0, color: '#000' }}>FACTURE</h2>
          <p style={{ margin: '0.5rem 0 0 0', fontSize: '1.1rem', fontWeight: 'bold' }}>N° {invoice.invoice_number}</p>
          <p style={{ margin: 0, fontSize: '0.9rem' }}>Date : {new Date(invoice.issue_date).toLocaleDateString('fr-FR')}</p>
        </div>
      </div>

      {/* HEADER ECRAN */}
      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700, color: '#111827' }}>{invoice.invoice_number}</h1>
          <p style={{ margin: 0, color: '#6b7280', fontSize: '0.875rem' }}>
            {invoice.client_first_name} {invoice.client_last_name}
            {invoice.animal_name ? ` · ${invoice.animal_name}` : ''}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button onClick={handlePrint} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1rem', borderRadius: '8px', border: '1px solid #e5e7eb', background: 'white', color: '#4b5563', fontWeight: 500, cursor: 'pointer' }}>
            <Printer size={16} /> Imprimer
          </button>
          <Link to="/invoices" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1rem', borderRadius: '8px', border: '1px solid #e5e7eb', background: 'white', color: '#4b5563', textDecoration: 'none', fontWeight: 500 }}>
            <ArrowLeft size={16} /> Retour
          </Link>
          {remaining > 0 && invoice.status !== 'CANCELLED' && (
            <button onClick={() => setPaymentOpen(true)} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1rem', borderRadius: '8px', border: 'none', background: '#0f766e', color: 'white', fontWeight: 600, cursor: 'pointer' }}>
              <Plus size={16} /> Paiement
            </button>
          )}
        </div>
      </div>

      {/* CONTENU */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '2rem' }}>
        <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6' }}>
          <h2 style={{ margin: '0 0 1rem 0', fontSize: '1.25rem', fontWeight: 600, color: '#111827' }}>Informations</h2>
          <dl style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '0.5rem 1rem', margin: 0 }}>
            <dt style={{ color: '#6b7280', fontSize: '0.875rem' }}>Client</dt><dd style={{ margin: 0, fontSize: '0.875rem', fontWeight: 500 }}>{invoice.client_first_name} {invoice.client_last_name}</dd>
            <dt style={{ color: '#6b7280', fontSize: '0.875rem' }}>Animal</dt><dd style={{ margin: 0, fontSize: '0.875rem' }}>{invoice.animal_name || '—'}</dd>
            <dt style={{ color: '#6b7280', fontSize: '0.875rem' }}>Statut</dt><dd style={{ margin: 0, fontSize: '0.875rem' }}>{STATUS_LABELS[invoice.status]}</dd>
            <dt style={{ color: '#6b7280', fontSize: '0.875rem' }}>Émise le</dt><dd style={{ margin: 0, fontSize: '0.875rem' }}>{new Date(invoice.issue_date).toLocaleDateString('fr-FR')}</dd>
            <dt style={{ color: '#6b7280', fontSize: '0.875rem' }}>Échéance</dt><dd style={{ margin: 0, fontSize: '0.875rem' }}>{invoice.due_date ? new Date(invoice.due_date).toLocaleDateString('fr-FR') : '—'}</dd>
          </dl>
        </div>

        <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6' }}>
          <h2 style={{ margin: '0 0 1rem 0', fontSize: '1.25rem', fontWeight: 600, color: '#111827' }}>Paiements</h2>
          {invoice.payments.length === 0 ? (
            <p style={{ color: '#6b7280', fontSize: '0.875rem' }}>Aucun paiement enregistré.</p>
          ) : (
            <div className="payment-history-table" style={{ border: '1px solid #e5e7eb', borderRadius: '8px', overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
                <thead style={{ background: '#f9fafb' }}>
                  <tr>
                    <th style={{ padding: '0.5rem', textAlign: 'left' }}>Versement</th>
                    <th style={{ padding: '0.5rem', textAlign: 'left' }}>Date</th>
                    <th style={{ padding: '0.5rem', textAlign: 'left' }}>Méthode</th>
                    <th style={{ padding: '0.5rem', textAlign: 'right' }}>Montant</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.payments.map((payment, index) => (
                    <tr key={payment.id} style={{ borderTop: '1px solid #f3f4f6' }}>
                      <td style={{ padding: '0.5rem' }}><strong>Versement {index + 1}</strong></td>
                      <td style={{ padding: '0.5rem' }}>{new Date(payment.paid_at).toLocaleDateString('fr-FR')}</td>
                      <td style={{ padding: '0.5rem' }}>{PAYMENT_METHODS[payment.payment_method]}</td>
                      <td style={{ padding: '0.5rem', textAlign: 'right', fontWeight: 'bold' }}>{formatMoney(payment.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* LIGNES */}
      <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6', marginBottom: '2rem' }}>
        <h2 style={{ margin: '0 0 1rem 0', fontSize: '1.25rem', fontWeight: 600, color: '#111827' }}>Lignes de la facture</h2>
        <div className="table-wrap" style={{ border: '1px solid #e5e7eb', borderRadius: '8px', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
            <thead style={{ background: '#f9fafb' }}>
              <tr>
                <th style={{ padding: '0.75rem', textAlign: 'left' }}>Description</th>
                <th style={{ padding: '0.75rem', textAlign: 'right' }}>Quantité</th>
                <th style={{ padding: '0.75rem', textAlign: 'right' }}>Prix unitaire</th>
                <th style={{ padding: '0.75rem', textAlign: 'right' }}>TVA</th>
                <th style={{ padding: '0.75rem', textAlign: 'right' }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {invoice.lines.map((line) => (
                <tr key={line.id} style={{ borderTop: '1px solid #f3f4f6' }}>
                  <td style={{ padding: '0.75rem' }}>{line.description}</td>
                  <td style={{ padding: '0.75rem', textAlign: 'right' }}>{Number(line.quantity).toFixed(2)}</td>
                  <td style={{ padding: '0.75rem', textAlign: 'right' }}>{formatMoney(line.unit_price)}</td>
                  <td style={{ padding: '0.75rem', textAlign: 'right' }}>{Number(line.vat_rate).toFixed(2)} %</td>
                  <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: 'bold' }}>{formatMoney(line.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* TOTAUX */}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <div className="totals-block" style={{ width: '350px', padding: '1.5rem', background: '#fff', borderRadius: '16px', border: '1px solid #f3f4f6', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.875rem' }}>
            <span style={{ color: '#6b7280' }}>Total :</span>
            <strong>{formatMoney(invoice.total_amount)}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.875rem', color: '#16a34a' }}>
            <span>Déjà payé :</span>
            <strong>{formatMoney(invoice.paid_amount)}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e5e7eb', paddingTop: '0.75rem', marginTop: '0.5rem', fontWeight: 'bold', color: remaining > 0 ? '#dc2626' : '#16a34a' }}>
            <span>Reste à payer :</span>
            <span>{formatMoney(remaining)}</span>
          </div>
        </div>
      </div>

      {/* MODAL PAIEMENT */}
      {paymentOpen && (
        <div className="no-print" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <div style={{ background: '#fff', width: '100%', maxWidth: '500px', borderRadius: '16px', padding: '2rem' }}>
            <h2 style={{ margin: '0 0 1rem 0', fontSize: '1.25rem', fontWeight: 600 }}>Enregistrer un paiement</h2>
            <form onSubmit={submitPayment}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                  Montant (Ar)
                  <input type="number" step="1" min="1" max={remaining} required value={paymentForm.amount} onChange={(event) => setPaymentForm({ ...paymentForm, amount: event.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                  Méthode
                  <select value={paymentForm.payment_method} onChange={(event) => setPaymentForm({ ...paymentForm, payment_method: event.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}>
                    <option value="CASH">Espèces</option>
                    <option value="CARD">Carte</option>
                    <option value="BANK_TRANSFER">Virement</option>
                    <option value="CHEQUE">Chèque</option>
                  </select>
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                  Notes
                  <textarea rows="2" maxLength={5000} value={paymentForm.notes} onChange={(event) => setPaymentForm({ ...paymentForm, notes: event.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
                </label>
              </div>
              {error && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '1rem' }}>{error}</p>}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '2rem' }}>
                <button type="button" onClick={() => setPaymentOpen(false)} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#4b5563', cursor: 'pointer', fontWeight: 500 }}>Annuler</button>
                <button type="submit" disabled={saving} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: 'none', background: '#0f766e', color: 'white', cursor: 'pointer', fontWeight: 600 }}>{saving ? 'Enregistrement…' : 'Enregistrer le paiement'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}