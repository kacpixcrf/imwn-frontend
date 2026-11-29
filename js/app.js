import { isConfigured } from './config.js';
import { on, getView, setView, setPlayers, getDetailUuid } from './state.js';
import { renderSettings } from './views/settings.js';
import { mount as mountList, refresh as refreshList, syncSelection } from './views/playerList.js';
import { mount as mountActions, refresh as refreshActions } from './views/actionPanel.js';
import { renderDetail } from './views/playerDetail.js';
import { listPlayers } from './api.js';

const app = document.getElementById('app');
let pollId = null;

const buildLayout = () => `
    <div class="layout">
        <div class="sidebar">
            <div class="sidebar-header">
                <span class="sidebar-title">imwn</span>
                <button class="btn-ghost" id="hdr-settings">Settings</button>
            </div>
            <div class="sidebar-body" id="player-list"></div>
            <div class="sidebar-footer">
                <span style="font-size:11px;color:var(--text-muted)">
                    <span class="refresh-dot"></span>Live
                </span>
            </div>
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

const renderDetailView = () => {
    app.innerHTML = buildLayout();
    document.getElementById('hdr-settings')?.addEventListener('click', () => setView('settings'));
    mountList(document.getElementById('player-list'));
    renderDetail(document.getElementById('right-panel'));
};

const render = () => {
    if (!isConfigured()) {
        stopPoll();
        renderSettings(app, () => { startPoll(); render(); });
        return;
    }

    const view = getView();

    if (view === 'settings') {
        stopPoll();
        renderSettings(app, () => { setView('main'); startPoll(); render(); });
        return;
    }

    if (view === 'detail') {
        renderDetailView();
        return;
    }

    renderMain();
};

const fetchPlayers = async () => {
    try {
        const data = await listPlayers();
        if (Array.isArray(data)) setPlayers(data);
    } catch {}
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
on('players', () => { refreshList(); refreshActions(); });
on('selection', () => { syncSelection(); refreshActions(); });

render();

if (isConfigured()) startPoll();
