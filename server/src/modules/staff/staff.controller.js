import bcrypt from 'bcryptjs';
import { env } from '../../config/env.js';
import { pool } from '../../db/pool.js';
import { HttpError } from '../../utils/http-error.js';

const requiredRoles = {
  VETERINARIAN: ['VETERINAIRE'],
  VET_ASSISTANT: ['VETERINAIRE_ASSISTANT'],
  ASV: ['ASV'],
  ADMINISTRATIVE: ['ASSISTANT_ADMINISTRATIF', 'DIRECTION', 'ADMIN'],
  LABORATORY: ['LABORATOIRE'],
};

export async function listEligibleStaffUsers(request, response) {
  const { staff_type: staffType, staff_id: staffId } = request.query;
  const roles = requiredRoles[staffType];
  const excludedProfile = staffId ? 'AND staff_profiles.id <> ?' : '';
  const activeCondition = staffId
    ? 'AND (users.is_active = TRUE OR users.id = (SELECT user_id FROM staff_profiles WHERE id = ?))'
    : 'AND users.is_active = TRUE';
  const values = staffId ? [...roles, staffId, staffId] : roles;
  const [rows] = await pool.execute(
    `SELECT users.id, users.first_name, users.last_name, users.email
     FROM users
     JOIN user_roles ON user_roles.user_id = users.id
     JOIN roles ON roles.id = user_roles.role_id
     WHERE roles.name IN (${roles.map(() => '?').join(', ')})
       ${activeCondition}
       AND NOT EXISTS (
         SELECT 1 FROM staff_profiles
         WHERE staff_profiles.user_id = users.id ${excludedProfile}
       )
     GROUP BY users.id, users.first_name, users.last_name, users.email
     ORDER BY users.last_name, users.first_name`,
    values,
  );
  response.json({ success: true, data: rows });
}

