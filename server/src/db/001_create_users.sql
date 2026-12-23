CREATE TABLE IF NOT EXISTS users (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email VARCHAR(254) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Existing accounts predate name collection. Registration requires a name going forward.
ALTER TABLE users ADD COLUMN IF NOT EXISTS name VARCHAR(120);
