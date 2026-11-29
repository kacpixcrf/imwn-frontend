import { isConfigured } from './config.js';
import { on, getView, setView, setPlayers } from './state.js';
import { renderSettings } from './views/settings.js';
import { mount as mountList, refresh as refreshList, syncSelection } from './views/playerList.js';
import { mount as mountActions, refresh as refreshActions } from './views/actionPanel.js';
import { listPlayers } from './api.js';

const app = document.getElementById('app');
let pollId = null;
let splashDone = false;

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

const buildLayout = () => `
    <div class="layout">
        <div class="sidebar">
            <div class="sidebar-header">
                <span class="sidebar-title">imwn</span>
                <button class="btn-ghost" id="hdr-settings">Settings</button>
            </div>
            <div class="sidebar-body" id="player-list"></div>
        </div>
        <div id="right-panel" style="overflow:hidden;display:flex;flex-direction:column"></div>
    </div>
`;

const renderMain = () => {
    app.innerHTML = buildLayout();
    document.getElementById('hdr-settings')?.addEventListener('click', () => setView('settings'));
    mountList(document.getElementById('player-list'));
    mountActions(document.getElementById('right-panel'));
};

const render = () => {
    if (!isConfigured()) {
        stopPoll();
        dismissSplash();
        renderSettings(app, () => { startPoll(); render(); });
        return;
    }

    const view = getView();

    if (view === 'settings') {
        stopPoll();
        renderSettings(app, () => { setView('main'); startPoll(); render(); });
        return;
    }

    renderMain();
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

on('view', render);
on('players', () => { refreshList(); });
on('selection', () => { syncSelection(); refreshActions(); });

render();

if (isConfigured()) startPoll();
