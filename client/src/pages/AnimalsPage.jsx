import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { http } from '../api/http.js';
import { PawPrint, Search, Pencil, Archive, X, ChevronLeft, ChevronRight } from 'lucide-react';

const blankAnimal = () => ({
  name: '', species: '', breed: '', sex: 'unknown', date_of_birth: '', microchip_number: '',
  tattoo_number: '', icad_number: '', color: '', weight_kg: '', body_condition_score: '',
  medical_history: '', allergies: '', pathologies: '', current_treatments: '', client_ids: [],
});

export default function AnimalsPage() {
  const [searchParams] = useSearchParams();
  const newForClientId = searchParams.get('newForClient');
  const [animals, setAnimals] = useState([]);
  const [clients, setClients] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20, total: 0, totalPages: 0 });
  const [search, setSearch] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(blankAnimal);
  const [formOpen, setFormOpen] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [ownerSearch, setOwnerSearch] = useState('');
  const [showOwnerDropdown, setShowOwnerDropdown] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      http.get('/animals', { params: { search, page: pagination.page, pageSize: pagination.pageSize } }),
      http.get('/clients', { params: { page: 1, pageSize: 100 } }),
    ]).then(([animalResponse, clientResponse]) => {
      if (!active) return;
      setAnimals(animalResponse.data.data);
      setPagination(animalResponse.data.pagination);
      setClients(clientResponse.data.data);
      
      if (newForClientId) {
        setEditingId(null);
        setForm({
          ...blankAnimal(),
          client_ids: [Number(newForClientId)]
        });
        setFormOpen(true);
        const client = clientResponse.data.data.find(c => c.id === Number(newForClientId));
        if (client) setOwnerSearch(`${client.first_name} ${client.last_name}`);
      }
      
      setError('');
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message ?? 'Impossible de charger les dossiers.');
    });
    return () => { active = false; };
  }, [search, pagination.page, pagination.pageSize, refreshKey, newForClientId]);

  function openCreate() {
    setEditingId(null);
    setForm(blankAnimal());
    setOwnerSearch('');
    setShowOwnerDropdown(false);
    setFormOpen(true);
    setError('');
  }

  async function openEdit(animalId) {
    try {
      const { data } = await http.get(`/animals/${animalId}`);
      const animal = data.data;
      setEditingId(animal.id);
      setForm({
        ...blankAnimal(),
        ...animal,
        date_of_birth: animal.date_of_birth?.slice(0, 10) ?? '',
        weight_kg: animal.weight_kg ?? '',
        body_condition_score: animal.body_condition_score ?? '',
        client_ids: animal.owners.map((owner) => owner.id),
      });
      setOwnerSearch('');
      setShowOwnerDropdown(false);
      setFormOpen(true);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message ?? 'Impossible de charger ce dossier.');
    }
  }

  async function saveAnimal(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const payload = {
      name: form.name,
      species: form.species,
      breed: form.breed || null,
      sex: form.sex,
      date_of_birth: form.date_of_birth || null,
      microchip_number: form.microchip_number || null,
      tattoo_number: form.tattoo_number || null,
      icad_number: form.icad_number || null,
      color: form.color || null,
      weight_kg: form.weight_kg === '' ? null : Number(form.weight_kg),
      body_condition_score: form.body_condition_score === '' ? null : Number(form.body_condition_score),
      medical_history: form.medical_history || null,
      allergies: form.allergies || null,
      pathologies: form.pathologies || null,
      current_treatments: form.current_treatments || null,
      client_ids: form.client_ids,
    };
    try {
      if (editingId) await http.put(`/animals/${editingId}`, payload);
      else await http.post('/animals', payload);
      setFormOpen(false);
      setRefreshKey((value) => value + 1);
    } catch (requestError) {
      setError(requestError.response?.data?.message ?? 'Enregistrement impossible.');
    } finally {
      setSaving(false);
    }
  }

  async function archiveAnimal(animal) {
    if (!window.confirm(`Archiver le dossier de ${animal.name} ?`)) return;
    try {
      await http.patch(`/animals/${animal.id}/archive`);
      setRefreshKey((value) => value + 1);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message ?? 'Archivage impossible.');
    }
  }

  function toggleOwner(clientId) {
    const current = form.client_ids;
    setForm({ ...form, client_ids: current.includes(clientId) ? current.filter((id) => id !== clientId) : [...current, clientId] });
  }

  const filteredClients = clients.filter(c => 
    `${c.first_name} ${c.last_name}`.toLowerCase().includes(ownerSearch.toLowerCase())
  );

  return (
    <div style={{ background: '#f9fafb', minHeight: '100vh', padding: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700, color: '#111827' }}>Animaux</h1>
          <p style={{ margin: 0, color: '#6b7280', fontSize: '0.875rem' }}>
            {pagination.total} dossier{pagination.total === 1 ? '' : 's'} actif{pagination.total === 1 ? '' : 's'}
          </p>
        </div>
        <button 
          onClick={openCreate}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#0f766e', color: 'white', border: 'none', padding: '0.6rem 1.2rem', borderRadius: '8px', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer' }}
        >
          <PawPrint size={18} /> Nouvel animal
        </button>
      </div>

      {formOpen && (
        <div style={{ background: '#fff', padding: '2rem', borderRadius: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', marginBottom: '2rem', position: 'relative' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600, color: '#111827' }}>
              {editingId ? 'Modifier la fiche' : 'Nouvelle fiche animal'}
            </h2>
            <button onClick={() => setFormOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280' }}>
              <X size={24} />
            </button>
          </div>
          
          <form onSubmit={saveAnimal}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Nom
                <input required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Espèce
                <input required maxLength={80} placeholder="Chien, chat…" value={form.species} onChange={(e) => setForm({ ...form, species: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Race
                <input maxLength={120} value={form.breed ?? ''} onChange={(e) => setForm({ ...form, breed: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Sexe
                <select value={form.sex} onChange={(e) => setForm({ ...form, sex: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}>
                  <option value="unknown">Non renseigné</option>
                  <option value="female">Femelle</option>
                  <option value="male">Mâle</option>
                </select>
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Date de naissance
                <input type="date" value={form.date_of_birth ?? ''} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Couleur
                <input maxLength={80} value={form.color ?? ''} onChange={(e) => setForm({ ...form, color: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Numéro de puce
                <input maxLength={50} value={form.microchip_number ?? ''} onChange={(e) => setForm({ ...form, microchip_number: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Numéro de tatouage
                <input maxLength={50} value={form.tattoo_number ?? ''} onChange={(e) => setForm({ ...form, tattoo_number: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Numéro I-CAD
                <input maxLength={50} value={form.icad_number ?? ''} onChange={(e) => setForm({ ...form, icad_number: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Poids (kg)
                <input type="number" step="0.001" min="0.001" max="1000" value={form.weight_kg ?? ''} onChange={(e) => setForm({ ...form, weight_kg: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                État corporel / 9
                <input type="number" step="1" min="1" max="9" value={form.body_condition_score ?? ''} onChange={(e) => setForm({ ...form, body_condition_score: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563', gridColumn: 'span 2', position: 'relative' }}>
                Propriétaire(s)
                <input 
                  type="text"
                  placeholder="Rechercher un propriétaire..."
                  value={ownerSearch}
                  onChange={e => { setOwnerSearch(e.target.value); setShowOwnerDropdown(true); }}
                  onFocus={() => setShowOwnerDropdown(true)}
                  style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}
                />
                {showOwnerDropdown && ownerSearch && (
                  <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px', zIndex: 10, maxHeight: '200px', overflowY: 'auto', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
                    {filteredClients.length > 0 ? (
                      filteredClients.map(c => (
                        <div key={c.id} onClick={() => { toggleOwner(c.id); setShowOwnerDropdown(false); setOwnerSearch(''); }} style={{ padding: '0.6rem', cursor: 'pointer', borderBottom: '1px solid #f3f4f6', display: 'flex', justifyContent: 'space-between' }} onMouseEnter={(e) => e.target.style.background = '#f0fdfa'} onMouseLeave={(e) => e.target.style.background = '#fff'}>
                          <span>{c.first_name} {c.last_name} <small style={{color: '#6b7280'}}>{c.client_number}</small></span>
                          {form.client_ids.includes(c.id) && <span style={{color: '#0f766e'}}>✓</span>}
                        </div>
                      ))
                    ) : (
                      <div style={{ padding: '0.6rem', color: '#6b7280', fontSize: '0.875rem' }}>Aucun client trouvé</div>
                    )}
                  </div>
                )}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.5rem' }}>
                  {form.client_ids.map(id => {
                    const c = clients.find(cl => cl.id === id);
                    if (!c) return null;
                    return (
                      <span key={id} style={{ background: '#f0fdfa', color: '#0f766e', padding: '0.25rem 0.75rem', borderRadius: '9999px', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        {c.first_name} {c.last_name}
                        <button type="button" onClick={() => toggleOwner(id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#0f766e', fontSize: '1rem' }}>×</button>
                      </span>
                    );
                  })}
                </div>
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563', gridColumn: 'span 2' }}>
                Antécédents
                <textarea rows="2" maxLength={5000} value={form.medical_history ?? ''} onChange={(e) => setForm({ ...form, medical_history: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563', gridColumn: 'span 2' }}>
                Allergies
                <textarea rows="2" maxLength={5000} value={form.allergies ?? ''} onChange={(e) => setForm({ ...form, allergies: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563', gridColumn: 'span 2' }}>
                Pathologies
                <textarea rows="2" maxLength={5000} value={form.pathologies ?? ''} onChange={(e) => setForm({ ...form, pathologies: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563', gridColumn: 'span 2' }}>
                Traitements en cours
                <textarea rows="2" maxLength={5000} value={form.current_treatments ?? ''} onChange={(e) => setForm({ ...form, current_treatments: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
            </div>

            {error && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '1rem' }}>{error}</p>}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '2rem' }}>
              <button type="button" onClick={() => setFormOpen(false)} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#4b5563', cursor: 'pointer', fontWeight: 500 }}>Annuler</button>
              <button type="submit" disabled={saving} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: 'none', background: '#0f766e', color: 'white', cursor: 'pointer', fontWeight: 600 }}>
                {saving ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {!formOpen && (
        <div style={{ position: 'relative', marginBottom: '1.5rem', maxWidth: '400px' }}>
          <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
          <input 
            type="text" 
            placeholder="Rechercher un animal..." 
            value={search} 
            onChange={(e) => { setSearch(e.target.value); setPagination(p => ({ ...p, page: 1 })); }}
            style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '10px', border: '1px solid #e5e7eb', fontSize: '0.875rem', outline: 'none' }}
          />
        </div>
      )}

      {!formOpen && (
        <div style={{ background: '#fff', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
              <tr>
                <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Animal</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Identification</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Propriétaire(s)</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Naissance</th>
                <th style={{ padding: '1rem', textAlign: 'right', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {animals.map((animal) => (
                <tr key={animal.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                  <td style={{ padding: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#e0f2fe', color: '#0369a1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <PawPrint size={18} />
                      </div>
                      <div>
                        <Link to={`/animals/${animal.id}`} style={{ fontWeight: 600, color: '#111827', textDecoration: 'none', display: 'block' }}>
                          {animal.name}
                        </Link>
                        <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>{animal.species}{animal.breed ? ` · ${animal.breed}` : ''}</span>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '1rem' }}>
                    <div style={{ fontSize: '0.875rem', color: '#4b5563' }}>{animal.microchip_number || '—'}</div>
                    <div style={{ fontSize: '0.75rem', color: animal.status === 'deceased' ? '#dc2626' : animal.status === 'archived' ? '#6b7280' : '#16a34a' }}>
                      {animal.status === 'deceased' ? 'Décédé' : animal.status === 'archived' ? 'Archivé' : 'Actif'}
                    </div>
                  </td>
                  <td style={{ padding: '1rem', fontSize: '0.875rem', color: '#4b5563' }}>
                    {animal.owners.map((owner) => `${owner.firstName} ${owner.lastName}`).join(', ') || '—'}
                  </td>
                  <td style={{ padding: '1rem', fontSize: '0.875rem', color: '#4b5563' }}>
                    {animal.date_of_birth ? new Date(animal.date_of_birth).toLocaleDateString('fr-FR') : '—'}
                  </td>
                  <td style={{ padding: '1rem', textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                      <button onClick={() => openEdit(animal.id)} style={{ background: '#f3f4f6', border: 'none', padding: '0.4rem', borderRadius: '6px', cursor: 'pointer', color: '#4b5563' }}>
                        <Pencil size={16} />
                      </button>
                      <button onClick={() => archiveAnimal(animal)} style={{ background: '#fef2f2', border: 'none', padding: '0.4rem', borderRadius: '6px', cursor: 'pointer', color: '#dc2626' }}>
                        <Archive size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {animals.length === 0 && (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#6b7280' }}>Aucun animal trouvé.</div>
          )}
        </div>
      )}

      {!formOpen && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem' }}>
          <span style={{ fontSize: '0.875rem', color: '#6b7280' }}>Page {pagination.page} sur {Math.max(pagination.totalPages, 1)}</span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button onClick={() => setPagination(p => ({ ...p, page: p.page - 1 }))} disabled={pagination.page <= 1} style={{ display: 'flex', alignItems: 'center', padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #e5e7eb', background: 'white', cursor: pagination.page <= 1 ? 'not-allowed' : 'pointer', color: pagination.page <= 1 ? '#d1d5db' : '#4b5563' }}>
              <ChevronLeft size={16} /> Précédent
            </button>
            <button onClick={() => setPagination(p => ({ ...p, page: p.page + 1 }))} disabled={pagination.page >= pagination.totalPages} style={{ display: 'flex', alignItems: 'center', padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #e5e7eb', background: 'white', cursor: pagination.page >= pagination.totalPages ? 'not-allowed' : 'pointer', color: pagination.page >= pagination.totalPages ? '#d1d5db' : '#4b5563' }}>
              Suivant <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}