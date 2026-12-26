# Cómo resolver las cátedras a partir de las ofertas del SIU

Especificación para el actualizador y el formulario de ofertas. Revisión del 25 de diciembre de 2026 sobre `df321f7`. La primera simulación usa diez envíos de la base local. Las comprobaciones adicionales usan los [seis archivos de ejemplo del SIU](../packages/parser-siu/src/fixtures/) y variantes armadas en memoria. Cada recuento indica qué muestra se usó.

**Prioridad propuesta.** Primero evitá las bajas por errores de lectura y por ofertas vacías. Después incorporá la unión por comisión con avisos de posibles cambios de comisión y nombres dudosos. Antes de archivar ofertas, verificá que la preparación pueda reconstruir todos los aportes necesarios.

## Decisiones y alcance

| Tema                              | Decisión                                                                                                                                                                                     |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cuatrimestre                      | Mantener el más reciente disponible por materia entre todas las carreras. Excluir verano. Si la materia está ausente, conservar lo activo. La aplicación usa el cuatrimestre de la revisión. |
| Misma comisión en varias carreras | Unir todos los docentes, incluso si una carrera reemplaza a un integrante por otro. Conservar la procedencia para poder revisar las diferencias.                                             |
| Subcomisiones                     | Mantener juntas la teórica y las prácticas que el SIU agrupa bajo una comisión. Advertir si falta información.                                                                               |
| Oferta sin cátedras utilizables   | Impedir que la aplicación desactive todas las cátedras o marque a la materia como actualizada.                                                                                               |
| Posibles errores de escritura     | Proponer una comparación aproximada con decisión humana. Los umbrales y textos que siguen son una primera propuesta.                                                                         |
| Comisiones internacionales        | Mostrar las coincidencias para revisarlas. Queda pendiente decidir cuándo representan la misma cursada.                                                                                      |
| Ofertas incorrectas               | Corregir la etiqueta de Petróleo y retirar las dos ofertas erróneas con el [SQL del apéndice](#sql-para-local-y-remoto).                                                                     |

## 1. Unir por comisión antes de deducir las cátedras

Hoy [la preparación](../apps/actualizador-siu/src/model/preparacion/preparacion.ts#L300) agrupa directamente por conjunto de docentes. Si dos carreras ven listas distintas para la misma comisión, genera dos cátedras. La etiqueta `conflicto` avisa de la diferencia, pero ambas pueden llegar a la aplicación.

### Orden de las operaciones

1. Elegí por código de materia el mayor par `(año, número)` disponible. Reuní los aportes de todas las carreras de ese cuatrimestre y revisá los envíos repetidos de la misma carrera como se describe en la sección 6. Mantené las exclusiones actuales de materias, condicionales y coordinadores.
2. Conservá la procedencia de cada aporte antes de juntar las subcomisiones. Guardá en la preparación la carrera, la comisión, la subcomisión si existe, los horarios, los nombres SIU y los roles publicados.
3. Dentro de esa materia y cuatrimestre, agrupá las versiones que comparten el nombre completo de comisión. La simulación usa el texto literal. Para implementar la regla, propongo unificar mayúsculas, espacios y los dos puntos después de `CURSO` en la agrupación y en la detección de conflictos. Así `CURSO:01`, `Curso: 01` y `CURSO 01` coinciden. Conservá el original, los sufijos como `01i`, `01A` o `01B` y el resto del nombre. Si dos filas de un mismo envío pasan a tener la misma clave o hay horarios incompatibles, mostrá ambas para revisar la identidad de la comisión.
4. Sumá todos los docentes de cada grupo. Aplicá la normalización actual para tildes, espacios y mayúsculas. Conservá el rol de mayor prioridad de cada docente dentro de esa cátedra. Si faltan datos o hay nombres sospechosos, presentá los avisos de las secciones siguientes.
5. Agrupá las comisiones con idéntico conjunto de docentes. Recalculá las cátedras después de resolver las variantes de nombres. Al aplicar, reutilizá la cátedra por el conjunto exacto de códigos de docente, como hace [la planificación](../apps/actualizador-siu/src/model/aplicacion/catedras.ts#L51).
6. Mostrá en la revisión qué comisiones aportaron a cada cátedra. Si hubo diferencias entre carreras, permití desplegar las listas originales. La unión sigue siendo el resultado elegido aunque ninguna carrera haya publicado la lista completa.

### Resultado medido con los diez envíos locales

| Materia                                      |     Hoy | Con unión | Comisiones con diferencias | Uniones sin una versión completa |
| -------------------------------------------- | ------: | --------: | -------------------------: | -------------------------------: |
| CB020 · Física de los Sistemas de Partículas |      26 |        15 |                         11 |                                0 |
| CB022 · Electricidad y Magnetismo            |      18 |        10 |                          8 |                                4 |
| CB040 · Química Básica                       |      23 |        10 |                          9 |                                8 |
| Otras 280 materias                           |     466 |       466 |                          0 |                                0 |
| **Total**                                    | **533** |   **501** |                     **28** |                           **12** |

Las 28 comisiones coinciden en nombre, días y horarios entre carreras. En 16, una versión contiene a todas las demás. En las otras 12 conviene destacar qué aporta cada carrera. Hay 32 cátedras menos porque cuatro comisiones tenían tres versiones. Las 501 cátedras son el resultado previo a resolver nombres y revisar las internacionales. Los 1.247 nombres SIU distintos se conservan.

- **CB020, comisión 04.** Civil, Industrial y Petróleo incluyen a Aguirre, Auliel, Duriez y Sánchez Aliva. Electrónica, Mecánica y Química incluyen a los tres primeros. Queda una cátedra con los cuatro.
- **CB022, comisión 02.** Hay cuatro docentes en común. Una versión suma a Stagnani y otra a Argüelles. Quedan los seis. Mostrá el aviso «Las carreras publicaron listas diferentes. Juntamos los docentes de ambas versiones». Esto permite detectar posibles reemplazos entre capturas.
- **Comisiones para mirar en detalle.** CB022 tiene las 02, 03, 09 y 10. CB040 tiene las 01, 01B, 02, 03, 04, 06, 07 y 07B.

### Cuando la unión deja a un docente en dos comisiones

En CB020 del 1C2026, [Civil](../packages/parser-siu/src/fixtures/civil-1C-2026.txt#L1001) ubica a Prario en la 12 y [Mecánica](../packages/parser-siu/src/fixtures/mecanica-1C-2026.txt#L668) en la 11. Ambas comisiones se dictan martes y jueves de 14 a 17. La unión conserva a Prario en las dos, aunque ninguna de esas ofertas lo publica así. Este riesgo también existe cuando una lista es subconjunto de otra.

| Docente de CB020 | Civil, Industrial y Petróleo | Mecánica | Superposición de horarios  |
| ---------------- | ---------------------------- | -------- | -------------------------- |
| Prario           | 12                           | 11       | Martes y jueves de 14 a 17 |
| Strusiat         | SP                           | 05       | Martes de 10 a 12          |
| Messegue Buisan  | 18                           | 09       | Ninguna                    |
| Gómez Toba       | 17                           | 15       | Ninguna                    |

**Aviso propuesto.** Buscá dos ofertas de distintas carreras que publiquen las mismas dos comisiones ordinarias de la materia y el cuatri. Si una ubica al docente solo en la primera y la otra solo en la segunda, y ninguna de las ofertas lo muestra en ambas, señalá el caso. Agrupá los avisos por materia y nombre SIU normalizado. Priorizá los cruces de horario. La coincidencia horaria es un indicio, porque el SIU publica los horarios de la comisión y puede haber docentes que solo dicten una parte.

En los seis archivos de ejemplo, tomando el último cuatri por materia, esta regla señala **16 docentes**. Son 4 de CB020, 6 de CB022 y 6 de CB040. En 10 casos se superponen horarios. Stagnani, por ejemplo, figura en la 02 o en la 09 de CB022 según la carrera. La fecha de recepción sirve como contexto si se registra en el futuro. Por sí sola no permite saber cuándo se copió el SIU ni qué listado es correcto.

> **Posible cambio de comisión · CB020 · Prario**  
> La unión lo incluye en la 11 y la 12. Los horarios coinciden.  
> Civil, Industrial y Petróleo lo publican en la 12. Mecánica lo publica en la 11.  
> **Ver listas originales** · **Mantener la unión**

El aviso es informativo. Mantené la unión acordada y evitá elegir una carrera automáticamente por fecha o por mayoría. Si una misma oferta ya incluye al docente en ambas comisiones, puede ser una participación legítima. En [TB024, 2C2026](../packages/parser-siu/src/fixtures/informatica-2C-2026.txt#L1697), Echevarría dicta la 03 y además integra la 04 con Ramos y Colombo. Las dos cátedras se conservan.

Si coincide solo el número y cambia el resto del nombre, mostrá la posible correspondencia para revisar. En [CB051, 1C2026](../packages/parser-siu/src/fixtures/informatica-1C-2026.txt#L1119), la 08 figura con Cavaliere en el encabezado de Informática y con Balzarotti en otras carreras. Ambas listas de docentes indican únicamente a Balzarotti, así que la regla de equipos idénticos ya produce una sola cátedra.

### Cómo comparar los recuentos

En los cinco archivos que contienen 1C2026, al aislar ese cuatri aparecen 32 nombres de comisión con diferencias, incluidos los dos de TC013 (ordinaria e internacional). Si se excluye la internacional de TC013 quedan 31. En esas siete materias se pasa de 110 cátedras a 75 con la unión. Al sumar Informática 2C2026 y elegir el cuatri más reciente por materia quedan 27 comisiones con diferencias en los archivos de ejemplo. Las 28 de la tabla corresponden a los diez envíos locales. Los conteos describen lo que propone el algoritmo antes de la revisión.

## 2. Revisar posibles errores de escritura del SIU

En CB040, comisión 02, [Civil](../packages/parser-siu/src/fixtures/civil-1C-2026.txt#L1600) publica `ORTIZ TATIANA AYLEN` e [Industrial](../packages/parser-siu/src/fixtures/industrial-1C-2026.txt#L1935) publica `ORTIZ TATIANA AYELEN`. Difieren en una letra. La unión literal deja dos entradas de Ortiz. La [revisión actual](../apps/actualizador-siu/src/model/revision/revision.ts#L948) impide elegir el mismo docente dos veces y conviene mantener esa protección.

**Usá la comparación aproximada (_fuzzy matching_) para pedir una decisión.** La comparación entre dos nombres SIU entrantes es un paso distinto de buscar candidatos en la base.

- Compará nombres normalizados distintos dentro de la misma comisión. Como primera regla, buscá pares con igual cantidad de palabras, todas iguales salvo una, y una inserción, eliminación, sustitución o intercambio de letras contiguas en esa palabra. Para limitar el ruido, empezá con palabras de al menos cuatro letras. Calibrá con los casos revisados.
- Mostrá las carreras de origen, los roles y los colegas en común. Que ambos nombres aparezcan juntos en una misma lista es evidencia a favor de que sean personas distintas. Un parecido textual nunca basta para unirlos automáticamente.
- Señalá la materia en la lista lateral. En el detalle, antes de elegir candidatos, mostrá las dos grafías y resaltá la diferencia. Si hay una posible duplicación sin decidir, dejá pendiente esa materia. El resto se puede aplicar.

> **Posible error en el nombre SIU · CB040 · Comisión 02**
>
> Civil · ORTIZ TATIANA AYLEN  
> Industrial · ORTIZ TATIANA AY**E**LEN
>
> ¿Son la misma persona?  
> **Es la misma persona** · **Son personas distintas** · **Revisar después**

Al elegir **Es la misma persona**, pedí seleccionar cuál de las dos grafías conservar como nombre SIU y mostrá el vínculo existente si lo hay. Resolvé una sola vez el vínculo, el alta o la copia. Conservá ambas grafías como evidencia en la revisión y recalculá el rol, los integrantes y la cantidad de cátedras. Si ambas grafías ya tienen vínculos distintos, apartá el caso para revisar esos vínculos sin mover reseñas automáticamente.

Al elegir **Son personas distintas**, conservá ambas y exigí destinos distintos. La decisión se puede deshacer antes de aplicar. Si solo se guarda durante la revisión, el aviso reaparecerá al preparar la misma oferta. Para evitarlo, guardá la decisión por materia y par de grafías y consultala antes de evaluar si la materia está al día.

### Nombres pendientes de designación

En [CB001, comisión 08A](../packages/parser-siu/src/fixtures/civil-1C-2026.txt#L428), aparece `PEREYRA A DESIGNAR` en cuatro carreras y en Mecánica falta esa entrada. El texto también figura en CB002 del 1C2026 y en CB001 y CB003 del [2C2025 de Petróleo](../packages/parser-siu/src/fixtures/petroleo-2C-2025-y-1C-2026.txt#L468). Al elegir el cuatri más reciente por materia entre los seis archivos, estas entradas quedan fuera.

Propongo separar las entradas que terminan en las palabras `A DESIGNAR` antes de construir los conjuntos de docentes, buscar candidatos o sugerir altas. Mostrá «El SIU indica que falta designar a un docente» con el texto original y la comisión. Conservá a quienes sí están identificados, incluidos otros docentes de apellido Pereyra. Si no queda nadie en la materia, aplicá la protección de la sección 4.

## 3. Entender las comisiones internacionales

El SIU a veces publica una inscripción separada para estudiantes internacionales. Puede ser otro cupo para la misma clase. El texto copiado permite ver indicios, pero no siempre alcanza para determinarlo.

En [TB115, Introducción a la Ingeniería Mecánica](../packages/parser-siu/src/fixtures/mecanica-1C-2026.txt#L773), el SIU publica estas dos filas.

| Comisión                               | Horario          | Cupo        | Docentes                                                        |
| -------------------------------------- | ---------------- | ----------- | --------------------------------------------------------------- |
| Curso 1                                | Sábado de 9 a 13 | Sin definir | Fernández, Crescentini, Bianchi, Devoto, Scoppa y **Seisdedos** |
| Curso para Estudiantes Internacionales | Sábado de 9 a 13 | 3           | Fernández, Crescentini, Bianchi, Devoto y Scoppa                |

Si aplicás esa oferta, el sitio mostraría dos cátedras porque falta Seisdedos en la segunda lista. La unión entre carreras no resuelve este caso. Los nombres de comisión son distintos y las dos filas aparecen en la misma oferta.

En la base local hay diez cátedras que solo provienen de comisiones con «Internacionales» o con sufijo `i`. En nueve hay otra comisión con los mismos días y horarios. El significado de `i` es una hipótesis que conviene verificar.

| Coincidencia con otra comisión                                       | Materias                                 |
| -------------------------------------------------------------------- | ---------------------------------------- |
| Mismos horarios y todos los docentes de la variante están en la otra | TA047, TA161, TB067, TB115, TB119, TB125 |
| Mismos horarios y algunos docentes distintos en ambas                | TA134, TB088, TC005                      |
| Sin coincidencia exacta de horarios                                  | TB065                                    |

**Hay otro caso que el horario no detecta.** En [TB024 del 1C2026](../packages/parser-siu/src/fixtures/informatica-1C-2026.txt#L1523), Podberezski, Buchwald y Echevarría aparecen en tres comisiones distintas. La internacional tiene cinco cupos, horario sin definir y a los tres juntos. Hoy se deduciría una cuarta cátedra. Podría ser una inscripción común a las tres. También ocurre en [TB023](../packages/parser-siu/src/fixtures/informatica-1C-2026.txt#L1204), [TB025](../packages/parser-siu/src/fixtures/informatica-1C-2026.txt#L1240) y [TC017](../packages/parser-siu/src/fixtures/informatica-1C-2026.txt#L940).

En los archivos de ejemplo hay 12 cátedras exclusivas de comisiones internacionales si se mira solo 1C2026. Al incorporar Informática 2C2026 y seleccionar por materia quedan cinco, incluida [TA047](../packages/parser-siu/src/fixtures/informatica-2C-2026.txt#L747), donde a la 01i le faltan Golmar y Caliz Blanco. Los cuatro ejemplos anteriores corresponden al cuatrimestre previo.

**Propuesta para la primera versión.** Si una variante tiene el mismo horario y comparte docentes con otra comisión, mostrá «Posible cupo internacional para la misma cursada» con ambas listas. Si no tiene horario definido y reúne docentes de varias comisiones ordinarias con equipos distintos, mostrá «Posible inscripción común a varias comisiones» y detallá de cuáles provienen. Si los equipos son idénticos ya se agrupan por la regla general. Cuando difieran, conservá las propuestas hasta que se decida cómo tratarlas. No descartes una comisión por la palabra «Internacionales» o por la letra `i`.

## 4. Evitar que una oferta incompleta deje la materia sin cátedras

Se reprodujo con dos cátedras activas del 1C2026 y una oferta del 2C2026 con solo condicionales, «Sin docentes» o un encabezado de materia sin comisiones. [La revisión](../apps/actualizador-siu/src/model/revision/revision.ts#L764) considera que no quedan docentes por resolver y la planificación propone desactivar las dos. En las 283 materias locales no apareció ninguna sin cátedras utilizables.

- **En la revisión**, si una materia con oferta queda con cero cátedras utilizables, excluila del contador de resueltas y de la planificación. Mostrá «No encontramos comisiones con docentes. Conservamos la última oferta aplicada». Si nunca se aplicó una oferta, conservá la visualización de las equivalencias.
- **En el servidor**, exigí al menos una cátedra y al menos un docente por cátedra en [el esquema de planificación con oferta](../apps/actualizador-siu/src/model/aplicacion/aplicacion.ts#L50). Rechazá los datos vacíos antes de escribir. Mantené independiente la actualización de solo nombres.
- **Al aplicar**, no cambies las cátedras ni el cuatrimestre de la materia apartada. Las demás materias resueltas siguen disponibles. No mezcles cátedras de dos cuatrimestres para completar huecos.

Esta protección cubre la pérdida total. Si la oferta trae una sola comisión válida y omite las demás, todavía puede haber bajas legítimas o una copia parcial. Como aviso adicional, conviene mostrar cuántas cátedras se desactivarían y cuáles son.

## 5. Conservar las subcomisiones y avisar si faltan docentes

[Redes, TA048, 2C2026](../packages/parser-siu/src/fixtures/informatica-2C-2026.txt#L1499) debe seguir mostrando dos cátedras. La 01 reúne a Álvarez Hamelin, López Pecora, Horn, Balbiano y Scodelaro porque el SIU agrupa las prácticas 01A y 01B bajo la misma comisión. La 03 reúne a Volpi, Giorgi y Llasat. En 1C2026 el SIU publicaba las prácticas como comisiones distintas. Respetá la estructura de cada oferta.

En [Análisis Matemático II, CB001](../packages/parser-siu/src/fixtures/informatica-2C-2026.txt#L398), la práctica 05B de Maulhardt tiene horarios y menciona a Monzón en el encabezado, pero el campo de docentes dice «Sin docentes».

> **Faltan docentes en la práctica 05B**  
> El SIU publicó «MAULHARDT/MONZON» sin una lista de docentes. La cátedra incluye a quienes figuran en la teórica y en la práctica 05A.

Detectá la omisión **antes** de [juntar las subcomisiones](../apps/actualizador-siu/src/model/preparacion/preparacion.ts#L259). La comisión principal puede estar vacía si sus docentes figuran en las subcomisiones. Evitá alertar por esa estructura normal. Si solo una práctica dice «Sin docentes», el aviso es informativo. No des de alta a nadie a partir del encabezado. Si toda la materia queda vacía, aplicá la protección de la sección 4.

### Detectar pérdidas parciales al leer el texto

El [parser](../packages/parser-siu/src/parser.ts#L22) reconoce `Docentes: …` y `Turno: … Docentes: …`. Si una subcomisión llega como `Cupo / insc.: 63 / 76 Docentes: …`, no reconoce la lista. Se puede reproducir con una copia del [archivo de Informática del 2C2026](../packages/parser-siu/src/fixtures/informatica-2C-2026.txt#L40) reemplazando el salto de línea entre el cupo y los docentes por un espacio en sus 59 subcomisiones. Es una variante simulada. El archivo original se lee bien.

| Materia                           | Cátedras originales | Con cupo y docentes en una línea |
| --------------------------------- | ------------------: | -------------------------------: |
| CB001                             |                  14 |                                5 |
| CB002                             |                  14 |                                7 |
| TA048                             |                   2 |                                1 |
| TB023                             |                   4 |                                3 |
| TB024                             |                   4 |                                3 |
| **Toda la oferta de Informática** |             **119** |                          **100** |

La preparación pierde 19 cátedras, incluida la 01 de Redes. Las cinco materias retienen alguna, así que el control de cero cátedras deja pasar este caso.

1. Reconocé las tres formas del campo en una comisión o subcomisión. Compará las listas, roles y horarios resultantes contra los del archivo original.
2. Distinguí `Sin docentes` explícito de un campo ausente o ilegible. Si falta el campo esperado en una comisión sin subcomisiones o en una práctica o teórica, marcá un error de lectura y apartá esa materia de la aplicación hasta revisar el texto. Conservá las cátedras activas. Si dice `Sin docentes`, seguí el criterio de Maulhardt.
3. Revisá las subcomisiones antes de juntarlas. Excluí las condicionales y señalá las internacionales con el mismo criterio que en la sección 3. Si una carrera publica 01A y 01B por separado y otra las anida bajo la 01 en el mismo cuatri, avisá de la diferencia de estructura. No infieras parentesco solo por la numeración.

## 6. Recibir ofertas con varios cuatrimestres

El [formulario](../apps/sitio-web/src/lib/ofertas.ts#L12) elige el primer cuatrimestre que reconoce. El [actualizador](../apps/actualizador-siu/src/server/preparar.ts#L133) lee todos los que aparecen en el contenido. En [Petróleo](../packages/parser-siu/src/fixtures/petroleo-2C-2025-y-1C-2026.txt#L26), el texto comienza en 2C2025 y sigue con 1C2026. La fila quedó etiquetada como 2C2025. La preparación ya usa 1C2026 para 24 materias que de otro modo tendrían información anterior o faltarían.

**Cambio propuesto para futuros envíos.** Usá el máximo por año y número entre los cuatrimestres reconocidos, sin importar el orden ni los cursos de verano. Usá esa misma etiqueta para validar, detectar ofertas repetidas, guardar y mostrar el envío. Conservá el texto completo para que la preparación pueda elegir por materia. Rechazá encabezados sin materias y evitá interpretar cualquier número distinto de 1 como segundo cuatrimestre. Si ya existe otra oferta para el destino, revisá ambas antes de reemplazar algo.

Las otras dos filas erróneas no aportaban materias en la simulación. Agrimensura 1C2026 repetía las 48 materias y las comisiones de Informática 2C2026. Energía Eléctrica 1C2026 solo traía TA045, ajena a su plan vigente. Conviene advertir al recibir una copia idéntica bajo otra carrera o una oferta sin ninguna materia del plan. La coincidencia parcial con otro plan es normal.

### Evitar que un envío con varios cuatrimestres duplique otro

La clave de cada [tabla de ofertas](../packages/db/src/schema.ts#L129) identifica la carrera y el cuatri de la fila. El texto de otra fila puede incluir ese mismo cuatri. En una simulación con dos versiones de Petróleo 1C2026 que difieren en un docente de CB020, comisión 04, la preparación genera dos cátedras para esa comisión y marca la resolución como `unica` porque hay una sola carrera.

Antes de unir entre carreras, identificá los aportes por código de carrera y cuatri del contenido. Contá una sola vez las copias equivalentes. Si difieren en una materia, mostrá las versiones de esa carrera para elegir cuál usar en esa materia. Conservá las materias exclusivas y los demás cuatrimestres. La unión entre carreras se hace después de esta revisión.

## 7. Conservar los aportes al procesar ofertas

La [preparación](../apps/actualizador-siu/src/server/db/queries/ofertas.ts#L5) solo lee `oferta_comisiones_raw`. La [aplicación](../apps/actualizador-siu/src/server/aplicar.ts#L118) actualiza las materias, pero no registra la oferta procesada. En cambio, [`/planes`](../apps/sitio-web/src/server/db/queries/ofertas.ts#L59) consulta las dos tablas. Si la oferta procesada es del mismo cuatri o posterior, la recibida deja de verse como pendiente aunque se conserve su fila original.

**Riesgo al retirar una oferta correcta.** Si se aplica Civil, se retira su texto y luego llega Mecánica del mismo cuatri, la preparación pierde lo que aportaba solo Civil. Podría proponer bajas incluso si ambas ofertas son correctas. Además, si desaparece la única fuente del 2C2026 y queda una del 1C2026, [`estaAlDia`](../apps/actualizador-siu/src/model/preparacion/preparacion.ts#L229) detecta que los cuatrimestres difieren y permite volver a proponer el anterior. El problema nace en la preparación aunque la aplicación respete exactamente el cuatri revisado.

**Propuesta.** Mantené el cuatri que viene de la revisión, como se acordó. En la preparación, compará el cuatri elegido con la última actualización de la materia. Si es anterior, avisá y conservá lo activo. Si es igual, permití incorporar aportes de otras carreras.

- Para seguir usando la lectura actual, conservá disponibles los textos correctos. Antes de retirarlos, asegurate de que la preparación pueda reconstruir los aportes desde las ofertas procesadas. Verificá primero el formato y la cobertura de `contenido` en JSON. Aplicá la deduplicación de la sección 6 y elegí el cuatri por materia.
- Registrá una oferta como procesada cuando cada materia que corresponda actualizar haya sido aplicada, ya esté al día o haya sido superada por una oferta posterior aplicada. Una aplicación parcial debe dejar visibles los pendientes. Revalidá el estado de `/planes` cuando corresponda.
- El SQL de este documento solo corrige tres envíos puntuales. No implementa el procesamiento ni el archivo de ofertas.

## 8. Otros controles propuestos

- **Roles.** En CB040, comisión 01, Irianni aparece como jefe de trabajos prácticos en Civil y como profesor adjunto en Mecánica. Conservá el rol de mayor prioridad según la regla actual y mostrá la diferencia si cambia el rol que usa el sitio. En una prueba con `Profesora Adjunta` y `Jefa de Trabajos Prácticos`, [el mapeo](../apps/actualizador-siu/src/model/roles.ts#L15) devuelve `null`. La [aplicación](../apps/actualizador-siu/src/server/db/queries/catedras.ts#L42) puede sobrescribir un rol conocido. Reconocé esas variantes. Ante un rol desconocido, avisá y conservá el que ya esté registrado para ese docente en esa cátedra.
- **Alta de materias.** El [formulario](../apps/sitio-web/src/lib/ofertas.ts#L26) normaliza la carrera y el [alta](../apps/actualizador-siu/src/server/db/queries/materias.ts#L72) busca el nombre exacto. Usá el código de carrera ya identificado para asociar el plan vigente. Si falta un plan esperado, mostrá el problema antes de confirmar el alta.
- **Cuatrimestres desconocidos.** En una prueba, `2026 - 3er Bimestre` se interpretó como 2C2026. Reconocé explícitamente primer y segundo cuatrimestre, mantené el tratamiento separado de verano y descartá los demás bloques sin atribuir sus materias al cuatri anterior.

## Pruebas de aceptación

| Caso                                                                  | Resultado esperado                                                                                               |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Invertir el orden de las diez ofertas                                 | Mismos cuatrimestres y conjuntos de docentes por materia.                                                        |
| Dos versiones de una comisión y una versión anterior con otro docente | Una sola cátedra con la unión del último cuatrimestre. Se conserva el mejor rol por docente.                     |
| Dos comisiones con igual equipo después de la unión                   | Una cátedra con ambos nombres de comisión. Si una tercera tiene un subconjunto de docentes, se mantiene aparte.  |
| CB040, comisión 02                                                    | La revisión destaca AYLEN y AYELEN. Al confirmar una persona queda una sola entrada de Ortiz. Se puede deshacer. |
| TB115 y TB065                                                         | TB115 muestra la posible coincidencia. TB065 queda separada.                                                     |
| Materia ausente, vacía o solo con condicionales                       | No hay bajas ni cambio de cuatrimestre. Una planificación vacía enviada directamente al servidor se rechaza.     |
| Redes y Maulhardt                                                     | TA048 mantiene dos cátedras. CB001 indica que falta la lista de la 05B.                                          |
| Petróleo en cualquiera de los dos órdenes, con o sin verano           | El formulario identifica 1C2026 y la preparación conserva ambos cuatrimestres para elegir por materia.           |

### Pruebas adicionales

| Caso                                                                | Resultado esperado                                                                                                                        |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Prario en CB020 y Echevarría en TB024                               | La unión conserva ambos aportes. Solo Prario dispara el aviso de posible cambio de comisión.                                              |
| `CURSO:01`, `CURSO 01`, `CURSO 01i` y `CURSO 01B`                   | Entre carreras coinciden los dos primeros. Se conservan los sufijos de los otros dos.                                                     |
| `PEREYRA A DESIGNAR` junto a un docente identificado                | Se muestra el aviso y solo se propone vincular al docente identificado.                                                                   |
| TB024 internacional del 1C2026                                      | Se señala la posible inscripción común aun sin horario definido.                                                                          |
| Informática 2C2026 con los campos en una línea                      | Se obtienen las mismas 119 cátedras que en el original, con las dos de Redes. Si se borra el campo de una práctica, se aparta la materia. |
| Dos textos de una carrera que incluyen el mismo cuatri              | Las copias iguales cuentan una vez. Las diferencias se revisan antes de la unión entre carreras.                                          |
| Civil procesada y Mecánica recibida para el mismo cuatri            | La preparación conserva los aportes exclusivos de Civil. Un cuatri anterior al ya aplicado se señala en la preparación.                   |
| Rol desconocido, carrera con distinta acentuación y tercer bimestre | Se conserva el rol conocido, el alta se asocia al plan correcto y el bimestre queda fuera.                                                |

## SQL para local y remoto

Los bloques apuntan a PostgreSQL con el esquema del [paquete de base de datos](../packages/db/src/schema.ts#L129). Solo modifican `oferta_comisiones_raw`. No ejecutan la actualización del SIU ni cambian cátedras, docentes, reseñas u ofertas procesadas.

**Usá cada entorno por separado.** Primero corré la consulta de control. Antes de confirmar, guardá un respaldo privado de las filas afectadas con su contenido completo. El texto puede incluir datos del estudiante que lo envió. No lo subas al repositorio.

Las huellas SHA-256 corresponden al contenido exacto observado en local. Una copia distinta, incluso con otros saltos de línea, queda intacta. En remoto, si alguna huella difiere, revisá el contenido de esa fila en privado antes de decidir si corresponde corregirla. No quites el filtro de huella.

### A. Control previo y posterior

```sql
WITH objetivos(carrera, anio, numero) AS (
    VALUES
        ('Ingeniería en Agrimensura', 2026, 1),
        ('Ingeniería en Energía Eléctrica', 2026, 1),
        ('Ingeniería en Petróleo', 2025, 2),
        ('Ingeniería en Petróleo', 2026, 1)
)
SELECT o.carrera, o.anio, o.numero,
       c.codigo IS NOT NULL AS existe_carrera,
       q.codigo IS NOT NULL AS existe_cuatrimestre,
       r.codigo_carrera IS NOT NULL AS recibida,
       p.codigo_carrera IS NOT NULL AS procesada,
       encode(sha256(convert_to(r.contenido, 'UTF8')), 'hex') AS huella
FROM objetivos o
LEFT JOIN public.carrera c ON c.nombre = o.carrera
LEFT JOIN public.cuatrimestre q ON (q.anio, q.numero) = (o.anio, o.numero)
LEFT JOIN public.oferta_comisiones_raw r
    ON (r.codigo_carrera, r.codigo_cuatrimestre) = (c.codigo, q.codigo)
LEFT JOIN public.oferta_comisiones p
    ON (p.codigo_carrera, p.codigo_cuatrimestre) = (c.codigo, q.codigo)
ORDER BY o.carrera, o.anio, o.numero;
```

En la copia local analizada figuran las tres filas de origen como recibidas y ninguna de las cuatro como procesada. El destino de Petróleo existe como cuatrimestre y está libre. Verificá estos datos en cada entorno.

### B. Corregir la etiqueta de Petróleo

Este bloque conserva el texto completo. La primera ejecución termina en `ROLLBACK`. Si devuelve únicamente Petróleo, 2026, 1 y el control previo coincide, volvé a ejecutar el bloque completo cambiando el último `ROLLBACK` por `COMMIT`. Si devuelve cero filas, revisá la consulta A. Puede estar corregido, faltar el cuatrimestre, haber otra oferta en destino o diferir el contenido.

```sql
BEGIN;
SET LOCAL lock_timeout = '3s';

UPDATE public.oferta_comisiones_raw AS r
SET codigo_cuatrimestre = destino.codigo
FROM public.carrera AS c, public.cuatrimestre AS origen, public.cuatrimestre AS destino
WHERE c.nombre = 'Ingeniería en Petróleo'
  AND r.codigo_carrera = c.codigo
  AND r.codigo_cuatrimestre = origen.codigo
  AND (origen.anio, origen.numero) = (2025, 2)
  AND (destino.anio, destino.numero) = (2026, 1)
  AND encode(sha256(convert_to(r.contenido, 'UTF8')), 'hex')
      = 'd518779236853e9e37531e51955cb02fc3712163c44ef2269328d31cc6806587'
  AND NOT EXISTS (
      SELECT 1 FROM public.oferta_comisiones_raw otra
      WHERE otra.codigo_carrera = c.codigo
        AND otra.codigo_cuatrimestre = destino.codigo
  )
  AND NOT EXISTS (
      SELECT 1 FROM public.oferta_comisiones p
      WHERE p.codigo_carrera = c.codigo
        AND p.codigo_cuatrimestre IN (origen.codigo, destino.codigo)
  )
RETURNING c.nombre, destino.anio, destino.numero;

ROLLBACK;
```

### C. Retirar las dos ofertas incorrectas

Este bloque **borra** las filas que coincidan con carrera, cuatrimestre y huella si no hay una oferta procesada de esa carrera y cuatrimestre. Cada fila se evalúa por separado. Revisá lo que devuelve antes de reemplazar `ROLLBACK` por `COMMIT` y ejecutar de nuevo el bloque completo. En la copia local analizada se esperan Agrimensura y Energía Eléctrica del 1C2026.

```sql
BEGIN;
SET LOCAL lock_timeout = '3s';

WITH incorrectas(carrera, huella) AS (
    VALUES
        ('Ingeniería en Agrimensura',
         'b551d1519369252314aa398e2752a87083a0875fca90d5e532fd6b61cbd95ffe'),
        ('Ingeniería en Energía Eléctrica',
         'fb4a89684bd2ce07740ec3ed3a2d5003c20922892a62a46a1f93b80881cc46b4')
)
DELETE FROM public.oferta_comisiones_raw AS r
USING incorrectas AS i, public.carrera AS c, public.cuatrimestre AS q
WHERE c.nombre = i.carrera
  AND r.codigo_carrera = c.codigo
  AND r.codigo_cuatrimestre = q.codigo
  AND (q.anio, q.numero) = (2026, 1)
  AND encode(sha256(convert_to(r.contenido, 'UTF8')), 'hex') = i.huella
  AND NOT EXISTS (
      SELECT 1 FROM public.oferta_comisiones p
      WHERE p.codigo_carrera = c.codigo AND p.codigo_cuatrimestre = q.codigo
  )
RETURNING c.nombre, q.anio, q.numero;

ROLLBACK;
```

### D. Comprobar el resultado

Volvé a correr A. Si se confirmaron ambas correcciones, entre las cuatro filas consultadas solo debería figurar como recibida Petróleo 1C2026, con la misma huella que antes tenía 2C2025. Repetir los bloques no debería afectar filas.

Si el sitio ya tenía en caché la tabla de `/planes`, usá el [endpoint de revalidación](../apps/sitio-web/src/app/api/revalidate/route.ts) del entorno correspondiente con una solicitud `POST` autenticada y el cuerpo `{"ofertas":true}`. El estado de Petróleo puede seguir diciendo «Procesando» hasta que se registre la oferta procesada. Corregir la etiqueta únicamente cambia el cuatrimestre de la oferta recibida.
