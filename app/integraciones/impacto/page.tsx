import Link from "next/link";
import {Shell} from "@/components/Shell";
import {requireEditor} from "@/lib/access";
import {youtubeImpactStatus,impactVaultDiagnostic} from "@/lib/impact/youtube-server";
import {ImpactYouTubeReport} from "@/components/ImpactYouTubeReport";
import {ImpactYouTubeVideoReport} from "@/components/ImpactYouTubeVideoReport";
import {today} from "@/lib/video-editorial";
import {metaVaultDiagnostic} from "@/lib/impact/meta-vault-diagnostic";
import {metaImpactStatus} from "@/lib/impact/meta-server";
import {impactLockDiagnostic} from "@/lib/impact/lock-diagnostic-server";
import {summarizeLocks} from "@/lib/impact/lock-diagnostic.mjs";
import {ImpactMetaPageReport} from "@/components/ImpactMetaPageReport";
import {ImpactInstagramReport} from "@/components/ImpactInstagramReport";
import {ImpactEditorialDiagnosis} from "@/components/ImpactEditorialDiagnosis";
import {ImpactHistory} from "@/components/ImpactHistory";
export const dynamic="force-dynamic";
const labels:Record<string,string>={
 disabled:"Configuración de servidor pendiente",
 vault_unavailable:"Bóveda no disponible",
 not_connected:"Sin autorización guardada",
 account_mismatch:"La cuenta no coincide con el canal configurado",
 reconnect_due:"Autorización próxima a vencer; reconexión necesaria",
 reconnect_required:"Se requiere reconexión",
 renewal_due:"Renovación pendiente",
 stored_unverified:"Autorización guardada; lectura por comprobar",
 unavailable:"Estado no disponible"
};
export default async function Impacto(){
 const user=await requireEditor();
 const status=await youtubeImpactStatus().catch(()=>({state:"unavailable",liveVerified:false}));
 const vault=await impactVaultDiagnostic().catch(()=>({state:"unavailable",authenticatedRead:false}));
 const metaVault=await metaVaultDiagnostic().catch(()=>({state:"unavailable",authenticatedRead:false}));
 const metaStatus=await metaImpactStatus().catch(()=>({state:"unavailable",liveVerified:false}));
 const locks=await impactLockDiagnostic().catch(()=>summarizeLocks(null));
 const state=status.state;
 const reconnect=["reconnect_required","reconnect_due","renewal_due","stored_unverified"].includes(state);
 return <Shell email={user.email||"Dirección"} section="Despierta Impacto IA">
  <div className="page-heading"><p className="kicker">PALABRAS QUE DESPIERTAN · INTELIGENCIA EDITORIAL</p><h1>Despierta <em>Impacto IA</em></h1><p>Lectura estadística independiente del sistema de publicación.</p><Link href="/integraciones">Volver a integraciones</Link></div>
  <ImpactHistory/>
  <ImpactEditorialDiagnosis/>
  <section className="section-card meta-connect-section">
   <div className="section-card-header"><div><p className="kicker">YOUTUBE · CONEXIÓN OFICIAL</p><h2>Estado de la autorización</h2><p>{labels[state]||labels.unavailable}</p></div></div>
   <div className="meta-connect-redirect">
    <p>Una autorización guardada no demuestra que la API esté operativa. El informe real verifica la identidad del canal antes de consultar.</p>
    {state==="not_connected"&&<form method="POST" action="/api/impacto/youtube/connect"><button className="gold-button" type="submit">Autorizar lectura de YouTube</button></form>}
    {reconnect&&<form method="POST" action="/api/impacto/youtube/connect?mode=reconnect"><button className="muted-button" type="submit">Volver a autorizar YouTube</button></form>}
    {(state==="stored_unverified"||state==="renewal_due"||state==="reconnect_due")&&<><ImpactYouTubeReport/><ImpactYouTubeVideoReport initialDate={today()}/></>}
    <p><strong>Acceso editorial a la bóveda:</strong> {vault.authenticatedRead?(vault.state==="empty"?"Verificado; sin registros":"Verificado; registro existente"):"No confirmado"}. Esta comprobación no lee credenciales ni activa conexiones.</p>
    {state==="disabled"&&<p>La conexión permanecerá desactivada hasta completar la configuración y las comprobaciones de servidor.</p>}
   </div>
  </section>
  <section className="section-card">
   <h2>Control de operaciones</h2>
   <p>{locks.verified?"Diagnóstico de concurrencia verificado.":"No se pudo comprobar la disponibilidad de operaciones."}</p>
   <p>YouTube: {locks.youtube.state==="clear"?"Sin bloqueo":locks.youtube.state==="blocked"?"Operación en curso o pendiente de revisión":"No confirmado"}.</p>
   <p>Meta: {locks.meta.state==="clear"?"Sin bloqueo":locks.meta.state==="blocked"?"Operación en curso o pendiente de revisión":"No confirmado"}.</p>
   <p>Si una operación queda bloqueada, dirección debe comprobar su resultado antes de autorizar otra. No se libera automáticamente.</p>
  </section>
  <section className="section-card meta-connect-section">
   <div className="section-card-header"><div><p className="kicker">META · FACEBOOK E INSTAGRAM</p><h2>Conexiones estadísticas</h2><p>{labels[metaStatus.state]||labels.unavailable}</p></div></div>
   <div className="meta-connect-redirect">
    <p>Conexión independiente de lectura. No reutiliza la autorización de publicación ni inicia campañas.</p>
    {metaStatus.state==="disabled"&&<p>Activación pendiente de una aplicación Meta independiente y configuración segura.</p>}
    {metaStatus.state==="not_connected"&&<form method="POST" action="/api/impacto/meta/connect"><button className="gold-button" type="submit">Autorizar lectura de Meta</button></form>}
    {["reconnect_required","reconnect_due","stored_unverified"].includes(metaStatus.state)&&<form method="POST" action="/api/impacto/meta/connect?mode=reconnect"><button className="muted-button" type="submit">Volver a autorizar Meta</button></form>}
    {["reconnect_due","stored_unverified"].includes(metaStatus.state)&&<><ImpactMetaPageReport/><ImpactInstagramReport/></>}
    <p><strong>Acceso editorial a la bóveda Meta:</strong> {metaVault.authenticatedRead?(metaVault.state==="empty"?"Verificado; sin registros":"Verificado; registro existente"):"No confirmado"}. Esta comprobación no lee credenciales.</p>
   </div>
  </section>
 </Shell>;
}
