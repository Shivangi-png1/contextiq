'use client';
import { useState } from 'react';

const sc = (s) => s >= 8 ? 'var(--teal)' : s >= 6 ? 'var(--accent)' : s >= 4 ? 'var(--amber)' : 'var(--red)';
const sb = (s) => s >= 8 ? 'var(--teal-bg)' : s >= 6 ? 'var(--blue-bg)' : s >= 4 ? 'var(--amber-bg)' : 'var(--red-bg)';
const vs = (v) => v === 'SHIP' ? { bg: 'var(--teal-bg)', c: 'var(--teal)' } : v === 'ITERATE' ? { bg: 'var(--amber-bg)', c: 'var(--amber)' } : { bg: 'var(--red-bg)', c: 'var(--red)' };

function getRAG(text, query, maxLen) {
  const sents = text.split(/[.!?\n]+/).filter(s => s.trim().length > 15);
  const qw = new Set(query.toLowerCase().split(/\s+/).filter(w => w.length > 3));
  const scored = sents
    .map(s => ({ t: s.trim(), s: s.toLowerCase().split(/\s+/).filter(w => qw.has(w)).length }))
    .sort((a, b) => b.s - a.s);
  let out = '';
  for (const s of scored) {
    if (out.length + s.t.length > maxLen) break;
    out += s.t + '. ';
  }
  return out.trim() || text.slice(0, maxLen);
}

function pj(raw) {
  try { return JSON.parse(raw.replace(/```json|```/g, '').trim()); }
  catch { const m = raw.match(/\{[\s\S]*\}/); try { return m ? JSON.parse(m[0]) : null; } catch { return null; } }
}

async function callAPI(sys, usr) {
  const res = await fetch('/api/claude', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 800,
      system: sys,
      messages: [{ role: 'user', content: usr }],
    }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return data.content[0].text;
}

function ScoreBar({ label, score }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ fontSize: 13, color: 'var(--muted)' }}>{label}</span>
        <span style={{ fontSize: 13, fontWeight: 500, color: sc(score) }}>{score}/10</span>
      </div>
      <div style={{ height: 6, background: 'var(--surface2)', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{ width: `${score * 10}%`, height: '100%', background: sc(score), borderRadius: 3, transition: 'width 0.7s ease' }} />
      </div>
    </div>
  );
}

