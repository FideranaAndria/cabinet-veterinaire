import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { http } from '../api/http.js';
import MadagascarPhoneInput from '../components/MadagascarPhoneInput.jsx';
import { normalizeMadagascarPhone } from '../utils/malagasy-phone.js';
import { UserPlus, Search, Pencil, Trash2, ChevronLeft, ChevronRight, X, Plus, Minus } from 'lucide-react';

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
  
  // NOUVEAU : Tableau d'animaux
  const [animalForms, setAnimalForms] = useState([blankAnimal()]);
  const [showAnimalForm, setShowAnimalForm] = useState(false);
  
  const [formOpen, setFormOpen] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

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
    setAnimalForms([blankAnimal()]); // Réinitialiser avec 1 animal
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
      setForm({
        ...blankClient(),
        ...client,
        date_of_birth: client.date_of_birth?.slice(0, 10) ?? '',
        phone: normalizeMadagascarPhone(client.phone) || client.phone || '',
      });
      setAnimalForms([blankAnimal()]);
      setShowAnimalForm(false);
      setFormOpen(true);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message ?? 'Impossible de charger ce dossier.');
    }
  }

  // --- GESTION DES ANIMAUX MULTIPLES ---
  function addAnimalField() {
    setAnimalForms([...animalForms, blankAnimal()]);
  }

  function removeAnimalField(index) {
    const newForms = animalForms.filter((_, i) => i !== index);
    setAnimalForms(newForms.length > 0 ? newForms : [blankAnimal()]);
  }

  function updateAnimalField(index, field, value) {
    const newForms = [...animalForms];
    newForms[index][field] = value;
    setAnimalForms(newForms);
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
      phone: form.phone ? normalizeMadagascarPhone(form.phone) || form.phone : null,
      address_line: form.address_line || null,
      postal_code: form.postal_code || null,
      city: form.city || null,
      payment_method: form.payment_method || null,
      preferred_contact: form.preferred_contact,
      consent_personal_data: Boolean(form.consent_personal_data),
      consent_marketing: Boolean(form.consent_marketing),
      notes: form.notes || null,
    };

    // On envoie TOUS les animaux remplis (tableau)
    if (!editingId && showAnimalForm) {
      const validAnimals = animalForms.filter(a => a.name && a.species).map(a => ({
        ...a,
        weight_kg: a.weight_kg ? Number(a.weight_kg) : null,
        body_condition_score: a.body_condition_score ? Number(a.body_condition_score) : null,
        date_of_birth: a.date_of_birth || null,
      }));
      
      if (validAnimals.length > 0) {
        payload.animals = validAnimals; // <-- Le backend doit gérer 'animals' (tableau)
      }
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
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Téléphone
                <MadagascarPhoneInput value={form.phone} onChange={(phone) => setForm({ ...form, phone })} />
              </label>
            </div>

            {/* 2. FORMULAIRE ANIMAL (MULTIPLE) */}
            {!editingId && (
              <div style={{ marginTop: '2rem', borderTop: '1px solid #e5e7eb', paddingTop: '1.5rem' }}>
                <button type="button" onClick={() => setShowAnimalForm(!showAnimalForm)} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#f0fdfa', color: '#0f766e', border: 'none', padding: '0.6rem 1rem', borderRadius: '8px', cursor: 'pointer', fontWeight: 600, fontSize: '1rem' }}>
                  🐾 Ajouter des animaux {showAnimalForm ? '▲' : '▼'}
                </button>

                {showAnimalForm && (
                  <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                    {animalForms.map((animal, index) => (
                      <div key={index} style={{ background: '#f9fafb', padding: '1.5rem', borderRadius: '12px', border: '1px solid #e5e7eb', position: 'relative' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                          <h4 style={{ margin: 0, fontSize: '0.9rem', color: '#0f766e', fontWeight: 600 }}>Animal {index + 1}</h4>
                          {animalForms.length > 1 && (
                            <button type="button" onClick={() => removeAnimalField(index)} style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem' }}>
                              <Minus size={14} /> Retirer
                            </button>
                          )}
                        </div>
                        
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Nom <input required value={animal.name} onChange={(e) => updateAnimalField(index, 'name', e.target.value)} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Espèce <input required placeholder="Chien, chat..." value={animal.species} onChange={(e) => updateAnimalField(index, 'species', e.target.value)} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Race <input value={animal.breed} onChange={(e) => updateAnimalField(index, 'breed', e.target.value)} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Sexe <select value={animal.sex} onChange={(e) => updateAnimalField(index, 'sex', e.target.value)} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}><option value="unknown">Non renseigné</option><option value="male">Mâle</option><option value="female">Femelle</option></select></label>
                          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Date de naissance <input type="date" value={animal.date_of_birth} onChange={(e) => updateAnimalField(index, 'date_of_birth', e.target.value)} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Couleur <input value={animal.color} onChange={(e) => updateAnimalField(index, 'color', e.target.value)} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>N° Puce <input value={animal.microchip_number} onChange={(e) => updateAnimalField(index, 'microchip_number', e.target.value)} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Poids (kg) <input type="number" step="0.1" value={animal.weight_kg} onChange={(e) => updateAnimalField(index, 'weight_kg', e.target.value)} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                        </div>
                      </div>
                    ))}

                    <button type="button" onClick={addAnimalField} style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#f0fdfa', color: '#0f766e', border: '1px dashed #0f766e', padding: '0.6rem 1rem', borderRadius: '8px', cursor: 'pointer', fontWeight: 500, fontSize: '0.875rem' }}>
                      <Plus size={16} /> Ajouter un autre animal
                    </button>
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