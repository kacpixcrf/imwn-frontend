import { isConfigured } from './config.js';
import { on, setPlayers } from './state.js';
import { renderSettings } from './views/settings.js';
import { mount as mountList, refresh as refreshList, syncSelection } from './views/playerList.js';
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
        <nav class="header-nav">
            <button class="btn-ghost ${activePath === '/dashboard' ? 'active' : ''}" data-link="/dashboard">Dashboard</button>
            <button class="btn-ghost ${activePath === '/database' ? 'active' : ''}" data-link="/database">Database</button>
            <button class="btn-ghost ${activePath === '/settings' ? 'active' : ''}" data-link="/settings">Settings</button>
        </nav>
    </header>
`;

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
        mountDatabase(document.getElementById('page-content'));
        return;
    }

    if (path.startsWith('/player/')) {
        const uuid = path.slice('/player/'.length);
        if (!uuid) { navigateTo('/database'); return; }
        stopPoll();
        ws.disconnect();
        app.innerHTML = buildHeader('/database') + `<div class="page-body" id="page-content"></div>`;
        mountProfile(document.getElementById('page-content'), uuid);
        return;
    }

    app.innerHTML = buildHeader('/dashboard') + `
        <div class="page-body dashboard-layout">
            <div class="sidebar">
                <div class="sidebar-body" id="player-list"></div>
            </div>
            <div id="right-panel" style="overflow:hidden;display:flex;flex-direction:column"></div>
        </div>
    `;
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
