import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { ShieldAlert } from 'lucide-react';

export default function ChangePasswordPage() {
  const { changePassword } = useAuth();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    if (newPassword !== confirmation) {
      setError('Les deux nouveaux mots de passe ne correspondent pas.');
      return;
    }

    setPending(true);
    try {
      await changePassword(currentPassword, newPassword);
      navigate('/login', { replace: true, state: { message: 'Mot de passe modifié. Connectez-vous avec le nouveau.' } });
    } catch (requestError) {
      setError(requestError.response?.data?.message ?? 'Impossible de modifier le mot de passe.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div style={{ background: '#f9fafb', minHeight: '100vh', padding: '2rem' }}>
      <div style={{ maxWidth: '600px', margin: '0 auto' }}>
        
        {/* HEADER */}
        <div style={{ marginBottom: '2rem' }}>
          <p style={{ margin: 0, color: '#0f766e', fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' }}>Sécurité du compte</p>
          <h1 style={{ margin: '0.5rem 0 0 0', fontSize: '1.75rem', fontWeight: 700, color: '#111827' }}>Changer le mot de passe</h1>
          <p style={{ margin: '0.5rem 0 0 0', color: '#6b7280', fontSize: '0.875rem' }}>Choisissez au moins 12 caractères. Toutes les sessions actives seront fermées.</p>
        </div>

        {/* CARTE FORMULAIRE */}
        <div style={{ background: '#fff', padding: '2rem', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6' }}>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '1rem', background: '#f0fdfa', borderRadius: '8px', border: '1px solid #ccfbf1', marginBottom: '1.5rem' }}>
            <ShieldAlert size={20} style={{ color: '#0f766e', flexShrink: 0 }} />
            <p style={{ margin: 0, fontSize: '0.875rem', color: '#0f766e', fontWeight: 500 }}>Pour des raisons de sécurité, vous devrez vous reconnecter après cette opération.</p>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
              Mot de passe actuel
              <input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required maxLength={72} style={{ padding: '0.75rem', borderRadius: '10px', border: '1px solid #d1d5db', fontSize: '0.95rem', outline: 'none' }} />
            </label>
            
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
              Nouveau mot de passe
              <input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required minLength={12} maxLength={72} style={{ padding: '0.75rem', borderRadius: '10px', border: '1px solid #d1d5db', fontSize: '0.95rem', outline: 'none' }} />
            </label>
            
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
              Confirmer le nouveau mot de passe
              <input type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required minLength={12} maxLength={72} style={{ padding: '0.75rem', borderRadius: '10px', border: '1px solid #d1d5db', fontSize: '0.95rem', outline: 'none' }} />
            </label>

            {error && <p style={{ margin: 0, padding: '0.75rem', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', color: '#dc2626', fontSize: '0.875rem' }}>{error}</p>}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1rem' }}>
              <Link to="/" style={{ padding: '0.75rem 1.5rem', borderRadius: '8px', border: '1px solid #d1d5db', background: 'white', color: '#4b5563', textDecoration: 'none', fontWeight: 500, fontSize: '0.875rem', display: 'inline-flex', alignItems: 'center' }}>
                Annuler
              </Link>
              <button type="submit" disabled={pending} style={{ padding: '0.75rem 1.5rem', borderRadius: '8px', border: 'none', background: '#0f766e', color: 'white', cursor: pending ? 'not-allowed' : 'pointer', fontWeight: 600, fontSize: '0.875rem', opacity: pending ? 0.7 : 1 }}>
                {pending ? 'Modification…' : 'Changer le mot de passe'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}