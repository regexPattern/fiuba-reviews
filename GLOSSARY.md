# FIUBA Reviews

Sitio donde los estudiantes de la FIUBA califican y comentan a los docentes de cada materia, junto con las herramientas que mantienen al día qué docentes y cátedras dictan cada materia según lo que publica la facultad.

## Lenguaje

### Estructura académica

**Cuatrimestre**:
Período lectivo de la facultad, identificado por su número (1 o 2) y su año. Se abrevia «cuatri». Los cursos de verano no son cuatrimestres.
_Evitar_: período, semestre

**Carrera**:
Una de las ingenierías que ofrece la facultad.
_Evitar_: título

**Plan**:
Plan de estudios de una carrera: el conjunto de materias que hay que aprobar para recibirse, identificado por su año. Incluye materias obligatorias y electivas. Cada carrera tiene un único plan vigente.
_Evitar_: currícula, programa

**Materia**:
Asignatura identificada por su código. Una misma materia puede pertenecer a varios planes, como las materias comunes a todas las ingenierías.
_Evitar_: asignatura, curso

**Equivalencia**:
Relación entre una materia de un plan vigente y una materia de un plan anterior a la que reemplaza. Una materia nueva puede reemplazar a varias anteriores.
_Evitar_: correlativa

**Docente**:
Representación de una persona en una **Materia** concreta, a la que se asocian sus **Reseñas**. Una misma persona puede figurar como docente en varias materias, incluso si son equivalentes entre sí.
_Evitar_: profesor, profe

**Nombre corto**:
Forma breve con la que se conoce a un docente, muchas veces solo el apellido o un nombre de pila. Es el único nombre que tienen los docentes heredados de Dolly.
_Evitar_: nombre, alias, apodo

**Nombre completo**:
Nombres y apellidos de un docente, generados a partir de su nombre SIU. Es como se presenta al docente.
_Evitar_: nombre real, nombre oficial

**Nombre SIU**:
Nombre de un docente tal como lo publica el SIU.
_Evitar_: nombre oficial

**Vínculo**:
Asociación entre un docente ya registrado y su nombre SIU. Hace falta porque los docentes heredados de Dolly solo tienen nombre corto.
_Evitar_: emparejamiento, match

**Copia**:
**Docente** de una **Materia** del plan vigente creado a partir del docente de una de sus **Equivalencias** al reconocer que corresponden a la misma persona. La copia conserva las **Reseñas** del docente de origen y, desde ese momento, cada docente recibe sus propias reseñas.
_Evitar_: migración

**Cátedra**:
Grupo de docentes de una misma materia que la dictan juntos, identificado por el conjunto exacto de sus docentes: si cambia un docente, es otra cátedra. Un docente suele pertenecer a una sola cátedra, pero puede pertenecer a varias de su materia.
_Evitar_: curso, comisión

**Cátedra activa**:
Cátedra que figura en la oferta más reciente de su materia. Si una materia no aparece en una oferta, sus cátedras activas siguen siéndolo.
_Evitar_: cátedra vigente, cátedra actual

**Nombre de cátedra**:
Los nombres cortos de sus docentes unidos por guiones, de mayor a menor rol, como «González-Amoreo-Petrovich».
_Evitar_: título de cátedra

### Reseñas

**Reseña**:
Lo que un estudiante deja sobre un docente: una calificación, con o sin comentario.
_Evitar_: review, opinión, evaluación

**Calificación**:
Puntajes del 1 al 5 que recibe un docente en un conjunto fijo de criterios, como claridad o buen trato.
_Evitar_: puntuación, nota, voto

**Comentario**:
Texto libre sobre un docente, asociado al cuatrimestre en que se cursó.
_Evitar_: opinión, review

**Dolly**:
El sitio anterior de reseñas de docentes de la FIUBA, del que provienen los comentarios y calificaciones históricos.
_Evitar_: Dolly FIUBA

### Fuente oficial

**SIU**:
Portal oficial de la facultad donde se publica, por carrera y cuatrimestre, la oferta de comisiones.
_Evitar_: SU, Guaraní

**Oferta**:
Lo que publica el SIU para una carrera en un cuatrimestre: las materias que se dictan, con sus comisiones y docentes.
_Evitar_: listado, oferta académica

**Oferta procesada**:
Oferta cuyo envío tiene al menos una materia resuelta y ninguna pendiente entre todos los cuatrimestres que incluye. El actualizador conserva el texto original para combinarlo con futuras ofertas de otras carreras.

