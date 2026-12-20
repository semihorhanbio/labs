import json
import os
import time

import psycopg2
import redis

r = redis.Redis.from_url(os.getenv("REDIS_URL", "redis://localhost:6379"), decode_responses=True)
db = psycopg2.connect(os.getenv("DATABASE_URL", "postgres://app:app@localhost:5432/app"))
db.autocommit = True


def set_status(job_id, status, result=None):
    with db.cursor() as cur:
        cur.execute(
            "UPDATE jobs SET status = %s, result = %s WHERE id = %s",
            (status, json.dumps(result) if result else None, job_id),
        )


def process(job_id):
    with db.cursor() as cur:
        cur.execute("SELECT text FROM jobs WHERE id = %s", (job_id,))
        (text,) = cur.fetchone()

    set_status(job_id, "processing")
    time.sleep(5)  # pretend this is slow work: AI call, PDF, image resize...
    words = text.split()
    set_status(job_id, "done", {"words": len(words), "chars": len(text)})


print("Worker waiting for jobs...")
while True:
    _, job_id = r.brpop("jobs")  # blocks until a job arrives
    try:
        process(int(job_id))
        print(f"job {job_id} done")
    except Exception as e:
        print(f"job {job_id} failed: {e}")
        set_status(int(job_id), "failed", {"error": str(e)})
