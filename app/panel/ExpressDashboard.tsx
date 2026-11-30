'use client';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  CalendarCheck,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Home,
  LayoutGrid,
  List,
  LogOut,
  Mail,
  Pencil,
  Phone,
  Plus,
  Search,
  Settings,
  SquareKanban,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import * as api from '@/lib/express-api';
import NewAppointment from './NewAppointment';

type Screen = 'Resumen' | 'Pacientes' | 'Agenda' | 'Ficha' | 'Configuración';
type ModalState =
  | { kind: 'patient'; patient?: api.Patient; appointment?: api.Appointment }
  | { kind: 'consultation'; appointment?: api.Appointment }
  | { kind: 'confirm'; appointment: api.Appointment; patient?: api.Patient }
  | { kind: 'cancel'; appointment: api.Appointment }
  | { kind: 'appointment'; patient?: api.Patient; date?: string }
  | null;
type Summary = {
  patients: api.Page<api.Patient>;
  today: api.Page<api.Appointment>;
  pending: api.Page<api.Appointment>;
  week: api.Page<api.Appointment>;
};
type FocusInfo = { id: string; patient: api.Patient | null; visits: api.Consultation[] };
const statusLabels: Record<api.AppointmentStatus, string> = {
  pending: 'Pendiente',
  confirmed: 'Confirmado',
  attended: 'Atendido',
  cancelled: 'Cancelado',
};
/** Qué período mira la agenda. */
type Period = 'dia' | 'semana' | 'mes' | 'rango';
/** Cómo se muestra ese período. */
type Layout = 'cuadricula' | 'lista' | 'kanban';
const PERIODS = [
  { value: 'dia', label: 'Día' },
  { value: 'semana', label: 'Semana' },
  { value: 'mes', label: 'Mes' },
  { value: 'rango', label: 'Fechas' },
] as const;
const LAYOUTS = [
  { value: 'cuadricula', label: 'Cuadrícula', icon: LayoutGrid },
  { value: 'lista', label: 'Lista', icon: List },
  { value: 'kanban', label: 'Kanban', icon: SquareKanban },
] as const;
const statusPlural: Record<api.AppointmentStatus, string> = {
  pending: 'Pendientes',
  confirmed: 'Confirmados',
  attended: 'Atendidos',
  cancelled: 'Cancelados',
};
const NAV = [
  { screen: 'Resumen', label: 'Hoy', icon: Home },
  { screen: 'Agenda', label: 'Agenda', icon: CalendarDays },
  { screen: 'Pacientes', label: 'Pacientes', icon: Users },
  { screen: 'Configuración', label: 'Configuración', icon: Settings },
] as const;
/** Una solicitud pendiente solo puede confirmarse cuando la persona confirmó su correo. */
const awaitingEmail = (appointment: api.Appointment) =>
  appointment.status === 'pending' && !appointment.contactEmailConfirmed;
const emptyPage = <T,>(): api.Page<T> => ({
  data: [],
  meta: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
});
const message = (e: unknown) =>
  e instanceof Error ? e.message : 'No pudimos completar la acción.';
const contactLine = (appointment: api.Appointment) =>
  [
    appointment.contactDocumentNumber && 'DNI ' + appointment.contactDocumentNumber,
    appointment.contactPhone,
    appointment.contactEmail,
  ]
    .filter(Boolean)
    .join(' · ');
const dayOf = (instant: string) => api.localDate(new Date(instant));
const minutesOf = (instant: string) => {
  const [hours, minutes] = api.localTime(instant).split(':').map(Number);
  return hours * 60 + minutes;
};
const nowMinutes = () => minutesOf(new Date().toISOString());
const byStart = (a: api.Appointment, b: api.Appointment) => a.startsAt.localeCompare(b.startsAt);
const longDate = (date: string) => {
  const text = new Intl.DateTimeFormat('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(date + 'T12:00:00'));
  return text.charAt(0).toUpperCase() + text.slice(1);
};
const shortDate = (date: string, today: string) =>
  date === today
    ? 'Hoy'
    : date === addDaysSafe(today, 1)
      ? 'Mañana'
      : new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: 'numeric', month: 'short' })
          .format(new Date(date + 'T12:00:00'))
          .replace(/\./g, '');
const addDaysSafe = (date: string, days: number) => api.addDays(date, days);
const weekday = (date: string) =>
  new Intl.DateTimeFormat('es-AR', { weekday: 'short' })
    .format(new Date(date + 'T12:00:00'))
    .replace('.', '');
const kg = (value: number) =>
  new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 }).format(value) + ' kg';
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
const TINTS = ['blue', 'teal', 'slate', 'coral'] as const;
const tint = (name: string) =>
  TINTS[[...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % TINTS.length];
/** Lunes = 0 (la semana arranca el lunes, como en Argentina). */
const weekdayIndex = (date: string) => (new Date(date + 'T12:00:00Z').getUTCDay() + 6) % 7;
const weekStart = (date: string) => api.addDays(date, -weekdayIndex(date));
function shiftMonth(date: string, months: number) {
  const [year, month] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 + months, 1)).toISOString().slice(0, 10);
}
const monthEnd = (date: string) => api.addDays(shiftMonth(date, 1), -1);
/** Días que ocupa el período elegido. */
function periodRange(period: Period, anchor: string, from: string, to: string): [string, string] {
  if (period === 'dia') return [anchor, anchor];
  if (period === 'mes') return [anchor.slice(0, 8) + '01', monthEnd(anchor)];
  if (period === 'rango') return [from, to];
  const start = weekStart(anchor);
  return [start, api.addDays(start, 6)];
}
/** Días que dibuja la cuadrícula: semanas completas cuando el período pasa de una semana. */
function gridDays(start: string, end: string) {
  const count = Math.round((Date.parse(end) - Date.parse(start)) / 864e5) + 1;
  if (count <= 7) return { kind: 'time' as const, days: rangeDays(start, end) };
  const first = weekStart(start),
    last = api.addDays(weekStart(end), 6);
  return { kind: 'month' as const, days: rangeDays(first, last) };
}
function rangeDays(start: string, end: string) {
  const days: string[] = [];
  for (let date = start; date <= end; date = api.addDays(date, 1)) days.push(date);
  return days;
}
const MAX_RANGE_DAYS = 62;
/** Trae todos los turnos del período, por tramos de hasta 21 días y con todas sus páginas. */
async function listAll(from: string, to: string, status: string, signal: AbortSignal) {
  const all: api.Appointment[] = [];
  for (let start = from; start <= to; ) {
    const candidate = api.addDays(start, 20),
      end = candidate > to ? to : candidate;
    for (let page = 1, pages = 1; page <= pages && page <= 25; page++) {
      const result = await api.listAppointments(start, end, page, status, signal);
      all.push(...result.data);
      pages = result.meta.totalPages;
    }
    start = api.addDays(end, 1);
  }
  return all;
}
const monthTitle = (date: string) => {
  const text = new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric' }).format(
    new Date(date.slice(0, 8) + '15T12:00:00'),
  );
  return text.charAt(0).toUpperCase() + text.slice(1);
};
const fmtDate = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('es-AR', options)
    .format(new Date(date + 'T12:00:00'))
    .replace(/\./g, '');
function agendaTitle(period: Period, anchor: string, from: string, to: string) {
  if (period === 'dia') return longDate(anchor);
  if (period === 'mes') return monthTitle(anchor);
  const [start, end] =
    period === 'rango' ? [from, to] : [weekStart(anchor), api.addDays(weekStart(anchor), 6)];
  if (start === end) return longDate(start);
  if (start.slice(0, 4) !== end.slice(0, 4))
    return `${fmtDate(start, { day: 'numeric', month: 'short', year: 'numeric' }).replace(/ de /g, ' ')} – ${fmtDate(end, { day: 'numeric', month: 'short', year: 'numeric' }).replace(/ de /g, ' ')}`;
  return start.slice(0, 7) === end.slice(0, 7)
    ? `${Number(start.slice(8))} – ${fmtDate(end, { day: 'numeric', month: 'long', year: 'numeric' })}`
    : `${fmtDate(start, { day: 'numeric', month: 'short' }).replace(' de ', ' ')} – ${fmtDate(end, { day: 'numeric', month: 'short' }).replace(' de ', ' ')} ${end.slice(0, 4)}`;
}
/** Datos de una solicitud para precargar una ficha nueva. */
function patientFromAppointment(appointment: api.Appointment): Partial<api.Patient> {
  const [firstName = '', ...rest] = appointment.contactName.trim().split(/\s+/);
  return {
    firstName,
    lastName: rest.join(' '),
    phone: appointment.contactPhone,
    email: appointment.contactEmail,
    documentNumber: appointment.contactDocumentNumber,
  };
}
function ageFrom(birthDate: string, today: string) {
  const [by, bm, bd] = birthDate.split('-').map(Number),
    [ty, tm, td] = today.split('-').map(Number);
  return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0);
}
/** Reparte turnos superpuestos en carriles para dibujarlos sin taparse. */
function layoutLanes(list: api.Appointment[]) {
  const ends: number[] = [];
  const items = [...list].sort(byStart).map((appointment) => {
    const start = minutesOf(appointment.startsAt),
      end = Math.max(start + 20, minutesOf(appointment.endsAt));
    let lane = ends.findIndex((value) => value <= start);
    if (lane < 0) {
      lane = ends.length;
      ends.push(end);
    } else ends[lane] = end;
    return { appointment, start, end, lane };
  });
  const firstHour = Math.min(8, ...items.map((item) => Math.floor(item.start / 60))),
    lastHour = Math.max(20, ...items.map((item) => Math.ceil(item.end / 60)));
  return { items, lanes: Math.max(1, ends.length), firstHour, lastHour };
}