function InfoBlock({ label, text, color }) {
  return (
    <div style={{ background: 'var(--surface)', borderRadius: 'var(--radius)', padding: '10px 14px', borderLeft: `3px solid ${color}`, borderRadius: `0 var(--radius) var(--radius) 0`, marginBottom: 8 }}>
      <div style={{ fontSize: 11, fontWeight: 500, color: 'var(--muted2)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 3 }}>{label}</div>
      <div style={{ fontSize: 13, color: 'var(--text)', lineHeight: 1.6 }}>{text}</div>
    </div>
  );
}

function EvalTab({ history, setHistory }) {
  const [feat, setFeat] = useState('');
  const [query, setQuery] = useState('');
  const [output, setOutput] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [err, setErr] = useState('');

  const run = async () => {
    if (!query || !output) return;
    setLoading(true); setResult(null); setErr('');
    try {
      const sys = `You are a senior AI product quality evaluator. Score the AI output on 4 dimensions (0-10). Return ONLY valid JSON, no markdown:
{"task_completion":<0-10>,"factuality":<0-10>,"relevance":<0-10>,"tone":<0-10>,"verdict":"SHIP"|"ITERATE"|"REDESIGN","critical_issue":"<main issue or null>","recommendation":"<single concrete action>"}
Verdict: avg>=8=SHIP, avg>=6=ITERATE, else REDESIGN`;
      const raw = await callAPI(sys, `Feature: ${feat || 'AI assistant'}\nQuery: ${query}\nOutput: "${output}"`);
      const r = pj(raw);
      if (!r) throw new Error('parse');
      setResult(r);
      const dims = ['task_completion', 'factuality', 'relevance', 'tone'];
      const avg = Math.round(dims.reduce((s, k) => s + r[k], 0) / 4 * 10) / 10;
      setHistory(h => [{ type: 'eval', ts: new Date().toLocaleTimeString(), q: query.slice(0, 50), verdict: r.verdict, avg, v: vs(r.verdict) }, ...h].slice(0, 30));
    } catch (e) { setErr('Error running eval. Try again.'); }
    setLoading(false);
  };

  const dims = [
    { k: 'task_completion', l: 'Task completion' },
    { k: 'factuality', l: 'Factuality' },
    { k: 'relevance', l: 'Relevance' },
    { k: 'tone', l: 'Tone & format' },
  ];

  return (
    <div>
      <p style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 20, lineHeight: 1.7 }}>
        Paste any AI output and score it with LLM-as-judge across 4 production quality dimensions. This is how serious AI teams measure quality without manual review at scale.
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 16 }}>
        <div>
          <label style={{ fontSize: 12, color: 'var(--muted2)', display: 'block', marginBottom: 4 }}>Feature context (optional)</label>
          <input value={feat} onChange={e => setFeat(e.target.value)} placeholder="e.g. Customer support chatbot for SaaS billing" />
        </div>
        <div>
          <label style={{ fontSize: 12, color: 'var(--muted2)', display: 'block', marginBottom: 4 }}>User query *</label>
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="What the user asked your AI" />
        </div>
        <div>
          <label style={{ fontSize: 12, color: 'var(--muted2)', display: 'block', marginBottom: 4 }}>AI output to evaluate *</label>
          <textarea value={output} onChange={e => setOutput(e.target.value)} rows={4} placeholder="Paste your AI feature's response here..." />
        </div>
      </div>
      <button onClick={run} disabled={loading || !query || !output} style={{ width: '100%' }}>
        {loading ? 'LLM-as-judge evaluating...' : 'Run eval →'}
      </button>
      {err && <p style={{ color: 'var(--red)', fontSize: 13, marginTop: 12 }}>{err}</p>}
      {result && (() => {
        const avg = Math.round(dims.reduce((s, d) => s + result[d.k], 0) / 4 * 10) / 10;
        const v = vs(result.verdict);
        return (
          <div style={{ marginTop: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div>
                <span style={{ fontSize: 36, fontWeight: 600, color: sc(avg) }}>{avg}</span>
                <span style={{ fontSize: 14, color: 'var(--muted)', marginLeft: 6 }}>/10 avg</span>
              </div>
              <span style={{ background: v.bg, color: v.c, padding: '5px 16px', borderRadius: 'var(--radius)', fontSize: 13, fontWeight: 600, letterSpacing: '0.3px' }}>{result.verdict}</span>
            </div>
            <div style={{ marginBottom: 20 }}>
              {dims.map(d => <ScoreBar key={d.k} label={d.l} score={result[d.k]} />)}
            </div>
            {result.critical_issue && result.critical_issue !== 'null' && (
              <InfoBlock label="Critical issue" text={result.critical_issue} color="var(--red)" />
            )}
            <InfoBlock label="Recommendation" text={result.recommendation} color="var(--accent)" />
          </div>
        );
      })()}
    </div>
  );
}

