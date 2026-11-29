'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { api } from '../admin/api';

export default function ActivationForm({ token }: { token: string }) {
  const [busy, setBusy] = useState(false),
    [done, setDone] = useState(false),
    [error, setError] = useState('');
  const lock = useRef(false),
    alert = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error) alert.current?.focus();
  }, [error]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const form = event.currentTarget,
      data = new FormData(form),
      password = String(data.get('password'));
    if (password !== data.get('confirmation')) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await api('/auth/invitations/accept', 'POST', { token, password });
      form.reset();
      window.history.replaceState(null, '', '/activar-cuenta');
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos activar la cuenta.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (done)
    return (
      <div role="status">
        <p className="admin-message">
          Tu cuenta está activada. Ya podés iniciar sesión. El acceso clínico depende del plan del
          consultorio.
        </p>
        <Link href="/ingresar">Ingresar a mi cuenta</Link>
      </div>
    );
  return (
    <>
      {error && (
        <p className="admin-message" ref={alert} role="alert" tabIndex={-1}>
          {error}
        </p>
      )}
      {!/^[a-f0-9]{64}$/.test(token) ? (
        <p role="alert">El enlace no es válido. Pedí a administración una nueva invitación.</p>
      ) : (
        <form onSubmit={submit} aria-busy={busy}>
          <fieldset disabled={busy}>
            <label>
              Contraseña (12 a 128 caracteres)
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                required
              />
            </label>
            <label>
              Repetir contraseña
              <input
                name="confirmation"
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                required
              />
            </label>
            <button type="submit">{busy ? 'Activando…' : 'Activar cuenta'}</button>
          </fieldset>
        </form>
      )}
    </>
  );
}
