# DESPIERTA IMPACTO IA · R003 — Contratos de medición
Estado: adaptadores puros de preparación y lectura de respuestas, sin transporte autenticado ni captura real. No se habilitan cron, escrituras, publicidad o publicación.
## Hallazgos de arquitectura
El Centro Editorial ya dispone de un puente autenticado al almacén Meta de la revista. El vault protege el token cifrado y verifica identidades; el estado existente de publicación no demuestra permiso de Insights. No duplicar el almacén ni descargar credenciales al Centro. La copia de trabajo de la revista tiene cambios ajenos sin integrar; no editarla ni desplegarla desde esta rama.
## Medición y límites
- Instagram: consultar un ID de media propio previamente conciliado; candidatos views, reach, shares, saved, separados para aislar errores. Confirmar nombres, período y permisos con una respuesta de la versión v26.0 usada en el sistema. No presumir que alcance equivale a reproducciones. Retención de Instagram pendiente de confirmar métrica y unidad.
- Facebook: video_insights, total_video_avg_time_watched (milisegundos convertidos a segundos). La vista acumulada no equivale a retención orgánica; confirmar métricas de visualizaciones de reels vigentes y permisos por página. No reutilizar métricas deprecadas como si siguieran disponibles.
- YouTube: reports.query, filtro de video, dimensión day, views, engagedViews, averageViewDuration, averageViewPercentage y shares. Se conservan únicamente días devueltos; los días ausentes no equivalen a cero. La API puede tener retraso. No introducir estos informes por días de calendario en cohortes exactas de horas ni asumir tráfico exclusivamente orgánico.
- La función readiness usa expiración en milisegundos Unix; las fuentes con segundos requieren conversión explícita. Desconocido no equivale a vigente. Los permisos son candidatos mínimos para el flujo existente; validar revisión de app, identidad y tipo de token por cuenta antes de cualquier solicitud.
- Las solicitudes son descriptores GET con hosts fijos y sin credenciales. El futuro transporte verificará propiedad de cada ID de video, autorización editorial, cuenta esperada, timeout, reintentos acotados, no redirección de credenciales y límites de tasa. Las respuestas de ejemplo son fixtures, nunca estadísticas de las cuentas.
## Fuentes oficiales consultadas
https://developers.facebook.com/docs/insights/overview/
https://developers.facebook.com/docs/insights/references/
https://developers.facebook.com/docs/graph-api/reference/video/video_insights/
https://developers.google.com/youtube/analytics/metrics
https://developers.google.com/youtube/analytics/channel_reports
https://developers.google.com/youtube/analytics/reference/reports/query
https://developers.google.com/youtube/analytics/data_model
## QA 07/12/2026
5/5 pruebas nuevas; suite completa 58/58. No hay consulta de Insights real ni sesión autenticada verificada en esta etapa. No se leen ni modifican tokens, no se altera base de datos o producción. Próxima puerta: consulta de permisos mediante sesión autorizada y GET de prueba sobre IDs propios; si faltan permisos, autorizar por OAuth oficial, sin sustituir la conexión de publicación vigente. Después conciliar las cifras con paneles nativos y establecer almacenamiento privado y controles de acceso/retención. No se afirma alcance conseguido ni predicción de viralidad.
