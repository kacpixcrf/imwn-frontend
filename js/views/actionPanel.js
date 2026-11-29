import { getSelected, getPlayers, clearSelected } from '../state.js';
import { sendMessage, sendCommand, joinServer, disconnect, showText, respawn, closeScreen, openUrl, dropItem, quitGame, movePlayer, requestInventory } from '../api.js';
import { toast } from '../toast.js';

const MC_CHAT_MAX = 256;
const MC_COMMAND_MAX = 256;
const MC_IP_MAX = 253;
const PORT_MIN = 1;
const PORT_MAX = 65535;
const LOG_MAX = 20;

const IP_PATTERN = /^[a-zA-Z0-9.\-:]*$/;

let _container = null;
let _hasInGame = false;
let _hasInMenu = false;
let _actionLog = [];

export const mount = (container) => {
    _container = container;
    _hasInGame = false;
    _hasInMenu = false;
    render();
};

export const refresh = () => {
    if (!_container) return;
    const sel = getSelected();
    const players = getPlayers();
    const selPlayers = players.filter(p => sel.has(p.uuid));
    const uuids = [...sel];

    if (uuids.length === 0) {
        render();
        return;
    }

    const newHasInGame = selPlayers.some(p => p.state !== 'menu');
    const newHasInMenu = selPlayers.some(p => p.state === 'menu');

    if (newHasInGame === _hasInGame && newHasInMenu === _hasInMenu) {
        updateTags(selPlayers);
        return;
    }

    preserveInputs(() => render());
};

const updateTags = (selPlayers) => {
    const bar = _container.querySelector('.selected-bar');
    if (!bar) return;
    const btn = bar.querySelector('#ap-clear');
    const btnHtml = btn ? btn.outerHTML : '<button class="btn btn-sm" id="ap-clear">Clear</button>';
    bar.innerHTML = selPlayers.map(p => `<span class="tag ${p.state === 'menu' ? 'tag-muted' : ''}">${esc(p.name)}</span>`).join('') + btnHtml;
    bar.querySelector('#ap-clear')?.addEventListener('click', clearSelected);
};

const preserveInputs = (fn) => {
    const saved = {};
    const focusedId = document.activeElement?.id || null;
    const focusedStart = document.activeElement?.selectionStart ?? null;
    const focusedEnd = document.activeElement?.selectionEnd ?? null;
    _container.querySelectorAll('input, select').forEach(el => { if (el.id) saved[el.id] = el.value; });
    fn();
    Object.entries(saved).forEach(([id, val]) => {
        const el = document.getElementById(id);
        if (el && val) el.value = val;
    });
    if (focusedId) {
        const el = document.getElementById(focusedId);
        if (el) {
            el.focus();
            try { el.setSelectionRange(focusedStart, focusedEnd); } catch {}
        }
    }
};

const logAction = (action, names) => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    _actionLog.unshift({ time: `${hh}:${mm}:${ss}`, action, names });
    if (_actionLog.length > LOG_MAX) _actionLog.length = LOG_MAX;
    rerenderLog();
};

const rerenderLog = () => {
    const el = _container?.querySelector('.action-log-list');
    if (!el) return;
    el.innerHTML = renderLogItems();
};

const renderLogItems = () => {
    if (!_actionLog.length) return '<div class="log-empty">No actions yet</div>';
    return _actionLog.map(e => `
        <div class="log-entry">
            <span class="log-time">${esc(e.time)}</span>
            <span class="log-action">${esc(e.action)}</span>
            ${e.names?.length ? `<span class="log-players">${e.names.map(esc).join(', ')}</span>` : ''}
        </div>
    `).join('');
};

const ok = (action) => toast(action, false);
const fail = (r) => toast(r?.error || 'Request failed', true);
const handle = (r, action, names) => {
    if (!r || r.error) { fail(r); return false; }
    if (!r.sent?.length && !r.not_connected?.length) { fail(r); return false; }
    ok(action);
    logAction(action, names);
    return true;
};

