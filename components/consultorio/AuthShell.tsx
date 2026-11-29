'use client';
import {useState,type InputHTMLAttributes,type ReactNode} from 'react';
import Link from 'next/link';
import {ArrowLeft,CalendarCheck,Eye,EyeOff} from 'lucide-react';

/** Marco de las pantallas de acceso del profesional (ingreso, activación). Mismo mundo visual que el panel. */
export function AuthShell({children}:{children:ReactNode}){
  return <div className="cs-auth">
    <header className="cs-auth-top">
      <Link className="cs-brand" href="/"><span className="cs-logo" aria-hidden="true"><CalendarCheck size={18}/></span><span translate="no">NutriBalance</span></Link>
      <Link className="cs-link" href="/"><ArrowLeft size={15} aria-hidden="true" style={{verticalAlign:'-2px',marginRight:6}}/>Volver al sitio</Link>
    </header>
    <main id="contenido" className="cs-auth-main"><section className="cs-auth-card">{children}</section></main>
    <footer className="cs-auth-foot">NutriBalance · Mauricio Pelozo · Solo datos ficticios.</footer>
  </div>;
}

/** Campo de contraseña con botón para mostrarla u ocultarla (Modern Web Guidance: autofill-sign-in-form). */
export function PasswordInput(props:Omit<InputHTMLAttributes<HTMLInputElement>,'type'>){
  const [visible,setVisible]=useState(false);
  return <span className="cs-password">
    <input {...props} type={visible?'text':'password'} spellCheck={false} autoCapitalize="off"/>
    <button type="button" aria-label={visible?'Ocultar contraseña':'Mostrar contraseña'} aria-pressed={visible} onClick={()=>setVisible(value=>!value)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button>
  </span>;
}
