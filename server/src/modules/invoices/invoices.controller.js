import { pool } from '../../db/pool.js';
import { HttpError } from '../../utils/http-error.js';

function money(value) {
  return Math.round(Number(value));
}

function calculateLineTotal(quantity, unitPrice, vatRate) {
  const subtotal = Number(quantity) * Number(unitPrice);
  const vatAmount = subtotal * (Number(vatRate) / 100);
  return money(subtotal + vatAmount);
}

async function findInvoice(id, executor = pool) {
  const [invoiceRows] = await executor.execute(
    `SELECT invoices.id, invoices.client_id, invoices.animal_id, invoices.invoice_number,
            invoices.issue_date, invoices.due_date, invoices.status, invoices.notes,
            invoices.total_amount, invoices.paid_amount, invoices.balance_amount,
            invoices.created_at, invoices.updated_at,
            clients.first_name AS client_first_name, 
            clients.last_name AS client_last_name,
            clients.address_line AS client_address_line,
            clients.postal_code AS client_postal_code,
            clients.city AS client_city,
            clients.phone AS client_phone,
            clients.email AS client_email,
            animals.name AS animal_name
     FROM invoices
     JOIN clients ON clients.id = invoices.client_id
     JOIN animals ON animals.id = invoices.animal_id
     WHERE invoices.id = ? LIMIT 1`,
    [id],
  );
  if (invoiceRows.length === 0) return null;

  const [lines] = await executor.execute(
    `SELECT id, product_id, description, quantity, unit_price, vat_rate, line_total
     FROM invoice_lines WHERE invoice_id = ? ORDER BY id`,
    [id],
  );

  const [payments] = await executor.execute(
    `SELECT id, amount, payment_method, paid_at, notes
     FROM invoice_payments WHERE invoice_id = ? ORDER BY paid_at DESC, id DESC`,
    [id],
  );

  return { ...invoiceRows[0], lines, payments };
}

async function refreshInvoiceBalance(connection, invoiceId) {
  const [summary] = await connection.execute(
    `SELECT COALESCE(SUM(line_total), 0) AS total_amount,
            COALESCE((SELECT SUM(amount) FROM invoice_payments WHERE invoice_id = ?), 0) AS paid_amount
     FROM invoice_lines WHERE invoice_id = ?`,
    [invoiceId, invoiceId],
  );

  const totalAmount = money(summary[0].total_amount);
  const paidAmount = money(summary[0].paid_amount);
  const balanceAmount = money(totalAmount - paidAmount);

  let status = 'DRAFT';
  if (paidAmount >= totalAmount && totalAmount > 0) status = 'PAID';
  else if (paidAmount > 0 && paidAmount < totalAmount) status = 'PARTIALLY_PAID';
  else if (totalAmount > 0) status = 'SENT';

  await connection.execute(
    'UPDATE invoices SET total_amount = ?, paid_amount = ?, balance_amount = ?, status = ? WHERE id = ?',
    [totalAmount, paidAmount, balanceAmount, status, invoiceId],
  );
}

export async function listInvoices(request, response) {
  const { client_id: clientId, animal_id: animalId, status, start_date, end_date, page, pageSize } = request.query;
  const conditions = [];
  const values = [];

  if (clientId) { conditions.push('invoices.client_id = ?'); values.push(clientId); }
  if (animalId) { conditions.push('invoices.animal_id = ?'); values.push(animalId); }
  if (status) { conditions.push('invoices.status = ?'); values.push(status); }
  if (start_date) { conditions.push('invoices.issue_date >= ?'); values.push(start_date); }
  if (end_date) { conditions.push('invoices.issue_date <= ?'); values.push(end_date); }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * pageSize;
  const [countRows] = await pool.execute(`SELECT COUNT(*) AS total FROM invoices ${where}`, values);
  const [rows] = await pool.execute(
    `SELECT invoices.id, invoices.client_id, invoices.animal_id, invoices.invoice_number,
            invoices.issue_date, invoices.due_date, invoices.status,
            invoices.total_amount, invoices.paid_amount, invoices.balance_amount,
            clients.first_name AS client_first_name, clients.last_name AS client_last_name,
            animals.name AS animal_name
     FROM invoices
     JOIN clients ON clients.id = invoices.client_id
     JOIN animals ON animals.id = invoices.animal_id
     ${where}
     ORDER BY invoices.issue_date DESC, invoices.id DESC
     LIMIT ? OFFSET ?`,
    [...values, pageSize, offset],
  );
  response.json({ success: true, data: rows, pagination: { page, pageSize, total: countRows[0].total, totalPages: Math.ceil(countRows[0].total / pageSize) } });
}

export async function getInvoice(request, response) {
  const invoice = await findInvoice(request.params.id);
  if (!invoice) throw new HttpError(404, 'Facture introuvable.');
  response.json({ success: true, data: invoice });
}

