import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { parseHTML } from 'linkedom';

const client = new URL('../dist/client/', import.meta.url);

test('preview ships an independent homepage, dashboard and bilingual product images', async () => {
  const entries = [];
  for (const name of ['home.html', 'index.html']) {
    const html = await readFile(new URL(name, client), 'utf8');
    assert.match(html, /id="root"/);
    const entry = html.match(/<script type="module"[^>]*src="([^"]+)"/)[1];
    await access(new URL(`.${entry}`, client));
    entries.push(entry);
  }
  assert.notEqual(entries[0], entries[1], 'The website must not replace the dashboard entry');
  const code = await readFile(new URL(`.${entries[0]}`, client), 'utf8');
  const images = [...code.matchAll(/"(\/assets\/[^"\s]+\.webp)"/g)].map(match => match[1]);
  assert.equal(images.length, 6, 'Chinese and English dashboards, site ledgers, and single-day heatmaps must be packaged');
  for (const name of ['dashboard', 'ledger', 'timeline']) {
    assert.ok(images.some(path => new RegExp(`/${name}-en-`).test(path)), `The English ${name} image is available`);
    assert.ok(images.some(path => new RegExp(`/${name}-(?!en-)`).test(path)), `The Chinese ${name} image is available`);
  }
  for (const path of images) {
    const image = await readFile(new URL(`.${path}`, client));
    assert.equal(image.toString('ascii', 0, 4), 'RIFF');
    assert.equal(image.toString('ascii', 8, 12), 'WEBP');
  }
});


test('all frontend component filenames use kebab-case', async () => {
  for (const dir of ['src', 'entrypoints', 'website']) {
    const files = await readdir(new URL(`../${dir}/`, import.meta.url), { recursive: true });
    for (const file of files.filter(name => /\.[jt]sx$/.test(name))) {
      assert.match(file.split('/').at(-1), /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*\.[jt]sx$/, `${file}: component filenames are kebab-case. tests/homepage.test.mjs`);
    }
  }
});

