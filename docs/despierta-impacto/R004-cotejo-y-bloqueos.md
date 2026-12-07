# R004 — Cotejo de la obra y autorizaciones (07/12/2026)
Estado: puerta de cierre abierta. No se inicia R005.
## Comprobaciones reales
- Lectura sin escritura de la ficha de videoteca del 07/12: estado published, identificador YouTube válido, coincidencia literal de fecha, título, referencia, denominación litúrgica y guion con R0155. oEmbed y ficha pública HTTP 200.
- Consulta anónima de la función de autorización editorial y de la tabla de videoteca: ambas rechazadas; la ficha pública responde a través de la ruta pública prevista. No constituye prueba positiva de sesión de dirección ni auditoría exhaustiva de RLS.
- Extracción local del audio del MP4 previamente identificado, sin subirlo. Whisper small: 135 palabras de referencia, 132 reconocidas, 5 ediciones, WER 3.70%. Whisper base: 136 reconocidas, 9 ediciones, WER 6.67%. Ambos exit 0, temporales eliminados. Las discrepancias de ASR no prueban errores reales. Falta escucha focal, revisión visual y recibo que vincule el archivo exacto con aprobación de montaje. Una ficha publicada y un enlace válido no son prueba de identidad binaria con el video local.
- Los tres archivos .env.local de los proyectos no contienen nombres de configuración específicos de OAuth YouTube/Google detectados por el filtro. No se inspeccionaron valores, no se confirma ausencia global de una configuración externa. Se mantiene pendiente el consentimiento OAuth.
## Bloqueos externos
Meta: permisos registrados de Insights ausentes; no modificar configuración ni sustituir token de publicación sin comprobar consentimiento y preservación de permisos. Revisar app existente en https://developers.facebook.com/apps/ y conceder los permisos oficiales aplicables. Google: revisar cliente OAuth y habilitación de YouTube Analytics API en https://console.cloud.google.com/apis/library/youtubeAnalytics.googleapis.com ; consentimiento de lectura del canal requerido. Documentación: https://developers.facebook.com/docs/insights/get-started ; https://developers.google.com/youtube/analytics/reference/reports/query .
## Puerta de aceptación
1. Confirmar escucha/visión final del MP4 exacto, registrar aprobación explícita y correspondencia con el guion.
2. Verificar nuevas autorizaciones mediante flujos oficiales y una lectura conciliada de estadísticas por canal.
3. Completar prueba positiva autenticada y conciliación de un informe real. No aceptar fixtures como sustitutos.
Sin gasto, escritura en base de datos, publicación ni cambio de producción. No almacenar información privada, guion, tokens ni datos estadísticos en Git.