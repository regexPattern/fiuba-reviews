# FIUBA Reviews

En FIUBA Reviews, los estudiantes de la FIUBA dejan reseñas sobre los docentes de cada materia. El actualizador usa las ofertas del SIU para mantener al día las cátedras y sus docentes.

## Lenguaje

### Estructura académica

#### Cuatrimestre

La facultad identifica cada cuatrimestre por su número, 1 o 2, y su año. La forma abreviada es "cuatri". Los cursos de verano no son cuatrimestres.

_Evitar_: período, semestre.

#### Carrera

Cada ingeniería que ofrece la facultad es una carrera.

_Evitar_: título.

#### Plan

El plan de estudios de una carrera indica qué materias obligatorias y electivas hay que aprobar para recibirse. El año identifica el plan de cada carrera. Cada carrera tiene un solo plan vigente.

_Evitar_: currícula, programa.

#### Materia

Cada materia tiene un código que la identifica. Una misma materia puede figurar en varios planes, como las que comparten todas las ingenierías.

_Evitar_: asignatura, curso.

#### Equivalencia

Una equivalencia relaciona una materia del plan vigente con la que reemplaza en un plan anterior. Una materia nueva puede reemplazar a varias.

_Evitar_: correlativa.

#### Docente

El sitio registra a cada persona como docente de una materia y asocia sus reseñas a ese registro. Si la misma persona dicta varias materias, figura como docente en cada una, aunque sean equivalentes.

_Evitar_: profesor, profe.

#### Nombre corto

Es el nombre por el que los estudiantes conocen al docente. Suele ser el apellido o un nombre de pila. Es el único nombre que tenían los docentes de Dolly.

_Evitar_: nombre, alias, apodo.

#### Nombre completo

El sitio muestra al docente con sus nombres y apellidos. El actualizador genera el nombre completo a partir del nombre SIU.

_Evitar_: nombre real, nombre oficial.

#### Nombre SIU

Es el nombre del docente tal como lo publica el SIU.

_Evitar_: nombre oficial.

#### Vínculo

El vínculo asocia a un docente registrado con su nombre SIU. Hace falta porque Dolly solo guardaba el nombre corto.

_Evitar_: emparejamiento, match.

#### Copia

Si la misma persona dicta una materia del plan vigente y una de sus equivalencias, el actualizador puede copiar al docente de la materia anterior a la nueva. La copia conserva las reseñas de origen. A partir de ahí, cada docente recibe sus propias reseñas.

_Evitar_: migración.

#### Cátedra

Una cátedra reúne a los docentes que dictan juntos una materia. El conjunto exacto de docentes la identifica. Si cambia un integrante, es otra cátedra. Un docente suele integrar una sola cátedra, aunque puede participar en varias de la misma materia.

_Evitar_: curso, comisión.

#### Cátedra activa

Una cátedra está activa si figura en la oferta más reciente de su materia. Si una oferta posterior omite la materia, sus cátedras siguen activas.

_Evitar_: cátedra vigente, cátedra actual.

#### Nombre de cátedra

El sitio une con guiones los nombres cortos de los docentes, ordenados por rol de mayor a menor prioridad. Un ejemplo es "González-Amoreo-Petrovich".

_Evitar_: título de cátedra.

### Reseñas

#### Reseña

Cuando un estudiante deja una reseña sobre un docente, lo califica y puede agregar un comentario.

_Evitar_: review, opinión, evaluación.

#### Calificación

El estudiante le da al docente un puntaje del 1 al 5 en cada criterio de una lista fija que incluye claridad y buen trato.

_Evitar_: puntuación, nota, voto.

#### Comentario

El estudiante escribe un texto libre sobre el docente e indica en qué cuatrimestre cursó.

_Evitar_: opinión, review.

#### Dolly

Dolly era el sitio de reseñas de docentes de la FIUBA. FIUBA Reviews conserva sus comentarios y calificaciones.

_Evitar_: Dolly FIUBA.

### Fuente oficial

#### SIU

La facultad publica en este portal oficial la oferta de comisiones de cada carrera y cuatrimestre.

_Evitar_: SU, Guaraní.

#### Oferta

La oferta de una carrera indica qué materias se dictan en un cuatrimestre. El SIU detalla las comisiones y los docentes de cada materia.

_Evitar_: listado, oferta académica.

#### Oferta procesada

El actualizador marca una oferta como procesada si el envío tiene al menos una materia resuelta y ninguna pendiente entre todos los cuatrimestres que incluye. Conserva el texto original para combinarlo con futuras ofertas de otras carreras.

#### Comisión

