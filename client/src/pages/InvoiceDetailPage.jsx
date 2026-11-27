import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { http } from '../api/http.js';
import { formatMoney } from '../utils/currency.js';
import { Printer, ArrowLeft, Plus, Ban } from 'lucide-react'; // <-- Ajout de Ban (icône interdite)
import { useAuth } from '../auth/AuthContext.jsx';

const STATUS_LABELS = {
  DRAFT: 'Brouillon', SENT: 'Envoyée', PARTIALLY_PAID: 'Partiellement payée',
  PAID: 'Payée', CANCELLED: 'Annulée', OVERDUE: 'En retard',
};

const PAYMENT_METHODS = {
  CASH: 'Espèces', CARD: 'Carte', BANK_TRANSFER: 'Virement', CHEQUE: 'Chèque',
};

export default function InvoiceDetailPage() {
  const { id } = useParams();
  const { hasPermission } = useAuth();
  const canPay = hasPermission('invoices.payments.create');
  const canCancel = hasPermission('invoices.update'); // <-- Permission pour annuler

  const [invoice, setInvoice] = useState(null);
  const [error, setError] = useState('');
  const [paymentForm, setPaymentForm] = useState({ amount: '', payment_method: 'CASH', notes: '' });
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cancelling, setCancelling] = useState(false);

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
    if (cancelling) return;
    if (!window.confirm('Annuler cette facture ? Cette action est irréversible.')) return;
    setCancelling(true);
    setError('');
    try {
      await http.post(`/invoices/${id}/cancel`);
      await loadInvoice();
    } catch (requestError) {
      setError(requestError.response?.data?.message ?? 'Annulation impossible.');
    } finally {
      setCancelling(false);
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
          body { 
            -webkit-print-color-adjust: exact !important; 
            print-color-adjust: exact !important; 
          }
          body * { visibility: hidden; }
          .print-section, .print-section * { visibility: visible; }
          .print-section { position: absolute; left: 0; top: 0; width: 100%; padding: 0 !important; margin: 0 !important; background: #fff !important; }
          .no-print { display: none !important; }
          
          .print-grid { display: grid !important; grid-template-columns: 1fr 1fr !important; gap: 1rem !important; margin-bottom: 1rem !important; }
          
          .table-wrap { box-shadow: none !important; border: 1px solid #e5e7eb !important; margin-top: 0.5rem !important; page-break-inside: avoid; }
          th, td { border-bottom: 1px solid #e5e7eb !important; padding: 6px !important; font-size: 11px !important; }
          
          .payment-history-table { border: 1px solid #e5e7eb !important; margin-top: 0.5rem !important; page-break-inside: avoid; }
          .payment-history-table th, .payment-history-table td { border-bottom: 1px solid #e5e7eb !important; padding: 6px !important; font-size: 11px !important; }
          
          .bottom-section { display: flex !important; flex-direction: row !important; justify-content: space-between !important; align-items: flex-start !important; gap: 2rem !important; page-break-inside: avoid !important; margin-top: 1rem !important; }
          
          .totals-block { 
            width: 300px !important; 
            flex-shrink: 0 !important; 
            border: 2px solid #0f766e !important; 
            background: #fff !important; 
            padding: 1rem !important; 
            margin: 0 !important; 
            box-shadow: none !important; 
            border-radius: 16px !important;
          }
          
          .invoice-header-print { display: flex !important; justify-content: space-between; align-items: flex-end; margin-bottom: 1rem !important; border-bottom: 2px solid #000; padding-bottom: 0.5rem; }
          .invoice-header-print .brand-print img { width: 180px !important; max-width: 100% !important; height: auto !important; display: block !important; }
          .invoice-header-print .invoice-title-print h2 { margin: 0; font-size: 2rem; color: #000; text-transform: uppercase; }
        }
      `}</style>

      {/* EN-TÊTE IMPRESSION */}
      <div className="invoice-header-print" style={{ display: 'none' }}>
        <div className="brand-print" style={{ display: 'flex', alignItems: 'center' }}>
          <div style={{ height: '130px', overflow: 'hidden', display: 'flex', alignItems: 'flex-start' }}>
            <img src="/logo.svg" alt="Logo" style={{ width: '220px', height: 'auto', display: 'block', marginTop: '-5px' }} />
          </div>
        </div>
        <div className="invoice-title-print" style={{ textAlign: 'right' }}>
          <h2 style={{ fontSize: '2rem', margin: 0, color: '#000' }}>FACTURE</h2>
          <p style={{ margin: '0.5rem 0 0 0', fontSize: '1rem', fontWeight: 'bold' }}>N° {invoice.invoice_number}</p>
          <p style={{ margin: 0, fontSize: '0.85rem' }}>Date : {new Date(invoice.issue_date).toLocaleDateString('fr-FR')}</p>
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
          
          {/* Annulation disponible uniquement sans paiement enregistré. */}
          {canCancel && Number(invoice.paid_amount) === 0 && invoice.status !== 'PAID' && invoice.status !== 'CANCELLED' && (
            <button onClick={cancelInvoice} disabled={cancelling} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1rem', borderRadius: '8px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontWeight: 600, cursor: cancelling ? 'wait' : 'pointer' }}>
              <Ban size={16} /> {cancelling ? 'Annulation…' : 'Annuler'}
            </button>
          )}
          {canCancel && Number(invoice.paid_amount) > 0 && invoice.status !== 'CANCELLED' && (
            <span style={{ alignSelf: 'center', color: '#92400e', fontSize: '0.8rem' }}>
              Annulation bloquée : un paiement est enregistré.
            </span>
          )}

          <button onClick={handlePrint} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1rem', borderRadius: '8px', border: '1px solid #e5e7eb', background: 'white', color: '#4b5563', fontWeight: 500, cursor: 'pointer' }}>
            <Printer size={16} /> Imprimer
          </button>
          <Link to="/invoices" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1rem', borderRadius: '8px', border: '1px solid #e5e7eb', background: 'white', color: '#4b5563', textDecoration: 'none', fontWeight: 500 }}>
            <ArrowLeft size={16} /> Retour
          </Link>
          
          {canPay && remaining > 0 && invoice.status !== 'CANCELLED' && (
            <button onClick={() => setPaymentOpen(true)} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1rem', borderRadius: '8px', border: 'none', background: '#0f766e', color: 'white', fontWeight: 600, cursor: 'pointer' }}>
              <Plus size={16} /> Paiement
            </button>
          )}
        </div>
      </div>
      {!paymentOpen && error && (
        <p role="alert" style={{ color: '#dc2626', margin: '0 0 1rem' }}>{error}</p>
      )}

      {/* BLOCS ÉMETTEUR ET CLIENT */}
      <div className="print-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
        
        {/* ÉMETTEUR */}
        <div style={{ background: '#f9fafb', padding: '1.5rem', borderRadius: '16px', border: '1px solid #e5e7eb' }}>
          <h2 style={{ margin: '0 0 1rem 0', fontSize: '1rem', fontWeight: 600, color: '#111827' }}>Émetteur</h2>
          <p style={{ margin: 0, fontSize: '0.875rem', color: '#4b5563', lineHeight: '1.6' }}>
            <strong style={{ color: '#111827' }}>Cabinet Vétérinaire</strong><br />
            123 Rue des Animaux<br />
            101 Antananarivo, Madagascar<br />
            Tél : +261 34 00 000 00<br />
            Email : contact@cabinet-veto.mg<br />
            <span style={{ display: 'inline-block', marginTop: '0.5rem' }}><strong>NIF :</strong> 1234567890</span><br />
            <strong>STAT :</strong> 12345 11 2026 0 12345
          </p>
        </div>

        {/* CLIENT */}
        <div style={{ background: '#f9fafb', padding: '1.5rem', borderRadius: '16px', border: '1px solid #e5e7eb' }}>
          <h2 style={{ margin: '0 0 1rem 0', fontSize: '1rem', fontWeight: 600, color: '#111827' }}>Facturé à</h2>
          <p style={{ margin: 0, fontSize: '0.875rem', color: '#4b5563', lineHeight: '1.6' }}>
            <strong style={{ color: '#111827' }}>{invoice.client_first_name} {invoice.client_last_name}</strong><br />
            {invoice.client_address_line || 'Adresse non renseignée'}<br />
            {invoice.client_postal_code ? `${invoice.client_postal_code} ` : ''}{invoice.client_city || ''}<br />
            Tél : {invoice.client_phone || '—'}<br />
            Email : {invoice.client_email || '—'}
          </p>
        </div>
      </div>

      {/* DÉTAILS FACTURE (Statut, Date) */}
      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', padding: '0 0.5rem' }}>
        <div style={{ display: 'flex', gap: '2rem', fontSize: '0.875rem' }}>
          <div><span style={{ color: '#6b7280' }}>Statut : </span><strong style={{ color: '#111827' }}>{STATUS_LABELS[invoice.status]}</strong></div>
          <div><span style={{ color: '#6b7280' }}>Émise le : </span><strong style={{ color: '#111827' }}>{new Date(invoice.issue_date).toLocaleDateString('fr-FR')}</strong></div>
          <div><span style={{ color: '#6b7280' }}>Échéance : </span><strong style={{ color: '#111827' }}>{invoice.due_date ? new Date(invoice.due_date).toLocaleDateString('fr-FR') : '—'}</strong></div>
        </div>
      </div>
      
      {/* DÉTAILS FACTURE (Pour l'impression uniquement) */}
      <div style={{ display: 'none', marginBottom: '2rem' }} className="print-only">
         <div style={{ display: 'flex', gap: '2rem', fontSize: '0.875rem' }}>
          <div><span style={{ color: '#6b7280' }}>Statut : </span><strong style={{ color: '#111827' }}>{STATUS_LABELS[invoice.status]}</strong></div>
          <div><span style={{ color: '#6b7280' }}>Émise le : </span><strong style={{ color: '#111827' }}>{new Date(invoice.issue_date).toLocaleDateString('fr-FR')}</strong></div>
          <div><span style={{ color: '#6b7280' }}>Échéance : </span><strong style={{ color: '#111827' }}>{invoice.due_date ? new Date(invoice.due_date).toLocaleDateString('fr-FR') : '—'}</strong></div>
        </div>
      </div>

      {/* LIGNES DE PRESTATION */}
      <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6', marginBottom: '2rem' }}>
        <h2 style={{ margin: '0 0 1rem 0', fontSize: '1.25rem', fontWeight: 600, color: '#111827' }}>Détail des prestations</h2>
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

      {/* HISTORIQUE DES PAIEMENTS */}
      <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6', marginBottom: '2rem' }}>
        <h2 style={{ margin: '0 0 1rem 0', fontSize: '1.25rem', fontWeight: 600, color: '#111827' }}>Historique des paiements</h2>
        {invoice.payments.length === 0 ? (
          <p style={{ color: '#6b7280', fontSize: '0.875rem' }}>Aucun paiement enregistré.</p>
        ) : (
          <div className="payment-history-table" style={{ border: '1px solid #e5e7eb', borderRadius: '8px', overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
              <thead style={{ background: '#f9fafb' }}>
                <tr>
                  <th style={{ padding: '0.75rem', textAlign: 'left' }}>Versement</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left' }}>Date</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left' }}>Méthode</th>
                  <th style={{ padding: '0.75rem', textAlign: 'right' }}>Montant</th>
                </tr>
              </thead>
              <tbody>
                {invoice.payments.map((payment, index) => (
                  <tr key={payment.id} style={{ borderTop: '1px solid #f3f4f6' }}>
                    <td style={{ padding: '0.75rem' }}><strong>Versement {index + 1}</strong></td>
                    <td style={{ padding: '0.75rem' }}>{new Date(payment.paid_at).toLocaleDateString('fr-FR')}</td>
                    <td style={{ padding: '0.75rem' }}>{PAYMENT_METHODS[payment.payment_method]}</td>
                    <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: 'bold' }}>{formatMoney(payment.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ZONE BASSE : MENTIONS LÉGALES + TOTAUX (COTE A COTE) */}
      <div className="bottom-section" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '2rem' }}>
        
        {/* MENTIONS LÉGALES */}
        <div className="legal-text" style={{ flex: 1, fontSize: '0.75rem', color: '#6b7280', lineHeight: '1.6', maxWidth: '450px' }}>
          <p style={{ margin: '0 0 0.5rem 0', fontWeight: 700, color: '#111827' }}>Conditions de règlement :</p>
          <p style={{ margin: 0 }}>
            Paiement à réception de facture.<br />
            En cas de retard de paiement, des pénalités de retard de 10% seront appliquées.<br />
            Indemnité forfaitaire pour frais de recouvrement : 40 000 Ar.
          </p>
          <p style={{ marginTop: '1rem', margin: 0 }}>
            <strong>Mode de règlement accepté :</strong> Espèces, Carte bancaire, Virement, Chèque.
          </p>
        </div>

        {/* TOTAUX */}
        <div className="totals-block" style={{ width: '350px', padding: '1.5rem', background: '#fff', borderRadius: '16px', border: '2px solid #0f766e', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.875rem' }}>
            <span style={{ color: '#4b5563' }}>Total HT :</span>
            <strong>{formatMoney(invoice.lines.reduce((sum, l) => sum + (Number(l.unit_price) * Number(l.quantity)), 0))}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem', paddingBottom: '0.75rem', borderBottom: '1px solid #e5e7eb', fontSize: '0.875rem' }}>
            <span style={{ color: '#4b5563' }}>TVA :</span>
            <strong>{formatMoney(invoice.total_amount - invoice.lines.reduce((sum, l) => sum + (Number(l.unit_price) * Number(l.quantity)), 0))}</strong>
          </div>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem', fontSize: '1.1rem' }}>
            <span style={{ color: '#111827', fontWeight: 600 }}>Total TTC :</span>
            <strong style={{ color: '#0f766e' }}>{formatMoney(invoice.total_amount)}</strong>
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