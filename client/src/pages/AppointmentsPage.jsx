import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { http } from '../api/http.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { Calendar, Plus, Search, ChevronLeft, ChevronRight } from 'lucide-react';

function localDay(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function dateTimeValue(value) {
  if (typeof value === 'string') return value.replace(' ', 'T').slice(0, 16);
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

const labels = {
  PLANIFIE: 'Planifié', CONFIRME: 'Confirmé', EN_COURS: 'En cours', REALISE: 'Réalisé', ANNULE: 'Annulé', REPORTE: 'Reporté', NO_SHOW: 'Absent',
};

export default function AppointmentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { hasPermission, user } = useAuth();
  const canCreate = hasPermission('appointments.create');
  const canUpdate = hasPermission('appointments.update');
  const canChangeStatus = hasPermission('appointments.status');
  const canCreateConsultation = hasPermission('consultations.create');
  
  const initialDate = searchParams.get('date') || localDay(new Date());
  const [day, setDay] = useState(initialDate);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [filterMyAppointments, setFilterMyAppointments] = useState(false);
  const [appointments, setAppointments] = useState([]);
  const [veterinarians, setVeterinarians] = useState([]);
  const [clients, setClients] = useState([]);
  const [animals, setAnimals] = useState([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [clientSearch, setClientSearch] = useState('');

  useEffect(() => {
    const urlDate = searchParams.get('date');
    if (urlDate && urlDate !== day) setDay(urlDate);
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    http.get('/appointments', { 
      params: { from: day, to: day, status: status || undefined, search: search || undefined, pageSize: 100 } 
    })
      .then(({ data }) => { if (active) { setAppointments(data.data); setError(''); } })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message ?? 'Impossible de charger les rendez-vous.'); });
    return () => { active = false; };
  }, [day, status, search, refreshKey]);

  useEffect(() => {
    if (!formOpen) return;
    let active = true;
    Promise.all([
      http.get('/appointments/veterinarians'),
      http.get('/clients', { params: { pageSize: 100 } }),
      http.get('/animals', { params: { pageSize: 100 } }),
    ]).then(([vetResponse, clientResponse, animalResponse]) => {
      if (!active) return;
      setVeterinarians(vetResponse.data.data);
      setClients(clientResponse.data.data);
      setAnimals(animalResponse.data.data);
    }).catch((requestError) => { if (active) setError(requestError.response?.data?.message ?? 'Impossible de charger les listes.'); });
    return () => { active = false; };
  }, [formOpen]);

  const availableAnimals = useMemo(() => animals.filter((animal) => animal.owners.some((owner) => owner.id === Number(form?.client_id))), [animals, form?.client_id]);

  const filteredClients = clients.filter(c => 
    `${c.first_name} ${c.last_name}`.toLowerCase().includes(clientSearch.toLowerCase())
  );

  const displayedAppointments = filterMyAppointments 
    ? appointments.filter(a => a.veterinarian_id === user?.id)
    : appointments;

  const now = new Date();
  const upcomingAppointments = displayedAppointments
    .filter(a => ['PLANIFIE', 'CONFIRME'].includes(a.status) && new Date(a.starts_at) > now)
    .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
  const nextAppointmentId = upcomingAppointments[0]?.id;

  function startCreate() {
    setEditingId(null);
    setClientSearch('');
    setForm({ client_id: '', animal_id: '', veterinarian_id: '', starts_at: `${day}T09:00`, ends_at: `${day}T09:30`, reason: '', is_emergency: false, notes: '' });
    setFormOpen(true);
    setError('');
  }

  useEffect(() => {
    if (searchParams.get('action') !== 'create') return;
    if (canCreate) startCreate();
    const nextSearchParams = new URLSearchParams(searchParams);
    nextSearchParams.delete('action');
    setSearchParams(nextSearchParams, { replace: true });
  }, [canCreate, searchParams, setSearchParams]);

  async function startEdit(appointment) {
    try {
      const { data } = await http.get(`/appointments/${appointment.id}`);
      setEditingId(appointment.id);
      setClientSearch(`${data.data.client_first_name} ${data.data.client_last_name}`);
      setForm({
        client_id: String(data.data.client_id), animal_id: String(data.data.animal_id),
        veterinarian_id: String(data.data.veterinarian_id), starts_at: dateTimeValue(data.data.starts_at),
        ends_at: dateTimeValue(data.data.ends_at), reason: data.data.reason,
        is_emergency: Boolean(data.data.is_emergency), notes: data.data.notes ?? '',
      });
      setFormOpen(true);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message ?? 'Impossible de charger le rendez-vous.');
    }
  }

  async function saveAppointment(event) {
    event.preventDefault();
    
    if (new Date(form.ends_at) <= new Date(form.starts_at)) {
      setError("L'heure de fin doit être postérieure à l'heure de début.");
      return;
    }

    setSaving(true);
    setError('');
    
    try {
      const payload = { ...form, client_id: Number(form.client_id), animal_id: Number(form.animal_id), veterinarian_id: Number(form.veterinarian_id), notes: form.notes || null };
      
      if (editingId) {
        await http.put(`/appointments/${editingId}`, payload);
      } else {
        await http.post('/appointments', payload);
      }
      
      setFormOpen(false);
      setRefreshKey((value) => value + 1);
      
    } catch (requestError) {
      const errorMessage = requestError.response?.data?.message || "Enregistrement impossible. Veuillez vérifier les horaires.";
      setError(errorMessage);
    } finally {
      setSaving(false);
    }
  }

  async function setAppointmentStatus(appointment, nextStatus) {
    try {
      await http.patch(`/appointments/${appointment.id}/status`, { status: nextStatus });
      setRefreshKey((value) => value + 1);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message ?? 'Modification impossible.');
    }
  }

  async function startConsultation(appointment) {
    try {
      await http.patch(`/appointments/${appointment.id}/status`, { status: 'EN_COURS' });
      navigate(`/appointments/${appointment.id}/consultation`);
    } catch (requestError) {
      setError(requestError.response?.data?.message ?? 'Impossible de démarrer la consultation.');
    }
  }

  function shiftDay(offset) {
    const next = new Date(`${day}T12:00:00`);
    next.setDate(next.getDate() + offset);
    setDay(localDay(next));
  }

  const isPastAndPending = (appointment) => {
    return ['PLANIFIE', 'CONFIRME', 'EN_COURS'].includes(appointment.status) 
      && new Date(appointment.starts_at) < new Date();
  };

  return (
    <div style={{ background: '#f9fafb', minHeight: '100vh', padding: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700, color: '#111827' }}>Rendez-vous</h1>
          <p style={{ margin: 0, color: '#6b7280', fontSize: '0.875rem' }}>
            {new Date(`${day}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>
        {canCreate && (
          <button onClick={startCreate} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#0f766e', color: 'white', border: 'none', padding: '0.6rem 1.2rem', borderRadius: '8px', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer' }}>
            <Plus size={18} /> Nouveau rendez-vous
          </button>
        )}
      </div>

      <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', background: 'white', padding: '0.25rem', borderRadius: '10px', border: '1px solid #e5e7eb' }}>
          <button onClick={() => shiftDay(-1)} style={{ background: 'none', border: 'none', padding: '0.4rem', cursor: 'pointer', color: '#6b7280' }}><ChevronLeft size={18} /></button>
          <input type="date" value={day} onChange={(event) => setDay(event.target.value)} style={{ border: 'none', background: 'transparent', fontSize: '0.875rem', color: '#111827', outline: 'none', padding: '0.4rem' }} />
          <button onClick={() => shiftDay(1)} style={{ background: 'none', border: 'none', padding: '0.4rem', cursor: 'pointer', color: '#6b7280' }}><ChevronRight size={18} /></button>
        </div>
        <button onClick={() => setDay(localDay(new Date()))} style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #e5e7eb', background: 'white', color: '#4b5563', fontSize: '0.875rem', fontWeight: 500, cursor: 'pointer' }}>Aujourd'hui</button>

        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.875rem', color: '#4b5563' }}>
          <input type="checkbox" checked={filterMyAppointments} onChange={(e) => setFilterMyAppointments(e.target.checked)} />
          Mes rendez-vous uniquement
        </label>

        <select value={status} onChange={(event) => setStatus(event.target.value)} style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #e5e7eb', background: 'white', color: '#4b5563', fontSize: '0.875rem', outline: 'none' }}>
          <option value="">Tous les statuts</option>
          {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>

        <div style={{ position: 'relative', flex: 1, maxWidth: '300px' }}>
          <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
          <input placeholder="Rechercher..." value={search} onChange={(event) => setSearch(event.target.value)} style={{ width: '100%', padding: '0.5rem 0.5rem 0.5rem 2rem', borderRadius: '8px', border: '1px solid #e5e7eb', fontSize: '0.875rem', outline: 'none' }} />
        </div>
      </div>

      {formOpen && form && (
        <div style={{ background: '#fff', padding: '2rem', borderRadius: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', marginBottom: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600, color: '#111827' }}>{editingId ? 'Modifier' : 'Nouveau rendez-vous'}</h2>
            <button onClick={() => setFormOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280' }}>×</button>
          </div>
          <form onSubmit={saveAppointment}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563', position: 'relative' }}>
                Client
                <input type="text" placeholder="Rechercher..." value={clientSearch} onChange={e => { setClientSearch(e.target.value); setForm({ ...form, client_id: '', animal_id: '' }); }} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
                {clientSearch && !form.client_id && (
                  <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px', zIndex: 10, maxHeight: '200px', overflowY: 'auto', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
                    {filteredClients.map(c => (
                      <div key={c.id} onClick={() => { setForm({ ...form, client_id: c.id, animal_id: '' }); setClientSearch(`${c.first_name} ${c.last_name}`); }} style={{ padding: '0.6rem', cursor: 'pointer', borderBottom: '1px solid #f3f4f6' }}>{c.first_name} {c.last_name}</div>
                    ))}
                  </div>
                )}
                <select required value={form.client_id} onChange={e => setForm({ ...form, client_id: e.target.value, animal_id: '' })} style={{ display: 'none' }}>
                  <option value="">Choisir</option>
                  {clients.map(c => <option key={c.id} value={c.id}>{c.first_name} {c.last_name}</option>)}
                </select>
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Animal
                <select required value={form.animal_id} onChange={(e) => setForm({ ...form, animal_id: e.target.value })} disabled={!form.client_id} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}>
                  <option value="">Choisir</option>
                  {availableAnimals.map((animal) => <option key={animal.id} value={animal.id}>{animal.name} · {animal.species}</option>)}
                </select>
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Vétérinaire
                <select required value={form.veterinarian_id} onChange={(e) => setForm({ ...form, veterinarian_id: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}>
                  <option value="">Choisir</option>
                  {veterinarians.map((vet) => <option key={vet.id} value={vet.id}>{vet.first_name} {vet.last_name}</option>)}
                </select>
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Motif
                <input required maxLength={255} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Début
                <input type="datetime-local" required value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Fin
                <input type="datetime-local" required value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                <input type="checkbox" checked={form.is_emergency} onChange={(e) => setForm({ ...form, is_emergency: e.target.checked })} />
                Urgence
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563', gridColumn: 'span 2' }}>
                Notes
                <textarea rows="2" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
            </div>
            
            {error && (
              <div style={{ padding: '1rem', background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '8px', color: '#991b1b', fontSize: '0.875rem', marginTop: '1rem' }}>
                <strong>Erreur : </strong> {error}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '2rem' }}>
              <button type="button" onClick={() => setFormOpen(false)} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#4b5563', cursor: 'pointer', fontWeight: 500 }}>Annuler</button>
              <button type="submit" disabled={saving} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: 'none', background: '#0f766e', color: 'white', cursor: 'pointer', fontWeight: 600 }}>{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
            </div>
          </form>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        {displayedAppointments.map((appointment) => {
          const isNext = appointment.id === nextAppointmentId;
          const isPast = isPastAndPending(appointment);
          const isReported = appointment.status === 'REPORTE';
          
          return (
            <div key={appointment.id} style={{
              background: '#fff',
              borderRadius: '12px',
              padding: '1rem',
              borderLeft: isNext ? '4px solid #10b981' : (isPast ? '4px solid #f59e0b' : (isReported ? '4px solid #6366f1' : '4px solid #e5e7eb')),
              boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
              display: 'flex',
              gap: '1rem',
              alignItems: 'center'
            }}>
              <div style={{ width: '60px', textAlign: 'center', borderRight: '1px solid #f3f4f6', paddingRight: '1rem' }}>
                <strong style={{ display: 'block', fontSize: '1.1rem', color: '#111827' }}>{dateTimeValue(appointment.starts_at).slice(11, 16)}</strong>
                <span style={{ fontSize: '0.75rem', color: '#9ca3af' }}>{dateTimeValue(appointment.ends_at).slice(11, 16)}</span>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                  <strong style={{ fontSize: '1rem', color: '#111827' }}>{appointment.animal_name}</strong>
                  {isNext && <span style={{ background: '#10b981', color: '#fff', padding: '0.1rem 0.4rem', borderRadius: '4px', fontSize: '0.65rem', fontWeight: 600 }}>PROCHAIN</span>}
                  {isPast && <span style={{ background: '#f59e0b', color: '#fff', padding: '0.1rem 0.4rem', borderRadius: '4px', fontSize: '0.65rem', fontWeight: 600 }}>EN RETARD</span>}
                  {isReported && <span style={{ background: '#6366f1', color: '#fff', padding: '0.1rem 0.4rem', borderRadius: '4px', fontSize: '0.65rem', fontWeight: 600 }}>À REPLANIFIER</span>}
                  {appointment.is_emergency && <span style={{ background: '#fee2e2', color: '#b91c1c', padding: '0.1rem 0.4rem', borderRadius: '4px', fontSize: '0.65rem', fontWeight: 600 }}>URGENCE</span>}
                  <span style={{ padding: '0.1rem 0.5rem', borderRadius: '9999px', fontSize: '0.7rem', fontWeight: 600, background: '#f3f4f6', color: '#4b5563' }}>{labels[appointment.status]}</span>
                </div>
                <p style={{ margin: 0, fontSize: '0.875rem', color: '#4b5563' }}>{appointment.reason} · {appointment.animal_species}</p>
                <small style={{ color: '#9ca3af' }}>{appointment.client_first_name} {appointment.client_last_name} · Dr {appointment.veterinarian_first_name} {appointment.veterinarian_last_name}</small>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                {canChangeStatus && appointment.status === 'PLANIFIE' && !isPast && <button onClick={() => setAppointmentStatus(appointment, 'CONFIRME')} style={{ padding: '0.4rem 0.8rem', borderRadius: '6px', border: '1px solid #e5e7eb', background: 'white', color: '#4b5563', fontSize: '0.75rem', fontWeight: 500, cursor: 'pointer' }}>Confirmer</button>}
                {canChangeStatus && appointment.status === 'CONFIRME' && !isPast && (
                  <button onClick={() => startConsultation(appointment)} style={{ padding: '0.4rem 0.8rem', borderRadius: '6px', border: 'none', background: '#0f766e', color: 'white', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}>🩺 Démarrer</button>
                )}
                {canCreateConsultation && appointment.status === 'EN_COURS' && !isPast && <Link to={`/appointments/${appointment.id}/consultation`} style={{ padding: '0.4rem 0.8rem', borderRadius: '6px', border: '1px solid #0f766e', background: '#f0fdfa', color: '#0f766e', fontSize: '0.75rem', fontWeight: 600, textDecoration: 'none' }}>Consultation</Link>}
                {appointment.consultation_id && <span style={{ fontSize: '0.75rem', color: '#9ca3af', fontStyle: 'italic' }}>Terminée</span>}
                {canUpdate && ['PLANIFIE', 'CONFIRME', 'REPORTE'].includes(appointment.status) && (!isPast || isReported) && <button onClick={() => startEdit(appointment)} style={{ padding: '0.4rem 0.8rem', borderRadius: '6px', border: '1px solid #e5e7eb', background: 'white', color: '#4b5563', fontSize: '0.75rem', fontWeight: 500, cursor: 'pointer' }}>{isReported ? 'Replanifier' : 'Modifier'}</button>}
                {canChangeStatus && ['PLANIFIE', 'CONFIRME'].includes(appointment.status) && !isPast && <button onClick={() => setAppointmentStatus(appointment, 'REPORTE')} style={{ padding: '0.4rem 0.8rem', borderRadius: '6px', border: '1px solid #e5e7eb', background: 'white', color: '#4b5563', fontSize: '0.75rem', fontWeight: 500, cursor: 'pointer' }}>Reporter</button>}
                {canChangeStatus && isPast && !appointment.consultation_id && <button onClick={() => setAppointmentStatus(appointment, 'NO_SHOW')} style={{ padding: '0.4rem 0.8rem', borderRadius: '6px', border: 'none', background: '#fef2f2', color: '#dc2626', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}>Absent</button>}
                {canChangeStatus && ['PLANIFIE', 'CONFIRME'].includes(appointment.status) && !isPast && <button onClick={() => setAppointmentStatus(appointment, 'ANNULE')} style={{ padding: '0.4rem 0.8rem', borderRadius: '6px', border: 'none', background: '#fef2f2', color: '#dc2626', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}>Annuler</button>}
              </div>
            </div>
          );
        })}
        {displayedAppointments.length === 0 && !error && (
          <div style={{ background: '#fff', padding: '4rem', textAlign: 'center', borderRadius: '16px', border: '1px solid #f3f4f6' }}>
            <Calendar size={48} style={{ color: '#e5e7eb', margin: '0 auto 1rem' }} />
            <h3 style={{ margin: 0, color: '#111827', fontSize: '1.25rem' }}>Aucun rendez-vous</h3>
            <p style={{ margin: '0.5rem 0 0', color: '#6b7280', fontSize: '0.875rem' }}>Choisissez une autre date ou planifiez un créneau.</p>
          </div>
        )}
      </div>
    </div>
  );
}