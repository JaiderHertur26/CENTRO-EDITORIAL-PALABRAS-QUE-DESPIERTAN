# DESPIERTA IMPACTO IA · R002 — Puente técnico R0155
Estado: desarrollo aislado; no operativo en producción.
Base: fix-rpc-editorial-20261204 (7987af9), que contiene la videoteca y el flujo editorial vigente. Los tres commits R001 se portaron sin modificar sus archivos.
## Contrato
Se conserva el buzón R0155 de seis campos y su semántica, sin crear un segundo canal de recepción. El puente lee localmente el JSON y un MP4 seleccionado, calcula SHA-256 de guion, entrega canónica y video, y comprueba metadatos con ffprobe local. No imprime el texto editorial ni transmite archivos.
Un JSON y un MP4 técnicamente válidos no prueban que el video corresponda al guion ni que exista autorización final. La respuesta queda en awaiting_verified_binding_and_approval. Se requiere un recibo confiable de montaje y aprobación que vincule ambas huellas, más QA visual y editorial. No se afirma conformidad editorial ni se activa publicación, presupuesto o generación.
## Uso de desarrollo (PowerShell)
```powershell
node scripts/impact-preflight.mjs AAAA-MM-DD 'RUTA_ABSOLUTA_ENTREGA.json' 'RUTA_ABSOLUTA_VIDEO.mp4' 'RUTA_ABSOLUTA_ffprobe.exe'
```
El operador debe elegir explícitamente el archivo y usar el ejecutable local confiable del estudio. No ejecuta programas de red, no escribe archivos, no usa credenciales. Salida 0 significa formato válido, no aprobación ni identidad semántica; salida 2 formato rechazado, 1 error de entrada o análisis. No exportar guiones inéditos, videos, rutas personales ni huellas reales al repositorio público.
## Evidencia 07/12/2026
- 10/10 pruebas del motor y puente.
- Prueba local sobre la entrega real de 07/12 y un MP4 existente: 60.000 s, H264/AAC, 1080x1920, 30 fps; formato válido, autorización y vinculación no verificadas.
- Suite completa: 53/53; TypeScript noEmit: exit 0. Se reutilizaron dependencias instaladas después de verificar igualdad del JSON del lockfile; no se modificaron dependencias productivas. No se realizó compilación Next ni prueba E2E autenticada.
## Pendientes
Recibo confiable de Studio con identidad de la obra y autorización exacta, análisis semántico, permisos y métricas oficiales por cuenta, persistencia privada con RLS, panel, pruebas de extremo a extremo y despliegue separado previa revisión. El estado real de los permisos debe verificarse; no deducir autorización a partir de los tests existentes. Ninguna estadística inventada.
