import { pool } from '../../db/pool.js';

export async function getDashboardIndicators(_request, response) {
  const [weeklyAppointments] = await pool.execute(
    `SELECT DATE_FORMAT(DATE(starts_at), '%Y-%m-%d') AS appointment_date, COUNT(*) AS total
     FROM appointments
     WHERE starts_at >= DATE_SUB(CURRENT_DATE, INTERVAL WEEKDAY(CURRENT_DATE) DAY)
       AND starts_at < DATE_ADD(DATE_SUB(CURRENT_DATE, INTERVAL WEEKDAY(CURRENT_DATE) DAY), INTERVAL 7 DAY)
       AND status IN ('PLANIFIE', 'CONFIRME', 'EN_COURS', 'REALISE')
     GROUP BY DATE(starts_at)
     ORDER BY DATE(starts_at)`,
  );

  const [appointments] = await pool.execute(
    `SELECT COUNT(*) AS total FROM appointments
     WHERE starts_at >= CURRENT_DATE AND starts_at < DATE_ADD(CURRENT_DATE, INTERVAL 1 DAY)
       AND status IN ('PLANIFIE', 'CONFIRME', 'EN_COURS')`,
  );

  const [clients] = await pool.execute(
    "SELECT COUNT(*) AS total FROM clients WHERE deleted_at IS NULL AND status = 'active'"
  );
  
  const [animals] = await pool.execute(
    "SELECT COUNT(*) AS total FROM animals WHERE deleted_at IS NULL AND status = 'active'"
  );

  const [stock] = await pool.execute(
    'SELECT COUNT(*) AS total FROM products WHERE deleted_at IS NULL AND stock_quantity <= stock_alert_threshold',
  );

  const [invoices] = await pool.execute(
    "SELECT COUNT(*) AS total, COALESCE(SUM(balance_amount), 0) AS outstanding_amount FROM invoices WHERE status IN ('SENT', 'PARTIALLY_PAID', 'OVERDUE')",
  );

  // --- CALCUL ÉCONOMIQUE RÉEL ---
  const currentYear = new Date().getFullYear();

  // 1. Revenus (Total des factures payées cette année)
  const [revenue] = await pool.execute(
    `SELECT COALESCE(SUM(total_amount), 0) AS total 
     FROM invoices 
     WHERE status = 'PAID' AND YEAR(issue_date) = ?`,
    [currentYear]
  );

  // 2. Coût des marchandises vendues (Somme des prix d'achat des produits facturés)
  // On joint invoice_lines avec products pour récupérer le prix d'achat (purchase_price)
  const [cogs] = await pool.execute(
    `SELECT COALESCE(SUM(il.quantity * p.purchase_price), 0) AS total
     FROM invoice_lines il
     JOIN invoices i ON i.id = il.invoice_id
     JOIN products p ON p.name = il.description
     WHERE i.status = 'PAID' AND YEAR(i.issue_date) = ? AND p.purchase_price IS NOT NULL`,
    [currentYear]
  );

  const totalRevenue = Number(revenue[0].total);
  const totalCOGS = Number(cogs[0].total);
  
  // 3. Valeur actuelle du stock (pour info)
  const [stockValue] = await pool.execute(
    `SELECT COALESCE(SUM(purchase_price * stock_quantity), 0) AS total FROM products WHERE deleted_at IS NULL`
  );
  const totalStockValue = Number(stockValue[0].total);

  // Le bénéfice = Revenus - Coût des marchandises vendues
  const profit = totalRevenue - totalCOGS;

  response.json({
    success: true,
    data: {
      appointments_today: appointments[0].total,
      appointments_weekly: weeklyAppointments.map((row) => ({
        date: row.appointment_date,
        total: Number(row.total),
      })),
      active_hospitalizations: 0,
      active_clients: clients[0].total,
      active_animals: animals[0].total,
      low_stock_products: stock[0].total,
      outstanding_invoices: invoices[0].total,
      outstanding_amount: invoices[0].outstanding_amount,
      // --- DONNÉES ÉCONOMIQUES ---
      annual_revenue: totalRevenue,       // Ce que le cabinet a gagné
      annual_cogs: totalCOGS,             // Ce que ça lui a coûté
      annual_stock_value: totalStockValue, // Trésorerie immobilisée dans le stock
      annual_profit: profit,              // Bénéfice net
    },
  });
}