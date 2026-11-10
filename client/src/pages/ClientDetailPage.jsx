import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { http } from '../api/http.js';
import { Plus } from 'lucide-react';

export default function ClientDetailPage() {
  const { id } = useParams();
  const [client, setClient] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    http.get(`/clients/${id}`).then(({ data }) => {
      if (active) setClient(data.data);
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message ?? 'Impossible de charger ce dossier.');
    });
    return () => { active = false; };
  }, [id]);

  if (error) return <p style={{ color: '#dc2626', padding: '2rem' }} role="alert">{error}</p>;
  if (!client) return <p style={{ color: '#6b7280', padding: '2rem' }}>Chargement du dossier…</p>;

  return (
    <div style={{ background: '#f9fafb', minHeight: '100vh', padding: '2rem' }}>
      {/* HEADER */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <p style={{ margin: 0, fontSize: '0.75rem', fontWeight: 600, color: '#0f766e', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            <Link to="/clients" style={{ color: 'inherit', textDecoration: 'none' }}>CLIENTS</Link> · {client.client_number}
          </p>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700, color: '#111827' }}>{client.first_name} {client.last_name}</h1>
          <p style={{ margin: 0, color: '#6b7280', fontSize: '0.875rem' }}>Dossier ouvert le {new Date(client.created_at).toLocaleDateString('fr-FR')}</p>
        </div>
        <Link to="/clients" style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#4b5563', textDecoration: 'none', fontWeight: 500 }}>
          Retour à la liste
        </Link>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '1.5rem' }}>
        {/* COORDONNÉES */}
        <section style={{ background: '#fff', padding: '2rem', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6' }}>
          <h2 style={{ margin: '0 0 1rem 0', fontSize: '1.25rem', fontWeight: 600, color: '#111827' }}>Coordonnées</h2>
          <dl style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '0.75rem 1rem', margin: 0, fontSize: '0.875rem' }}>
            <dt style={{ color: '#6b7280' }}>E-mail</dt><dd style={{ margin: 0, color: '#111827' }}>{client.email || '—'}</dd>
            <dt style={{ color: '#6b7280' }}>Téléphone</dt><dd style={{ margin: 0, color: '#111827' }}>{client.phone || '—'}</dd>
            <dt style={{ color: '#6b7280' }}>Adresse</dt><dd style={{ margin: 0, color: '#111827' }}>{[client.address_line, client.postal_code, client.city].filter(Boolean).join(', ') || '—'}</dd>
            <dt style={{ color: '#6b7280' }}>Contact préféré</dt><dd style={{ margin: 0, color: '#111827' }}>{client.preferred_contact || '—'}</dd>
          </dl>
        </section>

        {/* ANIMAUX */}
        <section style={{ background: '#fff', padding: '2rem', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600, color: '#111827' }}>Animaux associés</h2>
            <Link to={`/animals?newForClient=${client.id}`} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#0f766e', color: 'white', border: 'none', padding: '0.5rem 1rem', borderRadius: '8px', fontSize: '0.875rem', fontWeight: 600, textDecoration: 'none' }}>
              <Plus size={16} /> Ajouter un animal
            </Link>
          </div>
          
          {client.animals.length ? (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {client.animals.map((animal) => (
                <li key={animal.id}>
                  <Link to={`/animals/${animal.id}`} style={{ display: 'block', padding: '1rem', background: '#f9fafb', borderRadius: '8px', textDecoration: 'none', color: 'inherit', border: '1px solid #f3f4f6' }}>
                    <strong style={{ color: '#111827', display: 'block', marginBottom: '0.25rem' }}>{animal.name}</strong>
                    <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>{animal.species}{animal.breed ? ` · ${animal.breed}` : ''}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ color: '#6b7280', fontSize: '0.875rem' }}>Aucun animal associé pour le moment.</p>
          )}
        </section>
      </div>
    </div>
  );
}