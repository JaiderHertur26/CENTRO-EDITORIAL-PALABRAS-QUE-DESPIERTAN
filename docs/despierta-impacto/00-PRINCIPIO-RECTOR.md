# PRINCIPIO RECTOR — Cierre integral antes de avanzar
Mandato expreso del director autoral, 07/12/2026: «nunca daremos un paso adelante si tenemos cosas pendientes o cosas por revisar es decir avanzaremos sin dejar nada atrás».
Aplicación obligatoria a DESPIERTA IMPACTO IA. Complementa y no sustituye el contrato editorial central ni las normas de Studio.
1. Antes de iniciar una nueva etapa, revisar todas las obligaciones de la etapa vigente y de las anteriores. Un bloqueo no es un cierre.
2. Diferenciar construido, probado con fixtures, probado con datos reales, verificado en sesión autenticada y operativo en producción. No usar una prueba de simulación para cerrar una autorización o un ensayo real.
3. Registrar cada pendiente, requisito de aceptación, evidencia, responsable o dependencia externa. Corregir fallos y repetir las pruebas afectadas y de regresión. No avanzar a funcionalidades nuevas mientras exista una obligación anterior sin resolver.
4. Si se requiere consentimiento, revisión externa o acceso que no tenemos, detener la transición y comunicar el bloqueo concreto. No forzar accesos, sustituir permisos de producción ni declarar éxito por conveniencia.
5. No generar gastos ni publicaciones no autorizados. Mantener la identidad editorial, integridad, privacidad y reversibilidad.
## Control de cierre vigente (R001–R004)
- Motor y adaptadores: 62/62 pruebas de la última ejecución confirmada; repetir después de corregir el entorno.
- Compilación integral: primer intento webpack falló por resolución de dependencias enlazadas desde otro volumen; requiere corrección y nueva ejecución exitosa.
- R0155: formato real del MP4 y huella del guion verificados por separado; falta recibo confiable de vinculación guion-video, aprobación final y revisión humana.
- Meta: registro existente marca ambas cuentas verificadas; permisos de Insights no registrados; faltan verificación en vivo, concesión de permisos y una lectura conciliada por cuenta.
- YouTube: falta comprobar OAuth de lectura, canal y consulta real conciliada.
- Importación nativa: validador probado con fixtures; falta muestra real, mapeo y conciliación. No usar resultados pendientes para aprendizaje.
- Pruebas autenticadas de extremo a extremo: pendientes.
No se inicia R005 ni se declara cerrada R004. Al completar la evidencia, actualizar este registro y solo entonces habilitar la transición a la siguiente etapa.

## Evidencia de cierre técnico — 07/12/2026
- Instalación independiente desde caché: npm ci --offline --no-audit --no-fund --ignore-scripts, CI_EXIT=0, 40 paquetes. Se eliminó exclusivamente el junction del worktree temporal; no se modificaron dependencias de producción.
- Repetición en entorno independiente: SUITE_EXIT=0, 62/62 pruebas; TSC_EXIT=0; npm run build (Next.js 16.4.6, Turbopack), BUILD_EXIT=0, 24 rutas y proxy listados. Compilación sin credenciales de producción. No constituye prueba autenticada ni despliegue.
- Recibo de vinculación: búsqueda local por SHA-256 del MP4 de 07/12 en 308 archivos de evidencias, entregas privadas y fuentes editoriales: 0 coincidencias. No prueba ausencia absoluta del recibo. Mantener pendiente de vinculación verificable y aprobación final.
- Se confirmó en documentación oficial la necesidad de permisos Meta Insights y OAuth de YouTube Analytics. No iniciar reconexión de Meta sin preservar permisos previos y verificar la nueva concesión antes de sustituir el token; no se modificó la autorización.
- R004 continúa abierta. R005 no iniciada. Sin cambios de producción ni gastos adicionales.
