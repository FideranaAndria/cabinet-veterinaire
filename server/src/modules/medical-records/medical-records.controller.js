import { pool } from '../../db/pool.js';
import { HttpError } from '../../utils/http-error.js';

const actFields = ['act_type', 'title', 'performed_at', 'description', 'anesthesia_protocol', 'materials_used', 'complications', 'report', 'follow_up_at'];
const vaccinationFields = ['vaccine_type', 'administered_at', 'batch_number', 'next_due_at', 'reaction', 'certificate_reference'];

function sqlDateTime(value) {
  return value ? value.replace('T', ' ') + ':00' : null;
}

async function consultationContext(id, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT id, client_id, animal_id, veterinarian_id FROM consultations WHERE id = ? LIMIT 1`,
    [id],
  );
  if (!rows[0]) throw new HttpError(404, 'Consultation introuvable.');
  return rows[0];
}

function filterQuery(query, dateColumn) {
  const conditions = [];
  const values = [];
  if (query.animal_id) { conditions.push('animal_id = ?'); values.push(query.animal_id); }
  if (query.consultation_id) { conditions.push('consultation_id = ?'); values.push(query.consultation_id); }
  if (query.from) { conditions.push(`${dateColumn} >= ?`); values.push(`${query.from} 00:00:00`); }
  if (query.to) { conditions.push(`${dateColumn} < DATE_ADD(?, INTERVAL 1 DAY)`); values.push(`${query.to} 00:00:00`); }
  return { where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '', values };
}

async function restorePrescriptionStock(connection, prescriptionId, userId, reason) {
  const [items] = await connection.execute(
    'SELECT product_id, medication_name, quantity FROM prescription_items WHERE prescription_id = ?',
    [prescriptionId],
  );

  for (const item of items) {
    let productId = item.product_id == null ? null : Number(item.product_id);
    if (productId === null) {
      const [legacyProducts] = await connection.execute(
        'SELECT id FROM products WHERE name = ? FOR UPDATE',
        [item.medication_name],
      );
      if (legacyProducts.length > 1) {
        throw new HttpError(409, 'Un ancien médicament correspond à plusieurs produits. Régularisez le stock avant cette opération.');
      }
      productId = legacyProducts[0]?.id ?? null;
    }
    if (productId === null) continue;

    const [products] = await connection.execute('SELECT id FROM products WHERE id = ? FOR UPDATE', [productId]);
    if (products.length === 0) throw new HttpError(409, 'Le produit lié à cette ordonnance est introuvable.');
    const quantity = Number(item.quantity) || 1;
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new HttpError(409, 'Un ancien médicament a une quantité incompatible avec le stock. Régularisez-le avant cette opération.');
    }
    await connection.execute(
      `INSERT INTO inventory_movements (product_id, movement_type, quantity, reason, performed_by)
       VALUES (?, 'ENTRY', ?, ?, ?)`,
      [productId, quantity, reason, userId],
    );
    await connection.execute(
      'UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?',
      [quantity, productId],
    );
  }
}

async function savePrescriptionItems(connection, prescriptionId, items, userId) {
  for (const item of items) {
    const quantity = Number(item.quantity) || 1;
    const [products] = await connection.execute(
      `SELECT id, name, stock_quantity FROM products
       WHERE id = ? AND deleted_at IS NULL AND status = 'active' FOR UPDATE`,
      [item.product_id],
    );
    if (products.length === 0) throw new HttpError(422, 'Le produit sélectionné est introuvable ou inactif.');
    const product = products[0];
    if (Number(product.stock_quantity) < quantity) {
      throw new HttpError(409, `Stock insuffisant pour ${product.name}. Disponible: ${product.stock_quantity}`);
    }

    await connection.execute(
      `INSERT INTO prescription_items (prescription_id, product_id, medication_name, dosage, route, posology, duration_days, quantity, instructions)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [prescriptionId, item.product_id, product.name, item.dosage, item.route ?? null, item.posology,
        item.duration_days ?? null, item.quantity ?? null, item.instructions ?? null],
    );
    await connection.execute(
      `INSERT INTO inventory_movements (product_id, movement_type, quantity, reason, performed_by)
       VALUES (?, 'EXIT', ?, 'Réservation sur ordonnance', ?)`,
      [product.id, quantity, userId],
    );
    await connection.execute(
      'UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?',
      [quantity, product.id],
    );
  }
}

