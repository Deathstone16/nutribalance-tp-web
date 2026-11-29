import Link from 'next/link';
import type { Metadata } from 'next';
import ActivationForm from './activation-form';
import '../admin/styles.css';

export const metadata: Metadata = {
  title: 'Activar cuenta | NutriBalance',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};
export default async function ActivationPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const params = await searchParams;
  const token = typeof params.token === 'string' ? params.token : '';
  return (
    <main className="admin-page" id="contenido">
      <section className="admin-login">
        <Link href="/">NutriBalance</Link>
        <h1>Activá tu cuenta</h1>
        <p>
          Elegí una contraseña para tu cuenta profesional. El enlace es personal, tiene un solo uso
          y vence a las 48 horas.
        </p>
        <ActivationForm token={token} />
      </section>
    </main>
  );
}
