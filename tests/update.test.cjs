const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const src = ['actions.js', 'updates.js'].map(file =>
  fs.readFileSync(path.join(__dirname, '../www', file), 'utf8')).join('\n');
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

function notesFor(state) {
  const context = {document: {addEventListener() {}}, state};
  return vm.runInNewContext(src + '\nreleaseNotes(state)', context);
}

test('release notes match the offered or installed version, including offline', () => {
  const state = {version:'1.5.0', tag:'v1.6.0', notesTag:'v1.6.0', error:'Offline',
    notes:'## Rilis baru\r\n\r\n- **Buku** lokal\r\n- [Panduan](https://example.org) baru\r\n- Detail ketiga'};
  const data = notesFor(state);
  assert.deepEqual([...data.preview], ['Buku lokal', 'Panduan baru']);
  assert.equal(data.more, true);
  assert.match(data.full, /Detail ketiga/);
  assert.equal(notesFor({...state, tag:'v1.7.0'}), null);
  assert.equal(notesFor({...state, tag:''}), null);
  assert.equal(notesFor({...state, tag:'', version:'1.6.0'}).target, 'v1.6.0');
  assert.equal(notesFor({version:'1.5.0'}), null);
});

test('empty, short, and long release notes', () => {
  const state = {version:'1.5.0', notesTag:'v1.5.0'};
  assert.equal(notesFor(state).full, '');
  assert.equal(notesFor({...state, notes:'Satu perbaikan.'}).more, false);
  const long = '🚀'.repeat(140);
  const data = notesFor({...state, notes:long});
  assert.equal(data.full, long);
  assert.equal(data.more, true);
  assert.equal(data.preview[0], '🚀'.repeat(122)+'…');
});

test('release body stays inert text even when it contains HTML', () => {
  const raw = '<button data-do="updateInstall">install</button>';
  const nodes = new Map();
  function node() {
    return {children:[], appendChild(child){this.children.push(child)},
      set innerHTML(value){throw Error('HTML insertion')},
      querySelector(key){if(!nodes.has(key)) nodes.set(key,node()); return nodes.get(key)}};
  }
  const host = node();
  const state = {version:'1.5.0', notesTag:'v1.5.0', notes:'- '+raw};
  vm.runInNewContext(src+'\nshowNotes(host,state)', {document:{createElement:node,addEventListener(){}},host,state});
  assert.equal(nodes.get('ul').children[0].textContent, raw);
  assert.equal(nodes.get('details').hidden, true);
});