const render = () => {
    const sel = getSelected();
    const players = getPlayers();
    const selPlayers = players.filter(p => sel.has(p.uuid));
    const uuids = [...sel];

    if (uuids.length === 0) {
        _container.innerHTML = `
            <div class="panel-empty">Select a player</div>
            ${renderLog()}
        `;
        _hasInGame = false;
        _hasInMenu = false;
        return;
    }

    const hasInGame = selPlayers.some(p => p.state !== 'menu');
    const hasInMenu = selPlayers.some(p => p.state === 'menu');
    _hasInGame = hasInGame;
    _hasInMenu = hasInMenu;

    _container.innerHTML = `
        <div class="selected-bar">
            ${selPlayers.map(p => `<span class="tag ${p.state === 'menu' ? 'tag-muted' : ''}">${esc(p.name)}</span>`).join('')}
            <button class="btn btn-sm" id="ap-clear">Clear</button>
        </div>
        <div class="main-panel">
            ${hasInGame ? `
            <div class="section">
                <div class="section-label">Message</div>
                <div class="row">
                    <input id="ap-msg" type="text" placeholder="Message text" maxlength="${MC_CHAT_MAX}">
                    <button class="btn btn-accent" id="ap-btn-msg">Send</button>
                </div>
            </div>
            <div class="section">
                <div class="section-label">Command</div>
                <div class="row">
                    <input id="ap-cmd" type="text" placeholder="No leading slash" maxlength="${MC_COMMAND_MAX}">
                    <button class="btn btn-accent" id="ap-btn-cmd">Run</button>
                </div>
            </div>
            <div class="section">
                <div class="section-label">Text</div>
                <div class="row">
                    <select id="ap-text-type">
                        <option value="title">Title</option>
                        <option value="subtitle">Subtitle</option>
                        <option value="actionbar">Action Bar</option>
                    </select>
                    <input id="ap-text" type="text" placeholder="Text" maxlength="256">
                    <button class="btn btn-accent" id="ap-btn-text">Send</button>
                </div>
            </div>
            ` : ''}
            ${hasInMenu ? `
            <div class="section">
                <div class="section-label">Join Server</div>
                <div class="row">
                    <input id="ap-ip" type="text" placeholder="IP or hostname" maxlength="${MC_IP_MAX}" style="flex:2">
                    <input id="ap-port" type="text" inputmode="numeric" placeholder="25565" maxlength="5" style="flex:0 0 70px;min-width:0">
                    <button class="btn btn-accent" id="ap-btn-join">Join</button>
                </div>
            </div>
            ` : ''}
            <div class="section">
                <div class="section-label">Open URL</div>
                <div class="row">
                    <input id="ap-url" type="text" placeholder="https://...">
                    <button class="btn btn-accent" id="ap-btn-url">Open</button>
                </div>
            </div>
            ${hasInGame ? `
            <div class="section">
                <div class="section-label">Actions</div>
                <div class="row">
                    <button class="btn" id="ap-btn-respawn">Respawn</button>
                    <button class="btn" id="ap-btn-close">Close GUI</button>
                    <button class="btn" id="ap-btn-drop">Drop Item</button>
                    <button class="btn" id="ap-btn-dropall">Drop Stack</button>
                </div>
            </div>
            <div class="section">
                <div class="section-label">Move</div>
                <div class="move-grid">
                    <div></div>
                    <button class="btn move-btn" id="ap-btn-fwd" data-dir="forward">W</button>
                    <div></div>
                    <button class="btn move-btn" id="ap-btn-left" data-dir="left">A</button>
                    <button class="btn move-btn" id="ap-btn-back" data-dir="back">S</button>
                    <button class="btn move-btn" id="ap-btn-right" data-dir="right">D</button>
                    <button class="btn move-btn" id="ap-btn-jump" data-dir="jump">Jump</button>
                    <button class="btn move-btn" id="ap-btn-sneak" data-dir="sneak">Sneak</button>
                    <button class="btn move-btn" id="ap-btn-sprint" data-dir="sprint">Sprint</button>
                </div>
                <div class="row" style="margin-top:8px">
                    <label class="move-label">ms</label>
                    <input id="ap-move-ms" type="text" inputmode="numeric" value="500" style="flex:0 0 70px;min-width:0">
                </div>
            </div>
            <div class="section">
                <div class="section-label">Inventory</div>
                <div class="row">
                    <button class="btn" id="ap-btn-inv">Refresh Inventory</button>
                </div>
                <div class="inv-grid" id="ap-inv-grid">${renderInventoryItems(selPlayers)}</div>
            </div>
            <div class="section">
                <div class="section-label">Disconnect</div>
                <div class="row">
                    <button class="btn btn-danger" id="ap-btn-dc">Disconnect</button>
                </div>
            </div>
            ` : ''}
            <div class="section">
                <div class="section-label">Quit Game</div>
                <div class="row">
                    <button class="btn btn-danger" id="ap-btn-quit">Quit</button>
                </div>
            </div>
        </div>
        ${renderLog()}
    `;

    bind(uuids, selPlayers);
};

const renderLog = () => `
    <div class="action-log">
        <div class="action-log-title">Action Log</div>
        <div class="action-log-list">${renderLogItems()}</div>
    </div>
`;

