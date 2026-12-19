"use client";
import {useState} from "react";
import {browserAuth} from "@/lib/browser";
import {Mail,ArrowRight,KeyRound} from "lucide-react";

const EDITOR_EMAIL="pquedespiertan@gmail.com";

export function Login({initialError=""}:{initialError?:string}){
 const [sending,setSending]=useState(false);
 const [sent,setSent]=useState(false);
 const [code,setCode]=useState("");
 const [verifying,setVerifying]=useState(false);
 const [message,setMessage]=useState(initialError);
 async function send(){
  if(sending||verifying)return;
  setSending(true);setMessage("");
  try{
   const {error}=await browserAuth().auth.signInWithOtp({email:EDITOR_EMAIL,
    options:{emailRedirectTo:window.location.origin+"/auth/callback",shouldCreateUser:false}});
   if(!error){setSent(true);setCode("");setMessage("Revisa el correo más reciente. Escribe aquí el código de un solo uso. Si tu correo contiene un enlace en lugar de un código, ábrelo en este mismo navegador.");}
   else if(error.status===429)setMessage("Se alcanzó el límite temporal de envíos. Comprueba tu correo antes de solicitar otro código.");
   else setMessage("No se pudo enviar el acceso. Comprueba el correo o consulta con la dirección editorial.");
  }catch{setMessage("No se pudo contactar con el servicio de acceso.");}
  finally{setSending(false);}
 }
 async function verify(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(verifying||sending||!/^\d{6,10}$/.test(code))return;
  setVerifying(true);setMessage("");
  const client=browserAuth();
  try{
   const {data,error}=await client.auth.verifyOtp({email:EDITOR_EMAIL,token:code,type:"email"});
   if(error||!data.session){
    setCode("");
    setMessage(error?.status===429?"Demasiados intentos. Espera antes de volver a intentar.":"El código no es válido, ya se utilizó o venció. Comprueba el mensaje más reciente.");
    return;
   }
   const {data:{user},error:userError}=await client.auth.getUser();
   const role=await client.rpc("editorial_is_authorized");
   if(userError||!user?.email_confirmed_at||user.email?.toLowerCase()!==EDITOR_EMAIL||role.error||role.data!==true){
    await client.auth.signOut({scope:"local"});
    setCode("");setMessage("La identidad se confirmó, pero no se pudo validar el permiso de dirección editorial.");
    return;
   }
   setCode("");
   window.location.assign("/");
  }catch{setMessage("No se pudo completar la verificación. Comprueba tu conexión e inténtalo nuevamente.");}
  finally{setVerifying(false);}
 }
 return <form className="login-form" onSubmit={sent?verify:e=>{e.preventDefault();void send();}}>
  <label htmlFor="editor-email">Correo editorial autorizado</label>
  <div className="input-icon"><Mail size={18}/><input id="editor-email" type="email" readOnly value={EDITOR_EMAIL} autoComplete="email"/></div>
  {sent&&<><label htmlFor="editor-code">Código de un solo uso</label>
   <div className="input-icon"><KeyRound size={18}/><input id="editor-code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" maxLength={10} required value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,""))} placeholder="Código recibido" autoFocus/></div></>}
  <button className="gold-button" disabled={sending||verifying||(sent&&!/^\d{6,10}$/.test(code))} type="submit">{sent?(verifying?"Verificando…":"Entrar al Centro Editorial"):(sending?"Enviando…":"Recibir mi código de acceso")}<ArrowRight size={17}/></button>
  {sent&&<button type="button" className="outline-button" disabled={sending||verifying} onClick={()=>void send()}>{sending?"Enviando…":"Solicitar un código nuevo"}</button>}
  {message&&<p className="form-message" role="status" aria-live="polite">{message}</p>}
  <small>Acceso exclusivo del equipo editorial autorizado. El código vence y solo puede usarse una vez. Las sesiones se verifican en Supabase.</small>
 </form>;
}
