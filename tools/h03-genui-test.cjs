// H03 renderer test (node, no deps): escaping, states, real-data components.
const fs = require('fs'); const path = require('path'); const assert = require('assert');
global.window = {};
eval(fs.readFileSync(path.join(__dirname, '..', 'android/app/src/main/assets/living/genui-renderer.js'), 'utf8'));
const R = global.window.LumiGenUi;
assert(R && R.version === '2.0.0');
const doc = { documentId: 'd1', layout: 'two-column', nodes: [
  { id: 'c', component: 'SmartChart', props: { title: '<script>x</script>' }, data: { series: [{ label: '周一', value: 3 }, { label: '周二', value: 6 }] } },
  { id: 't', component: 'TaskBoard', props: { title: '任务' }, data: { tasks: [{ title: '买茶', done: true }] } },
  { id: 'g', component: 'MediaGallery', props: { title: '相册' }, data: {} },
  { id: 'u', component: 'InteractiveCard', props: { title: '降级', body: '不支持' }, state: 'unsupported' },
  { id: 'f', component: 'DynamicForm', props: { title: '录入', fields: [{ key: 'w', label: '体重', kind: 'number' }] } },
]};
const html = R.render(doc);
assert(!html.includes('<script>x'), 'must escape model text');
assert(html.includes('width:100%') && html.includes('width:50%'), 'chart scales with data');
assert(html.includes('checked') && html.includes('买茶'), 'taskboard reflects state');
assert(html.includes('iPhone'), 'gallery honest empty state');
assert(html.includes('data-genui-state="unsupported"'), 'unsupported state');
assert(html.includes('type="number"'), 'form field kind');
assert(R.render(null) === '' && R.render({}) === '', 'invalid doc safe');
console.log('h03-genui-test PASS');
