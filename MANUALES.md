# GABI Web · Referencias y pruebas

La investigación combinó las capturas, el PDF de atajos, el manual de cerchas, la documentación de Autodesk University facilitada y las siguientes páginas oficiales. La imagen de GABI y el resto de capturas abarcan distintas versiones. La cinta web toma como referencia principal la edición de 2027, con alternativas de colocación del navegador y la barra de acceso rápido.

| Área | Referencias |
| --- | --- |
| Versión e interfaz | [Actualizaciones de 2027](https://help.autodesk.com/cloudhelp/2027/ENU/RevitReleaseNotes/files/RevitReleaseNotes_2027updates_html.html), [cinta de opciones](https://help.autodesk.com/cloudhelp/2027/ENU/Revit-GetStarted/files/GUID-1CA04013-04CE-4F55-9B0C-68FD7E7FF80B.htm) |
| Arquitectura | [Capas](https://help.autodesk.com/cloudhelp/2027/ENU/Revit-Model/files/GUID-B6EEDFEF-641E-409A-8C42-AB5A66BDC554.htm), [fases](https://help.autodesk.com/cloudhelp/2027/ENU/Revit-DocumentPresent/files/GUID-2E104AB8-68B9-46F2-9BE2-B54E767429E5.htm), [montantes](https://help.autodesk.com/cloudhelp/2027/ENU/Revit-ArchDesign/files/GUID-7995BA66-CDC7-4A22-927C-764E6015DB2A.htm) |
| Estructura | [Sistemas de vigas](https://help.autodesk.com/cloudhelp/2027/ENU/Revit-StructEng/files/GUID-0CF37424-FA07-46FE-A4D8-7ABED3FB2933.htm), [distribución de armaduras](https://help.autodesk.com/cloudhelp/2027/ENU/Revit-StructEng/files/GUID-52EF6C01-8B3E-45B5-A80B-F4EF7A404D7C.htm), [recubrimiento](https://help.autodesk.com/cloudhelp/2027/ENU/Revit-StructEng/files/GUID-4770D847-9CD5-4D12-AB0D-697D866CF88A.htm), [masa de armadura](https://help.autodesk.com/cloudhelp/2027/ENU/Revit-WhatsNew/files/GUID-65698C02-80A3-45F6-A712-2FF60893FA38.htm) |
| MEP | [Conductos](https://help.autodesk.com/cloudhelp/2027/ENU/Revit-MEPEng/files/GUID-CD01C176-8435-4C20-A87E-F7B975E9599C.htm), [tuberías](https://help.autodesk.com/cloudhelp/2027/ENU/Revit-MEPEng/files/GUID-EEB121ED-6C1F-4728-A615-B3AF36DD6A61.htm), [circuitos de alumbrado y fuerza](https://help.autodesk.com/cloudhelp/2026/ENU/Revit-MEPEng/files/GUID-267A4006-80D3-4306-A404-0AF77F3D49A8.htm), [propiedades de paneles](https://help.autodesk.com/cloudhelp/2026/ENU/Revit-MEPEng/files/GUID-62144CB0-8C7F-461B-82E3-BF242CBC5D92.htm) |
| Familias | [Sólidos](https://help.autodesk.com/cloudhelp/2027/ENU/Revit-Customize/files/GUID-3643FF3B-5196-4F91-821F-A2D12999B2EF.htm), [fórmulas](https://help.autodesk.com/cloudhelp/2027/ENU/Revit-Model/files/GUID-BA812528-8000-44A5-B53F-137B3F642107.htm) |
| Vistas y tablas | [Vista inicial](https://help.autodesk.com/cloudhelp/2027/ENU/Revit-GetStarted/files/GUID-622E667E-FB0B-47E1-8F66-E237A70771BD.htm), [filtros](https://help.autodesk.com/cloudhelp/2027/ENU/Revit-DocumentPresent/files/GUID-145815E2-5699-40FE-A358-FFC739DB7C46.htm), [planificación y cantidades](https://help.autodesk.com/cloudhelp/2027/ENU/Revit-DocumentPresent/files/GUID-6D4DBBDA-3611-40CD-9A45-BE40EB07188A.htm) |
| Coordinación | [Cambios de modelo](https://help.autodesk.com/cloudhelp/2027/ENU/Revit-Collaborate/files/GUID-E6770E4B-D5E5-4A3C-81F3-5150D88C54CE.htm), [IFC](https://help.autodesk.com/cloudhelp/2027/ENU/Revit-Model/files/GUID-C61C2E42-0561-48C9-8459-3EAC10EC8E16.htm) |

## Índice de datos

El [extractor](metadata/Program.cs) leyó las declaraciones públicas de RevitAPI y RevitAPIUI de las referencias Nice3point.Revit.Api 2027.4.0. El contenido del índice no permite reconstruir la ejecución interna de Autodesk. Las operaciones de la web se implementan localmente y la [API de comandos de Autodesk](https://help.autodesk.com/cloudhelp/2027/ENU/Revit-API/files/Revit_API_Developers_Guide/Advanced_Topics/Revit_API_Revit_API_Developers_Guide_Advanced_Topics_Commands_html.html) requiere el programa anfitrión.

- [590 nombres en PostableCommand](metadata/PostableCommand.json), [1 222 categorías](metadata/BuiltInCategory.json) y [3 846 parámetros](metadata/BuiltInParameter.json).
- [2 523 tipos](metadata/api-types.json), [699 enumeraciones](metadata/api-enums.json) y [718 identificadores del PDF de atajos](metadata/commands-es.json).

## Verificación

La [prueba de interfaz](metadata/qa-web.json) recorrió 252 combinaciones de ficha, tamaño e idioma y comprobó los estados del proyecto. El [CSV](metadata/cobertura-web.csv) separa 417 posiciones de la cinta, con 338 comandos distintos. En los cuatro contextos medidos se habilitaron 187 y quedaron inactivos 151. Hay comandos que solo aparecen en situaciones adicionales. Estas cifras miden disponibilidad, sin certificar equivalencia funcional.

Se hicieron pruebas de uso independientes para abrir, editar y guardar, administrar versiones, recuperar el modelo sin red, colocar familias, resolver fórmulas, visualizar instalaciones, gestionar circuitos, asignar plantillas, editar fases, calcular cantidades y comparar revisiones. IfcOpenShell comprobó tres exportaciones IFC4. Dos contenían 91 y 180 elementos visibles. La tercera contenía un muro con ventana y 128 barras con una suma de longitudes de 320,32 m.

[Ejemplo de armadura](verificacion/rebar3D.png) · [Familia circular](verificacion/roundFamily.png) · [Cuadro de alumbrado](verificacion/panel.png) · [Filtros en 3D](verificacion/template.png) · [Comparativa del modelo](verificacion/compare-216.png)
