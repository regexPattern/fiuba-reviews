ALTER TABLE oferta_comisiones_raw ADD COLUMN procesada boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE oferta_comisiones_raw ALTER COLUMN contenido DROP NOT NULL;--> statement-breakpoint
ALTER TABLE oferta_comisiones_raw ADD CONSTRAINT oferta_comisiones_contenido_check CHECK (procesada OR contenido IS NOT NULL);--> statement-breakpoint
-- /planes necesita la carrera y el cuatrimestre aunque ya no exista el texto original del SIU.
INSERT INTO oferta_comisiones_raw (codigo_carrera, codigo_cuatrimestre, procesada)
SELECT codigo_carrera, codigo_cuatrimestre, true FROM oferta_comisiones
ON CONFLICT (codigo_carrera, codigo_cuatrimestre) DO UPDATE SET procesada = true;--> statement-breakpoint
DROP TABLE oferta_comisiones;--> statement-breakpoint
ALTER TABLE oferta_comisiones_raw RENAME TO oferta_comisiones;--> statement-breakpoint
ALTER TABLE oferta_comisiones RENAME CONSTRAINT oferta_comisiones_raw_pkey TO oferta_comisiones_pkey;--> statement-breakpoint
ALTER TABLE oferta_comisiones RENAME CONSTRAINT oferta_comisiones_raw_codigo_carrera_fkey TO oferta_comisiones_codigo_carrera_fkey;--> statement-breakpoint
ALTER TABLE oferta_comisiones RENAME CONSTRAINT oferta_comisiones_raw_codigo_cuatrimestre_fkey TO oferta_comisiones_codigo_cuatrimestre_fkey;