const bind = (uuids, selPlayers) => {
    const names = selPlayers.map(p => p.name);
    document.getElementById('ap-clear')?.addEventListener('click', clearSelected);

    const ipEl = document.getElementById('ap-ip');
    const portEl = document.getElementById('ap-port');

    ipEl?.addEventListener('input', () => {
        if (!IP_PATTERN.test(ipEl.value)) ipEl.value = ipEl.value.replace(/[^a-zA-Z0-9.\-:]/g, '');
        ipEl.classList.toggle('input-invalid', ipEl.value.length > 0 && !isValidIp(ipEl.value));
    });

    portEl?.addEventListener('input', () => {
        portEl.value = portEl.value.replace(/[^0-9]/g, '');
        const n = Number(portEl.value);
        portEl.classList.toggle('input-invalid', portEl.value.length > 0 && (n < PORT_MIN || n > PORT_MAX));
    });

    document.getElementById('ap-btn-msg')?.addEventListener('click', async () => {
        const msg = document.getElementById('ap-msg').value.trim();
        if (!msg) return;
        const r = await sendMessage(uuids, msg).catch(() => null);
        if (handle(r, 'Message sent', names)) document.getElementById('ap-msg').value = '';
    });

    document.getElementById('ap-btn-cmd')?.addEventListener('click', async () => {
        const cmd = document.getElementById('ap-cmd').value.trim();
        if (!cmd) return;
        const r = await sendCommand(uuids, cmd).catch(() => null);
        if (handle(r, 'Command sent', names)) document.getElementById('ap-cmd').value = '';
    });

    document.getElementById('ap-btn-join')?.addEventListener('click', async () => {
        const ip = document.getElementById('ap-ip').value.trim();
        const portRaw = document.getElementById('ap-port').value.trim() || '25565';
        const port = Number(portRaw);
        if (!ip || !isValidIp(ip)) { toast('Invalid IP', true); return; }
        if (!Number.isInteger(port) || port < PORT_MIN || port > PORT_MAX) { toast('Invalid port (1-65535)', true); return; }
        let anyOk = false;
        for (const uuid of uuids) {
            const r = await joinServer(uuid, ip, port).catch(() => null);
            if (r?.sent?.length) anyOk = true;
            else if (r?.error) { toast(r.error, true); return; }
        }
        if (anyOk) logAction('Join server', names);
        anyOk ? toast('Joining', false) : toast('Not connected', true);
    });

    document.getElementById('ap-btn-text')?.addEventListener('click', async () => {
        const textType = document.getElementById('ap-text-type').value;
        const text = document.getElementById('ap-text').value.trim();
        if (!text) return;
        const r = await showText(uuids, textType, text, 10, 70, 20).catch(() => null);
        handle(r, 'Text sent', names);
    });

    document.getElementById('ap-btn-url')?.addEventListener('click', async () => {
        const url = document.getElementById('ap-url').value.trim();
        if (!url) return;
        const r = await openUrl(uuids, url).catch(() => null);
        handle(r, 'URL opened', names);
    });

    document.getElementById('ap-btn-respawn')?.addEventListener('click', async () => {
        const r = await respawn(uuids).catch(() => null);
        handle(r, 'Respawned', names);
    });

    document.getElementById('ap-btn-close')?.addEventListener('click', async () => {
        const r = await closeScreen(uuids).catch(() => null);
        handle(r, 'Screen closed', names);
    });

    document.getElementById('ap-btn-drop')?.addEventListener('click', async () => {
        const r = await dropItem(uuids, false).catch(() => null);
        handle(r, 'Item dropped', names);
    });

    document.getElementById('ap-btn-dropall')?.addEventListener('click', async () => {
        const r = await dropItem(uuids, true).catch(() => null);
        handle(r, 'Stack dropped', names);
    });

    document.getElementById('ap-btn-dc')?.addEventListener('click', async () => {
        const r = await disconnect(uuids).catch(() => null);
        handle(r, 'Disconnected', names);
    });

    document.getElementById('ap-btn-quit')?.addEventListener('click', async () => {
        const r = await quitGame(uuids).catch(() => null);
        handle(r, 'Quit sent', names);
    });

    _container.querySelectorAll('.move-btn[data-dir]').forEach(btn => {
        btn.addEventListener('click', async () => {
            const dir = btn.dataset.dir;
            const ms = Math.max(50, Math.min(10000, parseInt(document.getElementById('ap-move-ms')?.value || '500', 10) || 500));
            const r = await movePlayer(uuids, dir, ms).catch(() => null);
            handle(r, `Move ${dir}`, names);
        });
    });

    document.getElementById('ap-btn-inv')?.addEventListener('click', async () => {
        const r = await requestInventory(uuids).catch(() => null);
        handle(r, 'Inventory requested', names);
    });
};

const isValidIp = (val) => val.length > 0 && val.length <= MC_IP_MAX && IP_PATTERN.test(val);

const renderInventoryItems = (selPlayers) => {
    const items = selPlayers.length === 1 ? (selPlayers[0].inventory ?? []) : [];
    if (!items.length) return '<div class="inv-empty">No inventory data — click Refresh Inventory</div>';
    return items.map(item => `
        <div class="inv-item" title="${esc(item.id)}">
            <span class="inv-count">${item.count}</span>
            <span class="inv-name">${esc(item.name)}</span>
            <span class="inv-id">${esc(item.id.replace('minecraft:', ''))}</span>
        </div>
    `).join('');
};

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