async function listRecords(request, response, table, columns, dateColumn) {
  const { page, pageSize } = request.query;
  const { where, values } = filterQuery(request.query, dateColumn);
  const offset = (page - 1) * pageSize;
  const [countRows] = await pool.execute(`SELECT COUNT(*) AS total FROM ${table} ${where}`, values);
  const [rows] = await pool.execute(
    `SELECT ${columns} FROM ${table} ${where} ORDER BY ${dateColumn} DESC LIMIT ? OFFSET ?`,
    [...values, pageSize, offset],
  );
  response.json({ success: true, data: rows, pagination: { page, pageSize, total: countRows[0].total, totalPages: Math.ceil(countRows[0].total / pageSize) } });
}

export async function listMedicalActs(request, response) {
  return listRecords(
    request, response, 'medical_acts',
    'id, consultation_id, client_id, animal_id, veterinarian_id, act_type, title, performed_at, description, anesthesia_protocol, materials_used, complications, report, follow_up_at',
    'performed_at',
  );
}

export async function createMedicalAct(request, response) {
  const consultation = await consultationContext(request.body.consultation_id);
  const fields = Object.keys(request.body).filter((field) => actFields.includes(field));
  const values = fields.map((field) => ['performed_at', 'follow_up_at'].includes(field) ? sqlDateTime(request.body[field]) : request.body[field]);
  const [result] = await pool.execute(
    `INSERT INTO medical_acts (consultation_id, client_id, animal_id, veterinarian_id, ${fields.join(', ')}, created_by)
     VALUES (?, ?, ?, ?, ${fields.map(() => '?').join(', ')}, ?)`,
    [consultation.id, consultation.client_id, consultation.animal_id, consultation.veterinarian_id, ...values, request.auth.id],
  );
  response.status(201).json({ success: true, data: { id: result.insertId, consultation_id: consultation.id, animal_id: consultation.animal_id } });
}

export async function updateMedicalAct(request, response) {
  const fields = Object.keys(request.body).filter((field) => actFields.includes(field));
  const values = fields.map((field) => ['performed_at', 'follow_up_at'].includes(field) ? sqlDateTime(request.body[field]) : request.body[field]);
  const [result] = await pool.execute(
    `UPDATE medical_acts SET ${fields.map((field) => `${field} = ?`).join(', ')} WHERE id = ?`,
    [...values, request.params.id],
  );
  if (result.affectedRows === 0) {
    const [rows] = await pool.execute('SELECT id FROM medical_acts WHERE id = ?', [request.params.id]);
    if (rows.length === 0) throw new HttpError(404, 'Act médical introuvable.');
  }
  response.json({ success: true, message: 'Acte médical mis à jour.' });
}

export async function deleteMedicalAct(request, response) {
  const [result] = await pool.execute('DELETE FROM medical_acts WHERE id = ?', [request.params.id]);
  if (result.affectedRows === 0) throw new HttpError(404, 'Acte médical introuvable.');
  response.json({ success: true, message: 'Acte médical supprimé.' });
}

// --- MODIFIÉ : On récupère aussi les items avec la quantité ---
export async function listPrescriptions(request, response) {
  const { page, pageSize } = request.query;
  const { where, values } = filterQuery(request.query, 'issued_at');
  const offset = (page - 1) * pageSize;
  const [countRows] = await pool.execute(`SELECT COUNT(*) AS total FROM prescriptions ${where}`, values);
  
  const [rows] = await pool.execute(
    `SELECT p.id, p.consultation_id, p.client_id, p.animal_id, p.veterinarian_id, p.issued_at, p.valid_until,
            p.renewals_allowed, p.status, p.observations, p.created_at,
            (SELECT GROUP_CONCAT(medication_name ORDER BY id SEPARATOR ', ')
             FROM prescription_items WHERE prescription_id = p.id) AS medications
     FROM prescriptions p
     ${where}
     ORDER BY p.issued_at DESC LIMIT ? OFFSET ?`,
    [...values, pageSize, offset],
  );

  // Pour chaque ordonnance, on récupère ses items (avec la quantité)
  for (const prescription of rows) {
    const [items] = await pool.execute(
      `SELECT id, product_id, medication_name, dosage, route, posology, duration_days, quantity, instructions
       FROM prescription_items WHERE prescription_id = ?`,
      [prescription.id],
    );
    prescription.items = items;
  }

  response.json({ 
    success: true, 
    data: rows, 
    pagination: { page, pageSize, total: countRows[0].total, totalPages: Math.ceil(countRows[0].total / pageSize) } 
  });
}

