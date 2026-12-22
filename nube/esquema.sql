-- Una tarjeta del cielo. Nada identifica a quien la hizo.
CREATE TABLE IF NOT EXISTS tarjetas (
  id TEXT PRIMARY KEY,
  mensaje TEXT NOT NULL,
  autor TEXT NOT NULL,
  dibujo TEXT,
  color INTEGER NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aprobada', 'rechazada')),
  creada TEXT NOT NULL,
  revisada TEXT
);
CREATE INDEX IF NOT EXISTS por_estado ON tarjetas (estado, creada);
