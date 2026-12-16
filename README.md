# REVIT GABICAD (GABI 2027 Web) · Editor BIM 3D completo + Agente IA

**[Abrir REVIT GABICAD en vivo (GitHub Pages)](https://adrianstoot.github.io/REVIT-GABICAD/)** · **[Versión local con servidor (`npm start`)](http://127.0.0.1:48727/)** · [Cobertura de 345 comandos (100 %)](metadata/cobertura-web.csv) · [Fuentes](MANUALES.md)

## Cómo usar el Agente IA en formato Web (desde cualquier PC)

1. **Sin instalar nada:** Abre **[https://adrianstoot.github.io/REVIT-GABICAD/](https://adrianstoot.github.io/REVIT-GABICAD/)** y pulsa el botón verde **Agente IA** arriba a la derecha. El agente funciona de inmediato en modo **Auto (92 herramientas)** 100 % en el navegador (modelado 3D, recorridos guiados, foco de cámara, presupuesto CYPE, CTE, pórticos 3D, trazado civil IFC 4.3, planos ejecutivos y MEP).
2. **Con Ollama local en GPU (detección automática desde cualquier PC):**
   - Instala [Ollama](https://ollama.com/) y descarga un modelo con *tool calling* (ej. `ollama pull qwen3.5:4b` o tu modelo experto `gabi-architect:4b`).
   - Permite acceso desde el navegador a tu Ollama local (solo una vez por PC):
     - **Windows (PowerShell/CMD):** `setx OLLAMA_ORIGINS "*"` y reinicia Ollama desde la bandeja del sistema.
     - **macOS / Linux:** `OLLAMA_ORIGINS="*" ollama serve`
   - Abre **[https://adrianstoot.github.io/REVIT-GABICAD/](https://adrianstoot.github.io/REVIT-GABICAD/)** → el Agente detecta automáticamente `http://127.0.0.1:11434` en tu PC y activa tu GPU (también puedes pulsar **⚙ → ⚡ Detectar Ollama local** o indicar la IP LAN de otro equipo con Ollama).

---

GABI 2027 Web es un editor BIM web completo alineado con la interfaz, flujos y motor interactivo de **Autodesk Revit 2027 (2027.0–2027.4)**: 14 fichas de cinta, 423 posiciones, **345 comandos registrados — 345 activos y 0 inactivos**, kernel sólido OpenCASCADE WASM (`occt.wasm`) y **Agente BIM IA con 92 herramientas**. Funciona directamente en GitHub Pages o en servidor local con `node server.cjs` en `http://127.0.0.1:48727/`.

## Motor interactivo BIM 2D/3D (Revit 2027)

| Área | Funcionalidades implementadas y verificadas |
| --- | --- |
| **Interacción directa en lienzo** | Pinzamientos arrastrables en extremos/esquinas/vértices/anfitrión, arrastre directo en selección, **flechas azules de volteo (`⇄`/`⇅`)** en muros, puertas y ventanas, **cotas temporales de referencia editables** contra muros/rejillas vecinas, herramientas interactivas `RO` (pivote arrastrable + arco en grados), `MM`/`DM` (eje libre/elegido con fantasma en tiempo real), `OF` (desfase paralelo con vista previa), `AR` (matriz lineal y radial paramétrica), historial Deshacer con nombres de comando y los **5 bloqueos de selección** en la barra de estado (`Vínculos`, `Subyacente`, `Bloqueados`, `Por cara`, `Arrastrar`). |
| **Modelado arquitectónico y Boceto** | **Modo Boceto poligonal (`#FF00FF`)** con extrusión 3D + huecos poligonales reales de agujero, **cubiertas inclinadas** (`Plana`, `Dos aguas`, `Cuatro aguas`, `Un agua`) con alero y **Enlazar parte superior a cubierta (Attach Top/Base)**, muros inclinados y con perfil editable, uniones limpias de muros con sombreados SVG arquitectónicos, **escaleras multitramo** (`Recta`, `En L`, `En U`, `Caracol`) con verificación **Blondel (`2R+H`)**, muros multicapa (`Editar montaje`), muro alojado en muro (2027), puertas con ángulo de apertura 3D y ventanas detalladas. |
| **Vistas, Secciones, RCP y Caja 3D** | **Secciones dibujables en cualquier ángulo** con cabeza azul interactiva, profundidad de recorte y rejillas/niveles verticales, **4 marcadores de alzado** clicables en planta, **`Rango de vista (VR)`** y **Subyacente**, **Planos de techo reflejados (`RCP`)** mirando hacia arriba con rejilla 600×600, luminarias, difusores y rociadores, **Caja de sección 3D interactiva de 6 caras**, **ViewCube de 26 zonas** con botón Inicio y menú contextual, texturas **PBR procedurales** en modo `Realista` y Barra de controles de vista con **Propiedades temporales (marco violeta)** y **Mostrar restricciones (marco rojo)**. |
| **Estructura, Acero, Hormigón y FEA** | **Perfiles metálicos reales EN 10365 extruidos** (`IPE 200/300/400`, `HEA/HEB 200/300`, `UPN 200`, `RHS`, `CHS`) con catálogo `A/Iy/Iz/Wy/kg/m`, conexiones de acero (2027.3), tornillos, anclajes, soldaduras y cortes. Armadura 3D recta, por camino (2027) y adaptada (2027.2), mallazos, detallado de prefabricado + exportación CAM (`PXML 1.3`, `Unitechnik 7.0`). **Solucionador estructural Euler-Bernoulli / Pórtico** con combinaciones `ELU/ELS/Viento`, apoyos y **mapas de calor FEA 3D** de aprovechamiento `η`. |
| **Sistemas MEP** | **Propagación topológica aguas arriba** de caudales, velocidades, pérdidas de presión Darcy-Weisbach y cargas/corrientes eléctricas en toda la red, codos y tes 3D curvados, marcadores convertibles, paralelas, enrutamiento multipunto, montante vertical (2027), P&ID, informes de pérdida de carga, cuadros y circuitos eléctricos. |
| **Editor de Familias, Dynamo y Tablas** | **Editor de familias paramétrico** con 5 formas (`Extrusión`, `Fundido`, `Revolución`, `Barrido`, `Vacío`), conectores MEP, catálogo multitipo, vistas `{3D}/Planta/Alzado` y **`size_lookup()`** con tablas CSV. **GABI-Flow (Dynamo 4.2)** con evaluador DAG topológico real y cableado puerto a puerto + Reproductor de Dynamo. **Tablas de planificación** con **columnas calculadas `fx`**, agrupación multinivel, edición directa y formato condicional. **Selector de tipos con buscador y recientes** + Propiedades con edición múltiple (`«varios»`). |
| **Interoperabilidad abierta** | Proyectos nativos `.gbi`, familias `.gfa`, plantillas `.gte`, **OpenBIM IFC4** (lectura, vinculación y exportación validada con `IfcOpenShell`), **DXF R2010** con tabla de capas AIA/ISO 13567 (`LWPOLYLINE`, `ARC`, `CIRCLE`, `LINE`, `TEXT`), **glTF 2.0 / GLB**, **OpenUSD (`.usdz`)**, **OBJ**, **STL**, **gbXML**, **PXML/Unitechnik**, **SVG**, **PDF vectorial** y **CSV**. *(Nota: los formatos binarios propietarios cifrados `.rvt`/`.rfa`/`.dwg` de Autodesk no son legibles ni escribibles de forma nativa en navegador; el intercambio con Revit/AutoCAD se realiza mediante IFC4, DXF R2010, glTF/GLB y USDZ).* |

## Compilación y verificación

- Compilar: `npm run build` (genera `GABI.html` y `dist/`).
- Ejecutar servidor local: `npm start` (`http://127.0.0.1:48727/`).
- Batería completa de pruebas y auditoría: `npm run test:all` (17 suites E2E + `pro-bim-test.mjs` + auditoría de 26 813 comprobaciones y 339/339 comandos activos) y `npm run test:local`.
