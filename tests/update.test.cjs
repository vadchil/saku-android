const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '../www/updates.js'), 'utf8');
function dashboard(enabled, response) {
  const calls = [], events = {}, notice = {hidden: true};
  const listen = (name, fn) => { events[name] = fn };
  const updater = vm.runInNewContext(src + '\nupdater', {
    profile: {enabled},
    window: {addEventListener: listen},
    document: {addEventListener: listen, hidden: false},
    clearTimeout, setTimeout,
    device: async action => { calls.push(action); return response },
    $: sel => sel === '#updateNotice' ? notice : null,
    btn: (_, label) => label, ib: () => '', ico: () => '', esc: String
  });
  updater.start();
  updater.start();
  return {calls, events, notice, updater};
}
const tick = () => new Promise(resolve => setImmediate(resolve));

test('local-only build never invokes the update bridge', async () => {
  const ui = dashboard(false, {});
  await tick();
  assert.deepEqual(ui.calls, []);
  assert.equal(ui.notice.hidden, true);
});

test('opening the book checks once and never downloads without a tap', async () => {
  const state = {version: '1.4.0', tag: 'v1.5.0', auto: true};
  const ui = dashboard(true, state);
  await tick();
  assert.deepEqual(ui.calls, ['updateAuto']);
  assert.match(ui.notice.innerHTML, /v1\.5\.0 tersedia/);
  assert.equal(ui.notice.hidden, false);
  state.muted = true;
  ui.events.online();
  await tick();
  assert.equal(ui.notice.hidden, true);
  state.muted = false;
  state.auto = false;
  ui.events.visibilitychange();
  await tick();
  assert.equal(ui.notice.hidden, true);
  assert.equal(ui.updater.rowText(), 'Versi baru');
  state.ready = true;
  ui.events.visibilitychange();
  await tick();
  assert.equal(ui.notice.hidden, false);
  assert.match(ui.notice.innerHTML, /siap dipasang/);
  assert.ok(ui.calls.every(action => action === 'updateAuto'));
});

test('an offline check keeps the dashboard clear', async () => {
  const ui = dashboard(true, {version: '1.4.0', auto: true, error: 'Offline'});
  await tick();
  assert.equal(ui.notice.hidden, true);
  assert.equal(ui.updater.rowText(), 'v1.4.0');
});
