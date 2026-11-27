import { pool } from '../src/db/pool.js';
import { createWeeklyAppointmentSeeds, weeklyAppointmentSeedNote } from './weekly-appointment-seeds.js';

async function seedWeeklyAppointments() {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [calendarRows] = await connection.query(
      `SELECT DATE_FORMAT(DATE_SUB(CURRENT_DATE, INTERVAL WEEKDAY(CURRENT_DATE) DAY), '%Y-%m-%d') AS week_start,
              WEEKDAY(CURRENT_DATE) AS today_index,
              DATE_FORMAT(CURRENT_TIME, '%H:%i') AS db_clock`,
    );
    const { week_start: weekStart, today_index: todayIndex, db_clock: currentTime } = calendarRows[0];
    const nextWeekStart = new Date(`${weekStart}T00:00:00Z`);
    nextWeekStart.setUTCDate(nextWeekStart.getUTCDate() + 7);
    const nextWeek = nextWeekStart.toISOString().slice(0, 10);

    const [existingSeeds] = await connection.execute(
      `SELECT COUNT(*) AS total FROM appointments
       WHERE notes = ? AND starts_at >= ? AND starts_at < ?`,
      [weeklyAppointmentSeedNote, `${weekStart} 00:00:00`, `${nextWeek} 00:00:00`],
    );
    if (Number(existingSeeds[0].total) > 0) {
      await connection.commit();
      console.log('Les rendez-vous de démonstration de cette semaine existent déjà.');
      return;
    }

    const [clientAnimalRows] = await connection.query(
      `SELECT MIN(client_animal.client_id) AS client_id, client_animal.animal_id
       FROM client_animal
       JOIN clients ON clients.id = client_animal.client_id
       JOIN animals ON animals.id = client_animal.animal_id
       WHERE client_animal.valid_to IS NULL
         AND clients.deleted_at IS NULL AND clients.status = 'active'
         AND animals.deleted_at IS NULL AND animals.status = 'active'
       GROUP BY client_animal.animal_id
       ORDER BY client_animal.animal_id
       LIMIT 12`,
    );
    if (!clientAnimalRows.length) {
      throw new Error('Aucun couple actif client-animal trouvé. Associez d’abord des animaux à des clients.');
    }

    const [veterinarians] = await connection.query(
      `SELECT DISTINCT users.id
       FROM users
       JOIN user_roles ON user_roles.user_id = users.id
       JOIN roles ON roles.id = user_roles.role_id
       WHERE roles.name = 'VETERINAIRE' AND users.is_active = TRUE
         AND NOT EXISTS (
           SELECT 1 FROM staff_profiles
           WHERE staff_profiles.user_id = users.id AND staff_profiles.status = 'inactive'
         )
       ORDER BY users.id
       LIMIT 2`,
    );
    if (!veterinarians.length) {
      throw new Error('Aucun vétérinaire actif trouvé pour attribuer les rendez-vous.');
    }

    const [creators] = await connection.query(
      `SELECT DISTINCT users.id
       FROM users
       JOIN user_roles ON user_roles.user_id = users.id
       JOIN roles ON roles.id = user_roles.role_id
       WHERE roles.name IN ('ADMIN', 'DIRECTION') AND users.is_active = TRUE
       ORDER BY users.id
       LIMIT 1`,
    );

    const appointmentSeeds = createWeeklyAppointmentSeeds({
      weekStart,
      todayIndex: Number(todayIndex),
      currentTime,
      clientAnimalPairs: clientAnimalRows.map((row) => ({
        clientId: row.client_id,
        animalId: row.animal_id,
      })),
      veterinarianIds: veterinarians.map((user) => user.id),
      createdBy: creators[0]?.id ?? veterinarians[0].id,
    });

    const availableSeeds = [];
    for (const appointment of appointmentSeeds) {
      const [conflicts] = await connection.execute(
        `SELECT id FROM appointments
         WHERE status IN ('PLANIFIE', 'CONFIRME', 'EN_COURS', 'REPORTE')
           AND starts_at < ? AND ends_at > ?
           AND (veterinarian_id = ? OR animal_id = ?)
         LIMIT 1`,
        [appointment[4], appointment[3], appointment[2], appointment[1]],
      );
      if (!conflicts.length) availableSeeds.push(appointment);
    }

    if (!availableSeeds.length) {
      throw new Error('Aucun créneau libre cette semaine pour ajouter les rendez-vous de démonstration.');
    }

    await connection.query(
      `INSERT INTO appointments
        (client_id, animal_id, veterinarian_id, starts_at, ends_at, reason, status, is_emergency, created_by, notes)
       VALUES ?`,
      [availableSeeds],
    );
    await connection.commit();
    console.log(`${availableSeeds.length} rendez-vous de démonstration ajoutés pour la semaine.`);
    if (availableSeeds.length < appointmentSeeds.length) {
      console.log(`${appointmentSeeds.length - availableSeeds.length} créneaux ignorés car déjà occupés.`);
    }
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
    await pool.end();
  }
}

seedWeeklyAppointments().catch((error) => {
  console.error('Échec du seed des rendez-vous :', error.message);
  process.exitCode = 1;
});
