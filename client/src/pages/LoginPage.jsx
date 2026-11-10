import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { Lock, Mail } from 'lucide-react';

export default function LoginPage() {
  const { token, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const notice = location.state?.message;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [credentialsEnabled, setCredentialsEnabled] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  if (token) return <Navigate to={location.state?.from ?? '/'} replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    const credentials = { email, password };
    setEmail('');
    setPassword('');
    setPending(true);
    setError('');
    try {
      await login(credentials);
      navigate(location.state?.from ?? '/', { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message ?? 'Connexion impossible. Vérifiez vos identifiants.');
    } finally {
      setPending(false);
    }
  }

  return (
    <main style={{ display: 'grid', minHeight: '100vh', placeItems: 'center', padding: '2rem', background: '#f4f6f3' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(380px, 1fr) 1.2fr', width: 'min(1100px, 100%)', minHeight: '650px', background: '#fff', borderRadius: '24px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.15)', overflow: 'hidden', border: '1px solid #e5e7eb' }}>
        
        {/* FORMULAIRE (Gauche) */}
        <section style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '4rem 3rem' }}>
          <div style={{ marginBottom: '2rem' }}>
            <p style={{ margin: 0, color: '#0f766e', fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' }}>Espace Clinique</p>
            <h1 style={{ margin: '0.5rem 0 0 0', fontSize: '2rem', fontWeight: 800, color: '#111827' }}>Connexion</h1>
            <p style={{ margin: '0.5rem 0 0 0', color: '#6b7280', fontSize: '0.875rem' }}>Accédez aux dossiers et outils du cabinet.</p>
          </div>

          {notice && (
            <div style={{ padding: '1rem', background: '#f0fdfa', border: '1px solid #ccfbf1', borderRadius: '8px', color: '#0f766e', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
              {notice}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
              <span>Adresse e-mail</span>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Mail size={18} style={{ position: 'absolute', left: '12px', color: '#9ca3af' }} />
                <input 
                  id="login-email" type="email" autoComplete="off" readOnly={!credentialsEnabled} 
                  onFocus={() => setCredentialsEnabled(true)} value={email} 
                  onChange={(event) => setEmail(event.target.value)} required maxLength={254} 
                  style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '10px', border: '1px solid #d1d5db', fontSize: '0.95rem', outline: 'none' }} 
                />
              </div>
            </label>
            
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', fontWeight: 500, color: '#374151' }}>
              <span>Mot de passe</span>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Lock size={18} style={{ position: 'absolute', left: '12px', color: '#9ca3af' }} />
                <input 
                  id="login-password" type="password" autoComplete="new-password" readOnly={!credentialsEnabled} 
                  onFocus={() => setCredentialsEnabled(true)} value={password} 
                  onChange={(event) => setPassword(event.target.value)} required maxLength={72} 
                  style={{ width: '100%', padding: '0.75rem 0.75rem 0.75rem 2.5rem', borderRadius: '10px', border: '1px solid #d1d5db', fontSize: '0.95rem', outline: 'none' }} 
                />
              </div>
            </label>

            {error && <p style={{ margin: 0, padding: '0.75rem', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', color: '#dc2626', fontSize: '0.875rem' }}>{error}</p>}

            <button 
              type="submit" disabled={pending || !credentialsEnabled} 
              style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', background: '#0f766e', color: 'white', border: 'none', padding: '0.85rem', borderRadius: '10px', fontSize: '0.95rem', fontWeight: 600, cursor: pending || !credentialsEnabled ? 'not-allowed' : 'pointer', opacity: pending || !credentialsEnabled ? 0.7 : 1, marginTop: '0.5rem' }}
            >
              {pending ? 'Connexion…' : 'Se connecter'}
            </button>
          </form>
          
          <p style={{ margin: '2rem 0 0 0', textAlign: 'center', color: '#9ca3af', fontSize: '0.75rem' }}>Accès réservé à l’équipe du cabinet</p>
        </section>

        {/* LOGO (Droite) */}
        <aside style={{ display: 'grid', placeItems: 'center', padding: '3rem', background: 'linear-gradient(145deg, #e5f0e7 0%, #f3f6ef 54%, #e6f0e9 100%)', borderLeft: '1px solid #e5e7eb' }}>
          <img src="/logo.svg" alt="Cabinet Vétérinaire" style={{ width: '100%', maxWidth: '400px', height: 'auto', objectFit: 'contain', filter: 'drop-shadow(0 10px 15px rgba(0,0,0,0.1))' }} />
        </aside>
      </div>
    </main>
  );
}