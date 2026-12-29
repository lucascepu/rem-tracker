# Macro Data · almacenamiento y contrato v1

Base pública de series económicas del REM Tracker. Los archivos JSON versionados
en GitHub son el almacenamiento persistente; Vercel sirve una copia estática de
cada commit. No se necesita Supabase ni credenciales para consultar datos públicos.

- [Catálogo](https://rem-tracker.vercel.app/data/macro/catalog.json): grupos y series; `file: null` significa que aún no se incorporó al repositorio Macro Data.
- [CER](https://rem-tracker.vercel.app/data/macro/cer.json): primera serie preparada. `records: []` indica **sin datos cargados**, no cero.
- Los archivos existentes de REM, A3500, TAMAR y bandas siguen siendo sus fuentes
  actuales. La integración a Macro Data será posterior y conservará sus contratos.

## Contrato de serie

`schemaVersion`, `id`, `name`, `unit`, `frequency`, `source` (nombre y URL de la
publicación/fuente), `retrievedAt` (ISO 8601 de captura), `records`.

Cada registro: `date` (fecha del dato ISO AAAA-MM-DD; para mensual, primer día del
mes), `value` (número sin redondeos de presentación), `kind` (`official`,
`technical`, `rem`), `asOf` (fecha de publicación/vintage conocido o de captura),
`asOfBasis` (`publication` o `capture`, para distinguir cuando la fecha de
publicación no está disponible). Una fecha futura publicada por la autoridad
sigue siendo `official`; no confundir con proyecciones.

Clave única: (date, kind, asOf); registros ordenados por esa clave. Las revisiones
con una nueva referencia agregan registros, no reemplazan vintages. Fechas faltantes
se dejan ausentes, nunca se completan con cero o interpolaciones silenciosas.
Una serie con frecuencia diaria puede verificar continuidad en su importador;
los feriados se tratan según la metodología particular.

## Integración de nuevas series

1. Verificar fuente, unidades, calendario, precisión y cobertura.
2. Implementar importador específico y validar el lote contra el histórico;
   usar `mergeRecords` para no pisar observaciones y `validateSeries` para contrato.
   Completar metadatos de fuente/captura únicamente al importar datos reales.
3. Agregar archivo al catálogo y marcar el grupo activo cuando tenga registros.
4. Ejecutar `node tests/macro-data.check.js` y pruebas de regresión existentes.
5. Publicar cambios atómicos; luego incorporar automatización por serie.

La solapa muestra el último vintage de cada fecha (prioridad oficial), ofrece
filtros por fechas y tipo y exporta la vista a CSV compatible con Excel. El JSON
conserva todas las observaciones y referencias. Por ahora no hay importadores ni
cron de Macro Data; serán agregados al incorporar cada variable. El mecanismo
existente de REM y bandas permanece sin cambios.
