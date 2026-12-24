/**
 * Client half of the Plugin Hub bundle.
 *
 * The hub **owns no feature code**. It registers one sidebar entry and one
 * `main` panel, then discovers whatever other plugins put in the sidebar: every
 * `sidebar.panellist` row that also has a matching `main` panel becomes a tab
 * here, rendered from that plugin's own registered component. Installing a
 * plugin adds a tab; disabling or uninstalling it removes the tab — nothing is
 * copied, so a removed plugin can never linger.
 *
 * Shipped host panels (`plugins`, `schedules`) are left exactly where they are.
 */
window.__ModuleLoader__.load({
  id: '@local/harness-hub',
  factory(require) {
    const React = require('react');
    const { useEffect, useSyncExternalStore, useState } = React;
    const h = React.createElement;

    const HUB_ID = 'harness-hub';
    const NS = 'harness-hub';

    const ZH = {
      panel: '插件集成',
      title: '插件集成',
      empty: '还没有可集成的面板。安装带侧栏面板的插件后，它会自动出现在这里。',
      'tab.failed': '这个面板渲染出错，其它页签仍可使用。',
      'tab.openStandalone': '单独打开',
      'tab.dragHint': '拖动排序（聚焦后 Alt+←/→ 移动）',
      'tab.unsupported': '这个面板需要宿主自己渲染（它声明了子插槽），无法内嵌。',
      'manage.open': '管理',
      'manage.done': '完成',
      'manage.title': '管理集成的插件',
      'manage.lead': '勾选要集成的插件。取消勾选的插件不集成：面板不会出现在页签里，侧栏里它自己的按钮会恢复显示。',
      'manage.empty': '还没有其它插件注册侧栏面板。',
      'manage.allExcluded': '所有插件都已排除，点右上角「管理」重新勾选。',
      'manage.noPanel': '无侧栏面板',
      'manage.disabled': '已停用',
      'manage.loading': '正在读取已安装插件…',
      'manage.loadError': '读取已安装插件列表失败：{error}',
      'manage.refresh': '刷新',
      'manage.refreshing': '刷新中…',
    };

    const EN = {
      panel: 'Plugin Hub',
      title: 'Plugin Hub',
      empty: 'Nothing to collect yet. A plugin with a sidebar panel shows up here automatically.',
      'tab.failed': 'This panel failed to render; other tabs keep working.',
      'tab.openStandalone': 'Open on its own',
      'tab.dragHint': 'Drag to reorder (focus and press Alt+←/→)',
      'tab.unsupported': 'This panel needs the host renderer (it declares child slots) and cannot be embedded.',
      'manage.open': 'Manage',
      'manage.done': 'Done',
      'manage.title': 'Manage integrated plugins',
      'manage.lead': 'Tick the plugins to integrate. An unticked plugin is left out: its panel gets no tab, and its own sidebar button comes back.',
      'manage.empty': 'No other plugin registers a sidebar panel yet.',
      'manage.allExcluded': 'Every plugin is excluded — press Manage to tick one again.',
      'manage.noPanel': 'No sidebar panel',
      'manage.disabled': 'Disabled',
      'manage.loading': 'Reading installed plugins…',
      'manage.loadError': 'Could not read the installed plugin list: {error}',
      'manage.refresh': 'Refresh',
      'manage.refreshing': 'Refreshing…',
    };

    const CSS = [
      '.hub-page{display:flex;flex-direction:column;width:100%;height:100%;min-height:0;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary)}',
      '.hub-head{flex:none;display:flex;align-items:center;gap:12px;height:50px;padding:0 clamp(14px,2.6vw,24px);border-bottom:.5px solid var(--dsw-alias-border-l1)}',
      '.hub-title{flex:none;font-size:13px;font-weight:600;line-height:1;white-space:nowrap}',
      '.hub-tabs{display:flex;align-items:center;gap:2px;min-width:0;padding:3px;border-radius:11px;background:var(--dsw-alias-bg-layer-2);overflow-x:auto;scrollbar-width:none}',
      '.hub-tabs::-webkit-scrollbar{display:none}',
      '.hub-tab{appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;line-height:1;height:28px;padding:0 12px;border-radius:8px;cursor:pointer;white-space:nowrap;transition:background .12s ease,color .12s ease}',
      '.hub-tab:hover{color:var(--dsw-alias-label-primary)}',
      '.hub-tab:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.hub-tab-active,.hub-tab-active:hover{background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-weight:500;box-shadow:inset 0 0 0 .5px var(--dsw-alias-border-l2)}',
      '.hub-tab{cursor:grab}',
      '.hub-tab:active{cursor:grabbing}',
      '.hub-tab-dragging{opacity:.45}',
      '.hub-tab-drop{box-shadow:inset 2px 0 0 var(--dsw-alias-brand-primary)}',
      '.hub-body{flex:1;min-height:0;display:flex;flex-direction:column}',
      '.hub-pane{flex:1;min-height:0;display:flex;flex-direction:column}',
      '.hub-pane-hidden{display:none}',
      '.hub-empty{flex:1;display:flex;align-items:center;justify-content:center;padding:32px clamp(20px,4vw,40px);color:var(--dsw-alias-label-tertiary);font-size:12.5px;line-height:19px;text-align:center}',
      '.hub-crash{flex:1;min-height:0;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:8px;padding:32px clamp(20px,4vw,40px)}',
      '.hub-crash strong{font-size:14px;font-weight:600;line-height:20px}',
      '.hub-crash span{max-width:70ch;color:var(--dsw-alias-label-secondary);font-size:12.5px;line-height:19px;overflow-wrap:anywhere}',
      '.hub-crash code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11.5px;line-height:18px;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere}',
      '.hub-crash button{box-sizing:border-box;height:30px;padding:0 12px;border:.5px solid var(--dsw-alias-border-l2);border-radius:9px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;line-height:18px;cursor:pointer}',
      '.hub-crash button:hover{background:var(--dsw-alias-bg-layer-2)}',
      '.hub-head-spacer{flex:1}',
      '.hub-manage-btn{box-sizing:border-box;flex:none;height:28px;padding:0 10px;border:.5px solid var(--dsw-alias-border-l2);border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:18px;cursor:pointer}',
      '.hub-manage-btn:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.hub-manage{flex:1;min-height:0;overflow:auto;scrollbar-gutter:stable}',
      '.hub-manage-inner{box-sizing:border-box;max-width:720px;margin:0 auto;padding:26px clamp(20px,4vw,40px) 48px;display:flex;flex-direction:column;gap:14px}',
      '.hub-manage-inner h2{margin:0;font-size:16px;font-weight:600;line-height:22px}',
      '.hub-manage-inner p{margin:0;color:var(--dsw-alias-label-secondary);font-size:12.5px;line-height:19px}',
      '.hub-manage-list{display:flex;flex-direction:column;gap:8px;margin:0;padding:0;list-style:none}',
      '.hub-manage-row{display:flex;align-items:center;gap:10px;padding:10px 12px;border:.5px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1)}',
      '.hub-manage-item{display:flex;align-items:center;gap:10px;flex:1;min-width:0;cursor:pointer}',
      '.hub-manage-item input{width:15px;height:15px;margin:0;accent-color:var(--dsw-alias-brand-primary)}',
      '.hub-manage-icon{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;color:var(--dsw-alias-label-secondary)}',
      '.hub-manage-name{flex:1;min-width:0;font-size:13px;line-height:19px;overflow-wrap:anywhere}',
      '.hub-manage-id{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary);white-space:nowrap}',
      '.hub-manage-empty{padding:16px 2px;color:var(--dsw-alias-label-tertiary);font-size:12.5px;line-height:19px}',
      '.hub-manage-icon img{width:16px;height:16px;border-radius:4px;object-fit:cover;display:block}',
      '.hub-manage-tag{flex:none;padding:0 6px;border-radius:5px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:18px;white-space:nowrap}',
      '.hub-manage-item input:disabled{cursor:default;opacity:.4}',
      '.hub-manage-head{display:flex;align-items:center;justify-content:space-between;gap:12px}',
      '.hub-manage-error{color:var(--dsw-alias-state-error-primary)!important}',
    ].join('');

    /** Sidebar glyph: a stacked-panels mark, drawn with the current text color. */
    function HubIcon({ size = 18, active = false }) {
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          'aria-hidden': true,
          'data-hub-glyph': 'true',
          focusable: 'false',
          style: { opacity: active ? 1 : 0.78 },
        },
        h('rect', {
          x: 3.25,
          y: 3.25,
          width: 17.5,
          height: 17.5,
          rx: 4.5,
          stroke: 'currentColor',
          strokeWidth: active ? 1.9 : 1.6,
        }),
        h('path', { d: 'M3.25 8.6h17.5', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }),
        h('circle', { cx: 6.7, cy: 5.95, r: 0.85, fill: 'currentColor' }),
        h('circle', { cx: 9.5, cy: 5.95, r: 0.85, fill: 'currentColor' }),
        h('path', {
          d: 'M7 12.3h4.2M7 15.4h8.8M7 18h6.4',
          stroke: 'currentColor',
          strokeWidth: 1.6,
          strokeLinecap: 'round',
          opacity: 0.9,
        }),
      );
    }

    /** Keeps one broken pane from blanking the whole panel. */
    class HubErrorBoundary extends React.Component {
      constructor(props) {
        super(props);
        this.state = { error: null };
      }

      static getDerivedStateFromError(error) {
        return { error };
      }

      componentDidCatch() {
        // The fallback below is the whole report; the hub stays usable.
      }

      render() {
        if (this.state.error === null) return this.props.children;
        const fallback = this.props.fallback;
        return typeof fallback === 'function' ? fallback(this.state.error) : fallback ?? null;
      }
    }

    /** Selector Hook factory for one observable source, cached per source. */
    const hookCache = new WeakMap();

    function bindSnapshotSelector(source) {
      let hook = hookCache.get(source);
      if (hook === undefined) {
        hook = (selector) => {
          const value = useSyncExternalStore(source.subscribe, source.getSnapshot, source.getSnapshot);
          return typeof selector === 'function' ? selector(value) : value;
        };
        hookCache.set(source, hook);
      }
      return hook;
    }

    /** Per-entry store instance and inject result, so a tab render never re-mints them. */
    const extrasCache = new WeakMap();

    /** A StoreHandle or StoreFactory turned into one live store instance. */
    function storeInstanceOf(store) {
      try {
        const handle = typeof store === 'function' ? store() : store;
        if (handle === null || typeof handle !== 'object' || typeof handle.create !== 'function') return undefined;
        return handle.create();
      } catch {
        return undefined;
      }
    }

    /**
     * Extra props for a panel another plugin registered on `main`.
     *
     * The slot renderer composes these for its own entries; a plugin cannot ask
     * it to render someone else's entry, so an embedded panel gets the standard
     * props this page was handed plus its own locale seat, store pair and inject
     * face. Only these extras are cached — standard props arrive fresh on every
     * render and must not be frozen into the cache.
     */
    function embedExtras(ctx, entry) {
      const cached = extrasCache.get(entry);
      if (cached !== undefined) return cached;
      const extras = { unsupported: false };
      try {
        if (entry.store !== undefined) {
          const store = storeInstanceOf(entry.store);
          if (store !== undefined) {
            extras.useStore = bindSnapshotSelector(store);
            extras.actions = store.actions;
          }
        }
        if (typeof entry.inject === 'function') {
          const injected = extras.actions === undefined ? entry.inject() : entry.inject(extras.actions);
          if (injected !== null && typeof injected === 'object') {
            const hooks = injected.hooks;
            for (const [name, value] of Object.entries(injected)) {
              if (name === 'hooks' || name === 'keyedHooks') continue;
              extras[name] = value;
            }
            if (hooks !== null && typeof hooks === 'object') {
              for (const [name, source] of Object.entries(hooks)) {
                if (source === null || typeof source !== 'object') continue;
                extras['use' + name.charAt(0).toUpperCase() + name.slice(1)] = bindSnapshotSelector(source);
              }
            }
          }
        }
        if (typeof entry.locale === 'string' && entry.locale !== '') extras.t = ctx.locale.bind(entry.locale);
      } catch {
        // A panel whose inject fails still renders with the standard props.
      }
      // Child slots need the renderer's own binding, which is not reachable here.
      extras.unsupported = entry.children !== undefined;
      extrasCache.set(entry, extras);
      return extras;
    }

    /** A panel's label may be a string or a thunk resolved on every projection. */
    function panelLabel(label, id) {
      try {
        if (typeof label === 'function') {
          const value = label();
          if (typeof value === 'string' && value !== '') return value;
        }
      } catch {
        // a throwing label falls back to the panel id
      }
      return typeof label === 'string' && label !== '' ? label : id;
    }

    /** Every other plugin's sidebar panel, paired with its `main` entry. */
    function createPanelStore(ctx) {
      let snapshot = [];
      let allRows = [];
      const listeners = new Set();
      const slots = ctx.slots;
      const available =
        slots !== undefined &&
        typeof slots.entriesOfSlot === 'function' &&
        typeof slots.subscribe === 'function';
      // Shipped host panels stay where the host put them: never collected, never
      // hidden. Extend this list if the host ships another panel.
      const shipped = new Set(['plugins', 'schedules']);
      const read = () => {
        const rows = [];
        if (!available) return rows;
        const panels = new Map();
        for (const entry of slots.entriesOfSlot('main')) {
          const key = entry?.options?.key;
          if (typeof key === 'string' && key !== '') panels.set(key, entry);
        }
        const seen = new Set();
        for (const entry of slots.entriesOfSlot('sidebar.panellist')) {
          const id = entry?.options?.id;
          if (typeof id !== 'string' || id === '' || id === HUB_ID || shipped.has(id) || seen.has(id)) continue;
          const panel = panels.get(id);
          // A sidebar button without a matching main panel has nothing to embed.
          if (panel === undefined) continue;
          seen.add(id);
          rows.push({
            id,
            order: entry.options.order ?? 0,
            label: entry.options.label,
            icon: entry.component,
            panel,
          });
        }
        // order first, id second: a tie must not depend on module load order
        rows.sort((left, right) => left.order - right.order || left.id.localeCompare(right.id));
        return rows;
      };
      // Tab order: a saved manual order wins; ids the user never moved keep the
      // plugin's own sidebar `order` and are appended after the saved ones, so a
      // newly installed plugin never jumps in front.
      const orderKey = 'harness-hub.tab-order';
      const excludedKey = 'harness-hub.excluded';
      const loadList = (key) => {
        try {
          const raw = window.localStorage.getItem(key);
          const parsed = raw === null ? null : JSON.parse(raw);
          return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string' && id !== '') : [];
        } catch {
          return [];
        }
      };
      let saved = loadList(orderKey);
      let excluded = new Set(loadList(excludedKey));
      const persistOrder = (ids) => {
        saved = ids;
        try {
          window.localStorage.setItem(orderKey, JSON.stringify(ids));
        } catch {
          // private mode or a full quota: the order stays for this page
        }
      };
      const persistExcluded = (set) => {
        excluded = set;
        try {
          window.localStorage.setItem(excludedKey, JSON.stringify([...set]));
        } catch {
          // keep the choice for this page even when storage is unavailable
        }
      };
      const ordered = (rows) => {
        const position = new Map(saved.map((id, index) => [id, index]));
        const rank = (id) => (position.has(id) ? position.get(id) : saved.length + 1);
        return [...rows].sort((left, right) => {
          const delta = rank(left.id) - rank(right.id);
          if (delta !== 0) return delta;
          return left.order - right.order || left.id.localeCompare(right.id);
        });
      };
      const unchanged = (left, right) =>
        left.length === right.length &&
        left.every((row, index) => {
          const other = right[index];
          return (
            row.id === other.id &&
            row.order === other.order &&
            row.panel === other.panel &&
            row.icon === other.icon &&
            row.excluded === other.excluded
          );
        });
      const refresh = (force = false) => {
        const nextAll = ordered(read()).map((row) => ({ ...row, excluded: excluded.has(row.id) }));
        const nextTabs = nextAll.filter((row) => !row.excluded);
        const allChanged = !unchanged(allRows, nextAll);
        const tabsChanged = !unchanged(snapshot, nextTabs);
        if (!force && !allChanged && !tabsChanged) return;
        allRows = nextAll;
        snapshot = nextTabs;
        for (const listener of [...listeners]) listener();
      };
      return {
        available,
        getSnapshot: () => snapshot,
        getAll: () => allRows,
        subscribe(listener) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
        /** Exclude or re-include one panel; an excluded panel leaves the tabs and
         *  keeps its own sidebar row. */
        setExcluded(id, value) {
          const next = new Set(excluded);
          if (value) next.add(id);
          else next.delete(id);
          persistExcluded(next);
          refresh(true);
        },
        /** Move one tab to an index, persist the manual order, and notify. */
        move(id, toIndex) {
          const ids = snapshot.map((row) => row.id);
          const from = ids.indexOf(id);
          if (from < 0) return;
          const target = Math.max(0, Math.min(ids.length - 1, toIndex));
          if (from === target) return;
          ids.splice(from, 1);
          ids.splice(target, 0, id);
          persistOrder(ids);
          refresh(true);
        },
        refresh,
      };
    }

    /** CSS attribute-value escaping for one panel label. */
    function cssLabel(label) {
      // A raw newline would end the attribute selector, so fold it to a space.
      return String(label)
        .replace(/\\/g, '\\\\')
        .replace(/"/g, '\\"')
        .replace(/[\r\n\f]/g, ' ');
    }

    /**
     * Hides exactly the collected rows; shipped panels are never matched.
     *
     * Two DOM shapes must be covered, because the sidebar row is not stable
     * across host releases:
     *   - up to rc.2: `nav.panelList > button[aria-label]`
     *   - rc.3+:      `nav.panelList > div.panelEntry > … > button[aria-label]`,
     *                 where the element to hide is the wrapper (it owns the
     *                 hover background and the unpin control).
     * Our own glyph marks the nav we belong to in both shapes.
     */
    function hideCss(rows) {
      if (rows.length === 0) return '';
      const selectors = [];
      for (const row of rows) {
        const label = cssLabel(panelLabel(row.label, row.id));
        // rc.2 and earlier: the row itself is the button.
        selectors.push(
          'nav:has(> button svg[data-hub-glyph]) > button[aria-label="' +
            label +
            '"]:not(:has(svg[data-hub-glyph])):not([aria-haspopup])',
        );
        // rc.3+: hide the whole row wrapper, never the "more" anchor, and never
        // ourselves. A panel label may coincide with the more/anchor label, so
        // the haspopup guard is what keeps that menu reachable.
        selectors.push(
          'nav:has(svg[data-hub-glyph]) > *:has(button[aria-label="' +
            label +
            '"]):not(:has(svg[data-hub-glyph])):not(:has([aria-haspopup]))',
        );
      }
      return selectors.join(',') + '{display:none!important}';
    }

    /** Frame-wide style entry: hides collected rows and survives panel switches. */
    function createSidebarStyle(panels) {
      return function HubSidebarStyle() {
        const rows = useSyncExternalStore(panels.subscribe, panels.getSnapshot);
        const css = hideCss(rows);
        return css === '' ? null : h('style', null, css);
      };
    }

    /** Switch the main column to one collected panel, for panels that cannot embed. */
    function openPanel(ctx, id) {
      try {
        ctx.layout?.selectPanel(id);
      } catch {
        // the hub stays visible when a panel cannot be selected
      }
    }

    /** Render one collected panel, or explain why it has to open on its own. */
    function CollectedPane({ ctx, row, slot, t }) {
      const entry = row.panel;
      const extras = embedExtras(ctx, entry);
      if (extras.unsupported || typeof entry.component !== 'function') {
        return h(
          'div',
          { className: 'hub-crash' },
          h('strong', null, panelLabel(row.label, row.id)),
          h('span', null, t('tab.unsupported')),
          h('button', { type: 'button', onClick: () => openPanel(ctx, row.id) }, t('tab.openStandalone')),
        );
      }
      return h(entry.component, { ...slot, ...extras });
    }

    /** Fallback a crashed pane renders instead of blanking the panel. */
    function crashedPane(t, ctx, row) {
      return (error) =>
        h(
          'div',
          { className: 'hub-crash' },
          h('strong', null, t('tab.failed')),
          h('code', null, String((error && error.message) || error)),
          row === undefined
            ? null
            : h('button', { type: 'button', onClick: () => openPanel(ctx, row.id) }, t('tab.openStandalone')),
        );
    }

    /** Every installed third-party bundle, read from the plugin manager. */
    function createBundleStore(ctx) {
      const cacheKey = 'harness-hub.bundle-cache';
      const freshMs = 30_000;
      const loadCache = () => {
        try {
          const raw = window.localStorage.getItem(cacheKey);
          if (raw === null) return null;
          const parsed = JSON.parse(raw);
          if (parsed === null || typeof parsed !== 'object' || !Array.isArray(parsed.items)) return null;
          return {
            items: parsed.items,
            savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : 0,
          };
        } catch {
          return null;
        }
      };
      const saveCache = (items) => {
        try {
          window.localStorage.setItem(cacheKey, JSON.stringify({ items, savedAt: Date.now() }));
        } catch {
          // storage unavailable: the list still works for this page
        }
      };
      const cached = loadCache();
      let snapshot = cached === null
        ? { status: 'idle', items: [] }
        : { status: 'ready', items: cached.items, stale: Date.now() - cached.savedAt > freshMs };
      let savedAt = cached?.savedAt ?? 0;
      let inflight = null;
      const listeners = new Set();
      const emit = () => {
        for (const listener of [...listeners]) listener();
      };
      const localeText = (value) => {
        if (typeof value === 'string') return value;
        if (value !== null && typeof value === 'object') {
          let locale = 'zh';
          try {
            const current = ctx.locale.getLocale?.();
            if (current !== null && typeof current === 'object' && typeof current.locale === 'string') locale = current.locale;
          } catch {
            // keep the zh fallback
          }
          const short = locale.includes('-') ? locale.slice(0, locale.indexOf('-')) : locale;
          return value[locale] ?? value[short] ?? value.zh ?? value.en ?? Object.values(value)[0] ?? '';
        }
        return '';
      };
      const refresh = (force = false) => {
        // A recent result (or an in-flight call) is reused: opening the manager
        // twice in a row must not re-read every package from the Host again.
        if (!force && inflight === null && savedAt !== 0 && Date.now() - savedAt < freshMs) return Promise.resolve();
        if (inflight !== null) return inflight;
        inflight = (async () => {
          const hadItems = snapshot.items.length > 0;
          snapshot = { ...snapshot, status: 'loading', refreshing: true };
          emit();
          const api = ctx.remote?.pluginManager;
          if (api === undefined || typeof api.listBundles !== 'function') {
            snapshot = { status: 'ready', items: [], refreshing: false };
            emit();
            return;
          }
          try {
            const answer = await api.listBundles({});
            const list = answer !== null && typeof answer === 'object' && answer.ok === true ? answer.value : undefined;
            if (!Array.isArray(list)) throw new Error(answer !== null && typeof answer === 'object' && answer.error ? String(answer.error) : 'listBundles');
            const items = list
              .filter((bundle) => bundle && bundle.installed === true && bundle.official !== true && bundle.name !== '@local/harness-hub')
              .map((bundle) => ({
                name: bundle.name,
                title: localeText(bundle.meta?.title) || bundle.name,
                description: localeText(bundle.meta?.description) || bundle.description || '',
                icon: typeof bundle.meta?.icon === 'string' ? bundle.meta.icon : '',
                version: typeof bundle.version === 'string' ? bundle.version : '',
                enabled: bundle.enabled !== false,
                rowIds: Array.isArray(bundle.rows) ? bundle.rows.map((row) => row.rowId).filter((id) => typeof id === 'string') : [],
              }))
              .sort((left, right) => left.name.localeCompare(right.name));
            savedAt = Date.now();
            saveCache(items);
            snapshot = { status: 'ready', items, refreshing: false };
          } catch (error) {
            snapshot = {
              status: hadItems ? 'ready' : 'error',
              items: snapshot.items,
              error: String((error && error.message) || error),
              refreshing: false,
            };
          }
          emit();
        })().finally(() => {
          inflight = null;
        });
        return inflight;
      };
      /** Mark the cache stale so the next open refreshes once. */
      const invalidate = () => {
        savedAt = 0;
      };
      return {
        getSnapshot: () => snapshot,
        subscribe(listener) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
        refresh,
        invalidate,
      };
    }

    /** Match one installed bundle to the sidebar panel it registered. */
    function panelForBundle(bundle, panelById) {
      const tail = bundle.name.includes('/') ? bundle.name.slice(bundle.name.lastIndexOf('/') + 1) : bundle.name;
      if (panelById.has(bundle.name)) return panelById.get(bundle.name);
      if (panelById.has(tail)) return panelById.get(tail);
      for (const id of bundle.rowIds) {
        if (panelById.has(id)) return panelById.get(id);
      }
      return undefined;
    }

    /** The exclusion list: every installed non-shipped plugin, with a checkbox. */
    function ManagePane({ allRows, bundles, panels, t }) {
      const state = useSyncExternalStore(bundles.subscribe, bundles.getSnapshot);
      useEffect(() => {
        void bundles.refresh();
      }, [bundles]);
      const panelById = new Map(allRows.map((row) => [row.id, row]));
      const claimed = new Set();
      const entries = [];
      for (const bundle of state.items) {
        const panel = panelForBundle(bundle, panelById);
        if (panel !== undefined) claimed.add(panel.id);
        entries.push({
          key: 'bundle:' + bundle.name,
          name: bundle.name,
          title: bundle.title,
          version: bundle.version,
          icon: bundle.icon,
          enabled: bundle.enabled,
          panel,
        });
      }
      // Panels that the bundle listing could not pair with a package still show up.
      for (const row of allRows) {
        if (claimed.has(row.id)) continue;
        entries.push({
          key: 'panel:' + row.id,
          name: row.id,
          title: panelLabel(row.label, row.id),
          version: '',
          icon: '',
          enabled: true,
          panel: row,
        });
      }
      return h(
        'div',
        { className: 'hub-manage' },
        h(
          'div',
          { className: 'hub-manage-inner' },
          h(
            'div',
            { className: 'hub-manage-head' },
            h('h2', null, t('manage.title')),
            h(
              'button',
              { type: 'button', className: 'hub-manage-btn', disabled: state.refreshing === true, onClick: () => void bundles.refresh(true) },
              state.refreshing === true ? t('manage.refreshing') : t('manage.refresh'),
            ),
          ),
          h('p', null, t('manage.lead')),
          state.status === 'loading' && state.items.length === 0
            ? h('p', { className: 'hub-manage-empty' }, t('manage.loading'))
            : state.refreshing === true && state.items.length > 0
              ? h('p', { className: 'hub-manage-empty' }, t('manage.refreshing'))
              : null,
          state.status === 'error'
            ? h(
                'p',
                { className: 'hub-manage-empty hub-manage-error' },
                t('manage.loadError', { error: state.error }),
              )
            : null,
          entries.length === 0 && state.status !== 'loading'
            ? h('p', { className: 'hub-manage-empty' }, t('manage.empty'))
            : h(
                'ul',
                { className: 'hub-manage-list' },
                entries.map((entry) =>
                  h(
                    'li',
                    { key: entry.key, className: 'hub-manage-row' },
                    h(
                      'label',
                      { className: 'hub-manage-item' },
                      h('input', {
                        type: 'checkbox',
                        disabled: entry.panel === undefined,
                        checked: entry.panel === undefined ? false : !entry.panel.excluded,
                        'data-plugin-id': entry.panel === undefined ? entry.name : entry.panel.id,
                        onChange: (event) => {
                          if (entry.panel === undefined) return;
                          panels.setExcluded(entry.panel.id, !event.target.checked);
                        },
                      }),
                      entry.icon !== ''
                        ? h('span', { className: 'hub-manage-icon' }, h('img', { src: entry.icon, alt: '' }))
                        : entry.panel?.icon !== undefined && entry.panel?.icon !== null
                          ? h(
                              'span',
                              { className: 'hub-manage-icon' },
                              h(HubErrorBoundary, { fallback: null }, h(entry.panel.icon, { size: 16, active: false })),
                            )
                          : null,
                      h('span', { className: 'hub-manage-name' }, entry.title),
                      entry.panel === undefined ? h('span', { className: 'hub-manage-tag' }, t('manage.noPanel')) : null,
                      entry.enabled ? null : h('span', { className: 'hub-manage-tag' }, t('manage.disabled')),
                    ),
                    h('code', { className: 'hub-manage-id' }, entry.name),
                  ),
                ),
              ),
        ),
      );
    }


    function createHubPage(ctx, t, panels, bundles) {
      return function HubPage(props) {
        const rows = useSyncExternalStore(panels.subscribe, panels.getSnapshot);
        const allRows = useSyncExternalStore(panels.subscribe, panels.getAll);
        const slot = props !== null && typeof props === 'object' ? props : {};
        const [active, setActive] = useState(rows.length === 0 ? '' : rows[0].id);
        const [managing, setManaging] = useState(false);
        const [dragging, setDragging] = useState('');
        const [dropTarget, setDropTarget] = useState('');
        const current = rows.some((row) => row.id === active) ? active : (rows[0]?.id ?? '');
        const indexOf = (id) => rows.findIndex((row) => row.id === id);
        const move = (id, toIndex) => panels.move(id, toIndex);
        const body = managing
          ? h(ManagePane, { allRows, bundles, panels, t })
          : rows.length === 0
            ? h('div', { className: 'hub-empty' }, allRows.length > 0 ? t('manage.allExcluded') : t('empty'))
            : // Every pane stays mounted so switching tabs keeps search, filters,
              // draft text and scroll positions; only the active one is displayed.
              rows.map((row) =>
                h(
                  'div',
                  { key: row.id, className: row.id === current ? 'hub-pane' : 'hub-pane hub-pane-hidden' },
                  h(
                    HubErrorBoundary,
                    { fallback: crashedPane(t, ctx, row) },
                    h(CollectedPane, { ctx, row, slot, t }),
                  ),
                ),
              );
        return h(
          'div',
          { className: 'hub-page' },
          h('style', null, CSS),
          h(
            'div',
            { className: 'hub-head' },
            h('span', { className: 'hub-title' }, t('title')),
            h(
              'div',
              { className: 'hub-tabs', role: 'tablist' },
              rows.map((row) => {
                const index = indexOf(row.id);
                const classNames = ['hub-tab'];
                if (row.id === current) classNames.push('hub-tab-active');
                if (row.id === dragging) classNames.push('hub-tab-dragging');
                if (row.id === dropTarget && row.id !== dragging) classNames.push('hub-tab-drop');
                return h(
                  'button',
                  {
                    key: row.id,
                    type: 'button',
                    role: 'tab',
                    draggable: true,
                    title: t('tab.dragHint'),
                    'aria-selected': row.id === current,
                    'data-tab-id': row.id,
                    className: classNames.join(' '),
                    onClick: () => {
                      setManaging(false);
                      setActive(row.id);
                    },
                    onDragStart: (event) => {
                      setDragging(row.id);
                      try {
                        event.dataTransfer.effectAllowed = 'move';
                        event.dataTransfer.setData('text/plain', row.id);
                      } catch {
                        // older engines reject custom payloads; the state is enough
                      }
                    },
                    onDragOver: (event) => {
                      if (dragging === '') return;
                      event.preventDefault();
                      try {
                        event.dataTransfer.dropEffect = 'move';
                      } catch {
                        // ignore
                      }
                      if (dropTarget !== row.id) setDropTarget(row.id);
                    },
                    onDragLeave: () => {
                      if (dropTarget === row.id) setDropTarget('');
                    },
                    onDrop: (event) => {
                      event.preventDefault();
                      const id = dragging === '' ? event.dataTransfer.getData('text/plain') : dragging;
                      setDragging('');
                      setDropTarget('');
                      if (id === '' || id === row.id) return;
                      move(id, index);
                      setActive(id);
                      setManaging(false);
                    },
                    onDragEnd: () => {
                      setDragging('');
                      setDropTarget('');
                    },
                    onKeyDown: (event) => {
                      if (!event.altKey) return;
                      if (event.key === 'ArrowLeft') {
                        event.preventDefault();
                        move(row.id, index - 1);
                      } else if (event.key === 'ArrowRight') {
                        event.preventDefault();
                        move(row.id, index + 1);
                      }
                    },
                  },
                  panelLabel(row.label, row.id),
                );
              }),
            ),
            h('span', { className: 'hub-head-spacer' }),
            h(
              'button',
              {
                type: 'button',
                className: 'hub-manage-btn',
                'aria-pressed': managing,
                onClick: () => setManaging((value) => !value),
              },
              managing ? t('manage.done') : t('manage.open'),
            ),
          ),
          h('div', { className: 'hub-body' }, body),
        );
      };
    }

    /** Registers a boundary above the page so the panel never goes blank. */
    function createHubShell(ctx, t, panels, bundles) {
      const HubPage = createHubPage(ctx, t, panels, bundles);
      return function HubShell(props) {
        return h(HubErrorBoundary, { fallback: crashedPane(t) }, h(HubPage, props));
      };
    }

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN }), 'harness-hub: dictionaries');
      const t = ctx.locale.bind(NS);
      const panels = createPanelStore(ctx);

      ctx.effect(() => {
        const offPanels = ctx.slots.subscribe('sidebar.panellist', () => panels.refresh());
        const offMain = ctx.slots.subscribe('main', () => panels.refresh());
        // Labels are thunks, so a locale switch re-renders the collected tabs.
        const offLocale = ctx.locale.subscribe(() => panels.refresh(true));
        panels.refresh();
        return () => {
          offPanels();
          offMain();
          offLocale();
        };
      }, 'harness-hub: collected sidebar panels');

      ctx.effect(() => {
        let off = () => {};
        try {
          if (ctx.remote !== undefined && typeof ctx.remote.$on === 'function') {
            off = ctx.remote.$on('plugin-manager/changed', () => {
              panels.refresh();
              bundles.invalidate();
              void bundles.refresh(true);
            });
          }
        } catch {
          // change events are optional; the list still refreshes on demand
        }
        return typeof off === 'function' ? off : () => {};
      }, 'harness-hub: bundle list changes');

      const bundles = createBundleStore(ctx);
      const HubShell = createHubShell(ctx, t, panels, bundles);

      ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: HUB_ID, locale: NS }, HubShell));

      ctx.slots.inject('sidebar.panellist', () =>
        ctx.slots.register(
          { name: 'sidebar.panellist', id: HUB_ID, order: 15, locale: NS, label: () => t('panel') },
          HubIcon,
        ),
      );

      // Hiding other rows needs the registry list; without it the sidebar stays
      // untouched and every row keeps working.
      if (panels.available) {
        const SidebarStyle = createSidebarStyle(panels);
        ctx.slots.inject('shell.overlay', () =>
          ctx.slots.register({ name: 'shell.overlay', id: 'harness-hub.sidebar-style', order: 5 }, SidebarStyle),
        );
      }
    }

    return {
      inject: ['slots', 'locale', 'layout', 'remote', 'remote.pluginManager'],
      apply,
    };
  },
});
