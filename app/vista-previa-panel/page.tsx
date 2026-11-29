'use client';
// TEMPORAL: vista previa del panel con datos ficticios, sin backend. Borrar antes de unir a main.
import ExpressDashboard from '../panel/ExpressDashboard';
import { localDate, addDays } from '@/lib/express-api';

const d = localDate();
const at = (hour: string, day = d) => `${day}T${hour}:00-03:00`;
const P = (id: string, f: string, l: string, phone: string, dni: string | null, allergies: string | null, birth = '1990-04-12') => ({
  id, firstName: f, lastName: l, phone, documentNumber: dni, birthDate: birth,
  email: f.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '') + '@example.test',
  background: 'Hipotiroidismo controlado.', allergies, medication: 'Levotiroxina 50 mcg', createdAt: d, updatedAt: d,
});
const patients = [
  P('p1', 'Julián', 'Ortega', '11 4021-3388', '30111222', null, '1984-02-03'),
  P('p2', 'Sofía', 'Ríos', '11 5530-1207', '35222333', null, '1995-09-21'),
  P('p3', 'Laura', 'Giménez', '11 6612-9045', '33444555', 'Frutos secos', '1992-06-30'),
  P('p4', 'Tomás', 'Acuña', '11 3378-5521', '28999111', null, '1979-11-10'),
  P('p5', 'Valentina', 'Sosa', '11 2290-4471', null, 'Lactosa', '2001-01-15'),
  P('p6', 'Martín', 'Herrera', '11 7781-0032', '27555666', null, '1975-05-05'),
];
const A = (id: string, pid: string | null, name: string, phone: string, s: string, e: string, status: string, day = d, emailOk = true, dni: string | null = null) => ({
  id, patientId: pid, contactName: name, contactPhone: phone, contactEmail: pid ? null : 'contacto@example.test',
  contactDocumentNumber: dni, contactEmailConfirmed: emailOk, startsAt: at(s, day), endsAt: at(e, day), status, createdAt: d, updatedAt: d,
});
const appointments = [
  A('a1', 'p1', 'Julián Ortega', '11 4021-3388', '08:30', '09:15', 'attended'),
  A('a2', 'p2', 'Sofía Ríos', '11 5530-1207', '09:30', '10:15', 'attended'),
  A('a3', 'p3', 'Laura Giménez', '11 6612-9045', '10:30', '11:15', 'confirmed'),
  A('a6', null, 'Marcos Díaz', '11 2222-1111', '12:00', '12:30', 'cancelled'),
  A('a4', 'p4', 'Tomás Acuña', '11 3378-5521', '14:00', '14:45', 'confirmed'),
  A('a5', null, 'Carla Benítez', '11 4455-6677', '16:00', '16:45', 'pending', d, true, '40111222'),
  A('a7', 'p6', 'Martín Herrera', '11 7781-0032', '17:00', '17:45', 'confirmed'),
  A('b1', 'p3', 'Laura Giménez', '11 6612-9045', '11:00', '11:45', 'pending', addDays(d, 2)),
  A('b2', 'p1', 'Julián Ortega', '11 4021-3388', '09:00', '09:45', 'confirmed', addDays(d, 3)),
  A('b3', null, 'Rocío Paz', '11 3030-4040', '15:00', '15:45', 'pending', addDays(d, 1), false),
  A('b4', 'p5', 'Valentina Sosa', '11 2290-4471', '10:00', '10:45', 'confirmed', addDays(d, 1)),
  A('b5', 'p2', 'Sofía Ríos', '11 5530-1207', '12:00', '12:45', 'confirmed', addDays(d, 1)),
  A('b6', 'p4', 'Tomás Acuña', '11 3378-5521', '09:30', '10:15', 'confirmed', addDays(d, 4)),
];
const V = (id: string, pid: string, ago: number, reason: string, w: number | null, waist: number | null) => ({
  id, patientId: pid, date: addDays(d, -ago), reason, instructions: 'Sumar una colación a media tarde y 2 litros de agua por día.',
  objective: 'Bajar 3 kg en 3 meses', observations: 'Buena adherencia al plan.', weightKg: w, heightCm: 165, waistCm: waist, createdAt: d, updatedAt: d,
});
const visits: Record<string, ReturnType<typeof V>[]> = {
  p3: [V('c1', 'p3', 14, 'Control quincenal', 68.4, 81), V('c2', 'p3', 42, 'Control mensual', 69.1, 82), V('c3', 'p3', 70, 'Control mensual', 69.9, 83), V('c4', 'p3', 98, 'Primera consulta', 71.2, 85)],
  p1: [V('c5', 'p1', 0, 'Control mensual', 82.3, 94), V('c6', 'p1', 30, 'Primera consulta', 83.5, 96)],
};
const page = (data: unknown[]) => ({ data, meta: { page: 1, pageSize: 20, total: data.length, totalPages: 1 } });

if (typeof window !== 'undefined' && !(window as unknown as { __mock?: boolean }).__mock) {
  (window as unknown as { __mock?: boolean }).__mock = true;
  const real = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = String(input);
    if (!url.startsWith('/api/v1')) return real(input, init);
    const u = new URL(url, location.origin),
      p = u.pathname.replace('/api/v1', '');
    const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
    await new Promise((resolve) => setTimeout(resolve, 250));
    const method = init?.method ?? 'GET';
    if (p === '/auth/me' || p === '/auth/csrf') return json({ user: { id: 'u1', email: 'nutri@example.test', displayName: 'Mauricio Pelozo', role: 'professional' }, csrfToken: 'x', expiresAt: d });
    if (p === '/availability') return json({ date: u.searchParams.get('date'), timeZone: 'America/Argentina/Buenos_Aires', slots: ['09:00', '10:00', '11:00', '13:00', '15:00'].map((h) => ({ startsAt: at(h, u.searchParams.get('date')!), endsAt: at(h, u.searchParams.get('date')!) })) });
    if (p === '/patients' && method === 'GET') {
      const q = (u.searchParams.get('q') || '').toLowerCase();
      return json(page(patients.filter((x) => (x.firstName + ' ' + x.lastName + ' ' + (x.documentNumber ?? '')).toLowerCase().includes(q))));
    }
    if (p.endsWith('/consultations') && method === 'GET') return json(page(visits[p.split('/')[2]] ?? []));
    if (p.startsWith('/patients/') && method === 'GET') return json(patients.find((x) => x.id === p.split('/')[2]) ?? patients[0]);
    if (p === '/appointments' && method === 'GET') {
      const s = u.searchParams.get('status'), f = u.searchParams.get('from')!, t = u.searchParams.get('to')!;
      let list = appointments.filter((a) => { const k = a.startsAt.slice(0, 10); return k >= f && k <= t; });
      if (s) list = list.filter((a) => a.status === s);
      return json(page(list));
    }
    if (method !== 'GET') {
      const body = init?.body ? JSON.parse(String(init.body)) : {};
      return json({ ...patients[0], ...body, id: 'nuevo', status: body.status ?? 'confirmed' });
    }
    return json({});
  };
}
export default function Preview() {
  return <ExpressDashboard />;
}
