import { isConfigured } from './config.js';
import { on, setPlayers } from './state.js';
import { renderSettings } from './views/settings.js';
import { mount as mountList, refresh as refreshList, syncSelection, refreshMobileList } from './views/playerList.js';
import { mount as mountActions, refresh as refreshActions } from './views/actionPanel.js';
import { mount as mountDatabase } from './views/database.js';
import { mount as mountProfile } from './views/playerProfile.js';
import { listPlayers } from './api.js';
import * as ws from './ws.js';

const app = document.getElementById('app');
let pollId = null;
let splashDone = false;
let returnPath = '/dashboard';

const route = () => window.location.pathname;

export const navigateTo = (path) => {
    history.pushState(null, '', path);
    render();
};

const dismissSplash = () => {
    if (splashDone) return;
    splashDone = true;
    const splash = document.getElementById('splash');
    if (!splash) return;
    splash.classList.add('leaving');
    setTimeout(() => {
        splash.remove();
        app.classList.add('ready');
    }, 400);
};

setTimeout(() => {
    if (!splashDone) document.getElementById('splash-hint')?.classList.add('visible');
}, 5000);

const buildHeader = (activePath) => `
    <header class="app-header">
        <span class="app-title" data-link="/dashboard">imwn</span>
        <nav class="header-nav" id="header-nav">
            <button class="btn-ghost ${activePath === '/dashboard' ? 'active' : ''}" data-link="/dashboard">Dashboard</button>
            <button class="btn-ghost ${activePath === '/database' ? 'active' : ''}" data-link="/database">Database</button>
            <button class="btn-ghost ${activePath === '/settings' ? 'active' : ''}" data-link="/settings">Settings</button>
        </nav>
        <button class="hamburger" id="hamburger" aria-label="Menu">
            <span></span><span></span><span></span>
        </button>
    </header>
    <div class="mobile-menu" id="mobile-menu">
        <button class="btn-ghost ${activePath === '/dashboard' ? 'active' : ''}" data-link="/dashboard">Dashboard</button>
        <button class="btn-ghost ${activePath === '/database' ? 'active' : ''}" data-link="/database">Database</button>
        <button class="btn-ghost ${activePath === '/settings' ? 'active' : ''}" data-link="/settings">Settings</button>
        ${activePath === '/dashboard' ? `
        <div class="mobile-menu-sep"></div>
        <div class="mobile-menu-label">Players</div>
        <div id="mobile-player-list"></div>
        ` : ''}
    </div>
`;

const bindHamburger = () => {
    const btn = document.getElementById('hamburger');
    const menu = document.getElementById('mobile-menu');
    if (!btn || !menu) return;
    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const opening = !menu.classList.contains('open');
        menu.classList.toggle('open');
        btn.classList.toggle('open');
        if (opening) refreshMobileList();
    });
    document.addEventListener('click', (e) => {
        if (!menu.contains(e.target) && e.target !== btn) {
            menu.classList.remove('open');
            btn.classList.remove('open');
        }
    });
    menu.querySelectorAll('[data-link]').forEach(el => {
        el.addEventListener('click', () => {
            menu.classList.remove('open');
            btn.classList.remove('open');
        });
    });
};

const initResizableSidebar = () => {
    const sidebar = document.querySelector('.sidebar');
    const handle = document.getElementById('sidebar-resize');
    if (!sidebar || !handle) return;
    let dragging = false;
    let startX = 0;
    let startW = 0;
    handle.addEventListener('mousedown', (e) => {
        dragging = true;
        startX = e.clientX;
        startW = sidebar.getBoundingClientRect().width;
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
    });
    document.addEventListener('mousemove', (e) => {
        if (!dragging) return;
        const delta = e.clientX - startX;
        const newW = Math.min(520, Math.max(180, startW + delta));
        sidebar.style.width = newW + 'px';
    });
    document.addEventListener('mouseup', () => {
        if (!dragging) return;
        dragging = false;
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
    });
};

const render = () => {
    const path = route();

    if (path === '/' || path === '') {
        history.replaceState(null, '', isConfigured() ? '/dashboard' : '/settings');
        render();
        return;
    }

    if (!isConfigured()) {
        stopPoll();
        ws.disconnect();
        dismissSplash();
        returnPath = (path !== '/settings') ? path : '/dashboard';
        if (path !== '/settings') history.replaceState(null, '', '/settings');
        app.innerHTML = buildHeader('/settings') + `<div class="page-body page-body-centered" id="page-content"></div>`;
        bindHamburger();
        renderSettings(document.getElementById('page-content'), () => {
            startPoll();
            navigateTo(returnPath);
        });
        return;
    }

    if (path === '/settings') {
        stopPoll();
        ws.disconnect();
        app.innerHTML = buildHeader('/settings') + `<div class="page-body page-body-centered" id="page-content"></div>`;
        bindHamburger();
        renderSettings(document.getElementById('page-content'), () => {
            startPoll();
            navigateTo(returnPath);
        });
        return;
    }

    if (path === '/database') {
        stopPoll();
        ws.disconnect();
        app.innerHTML = buildHeader('/database') + `<div class="page-body" id="page-content"></div>`;
        bindHamburger();
        mountDatabase(document.getElementById('page-content'));
        return;
    }

    if (path.startsWith('/player/')) {
        const uuid = path.slice('/player/'.length);
        if (!uuid) { navigateTo('/database'); return; }
        stopPoll();
        ws.disconnect();
        app.innerHTML = buildHeader('/database') + `<div class="page-body" id="page-content"></div>`;
        bindHamburger();
        mountProfile(document.getElementById('page-content'), uuid);
        return;
    }

    app.innerHTML = buildHeader('/dashboard') + `
        <div class="page-body dashboard-layout">
            <div class="sidebar" id="sidebar">
                <div class="sidebar-body" id="player-list"></div>
            </div>
            <div id="sidebar-resize" class="sidebar-resize-handle"></div>
            <div id="right-panel" style="overflow:hidden;display:flex;flex-direction:column;min-width:0;flex:1"></div>
        </div>
    `;
    bindHamburger();
    initResizableSidebar();
    mountList(document.getElementById('player-list'));
    mountActions(document.getElementById('right-panel'));
    ws.connect((players) => { setPlayers(players); dismissSplash(); });
    startPoll();
};

const fetchPlayers = async () => {
    try {
        const data = await listPlayers();
        if (Array.isArray(data)) setPlayers(data);
    } catch {}
    dismissSplash();
};

const startPoll = () => {
    stopPoll();
    fetchPlayers();
    pollId = setInterval(fetchPlayers, 5000);
};

const stopPoll = () => {
    clearInterval(pollId);
    pollId = null;
};

document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-link]');
    if (!el) return;
    e.preventDefault();
    navigateTo(el.dataset.link);
});

window.addEventListener('popstate', render);

on('players', () => { refreshList(); refreshActions(); });
on('selection', () => { syncSelection(); refreshActions(); });

render();

if (isConfigured()) startPoll();
