'use client';
import {useCallback,useEffect,useId,useMemo,useRef,useState,type FormEvent,type ReactNode} from 'react';
import {AlertTriangle,ArrowLeft,ArrowUpRight,CalendarCheck,CalendarDays,CalendarRange,Check,ChevronLeft,ChevronRight,Clock,Copy,FileText,Inbox,LogOut,Mail,Menu,Pencil,Phone,Plus,RefreshCw,Search,Settings,Users,X} from 'lucide-react';
import Link from 'next/link';
import * as api from '@/lib/express-api';
import Avatar from '@/components/ui/PatientAvatar';

type Screen='Resumen'|'Pacientes'|'Agenda'|'Ficha'|'Configuración';
type ModalState={kind:'patient';patient?:api.Patient;appointment?:api.Appointment}|{kind:'consultation';appointment?:api.Appointment}|{kind:'confirm';appointment:api.Appointment;patient?:api.Patient}|{kind:'cancel';appointment:api.Appointment}|null;
type Summary={patients:api.Page<api.Patient>;today:api.Page<api.Appointment>;pending:api.Page<api.Appointment>};
const statusLabels:Record<api.AppointmentStatus,string>={pending:'Pendiente',confirmed:'Confirmado',attended:'Atendido',cancelled:'Cancelado'};
const emptyPage=<T,>():api.Page<T>=>({data:[],meta:{page:1,pageSize:20,total:0,totalPages:0}});
const message=(e:unknown)=>e instanceof Error?e.message:'No pudimos completar la acción.';
const HOUR=64;
const clock=(iso:string)=>{const [h,m]=api.localTime(iso).split(':').map(Number);return h*60+m};
const nowMinutes=()=>{const [h,m]=new Intl.DateTimeFormat('es-AR',{timeZone:'America/Argentina/Buenos_Aires',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date()).split(':').map(Number);return h*60+m};
const weekday=(date:string)=>new Intl.DateTimeFormat('es-AR',{weekday:'long',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
const longDay=(date:string)=>{const text=weekday(date)+', '+api.dateText(date);return text[0].toUpperCase()+text.slice(1)};
const appointmentDay=(appointment:api.Appointment)=>api.localDate(new Date(appointment.startsAt));

export default function ExpressDashboard(){
  const today=api.localDate();
  const [session,setSession]=useState<api.Session|null>(null),[checking,setChecking]=useState(true),[accessError,setAccessError]=useState('');
  const [screen,setScreen]=useState<Screen>('Resumen'),[mobile,setMobile]=useState(false),[version,setVersion]=useState(0);
  const [day,setDay]=useState(today),[selectedId,setSelectedId]=useState<string|null>(null),[minuteNow,setMinuteNow]=useState(nowMinutes);
  const [summary,setSummary]=useState<Summary|null>(null),[patients,setPatients]=useState(apiEmptyPatients),[appointments,setAppointments]=useState(()=>emptyPage<api.Appointment>());
  const [search,setSearch]=useState(''),[patientPage,setPatientPage]=useState(1),[appointmentPage,setAppointmentPage]=useState(1),[status,setStatus]=useState('');
  const [from,setFrom]=useState(today),[to,setTo]=useState(api.addDays(today,6));
  const [patient,setPatient]=useState<api.Patient|null>(null),[history,setHistory]=useState(()=>emptyPage<api.Consultation>()),[historyPage,setHistoryPage]=useState(1);
  const [loading,setLoading]=useState(false),[loadError,setLoadError]=useState(''),[modal,setModal]=useState<ModalState>(null);
  const [saving,setSaving]=useState(false),[formError,setFormError]=useState<unknown>(null),[toast,setToast]=useState('');
  const busy=useRef(false),requestSequence=useRef(0),detailSequence=useRef(0);
  const sideRef=useRef<HTMLElement>(null),mainRef=useRef<HTMLDivElement>(null),menuRef=useRef<HTMLButtonElement>(null);
  const refresh=()=>setVersion(value=>value+1);

  const checkSession=useCallback(async()=>{
    setChecking(true);setAccessError('');
    try{const value=await api.getSession();if(value.user.role!=='professional')throw new Error('Esta cuenta no tiene acceso al consultorio.');setSession(value)}
    catch(e){if(e instanceof api.ExpressApiError&&e.status===401)window.location.replace('/ingresar');else setAccessError(message(e))}
    finally{setChecking(false)}
  },[]);
  useEffect(()=>{void checkSession()},[checkSession]);
  useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>setToast(''),5000);return()=>clearTimeout(timer)},[toast]);
  useEffect(()=>{setFormError(null)},[modal]);
  useEffect(()=>{const timer=setInterval(()=>setMinuteNow(nowMinutes()),60000);return()=>clearInterval(timer)},[]);

  useEffect(()=>{
    if(!session)return;
    const sequence=++requestSequence.current,controller=new AbortController();
    setLoading(true);setLoadError('');
    const run=async()=>{
      try{
        if(screen==='Resumen'){
          const [people,dayList,pending]=await Promise.all([api.listPatients('',1,controller.signal),api.listAppointments(day,day,1,'',controller.signal),api.listAppointments(today,api.addDays(today,30),1,'pending',controller.signal)]);
          if(sequence===requestSequence.current)setSummary({patients:people,today:dayList,pending});
        }else if(screen==='Pacientes'){
          const result=await api.listPatients(search,patientPage,controller.signal);if(sequence===requestSequence.current)setPatients(result);
        }else if(screen==='Agenda'){
          if(!from||!to||from>to||to>api.addDays(from,30))throw new Error('Elegí un período de hasta 31 días, con la fecha final después de la inicial.');
          const result=await api.listAppointments(from,to,appointmentPage,status,controller.signal);if(sequence===requestSequence.current)setAppointments(result);
        }else if(screen==='Ficha'&&patient){
          const result=await api.listConsultations(patient.id,historyPage);if(sequence===requestSequence.current)setHistory(result);
        }
      }catch(e){if(sequence===requestSequence.current&&!controller.signal.aborted)setLoadError(message(e))}
      finally{if(sequence===requestSequence.current&&!controller.signal.aborted)setLoading(false)}
    };
    const timer=setTimeout(()=>void run(),screen==='Pacientes'?250:0);
    return()=>{controller.abort();clearTimeout(timer)};
  },[session,screen,day,search,patientPage,from,to,appointmentPage,status,patient?.id,historyPage,version,today]);

  const dayAppointments=useMemo(()=>[...(summary?.today.data??[])].sort((a,b)=>a.startsAt.localeCompare(b.startsAt)),[summary]);
  const defaultSelected=useMemo(()=>{
    const active=dayAppointments.filter(item=>item.status!=='cancelled');
    if(day!==today)return active[0]??dayAppointments[0];
    return active.find(item=>clock(item.endsAt)>minuteNow)??active[active.length-1]??dayAppointments[0];
  },[dayAppointments,day,today,minuteNow]);
  const selected=dayAppointments.find(item=>item.id===selectedId)??defaultSelected;

  function navigate(next:Screen){detailSequence.current++;setScreen(next);setMobile(false);setLoadError('')}
  function goToDay(next:string){setDay(next);setSelectedId(null)}
  function openAgenda(start:string,end:string,state=''){setFrom(start);setTo(end);setStatus(state);setAppointmentPage(1);navigate('Agenda')}
  async function openPatient(patientId:string){
    const sequence=++detailSequence.current;setScreen('Ficha');setMobile(false);setPatient(null);setHistory(emptyPage());setHistoryPage(1);setLoadError('');setLoading(true);
    try{const result=await api.getPatient(patientId);if(sequence===detailSequence.current){setPatient(result);refresh()}}
    catch(e){if(sequence===detailSequence.current){setLoadError(message(e));setLoading(false)}}
  }
  function openModal(value:ModalState){setFormError(null);setModal(value)}
  async function save(action:()=>Promise<void>,success:string){
    if(busy.current)return;busy.current=true;setSaving(true);setFormError(null);
    try{await action();setModal(null);setToast(success);refresh();return true}
    catch(e){setFormError(e);return false}finally{busy.current=false;setSaving(false)}
  }
  async function signOut(){
    if(busy.current)return;busy.current=true;setSaving(true);setLoadError('');
    try{await api.logout();setSession(null);setPatient(null);setSummary(null);setPatients(apiEmptyPatients());setAppointments(emptyPage());setHistory(emptyPage());window.location.replace('/ingresar')}
    catch(e){if(e instanceof api.ExpressApiError&&e.status===401)window.location.replace('/ingresar');else setLoadError(message(e));busy.current=false;setSaving(false)}
  }
  async function savePatient(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(modal?.kind!=='patient')return;
    const fields=new FormData(event.currentTarget),text=(name:string)=>String(fields.get(name)||'').trim(),optional=(name:string)=>text(name)||null;
    const input:api.PatientInput={firstName:text('firstName'),lastName:text('lastName'),phone:text('phone'),documentNumber:optional('documentNumber'),birthDate:optional('birthDate'),email:optional('email'),background:optional('background'),allergies:optional('allergies'),medication:optional('medication')};
    const current=modal.patient,appointment=modal.appointment;let savedPatient:api.Patient|undefined;
    const ok=await save(async()=>{const saved=current?await api.editPatient(current.id,input):await api.createPatient(input);savedPatient=saved;detailSequence.current++;setPatient(saved);setHistoryPage(1);setHistory(emptyPage());setScreen('Ficha')},current?'Ficha actualizada':'Paciente registrado');
    if(ok&&appointment&&savedPatient)openModal({kind:'confirm',appointment,patient:savedPatient});
  }
  async function saveConsultation(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(!patient||modal?.kind!=='consultation')return;
    const fields=new FormData(event.currentTarget),text=(name:string)=>String(fields.get(name)||'').trim(),optional=(name:string)=>text(name)||null,numeric=(name:string)=>text(name)?Number(text(name)):null;
    const input:api.ConsultationInput={date:text('date'),reason:text('reason'),instructions:text('instructions'),objective:optional('objective'),observations:optional('observations'),weightKg:numeric('weightKg'),heightCm:numeric('heightCm'),waistCm:numeric('waistCm'),appointmentId:modal.appointment?.id??null};
    await save(async()=>{await api.createConsultation(patient.id,input);setHistoryPage(1)},'Consulta guardada en el historial');
  }
  async function registerFromAppointment(appointment:api.Appointment){
    if(!appointment.patientId)return;
    try{const selectedPatient=await api.getPatient(appointment.patientId);detailSequence.current++;setPatient(selectedPatient);setHistoryPage(1);setHistory(emptyPage());setScreen('Ficha');openModal({kind:'consultation',appointment})}
    catch(e){setLoadError(message(e))}
  }
  async function copyBookingLink(){
    try{await navigator.clipboard.writeText(window.location.origin+'/solicitar-turno');setToast('Enlace copiado')}
    catch{setToast('No pudimos copiar el enlace. Abrilo y copialo desde la barra del navegador.')}
  }
  function setRange(days:number){setFrom(today);setTo(api.addDays(today,days));setAppointmentPage(1)}

  useEffect(()=>{
    if(!mobile)return;
    const main=mainRef.current,menu=menuRef.current;
    if(main)main.inert=true;
    sideRef.current?.querySelector<HTMLElement>('.cs-nav-item.current, .cs-nav-item')?.focus();
    const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape')setMobile(false)};
    document.addEventListener('keydown',onKey);
    return()=>{if(main)main.inert=false;document.removeEventListener('keydown',onKey);menu?.focus()};
  },[mobile]);

  if(checking)return <div className="cs-connection" role="status"><span className="cs-logo" aria-hidden="true"><CalendarCheck size={22}/></span><h1>Cargando tu consultorio</h1><p>Preparando tu espacio de trabajo…</p></div>;
  if(accessError)return <div className="cs-connection" role="alert"><h1>No pudimos abrir el consultorio</h1><p>{accessError}</p><button className="cs-btn" onClick={()=>void checkSession()}>Volver a intentar</button><a className="cs-link" href="/ingresar">Volver al acceso</a></div>;
  if(!session)return <div className="cs-connection" role="status"><p>Abriendo el acceso profesional…</p></div>;

  const pendingTotal=summary?.pending.meta.total??0;
  let pendingToday=0;for(const item of dayAppointments)if(item.status==='pending')pendingToday++;
  const nav=[{screen:'Resumen' as const,label:'Hoy',icon:CalendarCheck},{screen:'Agenda' as const,label:'Agenda',icon:CalendarRange},{screen:'Pacientes' as const,label:'Pacientes',icon:Users},{screen:'Configuración' as const,label:'Configuración',icon:Settings}];
  const empty=(text:string,action?:ReactNode)=><div className="cs-empty"><FileText size={24} aria-hidden="true"/><p>{text}</p>{action}</div>;
  const actionsFor=(appointment:api.Appointment,size:'row'|'panel')=>{
    const future=appointmentDay(appointment)>today;
    return <>
      {appointment.status==='pending'?<button className="cs-btn" onClick={()=>openModal({kind:'confirm',appointment})}><Check size={16}/>Confirmar</button>:null}
      {appointment.status==='confirmed'&&appointment.patientId?<button className="cs-btn" disabled={future} title={future?'Disponible a partir del día del turno':undefined} onClick={()=>void registerFromAppointment(appointment)}><Plus size={16}/>Registrar consulta</button>:null}
      {appointment.patientId?<button className="cs-btn ghost" onClick={()=>void openPatient(appointment.patientId!)}>Abrir ficha<ArrowUpRight size={16}/></button>:null}
      {appointment.status==='pending'||appointment.status==='confirmed'?<button className={size==='panel'?'cs-btn danger cs-push':'cs-btn danger'} onClick={()=>openModal({kind:'cancel',appointment})}>Cancelar turno</button>:null}
    </>;
  };
  const preset=from!==today?'':to===today?'0':to===api.addDays(today,6)?'6':to===api.addDays(today,30)?'30':'';
  const title=screen==='Ficha'?'Ficha del paciente':screen==='Configuración'?'Configuración':screen==='Resumen'?'Hoy':screen;

  return <div className="cs"><a className="cs-skip" href="#panel-contenido">Saltar al contenido principal</a>
    <aside ref={sideRef} id="consultorio-navigation" className={mobile?'cs-side open':'cs-side'} aria-label="Navegación del consultorio">
      <button className="cs-brand" onClick={()=>{goToDay(today);navigate('Resumen')}}><span className="cs-logo" aria-hidden="true"><CalendarCheck size={18}/></span><span translate="no">NutriBalance</span></button>
      <button className="cs-create" onClick={()=>{setMobile(false);openModal({kind:'patient'})}}><Plus size={20}/>Nuevo paciente</button>
      <nav aria-label="Consultorio" className="cs-nav">{nav.map(({screen:target,label,icon:Icon})=>{const current=screen===target||screen==='Ficha'&&target==='Pacientes';return <button key={target} className={current?'cs-nav-item current':'cs-nav-item'} aria-current={current?'page':undefined} onClick={()=>{if(target==='Resumen')goToDay(today);navigate(target)}}><Icon size={19}/><span>{label}</span>{target==='Agenda'&&pendingTotal>0?<span className="cs-count" aria-label={pendingTotal+' solicitudes pendientes'}>{pendingTotal}</span>:null}</button>})}</nav>
      <div className="cs-side-foot"><div className="cs-profile"><Avatar name="Mauricio Pelozo"/><div><strong>Mauricio Pelozo</strong><small>Nutricionista</small></div></div><button className="cs-nav-item" disabled={saving} onClick={()=>void signOut()}><LogOut size={18}/><span>Cerrar sesión</span></button></div>
    </aside>
    {mobile?<button className="cs-scrim" aria-label="Cerrar menú" tabIndex={-1} onClick={()=>setMobile(false)}/>:null}
    <div className="cs-main" ref={mainRef}>
      <header className="cs-top">
        <button ref={menuRef} className="cs-icon cs-menu" aria-label="Abrir menú" aria-expanded={mobile} aria-controls="consultorio-navigation" onClick={()=>setMobile(true)}><Menu size={20}/></button>
        {screen==='Resumen'?<div className="cs-daynav">
          <button className="cs-btn outline" disabled={day===today} onClick={()=>goToDay(today)}>Hoy</button>
          <button className="cs-icon" aria-label="Día anterior" onClick={()=>goToDay(api.addDays(day,-1))}><ChevronLeft size={20}/></button>
          <button className="cs-icon" aria-label="Día siguiente" onClick={()=>goToDay(api.addDays(day,1))}><ChevronRight size={20}/></button>
          <h1>{longDay(day)}</h1>
        </div>:<h1>{title}</h1>}
        <div className="cs-top-actions">
          {screen==='Agenda'?<a className="cs-btn outline" href="/solicitar-turno">Solicitar un turno<ArrowUpRight size={16}/></a>:null}
          <button className="cs-icon" aria-label="Actualizar datos" title="Actualizar" disabled={saving||loading} onClick={refresh}><RefreshCw size={18} className={loading?'cs-spin':undefined}/></button>
        </div>
      </header>
      <main id="panel-contenido" className="cs-content" aria-busy={loading}>
        {loadError?<div className="cs-alert" role="alert"><p>{loadError}</p><div className="cs-alert-actions"><button className="cs-btn outline" onClick={refresh}>Volver a intentar</button><a className="cs-link" href="/ingresar" target="_blank" rel="noopener noreferrer">Volver a ingresar</a></div></div>:null}

        {screen==='Resumen'?<div className="cs-today">
          <section className="cs-cal" aria-label={'Turnos del '+longDay(day)}>
            <div className="cs-cal-head">
              <p className="cs-cal-meta">{loading&&!summary?'Cargando turnos…':dayAppointments.length===0?'Sin turnos':dayAppointments.length===1?'1 turno':dayAppointments.length+' turnos'}{pendingToday>0?<> · {pendingToday} por confirmar</>:null}</p>
              <ul className="cs-legend" aria-label="Estados">{(Object.keys(statusLabels) as api.AppointmentStatus[]).map(key=><li key={key}><i className={'cs-dot '+key}/>{statusLabels[key]}</li>)}</ul>
            </div>
            {summary||!loading?<DayGrid appointments={dayAppointments} selectedId={selected?.id} onSelect={setSelectedId} nowLine={day===today?minuteNow:null}/>:<div className="cs-grid-skeleton" aria-hidden="true">{Array.from({length:6},(_,i)=><span key={i}/>)}</div>}
          </section>
          <aside className="cs-detail" aria-label="Detalle del turno">
            {loading&&!summary?<div className="cs-skeleton" aria-hidden="true"><span/><span/><span/></div>:selected?<AppointmentDetail appointment={selected} isNext={day===today&&selected.id===defaultSelected?.id&&clock(selected.startsAt)>=minuteNow}>{actionsFor(selected,'panel')}</AppointmentDetail>:<div className="cs-panel">{empty(day===today?'No hay turnos para hoy.':'No hay turnos para este día.',<a className="cs-btn outline" href="/solicitar-turno">Solicitar un turno<ArrowUpRight size={16}/></a>)}</div>}
            {summary?<>
              <button className={pendingTotal>0?'cs-requests':'cs-requests calm'} onClick={()=>openAgenda(today,api.addDays(today,30),'pending')}><Inbox size={20}/><span><strong>{pendingTotal===0?'Sin solicitudes pendientes':pendingTotal===1?'1 solicitud pendiente':pendingTotal+' solicitudes pendientes'}</strong><small>En los próximos 31 días</small></span><ChevronRight size={18}/></button>
              <div className="cs-recent"><div className="cs-recent-head"><h2>Pacientes a mano</h2><button className="cs-link" onClick={()=>navigate('Pacientes')}>Ver todos ({summary.patients.meta.total})</button></div>
                {summary.patients.data.length?<ul>{summary.patients.data.slice(0,4).map(value=><li key={value.id}><button onClick={()=>void openPatient(value.id)}><Avatar name={api.fullName(value)}/><span><strong>{api.fullName(value)}</strong><small>{value.phone}</small></span><ChevronRight size={16}/></button></li>)}</ul>:<p className="cs-muted">Registrá la primera ficha para comenzar el seguimiento.</p>}
              </div>
            </>:null}
          </aside>
        </div>:null}

        {screen==='Agenda'?<section className="cs-panel cs-agenda-panel" aria-labelledby="agenda-heading">
          <h2 id="agenda-heading" className="cs-sr">Turnos del período</h2>
          <div className="cs-agenda-bar">
            <div className="cs-segmented" role="group" aria-label="Período rápido">
              {([['0','Hoy'],['6','7 días'],['30','30 días']] as const).map(([days,label])=><button key={days} type="button" aria-pressed={preset===days} onClick={()=>setRange(Number(days))}>{label}</button>)}
            </div>
            <div className="cs-range">
              <label className="cs-field">Desde<input type="date" value={from} onChange={event=>{const start=event.target.value;setFrom(start);if(to<start||to>api.addDays(start,30))setTo(api.addDays(start,6));setAppointmentPage(1)}} required/></label>
              <label className="cs-field">Hasta<input type="date" value={to} min={from} max={api.addDays(from,30)} onChange={event=>{setTo(event.target.value);setAppointmentPage(1)}} required/></label>
            </div>
            <span className="cs-total">{loading?'Cargando…':appointments.meta.total===1?'1 turno':appointments.meta.total+' turnos'}</span>
          </div>
          <div className="cs-filters" role="group" aria-label="Filtrar por estado">
            <button type="button" className="cs-filter" aria-pressed={status===''} onClick={()=>{setStatus('');setAppointmentPage(1)}}>Todos</button>
            {(Object.keys(statusLabels) as api.AppointmentStatus[]).map(key=><button key={key} type="button" className="cs-filter" aria-pressed={status===key} onClick={()=>{setStatus(key);setAppointmentPage(1)}}><i className={'cs-dot '+key}/>{statusLabels[key]}</button>)}
          </div>
          {loading?<RowsSkeleton/>:loadError?null:<>{appointments.data.length?<AgendaList appointments={appointments.data} today={today} actions={a=>actionsFor(a,'row')}/>:empty(status?'No hay turnos con ese estado en este período.':'No hay turnos en este período.',status?<button className="cs-btn outline" onClick={()=>{setStatus('');setAppointmentPage(1)}}>Ver todos los estados</button>:undefined)}<Pagination meta={appointments.meta} onChange={setAppointmentPage}/></>}
        </section>:null}

        {screen==='Pacientes'?<section className="cs-panel cs-patients">
          <div className="cs-toolbar"><label className="cs-search"><Search size={18} aria-hidden="true"/><input type="search" aria-label="Buscar pacientes" placeholder="Buscar por nombre, apellido o DNI…" value={search} onChange={event=>{setSearch(event.target.value);setPatientPage(1)}}/></label><span className="cs-total">{loading?'Buscando…':patients.meta.total===1?'1 paciente':patients.meta.total+' pacientes'}</span><button className="cs-btn" onClick={()=>openModal({kind:'patient'})}><Plus size={16}/>Nuevo paciente</button></div>
          {loading?<RowsSkeleton/>:loadError?null:<>{patients.data.length?<div className="cs-table-wrap" role="region" aria-labelledby="pacientes-caption" tabIndex={0}><table className="cs-table"><caption id="pacientes-caption" className="cs-sr">Pacientes registrados</caption><thead><tr><th scope="col">Paciente</th><th scope="col">DNI</th><th scope="col">Teléfono</th><th scope="col">Correo</th><th scope="col"><span className="cs-sr">Ficha</span></th></tr></thead><tbody>{patients.data.map(value=><tr key={value.id}><th scope="row"><span className="cs-person"><Avatar name={api.fullName(value)}/><strong>{api.fullName(value)}</strong></span></th><td data-label="DNI" className="cs-num">{value.documentNumber||<span className="cs-muted">Sin registrar</span>}</td><td data-label="Teléfono" className="cs-num">{value.phone}</td><td data-label="Correo">{value.email||<span className="cs-muted">Sin registrar</span>}</td><td className="cs-end"><button className="cs-btn ghost" onClick={()=>void openPatient(value.id)}>Abrir ficha<ArrowUpRight size={16}/></button></td></tr>)}</tbody></table></div>:empty(search?'No encontramos pacientes con esa búsqueda.':'Todavía no hay pacientes registrados.',search?<button className="cs-btn outline" onClick={()=>{setSearch('');setPatientPage(1)}}>Limpiar búsqueda</button>:<button className="cs-btn" onClick={()=>openModal({kind:'patient'})}><Plus size={16}/>Registrar el primer paciente</button>)}<Pagination meta={patients.meta} onChange={setPatientPage}/></>}
        </section>:null}

        {screen==='Ficha'?(patient?<PatientRecord patient={patient} history={history} loading={loading} loadError={!!loadError} today={today} onBack={()=>navigate('Pacientes')} onEdit={()=>openModal({kind:'patient',patient})} onConsult={()=>openModal({kind:'consultation'})} onPage={setHistoryPage}/>:loading?<div className="cs-panel"><RowsSkeleton/></div>:null):null}

        {screen==='Configuración'?<div className="cs-settings">
          <section className="cs-panel" aria-labelledby="perfil-heading"><h2 id="perfil-heading">Perfil</h2>
            <div className="cs-profile-big"><Avatar name="Mauricio Pelozo" size="large"/><div><strong>Mauricio Pelozo</strong><small>Nutricionista · NutriBalance</small></div></div>
          </section>
          <section className="cs-panel" aria-labelledby="cuenta-heading"><h2 id="cuenta-heading">Cuenta</h2>
            <dl className="cs-rows"><div><dt>Correo de acceso</dt><dd>{session.user.email}</dd></div><div><dt>Sesión</dt><dd><button className="cs-btn outline" disabled={saving} onClick={()=>void signOut()}><LogOut size={16}/>Cerrar sesión</button></dd></div></dl>
          </section>
          <section className="cs-panel" aria-labelledby="turnos-heading"><h2 id="turnos-heading">Turnos en línea</h2>
            <p className="cs-muted">Tus pacientes piden turno desde la página pública. Cada pedido llega a tu agenda como pendiente hasta que lo confirmes.</p>
            <dl className="cs-rows"><div><dt>Enlace para pedir turno</dt><dd><code className="cs-code">/solicitar-turno</code><span className="cs-row-buttons"><button className="cs-btn outline" onClick={()=>void copyBookingLink()}><Copy size={16}/>Copiar enlace</button><a className="cs-btn ghost" href="/solicitar-turno" target="_blank" rel="noopener noreferrer">Abrir<ArrowUpRight size={16}/></a></span></dd></div><div><dt>Página pública</dt><dd><Link className="cs-btn ghost" href="/">Ver página pública<ArrowUpRight size={16}/></Link></dd></div></dl>
          </section>
        </div>:null}
        <footer className="cs-foot"><span>NutriBalance · Mauricio Pelozo</span><span>Solo datos ficticios.</span></footer>
      </main>
    </div>
    {modal?<Dialog title={modal.kind==='patient'?(modal.patient?'Editar paciente':'Nuevo paciente'):modal.kind==='consultation'?'Registrar consulta':modal.kind==='confirm'?'Confirmar turno':'Cancelar turno'} busy={saving} onClose={()=>setModal(null)}>
      {modal.kind==='patient'?<form onSubmit={savePatient}><fieldset disabled={saving}><legend className="cs-legend-title">Datos personales</legend><div className="cs-form-grid"><Field label="Nombre *" name="firstName" value={modal.patient?.firstName} maxLength={80} required autoComplete="off" error={formError}/><Field label="Apellido *" name="lastName" value={modal.patient?.lastName} maxLength={80} required autoComplete="off" error={formError}/><Field label="Teléfono *" name="phone" type="tel" value={modal.patient?.phone} minLength={6} maxLength={30} required autoComplete="off" error={formError}/><Field label="DNI" name="documentNumber" value={modal.patient?.documentNumber} pattern="[0-9]{7,9}" maxLength={9} inputMode="numeric" hint="7 a 9 números, sin puntos." error={formError}/><Field label="Fecha de nacimiento" name="birthDate" type="date" max={today} value={modal.patient?.birthDate} error={formError}/><Field label="Correo" name="email" type="email" maxLength={254} value={modal.patient?.email} autoComplete="off" spellCheck={false} error={formError}/></div></fieldset><fieldset disabled={saving}><legend className="cs-legend-title">Historia clínica</legend><TextField label="Antecedentes" name="background" value={modal.patient?.background} maxLength={4000} error={formError}/><TextField label="Alergias" name="allergies" value={modal.patient?.allergies} maxLength={2000} error={formError}/><TextField label="Medicación" name="medication" value={modal.patient?.medication} maxLength={2000} error={formError}/></fieldset><FormError error={formError}/><FormActions busy={saving} label="Guardar ficha" onCancel={()=>setModal(null)}/></form>:null}
      {modal.kind==='consultation'&&patient?<form onSubmit={saveConsultation}><div className="cs-person cs-dialog-person"><Avatar name={api.fullName(patient)}/><strong>{api.fullName(patient)}</strong></div>{modal.appointment?<p className="cs-notice">Turno del {api.dateText(appointmentDay(modal.appointment))} a las {api.localTime(modal.appointment.startsAt)}. Al guardar, queda marcado como atendido.</p>:null}<fieldset disabled={saving}><legend className="cs-legend-title">Mediciones</legend><div className="cs-form-grid cs-form-grid-4"><Field label="Fecha de consulta *" name="date" type="date" value={modal.appointment?appointmentDay(modal.appointment):today} max={today} required error={formError}/><Field label="Peso (kg)" name="weightKg" type="number" min="0.01" max="500" step="0.01" inputMode="decimal" error={formError}/><Field label="Talla (cm)" name="heightCm" type="number" min="0.01" max="250" step="0.01" inputMode="decimal" error={formError}/><Field label="Cintura (cm)" name="waistCm" type="number" min="0.01" max="300" step="0.01" inputMode="decimal" error={formError}/></div></fieldset><fieldset disabled={saving}><legend className="cs-legend-title">Consulta</legend><TextField label="Motivo de consulta *" name="reason" maxLength={500} required error={formError}/><TextField label="Observaciones" name="observations" maxLength={4000} error={formError}/><TextField label="Objetivos" name="objective" maxLength={1000} error={formError}/><TextField label="Indicaciones *" name="instructions" maxLength={4000} required error={formError}/></fieldset><FormError error={formError}/><FormActions busy={saving} label="Guardar consulta" onCancel={()=>setModal(null)}/></form>:null}
      {modal.kind==='confirm'?<ConfirmAppointment appointment={modal.appointment} initialPatient={modal.patient} busy={saving} error={formError} onConfirm={patientId=>void save(async()=>{await api.changeAppointment(modal.appointment.id,'confirmed',patientId)},'Turno confirmado')} onNewPatient={()=>openModal({kind:'patient',appointment:modal.appointment})} onCancel={()=>setModal(null)}/>:null}
      {modal.kind==='cancel'?<><p>Vas a cancelar el turno de <strong>{modal.appointment.contactName}</strong> del {api.dateText(appointmentDay(modal.appointment))} a las {api.localTime(modal.appointment.startsAt)}.</p><p className="cs-muted">El horario vuelve a quedar disponible. Para reprogramar, solicitá un nuevo turno después de cancelar.</p><FormError error={formError}/><div className="cs-dialog-actions"><button className="cs-btn outline" data-autofocus disabled={saving} onClick={()=>setModal(null)}>Conservar turno</button><button className="cs-btn danger-solid" disabled={saving} onClick={()=>void save(async()=>{await api.changeAppointment(modal.appointment.id,'cancelled')},'Turno cancelado')}>{saving?'Cancelando…':'Confirmar cancelación'}</button></div></>:null}
    </Dialog>:null}
    {toast?<div className="cs-toast" role="status"><Check size={18}/>{toast}</div>:null}
  </div>;
}

