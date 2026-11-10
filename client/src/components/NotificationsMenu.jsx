import { useEffect, useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { http } from '../api/http.js';

export default function NotificationsMenu() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState('');
  const menuRef = useRef(null);
  const navigate = useNavigate();

  async function refresh() {
    try {
      const { data } = await http.get('/notifications', { params: { pageSize: 10 } });
      setItems(data.data);
      setUnreadCount(data.unread_count);
      setError('');
    } catch {
      setError('Impossible de charger les notifications.');
    }
  }

  useEffect(() => { void refresh(); }, []);

  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function markRead(id) {
    try { await http.patch(`/notifications/${id}/read`); await refresh(); }
    catch { setError('Impossible de mettre à jour cette notification.'); }
  }

  async function markAllRead() {
    try { await http.patch('/notifications/read-all'); await refresh(); }
    catch { setError('Impossible de mettre à jour les notifications.'); }
  }

  // NOUVEAU : Gestion du clic sur une notification
  async function handleNotificationClick(item) {
  if (!item.read_at) await markRead(item.id);
  
  if (item.entity_type === 'appointments' && item.entity_id) {
    // On récupère la date du RDV depuis l'API
    try {
      const { data } = await http.get(`/appointments/${item.entity_id}`);
      const date = data.data.starts_at.slice(0, 10); // YYYY-MM-DD
      navigate(`/appointments?date=${date}`);
    } catch {
      navigate(`/appointments`);
    }
  }
  setOpen(false);
}
  return (
    <div className="notifications-menu" ref={menuRef} style={{ position: 'relative' }}>
      <button 
        className="icon-button" 
        type="button" 
        aria-label="Notifications"
        aria-expanded={open} 
        onClick={() => { const next = !open; setOpen(next); if (next) void refresh(); }}
        style={{ position: 'relative', background: 'none', border: 'none', cursor: 'pointer', padding: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
          <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
        </svg>
        
        {unreadCount > 0 && (
          <span style={{ 
            position: 'absolute', top: '0px', right: '0px', 
            background: '#ef4444', color: 'white', fontSize: '0.65rem', fontWeight: 'bold', 
            borderRadius: '50%', width: '18px', height: '18px', display: 'flex', 
            alignItems: 'center', justifyContent: 'center' 
          }}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <section 
          className="notifications-popover" 
          style={{ 
            position: 'absolute', top: '100%', right: 0, marginTop: '0.5rem', 
            width: '320px', background: 'white', borderRadius: '8px', 
            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
            border: '1px solid #e5e7eb', zIndex: 50, overflow: 'hidden'
          }}
        >
          <div style={{ padding: '1rem', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>Notifications</strong>
            {unreadCount > 0 && (
              <button className="text-button" type="button" onClick={markAllRead} style={{ fontSize: '0.8rem', color: '#0f766e' }}>
                Tout lire
              </button>
            )}
          </div>
          
          <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
            {error && <p className="form-error" style={{ padding: '1rem' }}>{error}</p>}
            {items.length === 0 && !error && <p className="muted" style={{ padding: '1rem' }}>Aucune notification.</p>}
            
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {items.map((item) => (
                <li 
                  key={item.id} 
                  onClick={() => handleNotificationClick(item)}
                  style={{ 
                    padding: '1rem', 
                    borderBottom: '1px solid #f3f4f6', 
                    background: item.read_at ? 'white' : '#f0fdfa',
                    cursor: item.entity_type === 'appointments' ? 'pointer' : 'default'
                  }}
                  onMouseEnter={(e) => { if (item.entity_type === 'appointments') e.currentTarget.style.background = '#e6fffa'; }}
                  onMouseLeave={(e) => { if (item.entity_type === 'appointments') e.currentTarget.style.background = item.read_at ? 'white' : '#f0fdfa'; }}
                >
                  <strong style={{ display: 'block', fontSize: '0.9rem', marginBottom: '0.25rem' }}>{item.title}</strong>
                  <p style={{ margin: 0, fontSize: '0.85rem', color: '#4b5563' }}>{item.message}</p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem' }}>
                    <time style={{ fontSize: '0.75rem', color: '#9ca3af' }}>{new Date(item.created_at).toLocaleString()}</time>
                    {!item.read_at && (
                      <button className="text-button" type="button" onClick={(e) => { e.stopPropagation(); markRead(item.id); }} style={{ fontSize: '0.75rem', color: '#0f766e' }}>
                        Marquer comme lue
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}