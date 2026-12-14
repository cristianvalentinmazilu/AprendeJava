-- Un registro por código personal. Solo se guarda la huella (SHA-256) del código, nunca el código.
-- WITHOUT ROWID: la clave es la propia tabla, así cada guardado cuenta como una sola fila escrita.
CREATE TABLE progreso (
  hash TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  rev INTEGER NOT NULL,
  used_at INTEGER NOT NULL
) WITHOUT ROWID;
