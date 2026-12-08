# R004 — Entorno Preview en Vercel
Fecha: 07/12/2026, Colombia. No se ha promovido a producción.
- Commit exacto f10cab3fae4230a2412fd4dc6ce3dbbc9f176b51, rama desarrollo/impacto-r002; Git despliegues automáticos deshabilitados en vercel.json, conservados.
- Primer preview compilado READY (sin variables nuevas); segundo preview READY, identificador dpl_G2d8L1ZD2e6coDNSgstFJtjhVF2k. Se incorporaron solo NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY con destino preview y rama exacta. No se copiaron secretos de Meta ni se habilitó IMPACT_YOUTUBE_ENABLED. No se cambió el dominio oficial.
- URL de prueba: https://c-edi-palabras-que-despiertan-8q63yp6r8-jaiderherreras-projects.vercel.app/integraciones/impacto
- El dominio de producción conserva dpl_9qBqM4wHcqWVcsJ2bKacGwdGvGiB, READY. Vista previa protegida: solicitud sin sesión devuelve redirección; Chrome con acceso a Vercel muestra el formulario de acceso privado del Centro Editorial. Sesión de aplicación separada por hostname; no se ha extraído ni reutilizado ninguna cookie de producción.
- El panel de configuración de URL de Supabase exige iniciar sesión. No se ha añadido la URI exacta de retorno de preview ni solicitado un enlace de acceso. Pendiente autorización de URI exacta y sesión editorial real. El callback OAuth de YouTube aún está limitado al dominio oficial; no activar en preview sin configuración explícita y validada de origen/callback.
- Sin promoción, contratación de plan ni cambios de publicación. No se declara renovación real ni cierre R004.
