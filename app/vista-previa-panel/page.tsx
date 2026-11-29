'use client';
// TEMPORAL: vista previa con datos ficticios para revisar el panel. Borrar antes de commitear.
import ExpressDashboard from '../panel/ExpressDashboard';
import {localDate,addDays} from '@/lib/express-api';
const d=localDate();
const at=(h:string,day=d)=>`${day}T${h}:00-03:00`;
const P=(id:string,f:string,l:string,phone:string,dni:string|null,allergies:string|null)=>({id,firstName:f,lastName:l,phone,documentNumber:dni,birthDate:'1990-04-12',email:f.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'')+'@example.test',background:'Hipotiroidismo controlado.',allergies,medication:'Levotiroxina 50 mcg',createdAt:d,updatedAt:d});
const patients=[P('p1','Julián','Ortega','11 4021-3388','30111222','Frutos secos'),P('p2','Sofía','Ríos','11 5530-1207','35222333',null),P('p3','Laura','Giménez','11 6612-9045',null,null),P('p4','Tomás','Acuña','11 3378-5521','28999111',null)];
const A=(id:string,pid:string|null,name:string,phone:string,s:string,e:string,status:string,day=d)=>({id,patientId:pid,contactName:name,contactPhone:phone,contactEmail:pid?null:'carla@example.test',startsAt:at(s,day),endsAt:at(e,day),status,createdAt:d,updatedAt:d});
const day=[A('a1','p1','Julián Ortega','11 4021-3388','08:30','09:15','attended'),A('a2','p2','Sofía Ríos','11 5530-1207','09:30','10:15','attended'),A('a3','p3','Laura Giménez','11 6612-9045','10:30','11:15','confirmed'),A('a6',null,'Marcos Díaz','11 2222-1111','12:00','12:30','cancelled'),A('a4','p4','Tomás Acuña','11 3378-5521','14:00','14:45','confirmed'),A('a5',null,'Carla Benítez','11 4455-6677','16:00','16:45','pending')];
const later=[A('b1','p3','Laura Giménez','11 6612-9045','11:00','11:45','pending',addDays(d,2)),A('b2','p1','Julián Ortega','11 4021-3388','09:00','09:45','confirmed',addDays(d,3))];
const visits=[{id:'c1',patientId:'p1',date:d,reason:'Control mensual',instructions:'Sumar una colación a media tarde.',objective:'Bajar 2 kg en 2 meses',observations:'Buena adherencia.',weightKg:68.4,heightCm:165,waistCm:81,createdAt:d,updatedAt:d},{id:'c2',patientId:'p1',date:addDays(d,-28),reason:'Primera consulta',instructions:'Registro alimentario de 3 días.',objective:null,observations:null,weightKg:69.6,heightCm:165,waistCm:83,createdAt:d,updatedAt:d}];
const page=(data:unknown[])=>({data,meta:{page:1,pageSize:20,total:data.length,totalPages:1}});
if(typeof window!=='undefined'&&!(window as unknown as {__mock?:boolean}).__mock){
  (window as unknown as {__mock?:boolean}).__mock=true;
  const real=window.fetch.bind(window);
  window.fetch=async(input,init)=>{
    const url=String(input);if(!url.startsWith('/api/v1'))return real(input,init);
    const u=new URL(url,location.origin),p=u.pathname.replace('/api/v1','');const json=(b:unknown)=>new Response(JSON.stringify(b),{status:200,headers:{'Content-Type':'application/json'}});
    await new Promise(r=>setTimeout(r,300));
    if(p==='/auth/me')return json({user:{id:'u1',email:'nutri@example.test',displayName:'Mauricio Pelozo',role:'professional'},csrfToken:'x',expiresAt:d});
    if(p==='/patients'){const q=(u.searchParams.get('q')||'').toLowerCase();return json(page(patients.filter(x=>(x.firstName+' '+x.lastName).toLowerCase().includes(q))))}
    if(p.startsWith('/patients/')&&p.endsWith('/consultations'))return json(page(p.includes('p1')?visits:[]));
    if(p.startsWith('/patients/'))return json(patients.find(x=>x.id===p.split('/')[2])??patients[0]);
    if(p==='/appointments'){const s=u.searchParams.get('status'),f=u.searchParams.get('from')!,t=u.searchParams.get('to')!;let list=[...day,...later].filter(a=>{const k=a.startsAt.slice(0,10);return k>=f&&k<=t});if(s)list=list.filter(a=>a.status===s);return json(page(list))}
    if(init?.method&&init.method!=='GET')return json({});
    return json({});
  };
}
export default function Preview(){return <ExpressDashboard/>}
