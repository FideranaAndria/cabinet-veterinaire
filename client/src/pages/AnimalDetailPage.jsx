import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { http } from '../api/http.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { X } from 'lucide-react';

function localDateTime(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}
function localDate(date = new Date()) {
  return localDateTime(date).slice(0, 10);
}
const blankItem = () => ({ medication_name: '', dosage: '', route: '', posology: '', duration_days: '', quantity: '', instructions: '' });

export default function AnimalDetailPage() {
  const { id } = useParams();
  const { hasPermission } = useAuth();
  const canReadConsultations = hasPermission('consultations.read');
  const canReadActs = hasPermission('medical_acts.read');
  const canReadPrescriptions = hasPermission('prescriptions.read');
  const canReadVaccinations = hasPermission('vaccinations.read');
  const canCreateActs = hasPermission('medical_acts.create');
  const canCreatePrescriptions = hasPermission('prescriptions.create');
  const canCreateVaccinations = hasPermission('vaccinations.create');

  const [animal, setAnimal] = useState(null);
  const [consultations, setConsultations] = useState([]);
  const [acts, setActs] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [vaccinations, setVaccinations] = useState([]);
  const [products, setProducts] = useState([]);
  const [recordType, setRecordType] = useState('');
  const [recordError, setRecordError] = useState('');
  const [recordSaving, setRecordSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    http.get('/products', { params: { pageSize: 100 } }).then(({ data }) => setProducts(data.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    http.get(`/animals/${id}`).then(({ data }) => {
      if (active) setAnimal(data.data);
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message ?? 'Impossible de charger cette fiche.');
    });
    return () => { active = false; };
  }, [id, refreshKey]);

  useEffect(() => {
    if (!canReadConsultations) return;
    let active = true;
    http.get('/consultations', { params: { animal_id: id, pageSize: 50 } }).then(({ data }) => {
      if (active) setConsultations(data.data);
    }).catch(() => {});
    return () => { active = false; };
  }, [id, canReadConsultations, refreshKey]);

  useEffect(() => {
    let active = true;
    const requests = [
      canReadActs ? http.get('/medical-records/acts', { params: { animal_id: id, pageSize: 50 } }) : Promise.resolve(null),
      canReadPrescriptions ? http.get('/medical-records/prescriptions', { params: { animal_id: id, pageSize: 50 } }) : Promise.resolve(null),
      canReadVaccinations ? http.get('/medical-records/vaccinations', { params: { animal_id: id, pageSize: 50 } }) : Promise.resolve(null),
    ];
    Promise.all(requests).then(([actResponse, prescriptionResponse, vaccinationResponse]) => {
      if (!active) return;
      if (actResponse) setActs(actResponse.data.data);
      if (prescriptionResponse) setPrescriptions(prescriptionResponse.data.data);
      if (vaccinationResponse) setVaccinations(vaccinationResponse.data.data);
    }).catch(() => {});
    return () => { active = false; };
  }, [id, canReadActs, canReadPrescriptions, canReadVaccinations, refreshKey]);

  function openRecord(type) {
    const consultationId = consultations[0]?.id ?? '';
    setRecordType(type);
    setRecordError('');
    if (type === 'act') setForm({ consultation_id: consultationId, act_type: 'medical', title: '', performed_at: localDateTime(), description: '', anesthesia_protocol: '', materials_used: '', complications: '', report: '', follow_up_at: '' });
    if (type === 'prescription') setForm({ consultation_id: consultationId, valid_until: '', renewals_allowed: '0', observations: '', items: [blankItem()] });
    if (type === 'vaccination') setForm({ consultation_id: consultationId, vaccine_type: '', administered_at: localDate(), batch_number: '', next_due_at: '', reaction: '', certificate_reference: '' });
  }

  async function saveRecord(event) {
    event.preventDefault();
    setRecordSaving(true);
    setRecordError('');
    const payload = { ...form, consultation_id: Number(form.consultation_id) };
    if (recordType === 'act') {
      payload.performed_at = form.performed_at || undefined;
      payload.follow_up_at = form.follow_up_at || null;
      for (const field of ['description', 'anesthesia_protocol', 'materials_used', 'complications', 'report']) payload[field] = form[field] || null;
    } else if (recordType === 'prescription') {
      payload.valid_until = form.valid_until || null;
      payload.renewals_allowed = Number(form.renewals_allowed);
      payload.observations = form.observations || null;
      payload.items = form.items.map((item) => ({ ...item, duration_days: item.duration_days === '' ? null : Number(item.duration_days), quantity: item.quantity === '' ? null : Number(item.quantity), route: item.route || null, instructions: item.instructions || null }));
    } else {
      payload.next_due_at = form.next_due_at || null;
      for (const field of ['batch_number', 'reaction', 'certificate_reference']) payload[field] = form[field] || null;
    }

    try {
      const endpoint = recordType === 'act' ? 'acts' : recordType === 'prescription' ? 'prescriptions' : 'vaccinations';
      await http.post(`/medical-records/${endpoint}`, payload);
      setRecordType('');
      setForm(null);
      setRefreshKey((value) => value + 1);
    } catch (requestError) {
      setRecordError(requestError.response?.data?.message ?? 'Impossible d’enregistrer cet élément médical.');
    } finally {
      setRecordSaving(false);
    }
  }

  if (error) return <p style={{ color: '#dc2626', padding: '2rem' }}>{error}</p>;
  if (!animal) return <p style={{ color: '#6b7280', padding: '2rem' }}>Chargement de la fiche…</p>;

  return (
    <div style={{ background: '#f9fafb', minHeight: '100vh', padding: '2rem' }}>
      {/* HEADER */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <p style={{ margin: 0, fontSize: '0.75rem', fontWeight: 600, color: '#0f766e', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            <Link to="/animals" style={{ color: 'inherit', textDecoration: 'none' }}>ANIMAUX</Link> · FICHE MÉDICALE
          </p>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700, color: '#111827' }}>{animal.name}</h1>
          <p style={{ margin: 0, color: '#6b7280', fontSize: '0.875rem' }}>{animal.species}{animal.breed ? ` · ${animal.breed}` : ''}</p>
        </div>
        <Link to="/animals" style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#4b5563', textDecoration: 'none', fontWeight: 500 }}>Retour à la liste</Link>
      </div>

      {/* CARTES D'INFOS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
        <section style={{ background: '#fff', padding: '2rem', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6' }}>
          <h2 style={{ margin: '0 0 1rem 0', fontSize: '1.25rem', fontWeight: 600, color: '#111827' }}>Informations générales</h2>
          <dl style={{ display: 'grid', gridTemplateColumns: '100px 1fr', gap: '0.5rem', margin: 0, fontSize: '0.875rem' }}>
            <dt style={{ color: '#6b7280' }}>Sexe</dt><dd style={{ margin: 0, color: '#111827' }}>{animal.sex || '—'}</dd>
            <dt style={{ color: '#6b7280' }}>Naissance</dt><dd style={{ margin: 0, color: '#111827' }}>{animal.date_of_birth ? new Date(animal.date_of_birth).toLocaleDateString('fr-FR') : '—'}</dd>
            <dt style={{ color: '#6b7280' }}>Poids</dt><dd style={{ margin: 0, color: '#111827' }}>{animal.weight_kg ? `${animal.weight_kg} kg` : '—'}</dd>
            <dt style={{ color: '#6b7280' }}>Puce</dt><dd style={{ margin: 0, color: '#111827' }}>{animal.microchip_number || '—'}</dd>
          </dl>
        </section>
        
        <section style={{ background: '#fff', padding: '2rem', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6' }}>
          <h2 style={{ margin: '0 0 1rem 0', fontSize: '1.25rem', fontWeight: 600, color: '#111827' }}>Propriétaire(s)</h2>
          {animal.owners.length ? <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>{animal.owners.map((owner) => <li key={owner.id}><Link to={`/clients/${owner.id}`} style={{ display: 'block', padding: '0.75rem', background: '#f9fafb', borderRadius: '8px', textDecoration: 'none', color: 'inherit' }}><strong>{owner.firstName} {owner.lastName}</strong><span style={{ display: 'block', fontSize: '0.75rem', color: '#6b7280' }}>{owner.clientNumber}</span></Link></li>)}</ul> : <p style={{ color: '#6b7280', fontSize: '0.875rem' }}>Aucun propriétaire.</p>}
        </section>

        <section style={{ background: '#fff', padding: '2rem', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6' }}>
          <h2 style={{ margin: '0 0 1rem 0', fontSize: '1.25rem', fontWeight: 600, color: '#111827' }}>Suivi médical</h2>
          <dl style={{ display: 'grid', gridTemplateColumns: '100px 1fr', gap: '0.5rem', margin: 0, fontSize: '0.875rem' }}>
            <dt style={{ color: '#6b7280' }}>Antécédents</dt><dd style={{ margin: 0, color: '#111827' }}>{animal.medical_history || '—'}</dd>
            <dt style={{ color: '#6b7280' }}>Allergies</dt><dd style={{ margin: 0, color: '#111827' }}>{animal.allergies || '—'}</dd>
            <dt style={{ color: '#6b7280' }}>Pathologies</dt><dd style={{ margin: 0, color: '#111827' }}>{animal.pathologies || '—'}</dd>
          </dl>
        </section>
      </div>

      {/* HISTORIQUE CONSULTATIONS */}
      {canReadConsultations && (
        <section style={{ background: '#fff', padding: '2rem', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6', marginBottom: '1.5rem' }}>
          <h2 style={{ margin: '0 0 1.5rem 0', fontSize: '1.25rem', fontWeight: 600, color: '#111827' }}>Historique des consultations</h2>
          {consultations.length ? (
            <ol style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {consultations.map((c) => (
                <li key={c.id} style={{ padding: '1rem', background: '#f9fafb', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                    <strong style={{ color: '#111827' }}>{c.reason}</strong>
                    <time style={{ fontSize: '0.75rem', color: '#6b7280' }}>{new Date(c.consulted_at).toLocaleString('fr-FR')}</time>
                  </div>
                  <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.875rem', color: '#4b5563' }}>{c.diagnosis || c.observations || 'Compte rendu enregistré'}</p>
                  <small style={{ color: '#9ca3af' }}>Dr {c.veterinarian_first_name} {c.veterinarian_last_name}</small>
                </li>
              ))}
            </ol>
          ) : <p style={{ color: '#6b7280', fontSize: '0.875rem' }}>Aucune consultation enregistrée.</p>}
        </section>
      )}

      {/* ACTES, ORDONNANCES, VACCINS */}
      {(canReadActs || canReadPrescriptions || canReadVaccinations) && (
        <section style={{ background: '#fff', padding: '2rem', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600, color: '#111827' }}>Actes, ordonnances et vaccinations</h2>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {canCreateActs && <button style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#4b5563', fontWeight: 500, cursor: 'pointer' }} type="button" onClick={() => openRecord('act')}>＋ Acte</button>}
              {canCreatePrescriptions && <button style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#4b5563', fontWeight: 500, cursor: 'pointer' }} type="button" onClick={() => openRecord('prescription')}>＋ Ordonnance</button>}
              {canCreateVaccinations && <button style={{ padding: '0.5rem 1rem', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#4b5563', fontWeight: 500, cursor: 'pointer' }} type="button" onClick={() => openRecord('vaccination')}>＋ Vaccination</button>}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1.5rem' }}>
            {canReadActs && <div><h3 style={{ fontSize: '1rem', color: '#111827', marginBottom: '1rem' }}>Actes ({acts.length})</h3>{acts.map((a) => <article key={a.id} style={{ background: '#f9fafb', padding: '1rem', borderRadius: '8px', border: '1px solid #e5e7eb', marginBottom: '0.5rem' }}><span style={{ fontSize: '0.75rem', background: '#dbeafe', color: '#1e40af', padding: '0.2rem 0.5rem', borderRadius: '4px', marginBottom: '0.5rem', display: 'inline-block' }}>{a.act_type === 'surgical' ? 'Chirurgical' : 'Médical'}</span><strong style={{ display: 'block', color: '#111827' }}>{a.title}</strong><small style={{ color: '#6b7280' }}>{new Date(a.performed_at).toLocaleDateString('fr-FR')}</small></article>)}{acts.length === 0 && <p style={{ color: '#6b7280', fontSize: '0.875rem' }}>Aucun acte.</p>}</div>}
            
            {canReadPrescriptions && <div><h3 style={{ fontSize: '1rem', color: '#111827', marginBottom: '1rem' }}>Ordonnances ({prescriptions.length})</h3>{prescriptions.map((p) => <article key={p.id} style={{ background: '#f9fafb', padding: '1rem', borderRadius: '8px', border: '1px solid #e5e7eb', marginBottom: '0.5rem' }}><strong style={{ display: 'block', color: '#111827' }}>{p.medications || 'Ordonnance'}</strong><small style={{ color: '#6b7280' }}>{new Date(p.issued_at).toLocaleDateString('fr-FR')} · {p.status === 'active' ? 'Active' : p.status}</small>{p.status === 'active' && <Link to={`/invoices?action=create&client_id=${animal.owners[0]?.id}&animal_id=${animal.id}`} style={{ display: 'inline-block', marginTop: '0.5rem', padding: '0.25rem 0.5rem', background: '#0f766e', color: 'white', fontSize: '0.75rem', borderRadius: '4px', textDecoration: 'none' }}>💰 Facturer</Link>}</article>)}{prescriptions.length === 0 && <p style={{ color: '#6b7280', fontSize: '0.875rem' }}>Aucune ordonnance.</p>}</div>}
            
            {canReadVaccinations && <div><h3 style={{ fontSize: '1rem', color: '#111827', marginBottom: '1rem' }}>Vaccinations ({vaccinations.length})</h3>{vaccinations.map((v) => <article key={v.id} style={{ background: '#f9fafb', padding: '1rem', borderRadius: '8px', border: '1px solid #e5e7eb', marginBottom: '0.5rem' }}><strong style={{ display: 'block', color: '#111827' }}>{v.vaccine_type}</strong><small style={{ color: '#6b7280' }}>{new Date(v.administered_at).toLocaleDateString('fr-FR')}</small></article>)}{vaccinations.length === 0 && <p style={{ color: '#6b7280', fontSize: '0.875rem' }}>Aucune vaccination.</p>}</div>}
          </div>
        </section>
      )}

      {/* MODAL D'AJOUT (Acte, Ordonnance, Vaccin) */}
      {recordType && form && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', justifyContent: 'center', alignItems: 'flex-start', paddingTop: '2rem', overflowY: 'auto' }}>
          <div style={{ background: '#fff', width: '100%', maxWidth: '800px', borderRadius: '16px', padding: '2rem', margin: '0 1rem 2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>{recordType === 'act' ? 'Nouvel acte' : recordType === 'prescription' ? 'Nouvelle ordonnance' : 'Nouvelle vaccination'}</h2>
              <button onClick={() => setRecordType('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280' }}><X size={24} /></button>
            </div>
            <form onSubmit={saveRecord}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563', gridColumn: 'span 2' }}>
                  Consultation associée
                  <select required value={form.consultation_id} onChange={(e) => setForm({ ...form, consultation_id: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}>
                    <option value="">Choisir une consultation</option>
                    {consultations.map((c) => <option key={c.id} value={c.id}>{new Date(c.consulted_at).toLocaleDateString('fr-FR')} · {c.reason}</option>)}
                  </select>
                </label>
                
                {recordType === 'act' && <>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Type<select value={form.act_type} onChange={(e) => setForm({ ...form, act_type: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}><option value="medical">Médical</option><option value="surgical">Chirurgical</option></select></label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Intitulé<input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563', gridColumn: 'span 2' }}>Compte rendu<textarea rows="2" value={form.report} onChange={(e) => setForm({ ...form, report: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                </>}

                {recordType === 'prescription' && <>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563', gridColumn: 'span 2' }}>Médicament<select required value={form.items[0].medication_name} onChange={(e) => {
                    const val = e.target.value;
                    const prod = products.find(p => p.name === val);
                    setForm({ ...form, items: [{ ...form.items[0], medication_name: val, dosage: prod ? prod.category : form.items[0].dosage }] });
                  }} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}><option value="">-- Choisir --</option>{products.map(p => <option key={p.id} value={p.name}>{p.name} (Stock: {p.stock_quantity})</option>)}</select></label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563', gridColumn: 'span 2' }}>Posologie<input required value={form.items[0].posology} onChange={(e) => setForm({ ...form, items: [{ ...form.items[0], posology: e.target.value }] })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                </>}

                {recordType === 'vaccination' && <>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563', gridColumn: 'span 2' }}>Vaccin<select required value={form.vaccine_type} onChange={(e) => setForm({ ...form, vaccine_type: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}><option value="">-- Choisir --</option>{products.filter(p => p.category === 'Vaccin').map(p => <option key={p.id} value={p.name}>{p.name}</option>)}<option value="Autre">Autre</option></select></label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>Date<input type="date" required value={form.administered_at} onChange={(e) => setForm({ ...form, administered_at: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} /></label>
                </>}
              </div>
              {recordError && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '1rem' }}>{recordError}</p>}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '2rem' }}>
                <button type="button" onClick={() => setRecordType('')} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#4b5563', cursor: 'pointer', fontWeight: 500 }}>Annuler</button>
                <button type="submit" disabled={recordSaving || !form.consultation_id} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: 'none', background: '#0f766e', color: 'white', cursor: 'pointer', fontWeight: 600 }}>{recordSaving ? 'Enregistrement…' : 'Enregistrer'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}