function apiEmptyPatients(){return emptyPage<api.Patient>()}
function StatusChip({status}:{status:api.AppointmentStatus}){return <span className={'cs-chip '+status}><i className={'cs-dot '+status}/>{statusLabels[status]}</span>}
function ageOn(birth:string,today:string){const [y,m,d]=birth.split('-').map(Number),[ty,tm,td]=today.split('-').map(Number);return ty-y-(tm<m||tm===m&&td<d?1:0)}
const shortDate=(date:string)=>new Intl.DateTimeFormat('es-AR',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z')).replace('.','');
const kg=(value:number)=>new Intl.NumberFormat('es-AR',{maximumFractionDigits:2}).format(value);

function DayGrid({appointments,selectedId,onSelect,nowLine}:{appointments:api.Appointment[];selectedId?:string;onSelect:(id:string)=>void;nowLine:number|null}){
  let first=8,last=20;for(const a of appointments){first=Math.min(first,Math.floor(clock(a.startsAt)/60));last=Math.max(last,Math.ceil(clock(a.endsAt)/60))}
  const hours=Array.from({length:last-first},(_,i)=>first+i);
  const lanes=useMemo(()=>{
    const result=new Map<string,{lane:number;of:number}>();let cluster:api.Appointment[]=[],clusterEnd=-1,laneEnds:number[]=[];
    const flush=()=>{const of=laneEnds.length;cluster.forEach(a=>{const entry=result.get(a.id)!;entry.of=of});cluster=[];laneEnds=[]};
    for(const a of appointments){const s=clock(a.startsAt),e=Math.max(clock(a.endsAt),s+15);if(s>=clusterEnd)flush();let lane=laneEnds.findIndex(end=>end<=s);if(lane<0){lane=laneEnds.length;laneEnds.push(e)}else laneEnds[lane]=e;result.set(a.id,{lane,of:1});cluster.push(a);clusterEnd=Math.max(clusterEnd,e)}
    flush();return result;
  },[appointments]);
  const showNow=nowLine!==null&&nowLine>=first*60&&nowLine<=last*60;
  return <div className="cs-grid" style={{height:hours.length*HOUR}}>
    <ol className="cs-hours" aria-hidden="true">{hours.map(h=><li key={h} style={{height:HOUR}}><span>{String(h).padStart(2,'0')}:00</span></li>)}</ol>
    <div className="cs-track">
      {hours.map(h=><div key={h} className="cs-slot" style={{top:(h-first)*HOUR,height:HOUR}}/>)}
      {appointments.length===0?<p className="cs-grid-empty">Día libre. Los turnos confirmados y las solicitudes van a aparecer en esta grilla.</p>:null}
      <ol className="cs-events">{appointments.map(a=>{const s=clock(a.startsAt),e=Math.max(clock(a.endsAt),s+15),pos=lanes.get(a.id)??{lane:0,of:1},height=Math.max((e-s)/60*HOUR-3,26),short=height<38;
        return <li key={a.id} style={{top:(s-first*60)/60*HOUR+1,height,left:`calc(${pos.lane/pos.of*100}% + 4px)`,width:`calc(${100/pos.of}% - 8px)`}}>
          <button className={'cs-event '+a.status+(a.id===selectedId?' selected':'')+(short?' short':'')} aria-pressed={a.id===selectedId} aria-label={`${a.contactName}, ${api.localTime(a.startsAt)} a ${api.localTime(a.endsAt)}, ${statusLabels[a.status]}`} onClick={()=>onSelect(a.id)}>
            <strong>{a.contactName}</strong><span className="cs-num">{api.localTime(a.startsAt)} – {api.localTime(a.endsAt)}</span>{height>=60?<span className="cs-event-status">{statusLabels[a.status]}</span>:null}
          </button></li>})}</ol>
      {showNow?<div className="cs-now" style={{top:(nowLine-first*60)/60*HOUR}} aria-hidden="true"/>:null}
    </div>
  </div>;
}

function AppointmentDetail({appointment,isNext,children}:{appointment:api.Appointment;isNext:boolean;children:ReactNode}){
  return <article className="cs-panel cs-appt" aria-live="polite">
    <p className="cs-appt-when">{isNext?'Próximo turno':'Turno seleccionado'}</p>
    <h2>{appointment.contactName}</h2>
    <p className="cs-appt-time cs-num"><Clock size={18} aria-hidden="true"/>{api.localTime(appointment.startsAt)} – {api.localTime(appointment.endsAt)}</p>
    <StatusChip status={appointment.status}/>
    <ul className="cs-appt-contact"><li><Phone size={16} aria-hidden="true"/><a href={'tel:'+appointment.contactPhone.replace(/[^\d+]/g,'')}>{appointment.contactPhone}</a></li>{appointment.contactEmail?<li><Mail size={16} aria-hidden="true"/><a href={'mailto:'+appointment.contactEmail}>{appointment.contactEmail}</a></li>:null}{appointment.patientId?null:<li><CalendarDays size={16} aria-hidden="true"/>Solicitud web, sin ficha asociada</li>}</ul>
    <div className="cs-appt-actions">{children}</div>
  </article>;
}

function AgendaList({appointments,today,actions}:{appointments:api.Appointment[];today:string;actions:(a:api.Appointment)=>ReactNode}){
  const groups=new Map<string,api.Appointment[]>();for(const a of appointments){const key=appointmentDay(a),list=groups.get(key);if(list)list.push(a);else groups.set(key,[a])}
  return <div className="cs-agenda">{[...groups].map(([date,list])=><section key={date} className="cs-agenda-day" aria-labelledby={'dia-'+date}><h3 id={'dia-'+date}><span className={date===today?'cs-daynum today':'cs-daynum'}>{Number(date.slice(8))}</span><span>{longDay(date)}{date===today?' · Hoy':''}</span></h3>
    <ul>{list.map(a=><li key={a.id} className={'cs-row '+a.status}><span className="cs-row-time cs-num">{api.localTime(a.startsAt)}<small>{api.localTime(a.endsAt)}</small></span><span className="cs-row-who"><strong>{a.contactName}</strong><small><span className="cs-num">{a.contactPhone}</span>{a.contactEmail?' · '+a.contactEmail:''}</small></span><StatusChip status={a.status}/><span className="cs-row-actions">{actions(a)}</span></li>)}</ul></section>)}</div>;
}

function PatientRecord({patient,history,loading,loadError,today,onBack,onEdit,onConsult,onPage}:{patient:api.Patient;history:api.Page<api.Consultation>;loading:boolean;loadError:boolean;today:string;onBack:()=>void;onEdit:()=>void;onConsult:()=>void;onPage:(page:number)=>void}){
  const visits=useMemo(()=>history.data.slice().sort((a,b)=>b.date.localeCompare(a.date)),[history.data]);
  const weighed=visits.filter(visit=>visit.weightKg!==null),latest=weighed[0],previous=weighed[1];
  const delta=latest&&previous?latest.weightKg!-previous.weightKg!:null;
  return <div className="cs-record">
    <button className="cs-back" onClick={onBack}><ArrowLeft size={16}/>Volver a pacientes</button>
    <div className="cs-record-grid">
      <div className="cs-record-side">
        <section className="cs-panel cs-patient-card" aria-labelledby="paciente-nombre">
          <Avatar name={api.fullName(patient)} size="large"/>
          <h2 id="paciente-nombre">{api.fullName(patient)}</h2>
          <p className="cs-muted">{patient.birthDate?ageOn(patient.birthDate,today)+' años · ':''}{patient.documentNumber?'DNI '+patient.documentNumber:'DNI sin registrar'}</p>
          <ul className="cs-appt-contact"><li><Phone size={16} aria-hidden="true"/><a href={'tel:'+patient.phone.replace(/[^\d+]/g,'')}>{patient.phone}</a></li>{patient.email?<li><Mail size={16} aria-hidden="true"/><a href={'mailto:'+patient.email}>{patient.email}</a></li>:null}{patient.birthDate?<li><CalendarDays size={16} aria-hidden="true"/>Nació el {api.dateText(patient.birthDate)}</li>:null}</ul>
          <div className="cs-card-actions"><button className="cs-btn" onClick={onConsult}><Plus size={16}/>Registrar consulta</button><button className="cs-btn outline" onClick={onEdit}><Pencil size={16}/>Editar ficha</button></div>
        </section>
        <section className="cs-panel" aria-labelledby="historia-heading"><h2 id="historia-heading">Historia clínica</h2>
          {patient.allergies?<div className="cs-clinical cs-allergy"><h3><AlertTriangle size={15} aria-hidden="true"/>Alergias</h3><p>{patient.allergies}</p></div>:<ClinicalText title="Alergias" text={null}/>}
          <ClinicalText title="Antecedentes" text={patient.background}/><ClinicalText title="Medicación" text={patient.medication}/>
        </section>
      </div>
      <section className="cs-panel cs-history" aria-labelledby="consultas-heading">
        <div className="cs-panel-head"><h2 id="consultas-heading">Historial de consultas</h2><span className="cs-total">{history.meta.total===1?'1 consulta':history.meta.total+' consultas'}</span></div>
        {latest?<p className="cs-evolution">Último peso registrado: <strong className="cs-num">{kg(latest.weightKg!)} kg</strong> el {api.dateText(latest.date)}{delta!==null?<> · <span className={delta<0?'down':delta>0?'up':''}>{delta>0?'+':delta<0?'−':''}{kg(Math.abs(delta))} kg</span> respecto del {api.dateText(previous!.date)}</>:null}</p>:null}
        {loading?<RowsSkeleton/>:loadError?null:<>{visits.length?<ol className="cs-timeline">{visits.map(visit=><li key={visit.id} className="cs-visit"><time dateTime={visit.date} className="cs-visit-date"><span className="cs-num">{Number(visit.date.slice(8))}</span><span className="cs-visit-month">{shortDate(visit.date).replace(/^\d+\s*/,'')}</span><small>{visit.date.slice(0,4)}</small></time><div className="cs-visit-body"><h3>{visit.reason}</h3>{visit.weightKg!==null||visit.heightCm!==null||visit.waistCm!==null?<dl className="cs-measures">{visit.weightKg!==null?<div><dt>Peso</dt><dd>{kg(visit.weightKg)} kg</dd></div>:null}{visit.heightCm!==null?<div><dt>Talla</dt><dd>{kg(visit.heightCm)} cm</dd></div>:null}{visit.waistCm!==null?<div><dt>Cintura</dt><dd>{kg(visit.waistCm)} cm</dd></div>:null}</dl>:null}<ClinicalText title="Indicaciones" text={visit.instructions}/>{visit.objective?<ClinicalText title="Objetivos" text={visit.objective}/>:null}{visit.observations?<ClinicalText title="Observaciones" text={visit.observations}/>:null}</div></li>)}</ol>:<div className="cs-empty"><FileText size={24} aria-hidden="true"/><p>La primera consulta va a aparecer acá cuando la registres.</p><button className="cs-btn" onClick={onConsult}><Plus size={16}/>Registrar consulta</button></div>}<Pagination meta={history.meta} onChange={onPage}/></>}
      </section>
    </div>
  </div>;
}

function RowsSkeleton(){return <div className="cs-skeleton" role="status" aria-label="Cargando información"><span/><span/><span/><span/></div>}
function ClinicalText({title,text}:{title:string;text?:string|null}){return <div className="cs-clinical"><h3>{title}</h3><p className={text?undefined:'cs-muted'}>{text||'Sin registrar.'}</p></div>}
function Pagination({meta,onChange}:{meta:api.Page<unknown>['meta'];onChange:(page:number)=>void}){return meta.totalPages>1?<nav className="cs-pagination" aria-label="Páginas del listado"><button type="button" className="cs-btn outline" disabled={meta.page<=1} onClick={()=>onChange(meta.page-1)}><ChevronLeft size={16}/>Anterior</button><span>Página {meta.page} de {meta.totalPages}</span><button type="button" className="cs-btn outline" disabled={meta.page>=meta.totalPages} onClick={()=>onChange(meta.page+1)}>Siguiente<ChevronRight size={16}/></button></nav>:null}
function Dialog({title,busy,onClose,children}:{title:string;busy:boolean;onClose:()=>void;children:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null),id=useId();
  useEffect(()=>{
    const dialog=ref.current;if(!dialog)return;
    dialog.showModal();dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    // Sincroniza aria-invalid con :user-invalid (Modern Web Guidance: accessible-error-announcement).
    const sync=(event:Event)=>{const field=event.target;if(!(field instanceof HTMLInputElement||field instanceof HTMLTextAreaElement||field instanceof HTMLSelectElement)||field.dataset.serverError)return;field.setAttribute('aria-invalid',field.matches(':user-invalid')?'true':'false')};
    dialog.addEventListener('blur',sync,true);dialog.addEventListener('input',sync);dialog.addEventListener('invalid',sync,true);
    return()=>{dialog.removeEventListener('blur',sync,true);dialog.removeEventListener('input',sync);dialog.removeEventListener('invalid',sync,true);dialog.close()};
  },[]);
  return <dialog ref={ref} className="cs-dialog" aria-labelledby={id} aria-busy={busy} onCancel={event=>{event.preventDefault();if(!busy)onClose()}}><div className="cs-dialog-head"><h1 id={id}>{title}</h1><button className="cs-icon" disabled={busy} aria-label="Cerrar" onClick={onClose}><X size={20}/></button></div><div className="cs-dialog-body">{children}</div></dialog>;
}
function Field({label,name,value,error,hint,...props}:{label:string;name:string;value?:string|number|null;error?:unknown;hint?:string}&Omit<React.InputHTMLAttributes<HTMLInputElement>,'value'|'name'>){
  const fieldError=error instanceof api.ExpressApiError?error.details.find(item=>item.field===name)?.message:undefined;
  const described=[hint?name+'-hint':'',fieldError?name+'-error':''].filter(Boolean).join(' ')||undefined;
  return <label className="cs-field">{label}{hint?<span className="cs-field-hint" id={name+'-hint'}>{hint}</span>:null}<input {...props} name={name} defaultValue={value??''} aria-invalid={fieldError?true:undefined} data-server-error={fieldError?'true':undefined} aria-describedby={described}/>{fieldError?<span className="cs-field-error" id={name+'-error'}>{fieldError}</span>:null}</label>;
}
function TextField({label,name,value,error,...props}:{label:string;name:string;value?:string|null;error?:unknown}&Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>,'value'|'name'>){
  const fieldError=error instanceof api.ExpressApiError?error.details.find(item=>item.field===name)?.message:undefined;
  return <label className="cs-field">{label}<textarea {...props} name={name} defaultValue={value??''} aria-invalid={fieldError?true:undefined} data-server-error={fieldError?'true':undefined} aria-describedby={fieldError?name+'-error':undefined}/>{fieldError?<span className="cs-field-error" id={name+'-error'}>{fieldError}</span>:null}</label>;
}
function FormError({error}:{error:unknown}){const ref=useRef<HTMLDivElement>(null);useEffect(()=>{if(error)ref.current?.focus()},[error]);return error?<div ref={ref} tabIndex={-1} className="cs-alert" role="alert"><p>{message(error)}</p>{error instanceof api.ExpressApiError&&error.status===401?<p><a className="cs-link" href="/ingresar" target="_blank" rel="noopener noreferrer">Volver a ingresar en otra pestaña</a>. Tu formulario sigue abierto acá.</p>:null}</div>:null}
function FormActions({busy,label,onCancel}:{busy:boolean;label:string;onCancel:()=>void}){return <div className="cs-dialog-actions"><button className="cs-btn outline" disabled={busy} type="button" onClick={onCancel}>Cancelar</button><button className="cs-btn" disabled={busy} type="submit"><Check size={16}/>{busy?'Guardando…':label}</button></div>}
function ConfirmAppointment({appointment,initialPatient,busy,error,onConfirm,onNewPatient,onCancel}:{appointment:api.Appointment;initialPatient?:api.Patient;busy:boolean;error:unknown;onConfirm:(id:string)=>void;onNewPatient:()=>void;onCancel:()=>void}){
  const [search,setSearch]=useState(''),[page,setPage]=useState(1),[result,setResult]=useState(()=>emptyPage<api.Patient>()),[selected,setSelected]=useState<api.Patient|null>(initialPatient??null),[loading,setLoading]=useState(false),[loadError,setLoadError]=useState('');
  useEffect(()=>{const controller=new AbortController();setLoading(true);setLoadError('');const timer=setTimeout(()=>{api.listPatients(search,page,controller.signal).then(value=>{if(!controller.signal.aborted)setResult(value)}).catch(e=>{if(!controller.signal.aborted)setLoadError(message(e))}).finally(()=>{if(!controller.signal.aborted)setLoading(false)})},250);return()=>{controller.abort();clearTimeout(timer)}},[search,page]);
  return <form onSubmit={event=>{event.preventDefault();if(selected)onConfirm(selected.id)}}><p>Solicitud de <strong>{appointment.contactName}</strong> · <span className="cs-num">{appointment.contactPhone}</span></p><p className="cs-muted">Elegí la ficha que corresponde a esta persona para confirmar el turno.</p><label className="cs-field">Buscar ficha<input value={search} disabled={busy} placeholder="Nombre, apellido o DNI…" onChange={event=>{setSearch(event.target.value);setPage(1)}}/></label>{loading?<p role="status" className="cs-muted">Buscando pacientes…</p>:loadError?<p role="alert" className="cs-field-error">{loadError}</p>:<><div className="cs-picker">{result.data.map(item=><button type="button" key={item.id} disabled={busy} className={selected?.id===item.id?'cs-choice selected':'cs-choice'} aria-pressed={selected?.id===item.id} onClick={()=>setSelected(item)}><Avatar name={api.fullName(item)}/><span><strong>{api.fullName(item)}</strong><small>{item.documentNumber||'Sin DNI'} · {item.phone}</small></span>{selected?.id===item.id&&<Check size={18}/>}</button>)}</div>{!result.data.length&&<p className="cs-muted">No hay fichas para esta búsqueda.</p>}<Pagination meta={result.meta} onChange={setPage}/></>}{selected&&<p className="cs-notice">Ficha elegida: <strong>{api.fullName(selected)}</strong></p>}<button type="button" className="cs-btn ghost" disabled={busy} onClick={onNewPatient}><Plus size={16}/>Crear una ficha nueva</button><FormError error={error}/><div className="cs-dialog-actions"><button className="cs-btn outline" disabled={busy} type="button" onClick={onCancel}>Volver</button><button className="cs-btn" disabled={busy||!selected} type="submit">{busy?'Confirmando…':'Confirmar turno'}</button></div></form>;
}
