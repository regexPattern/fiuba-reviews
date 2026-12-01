-- El SIU cargó a "PAYVA MATIAS ALEJANDRO" en la cátedra de Musso en lugar de Pablo Hernán Paiva,
-- JTP desde 1C2025, y lo corrigió después. Los comentarios del docente son de Paiva:
-- https://github.com/regexPattern/fiuba-reviews/issues/42
UPDATE docente
SET nombre = 'Paiva', nombre_siu = 'paiva pablo hernan', rol = 'jefe de trabajos prácticos'
WHERE codigo = '406f5908-39c3-4172-b371-38d865451124' AND nombre_siu = 'payva matias alejandro';
