import { useEffect, useState } from 'react'

const API = 'http://localhost:3000'

export default function App() {
  const [text, setText] = useState('')
  const [jobs, setJobs] = useState([])

  const load = () => fetch(`${API}/jobs`).then((r) => r.json()).then(setJobs)

  // Poll every second so status changes (pending -> processing -> done) show up.
  useEffect(() => {
    load()
    const t = setInterval(load, 1000)
    return () => clearInterval(t)
  }, [])

  const submit = async () => {
    if (!text.trim()) return
    await fetch(`${API}/jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    })
    setText('')
    load()
  }

  return (
    <main style={{ maxWidth: 560, margin: '40px auto', fontFamily: 'system-ui' }}>
      <h1>Word counter jobs</h1>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        style={{ width: '100%' }}
        placeholder="Paste some text to analyze"
      />
      <button onClick={submit}>Send to worker</button>

      <ul>
        {jobs.map((j) => (
          <li key={j.id}>
            #{j.id} <b>{j.status}</b>
            {j.result && ` — ${j.result.words} words, ${j.result.chars} chars`}
          </li>
        ))}
      </ul>
    </main>
  )
}
