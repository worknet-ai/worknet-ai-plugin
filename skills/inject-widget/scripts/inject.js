async (page) => {
  const widget = { scriptUrl: 'WIDGET_SCRIPT_URL', widgetKey: 'WIDGET_KEY' };
  const context = page.context();
  const embedScript = /\/chat-widget\/embed\.js(\?|$)/;
  // WHY the tool runs this text in a bare sandbox, which has no URL class
  function readOrigin(url) {
    const parts = /^(https?:\/\/)(?:[^/?#@]*@)?([^/?#]+)/i.exec(url);
    return parts ? (parts[1] + parts[2]).toLowerCase() : undefined;
  }
  const origin = readOrigin(page.url());
  if (!origin) return 'WIDGET NOT READY on ' + page.url() + ': open a page of the target site first';

  function holdTestWidget(w) {
    if (window.top !== window || window.__worknetInjected || location.origin !== w.origin) return;
    window.__worknetInjected = true;
    const config = Object.freeze({
      widgetKey: w.widgetKey,
      onReady: () => {
        window.__worknetWidgetReady = true;
      },
    });
    window.__worknetPageEmbeds = [];
    Object.defineProperty(window, '__WorknetWidget', {
      configurable: false,
      get: () => config,
      set: (value) => {
        const keys = value && typeof value === 'object' ? Object.keys(value) : [];
        window.__worknetPageEmbeds.push({ keys, widgetKey: value?.widgetKey });
      },
    });
    function add() {
      const pageLoadsSameScript = [...document.scripts].some((s) => s.src === w.scriptUrl);
      if (pageLoadsSameScript) return;
      if (customElements.get('chat-widget')) {
        window.__worknetWidgetError =
          'another widget script started before the test widget, so the widget on this page is not the test widget. ' +
          'The site loads its widget from an address that does not end in /chat-widget/embed.js';
        return;
      }
      const script = document.createElement('script');
      script.src = w.scriptUrl;
      script.onerror = () => {
        window.__worknetWidgetError = 'the widget script did not load: ' + w.scriptUrl;
      };
      (document.head ?? document.documentElement).appendChild(script);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add, { once: true });
    else add();
  }

  function install() {
    const state = { ...widget, origin, on: false, heldBack: new Set(), tabs: new Map(), preparing: new Set() };
    const pageScript = '(' + holdTestWidget + ')(' + JSON.stringify({ ...widget, origin }) + ')';
    function holdBack(route) {
      const request = route.request();
      const url = request.url();
      let pageOrigin;
      try {
        pageOrigin = readOrigin(request.frame().page().url());
      } catch {
        // WHY a request with no page, such as a service worker's, belongs to no previewed page
      }
      if (url === state.scriptUrl || pageOrigin !== state.origin) return route.fallback();
      state.heldBack.add(url);
      return route.abort('blockedbyclient');
    }
    // WHY the page script lives on this script's own CDP session, so turning off can take it out again
    async function prepareTab(target) {
      const tab = state.tabs.get(target) ?? { session: await context.newCDPSession(target) };
      state.tabs.set(target, tab);
      // WHY Chrome runs a page script of a session only while that session has the Page domain on
      await tab.session.send('Page.enable');
      await tab.session.send('Page.setBypassCSP', { enabled: true });
      tab.pageScript ??= (
        await tab.session.send('Page.addScriptToEvaluateOnNewDocument', { source: pageScript })
      ).identifier;
    }
    async function releaseTab(target, tab) {
      if (target.isClosed() || tab.pageScript === undefined) return;
      await tab.session.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: tab.pageScript });
      tab.pageScript = undefined;
    }
    function onNewPage(target) {
      const preparing = prepareTab(target)
        .then(() => (target.url() === 'about:blank' ? undefined : target.reload()))
        .catch(() => undefined)
        .finally(() => state.preparing.delete(preparing));
      state.preparing.add(preparing);
    }
    state.turnOn = async (target) => {
      if (!state.on) {
        await Promise.all(context.pages().map((open) => prepareTab(open)));
        context.on('page', onNewPage);
        await context.route(embedScript, holdBack);
        state.on = true;
      }
      state.heldBack.clear();
      await target.reload();
    };
    state.turnOff = async () => {
      if (!state.on) return 'TEST WIDGET OFF on ' + state.origin + ': it was already off';
      context.off('page', onNewPage);
      await context.unroute(embedScript, holdBack);
      // WHY a tab that opened just before this call can still be adding its page script
      await Promise.all(state.preparing);
      await Promise.all([...state.tabs].map(([target, tab]) => releaseTab(target, tab)));
      const sitePages = context.pages().filter((open) => readOrigin(open.url()) === state.origin);
      await Promise.all(sitePages.map((open) => open.reload()));
      // WHY a page that did not reload still shows the test widget, so a failed call must leave the next one all its steps
      state.on = false;
      // WHY the browser keeps one policy switch per tab that any tool can set, so writing it here could undo another tool's choice
      return (
        'TEST WIDGET OFF on ' + state.origin + ": the site's own widget loads again. " +
        'The security policy stays off in each tab that was open while the test widget was on, ' +
        'until that tab is closed or the browser session ends. A tab opened from now on has it'
      );
    };
    return state;
  }

  const active = context.__worknetPreview;
  if (active && (active.origin !== origin || active.scriptUrl !== widget.scriptUrl || active.widgetKey !== widget.widgetKey)) {
    return (
      'WIDGET NOT READY on ' + page.url() + ': this browser session already holds test key ' + active.widgetKey +
      ' from ' + active.scriptUrl + ' for ' + active.origin + ', and one session shows one test widget on one site. ' +
      'Nothing was changed. Start a new browser session to test another site or another widget'
    );
  }
  const preview = active ?? (context.__worknetPreview = install());
  await preview.turnOn(page);
  const outcome = await page
    .waitForFunction(() => window.__worknetWidgetReady === true || window.__worknetWidgetError, undefined, { timeout: 20000 })
    .then((handle) => handle.jsonValue(), () => 'timeout');
  const found = await page.evaluate(() => ({
    error: window.__worknetWidgetError,
    widgets: document.querySelectorAll('chat-widget').length,
    pageEmbeds: window.__worknetPageEmbeds ?? [],
  }));
  const notes = [];
  if (preview.heldBack.size) notes.push("held back the site's own widget script: " + [...preview.heldBack].join(', '));
  for (const embed of found.pageEmbeds) {
    notes.push(
      "the site set its own widget configuration (key " + (embed.widgetKey ?? 'none') + '), the test widget ignored it',
    );
    const lost = embed.keys.filter((key) => key !== 'widgetKey' && key !== 'onReady');
    if (lost.length) notes.push('the test widget runs without the site\'s ' + lost.join(', '));
  }
  const detail = notes.length ? '. ' + notes.join('. ') : '';
  if (outcome === true && !found.error && found.widgets === 1) {
    return 'WIDGET READY on ' + page.url() + ': test key ' + widget.widgetKey + ' from ' + widget.scriptUrl + detail;
  }
  const reason =
    found.error ?? (outcome === 'timeout' ? 'no answer within 20 s' : found.widgets + ' widget elements on the page');
  return 'WIDGET NOT READY on ' + page.url() + ': ' + reason + detail;
}