Los estudiantes se inscriben en una comisión de una materia. El SIU publica sus docentes y horarios. Si varias carreras publican la misma comisión, el actualizador reúne a todos sus docentes. A partir de las comisiones deduce las cátedras. El sitio muestra las cátedras y la API incluye también las comisiones con sus horarios.

_Evitar_: curso.

### Actualizador

#### Actualización

Una actualización incorpora una o más ofertas del SIU al sitio. Las etapas son preparación, revisión y aplicación.

_Evitar_: corrida, sincronización, importación.

#### Preparación

El actualizador interpreta las ofertas, deduce las cátedras de cada materia y busca candidatos para cada nombre SIU.

_Evitar_: procesamiento, parseo.

#### Revisión

El administrador revisa los resultados de la preparación y resuelve los casos pendientes.

_Evitar_: validación, confirmación.

#### Planificación

La planificación detalla los cambios previstos para una materia. Indica qué docentes vincular, copiar o dar de alta y qué cátedras activar, crear o desactivar.

_Evitar_: plan.

#### Aplicación

En la última etapa de la actualización, el actualizador guarda en la base los cambios que aprobó el administrador.

_Evitar_: guardado, commit.

#### Resolución

La resolución indica cómo combinar las cátedras de una materia según las ofertas de las carreras.

- En la resolución "única", solo una carrera ofrece la materia.
- En "iguales", todas las carreras publican las mismas cátedras.
- En "unión", las carreras publican cátedras distintas y el actualizador las reúne.
- En "conflicto", las carreras publican docentes distintos para la misma comisión. El actualizador los reúne en una sola cátedra.

_Evitar_: estrategia, fusión.

#### Materia no identificada

De esta materia del plan vigente se conoce el nombre, pero falta el código real. Hasta que aparezca en una oferta, el actualizador usa un código provisorio que empieza con `XX` y termina en tres dígitos. El sitio no muestra la materia.

_Evitar_: placeholder, materia pendiente.

#### Materia sin oferta

Esta materia del plan vigente todavía no apareció en ninguna oferta. El sitio muestra las cátedras de sus equivalencias, salvo que sea una materia no identificada.

_Evitar_: materia sin actualizar, materia vacía.

#### Materia al día

La última oferta de la materia ya se aplicó. No quedan decisiones pendientes y volver a aplicarla no cambiaría nada. La materia figura en la revisión y queda fuera de la aplicación.

_Evitar_: materia resuelta, materia completa.

#### Sincronización de códigos

El actualizador reemplaza el código provisorio de una materia no identificada por el real cuando el nombre coincide con el de la oferta. El administrador también puede vincular las materias durante la revisión para sincronizar los códigos.

_Evitar_: cambio de código, parche, corrección de código.

#### Candidato

Un candidato es un docente registrado que podría corresponder a la persona que figura en la oferta con un nombre SIU. Puede pertenecer a la misma materia o a una de sus equivalencias. Si todavía no tiene nombre SIU, el actualizador compara su nombre corto con el nombre publicado.

_Evitar_: sugerencia, match.

#### Colegas en común

Para cada nombre SIU, el actualizador busca a los docentes que comparten cátedra con esa persona en la oferta. Cuenta como colegas en común a quienes también comparten cátedra con el candidato en la base. La cátedra registrada puede ser activa o histórica.

#### Mención

Hay una mención cuando un comentario sobre el candidato incluye una palabra del nombre SIU o su diminutivo. Solo suma al puntaje si la palabra no figura en el nombre corto del candidato.

#### Alta

El actualizador registra un docente o una materia cuando no encuentra un registro que le corresponda.

_Evitar_: creación, inserción.

#### Revínculo

Si el SIU cambia el nombre de una persona ya vinculada, el actualizador reemplaza su nombre SIU y vuelve a generar el nombre completo. El docente conserva sus reseñas y su fecha de vínculo.

_Evitar_: renombre.

#### Fecha de vínculo

Indica cuándo quedó vinculado un docente a su nombre SIU. Las reseñas posteriores corresponden a la persona que figuraba con ese nombre.

_Evitar_: fecha de enlace.

#### Transferencia de vínculo

Si el administrador detecta un vínculo equivocado, puede pasar el nombre SIU del docente al que se vinculó por error al docente correcto.

_Evitar_: desvínculo, revinculación.

#### Reasignación

Al transferir un vínculo, el administrador puede pasar al docente correcto las reseñas que recibió el otro desde la fecha de vínculo. Las reseñas anteriores quedan en el registro original.

_Evitar_: migración, movimiento de reseñas.
