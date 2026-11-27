import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth/AuthContext.jsx';
import AnimalDetailPage from './pages/AnimalDetailPage.jsx';
import AnimalsPage from './pages/AnimalsPage.jsx';
import ClientDetailPage from './pages/ClientDetailPage.jsx';
import ClientsPage from './pages/ClientsPage.jsx';
import ChangePasswordPage from './pages/ChangePasswordPage.jsx';
import AppointmentsPage from './pages/AppointmentsPage.jsx';
import ConsultationPage from './pages/ConsultationPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import NotificationsMenu from './components/NotificationsMenu.jsx';
import WeeklyAppointmentsChart from './components/WeeklyAppointmentsChart.jsx';
import RecordsPage from './pages/RecordsPage.jsx';
import InvoicesPage from './pages/InvoicesPage.jsx';
import InvoiceDetailPage from './pages/InvoiceDetailPage.jsx';
import ServicePricesPage from './pages/ServicePricesPage.jsx';
import { http } from './api/http.js';
import ProductsPage from './pages/ProductsPage.jsx';
import StockMovementsPage from './pages/StockMovementsPage.jsx';
import StaffPage from './pages/StaffPage.jsx';
import { formatMoney } from './utils/currency.js';
import {
  AlertTriangle,
  Boxes,
  CalendarDays,
  ClipboardList,
  CircleDollarSign,
  KeyRound,
  LayoutDashboard,
  LogOut,
  PawPrint,
  PackageSearch,
  ReceiptText,
  Stethoscope,
  Tags,
  TrendingUp,
  UserRoundPlus,
  UsersRound,
} from 'lucide-react';

