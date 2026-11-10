import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { http } from '../api/http.js';
import { ArrowLeft } from 'lucide-react';

const MOVEMENT_LABELS = {
  ENTRY: { label: 'Entrée', color: '#dcfce7', text: '#166534' },
  EXIT: { label: 'Sortie', color: '#fee2e2', text: '#991b1b' },
  ADJUSTMENT: { label: 'Ajustement', color: '#fef3c7', text: '#92400e' },
};

export default function StockMovementsPage() {
  const [movements, setMovements] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 50, total: 0, totalPages: 0 });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    http.get('/products/inventory/movements', { params: { page: pagination.page, pageSize: pagination.pageSize } })
      .then(({ data }) => {
        setMovements(data.data);
        setPagination(data.pagination);
        setError('');
      })
      .catch((err) => {
        setError(err.response?.data?.message ?? 'Impossible de charger les mouvements.');
      })
      .finally(() => setLoading(false));
  }, [pagination.page, pagination.pageSize]);

  return (
    <div style={{ background: '#f9fafb', minHeight: '100vh', padding: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700, color: '#111827' }}>Historique des mouvements</h1>
          <p style={{ margin: 0, color: '#6b7280', fontSize: '0.875rem' }}>Traçabilité complète des entrées, sorties et ajustements.</p>
        </div>
        <Link to="/records/products" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1rem', borderRadius: '8px', border: '1px solid #e5e7eb', background: 'white', color: '#4b5563', textDecoration: 'none', fontWeight: 500, fontSize: '0.875rem' }}>
          <ArrowLeft size={16} /> Retour
        </Link>
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}
      {loading && <p className="muted">Chargement…</p>}

      {!loading && movements.length === 0 && (
        <div style={{ background: '#fff', padding: '3rem', textAlign: 'center', color: '#6b7280', borderRadius: '16px', border: '1px solid #f3f4f6' }}>
          Aucun mouvement enregistré pour le moment.
        </div>
      )}

      {!loading && movements.length > 0 && (
        <div style={{ background: '#fff', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
              <tr>
                <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Date</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Produit</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Type</th>
                <th style={{ padding: '1rem', textAlign: 'right', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Quantité</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Motif</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Par</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((movement) => {
                const badge = MOVEMENT_LABELS[movement.movement_type] || MOVEMENT_LABELS.ADJUSTMENT;
                return (
                  <tr key={movement.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                    <td style={{ padding: '1rem', fontSize: '0.875rem', color: '#4b5563' }}>{new Date(movement.performed_at).toLocaleString('fr-FR')}</td>
                    <td style={{ padding: '1rem' }}>
                      <strong style={{ color: '#111827' }}>{movement.product_name}</strong>
                      <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>{movement.product_sku}</div>
                    </td>
                    <td style={{ padding: '1rem' }}>
                      <span style={{ padding: '0.25rem 0.75rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 600, background: badge.color, color: badge.text }}>{badge.label}</span>
                    </td>
                    <td style={{ padding: '1rem', textAlign: 'right', fontWeight: 700, color: movement.movement_type === 'EXIT' ? '#dc2626' : '#16a34a' }}>
                      {movement.movement_type === 'ENTRY' ? '+' : movement.movement_type === 'EXIT' ? '-' : '±'}{movement.quantity}
                    </td>
                    <td style={{ padding: '1rem', fontSize: '0.875rem', color: '#4b5563' }}>{movement.reason || '—'}</td>
                    <td style={{ padding: '1rem', fontSize: '0.875rem', color: '#4b5563' }}>{movement.performed_by_name}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem' }}>
        <span style={{ fontSize: '0.875rem', color: '#6b7280' }}>Page {pagination.page} sur {Math.max(pagination.totalPages, 1)} — {pagination.total} mouvement(s)</span>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button onClick={() => setPagination(p => ({ ...p, page: p.page - 1 }))} disabled={pagination.page <= 1} style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #e5e7eb', background: 'white', cursor: pagination.page <= 1 ? 'not-allowed' : 'pointer', color: pagination.page <= 1 ? '#d1d5db' : '#4b5563', fontWeight: 500 }}>Précédent</button>
          <button onClick={() => setPagination(p => ({ ...p, page: p.page + 1 }))} disabled={pagination.page >= pagination.totalPages} style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #e5e7eb', background: 'white', cursor: pagination.page >= pagination.totalPages ? 'not-allowed' : 'pointer', color: pagination.page >= pagination.totalPages ? '#d1d5db' : '#4b5563', fontWeight: 500 }}>Suivant</button>
        </div>
      </div>
    </div>
  );
}