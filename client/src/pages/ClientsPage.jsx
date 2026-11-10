import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { http } from '../api/http.js';
import { UserPlus, Search, Pencil, Trash2, ChevronLeft, ChevronRight, X } from 'lucide-react';

const blankClient = () => ({
  first_name: '', last_name: '', date_of_birth: '', sex: 'unknown', email: '', phone: '',
  address_line: '', postal_code: '', city: '', payment_method: '', preferred_contact: 'none',
  consent_personal_data: false, consent_marketing: false, notes: '',
});

const blankAnimal = () => ({
  name: '', species: '', breed: '', sex: 'unknown', date_of_birth: '', microchip_number: '',
  tattoo_number: '', icad_number: '', color: '', weight_kg: '', body_condition_score: '',
  medical_history: '', allergies: '', pathologies: '', current_treatments: '',
});

export default function ClientsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [clients, setClients] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20, total: 0, totalPages: 0 });
  const [search, setSearch] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(blankClient);
  const [animalForm, setAnimalForm] = useState(blankAnimal);
  const [formOpen, setFormOpen] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [showAnimalForm, setShowAnimalForm] = useState(false);

  useEffect(() => {
    let active = true;
    http.get('/clients', { params: { search, page: pagination.page, pageSize: pagination.pageSize } })
      .then(({ data }) => {
        if (!active) return;
        setClients(data.data);
        setPagination(data.pagination);
        setError('');
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message ?? 'Impossible de charger les clients.');
      });
    return () => { active = false; };
  }, [search, pagination.page, pagination.pageSize, refreshKey]);

  function openCreate() {
    setEditingId(null);
    setForm(blankClient());
    setAnimalForm(blankAnimal());
    setShowAnimalForm(false);
    setFormOpen(true);
    setError('');
  }

  useEffect(() => {
    if (searchParams.get('action') !== 'create') return;
    openCreate();
    const nextSearchParams = new URLSearchParams(searchParams);
    nextSearchParams.delete('action');
    setSearchParams(nextSearchParams, { replace: true });
  }, [searchParams, setSearchParams]);

  async function openEdit(clientId) {
    try {
      const { data } = await http.get(`/clients/${clientId}`);
      const client = data.data;
      setEditingId(client.id);
      setForm({ ...blankClient(), ...client, date_of_birth: client.date_of_birth?.slice(0, 10) ?? '' });
      setAnimalForm(blankAnimal());
      setShowAnimalForm(false);
      setFormOpen(true);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message ?? 'Impossible de charger ce dossier.');
    }
  }

  async function saveClient(event) {
    event.preventDefault();
    setSaving(true);
    setError('');

    const payload = {
      first_name: form.first_name,
      last_name: form.last_name,
      date_of_birth: form.date_of_birth || null,
      sex: form.sex,
      email: form.email || null,
      phone: form.phone || null,
      address_line: form.address_line || null,
      postal_code: form.postal_code || null,
      city: form.city || null,
      payment_method: form.payment_method || null,
      preferred_contact: form.preferred_contact,
      consent_personal_data: Boolean(form.consent_personal_data),
      consent_marketing: Boolean(form.consent_marketing),
      notes: form.notes || null,
    };

    // Si on a rempli le formulaire animal, on l'ajoute au payload
    if (!editingId && showAnimalForm && animalForm.name && animalForm.species) {
      payload.first_animal = {
        ...animalForm,
        weight_kg: animalForm.weight_kg ? Number(animalForm.weight_kg) : null,
        body_condition_score: animalForm.body_condition_score ? Number(animalForm.body_condition_score) : null,
        date_of_birth: animalForm.date_of_birth || null,
      };
    }

    try {
      if (editingId) await http.put(`/clients/${editingId}`, payload);
      else await http.post('/clients', payload);
      setFormOpen(false);
      setRefreshKey((value) => value + 1);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Enregistrement impossible.');
    } finally {
      setSaving(false);
    }
  }

  async function archiveClient(client) {
    if (!window.confirm(`Archiver le dossier de ${client.first_name} ${client.last_name} ?`)) return;
    try {
      await http.patch(`/clients/${client.id}/archive`);
      setRefreshKey((value) => value + 1);
    } catch (requestError) {
      setError(requestError.response?.data?.message ?? 'Archivage impossible.');
    }
  }

  const getInitials = (first, last) => `${first?.charAt(0) || ''}${last?.charAt(0) || ''}`.toUpperCase();

  return (
    <div style={{ background: '#f9fafb', minHeight: '100vh', padding: '2rem' }}>
      {/* HEADER */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700, color: '#111827' }}>Clients & Animaux</h1>
          <p style={{ margin: 0, color: '#6b7280', fontSize: '0.875rem' }}>{pagination.total} dossier(s) actif(s)</p>
        </div>
        <button onClick={openCreate} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#0f766e', color: 'white', border: 'none', padding: '0.6rem 1.2rem', borderRadius: '8px', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer' }}>
          <UserPlus size={18} /> Nouveau dossier
        </button>
      </div>

      {/* FORMULAIRE COMBINÉ */}
      {formOpen && (
        <div style={{ background: '#fff', padding: '2rem', borderRadius: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', marginBottom: '2rem', position: 'relative' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600, color: '#111827' }}>
              {editingId ? 'Modifier le dossier' : 'Nouveau dossier client & animal'}
            </h2>
            <button onClick={() => setFormOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280' }}><X size={24} /></button>
          </div>

          <form onSubmit={saveClient}>
            {/* 1. INFOS CLIENT */}
            <h3 style={{ fontSize: '1rem', color: '#0f766e', marginBottom: '1rem', borderBottom: '1px solid #e5e7eb', paddingBottom: '0.5rem' }}>Informations du Client</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Prénom <input required maxLength={100} value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Nom <input required maxLength={100} value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Date de naissance <input type="date" value={form.date_of_birth ?? ''} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Sexe<select value={form.sex} onChange={(e) => setForm({ ...form, sex: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}><option value="unknown">Non renseigné</option><option value="female">Féminin</option><option value="male">Masculin</option></select></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>E-mail <input type="email" value={form.email ?? ''} onChange={(e) => setForm({ ...form, email: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Téléphone <input type="tel" value={form.phone ?? ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
            </div>

            {/* 2. FORMULAIRE ANIMAL (ACCORDÉON) */}
            {!editingId && (
              <div style={{ marginTop: '2rem', borderTop: '1px solid #e5e7eb', paddingTop: '1.5rem' }}>
                <button type="button" onClick={() => setShowAnimalForm(!showAnimalForm)} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#f0fdfa', color: '#0f766e', border: 'none', padding: '0.6rem 1rem', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, fontSize: '1rem' }}>
                  🐾 Ajouter les informations de l'animal {showAnimalForm ? '▲' : '▼'}
                </button>

                {showAnimalForm && (
                  <div style={{ marginTop: '1.5rem', background: '#f9fafb', padding: '1.5rem', borderRadius: '12px', border: '1px solid #e5e7eb' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Nom de l'animal <input required={showAnimalForm} value={animalForm.name} onChange={(e) => setAnimalForm({ ...animalForm, name: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Espèce <input required={showAnimalForm} placeholder="Chien, chat..." value={animalForm.species} onChange={(e) => setAnimalForm({ ...animalForm, species: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Race <input value={animalForm.breed} onChange={(e) => setAnimalForm({ ...animalForm, breed: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Sexe <select value={animalForm.sex} onChange={(e) => setAnimalForm({ ...animalForm, sex: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}><option value="unknown">Non renseigné</option><option value="male">Mâle</option><option value="female">Femelle</option></select></label>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Date de naissance <input type="date" value={animalForm.date_of_birth} onChange={(e) => setAnimalForm({ ...animalForm, date_of_birth: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Couleur <input value={animalForm.color} onChange={(e) => setAnimalForm({ ...animalForm, color: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>N° Puce <input value={animalForm.microchip_number} onChange={(e) => setAnimalForm({ ...animalForm, microchip_number: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>N° Tatouage <input value={animalForm.tattoo_number} onChange={(e) => setAnimalForm({ ...animalForm, tattoo_number: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>N° I-CAD <input value={animalForm.icad_number} onChange={(e) => setAnimalForm({ ...animalForm, icad_number: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Poids (kg) <input type="number" step="0.1" value={animalForm.weight_kg} onChange={(e) => setAnimalForm({ ...animalForm, weight_kg: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>État corporel / 9 <input type="number" min="1" max="9" value={animalForm.body_condition_score} onChange={(e) => setAnimalForm({ ...animalForm, body_condition_score: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563', gridColumn: 'span 2' }}>Antécédents <textarea rows="2" value={animalForm.medical_history} onChange={(e) => setAnimalForm({ ...animalForm, medical_history: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563', gridColumn: 'span 2' }}>Allergies <textarea rows="2" value={animalForm.allergies} onChange={(e) => setAnimalForm({ ...animalForm, allergies: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563', gridColumn: 'span 2' }}>Pathologies <textarea rows="2" value={animalForm.pathologies} onChange={(e) => setAnimalForm({ ...animalForm, pathologies: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                      <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563', gridColumn: 'span 2' }}>Traitements <textarea rows="2" value={animalForm.current_treatments} onChange={(e) => setAnimalForm({ ...animalForm, current_treatments: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                    </div>
                  </div>
                )}
              </div>
            )}

            {error && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '1rem' }}>{error}</p>}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '2rem' }}>
              <button type="button" onClick={() => setFormOpen(false)} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#4b5563', cursor: 'pointer', fontWeight: 500 }}>Annuler</button>
              <button type="submit" disabled={saving} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: 'none', background: '#0f766e', color: 'white', cursor: 'pointer', fontWeight: 600 }}>{saving ? 'Enregistrement…' : 'Enregistrer le dossier complet'}</button>
            </div>
          </form>
        </div>
      )}

      {/* TABLEAU DES CLIENTS (inchangé) */}
      {!formOpen && (
        <>
          <div style={{ position: 'relative', marginBottom: '1.5rem', maxWidth: '400px' }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
            <input type="text" placeholder="Rechercher un client..." value={search} onChange={(e) => { setSearch(e.target.value); setPagination(p => ({ ...p, page: 1 })); }} style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '10px', border: '1px solid #e5e7eb', fontSize: '0.875rem', outline: 'none' }} />
          </div>
          <div style={{ background: '#fff', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6', overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
                <tr>
                  <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Client</th>
                  <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Coordonnées</th>
                  <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Ville</th>
                  <th style={{ padding: '1rem', textAlign: 'right', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {clients.map((client) => (
                  <tr key={client.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                    <td style={{ padding: '1rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#f0fdfa', color: '#0f766e', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: '0.85rem' }}>{getInitials(client.first_name, client.last_name)}</div>
                        <div>
                          <Link to={`/clients/${client.id}`} style={{ fontWeight: 600, color: '#111827', textDecoration: 'none', display: 'block' }}>{client.first_name} {client.last_name}</Link>
                          <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>{client.client_number}</span>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '1rem' }}><div style={{ fontSize: '0.875rem', color: '#4b5563' }}>{client.email || '—'}</div><div style={{ fontSize: '0.75rem', color: '#9ca3af' }}>{client.phone || '—'}</div></td>
                    <td style={{ padding: '1rem', fontSize: '0.875rem', color: '#4b5563' }}>{client.city || '—'}</td>
                    <td style={{ padding: '1rem', textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                        <button onClick={() => openEdit(client.id)} style={{ background: '#f3f4f6', border: 'none', padding: '0.4rem', borderRadius: '6px', cursor: 'pointer', color: '#4b5563' }}><Pencil size={16} /></button>
                        <button onClick={() => archiveClient(client)} style={{ background: '#fef2f2', border: 'none', padding: '0.4rem', borderRadius: '6px', cursor: 'pointer', color: '#dc2626' }}><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}