export async function createPrescription(request, response) {
  const connection = await pool.getConnection();
  let prescriptionId;
  try {
    await connection.beginTransaction();
    const consultation = await consultationContext(request.body.consultation_id, connection);
    const [result] = await connection.execute(
      `INSERT INTO prescriptions (consultation_id, client_id, animal_id, veterinarian_id, valid_until, renewals_allowed, observations, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [consultation.id, consultation.client_id, consultation.animal_id, consultation.veterinarian_id,
        request.body.valid_until ?? null, request.body.renewals_allowed, request.body.observations ?? null, request.auth.id],
    );
    prescriptionId = result.insertId;
    await savePrescriptionItems(connection, prescriptionId, request.body.items, request.auth.id);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  
  response.status(201).json({ success: true, data: await getPrescriptionRecord(prescriptionId) });
}

export async function updatePrescription(request, response) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [prescriptions] = await connection.execute(
      'SELECT id, status FROM prescriptions WHERE id = ? FOR UPDATE',
      [request.params.id],
    );
    if (prescriptions.length === 0) throw new HttpError(404, 'Ordonnance introuvable.');
    if (prescriptions[0].status !== 'active') {
      throw new HttpError(409, 'Seule une ordonnance active peut être modifiée.');
    }

    await restorePrescriptionStock(connection, request.params.id, request.auth.id, 'Correction ordonnance (anciennes lignes)');
    await connection.execute('DELETE FROM prescription_items WHERE prescription_id = ?', [request.params.id]);
    await savePrescriptionItems(connection, request.params.id, request.body.items, request.auth.id);
    await connection.execute(
      'UPDATE prescriptions SET valid_until = ?, renewals_allowed = ?, observations = ? WHERE id = ?',
      [request.body.valid_until, request.body.renewals_allowed, request.body.observations, request.params.id],
    );
    await connection.commit();
    response.json({ success: true, data: await getPrescriptionRecord(request.params.id) });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function getPrescriptionRecord(id, executor = pool) {
  const [prescriptions] = await executor.execute(
    `SELECT id, consultation_id, client_id, animal_id, veterinarian_id, issued_at, valid_until,
            renewals_allowed, status, observations, created_at
     FROM prescriptions WHERE id = ? LIMIT 1`,
    [id],
  );
  if (!prescriptions[0]) return null;
  const [items] = await executor.execute(
    `SELECT id, product_id, medication_name, dosage, route, posology, duration_days, quantity, instructions
     FROM prescription_items WHERE prescription_id = ? ORDER BY id`,
    [id],
  );
  return { ...prescriptions[0], items };
}

export async function getPrescription(request, response) {
  const prescription = await getPrescriptionRecord(request.params.id);
  if (!prescription) throw new HttpError(404, 'Ordonnance introuvable.');
  response.json({ success: true, data: prescription });
}

export async function updatePrescriptionStatus(request, response) {
  const [rows] = await pool.execute('SELECT status FROM prescriptions WHERE id = ? LIMIT 1', [request.params.id]);
  if (rows.length === 0) throw new HttpError(404, 'Ordonnance introuvable.');
  const transitions = { active: ['dispensed', 'expired'], dispensed: [], expired: [], cancelled: [] };
  if (!transitions[rows[0].status].includes(request.body.status)) throw new HttpError(409, 'Cette transition de statut est interdite.');
  await pool.execute('UPDATE prescriptions SET status = ? WHERE id = ?', [request.body.status, request.params.id]);
  response.json({ success: true, data: await getPrescriptionRecord(request.params.id) });
}

// --- NOUVELLE FONCTION : Annuler une ordonnance et restaurer le stock ---
export async function cancelPrescription(request, response) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    
    // 1. Récupérer l'ordonnance et ses items
    const [prescriptions] = await connection.execute(
      'SELECT id, status FROM prescriptions WHERE id = ? FOR UPDATE',
      [request.params.id]
    );
    if (prescriptions.length === 0) throw new HttpError(404, 'Ordonnance introuvable.');
    if (prescriptions[0].status === 'cancelled') throw new HttpError(422, 'Ordonnance déjà annulée.');
    if (prescriptions[0].status !== 'active') throw new HttpError(422, 'Seule une ordonnance active peut être annulée.');

    await restorePrescriptionStock(connection, request.params.id, request.auth.id, 'Annulation d’ordonnance');

    // 3. Changer le statut
    await connection.execute(
      'UPDATE prescriptions SET status = ? WHERE id = ?',
      ['cancelled', request.params.id]
    );

    await connection.commit();
    response.json({ success: true, message: 'Ordonnance annulée et stock restauré.' });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function deletePrescription(request, response) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [prescriptions] = await connection.execute(
      'SELECT id, status FROM prescriptions WHERE id = ? FOR UPDATE',
      [request.params.id],
    );
    if (prescriptions.length === 0) throw new HttpError(404, 'Ordonnance introuvable.');
    if (['active', 'expired'].includes(prescriptions[0].status)) {
      await restorePrescriptionStock(connection, request.params.id, request.auth.id, 'Suppression d’ordonnance');
    }
    await connection.execute('DELETE FROM prescription_items WHERE prescription_id = ?', [request.params.id]);
    await connection.execute('DELETE FROM prescriptions WHERE id = ?', [request.params.id]);
    await connection.commit();
    response.json({ success: true, message: 'Ordonnance supprimée.' });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function listVaccinations(request, response) {
  return listRecords(
    request, response, 'vaccinations',
    'id, consultation_id, client_id, animal_id, veterinarian_id, vaccine_type, administered_at, batch_number, next_due_at, reaction, certificate_reference',
    'administered_at',
  );
}

export async function createVaccination(request, response) {
  const consultation = await consultationContext(request.body.consultation_id);
  const fields = Object.keys(request.body).filter((field) => vaccinationFields.includes(field));
  const [result] = await pool.execute(
    `INSERT INTO vaccinations (consultation_id, client_id, animal_id, veterinarian_id, ${fields.join(', ')}, created_by)
     VALUES (?, ?, ?, ?, ${fields.map(() => '?').join(', ')}, ?)`,
    [consultation.id, consultation.client_id, consultation.animal_id, consultation.veterinarian_id,
      ...fields.map((field) => request.body[field] ?? null), request.auth.id],
  );
  response.status(201).json({ success: true, data: { id: result.insertId, consultation_id: consultation.id, animal_id: consultation.animal_id } });
}

export async function updateVaccination(request, response) {
  const [existing] = await pool.execute('SELECT administered_at FROM vaccinations WHERE id = ? LIMIT 1', [request.params.id]);
  if (existing.length === 0) throw new HttpError(404, 'Vaccination introuvable.');
  const administeredAt = request.body.administered_at ?? existing[0].administered_at;
  if (request.body.next_due_at && new Date(request.body.next_due_at) < new Date(administeredAt)) {
    throw new HttpError(422, 'Le rappel doit être postérieur à l’injection.');
  }
  const fields = Object.keys(request.body).filter((field) => vaccinationFields.includes(field));
  const [result] = await pool.execute(
    `UPDATE vaccinations SET ${fields.map((field) => `${field} = ?`).join(', ')} WHERE id = ?`,
    [...fields.map((field) => request.body[field] ?? null), request.params.id],
  );
  if (result.affectedRows === 0) return response.json({ success: true, message: 'Aucune modification nécessaire.' });
  response.json({ success: true, message: 'Vaccination mise à jour.' });
}

export async function deleteVaccination(request, response) {
  const [result] = await pool.execute('DELETE FROM vaccinations WHERE id = ?', [request.params.id]);
  if (result.affectedRows === 0) throw new HttpError(404, 'Vaccination introuvable.');
  response.json({ success: true, message: 'Vaccination supprimée.' });
}