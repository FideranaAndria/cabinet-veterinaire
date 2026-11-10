import { pool } from '../../db/pool.js';

export async function listAuditLogs(request, response) {
  const { page = 1, pageSize = 20, search, date } = request.query;
  const conditions = [];
  const values = [];

  if (search) {
    const pattern = `%${search}%`;
    conditions.push('(audit_logs.action LIKE ? OR audit_logs.entity_type LIKE ? OR users.first_name LIKE ? OR users.last_name LIKE ?)');
    values.push(pattern, pattern, pattern, pattern);
  }

  if (date) {
    conditions.push('DATE(audit_logs.created_at) = ?');
    values.push(date);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  
  // ⚠️ On force Number() pour éviter le bug MySQL
  const limit = Number(pageSize);
  const offset = (Number(page) - 1) * limit;

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM audit_logs LEFT JOIN users ON users.id = audit_logs.user_id ${where}`,
    values,
  );

  const [rows] = await pool.execute(
    `SELECT audit_logs.id, audit_logs.action, audit_logs.entity_type, audit_logs.entity_id,
            audit_logs.ip_address, audit_logs.created_at,
            users.first_name, users.last_name
     FROM audit_logs
     LEFT JOIN users ON users.id = audit_logs.user_id
     ${where}
     ORDER BY audit_logs.created_at DESC
     LIMIT ? OFFSET ?`,
    [...values, limit, offset],
  );

  response.json({
    success: true,
    data: rows,
    pagination: { 
      page: Number(page), 
      pageSize: limit, 
      total: countRows[0].total, 
      totalPages: Math.ceil(countRows[0].total / limit) 
    },
  });
}