export async function listStaffProfiles(request, response) {
  const { page, pageSize, staff_type: staffType, search } = request.query;
  const conditions = [];
  const filters = [];

  if (staffType) { conditions.push('staff_profiles.staff_type = ?'); filters.push(staffType); }
  if (search) {
    const pattern = `%${search}%`;
    conditions.push('(users.first_name LIKE ? OR users.last_name LIKE ? OR users.email LIKE ? OR staff_profiles.staff_number LIKE ?)');
    filters.push(pattern, pattern, pattern, pattern);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * pageSize;

  const [counts] = await pool.execute(`SELECT COUNT(*) AS total FROM staff_profiles JOIN users ON users.id = staff_profiles.user_id ${where}`, filters);
  const [rows] = await pool.execute(
    `SELECT staff_profiles.id, staff_profiles.user_id, staff_profiles.staff_number, staff_profiles.staff_type,
            staff_profiles.specialty, staff_profiles.qualification, staff_profiles.phone, staff_profiles.hired_on,
            staff_profiles.status, staff_profiles.notes, users.email, users.first_name, users.last_name, users.is_active
     FROM staff_profiles JOIN users ON users.id = staff_profiles.user_id ${where}
     ORDER BY users.last_name, users.first_name LIMIT ? OFFSET ?`, [...filters, pageSize, offset],
  );

  response.json({ success: true, data: rows, pagination: { page, pageSize, total: counts[0].total, totalPages: Math.ceil(counts[0].total / pageSize) } });
}
export async function deleteStaff(request, response) {
  const [result] = await pool.execute('DELETE FROM staff_profiles WHERE id = ?', [request.params.id]);
  if (result.affectedRows === 0) throw new HttpError(404, 'Membre introuvable.');
  response.json({ success: true });
}

export async function createStaffProfile(request, response) {
  const body = request.body;
  const passwordHash = body.account_mode === 'new'
    ? await bcrypt.hash(body.password, env.BCRYPT_ROUNDS)
    : null;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    let userId = body.user_id;
    if (body.account_mode === 'new') {
      const [existingUsers] = await connection.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [body.email]);
      if (existingUsers.length) throw new HttpError(409, 'Cette adresse e-mail est déjà associée à un compte.');

      const [userResult] = await connection.execute(
        'INSERT INTO users (email, password_hash, first_name, last_name) VALUES (?, ?, ?, ?)',
        [body.email, passwordHash, body.first_name, body.last_name],
      );
      userId = userResult.insertId;

      const roleName = requiredRoles[body.staff_type][0];
      const [roleRows] = await connection.execute('SELECT id FROM roles WHERE name = ? LIMIT 1', [roleName]);
      if (!roleRows.length) throw new Error(`Le rôle ${roleName} est absent de la base de données.`);
      await connection.execute(
        'INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)',
        [userId, roleRows[0].id],
      );
    } else {
      const [users] = await connection.execute('SELECT id, is_active FROM users WHERE id = ? LIMIT 1', [userId]);
      if (!users.length) throw new HttpError(422, 'Utilisateur introuvable.');
      if (!users[0].is_active) throw new HttpError(422, 'Ce compte utilisateur est inactif.');

      const [roles] = await connection.execute(
        `SELECT roles.name FROM user_roles JOIN roles ON roles.id = user_roles.role_id WHERE user_roles.user_id = ?`,
        [userId],
      );
      if (!roles.some((role) => requiredRoles[body.staff_type].includes(role.name))) {
        throw new HttpError(422, 'Le rôle de l’utilisateur ne correspond pas au type de personnel.');
      }
    }

    const [result] = await connection.execute(
      `INSERT INTO staff_profiles
        (user_id, staff_number, staff_type, specialty, qualification, phone, hired_on, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        body.staff_number,
        body.staff_type,
        body.specialty ?? null,
        body.qualification ?? null,
        body.phone ?? null,
        body.hired_on ?? null,
        body.status ?? 'active',
        body.notes ?? null,
      ],
    );
    if (body.status === 'inactive') {
      await connection.execute('UPDATE users SET is_active = FALSE WHERE id = ?', [userId]);
      await connection.execute(
        'UPDATE user_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ? AND revoked_at IS NULL',
        [userId],
      );
    }
    await connection.commit();
    response.status(201).json({
      success: true,
      data: { id: result.insertId, user_id: userId, staff_type: body.staff_type, staff_number: body.staff_number },
    });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function updateStaffProfile(request, response) {
  const body = request.body;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [profiles] = await connection.execute(
      'SELECT user_id, staff_type, status FROM staff_profiles WHERE id = ? LIMIT 1 FOR UPDATE',
      [request.params.id],
    );
    if (!profiles.length) throw new HttpError(404, 'Profil du personnel introuvable.');

    const previousUserId = profiles[0].user_id;
    const targetUserId = body.user_id ?? previousUserId;
    const targetStaffType = body.staff_type ?? profiles[0].staff_type;
    const accountChanged = body.user_id !== undefined && Number(body.user_id) !== Number(previousUserId);

    if (accountChanged || body.staff_type) {
      const [users] = await connection.execute('SELECT is_active FROM users WHERE id = ? LIMIT 1', [targetUserId]);
      if (!users.length) throw new HttpError(422, 'Utilisateur introuvable.');
      if (accountChanged && !users[0].is_active) throw new HttpError(422, 'Ce compte utilisateur est inactif.');

      const [roles] = await connection.execute(
        `SELECT roles.name FROM user_roles JOIN roles ON roles.id = user_roles.role_id WHERE user_roles.user_id = ?`,
        [targetUserId],
      );
      if (!roles.some((role) => requiredRoles[targetStaffType].includes(role.name))) {
        throw new HttpError(422, 'Le rôle de l’utilisateur ne correspond pas au type de personnel.');
      }
    }

    const fields = Object.keys(body);
    const [result] = await connection.execute(
      `UPDATE staff_profiles SET ${fields.map((field) => `${field} = ?`).join(', ')} WHERE id = ?`,
      [...fields.map((field) => body[field] ?? null), request.params.id],
    );
    if (!result.affectedRows) throw new HttpError(404, 'Profil du personnel introuvable.');

    if (accountChanged || body.status !== undefined) {
      const targetStatus = body.status ?? profiles[0].status;
      const isActive = targetStatus === 'active';
      await connection.execute('UPDATE users SET is_active = ? WHERE id = ?', [isActive, targetUserId]);
      if (!isActive) {
        await connection.execute(
          'UPDATE user_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ? AND revoked_at IS NULL',
          [targetUserId],
        );
      }
    }

    await connection.commit();
    response.json({ success: true, data: { id: Number(request.params.id), ...body } });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