export async function createInvoice(request, response) {
  const { client_id, animal_id, issue_date, due_date, notes, lines } = request.body;
  if (!Array.isArray(lines) || lines.length === 0) throw new HttpError(422, 'Une facture doit contenir au moins une ligne.');

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [clientRows] = await connection.execute('SELECT id FROM clients WHERE id = ? AND deleted_at IS NULL LIMIT 1', [client_id]);
    if (clientRows.length === 0) throw new HttpError(422, 'Le client sélectionné est introuvable.');

    const [animalRows] = await connection.execute(
      `SELECT animal_id FROM client_animal
       WHERE animal_id = ? AND client_id = ? AND valid_to IS NULL LIMIT 1`,
      [animal_id, client_id],
    );
    if (animalRows.length === 0) throw new HttpError(422, 'L’animal sélectionné n’est pas rattaché au client.');

    const invoiceNumber = `INV-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const [result] = await connection.execute(
      `INSERT INTO invoices (client_id, animal_id, invoice_number, issue_date, due_date, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [client_id, animal_id, invoiceNumber, issue_date, due_date ?? null, notes ?? null, request.auth.id],
    );

    const invoiceId = result.insertId;
    let totalAmount = 0;

    for (const line of lines) {
      const qty = Number(line.quantity ?? 1);
      const unitPrice = Number(line.unit_price ?? 0);
      const vatRate = Number(line.vat_rate ?? 0);
      const productId = line.product_id == null ? null : Number(line.product_id);

      if (!Number.isFinite(qty) || qty <= 0) throw new HttpError(422, 'La quantité de ligne doit être positive.');
      if (!Number.isFinite(unitPrice) || unitPrice < 0) throw new HttpError(422, 'Le prix unitaire est invalide.');
      if (productId !== null && !Number.isInteger(qty)) throw new HttpError(422, 'La quantité d’un produit doit être entière.');

      const lineTotal = calculateLineTotal(qty, unitPrice, vatRate);
      totalAmount += lineTotal;

      let product = null;
      if (productId !== null) {
        const [products] = await connection.execute(
          `SELECT id, stock_quantity FROM products
           WHERE id = ? AND deleted_at IS NULL AND status = 'active' FOR UPDATE`,
          [productId],
        );
        if (products.length === 0) throw new HttpError(422, 'Le produit sélectionné est introuvable ou inactif.');
        product = products[0];
        if (product.stock_quantity < qty) {
          throw new HttpError(409, `Stock insuffisant pour ${line.description}. Disponible: ${product.stock_quantity}`);
        }
      }

      await connection.execute(
        `INSERT INTO invoice_lines (invoice_id, product_id, description, quantity, unit_price, vat_rate, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [invoiceId, productId, String(line.description ?? 'Service').trim() || 'Service', qty, unitPrice, vatRate, lineTotal],
      );

      if (product) {
        await connection.execute(
          `INSERT INTO inventory_movements (product_id, movement_type, quantity, reason, performed_by)
           VALUES (?, 'EXIT', ?, 'Réservation sur facture', ?)`,
          [product.id, qty, request.auth.id],
        );

        await connection.execute(
          'UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?',
          [qty, product.id],
        );
      }
    }

    totalAmount = money(totalAmount);
    await connection.execute(
      'UPDATE invoices SET total_amount = ?, paid_amount = 0, balance_amount = ?, status = ? WHERE id = ?',
      [totalAmount, totalAmount, 'SENT', invoiceId],
    );
    await connection.commit();

    response.status(201).json({ success: true, data: await findInvoice(invoiceId) });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function createInvoicePayment(request, response) {
  const { amount, payment_method, paid_at, notes } = request.body;
  if (!amount || Number(amount) <= 0) throw new HttpError(422, 'Le montant du paiement doit être strictement positif.');
  if (!['CASH', 'CARD', 'BANK_TRANSFER', 'CHEQUE'].includes(payment_method)) {
    throw new HttpError(422, 'La méthode de paiement est invalide.');
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [invoiceRows] = await connection.execute(
      'SELECT id, total_amount, paid_amount, balance_amount, status FROM invoices WHERE id = ? FOR UPDATE',
      [request.params.id],
    );
    if (invoiceRows.length === 0) throw new HttpError(404, 'Facture introuvable.');

    const invoice = invoiceRows[0];
    if (['DRAFT', 'CANCELLED', 'PAID'].includes(invoice.status)) {
      throw new HttpError(409, 'Cette facture ne peut pas recevoir de paiement.');
    }
    const incomingAmount = money(amount);
    const remaining = money(Number(invoice.balance_amount) || 0);
    if (incomingAmount > remaining) throw new HttpError(422, 'Le paiement dépasse le solde restant de la facture.');

    await connection.execute(
      `INSERT INTO invoice_payments (invoice_id, amount, payment_method, paid_at, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [invoice.id, incomingAmount, payment_method, paid_at ?? new Date().toISOString().slice(0, 16).replace('T', ' '), notes ?? null, request.auth.id],
    );

    const updatedPaid = money(Number(invoice.paid_amount) + incomingAmount);
    const updatedBalance = money(Number(invoice.total_amount) - updatedPaid);
    const nextStatus = updatedPaid >= Number(invoice.total_amount) ? 'PAID' : 'PARTIALLY_PAID';

    await connection.execute(
      'UPDATE invoices SET paid_amount = ?, balance_amount = ?, status = ? WHERE id = ?',
      [updatedPaid, updatedBalance, nextStatus, invoice.id],
    );

    await connection.commit();
    response.status(201).json({ success: true, data: { id: invoice.id, invoice_status: nextStatus, amount: incomingAmount } });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function cancelInvoice(request, response) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute(
      `SELECT invoices.id, invoices.status, invoices.paid_amount, invoices.consultation_id,
              EXISTS (SELECT 1 FROM invoice_payments WHERE invoice_id = invoices.id) AS has_payments
       FROM invoices WHERE invoices.id = ? FOR UPDATE`,
      [request.params.id],
    );
    if (rows.length === 0) throw new HttpError(404, 'Facture introuvable.');
    if (Number(rows[0].paid_amount) > 0 || Number(rows[0].has_payments) > 0 || rows[0].status === 'PAID') {
      throw new HttpError(409, 'Impossible d’annuler une facture ayant déjà reçu un paiement.');
    }
    if (rows[0].status === 'CANCELLED') {
      throw new HttpError(422, 'Facture déjà annulée.');
    }

    const [invoiceLines] = await connection.execute(
      'SELECT product_id, description, quantity FROM invoice_lines WHERE invoice_id = ?',
      [request.params.id]
    );

    for (const line of invoiceLines) {
      let productId = line.product_id == null ? null : Number(line.product_id);
      if (productId === null && rows[0].consultation_id == null) {
        const [legacyProducts] = await connection.execute(
          'SELECT id FROM products WHERE name = ? FOR UPDATE',
          [line.description],
        );
        if (legacyProducts.length > 1) {
          throw new HttpError(409, 'Une ancienne ligne de facture correspond à plusieurs produits. Régularisez le stock avant son annulation.');
        }
        productId = legacyProducts[0]?.id ?? null;
      }
      if (productId === null) continue;

      const [products] = await connection.execute(
        'SELECT id FROM products WHERE id = ? FOR UPDATE',
        [productId],
      );
      if (products.length === 0) throw new HttpError(409, 'Le produit lié à cette facture est introuvable.');
      const qty = Number(line.quantity);
      if (!Number.isInteger(qty) || qty <= 0) {
        throw new HttpError(409, 'Une ancienne ligne a une quantité incompatible avec le stock. Régularisez-la avant l’annulation.');
      }
      await connection.execute(
        `INSERT INTO inventory_movements (product_id, movement_type, quantity, reason, performed_by)
         VALUES (?, 'ENTRY', ?, 'Annulation de facture', ?)`,
        [productId, qty, request.auth.id],
      );
      await connection.execute(
        'UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?',
        [qty, productId],
      );
    }

    await connection.execute(
      "UPDATE payment_requests SET status = 'CANCELLED' WHERE invoice_id = ? AND status = 'SENT'",
      [request.params.id],
    );
    await connection.execute(
      'UPDATE invoices SET status = ? WHERE id = ?',
      ['CANCELLED', request.params.id],
    );
    await connection.commit();
    response.json({ success: true, data: { id: Number(request.params.id), status: 'CANCELLED' } });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function createInvoiceFromConsultation(request, response) {
  const { consultationId } = request.params;
  const { lines } = request.body;

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [consultRows] = await connection.execute(
      `SELECT c.id, c.client_id, c.animal_id, c.veterinarian_id, c.reason
       FROM consultations c WHERE c.id = ? LIMIT 1`,
      [consultationId],
    );
    if (consultRows.length === 0) throw new HttpError(404, 'Consultation introuvable.');
    const consultation = consultRows[0];

    const [existing] = await connection.execute(
      'SELECT id FROM invoices WHERE consultation_id = ? LIMIT 1',
      [consultationId],
    );
    if (existing.length > 0) {
      throw new HttpError(422, 'Une facture existe déjà pour cette consultation.');
    }

    const invoiceNumber = `INV-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const today = new Date().toISOString().slice(0, 10);
    const dueDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const [result] = await connection.execute(
      `INSERT INTO invoices
       (client_id, animal_id, consultation_id, invoice_number, issue_date, due_date, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        consultation.client_id,
        consultation.animal_id,
        consultation.id,
        invoiceNumber,
        today,
        dueDate,
        `Facture pour consultation : ${consultation.reason}`,
        request.auth.id,
      ],
    );

    const invoiceId = result.insertId;
    let totalAmount = 0;

    if (lines && lines.length > 0) {
      for (const line of lines) {
        const qty = Number(line.quantity || 1);
        const price = Number(line.unit_price || 0);
        const vat = Number(line.vat_rate || 0);
        const productId = line.product_id == null ? null : Number(line.product_id);
        if (productId !== null && !Number.isInteger(qty)) {
          throw new HttpError(422, 'La quantité d’un produit doit être entière.');
        }
        const lineTotal = calculateLineTotal(qty, price, vat);

        if (productId !== null) {
          const [products] = await connection.execute(
            `SELECT id, stock_quantity FROM products
             WHERE id = ? AND deleted_at IS NULL AND status = 'active' FOR UPDATE`,
            [productId],
          );
          if (products.length === 0) throw new HttpError(422, 'Le produit sélectionné est introuvable ou inactif.');
          if (Number(products[0].stock_quantity) < qty) {
            throw new HttpError(409, `Stock insuffisant pour ${line.description}. Disponible: ${products[0].stock_quantity}`);
          }
          await connection.execute(
            `INSERT INTO inventory_movements (product_id, movement_type, quantity, reason, performed_by)
             VALUES (?, 'EXIT', ?, 'Réservation sur facture', ?)`,
            [productId, qty, request.auth.id],
          );
          await connection.execute(
            'UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?',
            [qty, productId],
          );
        }

        await connection.execute(
          `INSERT INTO invoice_lines (invoice_id, product_id, description, quantity, unit_price, vat_rate, line_total)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [invoiceId, productId, line.description, qty, price, vat, lineTotal],
        );
        totalAmount += lineTotal;
      }
    } else {
      const defaultPrice = 70500;
      totalAmount = defaultPrice;
      await connection.execute(
        `INSERT INTO invoice_lines (invoice_id, description, quantity, unit_price, vat_rate, line_total)
         VALUES (?, ?, 1, ?, 0, ?)`,
        [invoiceId, `Consultation : ${consultation.reason}`, defaultPrice, defaultPrice],
      );
    }

    await connection.execute(
      'UPDATE invoices SET total_amount = ?, balance_amount = ?, status = ? WHERE id = ?',
      [totalAmount, totalAmount, 'SENT', invoiceId],
    );

    await connection.commit();
    response.status(201).json({ success: true, data: await findInvoice(invoiceId) });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function listServicePrices(request, response) {
  const [rows] = await pool.execute(
    `SELECT id, service_code, label, category, description, price, vat_rate, unit 
     FROM service_prices 
     WHERE is_active = 1 
     ORDER BY category, label`
  );
  response.json({ success: true, data: rows });
}

export async function createServicePrice(request, response) {
  const { service_code, label, category, description, price, vat_rate, unit } = request.body;

  const [existing] = await pool.execute('SELECT id FROM service_prices WHERE service_code = ?', [service_code]);
  if (existing.length > 0) {
    throw new HttpError(409, 'Un tarif avec ce code existe déjà.');
  }

  const [result] = await pool.execute(
    `INSERT INTO service_prices 
     (service_code, label, category, description, price, vat_rate, unit, created_by) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [service_code, label, category, description || null, price, vat_rate, unit, request.auth.id]
  );

  const [rows] = await pool.execute('SELECT * FROM service_prices WHERE id = ?', [result.insertId]);
  response.status(201).json({ success: true, data: rows[0] });
}

export async function updateServicePrice(request, response) {
  const { id } = request.params;
  const { service_code, label, category, description, price, vat_rate, unit } = request.body;

  const [existingPrice] = await pool.execute('SELECT id FROM service_prices WHERE id = ?', [id]);
  if (existingPrice.length === 0) {
    throw new HttpError(404, 'Tarif introuvable.');
  }

  const [codeCheck] = await pool.execute('SELECT id FROM service_prices WHERE service_code = ? AND id != ?', [service_code, id]);
  if (codeCheck.length > 0) {
    throw new HttpError(409, 'Un autre tarif utilise déjà ce code.');
  }

  await pool.execute(
    `UPDATE service_prices 
     SET service_code = ?, label = ?, category = ?, description = ?, price = ?, vat_rate = ?, unit = ?
     WHERE id = ?`,
    [service_code, label, category, description || null, price, vat_rate, unit, id]
  );

  const [rows] = await pool.execute('SELECT * FROM service_prices WHERE id = ?', [id]);
  response.json({ success: true, data: rows[0] });
}