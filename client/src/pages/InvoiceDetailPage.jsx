import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { http } from '../api/http.js';
import { formatMoney } from '../utils/currency.js';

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
    setSaving(true);
    setError('');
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
    } finally {
      setSaving(false);
    }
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

  if (error && !invoice) return <p className="form-error" role="alert">{error}</p>;
  if (!invoice) return <p className="muted">Chargement de la facture…</p>;

  const remaining = Number(invoice.balance_amount);

  return (
    <section className="print-section">
            {/* CSS SPÉCIFIQUE POUR L'IMPRESSION */}
      <style>
        {`
          @media print {
            @page { 
              margin: 0.5cm; /* Réduit la marge de la page pour gagner de la place */
              size: A4 portrait;
            }
            body * { visibility: hidden; }
            .print-section, .print-section * { visibility: visible; }
            .print-section { 
              position: absolute; 
              left: 0; 
              top: 0; 
              width: 100%; 
              padding: 0 !important;
              margin: 0 !important;
            }
            .no-print { display: none !important; }
            
            .detail-grid { display: block !important; }
            .detail-section { 
              border: none !important; 
              padding: 0 !important; 
              margin-bottom: 1rem !important; 
            }
            
            .table-wrap { 
              box-shadow: none !important; 
              border: 1px solid #000; 
              margin-top: 1rem; 
              page-break-inside: avoid; 
            }
            th, td { border-bottom: 1px solid #ccc; padding: 4px !important; font-size: 12px; }
            
            /* Empêche le bloc des totaux d'être coupé et réduit son espace */
            .totals-block { 
              page-break-inside: avoid; 
              margin-top: 1rem !important; 
              border: 1px solid #000 !important; 
              background: transparent !important; 
            }
            .totals-block * { color: #000 !important; }

            /* En-tête d'impression propre */
            .invoice-header-print { 
              display: flex !important; 
              justify-content: space-between; 
              align-items: flex-end; 
              margin-bottom: 1.5rem !important; /* Réduit l'espace sous le logo */
              border-bottom: 2px solid #000; 
              padding-bottom: 1rem; 
            }
            .invoice-header-print .brand-print img { 
              width: 220px !important; 
              max-width: 100% !important; 
              height: auto !important; 
              display: block !important;
            }
            .invoice-header-print .invoice-title-print h2 { margin: 0; font-size: 2rem; color: #000; text-transform: uppercase; }
          }
        `}
      </style>

               {/* EN-TÊTE SPÉCIAL POUR L'IMPRESSION */}
      <div className="invoice-header-print" style={{ display: 'none' }}>
        <div className="brand-print" style={{ display: 'flex', alignItems: 'center' }}>
          
          {/* Ajustement de la hauteur pour ne pas couper le texte */}
          <div style={{ 
            height: '165px',       /* Augmenté de 150 à 165 */
            overflow: 'hidden',    
            display: 'flex',
            alignItems: 'flex-start'
          }}>
            <img 
              src="/logo.svg" 
              alt="Logo" 
              style={{ 
                width: '280px',    
                height: 'auto', 
                display: 'block',
                marginTop: '-5px' 
              }} 
            />
          </div>

        </div>
        <div className="invoice-title-print" style={{ textAlign: 'right' }}>
          {/* On s'assure que le titre FACTURE est bien là */}
          <h2 style={{ fontSize: '2.5rem', margin: 0, color: '#000' }}>FACTURE</h2>
          <p style={{ margin: '0.5rem 0 0 0', fontSize: '1.1rem', fontWeight: 'bold' }}>N° {invoice.invoice_number}</p>
          <p style={{ margin: 0, fontSize: '0.9rem' }}>Date : {new Date(invoice.issue_date).toLocaleDateString('fr-FR')}</p>
        </div>
      </div>
      <p className="eyebrow no-print"><Link to="/invoices">FACTURES</Link> · {invoice.invoice_number}</p>
      
      <div className="page-heading records-heading no-print">
        <div>
          <h1>{invoice.invoice_number}</h1>
          <p className="muted">
            {invoice.client_first_name} {invoice.client_last_name}
            {invoice.animal_name ? ` · ${invoice.animal_name}` : ''}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="button secondary-button" type="button" onClick={handlePrint}>
            🖨️ Imprimer
          </button>
          <Link className="button secondary-button" to="/invoices">Retour</Link>
          {remaining > 0 && invoice.status !== 'CANCELLED' && (
            <button className="button primary-button" type="button" onClick={() => setPaymentOpen(true)}>
              ＋ Enregistrer un paiement
            </button>
          )}
          {invoice.status !== 'CANCELLED' && invoice.status !== 'PAID' && (
            <button className="text-button danger-text" type="button" onClick={cancelInvoice}>
              Annuler la facture
            </button>
          )}
        </div>
      </div>

      <div className="detail-grid">
        <section className="detail-section">
          <h2>Informations</h2>
          <dl>
            <dt>Client</dt><dd><strong>{invoice.client_first_name} {invoice.client_last_name}</strong></dd>
            <dt>Animal</dt><dd>{invoice.animal_name || '—'}</dd>
            <dt>Statut</dt><dd>{STATUS_LABELS[invoice.status]}</dd>
            <dt>Émise le</dt><dd>{new Date(invoice.issue_date).toLocaleDateString('fr-FR')}</dd>
            <dt>Échéance</dt><dd>{invoice.due_date ? new Date(invoice.due_date).toLocaleDateString('fr-FR') : '—'}</dd>
          </dl>
          {invoice.notes && <p className="muted" style={{ marginTop: '1rem' }}><strong>Notes :</strong> {invoice.notes}</p>}
        </section>

                <section className="detail-section">
          <h2>Paiements</h2>
          {invoice.payments.length === 0 ? (
            <p className="muted">Aucun paiement enregistré.</p>
          ) : (
            <div className="table-wrap" style={{ marginTop: '1rem', boxShadow: 'none', border: '1px solid #e5e7eb' }}>
              <table className="data-table" style={{ fontSize: '0.875rem' }}>
                <thead style={{ background: '#f9fafb' }}>
                  <tr>
                    <th>Date</th>
                    <th>Méthode</th>
                    <th style={{ textAlign: 'right' }}>Montant</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.payments.map((payment, index) => (
                    <tr key={payment.id}>
                      <td>
                        {/* On affiche le numéro de tranche (1er, 2ème, etc.) */}
                        <strong>{index + 1}{index === 0 ? 'er' : 'ème'} tranche</strong>
                        <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>
                          {new Date(payment.paid_at).toLocaleDateString('fr-FR')}
                        </div>
                      </td>
                      <td>{PAYMENT_METHODS[payment.payment_method]}</td>
                      <td style={{ textAlign: 'right', fontWeight: 'bold' }}>
                        {formatMoney(payment.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <h2 style={{ marginTop: 24 }}>Lignes de la facture</h2>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Description</th>
              <th>Quantité</th>
              <th>Prix unitaire</th>
              <th>TVA</th>
              <th>Total ligne</th>
            </tr>
          </thead>
          <tbody>
            {invoice.lines.map((line) => (
              <tr key={line.id}>
                <td>{line.description}</td>
                <td>{Number(line.quantity).toFixed(2)}</td>
                <td>{formatMoney(line.unit_price)}</td>
                <td>{Number(line.vat_rate).toFixed(2)} %</td>
                <td><strong>{formatMoney(line.line_total)}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* SECTION TOTAUX (Visible à l'écran ET à l'impression) */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '2rem' }}>
        <div className="totals-block" style={{ width: '300px', padding: '1rem', background: '#f9fafb', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
            <span>Total :</span>
            <strong>{formatMoney(invoice.total_amount)}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', color: '#16a34a' }}>
            <span>Déjà payé :</span>
            <strong>{formatMoney(invoice.paid_amount)}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #d1d5db', paddingTop: '0.5rem', color: remaining > 0 ? '#dc2626' : '#16a34a', fontWeight: 'bold' }}>
            <span>Reste à payer :</span>
            <span>{formatMoney(remaining)}</span>
          </div>
        </div>
      </div>

      {paymentOpen && (
        <form className="record-form no-print" onSubmit={submitPayment} style={{ marginTop: 24 }}>
          <div className="record-form-heading">
            <h2>Nouveau paiement</h2>
            <button className="icon-button" type="button" aria-label="Fermer" onClick={() => setPaymentOpen(false)}>×</button>
          </div>
          <div className="form-grid">
            <label>Montant (Ar)
              <input type="number" step="1" min="1" max={remaining} required
                value={paymentForm.amount}
                onChange={(event) => setPaymentForm({ ...paymentForm, amount: event.target.value })} />
            </label>
            <label>Méthode
              <select value={paymentForm.payment_method}
                onChange={(event) => setPaymentForm({ ...paymentForm, payment_method: event.target.value })}>
                <option value="CASH">Espèces</option>
                <option value="CARD">Carte</option>
                <option value="BANK_TRANSFER">Virement</option>
                <option value="CHEQUE">Chèque</option>
              </select>
            </label>
            <label className="field-wide">Notes
              <textarea rows="2" maxLength={5000}
                value={paymentForm.notes}
                onChange={(event) => setPaymentForm({ ...paymentForm, notes: event.target.value })} />
            </label>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="form-actions">
            <button className="button secondary-button" type="button" onClick={() => setPaymentOpen(false)}>Annuler</button>
            <button className="button primary-button" type="submit" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer le paiement'}</button>
          </div>
        </form>
      )}
    </section>
  );
}