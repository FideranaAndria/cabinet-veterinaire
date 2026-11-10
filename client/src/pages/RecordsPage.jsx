import { useEffect, useState } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import { http } from '../api/http.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { Search } from 'lucide-react';

const resources = {
  hospitalizations: { title: 'Hospitalisations', endpoint: '/hospitalizations', permission: 'hospitalizations.read', columns: ['animal_name', 'client_first_name', 'client_last_name', 'ward_name', 'status', 'admitted_at', 'expected_discharge_at'] },
  audit: {
    title: 'Journal des actions',
    endpoint: '/audit-logs',
    permission: 'audit.read',
    columns: ['action', 'entity_id', 'first_name', 'last_name', 'ip_address', 'created_at'],
    filters: ['search', 'date'],
  },
};

const ENTITY_LABELS = {
  invoices: 'Factures',
  appointments: 'Rendez-vous',
  clients: 'Clients',
  animals: 'Animaux',
  products: 'Produits',
  consultations: 'Consultations',
  'medical-records': 'Dossier médical',
  staff: 'Personnel',
  auth: 'Authentification',
};

function getActionLabel(action, entityType) {
  if (!action) return '—';

  if (action.includes('logout')) return 'Déconnexion';
  if (action.includes('login') || action.includes('api')) return 'Connexion';

  let verb = 'Action';
  if (action.startsWith('POST')) verb = 'Création';
  else if (action.startsWith('PUT')) verb = 'Modification';
  else if (action.startsWith('PATCH')) verb = 'Mise à jour';
  else if (action.startsWith('DELETE')) verb = 'Suppression';

  const entity = entityType && !['logout', 'api'].includes(entityType)
    ? (ENTITY_LABELS[entityType] || entityType)
    : null;

  if (entity) return `${verb} : ${entity}`;
  return verb;
}

function getActionBadge(action) {
  if (!action) return { bg: '#f3f4f6', text: '#4b5563' };
  if (action.includes('logout')) return { bg: '#fee2e2', text: '#991b1b' };
  if (action.includes('login') || action.includes('api')) return { bg: '#dbeafe', text: '#1e40af' };
  if (action.startsWith('POST')) return { bg: '#dcfce7', text: '#166534' };
  if (action.startsWith('PUT') || action.startsWith('PATCH')) return { bg: '#fef3c7', text: '#92400e' };
  if (action.startsWith('DELETE')) return { bg: '#fee2e2', text: '#991b1b' };
  return { bg: '#f3f4f6', text: '#4b5563' };
}

function label(value) {
  return value.replaceAll('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase());
}

function display(value) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function formatDate(dateString) {
  if (!dateString) return '—';
  const date = new Date(dateString);
  return date.toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export default function RecordsPage() {
  const { resource } = useParams();
  const location = useLocation();
  
  // ⚠️ SOLUTION : On récupère le dernier segment de l'URL (/records/audit → "audit")
  const pathResource = location.pathname.split('/').filter(Boolean).pop();
  const config = resources[resource] || resources[pathResource];

  const { user } = useAuth();
  const canRead = Boolean(user?.permissions?.includes(config?.permission));
  
  const [data, setData] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20, total: 0, totalPages: 0 });
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [date, setDate] = useState('');

  useEffect(() => {
    let active = true;
    if (!config || !canRead) return () => { active = false; };
    const params = {
      page: pagination.page,
      pageSize: pagination.pageSize,
      ...(search ? { search } : {}),
      ...(date ? { date } : {}),
    };
    http.get(config.endpoint, { params })
      .then(({ data: result }) => {
        if (!active) return;
        setData(result.data);
        if (result.pagination) setPagination((current) => ({ ...current, ...result.pagination }));
        setError('');
      })
      .catch(() => { if (active) setError('Impossible de charger ces dossiers.'); });
    return () => { active = false; };
  }, [canRead, config, pagination.page, pagination.pageSize, resource, search, date]);

  if (!config) return <section className="empty-state"><h1>Module introuvable</h1><Link className="text-link" to="/">Retour à l’accueil</Link></section>;
  if (!canRead) return <section className="empty-state"><h1>Accès restreint</h1><p className="muted">Votre compte n’a pas accès à ce module.</p></section>;

  return (
    <div style={{ background: '#f9fafb', minHeight: '100vh', padding: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700, color: '#111827' }}>{config.title}</h1>
          <p style={{ margin: 0, color: '#6b7280', fontSize: '0.875rem' }}>{pagination.total} dossier(s)</p>
        </div>
      </div>

      {config.filters && (
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
          {config.filters.includes('search') && (
            <div style={{ position: 'relative', flex: 1, maxWidth: '400px' }}>
              <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
              <input
                type="text"
                placeholder="Rechercher..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '10px', border: '1px solid #e5e7eb', fontSize: '0.875rem', outline: 'none' }}
              />
            </div>
          )}
          {config.filters.includes('date') && (
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              style={{ padding: '0.75rem', borderRadius: '10px', border: '1px solid #e5e7eb', fontSize: '0.875rem', outline: 'none' }}
            />
          )}
        </div>
      )}

      {error && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginBottom: '1rem' }}>{error}</p>}

      <div style={{ background: '#fff', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
            <tr>
              {config.columns.map((column) => (
                <th key={column} style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>{label(column)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr key={row.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                {config.columns.map((column) => {
                  if (column === 'action') {
                    const badge = getActionBadge(row.action);
                    return (
                      <td key={column} style={{ padding: '1rem' }}>
                        <span style={{ padding: '0.25rem 0.75rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 600, background: badge.bg, color: badge.text, display: 'inline-block' }}>
                          {getActionLabel(row.action, row.entity_type)}
                        </span>
                      </td>
                    );
                  }
                  if (column === 'created_at') {
                    return <td key={column} style={{ padding: '1rem', fontSize: '0.875rem', color: '#4b5563' }}>{formatDate(row.created_at)}</td>;
                  }
                  if (column === 'first_name' || column === 'last_name') {
                    return <td key={column} style={{ padding: '1rem', fontSize: '0.875rem', color: '#111827', fontWeight: 500 }}>{display(row[column])}</td>;
                  }
                  return <td key={column} style={{ padding: '1rem', fontSize: '0.875rem', color: '#4b5563' }}>{display(row[column])}</td>;
                })}
              </tr>
            ))}
            {data.length === 0 && !error && (
              <tr><td colSpan={config.columns.length} style={{ padding: '3rem', textAlign: 'center', color: '#6b7280' }}>Aucun dossier.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem' }}>
        <span style={{ fontSize: '0.875rem', color: '#6b7280' }}>Page {pagination.page} sur {Math.max(1, pagination.totalPages)}</span>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button onClick={() => setPagination(p => ({ ...p, page: p.page - 1 }))} disabled={pagination.page <= 1} style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #e5e7eb', background: 'white', cursor: pagination.page <= 1 ? 'not-allowed' : 'pointer', color: pagination.page <= 1 ? '#d1d5db' : '#4b5563', fontWeight: 500 }}>Précédent</button>
          <button onClick={() => setPagination(p => ({ ...p, page: p.page + 1 }))} disabled={pagination.page >= pagination.totalPages} style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #e5e7eb', background: 'white', cursor: pagination.page >= pagination.totalPages ? 'not-allowed' : 'pointer', color: pagination.page >= pagination.totalPages ? '#d1d5db' : '#4b5563', fontWeight: 500 }}>Suivant</button>
        </div>
      </div>
    </div>
  );
}