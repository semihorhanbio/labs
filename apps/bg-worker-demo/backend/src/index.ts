import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import pg from 'pg'
import Redis from 'ioredis'

const db = new pg.Pool({
  connectionString: process.env.DATABASE_URL ?? 'postgres://app:app@localhost:5432/app',
})
const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379')

const app = new Hono()
app.use('*', cors())

// 1) Create a job: save to Postgres, then push its id to the Redis queue.
app.post('/jobs', async (c) => {
  const { text } = await c.req.json<{ text: string }>()
  const { rows } = await db.query(
    'INSERT INTO jobs (text) VALUES ($1) RETURNING *',
    [text],
  )
  await redis.lpush('jobs', String(rows[0].id)) // the queue
  return c.json(rows[0], 201)
})

// 2) List jobs: the frontend polls this to see status changes.
app.get('/jobs', async (c) => {
  const { rows } = await db.query('SELECT * FROM jobs ORDER BY id DESC LIMIT 20')
  return c.json(rows)
})

serve({ fetch: app.fetch, port: 3000 }, () => console.log('API on :3000'))
