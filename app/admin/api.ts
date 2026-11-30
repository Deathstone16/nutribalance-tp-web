export class AdminApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (method !== 'GET') {
    const csrf = await fetch('/api/v1/auth/csrf', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!csrf.ok)
      throw new AdminApiError('No pudimos verificar la sesión. Volvé a ingresar.', csrf.status);
    const token = (await csrf.json()) as { csrfToken: string };
    headers['X-CSRF-Token'] = token.csrfToken;
    headers['Content-Type'] = 'application/json';
  }
  const response = await fetch(`/api/v1${path}`, {
    method,
    headers,
    credentials: 'same-origin',
    cache: 'no-store',
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data: unknown = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const failure = data as {
      error?: { message?: string; details?: { field: string; message: string }[] };
      message?: string;
    } | null;
    const details = failure?.error?.details
      ?.map((detail) => `${detail.field}: ${detail.message}`)
      .join('\n');
    throw new AdminApiError(
      [
        failure?.error?.message ??
          failure?.message ??
          `No pudimos completar la operación (${response.status}).`,
        details,
      ]
        .filter(Boolean)
        .join('\n'),
      response.status,
    );
  }
  return data as T;
}

export type Page<T> = { data: T[]; meta?: { total: number; totalPages: number } };
export type Clinic = {
  id: string;
  nombre: string;
  suspendidoEn: string | null;
  accesoHeredado: boolean;
  _count?: { usuarios: number };
};
export type Account = {
  id: string;
  correo: string;
  nombreVisible: string;
  suspendidoEn: string | null;
};
export type Invitation = {
  id: string;
  correo: string;
  nombre: string;
  venceEn: string;
  consumidaEn: string | null;
  revocadaEn: string | null;
};
export type Plan = {
  id: string;
  name: string;
  patientLimit: number | null;
  modules: string[];
  /** Ofertas publicadas y vigentes del plan. */
  prices?: Price[];
};
export type Price = {
  id: string;
  mode: string;
  amountMinor: number;
  currency: string;
  effectiveAt: string;
  publishedAt: string | null;
  termDays: number | null;
};
export type License = {
  id: string;
  planId: string;
  startsAt: string;
  endsAt: string | null;
  status: string;
  version: number;
  saleReference: string | null;
  courtesyReason: string | null;
};
export type Billing = {
  access: {
    status: string;
    reason: string;
    mode: string | null;
    activePatients: number;
    plan: Plan | null;
    endsAt: string | null;
    nextStartsAt: string | null;
  };
};
export type Audit = {
  id: string;
  accion: string;
  actorId: string | null;
  creadoEn: string;
  motivo: string | null;
  recursoId: string | null;
};

export const date = (value: string | null) =>
  value ? new Date(value).toLocaleString('es-AR') : 'Sin vencimiento';
export const instant = (value: FormDataEntryValue | null) =>
  value ? new Date(String(value)).toISOString() : null;
export const localDate = (value: string) => {
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
export const statusLabel = (value: string) =>
  ({
    active: 'Activo',
    suspended: 'Suspendido',
    pending: 'Pendiente',
    legacy: 'Acceso heredado',
    read_only: 'Solo lectura',
    scheduled: 'Programado',
    expired: 'Vencido',
    revoked: 'Revocado',
    license: 'Licencia',
    subscription: 'Suscripción',
  })[value] ?? value;
