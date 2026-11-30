'use client';

import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Plus,
  Search,
  Tags,
  X,
} from 'lucide-react';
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
  api,
  AdminApiError,
  date,
  statusLabel,
  type Account,
  type Audit,
  type Billing,
  type Clinic,
  type Invitation,
  type License,
  type Page,
  type Plan,
  type Price,
} from './api';

type Session = { user: { role: string; displayName: string } };
type Action = (task: () => Promise<unknown>, success?: string) => Promise<boolean>;
type AdminScreen = 'consultorios' | 'catalogo';
const message = (error: unknown) =>
  error instanceof Error ? error.message : 'No pudimos completar la operación.';
const fields = (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  return new FormData(event.currentTarget);
};
const value = (data: FormData, name: string) => String(data.get(name) ?? '').trim();
const query = (page: number) => `page=${page}&pageSize=10`;
type Filters = { q: string; status: string };
const filterQuery = (filters: Filters) => {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.status) params.set('status', filters.status);
  return params.toString();
};
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

/** Estado con el mismo lenguaje de color que los turnos del consultorio. */
function Chip({ tone, children }: { tone: 'ok' | 'off' | 'wait' | 'muted'; children: ReactNode }) {
  const map = { ok: 's-confirmed', off: 's-cancelled', wait: 's-pending', muted: 's-attended' };
  return <span className={'nb-chip ' + map[tone]}>{children}</span>;
}

