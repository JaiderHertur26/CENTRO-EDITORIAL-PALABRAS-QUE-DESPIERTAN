import "./publicar.css";
import {Shell} from "@/components/Shell";
import {requireEditor} from "@/lib/access";
import {MetaComposer} from "@/components/MetaComposer";
import {metaVaultStatus} from "@/lib/meta-oauth";
export const dynamic="force-dynamic";
export default async function Publicar({searchParams}:{searchParams:Promise<{test?:string}>}){
 const user=await requireEditor();
 const access=await metaVaultStatus();
 const autoOpenTest=(await searchParams).test==="1";
 return <Shell section="Publicar en redes" email={user.email||"Dirección"}>
  <div className="page-heading">
   <p className="kicker">CENTRO DE PUBLICACIÓN · FACEBOOK E INSTAGRAM</p>
   <h1>Una idea. <em>Cuatro destinos.</em></h1>
   <p>Prepara el feed y las historias de cada red por separado: texto, imagen, revisión y fecha objetivo. Los borradores se almacenan de manera privada. El envío real de TEST-001 está disponible únicamente con aprobación registrada y doble confirmación por red. TEST-001 se gestiona manualmente y conserva sus cuatro recibos. La publicación automática de mensajes y artículos aprobados se controla en el Calendario editorial.</p>
  </div>
  <p><a className="gold-button" href="/videoteca">Publicar videos de YouTube en la revista</a></p>
  <MetaComposer instagramAccountType={access.instagramAccountType||null} autoOpenTest={autoOpenTest}/>
 </Shell>;
}
