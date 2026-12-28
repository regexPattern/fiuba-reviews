# Cómo resolver las cátedras a partir de las ofertas del SIU

Esta especificación describe cómo combinar las ofertas que recibe el formulario y cómo revisar las cátedras en el actualizador. La revisión del 25 de diciembre de 2026 tomó como referencia la versión `df321f7`. Los ejemplos de errores y los resultados de las simulaciones corresponden a esa versión.

La primera simulación usó diez envíos de la base local. Las demás pruebas usaron los [seis archivos de ejemplo del SIU](../packages/parser-siu/src/fixtures/) y variantes en memoria. Cada recuento indica qué muestra se usó.

## Orden de trabajo propuesto

1. Evitá que los errores de lectura y las ofertas vacías den de baja cátedras.
2. Uní los docentes por comisión. Avisá si un docente cambia de comisión según la carrera o si hay dudas sobre un nombre.
3. Antes de archivar ofertas, verificá que la preparación pueda reconstruir todos los aportes.

## Decisiones y alcance

| Tema                              | Decisión                                                                                                                                                                                           |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cuatrimestre                      | Elegí el cuatrimestre más reciente de cada materia entre todas las carreras. Excluí el verano. Si falta la materia, conservá sus cátedras activas. Al aplicar, usá el cuatrimestre de la revisión. |
| Misma comisión en varias carreras | Reuní a todos los docentes aunque una carrera reemplace a uno por otro. Conservá el origen de cada lista para revisar las diferencias.                                                             |
| Subcomisiones                     | Mantené juntas la teórica y las prácticas que el SIU agrupa en una comisión. Avisá si faltan datos.                                                                                                |
| Oferta sin cátedras utilizables   | Conservá las cátedras activas y dejá la materia pendiente.                                                                                                                                         |
| Posibles errores de escritura     | Usá la comparación aproximada para que el administrador decida si los nombres corresponden a la misma persona. Los umbrales y los mensajes son propuestas.                                         |
| Comisiones internacionales        | Mostrá las coincidencias en la revisión. Queda por decidir cuándo corresponden a la misma cursada.                                                                                                 |
| Ofertas incorrectas               | Corregí la etiqueta de Petróleo y retirá las dos ofertas erróneas. Hacé ambas correcciones fuera de las migraciones.                                                                               |

## 1. Unir por comisión antes de deducir las cátedras

