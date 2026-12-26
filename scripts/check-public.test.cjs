'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

test('inspect the Git index, not an unstaged replacement, without printing secrets', t => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'saku-git-'));
  t.after(() => fs.rmSync(cwd, {recursive:true, force:true}));
  const env = {...process.env};
  for (const key of Object.keys(env)) if (key.startsWith('GIT_')) delete env[key];
  const git = (...args) => execFileSync('git', args, { cwd, env, stdio:'pipe' });
  const run = () => spawnSync(process.execPath, [path.join(__dirname, 'check-public.cjs')],
    { cwd, env, encoding:'utf8' });
  const write = (file, value) => fs.writeFileSync(path.join(cwd,file), value);
  git('init','-q');
  write('.gitignore','firebase.json\n.env\n');
  write('README.md','Demo\n');
  write('logo' + '@2x.png',Buffer.from([137,80,78,71,0,1]));
  git('add','.');
  assert.equal(run().status,0);
  const marker = 'qa-' + Date.now();
  write('firebase.json',JSON.stringify({project_id:marker}));
  write('README.md',marker);
  write('demo.txt',JSON.stringify({pots:[{id:1}],entries:[]}));
  write('.env','DEMO=example');
  const fake='AIza'+'X'.repeat(35);
  write('demo.js',fake);
  git('add','-f','.env','demo.js','demo.txt','README.md');
  write('demo.js','clean\n');
  const bad=run();
  assert.equal(bad.status,1);
  for(const tag of ['private filename', 'Google key', 'local Firebase', 'financial record'])
    assert.ok(bad.stderr.includes(tag),tag);
  for(const value of [marker, fake]) assert.ok(!(bad.stdout+bad.stderr).includes(value));
});
