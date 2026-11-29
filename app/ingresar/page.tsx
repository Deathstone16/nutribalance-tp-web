import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, CalendarCheck } from 'lucide-react';
import LoginForm from '@/components/public/LoginForm';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Acceso profesional | NutriBalance',
  robots: { index: false, follow: false },
};
/** Acceso con el mismo lenguaje visual que el panel, sin mostrar el panel. */
export default function Login() {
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
        <section className="nb-auth-card" aria-labelledby="login-title">
          <h1 id="login-title">Ingresá a tu consultorio</h1>
          <p>Tu agenda, tus pacientes y sus historias de consulta, en un solo lugar.</p>
          <LoginForm />
          <p className="nb-auth-alt">
            ¿Sos paciente? <Link href="/solicitar-turno">Solicitá un turno</Link>
          </p>
        </section>
      </main>
    </div>
  );
}
