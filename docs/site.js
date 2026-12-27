'use strict';
const base = 'https://github.com/vadchil/saku-android/releases/';
const endpoint = 'https://api.github.com/repos/vadchil/saku-android/releases/latest';
const downloads = [...document.querySelectorAll('[data-apk]')];

function showDownload(asset, version) {
  for (const link of downloads) {
    link.href = asset ? asset.browser_download_url : base + 'latest';
    link.querySelector('span').textContent = asset ? 'Unduh APK' : 'Lihat rilis APK';
  }
  const mb = asset && (asset.size / 1048576).toLocaleString('id-ID',{maximumFractionDigits:1});
  for (const label of document.querySelectorAll('[data-info]')) {
    label.textContent = asset ? version + '  ·  ' + mb + ' MB' : 'Unduh lewat GitHub';
  }
}

// Direct links use the exact filename returned by GitHub, even after a rename.
async function loadRelease() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const response = await fetch(endpoint, {signal:controller.signal, cache:'no-cache', credentials:'omit'});
    if (!response.ok) throw Error('GitHub unavailable');
    const release = await response.json();
    if (release.draft || release.prerelease || !release.tag_name) throw Error('Not a stable release');
    const files = release.assets.filter(file =>
      file.state === 'uploaded' && file.size > 0 && /\.apk$/i.test(file.name) &&
      !/(?:^|[-_.])(debug|test|unsigned)(?:[-_.]|$)/i.test(file.name) &&
      file.browser_download_url.startsWith(base + 'download/') &&
      new URL(file.browser_download_url).pathname.startsWith('/vadchil/saku-android/releases/download/')
    );
    const asset = files.find(file => /universal/i.test(file.name)) ||
      files.find(file => !/arm64|armeabi|x86|armv7/i.test(file.name));
    showDownload(asset, release.tag_name);
  } catch {
    showDownload(null);
  } finally {
    clearTimeout(timer);
  }
}
loadRelease();
window.addEventListener('pageshow', e => { if (e.persisted) loadRelease(); });

const menu = document.querySelector('.menu');
const nav = document.querySelector('nav');
function toggleMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label',open ? 'Tutup menu' : 'Buka menu');
  nav.classList.toggle('open', open);
}
menu.addEventListener('click', () => toggleMenu(!nav.classList.contains('open')));
document.addEventListener('click', e => {
  if (!menu.contains(e.target)) toggleMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});

const strip = document.querySelector('.strip');
const shots = [...strip.querySelectorAll('.shot')];
const viewer = document.querySelector('dialog');
let current = 0;
function view(index) {
  current = (index + shots.length) % shots.length;
  const shot = shots[current];
  const large = viewer.querySelector('img');
  large.src = shot.href;
  large.alt = shot.querySelector('img').alt;
  viewer.querySelector('figcaption').textContent = shot.querySelector('span').textContent + ' · ' + (current + 1) + ' / ' + shots.length;
}
shots.forEach((shot, i) => shot.addEventListener('click', e => {
  if (!viewer.showModal || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  view(i);
  viewer.showModal();
}));
for (const dir of [-1,1]) {
  const name = dir === -1 ? '.prev' : '.next';
  viewer.querySelector(name).onclick = () => view(current + dir);
  document.querySelector('.arrows ' + name).onclick = () => {
    const step = shots[1].offsetLeft - shots[0].offsetLeft;
    const end = strip.scrollWidth - strip.clientWidth;
    const x = strip.scrollLeft;
    const left = dir > 0 && x >= end - 2 ? 0 : dir < 0 && x < 2 ? end : x + dir * step;
    strip.scrollTo({left,behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  };
}
viewer.querySelector('.close').onclick = () => viewer.close();
viewer.onclick = e => { if (e.target === viewer) viewer.close(); };
viewer.onkeydown = e => {
  if (e.key === 'ArrowLeft') view(current - 1);
  if (e.key === 'ArrowRight') view(current + 1);
};
