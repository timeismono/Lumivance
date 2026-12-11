// Authorized synthetic MiniMax smoke. No credentials or raw errors are logged.
(async () => {
  const base = 'http://127.0.0.1:3001';
  const guest = await (await fetch(base + '/v1/identity/guest', { method: 'POST' })).json();
  const headers = { Authorization: 'Bearer ' + guest.accessToken, 'Content-Type': 'application/json' };
  const session = await (await fetch(base + '/v1/chat/sessions', { method: 'POST', headers, body: JSON.stringify({ title: 'LI43 synthetic smoke' }) })).json();
  const id = session.id || session.session?.id;
  if (!id) throw Error('Could not create isolated chat session');
  for (const prompt of ['Remember code CEDAR. Reply OK.', 'What was the code?', 'Repeat that code twice.']) {
    const response = await fetch(base + '/v1/chat/sessions/' + id + '/messages/stream', { method: 'POST', headers, body: JSON.stringify({ content: prompt }), signal: AbortSignal.timeout(45000) });
    const text = await response.text();
    const events = [...text.matchAll(/^event: (.+)$/gm)].map(m => m[1]);
    const codes = [...text.matchAll(/^data: (.+)$/gm)].flatMap(m => { try { const d = JSON.parse(m[1]); return d.code ? [d.code] : []; } catch { return []; } });
    console.log(JSON.stringify({ status: response.status, events, codes, containsCode: text.includes('CEDAR') }));
    if (events.includes('response.failed') || !events.includes('response.completed')) break;
  }
})().catch(e => { console.error('SSE check did not complete:', e.name); process.exitCode = 1; });
