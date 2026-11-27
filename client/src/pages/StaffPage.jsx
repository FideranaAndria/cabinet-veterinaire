import { useEffect, useState } from 'react';
import { http } from '../api/http.js';
import { formatMoney } from '../utils/currency.js';
import MadagascarPhoneInput from '../components/MadagascarPhoneInput.jsx';
import { normalizeMadagascarPhone } from '../utils/malagasy-phone.js';
import { UserPlus, Search, Pencil, Trash2, UserX, UserCheck, X } from 'lucide-react';

export default function StaffPage() {
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [accountMode, setAccountMode] = useState('new');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [eligibleUsers, setEligibleUsers] = useState([]);
  const [eligibleUsersLoading, setEligibleUsersLoading] = useState(false);
  const [eligibleUsersError, setEligibleUsersError] = useState('');

  const [formData, setFormData] = useState({
    user_id: '',
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    password_confirmation: '',
    staff_number: '',
    staff_type: 'VETERINARIAN',
    specialty: '',
    qualification: '',
    phone: '',
    hired_on: '',
    status: 'active',
  });

  function loadStaff() {
    setLoading(true);
    http.get('/staff')
      .then(({ data }) => {
        setStaff(data.data || []);
        setError('');
      })
      .catch((err) => setError(err.response?.data?.message ?? 'Impossible de charger le personnel.'))
      .finally(() => setLoading(false));
  }

  useEffect(() => { loadStaff(); }, []);

  useEffect(() => {
    if (!showForm || (accountMode === 'new' && !editingId)) {
      setEligibleUsersLoading(false);
      setEligibleUsersError('');
      return undefined;
    }

    let active = true;
    setEligibleUsersLoading(true);
    setEligibleUsersError('');
    const params = { staff_type: formData.staff_type };
    if (editingId) params.staff_id = editingId;

    http.get('/staff/eligible-users', { params })
      .then(({ data }) => {
        if (active) setEligibleUsers(data.data || []);
      })
      .catch((err) => {
        if (active) setEligibleUsersError(err.response?.data?.message ?? 'Impossible de charger les comptes utilisateurs.');
      })
      .finally(() => {
        if (active) setEligibleUsersLoading(false);
      });

    return () => { active = false; };
  }, [showForm, formData.staff_type, editingId, accountMode]);

  function openCreate() {
    setEditingId(null);
    setAccountMode('new');
    setFormData({
      user_id: '',
      first_name: '',
      last_name: '',
      email: '',
      password: '',
      password_confirmation: '',
      staff_number: '',
      staff_type: 'VETERINARIAN',
      specialty: '',
      qualification: '',
      phone: '',
      hired_on: '',
      status: 'active',
    });
    setFormError('');
    setShowForm(true);
  }

  function openEdit(member) {
    setEditingId(member.id);
    setAccountMode('existing');
    setFormData({
      user_id: member.user_id || '',
      first_name: member.first_name || '',
      last_name: member.last_name || '',
      email: member.email || '',
      password: '',
      password_confirmation: '',
      staff_number: member.staff_number,
      staff_type: member.staff_type,
      specialty: member.specialty || '',
      qualification: member.qualification || '',
      phone: normalizeMadagascarPhone(member.phone) || member.phone || '',
      hired_on: member.hired_on?.slice(0, 10) || '',
      status: member.status,
    });
    setFormError('');
    setShowForm(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');

    if (!editingId && accountMode === 'new' && formData.password !== formData.password_confirmation) {
      setFormError('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setSaving(true);
    const profilePayload = {
      staff_number: formData.staff_number,
      staff_type: formData.staff_type,
      specialty: formData.specialty,
      qualification: formData.qualification,
      phone: formData.phone ? normalizeMadagascarPhone(formData.phone) || formData.phone : null,
      hired_on: formData.hired_on || null,
      status: formData.status,
    };

    try {
      if (editingId) {
        await http.put(`/staff/${editingId}`, {
          ...profilePayload,
          user_id: formData.user_id ? Number(formData.user_id) : null,
        });
      } else {
        const accountPayload = accountMode === 'new'
          ? {
            account_mode: 'new',
            first_name: formData.first_name,
            last_name: formData.last_name,
            email: formData.email,
            password: formData.password,
          }
          : { account_mode: 'existing', user_id: Number(formData.user_id) };
        await http.post('/staff', { ...profilePayload, ...accountPayload });
      }
      setShowForm(false);
      loadStaff();
    } catch (err) {
      setFormError(err.response?.data?.message ?? 'Erreur lors de l\'enregistrement.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(member) {
    const nextStatus = member.status === 'active' ? 'inactive' : 'active';
    if (!window.confirm(`Passer le statut de ${member.first_name} ${member.last_name} en "${nextStatus}" ?`)) return;
    try {
      await http.put(`/staff/${member.id}`, { status: nextStatus });
      loadStaff();
    } catch (err) {
      setError(err.response?.data?.message ?? 'Modification impossible.');
    }
  }

  async function deleteStaff(member) {
    if (!window.confirm(`Supprimer définitivement ${member.first_name} ${member.last_name} ?`)) return;
    try {
      await http.delete(`/staff/${member.id}`);
      loadStaff();
    } catch (err) {
      setError(err.response?.data?.message ?? 'Suppression impossible.');
    }
  }

  const filtered = staff.filter(s => 
    `${s.first_name} ${s.last_name} ${s.email} ${s.staff_number}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={{ background: '#f9fafb', minHeight: '100vh', padding: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700, color: '#111827' }}>Personnel</h1>
          <p style={{ margin: 0, color: '#6b7280', fontSize: '0.875rem' }}>
            {staff.length} membre{staff.length === 1 ? '' : 's'} enregistré{staff.length === 1 ? '' : 's'}
          </p>
        </div>
        <button 
          onClick={openCreate}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#0f766e', color: 'white', border: 'none', padding: '0.6rem 1.2rem', borderRadius: '8px', fontSize: '0.875rem', fontWeight: 600, cursor: 'pointer' }}
        >
          <UserPlus size={18} /> Nouveau membre
        </button>
      </div>

      {showForm && (
        <div style={{ background: '#fff', padding: '2rem', borderRadius: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', marginBottom: '2rem', position: 'relative' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600, color: '#111827' }}>
              {editingId ? 'Modifier le membre' : 'Nouveau membre du personnel'}
            </h2>
            <button onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6b7280' }}>
              <X size={24} />
            </button>
          </div>
          <form onSubmit={handleSubmit}>
            {!editingId && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem', fontSize: '0.875rem' }}>
                <span>Compte :</span>
                <button type="button" onClick={() => { setAccountMode('new'); setFormData({ ...formData, user_id: '' }); }} style={{ border: 'none', background: 'none', color: accountMode === 'new' ? '#0f766e' : '#6b7280', fontWeight: 600, cursor: 'pointer' }}>
                  Créer un nouveau compte
                </button>
                <button type="button" onClick={() => { setAccountMode('existing'); setFormData({ ...formData, user_id: '' }); }} style={{ border: 'none', background: 'none', color: accountMode === 'existing' ? '#0f766e' : '#6b7280', fontWeight: 600, cursor: 'pointer' }}>
                  Associer un compte existant
                </button>
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              {(!editingId && accountMode === 'new') ? (
                <>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                    Prénom
                    <input required maxLength={100} value={formData.first_name} onChange={e => setFormData({ ...formData, first_name: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                    Nom
                    <input required maxLength={100} value={formData.last_name} onChange={e => setFormData({ ...formData, last_name: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                    Adresse e-mail de connexion
                    <input type="email" autoComplete="email" required maxLength={254} value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                    Mot de passe initial (12 caractères minimum)
                    <input type="password" autoComplete="new-password" required minLength={12} maxLength={72} value={formData.password} onChange={e => setFormData({ ...formData, password: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                    Confirmer le mot de passe
                    <input type="password" autoComplete="new-password" required minLength={12} maxLength={72} value={formData.password_confirmation} onChange={e => setFormData({ ...formData, password_confirmation: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
                  </label>
                </>
              ) : (
                <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                  Compte utilisateur
                  <select required value={formData.user_id} onChange={e => setFormData({ ...formData, user_id: e.target.value })} disabled={eligibleUsersLoading} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}>
                    <option value="">{eligibleUsersLoading ? 'Chargement des comptes…' : 'Sélectionner un compte'}</option>
                    {eligibleUsers.map(user => (
                      <option key={user.id} value={user.id}>{user.first_name} {user.last_name} — {user.email}</option>
                    ))}
                  </select>
                  <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>
                    Seuls les comptes actifs avec un rôle compatible et non associés à un autre membre sont proposés.
                  </span>
                </label>
              )}
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Numéro de matricule
                <input required maxLength={40} value={formData.staff_number} onChange={e => setFormData({ ...formData, staff_number: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Type de poste
                <select value={formData.staff_type} onChange={e => setFormData({ ...formData, staff_type: e.target.value, user_id: '' })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}>
                  <option value="VETERINARIAN">Vétérinaire</option>
                  <option value="VET_ASSISTANT">Assistant vétérinaire</option>
                  <option value="ASV">ASV / Secrétaire</option>
                  <option value="ADMINISTRATIVE">Administratif</option>
                  <option value="LABORATORY">Laboratoire</option>
                </select>
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Spécialité
                <input value={formData.specialty} onChange={e => setFormData({ ...formData, specialty: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Qualification
                <input value={formData.qualification} onChange={e => setFormData({ ...formData, qualification: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Téléphone
                <MadagascarPhoneInput value={formData.phone} onChange={phone => setFormData({ ...formData, phone })} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Date d'embauche
                <input type="date" value={formData.hired_on} onChange={e => setFormData({ ...formData, hired_on: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }} />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', color: '#4b5563' }}>
                Statut
                <select value={formData.status} onChange={e => setFormData({ ...formData, status: e.target.value })} style={{ padding: '0.6rem', borderRadius: '8px', border: '1px solid #d1d5db' }}>
                  <option value="active">Actif</option>
                  <option value="inactive">Bloqué / Inactif</option>
                </select>
              </label>
            </div>
            {eligibleUsersError && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '1rem' }}>{eligibleUsersError}</p>}
            {(!editingId || accountMode === 'existing') && !eligibleUsersLoading && !eligibleUsersError && eligibleUsers.length === 0 && (
              <p style={{ color: '#b45309', fontSize: '0.875rem', marginTop: '1rem' }}>
                Aucun compte compatible disponible. Vous pouvez créer un nouveau compte avec le formulaire.
              </p>
            )}
            {formError && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '1rem' }}>{formError}</p>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '2rem' }}>
              <button type="button" onClick={() => setShowForm(false)} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#4b5563', cursor: 'pointer', fontWeight: 500 }}>Annuler</button>
              <button type="submit" disabled={saving} style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', border: 'none', background: '#0f766e', color: 'white', cursor: 'pointer', fontWeight: 600 }}>{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
            </div>
          </form>
        </div>
      )}

      {!showForm && (
        <div style={{ position: 'relative', marginBottom: '1.5rem', maxWidth: '400px' }}>
          <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
          <input 
            type="text" 
            placeholder="Rechercher un membre du personnel..." 
            value={search} 
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '10px', border: '1px solid #e5e7eb', fontSize: '0.875rem', outline: 'none' }}
          />
        </div>
      )}

      {error && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginBottom: '1rem' }}>{error}</p>}

      {!showForm && (
        <div style={{ background: '#fff', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
              <tr>
                <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Membre</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Matricule</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Poste</th>
                <th style={{ padding: '1rem', textAlign: 'left', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Statut</th>
                <th style={{ padding: '1rem', textAlign: 'right', fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((member) => (
                <tr key={member.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                  <td style={{ padding: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#f3e8ff', color: '#7e22ce', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: '0.85rem' }}>
                        {member.first_name?.[0]}{member.last_name?.[0]}
                      </div>
                      <div>
                        <div style={{ fontWeight: 600, color: '#111827' }}>{member.first_name} {member.last_name}</div>
                        <div style={{ fontSize: '0.75rem', color: '#6b7280' }}>{member.email}</div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '1rem', fontSize: '0.875rem', color: '#4b5563' }}>{member.staff_number}</td>
                  <td style={{ padding: '1rem', fontSize: '0.875rem', color: '#4b5563' }}>{member.staff_type}</td>
                  <td style={{ padding: '1rem' }}>
                    <span style={{ padding: '0.25rem 0.75rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 600, background: member.status === 'active' ? '#dcfce7' : '#fee2e2', color: member.status === 'active' ? '#166534' : '#991b1b' }}>
                      {member.status === 'active' ? 'Actif' : 'Bloqué'}
                    </span>
                  </td>
                  <td style={{ padding: '1rem', textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                      <button onClick={() => toggleStatus(member)} style={{ background: '#f3f4f6', border: 'none', padding: '0.4rem', borderRadius: '6px', cursor: 'pointer', color: '#4b5563' }} title="Bloquer / Débloquer">
                        {member.status === 'active' ? <UserX size={16} /> : <UserCheck size={16} />}
                      </button>
                      <button onClick={() => openEdit(member)} style={{ background: '#f3f4f6', border: 'none', padding: '0.4rem', borderRadius: '6px', cursor: 'pointer', color: '#4b5563' }} title="Modifier">
                        <Pencil size={16} />
                      </button>
                      <button onClick={() => deleteStaff(member)} style={{ background: '#fef2f2', border: 'none', padding: '0.4rem', borderRadius: '6px', cursor: 'pointer', color: '#dc2626' }} title="Supprimer">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#6b7280' }}>Aucun membre trouvé.</div>
          )}
        </div>
      )}
    </div>
  );
}