import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

function getWeeklyAppointmentData(appointments) {
  const appointmentsByDate = new Map(appointments.map(({ date, total }) => [date, total]));
  const today = new Date();
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7));

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + index);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

    return {
      day: new Intl.DateTimeFormat('fr-FR', { weekday: 'short' }).format(date).replace(/\.$/, ''),
      fullDate: new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(date),
      total: appointmentsByDate.get(key) ?? 0,
    };
  });
}

function AppointmentChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const { fullDate, total } = payload[0].payload;

  return (
    <div className="dashboard-chart-tooltip">
      <span>{fullDate}</span>
      <strong>{total} rendez-vous</strong>
    </div>
  );
}

export default function WeeklyAppointmentsChart({ appointments }) {
  const data = getWeeklyAppointmentData(appointments);
  const total = data.reduce((sum, day) => sum + day.total, 0);
  const chartMax = Math.max(4, ...data.map((day) => day.total));

  return (
    <section className="dashboard-chart-panel" aria-labelledby="appointments-chart-title">
      <div className="dashboard-chart-heading">
        <div>
          <p className="eyebrow">AGENDA · CETTE SEMAINE</p>
          <h2 id="appointments-chart-title">Rendez-vous par jour</h2>
        </div>
        <div className="dashboard-chart-total">
          <strong>{total}</strong>
          <span>rendez-vous</span>
        </div>
      </div>
      <div className="dashboard-chart-plot" role="img" aria-label={`${total} rendez-vous cette semaine, du lundi au dimanche`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 12, right: 12, left: -18, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#e8eee9" strokeDasharray="4 6" />
            <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#7c8b82', fontSize: 11 }} dy={10} />
            <YAxis allowDecimals={false} domain={[0, chartMax]} axisLine={false} tickLine={false} tick={{ fill: '#91a097', fontSize: 10 }} width={34} />
            <Tooltip content={<AppointmentChartTooltip />} cursor={{ fill: '#f2f7f3' }} />
            <Bar dataKey="total" name="Rendez-vous" fill="#327f60" radius={[5, 5, 0, 0]} maxBarSize={44} />
          </BarChart>
        </ResponsiveContainer>
        {total === 0 && <p className="dashboard-chart-empty">Aucun rendez-vous prévu cette semaine</p>}
      </div>
    </section>
  );
}