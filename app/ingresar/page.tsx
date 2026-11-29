import type {Metadata} from 'next';
import Link from 'next/link';
import LoginForm from '@/components/public/LoginForm';
import {AuthShell} from '@/components/consultorio/AuthShell';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Acceso profesional | NutriBalance',robots:{index:false,follow:false}};
export default function Login(){
  return <AuthShell>
    <h1>Ingresá a tu consultorio</h1>
    <p>Usá tu cuenta autorizada para gestionar pacientes, turnos e historias de consulta.</p>
    <LoginForm/>
    <p className="cs-auth-alt">¿Sos paciente? <Link className="cs-link" href="/solicitar-turno">Solicitá un turno</Link></p>
  </AuthShell>;
}
