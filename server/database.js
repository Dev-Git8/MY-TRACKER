import pg from 'pg'

const schema = `
  CREATE TABLE IF NOT EXISTS daybook_users (
    id uuid PRIMARY KEY,
    email text UNIQUE NOT NULL,
    password_hash text NOT NULL,
    auth_version integer NOT NULL DEFAULT 1,
    planner jsonb NOT NULL,
    revision integer NOT NULL DEFAULT 0,
    reset_digest text UNIQUE,
    reset_expires bigint
  );
  CREATE TABLE IF NOT EXISTS daybook_sessions (
    id uuid PRIMARY KEY,
    owner uuid NOT NULL REFERENCES daybook_users(id) ON DELETE CASCADE,
    auth_version integer NOT NULL,
    expires bigint NOT NULL
  );
  CREATE INDEX IF NOT EXISTS session_expiry ON daybook_sessions(expires);
  CREATE TABLE IF NOT EXISTS daybook_attempts (
    bucket text PRIMARY KEY,
    attempts integer NOT NULL,
    expires bigint NOT NULL
  );
  CREATE INDEX IF NOT EXISTS attempt_expiry ON daybook_attempts(expires);
  ALTER TABLE daybook_users
    ADD COLUMN IF NOT EXISTS cover jsonb,
    ADD COLUMN IF NOT EXISTS cover_revision integer NOT NULL DEFAULT 0;
`

export async function connect(url, directory) {
  if (url) {
    const pool = new pg.Pool({connectionString:url, max:4, connectionTimeoutMillis:8000, idleTimeoutMillis:15000})
    pool.on('error', () => console.error('A PostgreSQL connection closed unexpectedly.'))
    // An already provisioned production database only needs a read/write role.
    const {rows}=await pool.query(`SELECT to_regclass('public.daybook_users') AS users,
      to_regclass('public.daybook_sessions') AS sessions, to_regclass('public.daybook_attempts') AS attempts,
      (SELECT count(*) FROM information_schema.columns WHERE table_schema='public'
        AND table_name='daybook_users' AND column_name IN ('cover','cover_revision')) AS cover_columns`)
    if(!rows[0].users || !rows[0].sessions || !rows[0].attempts || Number(rows[0].cover_columns)!==2) await pool.query(schema)
    return {query: (sql,params)=>pool.query(sql,params), close:()=>pool.end()}
  }
  const {PGlite} = await import('@electric-sql/pglite')
  const db = new PGlite(directory)
  await db.exec(schema)
  return db
}
