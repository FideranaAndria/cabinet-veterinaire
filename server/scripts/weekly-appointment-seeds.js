export const weeklyAppointmentSeedNote = 'SEED:dashboard-weekly-appointments-v1';

const weeklySchedule = [
  { day: 0, time: '09:00', pair: 0, veterinarian: 0, reason: 'Vaccination annuelle', status: 'CONFIRME' },
  { day: 0, time: '10:30', pair: 2, veterinarian: 1, reason: 'Contrôle de santé', status: 'PLANIFIE' },
  { day: 0, time: '14:00', pair: 3, veterinarian: 0, reason: 'Consultation dermatologique', status: 'CONFIRME', emergency: true },
  { day: 1, time: '09:00', pair: 5, veterinarian: 1, reason: 'Suivi post-opératoire', status: 'CONFIRME' },
  { day: 1, time: '10:00', pair: 6, veterinarian: 0, reason: 'Examen annuel', status: 'PLANIFIE' },
  { day: 1, time: '14:30', pair: 7, veterinarian: 1, reason: 'Consultation digestive', status: 'CONFIRME' },
  { day: 1, time: '16:00', pair: 8, veterinarian: 0, reason: 'Contrôle dentaire', status: 'PLANIFIE' },
  { day: 2, time: '09:30', pair: 9, veterinarian: 0, reason: 'Suivi vaccinal', status: 'CONFIRME' },
  { day: 2, time: '11:00', pair: 10, veterinarian: 1, reason: 'Consultation de routine', status: 'PLANIFIE' },
  { day: 3, time: '08:30', pair: 11, veterinarian: 0, reason: 'Bilan de santé', status: 'CONFIRME' },
  { day: 3, time: '09:30', pair: 1, veterinarian: 1, reason: 'Vaccination rage', status: 'PLANIFIE' },
  { day: 3, time: '11:00', pair: 2, veterinarian: 0, reason: 'Contrôle de poids', status: 'CONFIRME' },
  { day: 3, time: '14:00', pair: 3, veterinarian: 1, reason: 'Consultation comportementale', status: 'PLANIFIE' },
  { day: 3, time: '15:30', pair: 4, veterinarian: 0, reason: 'Soins et examen', status: 'CONFIRME' },
  { day: 4, time: '09:00', pair: 6, veterinarian: 1, reason: 'Consultation dermatologique', status: 'CONFIRME' },
  { day: 4, time: '10:30', pair: 7, veterinarian: 0, reason: 'Examen général', status: 'PLANIFIE' },
  { day: 4, time: '14:30', pair: 8, veterinarian: 1, reason: 'Suivi de traitement', status: 'CONFIRME' },
  { day: 5, time: '10:00', pair: 9, veterinarian: 0, reason: 'Contrôle annuel', status: 'PLANIFIE' },
  { day: 6, time: '10:00', pair: 10, veterinarian: 1, reason: 'Consultation de routine', status: 'CONFIRME' },
];

function addDays(date, days) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function addThirtyMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number);
  const totalMinutes = hours * 60 + minutes + 30;
  return `${String(Math.floor(totalMinutes / 60)).padStart(2, '0')}:${String(totalMinutes % 60).padStart(2, '0')}`;
}

export function createWeeklyAppointmentSeeds({
  weekStart,
  todayIndex,
  currentTime,
  clientAnimalPairs,
  veterinarianIds,
  createdBy,
}) {
  return weeklySchedule.map((appointment) => {
    const date = addDays(weekStart, appointment.day);
    const pair = clientAnimalPairs[appointment.pair % clientAnimalPairs.length];
    const status = appointment.day < todayIndex
      || (appointment.day === todayIndex && appointment.time <= currentTime)
      ? 'REALISE'
      : appointment.status;

    return [
      pair.clientId,
      pair.animalId,
      veterinarianIds[appointment.veterinarian % veterinarianIds.length],
      `${date} ${appointment.time}:00`,
      `${date} ${addThirtyMinutes(appointment.time)}:00`,
      appointment.reason,
      status,
      appointment.emergency ? 1 : 0,
      createdBy,
      weeklyAppointmentSeedNote,
    ];
  });
}