**Comisión**:
Unidad en la que el SIU publica el dictado de una materia, con sus docentes y horarios. Las cátedras se deducen de las comisiones: el sitio no las muestra, pero la API las incluye para dar los horarios de cada cátedra. Si varias carreras publican la misma comisión, se unen sus docentes.
_Evitar_: curso

### Actualizador

**Actualización**:
Incorporación de una o varias ofertas del SIU al sitio, que pasa por preparación, revisión y aplicación.
_Evitar_: corrida, sincronización, importación

**Preparación**:
Etapa de la actualización que interpreta las ofertas, deduce las cátedras de cada materia y busca candidatos para cada nombre SIU.
_Evitar_: procesamiento, parseo

**Revisión**:
Etapa de la actualización en la que el administrador resuelve lo que la preparación no pudo decidir sola.
_Evitar_: validación, confirmación

**Planificación**:
Conjunto de cambios que la actualización decide hacer sobre una materia: qué docentes vincular, copiar o dar de alta y qué cátedras activar, crear o desactivar.
_Evitar_: plan

**Aplicación**:
Etapa final de la actualización, en la que lo decidido pasa a formar parte del sitio.
_Evitar_: guardado, commit

**Resolución**:
Cómo se combinan las cátedras de una materia que aparece en las ofertas de varias carreras: única (una sola carrera), iguales (todas listan las mismas), unión (difieren y se suman) o conflicto (una misma comisión con docentes distintos según la carrera, que se unen en una sola cátedra).
_Evitar_: estrategia, fusión

**Materia no identificada**:
Materia de un plan vigente de la que se conoce el nombre pero no el código, registrada con un código provisorio (XX seguido de tres dígitos) hasta que aparece en una oferta. No se muestra en el sitio.
_Evitar_: placeholder, materia pendiente

**Materia sin oferta**:
Materia de un plan vigente que todavía no apareció en ninguna oferta. Mientras tanto se muestran las cátedras de sus equivalencias, salvo que sea una materia no identificada.
_Evitar_: materia sin actualizar, materia vacía

**Materia al día**:
Materia cuya oferta más reciente ya está aplicada: no tiene nada por resolver y volver a aplicarla no cambiaría nada. La revisión la muestra, pero la aplicación no la toca.
_Evitar_: materia resuelta, materia completa

**Sincronización de códigos**:
Reemplazo del código provisorio de una materia no identificada por el real cuando una oferta trae una materia con el mismo nombre, o al vincularlas manualmente en la revisión.
_Evitar_: cambio de código, parche, corrección de código

**Candidato**:
**Docente** ya registrado, de la misma **Materia** o de una de sus **Equivalencias**, que podría corresponder a la persona identificada por un **Nombre SIU**. Cuando al candidato le falta ese dato, se compara su **Nombre corto** con el nombre publicado.
_Evitar_: sugerencia, match

**Colegas en común**:
Docentes que comparten una **Cátedra** con el **Nombre SIU** en la **Oferta** y que también figuran junto al **Candidato** en cátedras registradas en la base, sean activas o históricas.

**Mención**:
Aparición en un **Comentario** de un **Candidato** de alguna palabra del **Nombre SIU**, o de su diminutivo. Suma al puntaje del candidato solo si esa palabra no está en su **Nombre corto**.

**Alta**:
Registro de un docente o materia nuevos, cuando ninguno existente les corresponde.
_Evitar_: creación, inserción

**Revínculo**:
Cambio del nombre SIU de un docente ya vinculado, cuando el SIU pasa a publicar a la misma persona con otro nombre. Sigue siendo el mismo docente, con sus reseñas y su fecha de vínculo, pero su nombre completo se vuelve a generar.
_Evitar_: renombre

**Fecha de vínculo**:
Momento en que un docente quedó vinculado a su nombre SIU. Las reseñas posteriores se dejaron sobre la persona con ese nombre SIU.
_Evitar_: fecha de enlace

**Transferencia de vínculo**:
Corrección de un vínculo equivocado: el nombre SIU pasa del docente al que se vinculó por error al docente correcto.
_Evitar_: desvínculo, revinculación

**Reasignación**:
Parte opcional de una transferencia de vínculo: las reseñas dejadas desde la fecha de vínculo pasan al docente correcto, y las anteriores se quedan donde estaban.
_Evitar_: migración, movimiento de reseñas
