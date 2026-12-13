const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { randomUUID } = require('node:crypto');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'h01-race-'));
process.chdir(temp);
const { ChatService } = require('../server/dist/chat/chat.service');
const { CapabilityGateway } = require('../server/dist/ai/capability-gateway');

async function checkChat() {
  const ai = {
    async *streamChat(messages) {
      const text = messages.at(-1).content;
      if (text === 'empty') return;
      yield { delta: text };
      yield { delta: '-end', finishReason: text === 'long' ? 'length' : 'stop' };
    },
    async chat() { return { content: 'recovered' }; },
  };
  const chat = new ChatService(ai, { decideRoute: () => ({ ok: true, selectedModel: 'mock' }) },
    { context: () => ({ enabled: false }) }, {});
  const create = () => chat.create('qa','space').id;
  const a = create(), b = create();
  function stream(sessionId, content) {
    return chat.streamSend({ sessionId, userId: 'qa', spaceId: 'space', content, requestId: randomUUID() });
  }
  async function finish(iterator) {
    const events = [];
    for await (const event of iterator) events.push(event);
    assert.equal(events.filter(e => ['response.completed','response.cancelled','response.failed'].includes(e.event)).length, 1);
    return events.at(-1);
  }
  const left = stream(a, 'left'), right = stream(b, 'right');
  for (let n = 0; n < 3; n++) {
    const [x,y] = await Promise.all([left.next(), right.next()]);
    assert.equal(x.value.conversationId, a);
    assert.equal(y.value.conversationId, b);
    assert.notEqual(x.value.requestId, y.value.requestId);
    if (n === 2) {
      assert.equal(x.value.data.text, 'left');
      assert.equal(y.value.data.text, 'right');
      assert.equal(chat.cancel(x.value.requestId, 'other').ok, false);
      assert.equal(chat.cancel(x.value.requestId, 'qa').ok, true);
    }
  }
  const [stop, other, resend] = await Promise.all([finish(left), finish(right), finish(stream(a,'resend'))]);
  assert.equal(stop.event, 'response.cancelled');
  assert.equal(other.data.message.content, 'right-end');
  assert.equal(resend.data.message.content, 'resend-end');
  const early = stream(a,'early');
  const first = (await early.next()).value;
  assert.ok(chat.cancel(first.requestId,'qa').ok);
  assert.equal((await finish(early)).event,'response.cancelled');
  console.log('PASS simultaneous streams, ownership checks, immediate cancellation and resend');
  assert.equal((await finish(stream(b,'empty'))).data.message.content,'recovered');
  const continued = await finish(stream(a,'long'));
  assert.equal(continued.data.truncated,false);
  assert.ok(continued.data.message.content.startsWith('long-end'));
  console.log('PASS fallback and continuation');
}

async function lostReply() {
  const gateway = new CapabilityGateway();
  const request = { userId:'qa', spaceId:'qa', capabilityId:'schedule.create',
    params:{ title:'isolated schedule', startAt:'2027-01-02T10:00:00Z', idempotencyKey:randomUUID() } };
  let calls = 0;
  const server = http.createServer((req,res) => {
    const approval = gateway.issueApproval(request);
    const result = gateway.execute({ ...request, autonomy:'approve_each', approvalToken:approval.approvalToken });
    if (++calls === 1) return res.destroy();
    res.end(JSON.stringify({ ok:result.ok, replay:result.idempotent }));
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  try {
    const send = () => fetch('http://127.0.0.1:' + server.address().port, { method:'POST' });
    await assert.rejects(send);
    assert.equal(gateway.listSchedules('qa').length, 1);
    assert.deepEqual(await (await send()).json(), { ok:true, replay:true });
    assert.equal(gateway.listSchedules('qa').length, 1);
    console.log('PASS dropped HTTP response after schedule write, approved retry reused result, one record');
  } finally { server.close(); }
}
checkChat().then(lostReply).catch(error => { console.error(error); process.exitCode=1; });