export default function ExpressDashboard() {
  const today = api.localDate();
  const [session, setSession] = useState<api.Session | null>(null),
    [checking, setChecking] = useState(true),
    [accessError, setAccessError] = useState('');
  const [screen, setScreen] = useState<Screen>('Resumen'),
    [version, setVersion] = useState(0);
  const [summary, setSummary] = useState<Summary | null>(null),
    [patients, setPatients] = useState(() => emptyPage<api.Patient>()),
    [appointments, setAppointments] = useState(() => emptyPage<api.Appointment>());
  const [search, setSearch] = useState(''),
    [patientPage, setPatientPage] = useState(1),
    [status, setStatus] = useState('');
  const [period, setPeriod] = useState<Period>('semana'),
    [layout, setLayout] = useState<Layout>('cuadricula'),
    [day, setDay] = useState(today),
    [agendaSelected, setAgendaSelected] = useState(''),
    [focusId, setFocusId] = useState(''),
    [focusInfo, setFocusInfo] = useState<FocusInfo | null>(null),
    [minute, setMinute] = useState(nowMinutes);
  const [from, setFrom] = useState(today),
    [to, setTo] = useState(api.addDays(today, 6));
  const [patient, setPatient] = useState<api.Patient | null>(null),
    [history, setHistory] = useState(() => emptyPage<api.Consultation>()),
    [historyPage, setHistoryPage] = useState(1);
  const [loading, setLoading] = useState(false),
    [loadError, setLoadError] = useState(''),
    [modal, setModal] = useState<ModalState>(null);
  const [saving, setSaving] = useState(false),
    [formError, setFormError] = useState<unknown>(null),
    [toast, setToast] = useState('');
  const busy = useRef(false),
    requestSequence = useRef(0),
    detailSequence = useRef(0);
  const refresh = () => setVersion((value) => value + 1);
  // Tras cerrar un cuadro, si el control que lo abrió desapareció (la lista se recargó), el foco
  // pasa al contenido principal para que quien usa teclado no pierda su lugar.
  const restoreFocusUntil = useRef(0);
  useEffect(() => {
    if (loading || modal || Date.now() > restoreFocusUntil.current) return;
    const active = document.activeElement;
    if (!active || active === document.body || !active.isConnected)
      document.getElementById('panel-contenido')?.focus();
  }, [loading, modal]);
  const [openVisits, setOpenVisits] = useState<string[]>([]);
  const toggleVisit = (id: string) =>
    setOpenVisits((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  useEffect(() => {
    const timer = setInterval(() => setMinute(nowMinutes()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const checkSession = useCallback(async () => {
    setChecking(true);
    setAccessError('');
    try {
      const value = await api.getSession();
      if (value.user.role !== 'professional')
        throw new Error('Esta cuenta no tiene acceso al consultorio.');
      setSession(value);
    } catch (e) {
      if (e instanceof api.ExpressApiError && e.status === 401)
        window.location.replace('/ingresar');
      else setAccessError(message(e));
    } finally {
      setChecking(false);
    }
  }, []);
  useEffect(() => {
    void checkSession();
  }, [checkSession]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 5000);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    setFormError(null);
  }, [modal]);

  useEffect(() => {
    if (!session) return;
    const sequence = ++requestSequence.current,
      controller = new AbortController();
    setLoading(true);
    setLoadError('');
    const run = async () => {
      try {
        if (screen === 'Resumen') {
          const [people, todayList, pending, week] = await Promise.all([
            api.listPatients('', 1, controller.signal),
            api.listAppointments(today, today, 1, '', controller.signal),
            api.listAppointments(today, api.addDays(today, 30), 1, 'pending', controller.signal),
            api.listAppointments(today, api.addDays(today, 6), 1, '', controller.signal),
          ]);
          if (sequence === requestSequence.current)
            setSummary({ patients: people, today: todayList, pending, week });
        } else if (screen === 'Pacientes') {
          const result = await api.listPatients(search, patientPage, controller.signal);
          if (sequence === requestSequence.current) setPatients(result);
        } else if (screen === 'Agenda') {
          if (
            period === 'rango' &&
            (!from || !to || from > to || to > api.addDays(from, MAX_RANGE_DAYS - 1))
          )
            throw new Error(
              `Elegí un período de hasta ${MAX_RANGE_DAYS} días, con la fecha final después de la inicial.`,
            );
          let [start, end] = periodRange(period, day, from, to);
          if (layout === 'cuadricula') {
            const grid = gridDays(start, end).days;
            [start, end] = [grid[0], grid[grid.length - 1]];
          }
          // El kanban siempre trae todos los estados: cada columna es uno.
          const data = await listAll(start, end, layout === 'kanban' ? '' : status, controller.signal);
          if (sequence === requestSequence.current)
            setAppointments({
              data,
              meta: { page: 1, pageSize: data.length, total: data.length, totalPages: 1 },
            });
        } else if (screen === 'Ficha' && patient) {
          const result = await api.listConsultations(patient.id, historyPage);
          if (sequence === requestSequence.current) setHistory(result);
        }
      } catch (e) {
        if (sequence === requestSequence.current && !controller.signal.aborted)
          setLoadError(message(e));
      } finally {
        if (sequence === requestSequence.current && !controller.signal.aborted) setLoading(false);
      }
    };
    const timer = setTimeout(() => void run(), screen === 'Pacientes' ? 250 : 0);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [
    session,
    screen,
    search,
    patientPage,
    from,
    to,
    status,
    period,
    layout,
    day,
    patient?.id,
    historyPage,
    version,
    today,
  ]);

  // Turno destacado en "Hoy": el elegido, o el próximo que todavía no terminó.
  const todayList = (summary?.today.data ?? []).slice().sort(byStart);
  const nextUp = todayList.find(
    (item) =>
      item.status !== 'cancelled' && item.status !== 'attended' && minutesOf(item.endsAt) > minute,
  );
  const focus = todayList.find((item) => item.id === focusId) ?? nextUp ?? null;
  const focusPatientId = focus?.patientId ?? '';
  useEffect(() => {
    if (!focusPatientId) return;
    let active = true;
    Promise.all([api.getPatient(focusPatientId), api.listConsultations(focusPatientId, 1)])
      .then(([value, visits]) => {
        if (active) setFocusInfo({ id: focusPatientId, patient: value, visits: visits.data });
      })
      .catch(() => {
        if (active) setFocusInfo({ id: focusPatientId, patient: null, visits: [] });
      });
    return () => {
      active = false;
    };
  }, [focusPatientId, version]);
  const focusDetails = focusInfo?.id === focusPatientId ? focusInfo : null;
  const selectedAppointment = appointments.data.find((item) => item.id === agendaSelected);
  const [rangeStart, rangeEnd] = periodRange(period, day, from, to);
  const grid =
    rangeStart && rangeEnd && rangeStart <= rangeEnd
      ? gridDays(rangeStart, rangeEnd)
      : { kind: 'time' as const, days: [day] };
  useEffect(() => {
    if (!agendaSelected) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) setAgendaSelected('');
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [agendaSelected]);

  function navigate(next: Screen) {
    detailSequence.current++;
    setScreen(next);
    setLoadError('');
  }
  function openDay(date: string, appointmentId = '') {
    setDay(date);
    setPeriod('dia');
    if (screen !== 'Agenda') setLayout('cuadricula');
    setStatus('');
    setAgendaSelected(appointmentId);
    navigate('Agenda');
  }
  function openPendingAgenda() {
    setFrom(today);
    setTo(api.addDays(today, 30));
    setStatus('pending');
    setPeriod('rango');
    setLayout('lista');
    navigate('Agenda');
  }
  function stepAgenda(direction: number) {
    setAgendaSelected('');
    setDay((current) =>
      period === 'dia'
        ? api.addDays(current, direction)
        : period === 'mes'
          ? shiftMonth(current, direction)
          : api.addDays(current, 7 * direction),
    );
  }
  function switchPeriod(next: Period) {
    setAgendaSelected('');
    if (next === 'rango' && period !== 'rango') {
      // El rango arranca en lo que se estaba mirando.
      const [start, end] = periodRange(period, day, from, to);
      setFrom(start);
      setTo(end);
    }
    setPeriod(next);
  }
  function switchLayout(next: Layout) {
    setLayout(next);
    setAgendaSelected('');
  }
  /** Saltar a una fecha puntual: se muestra en el período actual (o en el día, si era un rango). */
  function goToDate(date: string) {
    if (!date) return;
    setAgendaSelected('');
    setDay(date);
    if (period === 'rango') setPeriod('dia');
  }
  function newAppointmentOn(date: string) {
    if (date < today) setToast('No se pueden cargar turnos en días que ya pasaron.');
    else openModal({ kind: 'appointment', date });
  }
  /** Mover una tarjeta en el kanban abre la acción que corresponde a ese cambio de estado. */
  function moveAppointment(appointment: api.Appointment, target: api.AppointmentStatus) {
    if (appointment.status === target) return;
    if (target === 'confirmed') {
      if (appointment.status !== 'pending')
        setToast('Solo una solicitud pendiente puede pasar a confirmada.');
      else if (!appointment.contactEmailConfirmed)
        setToast('La persona todavía no confirmó su correo; el turno no se puede confirmar.');
      else openModal({ kind: 'confirm', appointment });
    } else if (target === 'cancelled') {
      if (appointment.status !== 'pending' && appointment.status !== 'confirmed')
        setToast('Ese turno ya no se puede cancelar.');
      else openModal({ kind: 'cancel', appointment });
    } else if (target === 'attended') {
      if (appointment.status !== 'confirmed' || !appointment.patientId)
        setToast('Para registrar la consulta, el turno tiene que estar confirmado y con ficha.');
      else if (dayOf(appointment.startsAt) > today)
        setToast('La consulta se puede registrar a partir del día del turno.');
      else void registerFromAppointment(appointment);
    } else setToast('Un turno no puede volver a pendiente.');
  }
  async function openPatient(patientId: string) {
    const sequence = ++detailSequence.current;
    setScreen('Ficha');
    setPatient(null);
    setHistory(emptyPage());
    setHistoryPage(1);
    setLoadError('');
    setLoading(true);
    try {
      const result = await api.getPatient(patientId);
      if (sequence === detailSequence.current) {
        setPatient(result);
        refresh();
      }
    } catch (e) {
      if (sequence === detailSequence.current) {
        setLoadError(message(e));
        setLoading(false);
      }
    }
  }
  function openModal(value: ModalState) {
    setFormError(null);
    setModal(value);
  }
  async function save(action: () => Promise<void>, success: string) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setFormError(null);
    try {
      await action();
      setModal(null);
      setToast(success);
      refresh();
      return true;
    } catch (e) {
      setFormError(e);
      return false;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  async function signOut() {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setLoadError('');
    try {
      await api.logout();
      setSession(null);
      window.location.replace('/ingresar');
    } catch (e) {
      if (e instanceof api.ExpressApiError && e.status === 401)
        window.location.replace('/ingresar');
      else setLoadError(message(e));
      busy.current = false;
      setSaving(false);
    }
  }
  async function savePatient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (modal?.kind !== 'patient') return;
    const fields = new FormData(event.currentTarget),
      text = (name: string) => String(fields.get(name) || '').trim(),
      optional = (name: string) => text(name) || null;
    const input: api.PatientInput = {
      firstName: text('firstName'),
      lastName: text('lastName'),
      phone: text('phone'),
      documentNumber: optional('documentNumber'),
      birthDate: optional('birthDate'),
      email: optional('email'),
      background: optional('background'),
      allergies: optional('allergies'),
      medication: optional('medication'),
    };
    const current = modal.patient,
      appointment = modal.appointment;
    let savedPatient: api.Patient | undefined;
    const ok = await save(
      async () => {
        const saved = current
          ? await api.editPatient(current.id, input)
          : await api.createPatient(input);
        savedPatient = saved;
        detailSequence.current++;
        setPatient(saved);
        setHistoryPage(1);
        setHistory(emptyPage());
        setScreen('Ficha');
      },
      current ? 'Ficha actualizada' : 'Paciente registrado',
    );
    if (ok && appointment && savedPatient)
      openModal({ kind: 'confirm', appointment, patient: savedPatient });
  }
  async function saveConsultation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!patient || modal?.kind !== 'consultation') return;
    const fields = new FormData(event.currentTarget),
      text = (name: string) => String(fields.get(name) || '').trim(),
      optional = (name: string) => text(name) || null,
      numeric = (name: string) => (text(name) ? Number(text(name)) : null);
    const input: api.ConsultationInput = {
      date: text('date'),
      reason: text('reason'),
      instructions: text('instructions'),
      objective: optional('objective'),
      observations: optional('observations'),
      weightKg: numeric('weightKg'),
      heightCm: numeric('heightCm'),
      waistCm: numeric('waistCm'),
      appointmentId: modal.appointment?.id ?? null,
    };
    await save(async () => {
      await api.createConsultation(patient.id, input);
      setHistoryPage(1);
    }, 'Consulta guardada en el historial');
  }
  async function registerFromAppointment(appointment: api.Appointment) {
    if (!appointment.patientId) return;
    try {
      const selected = await api.getPatient(appointment.patientId);
      detailSequence.current++;
      setPatient(selected);
      setHistoryPage(1);
      setHistory(emptyPage());
      setScreen('Ficha');
      openModal({ kind: 'consultation', appointment });
    } catch (e) {
      setLoadError(message(e));
    }
  }
  async function copyBookingLink() {
    try {
      await navigator.clipboard.writeText(window.location.origin + '/solicitar-turno');
      setToast('Enlace copiado');
    } catch {
      setToast('No pudimos copiar el enlace. Copialo desde la barra del navegador.');
    }
  }

  if (checking)
    return (
      <div className="nb-connect" role="status">
        <span className="nb-logo" aria-hidden="true">
          <CalendarCheck size={22} />
        </span>
        <h1>Abriendo tu consultorio</h1>
        <p>Preparando la agenda de hoy…</p>
      </div>
    );
  if (accessError)
    return (
      <div className="nb-connect" role="alert">
        <h1>No pudimos abrir el consultorio</h1>
        <p>{accessError}</p>
        <button className="nb-btn primary" onClick={() => void checkSession()}>
          Volver a intentar
        </button>
        <a className="nb-link" href="/ingresar">
          Volver al acceso
        </a>
      </div>
    );
  if (!session)
    return (
      <div className="nb-connect" role="status">
        Abriendo el acceso profesional…
      </div>
    );

  const firstName = session.user.displayName.split(/\s+/)[0] || 'de nuevo';
  const patientBase =
    modal?.kind === 'patient'
      ? (modal.patient ??
        (modal.appointment ? patientFromAppointment(modal.appointment) : undefined))
      : undefined;
  const activeNav = screen === 'Ficha' ? 'Pacientes' : screen;

  const patientMatch = (appointment: api.Appointment) =>
    appointment.status === 'pending' ? (
      <span className={appointment.patientId ? 'nb-match known' : 'nb-match'}>
        {appointment.patientId ? 'Paciente existente' : 'Sin ficha'}
      </span>
    ) : null;
  const appointmentActions = (appointment: api.Appointment, onDark = false) => {
    const future = dayOf(appointment.startsAt) > today;
    const solid = onDark ? 'nb-btn light' : 'nb-btn primary',
      soft = onDark ? 'nb-btn glass' : 'nb-btn ghost';
    return (
      <div className="nb-actions-row">
        {appointment.status === 'confirmed' && appointment.patientId && (
          <button
            className={solid}
            disabled={future}
            title={future ? 'Disponible a partir del día del turno' : undefined}
            onClick={() => void registerFromAppointment(appointment)}
          >
            Registrar consulta
          </button>
        )}
        {appointment.status === 'pending' && appointment.contactEmailConfirmed && (
          <button className={solid} onClick={() => openModal({ kind: 'confirm', appointment })}>
            Confirmar turno
          </button>
        )}
        {appointment.patientId && (
          <button className={soft} onClick={() => void openPatient(appointment.patientId!)}>
            Ver ficha
          </button>
        )}
        {['pending', 'confirmed'].includes(appointment.status) && (
          <button
            className={onDark ? 'nb-link on-dark' : 'nb-link danger'}
            onClick={() => openModal({ kind: 'cancel', appointment })}
          >
            Cancelar turno
          </button>
        )}
      </div>
    );
  };

  const errorTile = loadError && (
    <div className="nb-alert" role="alert">
      <AlertTriangle size={18} aria-hidden="true" />
      <div>
        <p>{loadError}</p>
        <div className="nb-actions-row">
          <button className="nb-btn ghost small" onClick={refresh}>
            Volver a intentar
          </button>
          <a className="nb-link" href="/ingresar" target="_blank" rel="noopener noreferrer">
            Volver a ingresar
          </a>
        </div>
      </div>
    </div>
  );

  return (
    <div className="nb">
      <a className="nb-skip" href="#panel-contenido">
        Saltar al contenido principal
      </a>
      <header className="nb-top">
        <button className="nb-brand" onClick={() => navigate('Resumen')}>
          <span className="nb-logo" aria-hidden="true">
            <CalendarCheck size={17} />
          </span>
          <span translate="no">NutriBalance</span>
        </button>
        <nav className="nb-tabs" aria-label="Secciones del consultorio">
          {NAV.map(({ screen: target, label, icon: Icon }) => (
            <button
              key={target}
              aria-current={activeNav === target ? 'page' : undefined}
              onClick={() => navigate(target)}
            >
              <Icon size={17} aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>
        <form
          className="nb-search"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            navigate('Pacientes');
          }}
        >
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            aria-label="Buscar pacientes por nombre, apellido o DNI"
            placeholder="Buscar paciente o DNI…"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPatientPage(1);
              if (screen !== 'Pacientes') navigate('Pacientes');
            }}
          />
        </form>
        <div className="nb-top-actions">
          <button className="nb-btn primary" onClick={() => openModal({ kind: 'appointment' })}>
            <Plus size={17} aria-hidden="true" />
            <span className="nb-hide-sm">Nuevo turno</span>
            <span className="sr-only nb-show-sm">Nuevo turno</span>
          </button>
          <span className={'nb-avatar t-blue'} aria-hidden="true">
            {initials(session.user.displayName)}
          </span>
        </div>
      </header>

      <main id="panel-contenido" className="nb-main" tabIndex={-1}>
        {screen === 'Resumen' && (
          <>
            <div className="nb-hello">
              <div>
                <h1>Hola, {firstName}</h1>
                <p>
                  {longDate(today)}
                  {summary &&
                    ` · ${summary.today.meta.total} ${summary.today.meta.total === 1 ? 'turno' : 'turnos'} hoy`}
                </p>
              </div>
            </div>
            {errorTile}
            {loading && !summary ? (
              <div className="nb-bento" aria-hidden="true">
                <div className="nb-tile nb-skel nb-hero" />
                <div className="nb-tile nb-skel nb-span2" />
                <div className="nb-tile nb-skel" />
                <div className="nb-tile nb-skel" />
              </div>
            ) : (
              summary && (
                <div className="nb-bento">
                  <FocusTile
                    appointment={focus}
                    isNext={!!focus && focus.id === nextUp?.id}
                    details={focusDetails}
                    today={today}
                    minute={minute}
                    chip={focus ? <StatusChip appointment={focus} /> : null}
                    match={focus ? patientMatch(focus) : null}
                    actions={focus ? appointmentActions(focus, true) : null}
                    upcoming={
                      summary.week.data
                        .slice()
                        .sort(byStart)
                        .find(
                          (item) =>
                            item.status !== 'cancelled' && dayOf(item.startsAt) > today,
                        ) ?? null
                    }
                    onOpenUpcoming={(item) => openDay(dayOf(item.startsAt), item.id)}
                    onNew={() => openModal({ kind: 'appointment' })}
                  />
                  <section className="nb-tile nb-span2" aria-labelledby="tile-day">
                    <div className="nb-tile-head">
                      <h2 id="tile-day">Tu día</h2>
                      <button className="nb-link" onClick={() => openDay(today)}>
                        Ver agenda <ArrowUpRight size={15} aria-hidden="true" />
                      </button>
                    </div>
                    <DayStrip
                      list={todayList}
                      minute={minute}
                      selectedId={focus?.id ?? ''}
                      onSelect={setFocusId}
                    />
                  </section>
                  <section className="nb-tile" aria-labelledby="tile-pending">
                    <div className="nb-tile-head">
                      <h2 id="tile-pending">
                        Por confirmar <span className="nb-count">{summary.pending.meta.total}</span>
                      </h2>
                      {summary.pending.meta.total > 0 && (
                        <button className="nb-link" onClick={openPendingAgenda}>
                          Ver todas
                        </button>
                      )}
                    </div>
                    {summary.pending.data.length ? (
                      <ul className="nb-people">
                        {summary.pending.data.slice(0, 4).map((appointment) => (
                          <li key={appointment.id}>
                            <Avatar name={appointment.contactName} />
                            <div className="nb-grow">
                              <strong>{appointment.contactName}</strong>
                              <small>
                                {shortDate(dayOf(appointment.startsAt), today)} ·{' '}
                                {api.localTime(appointment.startsAt)}
                              </small>
                            </div>
                            {appointment.contactEmailConfirmed ? (
                              <button
                                className="nb-btn ghost small"
                                onClick={() => openModal({ kind: 'confirm', appointment })}
                              >
                                Confirmar
                              </button>
                            ) : (
                              <span className="nb-chip s-waiting">Correo sin confirmar</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <Empty icon={<Check size={20} />} title="Todo al día">
                        No hay solicitudes esperando tu confirmación.
                      </Empty>
                    )}
                  </section>
                  <WeekTile
                    week={summary.week}
                    patients={summary.patients.meta.total}
                    today={today}
                    onOpenDay={(date) => openDay(date)}
                    onPatients={() => navigate('Pacientes')}
                  />
                </div>
              )
            )}
          </>
        )}

        {screen === 'Agenda' && (
          <>
            <div className="nb-calbar">
              <div className="nb-calnav">
                {period !== 'rango' && (
                  <>
                    <button
                      className="nb-btn ghost small"
                      onClick={() => {
                        setDay(today);
                        setAgendaSelected('');
                      }}
                    >
                      Hoy
                    </button>
                    <button className="nb-icon" aria-label="Anterior" onClick={() => stepAgenda(-1)}>
                      <ChevronLeft size={18} />
                    </button>
                    <button className="nb-icon" aria-label="Siguiente" onClick={() => stepAgenda(1)}>
                      <ChevronRight size={18} />
                    </button>
                  </>
                )}
                <h1>{agendaTitle(period, day, from, to)}</h1>
              </div>
              <div className="nb-seg" role="group" aria-label="Período">
                {PERIODS.map(({ value, label }) => (
                  <button
                    key={value}
                    aria-pressed={period === value}
                    onClick={() => switchPeriod(value)}
                  >
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="nb-toolbar nb-agenda-tools">
              <div className="nb-agenda-left">
                <div className="nb-seg nb-layout-seg" role="group" aria-label="Forma de ver la agenda">
                  {LAYOUTS.map(({ value, label, icon: Icon }) => (
                    <button
                      key={value}
                      aria-pressed={layout === value}
                      onClick={() => switchLayout(value)}
                    >
                      <Icon size={16} aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
                {period === 'rango' ? (
                  <div className="nb-daynav">
                    <label className="nb-inline-field">
                      Desde
                      <input
                        type="date"
                        value={from}
                        onChange={(event) => {
                          const start = event.target.value;
                          setFrom(start);
                          if (to < start || to > api.addDays(start, MAX_RANGE_DAYS - 1))
                            setTo(api.addDays(start, 6));
                        }}
                        required
                      />
                    </label>
                    <label className="nb-inline-field">
                      Hasta
                      <input
                        type="date"
                        value={to}
                        min={from}
                        max={api.addDays(from, MAX_RANGE_DAYS - 1)}
                        onChange={(event) => setTo(event.target.value)}
                        required
                      />
                    </label>
                  </div>
                ) : (
                  <label className="nb-inline-field">
                    Ir a la fecha
                    <input
                      type="date"
                      value={day}
                      onChange={(event) => goToDate(event.target.value)}
                    />
                  </label>
                )}
              </div>
              {layout !== 'kanban' && (
                <div className="nb-filters" role="group" aria-label="Filtrar por estado">
                  {[['', 'Todos'], ...Object.entries(statusLabels)].map(([value, label]) => (
                    <button
                      key={value || 'all'}
                      aria-pressed={status === value}
                      onClick={() => setStatus(value)}
                    >
                      {value && <span className={'nb-dot s-' + value} aria-hidden="true" />}
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {layout === 'kanban' && (
              <p className="nb-kanban-help">
                Arrastrá una tarjeta a otra columna para confirmar el turno, cancelarlo o registrar la
                consulta. También podés usar los botones de cada tarjeta.
              </p>
            )}
            {errorTile}
            {loading ? (
              <div className="nb-tile nb-skel nb-skel-grid" aria-hidden="true" />
            ) : layout === 'cuadricula' ? (
              <section className="nb-tile nb-cal-tile" aria-label={agendaTitle(period, day, from, to)}>
                {grid.kind === 'time' ? (
                  <TimeGrid
                    days={grid.days}
                    list={appointments.data}
                    today={today}
                    minute={minute}
                    selectedId={agendaSelected}
                    onSelect={setAgendaSelected}
                    onDayClick={(date) => openDay(date)}
                    onSlotClick={newAppointmentOn}
                  />
                ) : (
                  <MonthGrid
                    days={grid.days}
                    from={rangeStart}
                    to={rangeEnd}
                    list={appointments.data}
                    today={today}
                    onSelect={setAgendaSelected}
                    onDayClick={(date) => openDay(date)}
                  />
                )}
              </section>
            ) : layout === 'kanban' ? (
              <KanbanBoard
                list={appointments.data}
                today={today}
                onMove={moveAppointment}
                onSelect={setAgendaSelected}
                renderActions={(appointment) => appointmentActions(appointment)}
              />
            ) : (
              <section className="nb-tile" aria-label="Lista de turnos">
                {appointments.data.length ? (
                  Object.entries(
                    appointments.data
                      .slice()
                      .sort(byStart)
                      .reduce<Record<string, api.Appointment[]>>((groups, item) => {
                        (groups[dayOf(item.startsAt)] ??= []).push(item);
                        return groups;
                      }, {}),
                  ).map(([date, items]) => (
                    <div className="nb-daygroup" key={date}>
                      <h2>
                        <button className="nb-link plain" onClick={() => openDay(date)}>
                          {longDate(date)}
                        </button>
                        <small>
                          {items.length} {items.length === 1 ? 'turno' : 'turnos'}
                        </small>
                      </h2>
                      <ul className="nb-rows">
                        {items.map((appointment) => (
                          <li key={appointment.id} className={'nb-row is-' + appointment.status}>
                            <span className="nb-time">{api.localTime(appointment.startsAt)}</span>
                            <Avatar name={appointment.contactName} />
                            <div className="nb-grow">
                              <strong>{appointment.contactName}</strong>
                              <small>{contactLine(appointment)}</small>
                              {patientMatch(appointment)}
                            </div>
                            <StatusChip appointment={appointment} />
                            {appointmentActions(appointment)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))
                ) : (
                  <Empty icon={<CalendarDays size={22} />} title="Sin turnos en el período">
                    Probá con otro período o con otro estado.
                  </Empty>
                )}
              </section>
            )}
            {selectedAppointment && (
              <aside className="nb-sheet" aria-label="Detalle del turno">
                <AppointmentDetail
                  appointment={selectedAppointment}
                  chip={<StatusChip appointment={selectedAppointment} />}
                  match={patientMatch(selectedAppointment)}
                  actions={appointmentActions(selectedAppointment)}
                  onClose={() => setAgendaSelected('')}
                />
              </aside>
            )}
          </>
        )}

        {screen === 'Pacientes' && (
          <>
            <div className="nb-pagehead">
              <div>
                <h1>Pacientes</h1>
                <p>
                  {patients.meta.total} {patients.meta.total === 1 ? 'ficha' : 'fichas'}
                  {search && ` para “${search}”`}
                </p>
              </div>
              <button className="nb-btn primary" onClick={() => openModal({ kind: 'patient' })}>
                <UserPlus size={17} aria-hidden="true" />
                Nuevo paciente
              </button>
            </div>
            <div className="nb-toolbar">
              <label className="nb-search big">
                <Search size={18} aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Buscar pacientes"
                  placeholder="Buscar por nombre, apellido o DNI…"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPatientPage(1);
                  }}
                />
              </label>
            </div>
            {errorTile}
            {loading ? (
              <div className="nb-cards" aria-hidden="true">
                {[0, 1, 2, 3, 4, 5].map((key) => (
                  <div key={key} className="nb-tile nb-skel nb-skel-card" />
                ))}
              </div>
            ) : patients.data.length ? (
              <>
                <ul className="nb-cards">
                  {patients.data.map((value) => (
                    <li key={value.id}>
                      <button className="nb-tile nb-pcard" onClick={() => void openPatient(value.id)}>
                        <Avatar name={api.fullName(value)} large />
                        <span className="nb-grow">
                          <strong>{api.fullName(value)}</strong>
                          <small>
                            {value.documentNumber ? 'DNI ' + value.documentNumber : 'Sin DNI'}
                          </small>
                        </span>
                        <span className="nb-pcard-meta">
                          <span>
                            <Phone size={14} aria-hidden="true" />
                            {value.phone}
                          </span>
                          {value.email && (
                            <span>
                              <Mail size={14} aria-hidden="true" />
                              {value.email}
                            </span>
                          )}
                        </span>
                        {value.allergies && (
                          <span className="nb-allergy small">
                            <AlertTriangle size={13} aria-hidden="true" />
                            {value.allergies}
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
                <Pagination meta={patients.meta} onChange={setPatientPage} />
              </>
            ) : (
              !loadError && (
                <div className="nb-tile">
                  <Empty icon={<Users size={22} />} title={search ? 'Sin resultados' : 'Tu primera ficha'}>
                    {search
                      ? 'No encontramos pacientes con esa búsqueda.'
                      : 'Registrá a tu primer paciente para empezar el seguimiento.'}
                    <button
                      className="nb-btn ghost small"
                      onClick={() => openModal({ kind: 'patient' })}
                    >
                      <UserPlus size={16} aria-hidden="true" />
                      Nuevo paciente
                    </button>
                  </Empty>
                </div>
              )
            )}
          </>
        )}

        {screen === 'Ficha' && (
          <>
            <button className="nb-back" onClick={() => navigate('Pacientes')}>
              <ArrowLeft size={16} aria-hidden="true" />
              Pacientes
            </button>
            {errorTile}
            {!patient ? (
              !loadError && (
                <div className="nb-bento" aria-hidden="true">
                  <div className="nb-tile nb-skel nb-span3" />
                  <div className="nb-tile nb-skel nb-span2" />
                  <div className="nb-tile nb-skel" />
                </div>
              )
            ) : (
              <PatientRecord
                patient={patient}
                history={history}
                loading={loading}
                today={today}
                openVisits={openVisits}
                onToggleVisit={toggleVisit}
                onHistoryPage={setHistoryPage}
                onEdit={() => openModal({ kind: 'patient', patient })}
                onAppointment={() => openModal({ kind: 'appointment', patient })}
                onConsultation={() => openModal({ kind: 'consultation' })}
              />
            )}
          </>
        )}

        {screen === 'Configuración' && (
          <>
            <div className="nb-pagehead">
              <div>
                <h1>Configuración</h1>
                <p>Tu cuenta y la página donde tus pacientes piden turno.</p>
              </div>
            </div>
            <div className="nb-bento settings">
              <section className="nb-tile nb-profile" aria-labelledby="set-profile">
                <Avatar name={session.user.displayName} large />
                <div>
                  <h2 id="set-profile">{session.user.displayName}</h2>
                  <p>Nutricionista · NutriBalance</p>
                </div>
              </section>
              <section className="nb-tile" aria-labelledby="set-account">
                <h2 id="set-account">Cuenta</h2>
                <dl className="nb-facts">
                  <div>
                    <dt>Correo de acceso</dt>
                    <dd>{session.user.email}</dd>
                  </div>
                </dl>
                <button
                  className="nb-btn ghost"
                  disabled={saving}
                  onClick={() => void signOut()}
                >
                  <LogOut size={17} aria-hidden="true" />
                  Cerrar sesión
                </button>
              </section>
              <section className="nb-tile nb-span2" aria-labelledby="set-public">
                <h2 id="set-public">Turnos en línea</h2>
                <p>
                  Compartí este enlace con tus pacientes. Las solicitudes llegan a “Por confirmar”.
                </p>
                <div className="nb-linkbox">
                  <code>/solicitar-turno</code>
                  <div className="nb-actions-row">
                    <button className="nb-btn primary small" onClick={() => void copyBookingLink()}>
                      <Copy size={16} aria-hidden="true" />
                      Copiar enlace
                    </button>
                    <a className="nb-btn ghost small" href="/solicitar-turno" target="_blank" rel="noopener noreferrer">
                      Abrir <ArrowUpRight size={15} aria-hidden="true" />
                    </a>
                    <Link className="nb-link" href="/">
                      Ver página pública
                    </Link>
                  </div>
                </div>
              </section>
            </div>
          </>
        )}
        <footer className="nb-foot">
          <span translate="no">NutriBalance</span> · Solo datos ficticios.
        </footer>
      </main>

      <nav className="nb-tabbar" aria-label="Secciones del consultorio en el celular">
        {NAV.map(({ screen: target, label, icon: Icon }) => (
          <button
            key={target}
            aria-current={activeNav === target ? 'page' : undefined}
            onClick={() => navigate(target)}
          >
            <Icon size={20} aria-hidden="true" />
            {label === 'Configuración' ? 'Ajustes' : label}
          </button>
        ))}
      </nav>

      {modal && (
        <Dialog
          title={
            modal.kind === 'patient'
              ? modal.patient
                ? 'Editar paciente'
                : 'Nuevo paciente'
              : modal.kind === 'consultation'
                ? 'Registrar consulta'
                : modal.kind === 'confirm'
                  ? 'Confirmar turno'
                  : modal.kind === 'appointment'
                    ? 'Nuevo turno'
                    : 'Cancelar turno'
          }
          busy={saving}
          onClose={() => setModal(null)}
          onClosed={() => {
            restoreFocusUntil.current = Date.now() + 8000;
          }}
        >
          {modal.kind === 'patient' && (
            <form onSubmit={savePatient}>
              {!modal.patient && modal.appointment && (
                <p className="nb-notice">
                  Completamos la ficha con los datos de la solicitud. Revisalos antes de guardar.
                </p>
              )}
              <fieldset disabled={saving}>
                <legend>Datos personales</legend>
                <div className="nb-form-grid">
                  <Field label="Nombre *" name="firstName" value={patientBase?.firstName} maxLength={80} required error={formError} autoComplete="off" />
                  <Field label="Apellido *" name="lastName" value={patientBase?.lastName} maxLength={80} required error={formError} autoComplete="off" />
                  <Field label="Teléfono *" name="phone" type="tel" value={patientBase?.phone} minLength={6} maxLength={30} required error={formError} autoComplete="off" />
                  <Field label="DNI" name="documentNumber" value={patientBase?.documentNumber} pattern="[0-9]{7,9}" maxLength={9} inputMode="numeric" error={formError} hint="Solo números, de 7 a 9 dígitos." />
                  <Field label="Fecha de nacimiento" name="birthDate" type="date" max={today} value={patientBase?.birthDate} error={formError} />
                  <Field label="Correo" name="email" type="email" maxLength={254} value={patientBase?.email} error={formError} autoComplete="off" spellCheck={false} />
                </div>
              </fieldset>
              <fieldset disabled={saving}>
                <legend>Historia clínica</legend>
                <TextField label="Antecedentes" name="background" value={patientBase?.background} maxLength={4000} error={formError} />
                <TextField label="Alergias" name="allergies" value={patientBase?.allergies} maxLength={2000} error={formError} />
                <TextField label="Medicación" name="medication" value={patientBase?.medication} maxLength={2000} error={formError} />
              </fieldset>
              <FormError error={formError} />
              <FormActions busy={saving} label="Guardar ficha" onCancel={() => setModal(null)} />
            </form>
          )}
          {modal.kind === 'consultation' && patient && (
            <form onSubmit={saveConsultation}>
              <div className="nb-subject">
                <Avatar name={api.fullName(patient)} />
                <div>
                  <strong>{api.fullName(patient)}</strong>
                  <small>
                    {patient.documentNumber ? 'DNI ' + patient.documentNumber : 'Sin DNI'}
                    {modal.appointment &&
                      ` · Turno del ${api.dateText(dayOf(modal.appointment.startsAt))} a las ${api.localTime(modal.appointment.startsAt)}`}
                  </small>
                </div>
              </div>
              {modal.appointment && (
                <p className="nb-notice">Al guardar, el turno queda marcado como atendido.</p>
              )}
              {patient.allergies && (
                <p className="nb-allergy">
                  <AlertTriangle size={15} aria-hidden="true" />
                  Alergias: {patient.allergies}
                </p>
              )}
              <fieldset disabled={saving}>
                <legend>Mediciones</legend>
                <div className="nb-form-grid four">
                  <Field
                    label="Fecha *"
                    name="date"
                    type="date"
                    value={modal.appointment ? dayOf(modal.appointment.startsAt) : today}
                    max={today}
                    required
                    error={formError}
                  />
                  <Field label="Peso (kg)" name="weightKg" type="number" min="0.01" max="500" step="0.01" inputMode="decimal" error={formError} />
                  <Field label="Talla (cm)" name="heightCm" type="number" min="0.01" max="250" step="0.01" inputMode="decimal" error={formError} />
                  <Field label="Cintura (cm)" name="waistCm" type="number" min="0.01" max="300" step="0.01" inputMode="decimal" error={formError} />
                </div>
              </fieldset>
              <fieldset disabled={saving}>
                <legend>Consulta</legend>
                <TextField label="Motivo de consulta *" name="reason" maxLength={500} required error={formError} rows={2} />
                <TextField label="Observaciones" name="observations" maxLength={4000} error={formError} />
                <TextField label="Objetivos" name="objective" maxLength={1000} error={formError} rows={2} />
                <TextField label="Indicaciones *" name="instructions" maxLength={4000} required error={formError} />
              </fieldset>
              <FormError error={formError} />
              <FormActions busy={saving} label="Guardar consulta" onCancel={() => setModal(null)} />
            </form>
          )}
          {modal.kind === 'confirm' && (
            <ConfirmAppointment
              appointment={modal.appointment}
              initialPatient={modal.patient}
              busy={saving}
              error={formError}
              onConfirm={(patientId) =>
                void save(async () => {
                  await api.changeAppointment(modal.appointment.id, 'confirmed', patientId);
                }, 'Turno confirmado')
              }
              onNewPatient={() => openModal({ kind: 'patient', appointment: modal.appointment })}
              onCancel={() => setModal(null)}
            />
          )}
          {modal.kind === 'appointment' && (
            <NewAppointment
              initialPatient={modal.patient}
              initialDate={modal.date}
              busy={saving}
              error={formError}
              today={today}
              onCreate={(selected, date, startsAt) =>
                void save(async () => {
                  await api.createAppointment(selected.id, startsAt);
                  // Se muestra el día del turno nuevo para que la profesional lo vea en la agenda.
                  openDay(date);
                }, 'Turno creado y confirmado')
              }
              onCancel={() => setModal(null)}
            />
          )}
          {modal.kind === 'cancel' && (
            <>
              <div className="nb-subject">
                <Avatar name={modal.appointment.contactName} />
                <div>
                  <strong>{modal.appointment.contactName}</strong>
                  <small>
                    {longDate(dayOf(modal.appointment.startsAt))} ·{' '}
                    {api.localTime(modal.appointment.startsAt)}
                  </small>
                </div>
              </div>
              <p>
                El horario vuelve a quedar disponible. Para reprogramar, cargá un turno nuevo
                después de cancelar.
              </p>
              <FormError error={formError} />
              <div className="nb-dialog-actions">
                <button
                  className="nb-btn ghost"
                  data-autofocus
                  disabled={saving}
                  onClick={() => setModal(null)}
                >
                  Conservar turno
                </button>
                <button
                  className="nb-btn danger"
                  disabled={saving}
                  onClick={() =>
                    void save(async () => {
                      await api.changeAppointment(modal.appointment.id, 'cancelled');
                    }, 'Turno cancelado')
                  }
                >
                  {saving ? 'Cancelando…' : 'Cancelar turno'}
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
      {toast && (
        <div className="nb-toast" role="status">
          <Check size={18} aria-hidden="true" />
          {toast}
        </div>
      )}
    </div>
  );
}

function StatusChip({ appointment }: { appointment: api.Appointment }) {
  return awaitingEmail(appointment) ? (
    <span className="nb-chip s-waiting">Correo sin confirmar</span>
  ) : (
    <span className={'nb-chip s-' + appointment.status}>{statusLabels[appointment.status]}</span>
  );
}
function Avatar({ name, large }: { name: string; large?: boolean }) {
  return (
    <span className={'nb-avatar t-' + tint(name) + (large ? ' large' : '')} aria-hidden="true">
      {initials(name)}
    </span>
  );
}
function Empty({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="nb-empty">
      <span className="nb-empty-icon" aria-hidden="true">
        {icon}
      </span>
      <strong>{title}</strong>
      <div>{children}</div>
    </div>
  );
}

/** Bloque protagonista de "Hoy": la próxima consulta, o la que se eligió en la línea del día. */
function FocusTile({
  appointment,
  isNext,
  details,
  today,
  minute,
  chip,
  match,
  actions,
  upcoming,
  onOpenUpcoming,
  onNew,
}: {
  upcoming: api.Appointment | null;
  onOpenUpcoming: (appointment: api.Appointment) => void;
  appointment: api.Appointment | null;
  isNext: boolean;
  details: FocusInfo | null;
  today: string;
  minute: number;
  chip: ReactNode;
  match: ReactNode;
  actions: ReactNode;
  onNew: () => void;
}) {
  if (!appointment)
    return (
      <section className="nb-tile nb-hero is-empty" aria-labelledby="hero-title">
        <span className="nb-hero-k">Hoy</span>
        <h2 id="hero-title">No quedan turnos por hoy</h2>
        {upcoming ? (
          <div className="nb-hero-next">
            <span>Lo que sigue</span>
            <strong>{upcoming.contactName}</strong>
            <small>
              {shortDate(dayOf(upcoming.startsAt), today)} · {api.localTime(upcoming.startsAt)}
            </small>
          </div>
        ) : (
          <p>No hay turnos en los próximos 7 días.</p>
        )}
        <div className="nb-hero-actions nb-actions-row">
          {upcoming && (
            <button className="nb-btn light" onClick={() => onOpenUpcoming(upcoming)}>
              Ver en la agenda
            </button>
          )}
          <button className="nb-btn glass" onClick={onNew}>
            <Plus size={17} aria-hidden="true" />
            Nuevo turno
          </button>
        </div>
      </section>
    );
  const start = minutesOf(appointment.startsAt),
    wait = start - minute;
  const lead = isNext
    ? wait > 0
      ? wait < 60
        ? `Próxima · en ${wait} min`
        : `Próxima · ${api.localTime(appointment.startsAt)}`
      : 'En curso'
    : 'Turno elegido';
  const visits = details?.visits ?? [];
  const weights = visits.filter((visit) => visit.weightKg !== null);
  const last = weights[0]?.weightKg ?? null,
    previous = weights[1]?.weightKg ?? null,
    delta = last !== null && previous !== null ? last - previous : null;
  const person = details?.patient;
  return (
    <section className="nb-tile nb-hero" aria-labelledby="hero-title" aria-live="polite">
      <div className="nb-hero-top">
        <span className="nb-hero-k">{lead}</span>
        {chip}
      </div>
      <h2 id="hero-title">{appointment.contactName}</h2>
      <p className="nb-hero-meta">
        {api.localTime(appointment.startsAt)} a {api.localTime(appointment.endsAt)}
        {person?.birthDate && ` · ${ageFrom(person.birthDate, today)} años`}
        {(person?.documentNumber || appointment.contactDocumentNumber) &&
          ` · DNI ${person?.documentNumber ?? appointment.contactDocumentNumber}`}
      </p>
      {match}
      {appointment.patientId ? (
        <div className="nb-hero-stats">
          <div>
            <b>{last !== null ? kg(last) : '—'}</b>
            <span>{last !== null ? 'Último peso' : 'Sin pesos registrados'}</span>
          </div>
          <div>
            <b>
              {delta === null ? visits.length : (delta > 0 ? '+' : delta < 0 ? '−' : '') + kg(Math.abs(delta))}
            </b>
            <span>{delta === null ? (visits.length === 1 ? 'consulta' : 'consultas') : 'Desde el control anterior'}</span>
          </div>
        </div>
      ) : (
        <p className="nb-hero-note">Todavía no tiene ficha. Al confirmar el turno podés crearla.</p>
      )}
      {person?.allergies && (
        <p className="nb-hero-allergy">
          <AlertTriangle size={16} aria-hidden="true" />
          Alergias: {person.allergies}
        </p>
      )}
      {awaitingEmail(appointment) && (
        <p className="nb-hero-note">Esperando que la persona confirme su correo.</p>
      )}
      <div className="nb-hero-actions">{actions}</div>
    </section>
  );
}

/** Línea de tiempo horizontal del día (escritorio) y lista compacta (celular). */
function DayStrip({
  list,
  minute,
  selectedId,
  onSelect,
}: {
  list: api.Appointment[];
  minute: number;
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  if (!list.length)
    return (
      <Empty icon={<CalendarDays size={20} />} title="Día libre">
        No hay turnos cargados para hoy.
      </Empty>
    );
  const { items, lanes, firstHour, lastHour } = layoutLanes(list);
  const span = (lastHour - firstHour) * 60;
  const pos = (value: number) => ((value - firstHour * 60) / span) * 100;
  const hours = Array.from({ length: lastHour - firstHour + 1 }, (_, index) => firstHour + index);
  return (
    <>
      <div className="nb-strip" style={{ height: lanes * 58 + 18 }}>
        {hours.map((hour) => (
          <span key={hour} className="nb-strip-line" style={{ left: pos(hour * 60) + '%' }} />
        ))}
        {minute >= firstHour * 60 && minute <= lastHour * 60 && (
          <span className="nb-now-v" style={{ left: pos(minute) + '%' }} aria-hidden="true" />
        )}
        {items.map(({ appointment, start, end, lane }) => (
          <button
            key={appointment.id}
            className={
              'nb-ev s-' + (awaitingEmail(appointment) ? 'waiting' : appointment.status) +
              (selectedId === appointment.id ? ' is-selected' : '')
            }
            style={{
              left: pos(start) + '%',
              width: `max(${pos(end) - pos(start)}%, 64px)`,
              top: 9 + lane * 58,
            }}
            aria-pressed={selectedId === appointment.id}
            aria-label={`${api.localTime(appointment.startsAt)}, ${appointment.contactName}, ${statusLabels[appointment.status]}`}
            onClick={() => onSelect(appointment.id)}
          >
            <strong>{appointment.contactName.split(' ')[0]}</strong>
            <span>{api.localTime(appointment.startsAt)}</span>
          </button>
        ))}
      </div>
      <div className="nb-strip-hours" aria-hidden="true">
        {hours
          .filter((hour) => hour % 2 === 0)
          .map((hour) => (
            <span key={hour} style={{ left: pos(hour * 60) + '%' }}>
              {String(hour).padStart(2, '0')}
            </span>
          ))}
      </div>
      <ul className="nb-daylist">
        {items.map(({ appointment }) => (
          <li key={appointment.id}>
            <button
              className={'nb-row is-' + appointment.status}
              aria-pressed={selectedId === appointment.id}
              onClick={() => onSelect(appointment.id)}
            >
              <span className="nb-time">{api.localTime(appointment.startsAt)}</span>
              <span className="nb-grow">
                <strong>{appointment.contactName}</strong>
              </span>
              <span className={'nb-chip s-' + (awaitingEmail(appointment) ? 'waiting' : appointment.status)}>
                {awaitingEmail(appointment) ? 'Correo sin confirmar' : statusLabels[appointment.status]}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function WeekTile({
  week,
  patients,
  today,
  onOpenDay,
  onPatients,
}: {
  week: api.Page<api.Appointment>;
  patients: number;
  today: string;
  onOpenDay: (date: string) => void;
  onPatients: () => void;
}) {
  const days = Array.from({ length: 7 }, (_, index) => api.addDays(today, index));
  const counts = days.map(
    (date) =>
      week.data.filter((item) => dayOf(item.startsAt) === date && item.status !== 'cancelled')
        .length,
  );
  const max = Math.max(1, ...counts);
  return (
    <section className="nb-tile" aria-labelledby="tile-week">
      <div className="nb-tile-head">
        <h2 id="tile-week">Próximos 7 días</h2>
        <button className="nb-link" onClick={onPatients}>
          {patients} {patients === 1 ? 'paciente' : 'pacientes'}
        </button>
      </div>
      <p className="nb-week-total">
        <b>{week.meta.total}</b> {week.meta.total === 1 ? 'turno' : 'turnos'}
      </p>
      <ol className="nb-bars">
        {days.map((date, index) => (
          <li key={date}>
            <button
              onClick={() => onOpenDay(date)}
              aria-label={`${longDate(date)}: ${counts[index]} ${counts[index] === 1 ? 'turno' : 'turnos'}`}
              className={date === today ? 'is-today' : undefined}
            >
              <span className="nb-bar" style={{ height: `${Math.max(8, (counts[index] / max) * 100)}%` }} />
              <small>{weekday(date)}</small>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

const HOUR = 52;
/** Grilla tipo calendario: columnas por día y una fila por hora (vista Día y Semana). */
function TimeGrid({
  days,
  list,
  today,
  minute,
  selectedId,
  onSelect,
  onDayClick,
  onSlotClick,
}: {
  days: string[];
  list: api.Appointment[];
  today: string;
  minute: number;
  selectedId: string;
  onSelect: (id: string) => void;
  onDayClick: (date: string) => void;
  onSlotClick: (date: string) => void;
}) {
  const visible = list.filter((item) => days.includes(dayOf(item.startsAt)));
  const { firstHour, lastHour } = layoutLanes(visible);
  const hours = Array.from({ length: lastHour - firstHour }, (_, index) => firstHour + index);
  const top = (value: number) => ((value - firstHour * 60) / 60) * HOUR;
  const columns = { '--days': days.length } as React.CSSProperties;
  return (
    <div className={'nb-tg' + (days.length === 1 ? ' is-day' : '')} style={columns}>
      <div className="nb-tg-head">
        <span className="nb-tg-corner" aria-hidden="true" />
        {days.map((date) => (
          <button
            key={date}
            className={'nb-tg-day' + (date === today ? ' is-today' : '')}
            aria-label={'Ver el día ' + longDate(date)}
            onClick={() => onDayClick(date)}
          >
            <small>{weekday(date)}</small>
            <b>{Number(date.slice(8))}</b>
          </button>
        ))}
      </div>
      <div className="nb-tg-body" style={{ height: hours.length * HOUR }}>
        <div className="nb-tg-gutter" aria-hidden="true">
          {hours.map((hour) => (
            <span key={hour} style={{ top: top(hour * 60) }}>
              {String(hour).padStart(2, '0')}:00
            </span>
          ))}
        </div>
        {days.map((date) => {
          const { items, lanes } = layoutLanes(visible.filter((item) => dayOf(item.startsAt) === date));
          return (
            <div
              key={date}
              className={'nb-tg-col' + (date === today ? ' is-today' : '') + (date < today ? ' is-past' : '')}
              style={{ backgroundSize: `100% ${HOUR}px` }}
              title={date < today ? undefined : 'Tocá un espacio libre para cargar un turno'}
              onClick={(event) => {
                if (event.target === event.currentTarget) onSlotClick(date);
              }}
            >
              {date === today && minute >= firstHour * 60 && minute <= lastHour * 60 && (
                <span className="nb-now-h" style={{ top: top(minute) }} aria-hidden="true" />
              )}
              {items.map(({ appointment, start, end, lane }) => (
                <button
                  key={appointment.id}
                  className={
                    'nb-gev s-' +
                    (awaitingEmail(appointment) ? 'waiting' : appointment.status) +
                    (selectedId === appointment.id ? ' is-selected' : '') +
                    (end - start < 40 ? ' is-short' : '')
                  }
                  style={{
                    top: top(start) + 1,
                    height: Math.max(22, top(end) - top(start) - 3),
                    left: `calc(${(lane / lanes) * 100}% + 2px)`,
                    width: `calc(${100 / lanes}% - 5px)`,
                  }}
                  aria-pressed={selectedId === appointment.id}
                  aria-label={`${api.localTime(appointment.startsAt)}, ${appointment.contactName}, ${awaitingEmail(appointment) ? 'correo sin confirmar' : statusLabels[appointment.status]}`}
                  onClick={() => onSelect(appointment.id)}
                >
                  <strong>{appointment.contactName}</strong>
                  <span>
                    {api.localTime(appointment.startsAt)} – {api.localTime(appointment.endsAt)}
                  </span>
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Cuadrícula de semanas (mes o rango largo), con hasta tres turnos por día. */
function MonthGrid({
  days,
  from,
  to,
  list,
  today,
  onSelect,
  onDayClick,
}: {
  days: string[];
  from: string;
  to: string;
  list: api.Appointment[];
  today: string;
  onSelect: (id: string) => void;
  onDayClick: (date: string) => void;
}) {
  const names = days.slice(0, 7).map(weekday);
  return (
    <div className="nb-month">
      <div className="nb-month-head" aria-hidden="true">
        {names.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      <div className="nb-month-grid">
        {days.map((date) => {
          const items = list
            .filter((item) => dayOf(item.startsAt) === date)
            .sort(byStart);
          const shown = items.slice(0, 3);
          return (
            <div
              key={date}
              className={
                'nb-mcell' +
                (date < from || date > to ? ' is-out' : '') +
                (date === today ? ' is-today' : '')
              }
            >
              <button
                className="nb-mday"
                aria-label={`${longDate(date)}: ${items.length} ${items.length === 1 ? 'turno' : 'turnos'}`}
                onClick={() => onDayClick(date)}
              >
                {Number(date.slice(8))}
              </button>
              {shown.map((appointment) => (
                <button
                  key={appointment.id}
                  className={'nb-mev s-' + (awaitingEmail(appointment) ? 'waiting' : appointment.status)}
                  onClick={() => onSelect(appointment.id)}
                >
                  <span>{api.localTime(appointment.startsAt)}</span>
                  {appointment.contactName}
                </button>
              ))}
              {items.length > shown.length && (
                <button className="nb-mmore" onClick={() => onDayClick(date)}>
                  +{items.length - shown.length} más
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const KANBAN_COLUMNS: api.AppointmentStatus[] = ['pending', 'confirmed', 'attended', 'cancelled'];
/** Tablero por estado: arrastrar una tarjeta pide la acción que corresponde al cambio. */
function KanbanBoard({
  list,
  today,
  onMove,
  onSelect,
  renderActions,
}: {
  list: api.Appointment[];
  today: string;
  onMove: (appointment: api.Appointment, target: api.AppointmentStatus) => void;
  onSelect: (id: string) => void;
  renderActions: (appointment: api.Appointment) => ReactNode;
}) {
  const [dragId, setDragId] = useState(''),
    [over, setOver] = useState('');
  return (
    <div className="nb-kanban">
      {KANBAN_COLUMNS.map((column) => {
        const items = list.filter((item) => item.status === column).sort(byStart);
        return (
          <section
            key={column}
            className={'nb-col c-' + column + (over === column ? ' is-over' : '')}
            aria-labelledby={'col-' + column}
            onDragOver={(event) => {
              if (!dragId) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = 'move';
              if (over !== column) setOver(column);
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver('');
            }}
            onDrop={(event) => {
              event.preventDefault();
              const moved = list.find((item) => item.id === dragId);
              setOver('');
              setDragId('');
              if (moved) onMove(moved, column);
            }}
          >
            <header className="nb-col-head">
              <h2 id={'col-' + column}>
                <span className={'nb-dot s-' + column} aria-hidden="true" />
                {statusPlural[column]}
              </h2>
              <span className="nb-count">{items.length}</span>
            </header>
            <ul className="nb-col-list">
              {items.map((appointment) => (
                <li
                  key={appointment.id}
                  className={'nb-kcard' + (dragId === appointment.id ? ' is-dragging' : '')}
                  draggable
                  onDragStart={(event) => {
                    setDragId(appointment.id);
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', appointment.id);
                  }}
                  onDragEnd={() => {
                    setDragId('');
                    setOver('');
                  }}
                >
                  <button className="nb-kcard-main" onClick={() => onSelect(appointment.id)}>
                    <span className="nb-kcard-when">
                      {shortDate(dayOf(appointment.startsAt), today)} ·{' '}
                      {api.localTime(appointment.startsAt)}
                    </span>
                    <span className="nb-kcard-who">
                      <Avatar name={appointment.contactName} />
                      <strong>{appointment.contactName}</strong>
                    </span>
                    <small>{contactLine(appointment)}</small>
                  </button>
                  {awaitingEmail(appointment) && (
                    <span className="nb-chip s-waiting">Correo sin confirmar</span>
                  )}
                  {appointment.status === 'pending' && (
                    <span className={appointment.patientId ? 'nb-match known' : 'nb-match'}>
                      {appointment.patientId ? 'Paciente existente' : 'Sin ficha'}
                    </span>
                  )}
                  {renderActions(appointment)}
                </li>
              ))}
            </ul>
            {!items.length && (
              <p className="nb-col-empty">{dragId ? 'Soltá la tarjeta acá' : 'Sin turnos'}</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

function AppointmentDetail({
  appointment,
  chip,
  match,
  actions,
  onClose,
}: {
  appointment: api.Appointment;
  chip: ReactNode;
  match: ReactNode;
  actions: ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="nb-detail-body">
      <div className="nb-detail-head">
        <Avatar name={appointment.contactName} large />
        <button className="nb-icon" aria-label="Cerrar detalle" onClick={onClose}>
          <X size={18} />
        </button>
      </div>
      <h2>{appointment.contactName}</h2>
      <p className="nb-detail-time">
        {longDate(dayOf(appointment.startsAt))}
        <br />
        {api.localTime(appointment.startsAt)} a {api.localTime(appointment.endsAt)}
      </p>
      <div className="nb-actions-row">
        {chip}
        {match}
      </div>
      <dl className="nb-facts">
        {appointment.contactDocumentNumber && (
          <div>
            <dt>DNI</dt>
            <dd>{appointment.contactDocumentNumber}</dd>
          </div>
        )}
        <div>
          <dt>Teléfono</dt>
          <dd>
            <a className="nb-link plain" href={'tel:' + appointment.contactPhone.replace(/\s/g, '')}>
              {appointment.contactPhone}
            </a>
          </dd>
        </div>
        {appointment.contactEmail && (
          <div>
            <dt>Correo</dt>
            <dd>{appointment.contactEmail}</dd>
          </div>
        )}
      </dl>
      {awaitingEmail(appointment) && (
        <p className="nb-notice">Esperando que la persona confirme su correo para poder confirmar.</p>
      )}
      {actions}
    </div>
  );
}

function WeightChart({ visits }: { visits: api.Consultation[] }) {
  const points = visits
    .filter((visit) => visit.weightKg !== null)
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((visit) => ({ date: visit.date, value: visit.weightKg as number }));
  if (points.length < 2)
    return (
      <p className="nb-chart-empty">
        {points.length
          ? `Un solo peso registrado (${kg(points[0].value)}). La curva aparece desde el segundo control.`
          : 'Todavía no hay pesos registrados.'}
      </p>
    );
  const values = points.map((point) => point.value);
  const min = Math.min(...values) - 0.5,
    max = Math.max(...values) + 0.5;
  const W = 560,
    H = 150,
    x = (index: number) => 8 + (index / (points.length - 1)) * (W - 16),
    y = (value: number) => 10 + (1 - (value - min) / (max - min)) * (H - 20);
  const line = points.map((point, index) => `${x(index).toFixed(1)},${y(point.value).toFixed(1)}`).join(' ');
  const summary = `Peso de ${kg(values[0])} el ${api.dateText(points[0].date)} a ${kg(values[values.length - 1])} el ${api.dateText(points[points.length - 1].date)}.`;
  return (
    <figure className="nb-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} preserveAspectRatio="none">
        <polygon points={`${x(0)},${H} ${line} ${x(points.length - 1)},${H}`} className="nb-chart-area" />
        <polyline points={line} className="nb-chart-line" />
        {points.map((point, index) => (
          <g key={point.date + index}>
            <path d={`M${x(index).toFixed(1)} ${y(point.value).toFixed(1)}h0`} className="nb-chart-dot" />
            <path d={`M${x(index).toFixed(1)} ${y(point.value).toFixed(1)}h0`} className="nb-chart-dot-in" />
          </g>
        ))}
      </svg>
      <figcaption className="nb-chart-axis">
        <span>{api.dateText(points[0].date)}</span>
        <span>{api.dateText(points[points.length - 1].date)}</span>
      </figcaption>
    </figure>
  );
}

function PatientRecord({
  patient,
  history,
  loading,
  today,
  openVisits,
  onToggleVisit,
  onHistoryPage,
  onEdit,
  onAppointment,
  onConsultation,
}: {
  patient: api.Patient;
  history: api.Page<api.Consultation>;
  loading: boolean;
  today: string;
  openVisits: string[];
  onToggleVisit: (id: string) => void;
  onHistoryPage: (page: number) => void;
  onEdit: () => void;
  onAppointment: () => void;
  onConsultation: () => void;
}) {
  const latest = history.data.find((visit) => visit.weightKg !== null || visit.heightCm !== null || visit.waistCm !== null);
  const weight = history.data.find((visit) => visit.weightKg !== null)?.weightKg ?? null,
    height = history.data.find((visit) => visit.heightCm !== null)?.heightCm ?? null,
    waist = history.data.find((visit) => visit.waistCm !== null)?.waistCm ?? null;
  const bmi = weight !== null && height ? weight / (height / 100) ** 2 : null;
  const measure = (value: number | null, unit: string) =>
    value === null ? '—' : new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 }).format(value) + ' ' + unit;
  return (
    <div className="nb-bento record">
      <section className="nb-tile nb-span3 nb-person" aria-labelledby="person-name">
        <Avatar name={api.fullName(patient)} large />
        <div className="nb-grow">
          <h1 id="person-name">{api.fullName(patient)}</h1>
          <p>
            {[
              patient.birthDate && ageFrom(patient.birthDate, today) + ' años',
              patient.documentNumber ? 'DNI ' + patient.documentNumber : 'Sin DNI',
              patient.phone,
              patient.email,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <div className="nb-actions-row">
          <button className="nb-btn ghost" onClick={onEdit}>
            <Pencil size={16} aria-hidden="true" />
            Editar
          </button>
          <button className="nb-btn ghost" onClick={onAppointment}>
            <CalendarDays size={16} aria-hidden="true" />
            Nuevo turno
          </button>
          <button className="nb-btn primary" onClick={onConsultation}>
            <Plus size={16} aria-hidden="true" />
            Registrar consulta
          </button>
        </div>
      </section>
      <section className="nb-tile nb-span2" aria-labelledby="tile-evolution">
        <div className="nb-tile-head">
          <h2 id="tile-evolution">Evolución del peso</h2>
          {latest && <small>Último control: {api.dateText(latest.date)}</small>}
        </div>
        <dl className="nb-metrics">
          <div>
            <dt>Peso</dt>
            <dd>{measure(weight, 'kg')}</dd>
          </div>
          <div>
            <dt>Talla</dt>
            <dd>{measure(height, 'cm')}</dd>
          </div>
          <div>
            <dt>Cintura</dt>
            <dd>{measure(waist, 'cm')}</dd>
          </div>
          <div>
            <dt>IMC</dt>
            <dd>{bmi === null ? '—' : new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 }).format(bmi)}</dd>
          </div>
        </dl>
        <WeightChart visits={history.data} />
      </section>
      <section className="nb-tile" aria-labelledby="tile-clinical">
        <h2 id="tile-clinical">Datos clínicos</h2>
        {patient.allergies ? (
          <p className="nb-allergy">
            <AlertTriangle size={15} aria-hidden="true" />
            Alergias: {patient.allergies}
          </p>
        ) : (
          <p className="nb-muted">Sin alergias registradas.</p>
        )}
        <ClinicalText title="Antecedentes" text={patient.background} />
        <ClinicalText title="Medicación" text={patient.medication} />
      </section>
      <section className="nb-tile nb-span3" aria-labelledby="tile-history">
        <div className="nb-tile-head">
          <h2 id="tile-history">
            Historial de consultas <span className="nb-count">{history.meta.total}</span>
          </h2>
          <small>La más reciente primero</small>
        </div>
        {loading ? (
          <div className="nb-skel nb-skel-list" aria-hidden="true" />
        ) : history.data.length ? (
          <>
            <ol className="nb-visits">
              {history.data.map((visit) => {
                const open = openVisits.includes(visit.id);
                const [year, , date] = visit.date.split('-');
                return (
                  <li key={visit.id} className={open ? 'is-open' : undefined}>
                    <span className="nb-visit-date" aria-hidden="true">
                      <b>{Number(date)}</b>
                      <small>
                        {new Intl.DateTimeFormat('es-AR', { month: 'short' })
                          .format(new Date(visit.date + 'T12:00:00'))
                          .replace('.', '')}{' '}
                        {year.slice(2)}
                      </small>
                    </span>
                    <div className="nb-grow">
                      <h3>
                        <span className="sr-only">{api.dateText(visit.date)}: </span>
                        {visit.reason}
                      </h3>
                      <div className="nb-visit-measures">
                        {visit.weightKg !== null && <span>{measure(visit.weightKg, 'kg')}</span>}
                        {visit.heightCm !== null && <span>{measure(visit.heightCm, 'cm')}</span>}
                        {visit.waistCm !== null && <span>Cintura {measure(visit.waistCm, 'cm')}</span>}
                      </div>
                      {open && (
                        <div className="nb-visit-detail" id={`visit-${visit.id}`}>
                          <ClinicalText title="Observaciones" text={visit.observations} />
                          <ClinicalText title="Objetivos" text={visit.objective} />
                          <ClinicalText title="Indicaciones" text={visit.instructions} />
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="nb-link"
                      aria-expanded={open}
                      aria-controls={`visit-${visit.id}`}
                      onClick={() => onToggleVisit(visit.id)}
                    >
                      {open ? 'Ocultar' : 'Ver detalle'}
                      <ChevronDown size={15} className="nb-chevron" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ol>
            <Pagination meta={history.meta} onChange={onHistoryPage} />
          </>
        ) : (
          <Empty icon={<CalendarCheck size={22} />} title="Sin consultas todavía">
            La primera consulta va a aparecer acá cuando la registres.
          </Empty>
        )}
      </section>
    </div>
  );
}

function ClinicalText({ title, text }: { title: string; text?: string | null }) {
  return (
    <div className="nb-clinical">
      <h3>{title}</h3>
      <p>{text || 'Sin registrar.'}</p>
    </div>
  );
}
function Pagination({
  meta,
  onChange,
}: {
  meta: api.Page<unknown>['meta'];
  onChange: (page: number) => void;
}) {
  return meta.totalPages > 1 ? (
    <nav className="nb-pagination" aria-label="Páginas del listado">
      <button
        type="button"
        className="nb-btn ghost small"
        disabled={meta.page <= 1}
        onClick={() => onChange(meta.page - 1)}
      >
        <ChevronLeft size={16} aria-hidden="true" />
        Anterior
      </button>
      <span>
        Página {meta.page} de {meta.totalPages}
      </span>
      <button
        type="button"
        className="nb-btn ghost small"
        disabled={meta.page >= meta.totalPages}
        onClick={() => onChange(meta.page + 1)}
      >
        Siguiente
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    </nav>
  ) : null;
}
function Dialog({
  title,
  busy,
  onClose,
  onClosed,
  children,
}: {
  title: string;
  busy: boolean;
  onClose: () => void;
  onClosed?: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    id = useId();
  useEffect(() => {
    const dialog = ref.current;
    // Al cerrar, el foco vuelve al control que abrió el cuadro. Si ese control desaparece al
    // recargar la lista, el panel mueve el foco al contenido principal (ver onClosed).
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog?.showModal();
    dialog?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => {
      dialog?.close();
      if (opener?.isConnected && opener !== document.body) opener.focus();
      onClosed?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <dialog
      ref={ref}
      className="nb-dialog"
      aria-labelledby={id}
      aria-busy={busy}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="nb-dialog-head">
        <h1 id={id}>{title}</h1>
        <button className="nb-icon" disabled={busy} aria-label="Cerrar" onClick={onClose}>
          <X size={18} />
        </button>
      </div>
      <div className="nb-dialog-body">{children}</div>
    </dialog>
  );
}
function Field({
  label,
  name,
  value,
  error,
  hint,
  ...props
}: {
  label: string;
  name: string;
  value?: string | number | null;
  error?: unknown;
  hint?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'name'>) {
  const fieldError =
    error instanceof api.ExpressApiError
      ? error.details.find((item) => item.field === name)?.message
      : undefined;
  const described = [fieldError && name + '-error', hint && name + '-hint'].filter(Boolean).join(' ');
  return (
    <label className="nb-field">
      <span>{label}</span>
      <input
        {...props}
        name={name}
        defaultValue={value ?? ''}
        aria-invalid={!!fieldError}
        aria-describedby={described || undefined}
      />
      {hint && (
        <small className="nb-hint" id={name + '-hint'}>
          {hint}
        </small>
      )}
      {fieldError && (
        <small className="nb-field-error" id={name + '-error'}>
          {fieldError}
        </small>
      )}
    </label>
  );
}
function TextField({
  label,
  name,
  value,
  error,
  ...props
}: { label: string; name: string; value?: string | null; error?: unknown } & Omit<
  React.TextareaHTMLAttributes<HTMLTextAreaElement>,
  'value' | 'name'
>) {
  const fieldError =
    error instanceof api.ExpressApiError
      ? error.details.find((item) => item.field === name)?.message
      : undefined;
  return (
    <label className="nb-field">
      <span>{label}</span>
      <textarea
        rows={3}
        {...props}
        name={name}
        defaultValue={value ?? ''}
        aria-invalid={!!fieldError}
        aria-describedby={fieldError ? name + '-error' : undefined}
      />
      {fieldError && (
        <small className="nb-field-error" id={name + '-error'}>
          {fieldError}
        </small>
      )}
    </label>
  );
}
function FormError({ error }: { error: unknown }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) ref.current?.focus();
  }, [error]);
  return error ? (
    <div ref={ref} tabIndex={-1} className="nb-alert" role="alert">
      <AlertTriangle size={18} aria-hidden="true" />
      <div>
        <p>{message(error)}</p>
        {error instanceof api.ExpressApiError && error.status === 401 && (
          <p>
            <a className="nb-link" href="/ingresar" target="_blank" rel="noopener noreferrer">
              Volver a ingresar en otra pestaña
            </a>
            . Tu formulario sigue abierto acá.
          </p>
        )}
      </div>
    </div>
  ) : null;
}
function FormActions({
  busy,
  label,
  onCancel,
}: {
  busy: boolean;
  label: string;
  onCancel: () => void;
}) {
  return (
    <div className="nb-dialog-actions">
      <button className="nb-btn ghost" disabled={busy} type="button" onClick={onCancel}>
        Cancelar
      </button>
      <button className="nb-btn primary" disabled={busy} type="submit">
        <Check size={17} aria-hidden="true" />
        {busy ? 'Guardando…' : label}
      </button>
    </div>
  );
}
function ConfirmAppointment({
  appointment,
  initialPatient,
  busy,
  error,
  onConfirm,
  onNewPatient,
  onCancel,
}: {
  appointment: api.Appointment;
  initialPatient?: api.Patient;
  busy: boolean;
  error: unknown;
  onConfirm: (id: string) => void;
  onNewPatient: () => void;
  onCancel: () => void;
}) {
  const [search, setSearch] = useState(''),
    [page, setPage] = useState(1),
    [result, setResult] = useState(() => emptyPage<api.Patient>()),
    [selected, setSelected] = useState<api.Patient | null>(initialPatient ?? null),
    [recognized, setRecognized] = useState<api.Patient | null>(null),
    [loading, setLoading] = useState(false),
    [loadError, setLoadError] = useState('');
  // Solicitud reconocida por DNI o correo: la ficha llega elegida y alcanza con confirmar.
  useEffect(() => {
    if (initialPatient || !appointment.patientId) return;
    const controller = new AbortController();
    api
      .getPatient(appointment.patientId)
      .then((value) => {
        if (controller.signal.aborted) return;
        setRecognized(value);
        setSelected((current) => current ?? value);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [appointment.patientId, initialPatient]);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');
    const timer = setTimeout(() => {
      api
        .listPatients(search, page, controller.signal)
        .then((value) => {
          if (!controller.signal.aborted) setResult(value);
        })
        .catch((e) => {
          if (!controller.signal.aborted) setLoadError(message(e));
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 250);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [search, page]);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (selected) onConfirm(selected.id);
      }}
    >
      <div className="nb-subject">
        <Avatar name={appointment.contactName} />
        <div>
          <strong>{appointment.contactName}</strong>
          <small>
            {longDate(dayOf(appointment.startsAt))} · {api.localTime(appointment.startsAt)}
          </small>
          <small>{contactLine(appointment)}</small>
        </div>
      </div>
      {recognized ? (
        <p className="nb-notice">
          Reconocimos a esta persona: coincide con la ficha de{' '}
          <strong>{api.fullName(recognized)}</strong>. Si es correcto, confirmá el turno.
        </p>
      ) : (
        <p>Elegí la ficha que corresponde a esta persona para confirmar el turno.</p>
      )}
      <label className="nb-field">
        <span>Buscar ficha</span>
        <input
          type="search"
          value={search}
          disabled={busy}
          placeholder="Nombre, apellido o DNI…"
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
      </label>
      {loading ? (
        <p role="status" className="nb-muted">
          Buscando pacientes…
        </p>
      ) : loadError ? (
        <p role="alert">{loadError}</p>
      ) : (
        <>
          <div className="nb-picker">
            {result.data.map((option) => (
              <button
                type="button"
                key={option.id}
                disabled={busy}
                className="nb-choice"
                aria-pressed={selected?.id === option.id}
                onClick={() => setSelected(option)}
              >
                <Avatar name={api.fullName(option)} />
                <span className="nb-grow">
                  <strong>{api.fullName(option)}</strong>
                  <small>
                    {option.documentNumber ? 'DNI ' + option.documentNumber : 'Sin DNI'} ·{' '}
                    {option.phone}
                  </small>
                </span>
                {selected?.id === option.id && <Check size={18} aria-hidden="true" />}
              </button>
            ))}
          </div>
          {!result.data.length && <p className="nb-muted">No hay fichas para esta búsqueda.</p>}
          <Pagination meta={result.meta} onChange={setPage} />
        </>
      )}
      <button type="button" className="nb-link" disabled={busy} onClick={onNewPatient}>
        <Plus size={16} aria-hidden="true" /> Crear una ficha nueva
      </button>
      <FormError error={error} />
      <div className="nb-dialog-actions">
        <button className="nb-btn ghost" disabled={busy} type="button" onClick={onCancel}>
          Volver
        </button>
        <button className="nb-btn primary" disabled={busy || !selected} type="submit">
          {busy ? 'Confirmando…' : 'Confirmar turno'}
        </button>
      </div>
    </form>
  );
}
