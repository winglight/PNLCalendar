import { setMessage, setAttributeMessage } from './i18n.js?v=20261002-i18n2';
import { initThemes } from './themes.js?v=20261002-i18n2';
import { openLogSidebar, closeLogSidebar, openLogModal } from './log-ui.js?v=20261002-i18n2';
import { chartInstances, updateStatistics } from './stats.js?v=20261002-i18n2';

export function selectView(view) {
    if (!['calendar', 'analytics', 'journal'].includes(view)) view = 'calendar';
    document.querySelectorAll('.view-panel').forEach(panel => { panel.hidden = panel.id !== `${view}View`; });
    document.querySelectorAll('.app-nav [data-view]').forEach(button => {
        const active = button.dataset.view === view;
        button.classList.toggle('active', active);
        if (active) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
    });
    document.getElementById('summaryStrip').hidden = view === 'journal';
    if (view === 'journal') openLogSidebar(); else closeLogSidebar();
    if (view === 'analytics') requestAnimationFrame(() => Object.values(chartInstances).forEach(chart => chart?.resize()));
}

function applyChartTheme() {
    const styles = getComputedStyle(document.documentElement);
    const token = name => styles.getPropertyValue(name).trim();
    if (typeof Chart === 'undefined') return;
    Chart.defaults.color = token('--muted');
    Chart.defaults.borderColor = token('--line');
    Object.values(chartInstances).forEach(chart => {
        if (!chart?.options) return;
        for (const scale of Object.values(chart.options.scales || {})) {
            if (scale.ticks) scale.ticks.color = token('--muted');
            if (scale.grid) scale.grid.color = token('--line');
        }
        if (chart.options.plugins?.legend?.labels) chart.options.plugins.legend.labels.color = token('--muted');
        chart.update('none');
    });
}

export function initUIShell() {
    initThemes();
    document.addEventListener('pnl:themechange', () => { updateStatistics(); applyChartTheme(); });
    applyChartTheme();
    document.querySelectorAll('.app-nav [data-view]').forEach(button => button.addEventListener('click', () => selectView(button.dataset.view)));
    document.querySelector('.app-brand').addEventListener('click', event => { event.preventDefault(); selectView('calendar'); });
    document.getElementById('closeLogSidebar').addEventListener('click', () => selectView('calendar'));
    const today = () => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    document.getElementById('newDailyLogBtn').addEventListener('click', () => openLogModal(today(), 'daily'));
    document.getElementById('newWeeklyLogBtn').addEventListener('click', () => openLogModal(today(), 'weekly'));
    const settings = document.getElementById('settingsDialog');
    // The legacy panels are opened by several different modules.
    const openPanels = [];
    const triggers = new Map();
    const selectors = 'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';
    const controls = panel => Array.from(panel.querySelectorAll(selectors)).filter(el => el.getClientRects().length && el.tabIndex >= 0);
    const panels = { importModal: 'showImportModalBtn', tradeModal: 'modalDate', aiConfigModal: 'aiConfigBtn', chartModal: 'chartModalTitle', statModal: 'statModalTitle', logModal: 'logModalTitle' };
    for (const [id, title] of Object.entries(panels)) {
        const panel = document.getElementById(id);
        if (!panel || typeof MutationObserver === 'undefined') continue;
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-modal', 'true');
        panel.setAttribute('aria-labelledby', title);
        panel.tabIndex = -1;
        new MutationObserver(() => {
            const index = openPanels.indexOf(panel);
            if (panel.getClientRects().length) {
                if (index !== -1) return;
                const active = document.activeElement;
                const opener = id === 'aiConfigModal' ? document.getElementById('settingsBtn') : active;
                triggers.set(panel, opener);
                openPanels.push(panel);
                if (!panel.contains(active)) (controls(panel)[0] || panel).focus();
            } else if (index !== -1) {
                openPanels.splice(index, 1);
                const opener = triggers.get(panel);
                triggers.delete(panel);
                if (index === openPanels.length && opener?.isConnected) opener.focus({ preventScroll: true });
            }
        }).observe(panel, { attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
    }
    document.addEventListener('keydown', event => {
        const top = openPanels.at(-1);
        if (!top || settings.open || event.defaultPrevented) return;
        if (event.key === 'Escape') {
            const close = top.querySelector('.close, .close-button');
            if (close) { event.preventDefault(); close.click(); }
            return;
        }
        if (event.key !== 'Tab') return;
        const items = controls(top);
        const edge = event.shiftKey ? items[0] : items.at(-1);
        if (!items.includes(document.activeElement) || edge === document.activeElement) {
            event.preventDefault();
            ((event.shiftKey ? items.at(-1) : items[0]) || top).focus();
        }
    });
    document.getElementById('settingsBtn').addEventListener('click', () => settings.showModal());
    document.getElementById('closeSettingsBtn').addEventListener('click', () => settings.close());
    settings.addEventListener('click', event => { if (event.target === settings) settings.close(); });
    ['aiConfigBtn', 'configR2Btn'].forEach(id => document.getElementById(id).addEventListener('click', () => settings.close()));
    document.getElementById('closeImportModalBtn').addEventListener('click', () => { document.getElementById('importModal').style.display = 'none'; });
    const more = document.getElementById('expandMetricsBtn');
    more.addEventListener('click', () => {
        const expanded = more.getAttribute('aria-expanded') !== 'true';
        more.setAttribute('aria-expanded', String(expanded));
        setMessage(more, expanded ? '收起辅助信息' : '展开辅助信息');
        document.getElementById('summaryStrip').classList.toggle('metrics-expanded', expanded);
    });
    document.querySelectorAll('.fullscreen-btn').forEach(button => button.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); button.click(); }
    }));
    document.querySelectorAll('.close, .close-button').forEach(button => {
        if (!button.getAttribute('aria-label')) setAttributeMessage(button, 'aria-label', '关闭');
        if (button.tagName === 'BUTTON') return;
        button.setAttribute('role', 'button'); button.tabIndex = 0;
        setAttributeMessage(button, 'aria-label', '关闭');
        button.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); button.click(); }
        });
    });
    document.addEventListener('keydown', event => {
        if (event.defaultPrevented || event.key !== 'Escape' || settings.open) return;
        const closeIds = ['closeLogModal', 'closeAiConfigModal', 'closeTradeModalBtn', 'closeImportModalBtn'];
        for (const id of closeIds) {
            const button = document.getElementById(id);
            const modal = button?.closest('.modal, .trade-modal, .import-modal');
            if (modal && !modal.classList.contains('hidden') && getComputedStyle(modal).display !== 'none') { button.click(); return; }
        }
        for (const id of ['statModal', 'chartModal']) {
            const modal = document.getElementById(id);
            if (modal?.style.display === 'flex') { modal.querySelector('.close-button')?.click(); return; }
        }
        document.getElementById('dateRangePicker').classList.remove('active');
        document.getElementById('symbolDropdown').classList.remove('active');
    });
    selectView('calendar');
}
