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

const buildLayout = (activePath) => `
    <div class="layout">
        <div class="sidebar">
            <div class="sidebar-header">
                <span class="sidebar-title" style="cursor:pointer" id="hdr-home">imwn</span>
                <div class="header-actions">
                    <button class="btn-ghost ${activePath === '/database' ? 'active' : ''}" id="hdr-db">Database</button>
                    <button class="btn-ghost ${activePath === '/settings' ? 'active' : ''}" id="hdr-settings">Settings</button>
                </div>
            </div>
            <div class="sidebar-body" id="player-list"></div>
        </div>
        <div id="right-panel" style="overflow:hidden;display:flex;flex-direction:column"></div>
    </div>
`;

const bindHeader = (activePath) => {
    document.getElementById('hdr-home')?.addEventListener('click', () => navigateTo('/'));
    document.getElementById('hdr-settings')?.addEventListener('click', () =>
        navigateTo(activePath === '/settings' ? '/' : '/settings')
    );
    document.getElementById('hdr-db')?.addEventListener('click', () =>
        navigateTo(activePath === '/database' ? '/' : '/database')
    );
};

const render = () => {
    const path = route();

    if (!isConfigured()) {
        stopPoll();
        dismissSplash();
        if (path !== '/settings') {
            history.replaceState(null, '', '/settings');
        }
        app.innerHTML = buildLayout('/settings');
        bindHeader('/settings');
        mountList(document.getElementById('player-list'));
        renderSettings(document.getElementById('right-panel'), () => {
            startPoll();
            navigateTo('/');
        });
        return;
    }

    if (path === '/settings') {
        stopPoll();
        app.innerHTML = buildLayout('/settings');
        bindHeader('/settings');
        mountList(document.getElementById('player-list'));
        renderSettings(document.getElementById('right-panel'), () => {
            startPoll();
            navigateTo('/');
        });
        return;
    }

    if (path === '/database') {
        app.innerHTML = buildLayout('/database');
        bindHeader('/database');
        mountList(document.getElementById('player-list'));
        mountDatabase(document.getElementById('right-panel'));
        return;
    }

    app.innerHTML = buildLayout('/');
    bindHeader('/');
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
