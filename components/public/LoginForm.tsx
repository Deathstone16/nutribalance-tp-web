'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {ArrowRight} from 'lucide-react';
import {ExpressApiError,getSession,login} from '@/lib/express-api';
import {PasswordInput} from '@/components/consultorio/AuthShell';

export default function LoginForm(){
  const [busy,setBusy]=useState(false),[checking,setChecking]=useState(true),[error,setError]=useState('');
  const [waitUntil,setWaitUntil]=useState(0);
  const submitting=useRef(false),errorRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{let active=true;getSession().then(()=>{if(active)window.location.replace('/panel')}).catch(e=>{if(active){if(!(e instanceof ExpressApiError&&e.status===401))setError(e.message);setChecking(false)}});return()=>{active=false}},[]);
  useEffect(()=>{if(error)errorRef.current?.focus()},[error]);
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(submitting.current)return;
    if(Date.now()<waitUntil){setError('Esperá un momento antes de volver a ingresar.');return}
    submitting.current=true;setBusy(true);setError('');
    const form=event.currentTarget,fields=new FormData(form);
    try{await login(String(fields.get('email')).trim(),String(fields.get('password')));form.reset();window.location.replace('/panel')}
    catch(e){setError(e instanceof Error?e.message:'No pudimos iniciar sesión.');if(e instanceof ExpressApiError&&e.retryAfter)setWaitUntil(Date.now()+e.retryAfter*1000);submitting.current=false;setBusy(false)}
  }
  if(checking)return <div className="cs-skeleton" role="status" aria-label="Revisando tu acceso"><span/><span/><span/></div>;
  return <form onSubmit={submit} aria-busy={busy}>
    {error?<div ref={errorRef} tabIndex={-1} className="cs-alert" role="alert"><p>{error}</p></div>:null}
    <fieldset disabled={busy}>
      <label className="cs-field" htmlFor="login-email">Correo electrónico<input id="login-email" name="email" type="email" autoComplete="username" spellCheck={false} maxLength={254} required enterKeyHint="next"/></label>
      <label className="cs-field" htmlFor="login-password">Contraseña<PasswordInput id="login-password" name="password" autoComplete="current-password" maxLength={256} required enterKeyHint="done"/></label>
    </fieldset>
    <button className="cs-btn" disabled={busy} type="submit">{busy?'Ingresando…':'Ingresar al consultorio'}<ArrowRight size={18}/></button>
  </form>;
}