/** Busca mientras se escribe; el estado se elige con un toque. */
function SearchFilters({
  label,
  placeholder,
  apply,
}: {
  label: string;
  placeholder: string;
  apply: (filters: Filters) => void;
}) {
  const [q, setQ] = useState(''),
    [status, setStatus] = useState('');
  const applyRef = useRef(apply);
  useEffect(() => {
    applyRef.current = apply;
  });
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const timer = setTimeout(() => applyRef.current({ q: q.trim(), status }), 300);
    return () => clearTimeout(timer);
  }, [q, status]);
  return (
    <div role="search" aria-label={label} className="nb-admin-filters">
      <label className="nb-admin-search">
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          maxLength={100}
          aria-label={label}
          placeholder={placeholder}
          value={q}
          onChange={(event) => setQ(event.target.value)}
        />
      </label>
      <div className="nb-filters" role="group" aria-label="Estado">
        {[
          ['', 'Todos'],
          ['active', 'Activos'],
          ['suspended', 'Suspendidos'],
        ].map(([key, text]) => (
          <button key={key || 'all'} aria-pressed={status === key} onClick={() => setStatus(key)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

function Table({
  headers,
  children,
  caption,
}: {
  headers: string[];
  children: ReactNode;
  caption: string;
}) {
  return (
    <div className="nb-admin-table">
      <table>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
function Pager({
  page,
  total,
  change,
  busy,
}: {
  page: number;
  total?: number;
  change: (page: number) => void;
  busy: boolean;
}) {
  if (!total || total <= 1) return null;
  return (
    <nav className="nb-pagination" aria-label="Paginación">
      <button
        className="nb-icon"
        aria-label="Página anterior"
        disabled={busy || page === 1}
        onClick={() => change(page - 1)}
      >
        <ChevronLeft size={18} />
      </button>
      <span>
        Página {page} de {total}
      </span>
      <button
        className="nb-icon"
        aria-label="Página siguiente"
        disabled={busy || page >= total}
        onClick={() => change(page + 1)}
      >
        <ChevronRight size={18} />
      </button>
    </nav>
  );
}
function Empty({ children }: { children: ReactNode }) {
  return <p className="nb-admin-empty">{children}</p>;
}

export default function AdminPanel() {
  const [session, setSession] = useState<Session | null>(null),
    [checking, setChecking] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const [screen, setScreen] = useState<AdminScreen>('consultorios'),
    [creating, setCreating] = useState(false);
  const lock = useRef(false),
    alert = useRef<HTMLDivElement>(null);
  const clinicOperation = useRef<{ signature: string; key: string } | null>(null);
  const [clinicFilters, setClinicFilters] = useState<Filters>({ q: '', status: '' });
  const [revision, setRevision] = useState(0),
    [clinics, setClinics] = useState<Page<Clinic>>({ data: [] }),
    [page, setPage] = useState(1),
    [selected, setSelected] = useState(''),
    [plans, setPlans] = useState<Plan[]>([]);
  useEffect(() => {
    let active = true;
    api<Session>('/auth/me')
      .then((data) => {
        if (active && data.user.role === 'platform_admin') setSession(data);
      })
      .catch((e) => {
        if (active && !(e instanceof AdminApiError && e.status === 401)) setError(message(e));
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (error) alert.current?.focus();
  }, [error]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  const act: Action = async (task, success = 'Cambio guardado.') => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await task();
      setNotice(success);
      return true;
    } catch (e) {
      setError(message(e));
      if (e instanceof AdminApiError && e.status === 401) setSession(null);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
      setRevision((n) => n + 1);
    }
  };
  useEffect(() => {
    if (!session) return;
    let active = true;
    Promise.all([
      api<Page<Clinic>>(`/admin/clinics?${query(page)}&${filterQuery(clinicFilters)}`),
      api<{ data: Plan[] }>('/admin/commercial-plans'),
    ])
      .then(([data, catalog]) => {
        if (active) {
          setClinics(data);
          setPlans(catalog.data);
        }
      })
      .catch((e) => {
        if (active) setError(message(e));
      });
    return () => {
      active = false;
    };
  }, [session, page, revision, clinicFilters]);
  async function login(event: FormEvent<HTMLFormElement>) {
    const data = fields(event),
      form = event.currentTarget;
    await act(async () => {
      const result = await api<Session>('/admin/auth/login', 'POST', {
        email: value(data, 'email'),
        password: String(data.get('password')),
        code: value(data, 'code'),
      });
      setSession(result);
      form.reset();
    }, 'Sesión administrativa iniciada.');
  }
  async function createClinic(event: FormEvent<HTMLFormElement>) {
    const data = fields(event),
      form = event.currentTarget;
    const ok = await act(async () => {
      const email = value(data, 'email');
      const body = {
        name: value(data, 'name'),
        ...(email ? { invitation: { email, displayName: value(data, 'displayName') } } : {}),
      };
      const signature = JSON.stringify(body);
      if (clinicOperation.current?.signature !== signature)
        clinicOperation.current = { signature, key: crypto.randomUUID() };
      let result: { data: Clinic; delivery?: string };
      try {
        result = await api('/admin/clinics', 'POST', {
          ...body,
          idempotencyKey: clinicOperation.current.key,
        });
      } catch (error) {
        if (error instanceof AdminApiError) clinicOperation.current = null;
        throw error;
      }
      clinicOperation.current = null;
      setSelected(result.data.id);
      form.reset();
      if (result.delivery === 'failed')
        throw new Error(
          'Consultorio e invitación creados. El correo falló; usá Reenviar en la lista de invitaciones.',
        );
    }, 'Consultorio creado.');
    if (ok) setCreating(false);
  }
  const alertBox = error && (
    <div ref={alert} className="nb-alert" role="alert" tabIndex={-1}>
      <AlertCircle size={18} aria-hidden="true" />
      <p>{error}</p>
    </div>
  );
  const toast = notice && (
    <p className="nb-toast" role="status">
      {notice}
    </p>
  );

  if (checking || !session)
    return (
      <div className="nb-auth">
        <a className="nb-skip" href="#contenido">
          Saltar al formulario de acceso
        </a>
        <header className="nb-auth-top">
          <Link href="/" className="nb-brand">
            <span className="nb-logo" aria-hidden="true">
              <CalendarCheck size={17} />
            </span>
            <span translate="no">NutriBalance</span>
          </Link>
          <Link href="/" className="nb-link">
            <ArrowLeft size={15} aria-hidden="true" />
            Volver al sitio
          </Link>
        </header>
        <main id="contenido" className="nb-auth-main">
          <section className="nb-auth-card" aria-labelledby="admin-login-title">
            <h1 id="admin-login-title">Administración</h1>
            <p>Ingresá con tu cuenta administrativa y el código de tu app de segundo factor.</p>
            {checking ? (
              <p className="nb-auth-checking" role="status">
                Verificando acceso…
              </p>
            ) : (
              <form onSubmit={login} className="nb-auth-form" aria-busy={busy}>
                <label className="nb-field">
                  Correo
                  <input
                    name="email"
                    type="email"
                    required
                    maxLength={254}
                    autoComplete="username"
                    spellCheck={false}
                  />
                </label>
                <label className="nb-field">
                  Contraseña
                  <input
                    name="password"
                    type="password"
                    required
                    maxLength={128}
                    autoComplete="current-password"
                  />
                </label>
                <label className="nb-field">
                  Código de segundo factor
                  <input
                    name="code"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    minLength={6}
                    maxLength={6}
                    autoComplete="one-time-code"
                    placeholder="6 dígitos"
                    required
                  />
                </label>
                {alertBox}
                <button className="nb-btn primary" type="submit" disabled={busy}>
                  {busy ? 'Ingresando…' : 'Ingresar'}
                </button>
              </form>
            )}
          </section>
        </main>
        {toast}
      </div>
    );

  return (
    <div className="nb nb-admin">
      <a className="nb-skip" href="#contenido">
        Saltar al contenido principal
      </a>
      <header className="nb-top">
        <Link href="/" className="nb-brand">
          <span className="nb-logo" aria-hidden="true">
            <CalendarCheck size={17} />
          </span>
          <span translate="no">NutriBalance</span>
        </Link>
        <nav className="nb-tabs" aria-label="Secciones de administración">
          <button
            aria-current={screen === 'consultorios' ? 'page' : undefined}
            onClick={() => setScreen('consultorios')}
          >
            <Building2 size={17} aria-hidden="true" />
            Consultorios
          </button>
          <button
            aria-current={screen === 'catalogo' ? 'page' : undefined}
            onClick={() => setScreen('catalogo')}
          >
            <Tags size={17} aria-hidden="true" />
            Catálogo y precios
          </button>
        </nav>
        <span />
        <div className="nb-top-actions">
          <span className="nb-admin-who">
            <span className="nb-avatar t-blue" aria-hidden="true">
              {initials(session.user.displayName)}
            </span>
            <span className="nb-hide-sm">{session.user.displayName}</span>
          </span>
          <button
            className="nb-btn ghost small"
            disabled={busy}
            onClick={() =>
              act(async () => {
                await api('/auth/logout', 'POST');
                setSession(null);
                setSelected('');
                setClinics({ data: [] });
              }, 'Sesión cerrada.')
            }
          >
            <LogOut size={16} aria-hidden="true" />
            <span className="nb-hide-sm">Salir</span>
          </button>
        </div>
      </header>
      <main id="contenido" className="nb-main" tabIndex={-1}>
        {screen === 'consultorios' ? (
          <>
            <div className="nb-pagehead nb-admin-head">
              <div>
                <h1>Consultorios</h1>
                <p>Cuentas profesionales, invitaciones, licencias y acceso de cada consultorio.</p>
              </div>
              <button
                className="nb-btn primary"
                aria-expanded={creating}
                onClick={() => setCreating((open) => !open)}
              >
                {creating ? <X size={17} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
                {creating ? 'Cerrar' : 'Nuevo consultorio'}
              </button>
            </div>
            {alertBox}
            {creating && (
              <section className="nb-tile nb-admin-create" aria-labelledby="crear-consultorio">
                <h2 id="crear-consultorio">Nuevo consultorio</h2>
                <p className="nb-muted">
                  Si cargás el correo de la primera profesional, le llega una invitación para activar
                  su cuenta.
                </p>
                <form onSubmit={createClinic} aria-busy={busy} className="nb-admin-form">
                  <label className="nb-field">
                    Nombre del consultorio
                    <input name="name" required maxLength={100} />
                  </label>
                  <label className="nb-field">
                    Correo de la profesional (opcional)
                    <input name="email" type="email" maxLength={254} spellCheck={false} />
                  </label>
                  <label className="nb-field">
                    Nombre de la profesional
                    <input name="displayName" maxLength={100} />
                  </label>
                  <button className="nb-btn primary" type="submit" disabled={busy}>
                    Crear consultorio
                  </button>
                </form>
              </section>
            )}
            <div className="nb-admin-split">
              <section className="nb-tile nb-admin-list" aria-labelledby="lista-consultorios">
                <div className="nb-tile-head">
                  <h2 id="lista-consultorios">
                    Todos
                    {clinics.meta?.total !== undefined && (
                      <span className="nb-count">{clinics.meta.total}</span>
                    )}
                  </h2>
                </div>
                <SearchFilters
                  label="Buscar consultorios por nombre"
                  placeholder="Buscar consultorio…"
                  apply={(filters) => {
                    setClinicFilters(filters);
                    setPage(1);
                  }}
                />
                {clinics.data.length ? (
                  <ul className="nb-admin-clinics">
                    {clinics.data.map((clinic) => (
                      <li key={clinic.id}>
                        <button
                          aria-pressed={selected === clinic.id}
                          onClick={() => setSelected(clinic.id)}
                        >
                          <span className="nb-admin-clinic-icon" aria-hidden="true">
                            <Building2 size={18} />
                          </span>
                          <span className="nb-grow">
                            <strong>{clinic.nombre}</strong>
                            <small>
                              {clinic._count?.usuarios ?? 0}{' '}
                              {clinic._count?.usuarios === 1 ? 'cuenta' : 'cuentas'}
                              {clinic.accesoHeredado && ' · Acceso heredado'}
                            </small>
                          </span>
                          {clinic.suspendidoEn ? (
                            <Chip tone="off">Suspendido</Chip>
                          ) : (
                            <Chip tone="ok">Activo</Chip>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty>No hay consultorios que coincidan.</Empty>
                )}
                <Pager page={page} total={clinics.meta?.totalPages} change={setPage} busy={busy} />
              </section>
              <div className="nb-admin-detail">
                {selected ? (
                  <ClinicDetail
                    key={selected}
                    id={selected}
                    plans={plans}
                    act={act}
                    busy={busy}
                    revision={revision}
                    actionError={error}
                    clearError={() => setError('')}
                  />
                ) : (
                  <section className="nb-tile nb-empty">
                    <span className="nb-empty-icon" aria-hidden="true">
                      <Building2 size={22} />
                    </span>
                    <div>
                      <strong>Elegí un consultorio</strong>
                      Vas a ver sus cuentas, invitaciones, licencias e historial.
                    </div>
                  </section>
                )}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="nb-pagehead">
              <div>
                <h1>Catálogo y precios</h1>
                <p>Versiones de precio de cada plan. Los cambios rigen para nuevas contrataciones.</p>
              </div>
            </div>
            {alertBox}
            <Catalog plans={plans} act={act} busy={busy} revision={revision} />
          </>
        )}
      </main>
      {toast}
    </div>
  );
}

/** Fecha corta, sin hora. */
const day = (value: string | null) =>
  value
    ? new Date(value).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'Sin vencimiento';
/** "AAAA-MM-DD" de un instante, en hora local. */
const dayInput = (value: string | Date) => {
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
/** Comienzo del día elegido, en hora local, como instante ISO. */
const startOfDay = (value: FormDataEntryValue | string | null) =>
  value ? new Date(String(value) + 'T00:00').toISOString() : null;
const addDaysTo = (value: string, days: number) => {
  const d = new Date(value + 'T00:00');
  d.setDate(d.getDate() + days);
  return d;
};
const money = (amountMinor: number, currency: string) => {
  try {
    return new Intl.NumberFormat('es-AR', { style: 'currency', currency }).format(amountMinor / 100);
  } catch {
    return `${(amountMinor / 100).toFixed(2)} ${currency}`;
  }
};
const offerLabel = (price: Price) =>
  (price.termDays === null ? 'Permanente' : `${price.termDays} días`) +
  ' · ' +
  money(price.amountMinor, price.currency);
const AUDIT_LABELS: Record<string, string> = {
  'clinic.created': 'Consultorio creado',
  'clinic.suspended': 'Consultorio suspendido',
  'clinic.active': 'Consultorio reactivado',
  'account.suspended': 'Cuenta suspendida',
  'account.active': 'Cuenta reactivada',
  'invitation.created': 'Invitación enviada',
  'invitation.resent': 'Invitación reenviada',
  'invitation.revoked': 'Invitación revocada',
  'invitation.accepted': 'Invitación aceptada',
  'license.issued': 'Licencia emitida',
  'license.validity_updated': 'Vigencia de licencia cambiada',
  'license.revoked': 'Licencia revocada',
};
const isExpired = (invitation: Invitation) => new Date(invitation.venceEn) <= new Date();

function AdminDialog({
  title,
  busy,
  error,
  onClose,
  children,
}: {
  title: string;
  busy: boolean;
  error?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    id = useId();
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog?.showModal();
    dialog?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => {
      dialog?.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="nb-dialog nb-admin-dialog"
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
      <div className="nb-dialog-body">
        {error && (
          <div className="nb-alert" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <p>{error}</p>
          </div>
        )}
        {children}
      </div>
    </dialog>
  );
}

/** Confirmación de una acción que queda en el historial; pide el motivo cuando corresponde. */
function ConfirmDialog({
  title,
  text,
  confirm,
  danger,
  askReason,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  title: string;
  text: ReactNode;
  confirm: string;
  danger?: boolean;
  askReason?: boolean;
  busy: boolean;
  error?: string;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<boolean>;
}) {
  return (
    <AdminDialog title={title} busy={busy} error={error} onClose={onClose}>
      <form
        onSubmit={async (event) => {
          const data = fields(event);
          if (await onConfirm(value(data, 'reason'))) onClose();
        }}
      >
        <p>{text}</p>
        {askReason && (
          <label className="nb-field">
            Motivo
            <input
              name="reason"
              required
              maxLength={500}
              data-autofocus
              placeholder="Queda registrado en el historial."
            />
          </label>
        )}
        <div className="nb-dialog-actions">
          <button type="button" className="nb-btn ghost" disabled={busy} onClick={onClose}>
            Cancelar
          </button>
          <button
            type="submit"
            className={'nb-btn ' + (danger ? 'danger' : 'primary')}
            disabled={busy}
            data-autofocus={askReason ? undefined : true}
          >
            {busy ? 'Guardando…' : confirm}
          </button>
        </div>
      </form>
    </AdminDialog>
  );
}

type DetailDialog =
  | { kind: 'clinic-status' }
  | { kind: 'account-status'; account: Account }
  | { kind: 'invite' }
  | { kind: 'revoke-invitation'; invitation: Invitation }
  | { kind: 'license' }
  | { kind: 'license-validity'; license: License }
  | { kind: 'license-revoke'; license: License }
  | null;

function ClinicDetail({
  id,
  plans,
  act,
  busy,
  revision,
  actionError,
  clearError,
}: {
  id: string;
  plans: Plan[];
  act: Action;
  busy: boolean;
  revision: number;
  actionError: string;
  clearError: () => void;
}) {
  const [clinic, setClinic] = useState<Clinic | null>(null),
    [accounts, setAccounts] = useState<Page<Account>>({ data: [] }),
    [invitations, setInvitations] = useState<Page<Invitation>>({ data: [] }),
    [licenses, setLicenses] = useState<Page<License>>({ data: [] }),
    [audit, setAudit] = useState<Page<Audit>>({ data: [] }),
    [billing, setBilling] = useState<Billing | null>(null),
    [error, setError] = useState(''),
    [dialog, setDialogState] = useState<DetailDialog>(null);
  const setDialog = (next: DetailDialog) => {
    clearError();
    setDialogState(next);
  };
  const [pages, setPages] = useState({ accounts: 1, invitations: 1, licenses: 1, audit: 1 }),
    [loadedKey, setLoadedKey] = useState('');
  const [accountFilters, setAccountFilters] = useState<Filters>({ q: '', status: '' });
  const resourceKey = JSON.stringify([id, pages, revision, accountFilters]);
  const loaded = loadedKey === resourceKey;
  const refresh = useCallback(async () => {
    const [c, a, i, l, h, b] = await Promise.all([
      api<{ data: Clinic }>(`/admin/clinics/${id}`),
      api<Page<Account>>(
        `/admin/accounts?clinicId=${id}&${query(pages.accounts)}&${filterQuery(accountFilters)}`,
      ),
      api<Page<Invitation>>(`/admin/clinics/${id}/invitations?${query(pages.invitations)}`),
      api<Page<License>>(`/admin/clinics/${id}/licenses?${query(pages.licenses)}`),
      api<Page<Audit>>(`/admin/clinics/${id}/audit-events?${query(pages.audit)}`),
      api<Billing>(`/admin/clinics/${id}/billing`),
    ]);
    return { c, a, i, l, h, b };
  }, [id, pages, accountFilters]);
  useEffect(() => {
    let active = true;
    refresh()
      .then(({ c, a, i, l, h, b }) => {
        if (active) {
          setClinic(c.data);
          setAccounts(a);
          setInvitations(i);
          setLicenses(l);
          setAudit(h);
          setBilling(b);
          setError('');
          setLoadedKey(resourceKey);
        }
      })
      .catch((e) => {
        if (active) setError(message(e));
      });
    return () => {
      active = false;
    };
  }, [refresh, revision, resourceKey]);
  const pager = (key: keyof typeof pages, total?: number) => (
    <Pager
      busy={busy || !loaded}
      page={pages[key]}
      total={total}
      change={(n) => setPages((p) => ({ ...p, [key]: n }))}
    />
  );
  const disabled = busy || !loaded;
  const suspended = !!clinic?.suspendidoEn;
  const close = () => setDialog(null);
  // Las aceptadas ya figuran como cuenta y las revocadas quedan en el historial.
  const openInvitations = invitations.data.filter((item) => !item.consumidaEn && !item.revocadaEn);
  const planName = (planId: string) => plans.find((plan) => plan.id === planId)?.name ?? 'Plan';
  const access = billing?.access;

  async function invite(event: FormEvent<HTMLFormElement>) {
    const data = fields(event);
    const ok = await act(async () => {
      const result = await api<{ delivery: string }>(`/admin/clinics/${id}/invitations`, 'POST', {
        email: value(data, 'email'),
        displayName: value(data, 'displayName'),
      });
      if (result.delivery === 'failed')
        throw new Error('Invitación creada, pero el correo falló. Podés reenviarla desde la lista.');
    }, 'Invitación enviada.');
    if (ok) close();
  }
  const resend = (invitation: Invitation) =>
    act(async () => {
      const result = await api<{ delivery?: string }>(
        `/admin/invitations/${invitation.id}/resend`,
        'POST',
        {},
      );
      if (result.delivery === 'failed')
        throw new Error('La invitación se renovó, pero el correo falló. Intentá de nuevo en un minuto.');
    }, 'Invitación reenviada. El enlace anterior ya no sirve.');

  return (
    <div className="nb-admin-stack" aria-busy={!loaded}>
      <section className="nb-tile" aria-labelledby="detalle-consultorio">
        <div className="nb-tile-head">
          <h2 id="detalle-consultorio" className="nb-admin-title">
            {clinic?.nombre ?? 'Cargando consultorio…'}
          </h2>
          {clinic && (
            <span className="nb-admin-actions">
              {suspended ? <Chip tone="off">Suspendido</Chip> : <Chip tone="ok">Activo</Chip>}
              <button
                className={'nb-link' + (suspended ? '' : ' danger')}
                disabled={disabled}
                onClick={() => setDialog({ kind: 'clinic-status' })}
              >
                {suspended ? 'Reactivar' : 'Suspender'}
              </button>
            </span>
          )}
        </div>
        {error && (
          <div role="alert" className="nb-alert">
            <AlertCircle size={18} aria-hidden="true" />
            <p>{error}</p>
          </div>
        )}
        {!billing && !error && <div className="nb-skel nb-skel-list" aria-hidden="true" />}
        {access && (
          <>
            <dl className="nb-metrics">
              <div>
                <dt>Acceso</dt>
                <dd>{statusLabel(access.status)}</dd>
              </div>
              <div>
                <dt>Plan</dt>
                <dd>{access.plan?.name ?? 'Sin plan'}</dd>
              </div>
              <div>
                <dt>Modalidad</dt>
                <dd>{access.mode ? statusLabel(access.mode) : 'Sin contrato'}</dd>
              </div>
              <div>
                <dt>Pacientes activos</dt>
                <dd>
                  {access.activePatients}
                  {access.plan?.patientLimit ? <small> / {access.plan.patientLimit}</small> : null}
                </dd>
              </div>
            </dl>
            <p className="nb-muted nb-admin-note">
              {statusLabel(access.reason)}
              {access.endsAt && <> · Vence el {day(access.endsAt)}</>}
              {access.nextStartsAt && <> · Próxima licencia desde el {day(access.nextStartsAt)}</>}
            </p>
          </>
        )}
      </section>

      <section className="nb-tile" aria-labelledby="profesionales">
        <div className="nb-tile-head">
          <h2 id="profesionales">
            Profesionales
            {accounts.meta?.total !== undefined && (
              <span className="nb-count">{accounts.meta.total}</span>
            )}
          </h2>
          <button
            className="nb-btn ghost small"
            disabled={disabled || suspended}
            title={suspended ? 'Reactivá el consultorio para invitar' : undefined}
            onClick={() => setDialog({ kind: 'invite' })}
          >
            <Plus size={16} aria-hidden="true" />
            Invitar
          </button>
        </div>
        <SearchFilters
          label="Buscar profesionales por nombre o correo"
          placeholder="Nombre o correo…"
          apply={(filters) => {
            setAccountFilters(filters);
            setPages((previous) => ({ ...previous, accounts: 1 }));
          }}
        />
        {accounts.data.length ? (
          <ul className="nb-admin-people">
            {accounts.data.map((account) => (
              <li key={account.id}>
                <span className="nb-avatar t-teal" aria-hidden="true">
                  {initials(account.nombreVisible)}
                </span>
                <span className="nb-grow">
                  <strong>{account.nombreVisible}</strong>
                  <small>{account.correo}</small>
                </span>
                {account.suspendidoEn ? (
                  <Chip tone="off">Suspendida</Chip>
                ) : (
                  <Chip tone="ok">Activa</Chip>
                )}
                <button
                  className={'nb-link' + (account.suspendidoEn ? '' : ' danger')}
                  disabled={disabled}
                  onClick={() => setDialog({ kind: 'account-status', account })}
                >
                  {account.suspendidoEn ? 'Reactivar' : 'Suspender'}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>
            {accountFilters.q || accountFilters.status
              ? 'No hay cuentas que coincidan.'
              : 'Todavía no hay cuentas. Invitá a la primera profesional.'}
          </Empty>
        )}
        {pager('accounts', accounts.meta?.totalPages)}
        {openInvitations.length > 0 && (
          <>
            <h3 className="nb-admin-sub">Invitaciones sin aceptar</h3>
            <ul className="nb-admin-people">
              {openInvitations.map((invitation) => {
                const expired = isExpired(invitation);
                return (
                  <li key={invitation.id}>
                    <span className="nb-avatar t-slate" aria-hidden="true">
                      {initials(invitation.nombre)}
                    </span>
                    <span className="nb-grow">
                      <strong>{invitation.nombre}</strong>
                      <small>
                        {invitation.correo} ·{' '}
                        {expired ? 'venció el ' + day(invitation.venceEn) : 'vence el ' + day(invitation.venceEn)}
                      </small>
                    </span>
                    {expired ? <Chip tone="muted">Vencida</Chip> : <Chip tone="wait">Pendiente</Chip>}
                    <span className="nb-admin-actions">
                      <button
                        className="nb-link"
                        disabled={disabled || suspended}
                        onClick={() => resend(invitation)}
                      >
                        {expired ? 'Renovar y enviar' : 'Reenviar'}
                      </button>
                      {!expired && (
                        <button
                          className="nb-link danger"
                          disabled={disabled}
                          onClick={() => setDialog({ kind: 'revoke-invitation', invitation })}
                        >
                          Revocar
                        </button>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        {pager('invitations', invitations.meta?.totalPages)}
      </section>

      <section className="nb-tile" aria-labelledby="licencias">
        <div className="nb-tile-head">
          <h2 id="licencias">Licencias</h2>
          <button
            className="nb-btn ghost small"
            disabled={disabled || !plans.length}
            onClick={() => setDialog({ kind: 'license' })}
          >
            <Plus size={16} aria-hidden="true" />
            Emitir licencia
          </button>
        </div>
        {licenses.data.length ? (
          <ul className="nb-admin-people">
            {licenses.data.map((license) => {
              const tone =
                license.status === 'active'
                  ? 'ok'
                  : license.status === 'revoked'
                    ? 'off'
                    : license.status === 'scheduled'
                      ? 'wait'
                      : 'muted';
              return (
                <li key={`${license.id}-${license.version}`}>
                  <span className="nb-admin-clinic-icon" aria-hidden="true">
                    <Tags size={18} />
                  </span>
                  <span className="nb-grow">
                    <strong>{planName(license.planId)}</strong>
                    <small>
                      {day(license.startsAt)} →{' '}
                      {license.endsAt ? day(license.endsAt) : 'sin vencimiento'} ·{' '}
                      {license.saleReference ? 'Venta ' + license.saleReference : 'Cortesía'}
                    </small>
                  </span>
                  <Chip tone={tone}>{statusLabel(license.status)}</Chip>
                  {license.status !== 'revoked' && (
                    <span className="nb-admin-actions">
                      <button
                        className="nb-link"
                        disabled={disabled}
                        onClick={() => setDialog({ kind: 'license-validity', license })}
                      >
                        Cambiar vigencia
                      </button>
                      <button
                        className="nb-link danger"
                        disabled={disabled}
                        onClick={() => setDialog({ kind: 'license-revoke', license })}
                      >
                        Revocar
                      </button>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty>Sin licencias. El consultorio no tiene acceso comercial hasta que emitas una.</Empty>
        )}
        {pager('licenses', licenses.meta?.totalPages)}
      </section>

      <section className="nb-tile" aria-labelledby="historial">
        <div className="nb-tile-head">
          <h2 id="historial">Historial</h2>
        </div>
        {audit.data.length ? (
          <ol className="nb-admin-audit">
            {audit.data.map((event) => (
              <li key={event.id}>
                <span className="nb-admin-num">{date(event.creadoEn)}</span>
                <div>
                  <strong>{AUDIT_LABELS[event.accion] ?? event.accion}</strong>
                  {event.motivo && <small>{event.motivo}</small>}
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <Empty>Sin movimientos registrados.</Empty>
        )}
        {pager('audit', audit.meta?.totalPages)}
      </section>

      {dialog?.kind === 'clinic-status' && clinic && (
        <ConfirmDialog
          title={suspended ? 'Reactivar consultorio' : 'Suspender consultorio'}
          text={
            suspended
              ? `${clinic.nombre} vuelve a tener acceso.`
              : `Todas las profesionales de ${clinic.nombre} pierden el acceso y se cierran sus sesiones.`
          }
          confirm={suspended ? 'Reactivar' : 'Suspender'}
          danger={!suspended}
          askReason
          busy={busy}
          error={actionError}
          onClose={close}
          onConfirm={(reason) =>
            act(() =>
              api(`/admin/clinics/${id}/status`, 'PATCH', {
                status: suspended ? 'active' : 'suspended',
                reason,
              }),
            )
          }
        />
      )}
      {dialog?.kind === 'account-status' && (
        <ConfirmDialog
          title={dialog.account.suspendidoEn ? 'Reactivar cuenta' : 'Suspender cuenta'}
          text={
            dialog.account.suspendidoEn
              ? `${dialog.account.nombreVisible} vuelve a poder ingresar.`
              : `${dialog.account.nombreVisible} no va a poder ingresar y se cierran sus sesiones.`
          }
          confirm={dialog.account.suspendidoEn ? 'Reactivar' : 'Suspender'}
          danger={!dialog.account.suspendidoEn}
          askReason
          busy={busy}
          error={actionError}
          onClose={close}
          onConfirm={(reason) =>
            act(() =>
              api(`/admin/accounts/${dialog.account.id}/status`, 'PATCH', {
                status: dialog.account.suspendidoEn ? 'active' : 'suspended',
                reason,
              }),
            )
          }
        />
      )}
      {dialog?.kind === 'revoke-invitation' && (
        <ConfirmDialog
          title="Revocar invitación"
          text={`El enlace que recibió ${dialog.invitation.correo} deja de servir. Después podés volver a invitar ese correo.`}
          confirm="Revocar"
          danger
          busy={busy}
          error={actionError}
          onClose={close}
          onConfirm={() =>
            act(
              () => api(`/admin/invitations/${dialog.invitation.id}/revoke`, 'POST', {}),
              'Invitación revocada.',
            )
          }
        />
      )}
      {dialog?.kind === 'invite' && (
        <AdminDialog title="Invitar profesional" busy={busy} error={actionError} onClose={close}>
          <form onSubmit={invite}>
            <p>Le llega un correo para crear su contraseña. El enlace vence en 48 horas.</p>
            <label className="nb-field">
              Nombre
              <input name="displayName" required maxLength={100} data-autofocus />
            </label>
            <label className="nb-field">
              Correo
              <input name="email" required type="email" maxLength={254} spellCheck={false} />
            </label>
            <div className="nb-dialog-actions">
              <button type="button" className="nb-btn ghost" disabled={busy} onClick={close}>
                Cancelar
              </button>
              <button type="submit" className="nb-btn primary" disabled={busy}>
                {busy ? 'Enviando…' : 'Enviar invitación'}
              </button>
            </div>
          </form>
        </AdminDialog>
      )}
      {dialog?.kind === 'license' && (
        <IssueLicense id={id} plans={plans} act={act} busy={busy} error={actionError} onClose={close} />
      )}
      {dialog?.kind === 'license-validity' && (
        <AdminDialog title="Cambiar vigencia" busy={busy} error={actionError} onClose={close}>
          <form
            onSubmit={async (event) => {
              const data = fields(event);
              const ok = await act(
                () =>
                  api(`/admin/licenses/${dialog.license.id}`, 'PATCH', {
                    version: dialog.license.version,
                    action: 'updateValidity',
                    reason: value(data, 'reason'),
                    startsAt: startOfDay(data.get('startsAt')),
                    endsAt: startOfDay(data.get('endsAt')),
                  }),
                'Vigencia actualizada.',
              );
              if (ok) close();
            }}
          >
            <p>{planName(dialog.license.planId)}. Dejá el fin vacío para que no venza.</p>
            <div className="nb-form-grid">
              <label className="nb-field">
                Desde
                <input
                  name="startsAt"
                  type="date"
                  required
                  defaultValue={dayInput(dialog.license.startsAt)}
                />
              </label>
              <label className="nb-field">
                Hasta (opcional)
                <input
                  name="endsAt"
                  type="date"
                  defaultValue={dialog.license.endsAt ? dayInput(dialog.license.endsAt) : ''}
                />
              </label>
            </div>
            <label className="nb-field">
              Motivo
              <input
                name="reason"
                required
                maxLength={500}
                data-autofocus
                placeholder="Queda registrado en el historial."
              />
            </label>
            <div className="nb-dialog-actions">
              <button type="button" className="nb-btn ghost" disabled={busy} onClick={close}>
                Cancelar
              </button>
              <button type="submit" className="nb-btn primary" disabled={busy}>
                {busy ? 'Guardando…' : 'Guardar vigencia'}
              </button>
            </div>
          </form>
        </AdminDialog>
      )}
      {dialog?.kind === 'license-revoke' && (
        <ConfirmDialog
          title="Revocar licencia"
          text={`La licencia de ${planName(dialog.license.planId)} deja de dar acceso. No se puede deshacer; si hace falta, emití una nueva.`}
          confirm="Revocar licencia"
          danger
          askReason
          busy={busy}
          error={actionError}
          onClose={close}
          onConfirm={(reason) =>
            act(
              () =>
                api(`/admin/licenses/${dialog.license.id}`, 'PATCH', {
                  version: dialog.license.version,
                  action: 'revoke',
                  reason,
                }),
              'Licencia revocada.',
            )
          }
        />
      )}
    </div>
  );
}

/** Emisión de licencia: la venta toma el plazo y el importe de una oferta publicada del plan. */
function IssueLicense({
  id,
  plans,
  act,
  busy,
  error,
  onClose,
}: {
  id: string;
  plans: Plan[];
  act: Action;
  busy: boolean;
  error?: string;
  onClose: () => void;
}) {
  const [origin, setOrigin] = useState<'sale' | 'courtesy'>('sale'),
    [planId, setPlanId] = useState(plans[0]?.id ?? ''),
    [offerId, setOfferId] = useState(''),
    [start, setStart] = useState(() => dayInput(new Date()));
  const operation = useRef<{ signature: string; key: string } | null>(null);
  const offers = (plans.find((plan) => plan.id === planId)?.prices ?? []).filter(
    (price) => price.mode === 'license',
  );
  const offer = offers.find((price) => price.id === offerId) ?? offers[0];
  const saleEnd = offer && start && offer.termDays !== null ? addDaysTo(start, offer.termDays) : null;
  async function submit(event: FormEvent<HTMLFormElement>) {
    const data = fields(event);
    const body =
      origin === 'sale'
        ? {
            planId,
            startsAt: startOfDay(start),
            endsAt: saleEnd ? saleEnd.toISOString() : null,
            saleReference: value(data, 'saleReference'),
            currency: offer?.currency ?? 'ARS',
          }
        : {
            planId,
            startsAt: startOfDay(start),
            endsAt: startOfDay(data.get('endsAt')),
            courtesyReason: value(data, 'courtesyReason'),
          };
    const signature = JSON.stringify(body);
    if (operation.current?.signature !== signature)
      operation.current = { signature, key: crypto.randomUUID() };
    const key = operation.current.key;
    const ok = await act(
      () => api(`/admin/clinics/${id}/licenses`, 'POST', { ...body, idempotencyKey: key }),
      'Licencia emitida.',
    );
    if (ok) onClose();
  }
  return (
    <AdminDialog title="Emitir licencia" busy={busy} error={error} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="nb-seg nb-admin-seg" role="group" aria-label="Origen de la licencia">
          <button type="button" aria-pressed={origin === 'sale'} onClick={() => setOrigin('sale')}>
            Venta
          </button>
          <button
            type="button"
            aria-pressed={origin === 'courtesy'}
            onClick={() => setOrigin('courtesy')}
          >
            Cortesía
          </button>
        </div>
        <div className="nb-form-grid">
          <label className="nb-field">
            Plan
            <select
              value={planId}
              onChange={(event) => {
                setPlanId(event.target.value);
                setOfferId('');
              }}
              required
            >
              {plans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name}
                </option>
              ))}
            </select>
          </label>
          <label className="nb-field">
            Desde
            <input
              type="date"
              value={start}
              onChange={(event) => setStart(event.target.value)}
              required
            />
          </label>
        </div>
        {origin === 'sale' ? (
          offers.length ? (
            <>
              <label className="nb-field">
                Oferta vendida
                <select value={offer?.id ?? ''} onChange={(event) => setOfferId(event.target.value)}>
                  {offers.map((price) => (
                    <option key={price.id} value={price.id}>
                      {offerLabel(price)}
                    </option>
                  ))}
                </select>
                <small className="nb-hint">
                  {saleEnd ? 'Vence el ' + day(saleEnd.toISOString()) : 'No vence'}
                </small>
              </label>
              <label className="nb-field">
                Referencia de la venta
                <input
                  name="saleReference"
                  required
                  maxLength={150}
                  placeholder="N.º de factura o de operación"
                />
              </label>
            </>
          ) : (
            <p className="nb-notice">
              Este plan no tiene ofertas de licencia publicadas. Publicá una en Catálogo y precios,
              o emití la licencia como cortesía.
            </p>
          )
        ) : (
          <>
            <label className="nb-field">
              Hasta (opcional)
              <input name="endsAt" type="date" min={start} />
              <small className="nb-hint">Vacío: no vence.</small>
            </label>
            <label className="nb-field">
              Motivo de la cortesía
              <input name="courtesyReason" required maxLength={500} />
            </label>
          </>
        )}
        <div className="nb-dialog-actions">
          <button type="button" className="nb-btn ghost" disabled={busy} onClick={onClose}>
            Cancelar
          </button>
          <button
            type="submit"
            className="nb-btn primary"
            disabled={busy || !planId || (origin === 'sale' && !offer)}
          >
            {busy ? 'Emitiendo…' : 'Emitir licencia'}
          </button>
        </div>
      </form>
    </AdminDialog>
  );
}

function Catalog({
  plans,
  act,
  busy,
  revision,
}: {
  plans: Plan[];
  act: Action;
  busy: boolean;
  revision: number;
}) {
  const [planId, setPlanId] = useState(''),
    [prices, setPrices] = useState<Page<Price>>({ data: [] }),
    [page, setPage] = useState(1),
    [mode, setMode] = useState('subscription'),
    [error, setError] = useState(''),
    [loadedKey, setLoadedKey] = useState('');
  const resourceKey = JSON.stringify([planId, page, revision]);
  const loading = !!planId && loadedKey !== resourceKey;
  useEffect(() => {
    if (!planId) return;
    let active = true;
    api<Page<Price>>(`/admin/commercial-plans/${planId}/prices?${query(page)}`)
      .then((result) => {
        if (active) {
          setPrices(result);
          setError('');
          setLoadedKey(resourceKey);
        }
      })
      .catch((e) => {
        if (active) {
          setError(message(e));
          setLoadedKey(resourceKey);
        }
      });
    return () => {
      active = false;
    };
  }, [planId, page, revision, resourceKey]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    const data = fields(event),
      form = event.currentTarget;
    const publish = data.get('publish') === 'on';
    const ok = await act(
      async () => {
        const price = await api<Price>(`/admin/commercial-plans/${planId}/prices`, 'POST', {
          mode,
          amountMinor: Math.round(Number(data.get('amount')) * 100),
          currency: value(data, 'currency'),
          effectiveAt: startOfDay(data.get('effectiveAt')),
          ...(mode === 'subscription'
            ? { intervalMonths: 1 }
            : { termDays: data.get('termDays') ? Number(data.get('termDays')) : null }),
        });
        if (publish && !price.publishedAt)
          await api(`/admin/prices/${price.id}/publish`, 'POST', {});
      },
      publish ? 'Precio publicado.' : 'Precio guardado como borrador.',
    );
    if (ok) form.reset();
  }
  const plan = plans.find((item) => item.id === planId);
  return (
    <div className="nb-admin-catalog">
      <section className="nb-tile" aria-labelledby="planes">
        <div className="nb-tile-head">
          <h2 id="planes">Planes</h2>
        </div>
        {plans.length ? (
          <ul className="nb-admin-clinics">
            {plans.map((item) => (
              <li key={item.id}>
                <button
                  aria-pressed={planId === item.id}
                  onClick={() => {
                    setPlanId(item.id);
                    setPage(1);
                    setPrices({ data: [] });
                  }}
                >
                  <span className="nb-admin-clinic-icon" aria-hidden="true">
                    <Tags size={18} />
                  </span>
                  <span className="nb-grow">
                    <strong>{item.name}</strong>
                    <small>
                      {item.patientLimit ? `Hasta ${item.patientLimit} pacientes` : 'Pacientes ilimitados'}
                    </small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No hay planes cargados.</Empty>
        )}
      </section>
      <section className="nb-tile" aria-labelledby="precios">
        {!plan ? (
          <div className="nb-empty">
            <span className="nb-empty-icon" aria-hidden="true">
              <Tags size={22} />
            </span>
            <div>
              <strong id="precios">Elegí un plan</strong>
              Vas a ver sus precios y podés cargar uno nuevo.
            </div>
          </div>
        ) : (
          <>
            <div className="nb-tile-head">
              <h2 id="precios">Precios de {plan.name}</h2>
            </div>
            <form onSubmit={submit} className="nb-admin-form">
              <label className="nb-field">
                Modalidad
                <select value={mode} onChange={(e) => setMode(e.target.value)}>
                  <option value="subscription">Suscripción mensual</option>
                  <option value="license">Licencia de pago único</option>
                </select>
              </label>
              {mode === 'license' && (
                <label className="nb-field">
                  Plazo en días
                  <input
                    name="termDays"
                    type="number"
                    min={1}
                    max={36500}
                    step={1}
                    placeholder="Vacío: permanente"
                  />
                </label>
              )}
              <label className="nb-field">
                Importe
                <input name="amount" type="number" min={0.01} step={0.01} required inputMode="decimal" />
              </label>
              <label className="nb-field">
                Moneda
                <select name="currency" defaultValue="ARS">
                  <option value="ARS">ARS</option>
                  <option value="USD">USD</option>
                </select>
              </label>
              <label className="nb-field">
                Vigente desde
                <input
                  name="effectiveAt"
                  type="date"
                  required
                  defaultValue={dayInput(new Date())}
                />
              </label>
              <label className="nb-admin-check">
                <input name="publish" type="checkbox" defaultChecked />
                Publicar ahora
              </label>
              <button className="nb-btn primary" disabled={busy || loading} type="submit">
                Guardar precio
              </button>
            </form>
            <p className="nb-muted nb-admin-note">
              Rige para nuevas contrataciones desde su fecha. Lo ya contratado no cambia. Si cargás
              de nuevo la misma oferta y fecha, se corrige el borrador en lugar de duplicarlo.
            </p>
            {error && (
              <div role="alert" className="nb-alert">
                <AlertCircle size={18} aria-hidden="true" />
                <p>{error}</p>
              </div>
            )}
            {loading ? (
              <div className="nb-skel nb-skel-list" aria-hidden="true" />
            ) : prices.data.length ? (
              <Table caption="Precios del plan" headers={['Oferta', 'Importe', 'Desde', 'Estado']}>
                {prices.data.map((price) => (
                  <tr key={price.id}>
                    <td>
                      {statusLabel(price.mode)}
                      <small>
                        {price.mode === 'license'
                          ? price.termDays === null
                            ? 'Permanente'
                            : `${price.termDays} días`
                          : 'Mensual'}
                      </small>
                    </td>
                    <td className="nb-admin-num">
                      <strong>{money(price.amountMinor, price.currency)}</strong>
                    </td>
                    <td className="nb-admin-num">{day(price.effectiveAt)}</td>
                    <td>
                      {price.publishedAt ? (
                        <Chip tone="ok">Publicado</Chip>
                      ) : (
                        <span className="nb-admin-actions">
                          <Chip tone="wait">Borrador</Chip>
                          <button
                            className="nb-link"
                            disabled={busy || loading}
                            onClick={() =>
                              act(
                                () => api(`/admin/prices/${price.id}/publish`, 'POST', {}),
                                'Precio publicado.',
                              )
                            }
                          >
                            Publicar
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </Table>
            ) : (
              <Empty>Este plan todavía no tiene precios.</Empty>
            )}
            <Pager
              page={page}
              total={prices.meta?.totalPages}
              change={setPage}
              busy={busy || loading}
            />
          </>
        )}
      </section>
    </div>
  );
}
