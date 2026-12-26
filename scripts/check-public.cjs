'use strict';
// Check the exact blobs about to be committed, including forced additions.
// Only filenames and categories are printed. No credentials leave this process.
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const git = (...args) => execFileSync('git', args, {maxBuffer: 64 * 1024 ** 2});
process.chdir(git('rev-parse', '--show-toplevel').toString().trim());

const forbidden = [
  /(^|\/)(?:\.tools|\.firebase|\.gradle|\.idea|node_modules|target|releases|backups?|jniLibs)(?:\/|$)/i,
  /(^|\/)(?:\.env(?:\..*)?|\.npmrc|\.firebaserc|firebase\.json|google-services.*\.json|GoogleService-Info.*\.plist|(?:local|signing|key|secrets|keystore)\.properties)$/i,
  /(?:service[-_]?account|firebase-adminsdk|credentials|client_secret|budget|saku-).*\.json$/i,
  /\.(?:env|pem|key|p12|pfx|dpapi|jks|keystore|apk|aab|idsig|zip|7z|log|db|sqlite3?|b64|bak|dmp|so|ab)$/i,
];
const patterns = [
  ['private key', /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/],
  ['Google key or client', /AIz[a-zA-Z0-9_-]{28,}|\.apps\.googleusercontent\.com|1:\d{6,}:android:[a-f0-9]{10,}/i],
  ['account token', /(?:gh[pousr]_|github_pat_|ya29\.|xox[baprs]-|sk-(?:proj-)?)[A-Za-z0-9_.-]{20,}|eyJ[A-Za-z0-9_-]{12,}\.eyJ[A-Za-z0-9_-]{12,}\.[\w-]{12,}/],
  ['embedded credential', /https?:\/\/[^/\s:@]+:[^/\s@]+@|(?:password|client_secret|api[_-]?key|access_token|storePassword|keyPassword)["']?\s*[:=]\s*["'][^"'\r\n]{6,}["']/i],
  ['personal path', /[a-z]:[\\/]+Users[\\/]+[^\\/\s]+|\/(?:home|Users)\/[a-z0-9_.-]+\//i],
  ['mailbox', /[\w.+-]+@(?:[a-z0-9-]+\.)+[a-z]{2,}\b/i],
];
const local = new Set();
for (const path of ['src-tauri/gen/android/app/google-services.json','firebase.json','.firebaserc']) {
  if (!fs.existsSync(path)) continue;
  const collect = (value, key) => {
    if (value && typeof value === 'object') {
      for (const [k,v] of Object.entries(value)) collect(v,k);
    } else if (typeof value === 'string' && value.length >= 6 &&
      /^(?:default|project_id|project_number|storage_bucket|current_key|mobilesdk_app_id|client_id|certificate_hash|supportEmail)$/i.test(key)) {
      local.add(value);
    }
  };
  try { collect(JSON.parse(fs.readFileSync(path,'utf8').replace(/^\uFEFF/,''))); }
  catch { throw new Error('Invalid local configuration in '+path); }
}
const entries = git('ls-files','--stage','-z').toString().split('\0').filter(Boolean).map(row=>{
  const tab=row.indexOf('\t');
  const [mode,id,stage]=row.slice(0,tab).split(' ');
  if(stage!=='0') throw Error('Resolve merge conflicts before checking the index');
  return {mode,id,path:row.slice(tab+1)};
});
if (!entries.length) throw Error('No files in the Git index');
const input=entries.map(e=>e.id+'\n').join('');
const blocks=execFileSync('git',['cat-file','--batch'],{input,maxBuffer:64*1024**2});
let offset=0,issues=0;
for(const {mode,id,path} of entries){
  const report=tag=>{console.error(tag+'  '+JSON.stringify(path));issues++};
  const end=blocks.indexOf(10,offset);
  const [hash,type,size]=blocks.toString('ascii',offset,end).split(' ');
  if(hash!==id||type!=='blob'||!/^\d+$/.test(size))throw Error('Unexpected git object');
  const bytes=blocks.subarray(end+1,end+1+Number(size));
  offset=end+2+Number(size);
  if(!/^100(?:644|755)$/.test(mode)) report('non-regular file');
  if(forbidden.some(pattern=>pattern.test(path)))report('private filename or artifact');
  if([...local].some(value=>bytes.includes(value)||path.includes(value)))report('local Firebase identifier');
  const binary=bytes.includes(0);
  if(binary && !/\.(?:ttf|png|icns|ico)$|^src-tauri\/gen\/android\/gradle\/wrapper\/gradle-wrapper\.jar$/i.test(path))
    report('unexpected binary');
  const fileName = path.replace(/@[123]x(?=(?:-\d+)?\.png$)/i,'');
  const text=fileName+'\n'+bytes.toString('utf8');
  if (!binary && /"pots"\s*:/.test(text) && /"entries"\s*:/.test(text)) {
    let data;
    try { data=JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,'')); } catch {}
    if (Array.isArray(data?.pots) && Array.isArray(data?.entries)) report('financial record');
  }
  for(const [label,pattern] of patterns) if(pattern.test(binary && label==='mailbox'?fileName:text))report(label);
}
console.log('Checked '+entries.length+' Git index entries. Findings: '+issues);
if(issues)process.exitCode=1;
