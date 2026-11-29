'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  api,
  AdminApiError,
  date,
  instant,
  localDate,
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

function SearchFilters({
  label,
  busy,
  apply,
}: {
  label: string;
  busy: boolean;
  apply: (filters: Filters) => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    const data = fields(event);
    apply({ q: value(data, 'q'), status: value(data, 'status') });
  }
  return (
    <form role="search" aria-label={label} onSubmit={submit}>
      <label>
        {label}
        <input name="q" type="search" maxLength={100} />
      </label>
      <label>
        Estado
        <select name="status">
          <option value="">Todos</option>
          <option value="active">Activo</option>
          <option value="suspended">Suspendido</option>
        </select>
      </label>
      <button type="submit" disabled={busy}>
        Aplicar filtros
      </button>
      <button type="reset" disabled={busy} onClick={() => apply({ q: '', status: '' })}>
        Limpiar filtros
      </button>
    </form>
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
    <div className="admin-table">
      <table>
        <caption>{caption}</caption>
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
  return (
    <nav className="admin-pagination" aria-label="Paginación">
      <button disabled={busy || page === 1} onClick={() => change(page - 1)}>
        Anterior
      </button>
      <span>
        Página {page}
        {total ? ` de ${total}` : ''}
      </span>
      <button disabled={busy || !total || page >= total} onClick={() => change(page + 1)}>
        Siguiente
      </button>
    </nav>
  );
}

export default function AdminPanel() {
  const [session, setSession] = useState<Session | null>(null),
    [checking, setChecking] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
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
    await act(async () => {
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
  }
  return (
    <main className="admin-page" id="contenido">
      <header>
        <div>
          <Link href="/">NutriBalance</Link>
          <h1>Administración</h1>
          <p>Cuentas, consultorios y acceso comercial.</p>
        </div>
        {session && (
          <div>
            <p>{session.user.displayName}</p>
            <button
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
              Cerrar sesión
            </button>
          </div>
        )}
      </header>
      {error && (
        <div ref={alert} className="admin-message" role="alert" tabIndex={-1}>
          {error}
        </div>
      )}
      {notice && (
        <p className="admin-message" role="status">
          {notice}
        </p>
      )}
      {checking ? (
        <p role="status">Verificando acceso…</p>
      ) : !session ? (
        <section className="admin-login">
          <h2>Acceso de administración</h2>
          <p>
            Ingresá con tu cuenta administrativa y el código de tu aplicación de segundo factor.
          </p>
          <form onSubmit={login} aria-busy={busy}>
            <fieldset disabled={busy}>
              <label>
                Correo
                <input name="email" type="email" required maxLength={254} autoComplete="username" />
              </label>
              <label>
                Contraseña
                <input
                  name="password"
                  type="password"
                  required
                  maxLength={128}
                  autoComplete="current-password"
                />
              </label>
              <label>
                Código de segundo factor
                <input
                  name="code"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  minLength={6}
                  maxLength={6}
                  autoComplete="one-time-code"
                  required
                />
              </label>
              <button type="submit">{busy ? 'Ingresando…' : 'Ingresar'}</button>
            </fieldset>
          </form>
        </section>
      ) : (
        <>
          <section>
            <h2>Consultorios</h2>
            <details>
              <summary>Crear consultorio</summary>
              <form onSubmit={createClinic} aria-busy={busy}>
                <label>
                  Nombre
                  <input name="name" required maxLength={100} />
                </label>
                <label>
                  Correo de primera profesional (opcional)
                  <input name="email" type="email" maxLength={254} />
                </label>
                <label>
                  Nombre de primera profesional
                  <input name="displayName" maxLength={100} />
                </label>
                <button type="submit" disabled={busy}>
                  Crear consultorio
                </button>
              </form>
            </details>
            <SearchFilters
              label="Buscar consultorios por nombre"
              busy={busy}
              apply={(filters) => {
                setClinicFilters(filters);
                setPage(1);
              }}
            />
            <Table
              caption="Consultorios registrados"
              headers={['Consultorio', 'Estado', 'Cuentas', 'Acción']}
            >
              {clinics.data.map((clinic) => (
                <tr key={clinic.id}>
                  <th scope="row">{clinic.nombre}</th>
                  <td>
                    {clinic.suspendidoEn ? 'Suspendido' : 'Activo'}
                    {clinic.accesoHeredado && ' · Acceso heredado'}
                  </td>
                  <td>{clinic._count?.usuarios ?? '—'}</td>
                  <td>
                    <button
                      disabled={busy}
                      aria-pressed={selected === clinic.id}
                      onClick={() => setSelected(clinic.id)}
                    >
                      Abrir
                    </button>
                  </td>
                </tr>
              ))}
            </Table>
            {!clinics.data.length && <p>No hay consultorios en esta página.</p>}
            <Pager page={page} total={clinics.meta?.totalPages} change={setPage} busy={busy} />
          </section>
          {selected && (
            <ClinicDetail
              key={selected}
              id={selected}
              plans={plans}
              act={act}
              busy={busy}
              revision={revision}
            />
          )}
          <Catalog plans={plans} act={act} busy={busy} revision={revision} />
        </>
      )}
    </main>
  );
}

function ClinicDetail({
  id,
  plans,
  act,
  busy,
  revision,
}: {
  id: string;
  plans: Plan[];
  act: Action;
  busy: boolean;
  revision: number;
}) {
  const [clinic, setClinic] = useState<Clinic | null>(null),
    [accounts, setAccounts] = useState<Page<Account>>({ data: [] }),
    [invitations, setInvitations] = useState<Page<Invitation>>({ data: [] }),
    [licenses, setLicenses] = useState<Page<License>>({ data: [] }),
    [audit, setAudit] = useState<Page<Audit>>({ data: [] }),
    [billing, setBilling] = useState<Billing | null>(null),
    [error, setError] = useState('');
  const [pages, setPages] = useState({ accounts: 1, invitations: 1, licenses: 1, audit: 1 }),
    [reason, setReason] = useState(''),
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
  async function invite(event: FormEvent<HTMLFormElement>) {
    const data = fields(event),
      form = event.currentTarget;
    await act(async () => {
      const result = await api<{ delivery: string }>(`/admin/clinics/${id}/invitations`, 'POST', {
        email: value(data, 'email'),
        displayName: value(data, 'displayName'),
      });
      form.reset();
      if (result.delivery === 'failed')
        throw new Error(
          'Invitación creada, pero el correo falló. Podés reenviarla desde la lista.',
        );
    }, 'Invitación creada y enviada.');
  }
  async function invitationAction(invitationId: string, action: string) {
    await act(
      async () => {
        const result = await api<{ delivery?: string }>(
          `/admin/invitations/${invitationId}/${action}`,
          'POST',
          {},
        );
        if (result.delivery === 'failed')
          throw new Error('La invitación se renovó, pero el correo falló. Intentá reenviarla.');
      },
      action === 'resend'
        ? 'Invitación reenviada. El enlace anterior ya no es válido.'
        : 'Invitación revocada.',
    );
  }
  const setStatus = (path: string, suspended: boolean) =>
    act(() =>
      api(path, 'PATCH', { status: suspended ? 'active' : 'suspended', reason: reason.trim() }),
    );
  return (
    <section aria-busy={!loaded}>
      <h2>{clinic?.nombre ?? 'Consultorio seleccionado'}</h2>
      {error && (
        <p role="alert" className="admin-message">
          {error}
        </p>
      )}
      {!loaded && !error && <p role="status">Cargando detalle…</p>}
      {billing && (
        <p className="admin-message">
          Acceso: <strong>{statusLabel(billing.access.status)}</strong> · Motivo:{' '}
          {statusLabel(billing.access.reason)} · Modalidad:{' '}
          {billing.access.mode ? statusLabel(billing.access.mode) : 'Sin contrato efectivo'} · Plan:{' '}
          {billing.access.plan?.name ?? 'Pendiente'} · Pacientes activos:{' '}
          {billing.access.activePatients}
          {billing.access.endsAt && <> · Fin: {date(billing.access.endsAt)}</>}
          {billing.access.nextStartsAt && (
            <> · Próximo inicio: {date(billing.access.nextStartsAt)}</>
          )}
        </p>
      )}
      <label>
        Motivo para suspender o reactivar (obligatorio)
        <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
      </label>
      <p>
        <button
          disabled={disabled || !reason.trim() || !clinic}
          onClick={() => clinic && setStatus(`/admin/clinics/${id}/status`, !!clinic.suspendidoEn)}
        >
          {clinic?.suspendidoEn ? 'Reactivar consultorio' : 'Suspender consultorio'}
        </button>
      </p>
      <h3>Cuentas profesionales</h3>
      <SearchFilters
        label="Buscar cuentas por nombre o correo"
        busy={busy}
        apply={(filters) => {
          setAccountFilters(filters);
          setPages((previous) => ({ ...previous, accounts: 1 }));
        }}
      />
      <Table caption="Cuentas del consultorio" headers={['Nombre', 'Correo', 'Estado', 'Acción']}>
        {accounts.data.map((account) => (
          <tr key={account.id}>
            <th scope="row">{account.nombreVisible}</th>
            <td>{account.correo}</td>
            <td>{account.suspendidoEn ? 'Suspendida' : 'Activa'}</td>
            <td>
              <button
                disabled={disabled || !reason.trim()}
                onClick={() =>
                  setStatus(`/admin/accounts/${account.id}/status`, !!account.suspendidoEn)
                }
              >
                {account.suspendidoEn ? 'Reactivar' : 'Suspender'}
              </button>
            </td>
          </tr>
        ))}
      </Table>
      {!accounts.data.length && <p>No hay cuentas que coincidan con los filtros.</p>}
      {pager('accounts', accounts.meta?.totalPages)}
      <h3>Invitar profesionales</h3>
      <form onSubmit={invite}>
        <label>
          Nombre
          <input name="displayName" required maxLength={100} />
        </label>
        <label>
          Correo
          <input name="email" required type="email" maxLength={254} />
        </label>
        <button disabled={disabled || !!clinic?.suspendidoEn} type="submit">
          Enviar invitación
        </button>
      </form>
      <Table
        caption="Invitaciones individuales"
        headers={['Profesional', 'Estado', 'Vencimiento', 'Acciones']}
      >
        {invitations.data.map((invitation) => (
          <tr key={invitation.id}>
            <th scope="row">
              {invitation.nombre}
              <br />
              {invitation.correo}
            </th>
            <td>
              {invitation.consumidaEn
                ? 'Activada'
                : invitation.revocadaEn
                  ? 'Revocada'
                  : new Date(invitation.venceEn) <= new Date()
                    ? 'Vencida'
                    : 'Pendiente'}
            </td>
            <td>{date(invitation.venceEn)}</td>
            <td>
              {!invitation.consumidaEn && !invitation.revocadaEn && (
                <>
                  <button
                    disabled={disabled || !!clinic?.suspendidoEn}
                    onClick={() => invitationAction(invitation.id, 'resend')}
                  >
                    Reenviar
                  </button>
                  <button
                    disabled={disabled}
                    onClick={() => invitationAction(invitation.id, 'revoke')}
                  >
                    Revocar
                  </button>
                </>
              )}
            </td>
          </tr>
        ))}
      </Table>
      {pager('invitations', invitations.meta?.totalPages)}
      <h3>Licencias</h3>
      <IssueLicense id={id} plans={plans} act={act} busy={disabled} />
      {licenses.data.map((license) => (
        <LicenseRow
          key={`${license.id}-${license.version}`}
          license={license}
          plans={plans}
          act={act}
          busy={disabled}
        />
      ))}
      {!licenses.data.length && <p>Sin licencias registradas.</p>}
      {pager('licenses', licenses.meta?.totalPages)}
      <h3>Historial operativo</h3>
      <Table caption="Auditoría del consultorio" headers={['Fecha', 'Acción', 'Actor', 'Motivo']}>
        {audit.data.map((event) => (
          <tr key={event.id}>
            <td>{date(event.creadoEn)}</td>
            <td>
              {event.accion}
              <br />
              <small>{event.recursoId}</small>
            </td>
            <td>{event.actorId ?? 'Sistema'}</td>
            <td>{event.motivo ?? '—'}</td>
          </tr>
        ))}
      </Table>
      {pager('audit', audit.meta?.totalPages)}
    </section>
  );
}

function PlanSelect({ plans }: { plans: Plan[] }) {
  return (
    <label>
      Plan
      <select name="planId" required defaultValue="">
        <option value="" disabled>
          Elegir plan
        </option>
        {plans.map((plan) => (
          <option key={plan.id} value={plan.id}>
            {plan.name} · {plan.patientLimit} pacientes
          </option>
        ))}
      </select>
    </label>
  );
}
function IssueLicense({
  id,
  plans,
  act,
  busy,
}: {
  id: string;
  plans: Plan[];
  act: Action;
  busy: boolean;
}) {
  const [origin, setOrigin] = useState('sale'),
    operation = useRef<{ signature: string; key: string } | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    const data = fields(event);
    const body = {
      planId: value(data, 'planId'),
      startsAt: instant(data.get('startsAt')),
      endsAt: instant(data.get('endsAt')),
      ...(origin === 'sale'
        ? { saleReference: value(data, 'saleReference'), currency: value(data, 'currency') }
        : { courtesyReason: value(data, 'courtesyReason') }),
    };
    const signature = JSON.stringify(body);
    if (operation.current?.signature !== signature)
      operation.current = { signature, key: crypto.randomUUID() };
    const key = operation.current.key;
    await act(
      () => api(`/admin/clinics/${id}/licenses`, 'POST', { ...body, idempotencyKey: key }),
      'Licencia registrada.',
    );
  }
  return (
    <details>
      <summary>Emitir licencia</summary>
      <p className="admin-muted">
        La venta requiere un precio publicado para el plan, moneda y plazo exacto en días. Dejá el
        fin vacío para una licencia sin vencimiento.
      </p>
      <form onSubmit={submit}>
        <PlanSelect plans={plans} />
        <label>
          Inicio
          <input name="startsAt" type="datetime-local" required />
        </label>
        <label>
          Fin (opcional)
          <input name="endsAt" type="datetime-local" />
        </label>
        <label>
          Origen
          <select value={origin} onChange={(e) => setOrigin(e.target.value)}>
            <option value="sale">Venta verificada</option>
            <option value="courtesy">Cortesía</option>
          </select>
        </label>
        {origin === 'sale' ? (
          <>
            <label>
              Referencia de venta
              <input name="saleReference" required maxLength={150} />
            </label>
            <label>
              Moneda
              <input
                name="currency"
                defaultValue="ARS"
                required
                pattern="[A-Za-z]{3}"
                maxLength={3}
              />
            </label>
          </>
        ) : (
          <label>
            Motivo de cortesía
            <input name="courtesyReason" required maxLength={500} />
          </label>
        )}
        <button disabled={busy || !plans.length} type="submit">
          Emitir licencia
        </button>
      </form>
    </details>
  );
}

function LicenseRow({
  license,
  plans,
  act,
  busy,
}: {
  license: License;
  plans: Plan[];
  act: Action;
  busy: boolean;
}) {
  const [action, setAction] = useState('updateValidity');
  async function submit(event: FormEvent<HTMLFormElement>) {
    const data = fields(event);
    await act(() =>
      api(`/admin/licenses/${license.id}`, 'PATCH', {
        version: license.version,
        action,
        reason: value(data, 'reason'),
        ...(action === 'updateValidity'
          ? { startsAt: instant(data.get('startsAt')), endsAt: instant(data.get('endsAt')) }
          : {}),
      }),
    );
  }
  return (
    <details>
      <summary>
        {plans.find((plan) => plan.id === license.planId)?.name ?? license.planId} ·{' '}
        {statusLabel(license.status)} · {date(license.startsAt)} → {date(license.endsAt)}
      </summary>
      <p>
        Referencia: {license.saleReference ?? license.courtesyReason} · Versión {license.version}
      </p>
      {license.status !== 'revoked' && (
        <form onSubmit={submit}>
          <label>
            Acción
            <select value={action} onChange={(e) => setAction(e.target.value)}>
              <option value="updateValidity">Corregir o prorrogar vigencia</option>
              <option value="revoke">Revocar licencia</option>
            </select>
          </label>
          {action === 'updateValidity' && (
            <>
              <label>
                Inicio
                <input
                  name="startsAt"
                  type="datetime-local"
                  required
                  defaultValue={localDate(license.startsAt)}
                />
              </label>
              <label>
                Fin (opcional)
                <input
                  name="endsAt"
                  type="datetime-local"
                  defaultValue={license.endsAt ? localDate(license.endsAt) : ''}
                />
              </label>
            </>
          )}
          <label>
            Motivo
            <input name="reason" required maxLength={500} />
          </label>
          <button disabled={busy} type="submit">
            {action === 'revoke' ? 'Revocar licencia' : 'Guardar vigencia'}
          </button>
        </form>
      )}
    </details>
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
    const data = fields(event);
    await act(
      () =>
        api(`/admin/commercial-plans/${planId}/prices`, 'POST', {
          mode,
          amountMinor: Number(data.get('amountMinor')),
          currency: value(data, 'currency'),
          effectiveAt: instant(data.get('effectiveAt')),
          ...(mode === 'subscription'
            ? { intervalMonths: 1 }
            : { termDays: data.get('termDays') ? Number(data.get('termDays')) : null }),
        }),
      'Versión de precio creada como borrador. Publicala para nuevas contrataciones.',
    );
  }
  return (
    <section>
      <h2>Catálogo y precios versionados</h2>
      <label>
        Plan del catálogo
        <select
          value={planId}
          onChange={(e) => {
            setPlanId(e.target.value);
            setPage(1);
            setPrices({ data: [] });
          }}
        >
          <option value="">Elegir plan</option>
          {plans.map((plan) => (
            <option key={plan.id} value={plan.id}>
              {plan.name}
            </option>
          ))}
        </select>
      </label>
      {planId && (
        <>
          <p className="admin-muted">
            Crear y publicar afecta las nuevas contrataciones desde su vigencia. Las renovaciones
            existentes requieren una operación separada con confirmación del proveedor.
          </p>
          <form onSubmit={submit}>
            <label>
              Modalidad
              <select value={mode} onChange={(e) => setMode(e.target.value)}>
                <option value="subscription">Suscripción mensual</option>
                <option value="license">Licencia de pago único</option>
              </select>
            </label>
            <label>
              Importe en unidad mínima (centavos)
              <input name="amountMinor" type="number" min={1} max={2147483647} step={1} required />
            </label>
            <label>
              Moneda
              <input
                name="currency"
                defaultValue="ARS"
                required
                pattern="[A-Za-z]{3}"
                maxLength={3}
              />
            </label>
            <label>
              Vigente desde
              <input name="effectiveAt" type="datetime-local" required />
            </label>
            {mode === 'license' && (
              <label>
                Plazo en días (vacío: permanente)
                <input name="termDays" type="number" min={1} max={36500} step={1} />
              </label>
            )}
            <button disabled={busy || loading} type="submit">
              Crear versión de precio
            </button>
          </form>
          {error && <p role="alert">{error}</p>}
          {loading && <p role="status">Cargando precios…</p>}
          <Table
            caption="Versiones del plan seleccionado"
            headers={['Modalidad', 'Importe', 'Vigencia', 'Publicación']}
          >
            {prices.data.map((price) => (
              <tr key={price.id}>
                <td>
                  {statusLabel(price.mode)}
                  {price.mode === 'license' && (
                    <> · {price.termDays === null ? 'Permanente' : `${price.termDays} días`}</>
                  )}
                </td>
                <td>
                  {(price.amountMinor / 100).toFixed(2)} {price.currency}
                </td>
                <td>{date(price.effectiveAt)}</td>
                <td>
                  {price.publishedAt ? (
                    date(price.publishedAt)
                  ) : (
                    <button
                      disabled={busy || loading}
                      onClick={() =>
                        act(
                          () => api(`/admin/prices/${price.id}/publish`, 'POST', {}),
                          'Precio publicado.',
                        )
                      }
                    >
                      Publicar borrador
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </Table>
          <Pager
            page={page}
            total={prices.meta?.totalPages}
            change={setPage}
            busy={busy || loading}
          />
        </>
      )}
    </section>
  );
}