En `df321f7`, [la preparación](https://github.com/regexPattern/fiuba-reviews/blob/df321f74a3145d6370f16addc2861af826bedf10/apps/actualizador-siu/src/model/preparacion/preparacion.ts#L300) agrupaba las comisiones por conjunto de docentes. Si dos carreras publicaban listas distintas para la misma comisión, el actualizador proponía dos cátedras. La etiqueta `conflicto` señalaba la diferencia, pero el administrador podía aplicar ambas.

### Orden de las operaciones

1. Para cada código de materia, elegí el cuatrimestre más reciente según el par `(año, número)`. Reuní los aportes de todas las carreras de ese cuatrimestre. Si una carrera tiene varios envíos, seguí la sección 6. Mantené las exclusiones de materias, condicionales y coordinadores.
2. Antes de juntar las subcomisiones, guardá en la preparación los datos de cada aporte. Incluí la carrera, la comisión, la subcomisión si existe, los horarios, los nombres SIU y los roles publicados.
3. Agrupá las versiones de cada comisión por su nombre completo dentro de la materia y el cuatrimestre. La simulación comparó el texto literal. Para agrupar y detectar conflictos, propongo ignorar las diferencias de mayúsculas, espacios y dos puntos después de `CURSO`. Así coinciden `CURSO:01`, `Curso: 01` y `CURSO 01`. Conservá el texto original. Al comparar, respetá los sufijos de `01i`, `01A` o `01B` y el resto del nombre. Si dos filas del mismo envío quedan con la misma clave, mostrá ambas para revisar si corresponden a la misma comisión. Hacé lo mismo si los horarios son incompatibles.
4. Reuní a los docentes de cada grupo. Normalizá las tildes, los espacios y las mayúsculas. Conservá el rol de mayor prioridad de cada docente dentro de esa cátedra. Si faltan datos o hay nombres sospechosos, presentá los avisos de las secciones siguientes.
5. Agrupá las comisiones con idéntico conjunto de docentes. Recalculá las cátedras después de resolver las variantes de nombres. Al aplicar, reutilizá la cátedra por el conjunto exacto de códigos de docente, según [la planificación](https://github.com/regexPattern/fiuba-reviews/blob/df321f74a3145d6370f16addc2861af826bedf10/apps/actualizador-siu/src/model/aplicacion/catedras.ts#L51).
6. Mostrá en la revisión de qué comisiones proviene cada cátedra. Si hubo diferencias entre carreras, permití desplegar las listas originales. Mantené la unión aunque ninguna carrera haya publicado la lista completa.

### Resultados de los diez envíos locales

| Materia                                      | Sin unión | Con unión | Comisiones con diferencias | Uniones sin una versión completa |
| -------------------------------------------- | --------: | --------: | -------------------------: | -------------------------------: |
| CB020 · Física de los Sistemas de Partículas |        26 |        15 |                         11 |                                0 |
| CB022 · Electricidad y Magnetismo            |        18 |        10 |                          8 |                                4 |
| CB040 · Química Básica                       |        23 |        10 |                          9 |                                8 |
| Otras 280 materias                           |       466 |       466 |                          0 |                                0 |
| **Total**                                    |   **533** |   **501** |                     **28** |                           **12** |

En las 28 comisiones con diferencias, todas las carreras coinciden en el nombre, los días y los horarios. En 16, una carrera publicó la lista completa de docentes. En las otras 12, hace falta revisar qué aporta cada carrera.

La unión reduce el total en 32 cátedras porque cuatro comisiones tenían tres versiones. Las 501 cátedras conservan los 1.247 nombres SIU distintos. Todavía falta resolver las variantes de nombres y revisar las comisiones internacionales.

- **CB020, comisión 04.** Civil, Industrial y Petróleo incluyen a Aguirre, Auliel, Duriez y Sánchez Aliva. Electrónica, Mecánica y Química incluyen a los tres primeros. Queda una cátedra con los cuatro.
- **CB022, comisión 02.** Hay cuatro docentes en común. Una versión suma a Stagnani y otra a Argüelles. Quedan los seis. Mostrá el aviso "Las carreras publicaron listas diferentes. Juntamos los docentes de ambas versiones". Compará las dos listas para detectar posibles reemplazos entre envíos.
- Revisá las comisiones 02, 03, 09 y 10 de CB022 y las comisiones 01, 01B, 02, 03, 04, 06, 07 y 07B de CB040.

### Cuando la unión deja a un docente en dos comisiones

En CB020 del 1C2026, [Civil](../packages/parser-siu/src/fixtures/civil-1C-2026.txt#L1010) ubica a Prario en la 12 y [Mecánica](../packages/parser-siu/src/fixtures/mecanica-1C-2026.txt#L668) en la 11. Ambas comisiones se dictan martes y jueves de 14 a 17. La unión conserva a Prario en las dos, aunque ninguna de esas ofertas lo publica así. Este riesgo también existe cuando una lista es subconjunto de otra.

| Docente de CB020 | Civil, Industrial y Petróleo | Mecánica | Superposición de horarios  |
| ---------------- | ---------------------------- | -------- | -------------------------- |
| Prario           | 12                           | 11       | Martes y jueves de 14 a 17 |
| Strusiat         | SP                           | 05       | Martes de 10 a 12          |
| Messegue Buisan  | 18                           | 09       | Ninguna                    |
| Gómez Toba       | 17                           | 15       | Ninguna                    |

Para detectar un posible cambio de comisión, compará dos ofertas de carreras distintas que incluyan las mismas dos comisiones ordinarias de una materia en el mismo cuatrimestre. Si una ubica al docente solo en la primera y la otra solo en la segunda, mostrá un aviso. Omitilo si alguna oferta incluye al docente en ambas.

Agrupá los avisos por materia y nombre SIU normalizado. Mostrá primero los casos con horarios superpuestos. El SIU publica el horario de la comisión y algunos docentes solo dictan una parte. La superposición por sí sola no confirma el cambio.

Al elegir el último cuatrimestre por materia en los seis archivos de ejemplo, la regla señala a 16 docentes. Hay 4 de CB020, 6 de CB022 y 6 de CB040. En 10 casos se superponen los horarios. Stagnani, por ejemplo, figura en la 02 o en la 09 de CB022 según la carrera.

Si más adelante registrás la fecha de recepción, mostrala en la revisión. Esa fecha no indica cuándo se copió la oferta del SIU ni cuál de las listas es correcta.

> **Posible cambio de comisión · CB020 · Prario**  
> La unión lo incluye en la 11 y la 12. Los horarios coinciden.  
> Civil, Industrial y Petróleo lo publican en la 12. Mecánica lo publica en la 11.  
> **Ver listas originales** · **Mantener la unión**

Mantené la unión. El aviso no cambia el resultado. No elijas una carrera por fecha ni por mayoría. Si una misma oferta ya incluye al docente en ambas comisiones, puede ser una participación legítima. En [TB024, 2C2026](../packages/parser-siu/src/fixtures/informatica-2C-2026.txt#L1697), Echevarría dicta la 03 e integra la 04 con Ramos y Colombo. Las dos cátedras se conservan.

Si coincide solo el número y cambia el resto del nombre, mostrá la posible correspondencia para revisar. En [CB051, 1C2026](../packages/parser-siu/src/fixtures/informatica-1C-2026.txt#L1119), la 08 figura con Cavaliere en el encabezado de Informática y con Balzarotti en otras carreras. En ambas listas de docentes figura solo Balzarotti. Por eso el actualizador propone una sola cátedra.

### Cómo comparar los recuentos

Los recuentos dependen de la muestra y corresponden al resultado previo a la revisión.

- En los cinco archivos con datos del 1C2026, si tomás solo ese cuatrimestre, hay 32 nombres de comisión con diferencias. El total incluye la comisión ordinaria y la internacional de TC013. Si excluís la internacional, quedan 31. En las siete materias, la unión reduce el total de 110 cátedras a 75.
- Si agregás Informática del 2C2026 y elegís el cuatrimestre más reciente de cada materia, quedan 27 comisiones con diferencias.
- En los diez envíos locales de la tabla hay 28 comisiones con diferencias.

## 2. Revisar posibles errores de escritura del SIU

En CB040, comisión 02, [Civil](../packages/parser-siu/src/fixtures/civil-1C-2026.txt#L1600) publica `ORTIZ TATIANA AYLEN` e [Industrial](../packages/parser-siu/src/fixtures/industrial-1C-2026.txt#L1935) publica `ORTIZ TATIANA AYELEN`. Difieren en una letra. La unión literal deja dos entradas de Ortiz. La [revisión](https://github.com/regexPattern/fiuba-reviews/blob/df321f74a3145d6370f16addc2861af826bedf10/apps/actualizador-siu/src/model/revision/revision.ts#L948) impedía elegir dos veces al mismo docente. Mantené esa restricción.

Compará los nombres SIU de la oferta entre sí antes de buscar candidatos en la base. Usá la comparación aproximada para pedirle al administrador que resuelva las dudas.

- Normalizá los nombres de la misma comisión y compará los que sigan siendo distintos. Como primera regla, buscá pares con igual cantidad de palabras que difieran en una sola. Esa palabra debe tener al menos cuatro letras. Admití una inserción, una eliminación, una sustitución o un intercambio de letras contiguas. Ajustá la regla con los casos revisados.
- Mostrá las carreras de origen, los roles y los colegas en común. Si los dos nombres figuran juntos en una lista, pueden ser personas distintas. No los unas solo por el parecido.
- Marcá la materia en la lista lateral. Antes de elegir candidatos, mostrá las dos grafías y resaltá la diferencia. Mientras falte una decisión, dejá pendiente esa materia. El administrador puede aplicar el resto.

> **Posible error en el nombre SIU · CB040 · Comisión 02**
>
> Civil · ORTIZ TATIANA AYLEN  
> Industrial · ORTIZ TATIANA AY**E**LEN
>
> ¿Son la misma persona?  
> **Es la misma persona** · **Son personas distintas** · **Revisar después**

Si el administrador elige "Es la misma persona", pedile que elija qué grafía conservar como nombre SIU. Mostrá el vínculo existente si lo hay. Resolvé una sola vez el vínculo, el alta o la copia. Conservá ambas grafías en la revisión y recalculá el rol, los integrantes y la cantidad de cátedras.

Si cada grafía ya tiene un vínculo distinto, apartá el caso para revisar los vínculos. No muevas las reseñas automáticamente.

Si elige "Son personas distintas", conservá ambas grafías y exigí destinos distintos. Permití deshacer la decisión antes de aplicar.

Si guardás la decisión solo durante la revisión, el aviso reaparece al preparar la misma oferta. Para evitarlo, guardá la decisión por materia y par de grafías. Consultala antes de evaluar si la materia está al día.

### Nombres pendientes de designación

En [CB001, comisión 08A](../packages/parser-siu/src/fixtures/civil-1C-2026.txt#L428), cuatro carreras incluyen la entrada `PEREYRA A DESIGNAR`. Mecánica la omite. El texto también figura en CB002 del 1C2026 y en CB001 y CB003 del [2C2025 de Petróleo](../packages/parser-siu/src/fixtures/petroleo-2C-2025-y-1C-2026.txt#L468). Al elegir el cuatrimestre más reciente por materia entre los seis archivos, estas entradas quedan fuera.

Propongo separar las entradas que terminan en `A DESIGNAR` antes de construir los conjuntos de docentes, buscar candidatos o sugerir altas. Mostrá "El SIU indica que falta designar a un docente" con el texto original y la comisión. Conservá a quienes sí están identificados, incluidos otros docentes de apellido Pereyra. Si no queda nadie en la materia, aplicá la protección de la sección 4.

## 3. Entender las comisiones internacionales

El SIU a veces publica una inscripción aparte para estudiantes internacionales. Puede ser otro cupo para la misma clase. El texto de la oferta no siempre alcanza para confirmarlo.

En [TB115, Introducción a la Ingeniería Mecánica](../packages/parser-siu/src/fixtures/mecanica-1C-2026.txt#L773), el SIU publica estas dos filas.

| Comisión                               | Horario          | Cupo        | Docentes                                                        |
| -------------------------------------- | ---------------- | ----------- | --------------------------------------------------------------- |
| Curso 1                                | Sábado de 9 a 13 | Sin definir | Fernández, Crescentini, Bianchi, Devoto, Scoppa y **Seisdedos** |
| Curso para Estudiantes Internacionales | Sábado de 9 a 13 | 3           | Fernández, Crescentini, Bianchi, Devoto y Scoppa                |

Al aplicar esa oferta, el sitio mostraría dos cátedras porque falta Seisdedos en la segunda lista. La unión entre carreras no resuelve este caso. Los nombres de comisión son distintos y las dos filas aparecen en la misma oferta.

En la base local hay diez cátedras que solo provienen de comisiones con "Internacionales" o con sufijo `i`. En nueve casos hay otra comisión con los mismos días y horarios. Falta confirmar si el sufijo `i` indica un cupo internacional.

| Coincidencia con otra comisión                                       | Materias                                 |
| -------------------------------------------------------------------- | ---------------------------------------- |
| Mismos horarios y todos los docentes de la variante están en la otra | TA047, TA161, TB067, TB115, TB119, TB125 |
| Mismos horarios y algunos docentes distintos en ambas                | TA134, TB088, TC005                      |
| Sin coincidencia exacta de horarios                                  | TB065                                    |

En [TB024 del 1C2026](../packages/parser-siu/src/fixtures/informatica-1C-2026.txt#L1523), Podberezski, Buchwald y Echevarría aparecen en tres comisiones distintas. La internacional tiene cinco cupos, horario sin definir y a los tres juntos. En la simulación, el actualizador propuso una cuarta cátedra. La comisión internacional puede ser una inscripción común a las tres. También ocurre en [TB023](../packages/parser-siu/src/fixtures/informatica-1C-2026.txt#L1204), [TB025](../packages/parser-siu/src/fixtures/informatica-1C-2026.txt#L1240) y [TC017](../packages/parser-siu/src/fixtures/informatica-1C-2026.txt#L940).

En los archivos de ejemplo hay 12 cátedras exclusivas de comisiones internacionales si se mira solo 1C2026. Al incorporar Informática 2C2026 y seleccionar por materia quedan cinco, incluida [TA047](../packages/parser-siu/src/fixtures/informatica-2C-2026.txt#L747), donde a la 01i le faltan Golmar y Caliz Blanco. Los cuatro ejemplos anteriores corresponden al cuatrimestre previo.

### Avisos propuestos para la primera versión

- Si dos comisiones tienen el mismo horario y comparten docentes, mostrá ambas listas con el aviso "Posible cupo internacional para la misma cursada".
- Si la comisión internacional no tiene horario definido y reúne docentes de varias comisiones ordinarias con distintos integrantes, mostrá "Posible inscripción común a varias comisiones". Indicá de qué comisión viene cada docente.

Si los docentes coinciden, la regla general ya agrupa las comisiones. Si difieren, conservá las propuestas hasta que se decida cómo tratarlas. No descartes una comisión por la palabra "Internacionales" o por la letra `i`.

## 4. Evitar que una oferta incompleta deje la materia sin cátedras

La prueba partió de dos cátedras activas del 1C2026. La oferta del 2C2026 tenía solo condicionales, el texto "Sin docentes" o un encabezado de materia sin comisiones. En los tres casos, [la revisión](https://github.com/regexPattern/fiuba-reviews/blob/df321f74a3145d6370f16addc2861af826bedf10/apps/actualizador-siu/src/model/revision/revision.ts#L764) daba la materia por resuelta porque no quedaban docentes por identificar. La planificación proponía desactivar las dos cátedras. Las 283 materias de la base local tenían al menos una cátedra utilizable.

- Si una materia con oferta queda sin cátedras utilizables, excluila del recuento de materias resueltas y de la planificación. Mostrá "No encontramos comisiones con docentes. Conservamos la última oferta aplicada". Si nunca se aplicó una oferta, seguí mostrando las cátedras de las equivalencias.
- En el servidor, exigí al menos una cátedra y un docente por cátedra en [el esquema de planificación con oferta](https://github.com/regexPattern/fiuba-reviews/blob/df321f74a3145d6370f16addc2861af826bedf10/apps/actualizador-siu/src/model/aplicacion/aplicacion.ts#L50). Rechazá los datos vacíos antes de escribir en la base. Mantené aparte la actualización de solo nombres.
- Al aplicar el resto de las materias resueltas, conservá las cátedras y el cuatrimestre de la materia apartada. No combines cátedras de distintos cuatrimestres para completar una oferta.

Si la oferta incluye una sola comisión válida y omite las demás, el control no detecta la pérdida. El SIU puede haber dado de baja las otras comisiones o el estudiante puede haber copiado solo parte de la oferta. Mostrá cuántas cátedras se desactivarían y cuáles son.

## 5. Conservar las subcomisiones y avisar si faltan docentes

[Redes, TA048, 2C2026](../packages/parser-siu/src/fixtures/informatica-2C-2026.txt#L1499) debe seguir mostrando dos cátedras. La 01 reúne a Álvarez Hamelin, López Pecora, Horn, Balbiano y Scodelaro porque el SIU agrupa las prácticas 01A y 01B bajo la misma comisión. La 03 reúne a Volpi, Giorgi y Llasat. En 1C2026 el SIU publicaba las prácticas como comisiones distintas. Respetá la estructura de cada oferta.

En [Análisis Matemático II, CB001](../packages/parser-siu/src/fixtures/informatica-2C-2026.txt#L398), la práctica 05B de Maulhardt tiene horarios y menciona a Monzón en el encabezado, pero el campo de docentes dice "Sin docentes".

> **Faltan docentes en la práctica 05B**  
> El SIU publicó "MAULHARDT/MONZON" sin una lista de docentes. La cátedra incluye a quienes figuran en la teórica y en la práctica 05A.

Detectá la omisión antes de [juntar las subcomisiones](https://github.com/regexPattern/fiuba-reviews/blob/df321f74a3145d6370f16addc2861af826bedf10/apps/actualizador-siu/src/model/preparacion/preparacion.ts#L259). Si los docentes figuran en las subcomisiones, es normal que la comisión principal no tenga docentes. En ese caso, omití el aviso. Si solo una práctica dice "Sin docentes", avisá y permití aplicar la materia. No des de alta a nadie a partir del encabezado. Si toda la materia queda vacía, seguí la sección 4.

### Detectar pérdidas parciales al leer el texto

En `df321f7`, el [parser](https://github.com/regexPattern/fiuba-reviews/blob/df321f74a3145d6370f16addc2861af826bedf10/packages/parser-siu/src/parser.ts#L22) reconocía `Docentes: …` y `Turno: … Docentes: …`. Si una subcomisión tenía el formato `Cupo / insc.: 63 / 76 Docentes: …`, omitía la lista.

Para reproducir el error en esa versión, hacé una copia del [archivo de Informática del 2C2026](../packages/parser-siu/src/fixtures/informatica-2C-2026.txt#L40). En las 59 subcomisiones, reemplazá el salto de línea entre el cupo y los docentes por un espacio. El parser leía bien el archivo original.

| Materia                           | Cátedras originales | Con cupo y docentes en una línea |
| --------------------------------- | ------------------: | -------------------------------: |
| CB001                             |                  14 |                                5 |
| CB002                             |                  14 |                                7 |
| TA048                             |                   2 |                                1 |
| TB023                             |                   4 |                                3 |
| TB024                             |                   4 |                                3 |
| **Toda la oferta de Informática** |             **119** |                          **100** |

En la simulación, la preparación perdió 19 cátedras, incluida la 01 de Redes. Como las cinco materias conservaron al menos una cátedra, el control de la sección 4 no detectó el problema.

1. Reconocé las tres formas del campo en una comisión o subcomisión. Compará las listas, roles y horarios resultantes contra los del archivo original.
2. Si el campo de docentes dice `Sin docentes`, seguí el criterio de Maulhardt. Si falta o es ilegible en una comisión sin subcomisiones, una práctica o una teórica, marcá un error de lectura. Conservá las cátedras activas y apartá la materia hasta revisar el texto.
3. Revisá las subcomisiones antes de juntarlas. Excluí las condicionales y señalá las internacionales según la sección 3. Si una carrera publica 01A y 01B por separado y otra las agrupa bajo la 01 en el mismo cuatrimestre, avisá de la diferencia. La numeración por sí sola no indica si pertenecen a la misma comisión.

## 6. Recibir ofertas con varios cuatrimestres

El [formulario](../apps/sitio-web/src/lib/ofertas.ts) guarda el texto completo con el cuatrimestre más reciente que tenga materias. Deja afuera los cursos de verano. El [actualizador](../apps/actualizador-siu/src/server/ofertas-recibidas.ts) lee todos los cuatrimestres del texto y elige el más reciente por materia. Por ejemplo, el envío de [Petróleo](../packages/parser-siu/src/fixtures/petroleo-2C-2025-y-1C-2026.txt#L26) comienza en 2C2025 y sigue con 1C2026. Se registra con 1C2026 aunque incluya materias exclusivas del 2C2025.

En la simulación, dos envíos erróneos no aportaron materias. Agrimensura del 1C2026 repetía las 48 materias y las comisiones de Informática del 2C2026. Energía Eléctrica del 1C2026 solo incluía TA045, que no pertenece a su plan vigente. Avisá si recibís una copia idéntica bajo otra carrera o si ninguna materia pertenece al plan. Es normal que dos planes compartan algunas materias.

### Evitar que un envío con varios cuatrimestres duplique otro

La clave de la [tabla de ofertas](../packages/db/src/schema.ts#L143) identifica la carrera y el cuatrimestre de cada fila. El texto de otro envío de la misma carrera puede incluir ese cuatrimestre. La preparación cuenta una sola vez los aportes equivalentes. Si las versiones de una materia difieren, elegí una durante la revisión antes de unir los docentes de las distintas carreras. La elección vale para esa actualización. Si volvés a preparar los mismos textos, vas a tener que elegir de nuevo.

## 7. Conservar los aportes al procesar ofertas

`oferta_comisiones` guarda el texto original y la marca `procesada`. La [preparación](../apps/actualizador-siu/src/server/db/queries/ofertas.ts) lee todos los textos, incluidos los de ofertas procesadas. Así, cuando llega Mecánica para el mismo cuatrimestre que Civil, se conservan los docentes que publicó únicamente Civil. Las ofertas antiguas que perdieron su texto original conservan la carrera y el cuatrimestre para [`/planes`](../apps/sitio-web/src/server/db/queries/ofertas.ts).

El actualizador marca el envío como procesado si hay al menos una materia resuelta y ninguna pendiente entre todos sus cuatrimestres. Cuentan como resueltas las materias aplicadas, las que ya están al día y las que tienen una actualización posterior. Si aplicás solo una parte, los envíos que aún requieren revisión quedan pendientes. Cuando cambia la marca, el actualizador le pide al sitio que revalide las ofertas de `/planes`.

## 8. Otros controles propuestos

### Roles

En la comisión 01 de CB040, Irianni figura como jefe de trabajos prácticos en Civil y como profesor adjunto en Mecánica. Conservá el rol de mayor prioridad. Mostrá la diferencia si cambia el rol que usa el sitio.

En una prueba con `Profesora Adjunta` y `Jefa de Trabajos Prácticos`, [el mapeo](https://github.com/regexPattern/fiuba-reviews/blob/df321f74a3145d6370f16addc2861af826bedf10/apps/actualizador-siu/src/model/roles.ts#L15) devolvió `null`. La [aplicación](https://github.com/regexPattern/fiuba-reviews/blob/df321f74a3145d6370f16addc2861af826bedf10/apps/actualizador-siu/src/server/db/queries/catedras.ts#L42) podía sobrescribir un rol conocido. Reconocé esas variantes. Ante un rol desconocido, avisá y conservá el que ya esté registrado para ese docente en esa cátedra.

### Alta de materias

En la versión analizada, el [formulario](https://github.com/regexPattern/fiuba-reviews/blob/df321f74a3145d6370f16addc2861af826bedf10/apps/sitio-web/src/lib/ofertas.ts#L26) normalizaba el nombre de la carrera y el [alta](https://github.com/regexPattern/fiuba-reviews/blob/df321f74a3145d6370f16addc2861af826bedf10/apps/actualizador-siu/src/server/db/queries/materias.ts#L73) buscaba el nombre exacto. Usá el código de carrera ya identificado para asociar el plan vigente. Si falta un plan esperado, avisá antes de confirmar el alta.

### Cuatrimestres desconocidos

En una prueba, el parser interpretó `2026 - 3er Bimestre` como 2C2026. Reconocé solo el primer y el segundo cuatrimestre. Tratá el verano por separado. Descartá los demás bloques sin atribuir sus materias al cuatrimestre anterior.

## Pruebas de aceptación

| Caso                                                                  | Resultado esperado                                                                                                 |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Invertir el orden de las diez ofertas                                 | Cada materia conserva el cuatrimestre y el conjunto de docentes.                                                   |
| Dos versiones de una comisión y una versión anterior con otro docente | La unión del último cuatrimestre da una sola cátedra. Cada docente conserva su rol de mayor prioridad.             |
| Dos comisiones con igual equipo después de la unión                   | La cátedra incluye ambos nombres de comisión. Si una tercera tiene un subconjunto de docentes, se mantiene aparte. |
| CB040, comisión 02                                                    | La revisión destaca AYLEN y AYELEN. Al confirmar una persona queda una sola entrada de Ortiz. Se puede deshacer.   |
| TB115 y TB065                                                         | TB115 muestra la posible coincidencia. TB065 queda separada.                                                       |
| Materia ausente, vacía o solo con condicionales                       | No hay bajas ni cambio de cuatrimestre. El servidor rechaza una planificación vacía.                               |
| Redes y Maulhardt                                                     | TA048 mantiene dos cátedras. CB001 indica que falta la lista de la 05B.                                            |
| Petróleo en cualquiera de los dos órdenes, con o sin verano           | El formulario identifica 1C2026 y la preparación conserva ambos cuatrimestres para elegir por materia.             |

### Pruebas adicionales

| Caso                                                                | Resultado esperado                                                                                                                        |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Prario en CB020 y Echevarría en TB024                               | La unión conserva ambos aportes. Solo aparece el aviso de posible cambio de comisión para Prario.                                         |
| `CURSO:01`, `CURSO 01`, `CURSO 01i` y `CURSO 01B`                   | Entre carreras coinciden los dos primeros. Se conservan los sufijos de los otros dos.                                                     |
| `PEREYRA A DESIGNAR` junto a un docente identificado                | Se muestra el aviso y solo se propone vincular al docente identificado.                                                                   |
| TB024 internacional del 1C2026                                      | Se señala la posible inscripción común aun sin horario definido.                                                                          |
| Informática 2C2026 con los campos en una línea                      | Se obtienen las mismas 119 cátedras que en el original, con las dos de Redes. Si se borra el campo de una práctica, se aparta la materia. |
| Dos textos de una carrera que incluyen el mismo cuatrimestre        | Las copias iguales cuentan una vez. Las diferencias se revisan antes de la unión entre carreras.                                          |
| Civil procesada y Mecánica recibida para el mismo cuatrimestre      | La preparación conserva los aportes exclusivos de Civil. Un cuatrimestre anterior al ya aplicado se señala en la preparación.             |
| Rol desconocido, carrera con distinta acentuación y tercer bimestre | Se conserva el rol conocido, el alta se asocia al plan correcto y el bimestre queda fuera.                                                |
