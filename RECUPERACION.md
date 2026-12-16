# Recuperación de Casa del Lago

Se conservaron los archivos de GABI 0.5 para Windows en su ubicación original. El desarrollo de la web continúa en GABI-Web, en una carpeta separada.

Encontré dos autoguardados de Casa del Lago en el almacenamiento local de la aplicación GABI de Windows. Leí las claves de recuperación en modo de solo lectura y guardé el contenido en dos GBI independientes. No se pudo establecer desde qué conversación se hicieron los cambios. La búsqueda en los historiales y carpetas accesibles no localizó otra implementación del editor más avanzada.

| Modelo | Contenido que se conserva |
| --- | --- |
| [Ejemplo inicial](<examples/Casa del Lago.gbi>) | 216 elementos en tres niveles |
| [Revisión de 219](recuperados/Recovery-b5490bfc91.gbi) | Los mismos 216 elementos más los muros 1217, 1218 y 1219 |
| [Revisión de 221](recuperados/Recovery-3b3a257b06.gbi) | Los mismos 219 elementos más los muros 1220 y 1221 |

Los cinco muros se encuentran en Nivel 1, por delante de la vivienda y en parte fuera de la parcela. Se han respetado sus coordenadas, su separación de la vivienda y el cruce entre dos tramos. El HTML de recuperación ajusta la cámara para que se vean. Los GBI mantienen la cámara registrada en la aplicación original.

Abre [GABI recuperado](recuperados/GABI-recuperado.html). Ve a **Colaborar → Coordinar → Cambios de modelo de coordinación**. Elige la revisión de 219 para ver las dos incorporaciones finales, o el proyecto original para ver los cinco muros. Pulsa **Seleccionar en proyecto** para editarlos. Puedes activar o desactivar el contexto en la vista previa.

![Diferencias con el proyecto de 216 elementos](verificacion/compare-216.png)

## Integridad

Los ficheros de recuperación se guardaron como JSON compacto. Las huellas SHA-256 se refieren a los archivos extraídos.

- 219 elementos · `B5490BFC9166B117E27E6329E1989F1AF7BCEFD1E27B54A8C49DA12AEA0313A0`
- 221 elementos · `3B3A257B067A96089CC3A6553E8B33501A2EA6C1CD75E57C4A11C367802E86FD`

La prueba de compatibilidad adicional abrió tres GBI de la aplicación anterior, colocó la familia Mesa.gfa, guardó y volvió a abrir cada archivo. Verificó la identidad, los parámetros, la geometría, los vínculos a los anfitriones y los niveles. Las nuevas funciones web se validaron en la versión web. Para conservarlas utiliza esa versión al editar estos archivos.
