import { isConfigured } from './config.js';
import { on, setPlayers } from './state.js';
import { renderSettings } from './views/settings.js';
import { mount as mountList, refresh as refreshList, syncSelection } from './views/playerList.js';
import { mount as mountActions, refresh as refreshActions } from './views/actionPanel.js';
import { mount as mountDatabase } from './views/database.js';
import { listPlayers } from './api.js';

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

const buildHeader = (activePath) => `
    <header class="app-header">
        <span class="app-title" id="hdr-home">imwn</span>
        <nav class="header-nav">
            <button class="btn-ghost ${activePath === '/dashboard' ? 'active' : ''}" id="hdr-dashboard">Dashboard</button>
            <button class="btn-ghost ${activePath === '/database' ? 'active' : ''}" id="hdr-db">Database</button>
            <button class="btn-ghost ${activePath === '/settings' ? 'active' : ''}" id="hdr-settings">Settings</button>
        </nav>
    </header>
`;

const bindHeader = (activePath) => {
    document.getElementById('hdr-home')?.addEventListener('click', () => navigateTo('/dashboard'));
    document.getElementById('hdr-dashboard')?.addEventListener('click', () => navigateTo('/dashboard'));
    document.getElementById('hdr-settings')?.addEventListener('click', () => navigateTo('/settings'));
    document.getElementById('hdr-db')?.addEventListener('click', () => navigateTo('/database'));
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
        dismissSplash();
        returnPath = (path !== '/settings') ? path : '/dashboard';
        if (path !== '/settings') history.replaceState(null, '', '/settings');
        app.innerHTML = buildHeader('/settings') + `<div class="page-body page-body-centered" id="page-content"></div>`;
        bindHeader('/settings');
        renderSettings(document.getElementById('page-content'), () => {
            startPoll();
            navigateTo(returnPath);
        });
        return;
    }

    if (path === '/settings') {
        stopPoll();
        app.innerHTML = buildHeader('/settings') + `<div class="page-body page-body-centered" id="page-content"></div>`;
        bindHeader('/settings');
        renderSettings(document.getElementById('page-content'), () => {
            startPoll();
            navigateTo(returnPath);
        });
        return;
    }

    if (path === '/database') {
        app.innerHTML = buildHeader('/database') + `<div class="page-body" id="page-content"></div>`;
        bindHeader('/database');
        mountDatabase(document.getElementById('page-content'));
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
    bindHeader('/dashboard');
    mountList(document.getElementById('player-list'));
    mountActions(document.getElementById('right-panel'));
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

window.addEventListener('popstate', render);

on('players', () => { refreshList(); });
on('selection', () => { syncSelection(); refreshActions(); });

render();

if (isConfigured()) startPoll();
