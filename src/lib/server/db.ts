// src/lib/server/db.ts
import { Pool } from 'pg'

declare global {
  // eslint-disable-next-line no-var
  var __pgPool: Pool | undefined
  // eslint-disable-next-line no-var
  var __pgPoolId: string | undefined
}

/**
 * Ajusta estos valores si quieres más o menos agresivo.
 * - statement_timeout: mata queries que duren demasiado
 * - lock_timeout: mata esperas por locks
 * - idle_in_transaction_session_timeout: mata transacciones “abiertas” sin uso
 */
const PG_STATEMENT_TIMEOUT = process.env.PG_STATEMENT_TIMEOUT ?? '10s'
const PG_LOCK_TIMEOUT = process.env.PG_LOCK_TIMEOUT ?? '5s'
const PG_IDLE_TX_TIMEOUT = process.env.PG_IDLE_TX_TIMEOUT ?? '10s'

function createPool() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error('DATABASE_URL is not set')

  const pool = new Pool({
    connectionString,
    ssl: { rejectUnauthorized: false },

    // tamaño del pool
    max: Number(process.env.PG_POOL_MAX ?? 10),

    // timeouts de conexión
    idleTimeoutMillis: Number(process.env.PG_IDLE_TIMEOUT_MS ?? 10_000),
    connectionTimeoutMillis: Number(process.env.PG_CONN_TIMEOUT_MS ?? 5_000),

    // ✅ si tu pg lo soporta (pg >= 8.7 aprox), recicla conexiones para evitar “conexión zombie”
    // si tu versión no lo soporta, no pasa nada: TS lo acepta porque es runtime,
    // pero si te llega a dar problema de typings, te doy el fix.
    ...(process.env.PG_MAX_USES
      ? { maxUses: Number(process.env.PG_MAX_USES) }
      : { maxUses: 7_500 }),
  } as any)

  // ✅ aplica settings por conexión (esto es lo que evita “pegados” infinitos)
  pool.on('connect', client => {
    client.query(`SET statement_timeout = '${PG_STATEMENT_TIMEOUT}'`).catch(() => {})
    client.query(`SET lock_timeout = '${PG_LOCK_TIMEOUT}'`).catch(() => {})
    client.query(`SET idle_in_transaction_session_timeout = '${PG_IDLE_TX_TIMEOUT}'`).catch(() => {})
  })

  // ✅ evita que un error del pool mate el proceso
  pool.on('error', err => {
    console.error('[PG POOL ERROR]', err)
  })

  return pool
}

// ✅ SIEMPRE cachear (prod y dev)
export const pool: Pool = global.__pgPool ?? createPool()
global.__pgPool = pool

// (opcional) id para ver si se está recreando
global.__pgPoolId = global.__pgPoolId ?? Math.random().toString(36).slice(2, 10)
export const pgPoolId = global.__pgPoolId
