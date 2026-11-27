import { pool } from '../db/pool.js';

const mutatingMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const ignoredPaths = new Set(['/api/v1/auth/change-password']);

const KNOWN_RESOURCES = [
  'clients', 'animals', 'appointments', 'consultations', 'medical-records',
  'hospitalizations', 'products', 'invoices', 'notifications',
  'laboratory-requests', 'documents', 'staff', 'payment-requests',
  'messages', 'insurance', 'suppliers', 'purchase-orders', 'lots',
  'returns', 'audit-logs',
];

export function auditMutations(request, response, next) {
  if (!mutatingMethods.has(request.method) || ignoredPaths.has(request.path)) {
    next();
    return;
  }

  response.once('finish', () => {
    if (response.statusCode < 200 || response.statusCode >= 300) return;

    const fullPath = request.originalUrl.split('?')[0].toLowerCase();
    const segments = fullPath.split('/').filter(Boolean);
    
    let actionLabel = '';
    let entityType = segments.find(seg => KNOWN_RESOURCES.includes(seg)) || 'api';
    let entityId = request.params?.id || segments.find(seg => /^\d+$/.test(seg)) || response.locals.createdId || null;
    const userId = request.auth?.id || response.locals.userId || null;

    // --- TRAITEMENT SPÉCIFIQUE LOGIN / LOGOUT ---
    // On utilise .includes() pour être sûr de matcher /auth/login, /login, etc.
    if (fullPath.includes('login')) {
      actionLabel = 'Connexion';
      entityType = 'session';
      entityId = response.locals.userId || request.auth?.id || null;
    } else if (fullPath.includes('logout')) {
      actionLabel = 'Déconnexion';
      entityType = 'session';
      entityId = request.auth?.id || response.locals.userId || null;
    } else {
      // Pour les autres actions
      // On formate proprement : "POST invoices" devient "Création Facture", etc.
      let prefix = 'Action';
      if (request.method === 'POST') prefix = 'Création';
      if (request.method === 'PUT' || request.method === 'PATCH') prefix = 'Modification';
      if (request.method === 'DELETE') prefix = 'Suppression';
      
      actionLabel = `${prefix} : ${entityType}`;
    }

    const details = JSON.stringify({
      method: request.method,
      path: fullPath.slice(0, 500),
      status: response.statusCode,
    });

    void pool.execute(
      'INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
      [
        userId,
        actionLabel.slice(0, 120),
        entityType,
        entityId,
        details,
        request.ip?.slice(0, 45) ?? null,
      ],
    ).catch((error) => console.error('Échec de l’écriture dans le journal d’audit.', error));
  });

  next();
}