const navigation = [
  { to: '/', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
  { to: '/clients', label: 'Clients', icon: UsersRound, permission: 'clients.read' },
  { to: '/animals', label: 'Animaux', icon: PawPrint, permission: 'animals.read' },
  { to: '/appointments', label: 'Rendez-vous', icon: CalendarDays, permission: 'appointments.read' },
  { to: '/invoices', label: 'Factures & Impayés', icon: ReceiptText, permission: 'invoices.read' },
  { to: '/invoices/services/prices', label: 'Tarifs', icon: Tags, permission: 'invoices.read' },
  { to: '/records/products', label: 'Produits et stock', icon: Boxes, permission: 'products.read' },
  { to: '/records/staff', label: 'Personnel', icon: Stethoscope, permission: 'staff.read' },
  { to: '/records/audit', label: 'Journal', icon: ClipboardList, permission: 'audit.read' },
];

function ProtectedLayout() {
  const { token, user, logout, hasPermission } = useAuth();
  const location = useLocation();
  if (!token) return <Navigate to="/login" state={{ from: location.pathname }} replace />;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" to="/" aria-label="Cabinet vétérinaire, accueil">
          <img className="brand-mark" src="/logo-mark.svg" alt="" />
          <span><strong>Cabinet</strong><small>VÉTÉRINAIRE</small></span>
        </Link>
        <p className="nav-caption">ESPACE CLINIQUE</p>
        <nav aria-label="Navigation principale">
          {navigation.filter((item) => !item.permission || hasPermission(item.permission)).map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => {
              const isTariffPage = item.to === '/invoices' && location.pathname.startsWith('/invoices/services/prices');
              return `nav-link${isActive && !isTariffPage ? ' active' : ''}`;
            }}>
              <item.icon className="nav-icon" aria-hidden="true" />{item.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <span className="avatar">{user?.firstName?.slice(0, 1)}{user?.lastName?.slice(0, 1)}</span>
          <span><strong>{user?.firstName} {user?.lastName}</strong><small>{user?.roles?.join(', ') || 'Utilisateur'}</small></span>
        </div>
      </aside>
      
      <main className="main-content">
        <header className="topbar app-topbar">
          <div className="topbar-context">
            <span>Cabinet vétérinaire</span>
            <small>ESPACE CLINIQUE</small>
          </div>
          <div className="topbar-actions">
          {hasPermission('notifications.read') && <NotificationsMenu />}

          <Link className="topbar-link" to="/settings/password" aria-label="Mot de passe">
            <KeyRound size={16} aria-hidden="true" /> Mot de passe
          </Link>

          <button className="topbar-logout" onClick={logout} aria-label="Déconnexion">
            <LogOut size={16} aria-hidden="true" /> Déconnexion
          </button>
          </div>
        </header>
        
        <div className="page-content" style={{ padding: '2rem' }}>
          <Outlet />
        </div>
      </main>
    </div>
  );
}

function PermissionRoute({ permission, children }) {
  const { hasPermission } = useAuth();
  if (!hasPermission(permission)) return <section className="empty-state"><p className="eyebrow">ACCÈS RESTREINT</p><h1>Permission requise</h1><p className="muted">Votre compte n’a pas accès à ce dossier.</p></section>;
  return children;
}

function DashboardPage() {
  const { user, hasPermission } = useAuth(); 
  const [indicators, setIndicators] = useState(null);
  const [loading, setLoading] = useState(true);
  const [todayAppointments, setTodayAppointments] = useState([]);

  useEffect(() => {
    if (!hasPermission('dashboard.read')) {
      setLoading(false);
      return;
    }
    http.get('/dashboard/indicators')
      .then(({ data }) => setIndicators(data.data))
      .catch(() => setIndicators(null))
      .finally(() => setLoading(false));

    const today = new Date().toISOString().slice(0, 10);
    http.get('/appointments', { params: { from: today, to: today, pageSize: 50 } })
      .then(({ data }) => setTodayAppointments(data.data))
      .catch(() => setTodayAppointments([]));
  }, [hasPermission]);

  if (loading) return <p className="muted">Chargement des indicateurs...</p>;

  const stats = indicators || {
    appointments_today: 0,
    active_hospitalizations: 0,
    active_clients: 0,
    active_animals: 0,
    low_stock_products: 0,
    outstanding_invoices: 0,
    outstanding_amount: 0,
    annual_revenue: 0,
    annual_cogs: 0,
    annual_profit: 0,
    annual_stock_value: 0,
  };

  const totalImpaye = Number(stats.outstanding_amount) || 0;

  return (
    <div style={{ background: '#f9fafb', minHeight: '100vh', padding: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700, color: '#111827' }}>Vue d'ensemble</h1>
          <p style={{ margin: 0, color: '#6b7280', fontSize: '0.875rem' }}>Bonjour {user?.firstName}, voici l'activité de votre cabinet.</p>
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <span style={{ fontSize: '0.875rem', color: '#6b7280', fontWeight: 500 }}>
            📅 {new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
          </span>
        </div>
      </div>

            {/* BANDEAU D'ALERTE RUPTURE DE STOCK */}
      {stats.low_stock_products > 0 && (
        <div style={{ 
          background: '#fef2f2', 
          border: '1px solid #fecaca', 
          borderRadius: '12px', 
          padding: '1rem 1.5rem', 
          marginBottom: '1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between', // Pour pousser le bouton à droite
          gap: '1rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ background: '#fee2e2', color: '#dc2626', padding: '0.5rem', borderRadius: '8px', display: 'flex' }}>
              <AlertTriangle size={20} />
            </div>
            <div>
              <strong style={{ display: 'block', color: '#991b1b', fontSize: '0.95rem' }}>Alerte de rupture de stock</strong>
              <span style={{ color: '#b91c1c', fontSize: '0.85rem' }}>
                {stats.low_stock_products} produit(s) sont en dessous du seuil d'alerte.
              </span>
            </div>
          </div>
         <Link 
  to="/records/products?alert=true" 
  style={{ 
    background: '#ca5b5b', 
    color: 'white', 
    padding: '0.4rem 1rem', 
    borderRadius: '6px',
    textDecoration: 'none', 
    fontSize: '0.8rem', 
    fontWeight: 600,
    whiteSpace: 'nowrap',
    transition: 'background 0.2s'
  }}
  onMouseEnter={(e) => e.target.style.background = '#ca5b5b'}
  onMouseLeave={(e) => e.target.style.background = '#991b1b'}
>
  Voir les produits
</Link>
        </div>
      )}

      {/* GRILLE UNIFIÉE DE 4 CARTES */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.5rem', marginBottom: '2rem' }}>
        
        {/* CARTE 1 : Clients */}
        <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
            <div style={{ background: '#e0f2fe', color: '#0369a1', padding: '0.75rem', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <UsersRound size={24} />
            </div>
            <p style={{ margin: 0, fontSize: '0.875rem', color: '#6b7280', fontWeight: 500 }}>Clients Actifs</p>
          </div>
          <h2 style={{ margin: 0, fontSize: '2rem', color: '#111827', fontWeight: 700 }}>{stats.active_clients}</h2>
          <p style={{ margin: '0.5rem 0 0 0', fontSize: '0.875rem', color: '#16a34a', fontWeight: 500 }}>
            ↗ {stats.active_animals} animaux suivis
          </p>
        </div>

        {/* CARTE 2 : Impayés */}
        <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
            <div style={{ background: '#fee2e2', color: '#b91c1c', padding: '0.75rem', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CircleDollarSign size={24} />
            </div>
            <p style={{ margin: 0, fontSize: '0.875rem', color: '#6b7280', fontWeight: 500 }}>Impayés en cours</p>
          </div>
          <h2 style={{ margin: 0, fontSize: '2rem', color: '#111827', fontWeight: 700 }}>{formatMoney(totalImpaye)}</h2>
          <p style={{ margin: '0.5rem 0 0 0', fontSize: '0.875rem', color: '#b91c1c', fontWeight: 500 }}>
            {stats.outstanding_invoices} factures à relancer
          </p>
        </div>

        {/* CARTE 3 : RDV du jour */}
        <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
            <div style={{ background: '#f3e8ff', color: '#7e22ce', padding: '0.75rem', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CalendarDays size={24} />
            </div>
            <p style={{ margin: 0, fontSize: '0.875rem', color: '#6b7280', fontWeight: 500 }}>Rendez-vous</p>
          </div>
          <h2 style={{ margin: 0, fontSize: '2rem', color: '#111827', fontWeight: 700 }}>{stats.appointments_today}</h2>
          <p style={{ margin: '0.5rem 0 0 0', fontSize: '0.875rem', color: '#6b7280', fontWeight: 500 }}>
            Aujourd'hui
          </p>
        </div>

        {/* CARTE 4 : Bénéfice Net */}
        <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
            <div style={{ background: stats.annual_profit >= 0 ? '#dcfce7' : '#fee2e2', color: stats.annual_profit >= 0 ? '#166534' : '#b91c1c', padding: '0.75rem', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <TrendingUp size={24} />
            </div>
            <p style={{ margin: 0, fontSize: '0.875rem', color: '#6b7280', fontWeight: 500 }}>Bénéfice Net</p>
          </div>
          <h2 style={{ margin: 0, fontSize: '2rem', color: stats.annual_profit >= 0 ? '#16a34a' : '#dc2626', fontWeight: 700 }}>
            {formatMoney(stats.annual_profit || 0)}
          </h2>
          <p style={{ margin: '0.5rem 0 0 0', fontSize: '0.875rem', color: '#6b7280', fontWeight: 500 }}>
            CA : {formatMoney(stats.annual_revenue || 0)}
          </p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.5rem', marginBottom: '2rem' }}>
        <WeeklyAppointmentsChart appointments={stats.appointments_weekly ?? []} />

        <div style={{ background: '#fff', padding: '1.5rem', borderRadius: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600, color: '#111827' }}>Aujourd'hui</h2>
            <Link to="/appointments" className="text-button" style={{ color: '#0f766e', fontSize: '0.875rem' }}>Voir</Link>
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxHeight: '250px', overflowY: 'auto' }}>
            {todayAppointments.length === 0 ? (
              <p className="muted" style={{ fontSize: '0.875rem' }}>Aucun rendez-vous aujourd'hui.</p>
            ) : (
              todayAppointments
                .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at))
                .map((rdv) => {
                  const hour = new Date(rdv.starts_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
                  const borderColor = rdv.is_emergency ? '#ef4444' : rdv.status === 'REALISE' ? '#9ca3af' : '#3b82f6';
                  const bgColor = rdv.is_emergency ? '#fef2f2' : rdv.status === 'REALISE' ? '#f9fafb' : '#eff6ff';

                  return (
                    <div key={rdv.id} style={{ display: 'flex', gap: '0.75rem', alignItems: 'stretch' }}>
                      <div style={{ width: '45px', textAlign: 'right', paddingTop: '0.5rem', flexShrink: 0 }}>
                        <strong style={{ fontSize: '0.8rem', color: '#111827' }}>{hour}</strong>
                      </div>
                      <div style={{ width: '2px', background: '#e5e7eb', position: 'relative' }}>
                        <div style={{ position: 'absolute', top: '0.6rem', left: '-4px', width: '10px', height: '10px', borderRadius: '50%', background: borderColor, border: '2px solid white' }}></div>
                      </div>
                      <div style={{ flex: 1, padding: '0.5rem 0.75rem', background: bgColor, borderRadius: '8px', borderLeft: `4px solid ${borderColor}`, fontSize: '0.8rem' }}>
                        <strong style={{ display: 'block', color: '#111827', marginBottom: '0.15rem' }}>
                          {rdv.client_first_name} {rdv.client_last_name}
                        </strong>
                        <span style={{ color: '#4b5563' }}>{rdv.reason}</span>
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        </div>
      </div>

      <h2 style={{ fontSize: '1.25rem', color: '#111827', marginBottom: '1rem', fontWeight: 600 }}>Accès rapides</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        <Link to="/appointments" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', padding: '1.5rem', background: '#fff', borderRadius: '16px', textDecoration: 'none', color: '#111827', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6' }}>
          <span style={{ fontSize: '1.5rem', marginBottom: '0.5rem', background: '#e0f2fe', padding: '0.5rem', borderRadius: '8px', color: '#0369a1' }}>
            <CalendarDays size={20} />
          </span>
          <strong style={{ display: 'block', fontSize: '1rem', marginTop: '0.5rem' }}>Nouveau rendez-vous</strong>
          <span style={{ color: '#6b7280', fontSize: '0.875rem' }}>Planifier un créneau</span>
        </Link>
        <Link to="/clients" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', padding: '1.5rem', background: '#fff', borderRadius: '16px', textDecoration: 'none', color: '#111827', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6' }}>
          <span style={{ fontSize: '1.5rem', marginBottom: '0.5rem', background: '#f0fdfa', padding: '0.5rem', borderRadius: '8px', color: '#0f766e' }}>
            <UserRoundPlus size={20} />
          </span>
          <strong style={{ display: 'block', fontSize: '1rem', marginTop: '0.5rem' }}>Dossiers clients</strong>
          <span style={{ color: '#6b7280', fontSize: '0.875rem' }}>Rechercher un client</span>
        </Link>
        <Link to="/records/products" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', padding: '1.5rem', background: '#fff', borderRadius: '16px', textDecoration: 'none', color: '#111827', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6' }}>
          <span style={{ fontSize: '1.5rem', marginBottom: '0.5rem', background: '#fef3c7', padding: '0.5rem', borderRadius: '8px', color: '#92400e' }}>
            <PackageSearch size={20} />
          </span>
          <strong style={{ display: 'block', fontSize: '1rem', marginTop: '0.5rem' }}>Produits et stock</strong>
          <span style={{ color: '#6b7280', fontSize: '0.875rem' }}>Vérifier les disponibilités</span>
        </Link>
        <Link to="/invoices" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', padding: '1.5rem', background: '#fff', borderRadius: '16px', textDecoration: 'none', color: '#111827', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6' }}>
          <span style={{ fontSize: '1.5rem', marginBottom: '0.5rem', background: '#f3e8ff', padding: '0.5rem', borderRadius: '8px', color: '#7e22ce' }}>
            <ReceiptText size={20} />
          </span>
          <strong style={{ display: 'block', fontSize: '1rem', marginTop: '0.5rem' }}>Facturation</strong>
          <span style={{ color: '#6b7280', fontSize: '0.875rem' }}>Suivre les règlements</span>
        </Link>
      </div>
    </div>
  );
}

function ComingSoonPage() {
  return <section className="empty-state"><p className="eyebrow">MODULE</p><h1>Cette phase reste à réaliser</h1><p className="muted">Les routes métier non encore livrées ne sont pas présentées comme opérationnelles.</p></section>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="clients" element={<PermissionRoute permission="clients.read"><ClientsPage /></PermissionRoute>} />
        <Route path="clients/:id" element={<PermissionRoute permission="clients.read"><ClientDetailPage /></PermissionRoute>} />
        <Route path="animals" element={<PermissionRoute permission="animals.read"><AnimalsPage /></PermissionRoute>} />
        <Route path="animals/:id" element={<PermissionRoute permission="animals.read"><AnimalDetailPage /></PermissionRoute>} />
        <Route path="appointments" element={<PermissionRoute permission="appointments.read"><AppointmentsPage /></PermissionRoute>} />
        <Route path="appointments/:id/consultation" element={<PermissionRoute permission="consultations.create"><ConsultationPage /></PermissionRoute>} />
        <Route path="invoices" element={<PermissionRoute permission="invoices.read"><InvoicesPage /></PermissionRoute>} />
        <Route path="invoices/services/prices" element={<PermissionRoute permission="invoices.read"><ServicePricesPage /></PermissionRoute>} />
        <Route path="invoices/:id" element={<PermissionRoute permission="invoices.read"><InvoiceDetailPage /></PermissionRoute>} />
        <Route path="records/products" element={<PermissionRoute permission="products.read"><ProductsPage /></PermissionRoute>} />
      <Route path="records/movements" element={<PermissionRoute permission="inventory.read"><StockMovementsPage /></PermissionRoute>} />
        <Route path="records/staff" element={<PermissionRoute permission="staff.read"><StaffPage /></PermissionRoute>} />
        <Route path="records/audit" element={<PermissionRoute permission="audit.read"><RecordsPage /></PermissionRoute>} />
        <Route path="records/:resource" element={<RecordsPage />} />
        <Route path="settings/password" element={<ChangePasswordPage />} />
        <Route path="*" element={<ComingSoonPage />} />
      </Route>
    </Routes>
  );
}