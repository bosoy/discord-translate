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

const enabledEl = document.getElementById('enabled');
const langEl = document.getElementById('lang');

for (const [code, name] of LANGS) {
  const o = document.createElement('option');
  o.value = code;
  o.textContent = name;
  langEl.appendChild(o);
}

const deeplKeyEl = document.getElementById('deeplkey');

chrome.storage.local.get({ dtEnabled: true, dtLang: 'ru', dtDeeplKey: '' }, (items) => {
  enabledEl.checked = items.dtEnabled !== false;
  langEl.value = items.dtLang || 'ru';
  if (deeplKeyEl) deeplKeyEl.value = items.dtDeeplKey || '';
});

if (deeplKeyEl) {
  deeplKeyEl.addEventListener('change', () => {
    chrome.storage.local.set({ dtDeeplKey: deeplKeyEl.value.trim() });
  });
}

enabledEl.addEventListener('change', () => {
  chrome.storage.local.set({ dtEnabled: enabledEl.checked });
});

langEl.addEventListener('change', () => {
  chrome.storage.local.set({ dtLang: langEl.value });
});

const optsBtn = document.getElementById('btnopenopts');
if (optsBtn) optsBtn.addEventListener('click', () => chrome.runtime.openOptionsPage());
