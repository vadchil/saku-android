'use strict';

const releasesURL = 'https://github.com/vadchil/saku-android/releases/';
const apiURL = 'https://api.github.com/repos/vadchil/saku-android/releases';
const cacheKey = 'saku:public-releases:1';
const versions = document.querySelector('#versions');
const message = document.querySelector('#status');
const order = document.querySelector('#order');
const retry = document.querySelector('#retry');
const locale = {timeZone:'Asia/Jakarta'};
const date = new Intl.DateTimeFormat('id-ID', {...locale, day:'numeric', month:'long', year:'numeric'});
const time = new Intl.DateTimeFormat('id-ID', {...locale, hour:'2-digit', minute:'2-digit', hourCycle:'h23'});
let historyItems = [];

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function action(label, url, icon, className) {
  const link = element('a',label,className);
  link.href = url;
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  const use = document.createElementNS(svg.namespaceURI,'use');
  use.setAttribute('href','#'+icon);
  svg.append(use);
  svg.setAttribute('class','ico');
  svg.setAttribute('aria-hidden','true');
  if (icon === 'down') link.prepend(svg);
  else link.append(svg);
  return link;
}

// Render a small subset of release Markdown. Only the fixed repository supplies links.
function notes(parent, item) {
  const lines = item.text.replace(/\r\n?/g,'\n').split('\n').map(s=>s.trim());
  const extra = [];
  let list, inDetails = false;
  for (const raw of lines) {
    if (!raw || raw.startsWith('~~~') || raw.startsWith('```')) continue;
    const heading = /^#{1,6}\s+/.test(raw);
    const bullet = /^(?:[-+*]|\d+[.)])\s+/.test(raw);
    const line = raw.replace(/^(?:#{1,6}|[-+*]|\d+[.)])\s+/,'')
      .replace(/!?\[([^\]\n]*)\]\([^)\n]*\)/g,'$1').replace(/\*\*|__|\x60/g,'').trim();
    if (!line || line === item.name || line === item.tag) continue;
    if ((heading && /^(instalasi|cara mencoba|cara memasang)/i.test(line)) ||
        /^(SHA-?256\b|APK universal\b|Untuk rilis berikutnya,)/i.test(line)) inDetails = true;
    if (inDetails) {
      extra.push(line);
    } else if (bullet) {
      if (!list) {
        list = element('ul');
        parent.append(list);
      }
      list.append(element('li',line));
    } else {
      list = null;
      parent.append(element(heading?'h4':'p',line));
    }
  }
  if (extra.length) {
    const details = element('details');
    details.append(element('summary','Panduan dan detail APK'),element('p',extra.join('\n\n')));
    parent.append(details);
  }
  if (!parent.querySelector('p,li,h4')) parent.append(element('p','Belum ada catatan untuk versi ini.'));
}

function entry(item, latest) {
  const article = element('article',null,latest?'latest':'');
  const stamp = element('time',date.format(item.when));
  stamp.dateTime = new Date(item.when).toISOString();
  stamp.append(element('span',time.format(item.when)+' WIB'));
  const content = element('div',null,'entry');
  const title = element('h3',item.tag);
  if (latest) title.append(element('span','Terbaru'));
  content.append(title);
  if (item.name && !['Saku '+item.tag.slice(1), 'Saku '+item.tag, item.tag].includes(item.name)) {
    content.append(element('h4',item.name));
  }
  notes(content,item);
  const links = element('div',null,'entryLinks');
  const tag = encodeURIComponent(item.tag);
  if (latest && item.apk) {
    links.append(action('Unduh APK',releasesURL+'download/'+tag+'/'+encodeURIComponent(item.apk),'down','button'));
  }
  links.append(action('Rilis di GitHub',releasesURL+'tag/'+tag,'next','source'));
  content.append(links);
  article.append(stamp,content);
  return article;
}

function render() {
  const items = order.value === 'asc' ? [...historyItems].reverse() : historyItems;
  versions.replaceChildren(...items.map(item=>entry(item,item===historyItems[0])));
  order.disabled = items.length < 2;
}

function valid(item) {
  return item && typeof item.tag === 'string' && /^v?\d[\w.-]*$/.test(item.tag) &&
    Number.isFinite(item.when) && Math.abs(item.when) < 8.64e15 &&
    typeof item.text === 'string' && typeof item.name === 'string' &&
    (!item.apk || [ 'Saku-'+item.tag+'.apk', 'Saku-'+item.tag+'-universal.apk' ].includes(item.apk));
}

function normalize(release) {
  const tag = release.tag_name;
  const apk = (release.assets || []).find(file =>
    file.state === 'uploaded' && file.size > 0 &&
    [ 'Saku-'+tag+'.apk', 'Saku-'+tag+'-universal.apk' ].includes(file.name) &&
    file.browser_download_url === releasesURL+'download/'+tag+'/'+file.name
  );
  return {tag, when:Date.parse(release.published_at), name:release.name || '',
    text:release.body || '', apk:apk?.name};
}

async function fetchHistory(signal) {
  const byTag = new Map();
  // Rebuild pagination URLs here instead of following arbitrary URLs in Link.
  for (let page = 1; ; page++) {
    const response = await fetch(apiURL+'?per_page=100&page='+page,
      {credentials:'omit',cache:'no-cache',signal});
    if (!response.ok) throw Error('GitHub '+response.status);
    const records = await response.json();
    if (!Array.isArray(records)) throw Error('Unexpected response');
    for (const release of records) {
      if (!release || release.draft || release.prerelease || !release.published_at) continue;
      const item = normalize(release);
      if (valid(item)) byTag.set(item.tag,item);
    }
    const links = response.headers.get('link');
    const more = links ? /rel="next"/i.test(links) : records.length === 100;
    if (!records.length || !more) break;
  }
  return [...byTag.values()].sort((a,b)=>b.when-a.when || b.tag.localeCompare(a.tag,'en',{numeric:true}));
}

async function refresh() {
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),15000);
  retry.hidden = true;
  versions.setAttribute('aria-busy','true');
  message.textContent = historyItems.length ? '' : 'Memuat catatan rilis dari GitHub…';
  try {
    historyItems = await fetchHistory(controller.signal);
    render();
    message.textContent = historyItems.length ? '' : 'Belum ada rilis stabil yang dipublikasikan.';
    try { localStorage.setItem(cacheKey,JSON.stringify(historyItems)); } catch {}
  } catch {
    message.textContent = historyItems.length ?
      'GitHub belum bisa dihubungi. Yang tampil adalah riwayat terakhir yang tersimpan.' :
      'Riwayat belum dapat dimuat. Coba lagi atau buka semua rilis di GitHub.';
    retry.hidden = false;
  } finally {
    clearTimeout(timer);
    versions.setAttribute('aria-busy','false');
  }
}

try {
  const saved = JSON.parse(localStorage.getItem(cacheKey));
  if (Array.isArray(saved) && saved.every(valid)) historyItems = saved;
} catch {}
order.addEventListener('change',render);
retry.addEventListener('click',refresh);
if (historyItems.length) render();
refresh();
