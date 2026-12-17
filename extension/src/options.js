// settings page logic for Discord Web Translate
const LANGS = [
  ['ru', 'Русский'],
  ['en', 'English — английский'],
  ['uk', 'Українська — украинский'],
  ['be', 'Беларуская — белорусский'],
  ['kk', 'Қазақша — казахский'],
  ['de', 'Deutsch — немецкий'],
  ['fr', 'Français — французский'],
  ['es', 'Español — испанский'],
  ['it', 'Italiano — итальянский'],
  ['pt', 'Português — португальский'],
  ['pl', 'Polski — польский'],
  ['cs', 'Čeština — чешский'],
  ['sk', 'Slovenčina — словацкий'],
  ['hu', 'Magyar — венгерский'],
  ['ro', 'Română — румынский'],
  ['bg', 'Български — болгарский'],
  ['sr', 'Srpski — сербский'],
  ['hr', 'Hrvatski — хорватский'],
  ['sl', 'Slovenščina — словенский'],
  ['lt', 'Lietuvių — литовский'],
  ['lv', 'Latviešu — латышский'],
  ['et', 'Eesti — эстонский'],
  ['nl', 'Nederlands — нидерландский'],
  ['sv', 'Svenska — шведский'],
  ['no', 'Norsk — норвежский'],
  ['da', 'Dansk — датский'],
  ['fi', 'Suomi — финский'],
  ['el', 'Ελληνικά — греческий'],
  ['tr', 'Türkçe — турецкий'],
  ['he', 'עברית — иврит'],
  ['ar', 'العربية — арабский'],
  ['fa', 'فارسی — персидский'],
  ['hi', 'हिन्दी — хинди'],
  ['vi', 'Tiếng Việt — вьетнамский'],
  ['th', 'ไทย — тайский'],
  ['id', 'Bahasa Indonesia — индонезийский'],
  ['ms', 'Bahasa Melayu — малайский'],
  ['zh-CN', '中文 — китайский (упрощённый)'],
  ['ja', '日本語 — японский'],
  ['ko', '한국어 — корейский'],
  ['ka', 'ქართული — грузинский'],
  ['hy', 'Հայերեն — армянский'],
  ['az', 'Azərbaycanca — азербайджанский'],
  ['uz', 'Oʻzbekcha — узбекский']
];

const outEngineEl = document.getElementById('outEngine');
const outLangEl = document.getElementById('outLang');
const cmpWrap = document.getElementById('cmpWrap');
const deeplKeyEl = document.getElementById('deeplKey');
const yandexKeyEl = document.getElementById('yandexKey');
const azureKeyEl = document.getElementById('azureKey');
const azureRegionEl = document.getElementById('azureRegion');
const statusEl = document.getElementById('status');

for (const [code, name] of LANGS) {
  const o = document.createElement('option');
  o.value = code;
  o.textContent = name;
  outLangEl.appendChild(o);
}

const DEFAULTS = { dtOutEngine: 'google', dtOutLang: 'en', dtCmpEngines: ['google', 'mymemory', 'ai', 'deepl'], dtDeeplKey: '', dtYandexKey: '', dtAzureKey: '', dtAzureRegion: '' };

let statusTimer = 0;
function flash() {
  statusEl.classList.add('show');
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => statusEl.classList.remove('show'), 900);
}
function save(obj) {
  chrome.storage.local.set(obj, flash);
}

chrome.storage.local.get(DEFAULTS, (items) => {
  outEngineEl.value = items.dtOutEngine || 'google';
  outLangEl.value = items.dtOutLang || 'en';
  const cmp = Array.isArray(items.dtCmpEngines) ? items.dtCmpEngines : DEFAULTS.dtCmpEngines;
  const boxes = cmpWrap.querySelectorAll('input[type=checkbox]');
  for (const b of boxes) b.checked = cmp.indexOf(b.value) >= 0;
  deeplKeyEl.value = items.dtDeeplKey || '';
  yandexKeyEl.value = items.dtYandexKey || '';
  azureKeyEl.value = items.dtAzureKey || '';
  azureRegionEl.value = items.dtAzureRegion || '';
});

outEngineEl.addEventListener('change', () => save({ dtOutEngine: outEngineEl.value }));
outLangEl.addEventListener('change', () => save({ dtOutLang: outLangEl.value }));
cmpWrap.addEventListener('change', () => {
  const on = [];
  const boxes = cmpWrap.querySelectorAll('input[type=checkbox]');
  for (const b of boxes) if (b.checked) on.push(b.value);
  save({ dtCmpEngines: on });
});
deeplKeyEl.addEventListener('change', () => save({ dtDeeplKey: deeplKeyEl.value.trim() }));
yandexKeyEl.addEventListener('change', () => save({ dtYandexKey: yandexKeyEl.value.trim() }));
azureKeyEl.addEventListener('change', () => save({ dtAzureKey: azureKeyEl.value.trim() }));
azureRegionEl.addEventListener('change', () => save({ dtAzureRegion: azureRegionEl.value.trim() }));
