-- El actualizador viejo copiaba los docentes de las equivalencias a la materia nueva aunque no
-- tuviera cátedras propias. Esas copias no están en ninguna cátedra, así que el sitio nunca las
-- mostró: los alumnos siguieron comentando a los originales y las copias quedaron congeladas. Se
-- descartan solo si un original de una equivalencia, con el mismo nombre, tiene todos sus
-- comentarios y calificaciones. Las que juntan los de varias equivalencias se conservan.
CREATE TEMP TABLE copia_sin_uso AS
SELECT c.codigo
FROM docente c
WHERE NOT EXISTS (SELECT 1 FROM catedra_docente cd WHERE cd.codigo_docente = c.codigo)
	AND EXISTS (
		SELECT 1
		FROM equivalencia q
		JOIN docente o ON o.codigo_materia = q.codigo_materia_plan_anterior AND o.nombre = c.nombre
		WHERE q.codigo_materia_plan_vigente = c.codigo_materia
			AND NOT EXISTS (
				SELECT 1
				FROM comentario cc
				WHERE cc.codigo_docente = c.codigo
					AND NOT EXISTS (
						SELECT 1
						FROM comentario co
						WHERE co.codigo_docente = o.codigo
							AND co.contenido = cc.contenido
							AND co.codigo_cuatrimestre = cc.codigo_cuatrimestre
					)
			)
			AND NOT EXISTS (
				SELECT 1
				FROM calificacion_dolly kc
				WHERE kc.codigo_docente = c.codigo
					AND NOT EXISTS (
						SELECT 1
						FROM calificacion_dolly ko
						WHERE ko.codigo_docente = o.codigo
							AND (
								ko.acepta_critica, ko.asistencia, ko.buen_trato, ko.claridad,
								ko.clase_organizada, ko.cumple_horarios, ko.fomenta_participacion,
								ko.panorama_amplio, ko.responde_mails
							) = (
								kc.acepta_critica, kc.asistencia, kc.buen_trato, kc.claridad,
								kc.clase_organizada, kc.cumple_horarios, kc.fomenta_participacion,
								kc.panorama_amplio, kc.responde_mails
							)
					)
			)
	);

DELETE FROM comentario WHERE codigo_docente IN (SELECT codigo FROM copia_sin_uso);
DELETE FROM calificacion_dolly WHERE codigo_docente IN (SELECT codigo FROM copia_sin_uso);
DELETE FROM docente WHERE codigo IN (SELECT codigo FROM copia_sin_uso);

DROP TABLE copia_sin_uso;