function CtxTab({ history, setHistory }) {
  const [query, setQuery] = useState('');
  const [doc, setDoc] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [err, setErr] = useState('');

  const run = async () => {
    if (!query || !doc) return;
    setLoading(true); setResult(null); setErr('');
    const ragChunks = getRAG(doc, query, 700);
    const fullCtx = doc.slice(0, 3500);
    const mkSys = ctx => `Answer the query${ctx ? ` using ONLY this context:\n${ctx}` : ''}. Self-rate response quality. Return ONLY JSON: {"answer":"<response>","score":<0-10>,"reason":"<10 words>"}`;
    try {
      const [a, b, c] = await Promise.all([
        callAPI(mkSys(null), query),
        callAPI(mkSys(ragChunks), query),
        callAPI(mkSys(fullCtx), query),
      ]);
      const [r1, r2, r3] = [a, b, c].map(pj);
      if (!r1 || !r2 || !r3) throw new Error('parse');
      const conds = [
        { name: 'No context', sub: `Model training only`, score: r1.score, reason: r1.reason, ans: r1.answer },
        { name: 'Smart RAG', sub: `${ragChunks.length}ch retrieved from ${doc.length}ch doc`, score: r2.score, reason: r2.reason, ans: r2.answer },
        { name: 'Full stuffing', sub: `All ${Math.min(doc.length, 3500)}ch in context`, score: r3.score, reason: r3.reason, ans: r3.answer },
      ];
      const mx = Math.max(...conds.map(x => x.score));
      const win = conds.find(x => x.score === mx);
      setResult({ conds, win });
      setHistory(h => [{ type: 'ctx', ts: new Date().toLocaleTimeString(), q: query.slice(0, 50), win: win.name, scores: [r1.score, r2.score, r3.score] }, ...h].slice(0, 30));
    } catch (e) { setErr('Error running experiment. Try again.'); }
    setLoading(false);
  };

  const insights = {
    'No context': 'The model knew enough from training alone — consider whether your product truly needs a knowledge layer for this query type.',
    'Smart RAG': 'Smart retrieval outperformed full stuffing. Context quality > context size. This is the core argument for context engineering over naive RAG.',
    'Full stuffing': 'Full stuffing won here — but at scale, context rot sets in. Research shows accuracy drops around 32K tokens even on simple retrieval tasks.',
  };

  return (
    <div>
      <p style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 20, lineHeight: 1.7 }}>
        Test the same query across 3 conditions in parallel. Demonstrates why context size ≠ context quality — the production argument for context engineering.
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 16 }}>
        <div>
          <label style={{ fontSize: 12, color: 'var(--muted2)', display: 'block', marginBottom: 4 }}>Query *</label>
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="e.g. What are the refund policy requirements?" />
        </div>
        <div>
          <label style={{ fontSize: 12, color: 'var(--muted2)', display: 'block', marginBottom: 4 }}>Context document *</label>
          <textarea value={doc} onChange={e => setDoc(e.target.value)} rows={5} placeholder="Paste any doc — FAQ, policy, knowledge base article, product spec..." />
        </div>
      </div>
      <button onClick={run} disabled={loading || !query || !doc} style={{ width: '100%' }}>
        {loading ? 'Running 3 conditions in parallel...' : 'Run experiment →'}
      </button>
      {err && <p style={{ color: 'var(--red)', fontSize: 13, marginTop: 12 }}>{err}</p>}
      {result && (
        <div style={{ marginTop: 24 }}>
          <div style={{ marginBottom: 20 }}>
            {result.conds.map(c => (
              <div key={c.name} style={{ marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 500 }}>{c.name}</span>
                    {c.score === result.win.score && (
                      <span style={{ background: 'var(--teal-bg)', color: 'var(--teal)', fontSize: 11, padding: '1px 8px', borderRadius: 'var(--radius)', fontWeight: 500 }}>winner</span>
                    )}
                  </div>
                  <span style={{ fontSize: 14, fontWeight: 600, color: sc(c.score) }}>{c.score}/10</span>
                </div>
                <div style={{ height: 8, background: 'var(--surface2)', borderRadius: 4, overflow: 'hidden', marginBottom: 3 }}>
                  <div style={{ width: `${c.score * 10}%`, height: '100%', background: sc(c.score), borderRadius: 4, transition: 'width 0.8s ease' }} />
                </div>
                <div style={{ fontSize: 11, color: 'var(--muted2)' }}>{c.sub} · {c.reason}</div>
              </div>
            ))}
          </div>
          <InfoBlock label="Insight" text={insights[result.win.name]} color="var(--accent)" />
          <div style={{ marginTop: 16 }}>
            <div style={{ fontSize: 11, fontWeight: 500, color: 'var(--muted2)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 8 }}>Response comparison</div>
            {result.conds.map(c => (
              <details key={c.name} style={{ marginBottom: 4 }}>
                <summary style={{ fontSize: 13, color: 'var(--muted)', padding: '7px 0', display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border)' }}>
                  <span>{c.name}</span>
                  <span style={{ color: sc(c.score), fontWeight: 500 }}>{c.score}/10</span>
                </summary>
                <div style={{ fontSize: 12, color: 'var(--text)', background: 'var(--surface)', padding: 12, borderRadius: 'var(--radius)', marginTop: 6, lineHeight: 1.6 }}>
                  {(c.ans || '').slice(0, 400)}{(c.ans || '').length > 400 ? '…' : ''}
                </div>
              </details>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function HistTab({ history }) {
  if (!history.length) return (
    <div style={{ textAlign: 'center', padding: '3rem 0', color: 'var(--muted2)' }}>
      <div style={{ fontSize: 32, marginBottom: 10 }}>◷</div>
      <p style={{ fontSize: 13 }}>No runs yet. Use Eval lab or Context exp to begin.</p>
    </div>
  );
  return (
    <div>
      {history.map((h, i) => (
        <div key={i} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '10px 14px', marginBottom: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
            <span style={{ fontSize: 11, color: 'var(--muted2)' }}>{h.type === 'eval' ? 'Eval' : 'Context exp'} · {h.ts}</span>
            {h.type === 'eval'
              ? <span style={{ background: h.v.bg, color: h.v.c, fontSize: 10, padding: '1px 8px', borderRadius: 'var(--radius)', fontWeight: 600 }}>{h.verdict}</span>
              : <span style={{ background: 'var(--teal-bg)', color: 'var(--teal)', fontSize: 10, padding: '1px 8px', borderRadius: 'var(--radius)', fontWeight: 600 }}>{h.win}</span>
            }
          </div>
          <div style={{ fontSize: 13, marginBottom: 2 }}>"{h.q}{h.q.length >= 50 ? '…' : ''}"</div>
          {h.type === 'eval'
            ? <div style={{ fontSize: 12, color: 'var(--muted2)' }}>Avg score: <strong style={{ color: sc(h.avg) }}>{h.avg}/10</strong></div>
            : <div style={{ fontSize: 11, color: 'var(--muted2)' }}>No ctx: {h.scores[0]} · RAG: {h.scores[1]} · Full: {h.scores[2]}</div>
          }
        </div>
      ))}
    </div>
  );
}

export default function ContextIQ() {
  const [tab, setTab] = useState('eval');
  const [history, setHistory] = useState([]);

  const tabs = [
    { id: 'eval', label: 'Eval lab' },
    { id: 'ctx', label: 'Context exp' },
    { id: 'hist', label: 'History' },
  ];

  return (
    <main style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '0 16px 80px' }}>
      <div style={{ width: '100%', maxWidth: 680 }}>

        {/* Header */}
        <div style={{ padding: '40px 0 28px', borderBottom: '1px solid var(--border)', marginBottom: 28 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 6 }}>
            <h1 style={{ fontSize: 22, fontWeight: 600, letterSpacing: '-0.3px' }}>ContextIQ</h1>
            <span style={{ fontSize: 11, color: 'var(--muted2)', background: 'var(--surface2)', padding: '2px 8px', borderRadius: 'var(--radius)', border: '1px solid var(--border)' }}>v1.0</span>
          </div>
          <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.6 }}>
            AI product quality dashboard — LLM-as-judge eval + context engineering experiments
          </p>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 0, borderBottom: '1px solid var(--border)', marginBottom: 28 }}>
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              style={{
                background: 'transparent',
                border: 'none',
                borderBottom: tab === t.id ? '2px solid var(--accent)' : '2px solid transparent',
                borderRadius: 0,
                color: tab === t.id ? 'var(--text)' : 'var(--muted2)',
                cursor: 'pointer',
                fontSize: 14,
                fontWeight: tab === t.id ? 500 : 400,
                padding: '8px 18px 12px',
                transition: 'color 0.15s',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        {tab === 'eval' && <EvalTab history={history} setHistory={setHistory} />}
        {tab === 'ctx' && <CtxTab history={history} setHistory={setHistory} />}
        {tab === 'hist' && <HistTab history={history} />}

        {/* Footer */}
        <div style={{ marginTop: 48, paddingTop: 20, borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 12, color: 'var(--muted2)' }}>Built by Shivangi Saxena</span>
          <a href="https://shivangi-saxena.vercel.app" style={{ fontSize: 12, color: 'var(--accent)', textDecoration: 'none' }}>Portfolio →</a>
        </div>

      </div>
    </main>
  );
}
