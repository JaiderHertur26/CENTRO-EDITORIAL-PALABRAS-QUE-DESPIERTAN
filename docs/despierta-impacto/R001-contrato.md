# DESPIERTA IMPACTO IA — R001 · Contrato de desarrollo
Estado: núcleo inicial aislado, sin conexión activa ni publicación automática.
Proyecto matriz: PALABRAS QUE DESPIERTAN. Integración prevista: Centro Editorial y DESPIERTA STUDIO IA (R0155).
## Objetivo
Incrementar alcance orgánico cualificado de reflexiones audiovisuales de 60 segundos mediante experimentación editorial medible, no manipulación de métricas.
## Orden operativo
1. Recibir identificador, título, cita, fecha civil (America/Bogota), día litúrgico, guion y huella de video final aprobado. El original no se modifica.
2. Preparar tres fichas por plataforma, con propuestas de título, descripción, portada y hora, subordinadas a aprobación editorial. Prohibido alterar el sentido teológico o atribuir una aprobación inexistente.
3. Registrar identificador externo únicamente tras confirmación oficial; evitar duplicación por plataforma, cuenta, pieza y versión.
4. Capturar estadísticas agregadas en ventanas de 24 y 72 horas y 7 días. Guardar plataforma, definición, origen, unidad, instante y estado de disponibilidad. Ausente no equivale a cero. Separar tráfico orgánico de pago y las métricas incompatibles. No sumar alcance único entre redes.
5. Comparar cohortes homogéneas por plataforma/cuenta, duración, ventana y definición. No interpretar correlaciones como causalidad; registrar hipótesis, muestra y resultados negativos.
6. Proponer una sola modificación por ensayo (apertura, portada, hora, subtítulos o ritmo). Nunca publicar duplicados masivos; usar pruebas nativas cuando existan.
7. Revisión humana del nuevo guion, medios y programación. Cero gasto por defecto. La aprobación de una reflexión no autoriza publicación ni publicidad.
## Indicadores
Retención media y señales de compartibilidad por red; crecimiento frente a su propio histórico. YouTube: engagedViews y averageViewPercentage; Facebook: total_video_avg_time_watched (ms); Instagram: confirmar las métricas disponibles para la cuenta profesional y versión API. La definición de views varía; no comparar cifras brutas entre redes.
## Seguridad
Sin credenciales en Git, sin cuentas simuladas, bots, tráfico artificial, mensajes masivos o automatización que eluda controles de plataformas. Tokens solo en servidor, mínimo privilegio, revocación y auditoría. No recoger perfiles individuales ni inferir creencias o condiciones personales. No exponer reflexiones inéditas, datos de lectores ni estadísticas privadas en web pública. Mantener autenticación editorial verificada y políticas RLS; no reutilizar permisos administrativos globales.
## Etapas y puertas
R001: núcleo puro de evaluación, pruebas unitarias y contrato. R002: comprobar flujo real de Studio, formatos y permisos de cuentas; registrar migración aditiva con RLS y rollback. R003: conectores oficiales de lectura y conciliación de estadísticas reales. R004: panel privado y cola de propuestas. R005: prueba editorial controlada de una pieza, sin publicación ni gasto automático. R006: publicación idempotente con confirmación y permisos oficiales. R007: aprendizaje con histórico y auditoría semanal. Campañas pagas: autorización de presupuesto independiente.
## Referencias oficiales
https://developers.facebook.com/docs/insights/overview/
https://developers.facebook.com/docs/graph-api/reference/video/video_insights/
https://developers.google.com/youtube/analytics/metrics
## Definición de terminado
Pruebas unitarias, compilación, autenticación y RLS, datos faltantes, reintentos limitados, idempotencia, reversibilidad, conciliación con panel nativo y aprobación editorial. Ningún despliegue de producción sin verificar estas puertas.
