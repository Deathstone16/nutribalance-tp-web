import type { Metadata } from 'next';
import AdminPanel from './panel';
import './styles.css';

export const metadata: Metadata = {
  title: 'Administración | NutriBalance',
  robots: { index: false, follow: false },
};
export default function AdminPage() {
  return <AdminPanel />;
}