test('homepage introduces features before privacy and retains all three trust statements', async () => {
  const previous = globalThis.document;
  globalThis.document = { documentElement: {}, title: '' };
  const server = await createServer({
    configFile: false,
    root: fileURLToPath(new URL('../', import.meta.url)),
    resolve: { alias: { '@app': fileURLToPath(new URL('../src', import.meta.url)) } },
    plugins: [react()],
    cacheDir: '/tmp/pagetime-homepage-vite',
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    ssr: { external: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-i18next', 'i18next', 'i18next-browser-languagedetector'] },
  });
  try {
    const { default: i18n } = await server.ssrLoadModule('/website/i18n.js');
    await i18n.changeLanguage('en');
    const { Home } = await server.ssrLoadModule('/website/home.jsx');
    const html = renderToStaticMarkup(React.createElement(I18nextProvider, { i18n }, React.createElement(Home)));
    const { document } = parseHTML(`<html><body>${html}</body></html>`);
    const sections = [...document.querySelectorAll('main > section')]
      .map(section => section.classList.contains('home-product') ? 'product' : section.id)
      .filter(id => ['product', 'features', 'privacy', 'install', 'faq'].includes(id));
    assert.deepEqual(sections, ['product', 'features', 'privacy', 'install', 'faq']);
    assert.deepEqual([...document.querySelectorAll('#privacy h2')].map(heading => heading.textContent), ['Stored locally', 'No account needed', 'Open source']);
    const rendered = () => parseHTML(`<html><body>${renderToStaticMarkup(React.createElement(I18nextProvider, { i18n }, React.createElement(Home)))}</body></html>`).document;
    const page = rendered;
    const faqQuestions = doc => [...doc.querySelectorAll('#faq [data-slot="accordion-trigger"]')].map(node => node.textContent.trim());
    assert.deepEqual(faqQuestions(document), [
      'Which browsers are supported?',
      'Do I need an account or have to upload my records?',
      'Does it read page contents or record private windows?',
      'Does it keep counting after I step away?',
      'Can I still look up every visit from a month ago?',
      'Can I export and restore my records?',
      'Why are there no records just after installation?',
    ]);
    const timing = document.querySelector('#faq .home-faq-links a');
    assert.equal(timing.textContent, 'Timing rules and privacy notes');
    assert.equal(timing.getAttribute('href'), 'https://github.com/Yukiniro/pagetime/blob/main/docs/timing.md');
    assert.equal(timing.getAttribute('target'), '_blank');
    const src = selector => rendered().querySelector(selector).getAttribute('src');
    const installCopy = () => rendered().querySelector('#install .home-section-heading p').textContent;
    const english = () => {
      assert.match(src('.home-dashboard'), /dashboard-en\.webp/, 'English uses the English overview. tests/homepage.test.mjs');
      assert.match(src('.home-ledger img'), /ledger-en\.webp/, 'English uses the English site ledger. tests/homepage.test.mjs');
      assert.match(src('.home-timeline-track img'), /timeline-en\.webp/, 'English uses the English active-hours image. tests/homepage.test.mjs');
      assert.equal(rendered().querySelector('.home-time-axis'), null);
      assert.equal(rendered().querySelector('.home-timeline-legend'), null);
    };
    assert.match(installCopy(), /Install the current version from the GitHub ZIP/);
    assert.match(installCopy(), /has not caught up with this version/);
    english();
    const enStory = rendered().querySelector('.home-story');
    const enPath = enStory.querySelector('p').textContent;
    assert.match(enStory.querySelector('h2').textContent, /See the rhythm of your browsing day/);
    assert.ok(enPath.indexOf('site share') < enPath.indexOf('Open one day') && enPath.indexOf('Open one day') < enPath.indexOf('visit history'), enPath);
    assert.match(enPath, /daily trend or from active hours/);
    assert.doesNotMatch(enStory.textContent, /timeline|idle/i);
    assert.match(enStory.querySelector('.home-timeline-track img').getAttribute('alt'), /^Active hours/);
    const enFeatures = rendered().querySelector('#features').textContent;
    assert.match(enFeatures, /share of active time/);
    assert.match(enFeatures, /Filter the overview to one site/);
    assert.match(enFeatures, /visit history to check what was open on that day/);
    assert.doesNotMatch(enFeatures, /rankings|timeline|two useful/i);
    for (const code of ['zh-CN', 'zh-TW']) {
      await i18n.changeLanguage(code);
      assert.match(src('.home-dashboard'), /\/dashboard\.webp$/, `${code} uses the Chinese overview. tests/homepage.test.mjs`);
      assert.match(src('.home-ledger img'), /\/ledger\.webp$/, `${code} uses the Chinese site ledger. tests/homepage.test.mjs`);
      assert.match(src('.home-timeline-track img'), /\/timeline\.webp$/, `${code} uses the Chinese active-hours image. tests/homepage.test.mjs`);
      assert.doesNotMatch(src('.home-dashboard'), /dashboard-en/, code);
      assert.doesNotMatch(src('.home-ledger img'), /ledger-en/, code);
      assert.doesNotMatch(src('.home-timeline-track img'), /timeline-en/, code);
      if (code === 'zh-CN') assert.match(installCopy(), /尚未跟上这个版本/);
    }
    await i18n.changeLanguage('zh-CN');
    const zh = page();
    assert.deepEqual(faqQuestions(zh), [
      '支持哪些浏览器？',
      '需要账号或上传浏览记录吗？',
      '会读取网页内容或记录无痕浏览吗？',
      '离开之后，还会计时吗？',
      '一个月前的每一次打开，还能查到吗？',
      '记录可以导出和恢复吗？',
      '为什么刚安装时没有历史记录？',
    ]);
    const zhTiming = zh.querySelector('#faq .home-faq-links a');
    assert.equal(zhTiming.textContent, '计时规则与隐私说明');
    assert.equal(zhTiming.getAttribute('href'), 'https://github.com/Yukiniro/pagetime/blob/main/docs/timing.zh-CN.md');
    const zhPath = zh.querySelector('.home-story p').textContent;
    assert.match(zh.querySelector('.home-story h2').textContent, /看见自己的节奏/);
    assert.ok(zhPath.indexOf('站点占比') < zhPath.indexOf('某一天') && zhPath.indexOf('某一天') < zhPath.indexOf('访问记录'), zhPath);
    assert.match(zhPath, /每日趋势或活跃时段/);
    assert.doesNotMatch(zh.querySelector('.home-story').textContent, /时间线|时间轴/);
    assert.match(zh.querySelector('.home-timeline-track img').getAttribute('alt'), /活跃时段/);
    const zhFeatures = zh.querySelector('#features').textContent;
    assert.match(zhFeatures, /活跃时长占比/);
    assert.match(zhFeatures, /按站点过滤概览/);
    assert.match(zhFeatures, /打开访问记录，核对某一天里打开过什么/);
    assert.doesNotMatch(zhFeatures, /两份排行|时间线/);
    await i18n.changeLanguage('ja');
    english();
  } finally {
    await server.close();
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
});

const rhythmLocales = {
  en: {
    title: /rhythm of your browsing day/,
    steps: ['site share', 'Open one day', 'visit history'],
    day: /daily trend or from active hours/,
    alt: /^Active hours/,
    share: /share of active time/,
    filter: /Filter the overview to one site/,
    visits: /visit history to check what was open on that day/,
  },
  'zh-CN': {
    title: /看见自己的节奏/,
    steps: ['站点占比', '某一天', '访问记录'],
    day: /每日趋势或活跃时段/,
    alt: /活跃时段/,
    share: /活跃时长占比/,
    filter: /按站点过滤概览/,
    visits: /打开访问记录，核对某一天里打开过什么/,
  },
  'zh-TW': {
    title: /看見自己的節奏/,
    steps: ['網站占比', '某一天', '造訪記錄'],
    day: /每日趨勢或活躍時段/,
    alt: /活躍時段/,
    share: /活躍時間占比/,
    filter: /依網站篩選總覽/,
    visits: /打開造訪記錄，核對某一天裡開過什麼/,
  },
  ja: {
    title: /リズム/,
    steps: ['サイトの割合', '一日を開き', '訪問履歴'],
    day: /日別の推移かアクティブな時間帯/,
    alt: /アクティブな時間帯/,
    share: /割合とアクセス回数/,
    filter: /サイトで概要を絞り込み/,
    visits: /訪問履歴を開き/,
  },
  ko: {
    title: /리듬/,
    steps: ['사이트 비율', '하루를 연', '방문 기록'],
    day: /일별 추세나 활성 시간대/,
    alt: /활성 시간대/,
    share: /비율과 방문 횟수/,
    filter: /사이트로 개요를 걸러/,
    visits: /방문 기록을 열어/,
  },
  de: {
    title: /Rhythmus/,
    steps: ['Anteil', 'Öffne einen Tag', 'Besuchsverlauf'],
    day: /Tagestrend oder die aktiven Zeiten/,
    alt: /^Aktive Zeiten/,
    share: /Anteil jeder Website/,
    filter: /Filtere die Übersicht auf eine Website/,
    visits: /Besuchsverlauf, was an diesem Tag/,
  },
  es: {
    title: /ritmo/,
    steps: ['proporción', 'Abre un día', 'historial de visitas'],
    day: /tendencia diaria o las horas activas/,
    alt: /^Horas activas/,
    share: /proporción de tiempo activo/,
    filter: /Filtra el resumen por un sitio/,
    visits: /historial de visitas para comprobar/,
  },
  fr: {
    title: /rythme/,
    steps: ['répartition', 'Ouvrez un jour', 'historique des visites'],
    day: /tendance quotidienne ou les heures actives/,
    alt: /^Heures actives/,
    share: /part de temps actif/,
    filter: /Filtrez l’aperçu sur un site/,
    visits: /historique des visites pour vérifier/,
  },
  'pt-BR': {
    title: /ritmo/,
    steps: ['participação', 'Abra um dia', 'histórico de visitas'],
    day: /tendência diária ou pelos horários ativos/,
    alt: /^Horários ativos/,
    share: /participação de cada site/,
    filter: /Filtre a visão geral por um site/,
    visits: /histórico de visitas para conferir/,
  },
  ru: {
    title: /ритм/,
    steps: ['долю сайтов', 'Откройте один день', 'истории посещений'],
    day: /динамики по дням или из активных часов/,
    alt: /^Активные часы/,
    share: /долю активного времени/,
    filter: /Отфильтруйте обзор по сайту/,
    visits: /историю посещений и проверьте/,
  },
};

const retiredRhythm = /时间线|時間軸|時間線|timeline|Zeitleiste|línea de tiempo|linha do tempo|chronologie|タイムライン|타임라인|временную шкалу|хронолог|两份排行|兩份排名|two useful ways|Ranglisten|clasificaciones|classements|ランキング|рейтинг|rankings|按小时|按小時|by the hour/i;

test('homepage rhythm copy follows the ledger in every language', async () => {
  const files = (await readdir(new URL('../website/locales/', import.meta.url))).filter(name => name.endsWith('.json'));
  assert.deepEqual(files.sort(), Object.keys(rhythmLocales).map(code => `${code}.json`).sort());
  for (const file of files) {
    const code = file.replace(/\.json$/, '');
    const home = JSON.parse(await readFile(new URL(`../website/locales/${file}`, import.meta.url), 'utf8')).home;
    const expect = rhythmLocales[code];
    const path = home.timelineDescription;
    let at = -1;
    for (const step of expect.steps) {
      const index = path.indexOf(step);
      assert.ok(index > at, `${code} step ${step} in ${path}`);
      at = index;
    }
    assert.match(home.timelineTitle, expect.title, code);
    assert.match(path, expect.day, code);
    assert.match(home.timelineAlt, expect.alt, code);
    assert.match(home.details.rankingDescription, expect.share, code);
    assert.match(home.details.points.site, expect.filter, code);
    assert.match(home.details.points.visits, expect.visits, code);
    const spoken = [path, home.timelineAlt, home.details.rankingDescription, home.details.rankingAlt, home.details.rankingCaption, home.details.points.site, home.details.points.visits].join('\n');
    assert.doesNotMatch(spoken, retiredRhythm, code);
    assert.equal(home.timelineActive, undefined, code);
    assert.equal(home.timelineIdle, undefined, code);
  }
});
