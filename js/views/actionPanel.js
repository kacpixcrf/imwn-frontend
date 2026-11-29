import { getSelected, getPlayers, clearSelected } from '../state.js';
import { sendMessage, sendCommand, joinServer, disconnect, showText, respawn, closeScreen, openUrl, dropItem, quitGame, movePlayer } from '../api.js';
import { getConfig } from '../config.js';
import { toast } from '../toast.js';

const MC_CHAT_MAX = 256;
const MC_COMMAND_MAX = 256;
const MC_IP_MAX = 253;
const PORT_MIN = 1;
const PORT_MAX = 65535;
const CHAT_LIMIT = 50;
const MOVE_SEND_INTERVAL = 400;
const MOVE_DURATION_MS = 800;

const IP_PATTERN = /^[a-zA-Z0-9.\-:]*$/;

let _container = null;
let _hasInGame = false;
let _hasInMenu = false;
let _view = 'controls';
let _chatUuid = null;
let _chatPollId = null;
let _moveIntervals = {};
let _moveMode = 'single';

export const mount = (container) => {
    _container = container;
    _hasInGame = false;
    _hasInMenu = false;
    _view = 'controls';
    stopChatPoll();
    stopAllMove();
    render();
};

export const refresh = () => {
    if (!_container) return;
    const sel = getSelected();
    const players = getPlayers();
    const selPlayers = players.filter(p => sel.has(p.uuid));
    const uuids = [...sel];

    if (uuids.length === 0) {
        stopChatPoll();
        stopAllMove();
        _view = 'controls';
        render();
        return;
    }

    const newHasInGame = selPlayers.some(p => p.state !== 'menu');
    const newHasInMenu = selPlayers.some(p => p.state === 'menu');

    if (newHasInGame === _hasInGame && newHasInMenu === _hasInMenu) {
        updateTags(selPlayers);
        if (_view === 'controls') updateStats(selPlayers);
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
    bar.querySelector('#ap-clear')?.addEventListener('click', () => { stopAllMove(); clearSelected(); });
};

const updateStats = (selPlayers) => {
    const el = _container.querySelector('.ap-stats');
    if (!el) return;
    el.innerHTML = renderStats(selPlayers);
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

const ok = (action) => toast(action, false);
const fail = (r) => toast(r?.error || 'Request failed', true);
const handle = (r, action) => {
    if (!r || r.error) { fail(r); return false; }
    if (!r.sent?.length && !r.not_connected?.length) { fail(r); return false; }
    ok(action);
    return true;
};

const dimLabel = (dim) => {
    if (!dim) return '';
    if (dim.includes('nether')) return 'Nether';
    if (dim.includes('end')) return 'End';
    return 'Overworld';
};

const renderStats = (selPlayers) => {
    if (selPlayers.length !== 1) return '';
    const p = selPlayers[0];
    if (p.state === 'menu') return '';
    const parts = [];
    if (p.ip) parts.push(`<span class="stat-item"><span class="stat-label">Server</span>${esc(p.ip)}</span>`);
    if (p.health != null) parts.push(`<span class="stat-item"><span class="stat-label">HP</span>${Math.round(p.health * 10) / 10}</span>`);
    if (p.food != null) parts.push(`<span class="stat-item"><span class="stat-label">Food</span>${p.food}</span>`);
    if (p.x != null) parts.push(`<span class="stat-item"><span class="stat-label">XYZ</span>${Math.round(p.x)} ${Math.round(p.y)} ${Math.round(p.z)}</span>`);
    if (p.dimension) parts.push(`<span class="stat-item"><span class="stat-label">Dim</span>${esc(dimLabel(p.dimension))}</span>`);
    return parts.join('');
};

const render = () => {
    const sel = getSelected();
    const players = getPlayers();
    const selPlayers = players.filter(p => sel.has(p.uuid));
    const uuids = [...sel];

    if (uuids.length === 0) {
        stopChatPoll();
        stopAllMove();
        _container.innerHTML = '<div class="panel-empty">Select a player</div>';
        _hasInGame = false;
        _hasInMenu = false;
        return;
    }

    const hasInGame = selPlayers.some(p => p.state !== 'menu');
    const hasInMenu = selPlayers.some(p => p.state === 'menu');
    const single = uuids.length === 1;
    _hasInGame = hasInGame;
    _hasInMenu = hasInMenu;

    const singleUuid = single ? uuids[0] : null;
    const statsHtml = renderStats(selPlayers);

    if (_view === 'chat') {
        _container.innerHTML = `
            <div class="selected-bar">
                ${selPlayers.map(p => `<span class="tag ${p.state === 'menu' ? 'tag-muted' : ''}">${esc(p.name)}</span>`).join('')}
                <button class="btn btn-sm" id="ap-clear">Clear</button>
            </div>
            <div class="ap-chat-view">
                <div class="ap-chat-view-header">
                    <button class="btn btn-sm" id="ap-chat-back">Back</button>
                </div>
                <div class="ap-chat-log" id="ap-chat-log"><div class="ap-chat-loading">Loading...</div></div>
            </div>
        `;
        document.getElementById('ap-clear')?.addEventListener('click', () => { stopAllMove(); clearSelected(); });
        document.getElementById('ap-chat-back')?.addEventListener('click', () => { stopChatPoll(); _view = 'controls'; render(); });
        if (singleUuid) startChatPoll(singleUuid);
        return;
    }

    stopChatPoll();

    _container.innerHTML = `
        <div class="selected-bar">
            ${selPlayers.map(p => `<span class="tag ${p.state === 'menu' ? 'tag-muted' : ''}">${esc(p.name)}</span>`).join('')}
            <button class="btn btn-sm" id="ap-clear">Clear</button>
        </div>
        <div class="ap-sections">
            ${statsHtml ? `<div class="ap-section ap-stats-section"><div class="ap-stats">${statsHtml}</div></div>` : ''}
            ${single && hasInGame ? `
            <div class="ap-section">
                <div class="ap-section-label">Message</div>
                <div class="ap-row">
                    <input id="ap-msg" type="text" placeholder="Message text" maxlength="${MC_CHAT_MAX}">
                    <button class="btn btn-accent" id="ap-btn-msg">Send</button>
                </div>
            </div>
            <div class="ap-section">
                <div class="ap-section-label">Command</div>
                <div class="ap-row">
                    <input id="ap-cmd" type="text" placeholder="No leading slash" maxlength="${MC_COMMAND_MAX}">
                    <button class="btn btn-accent" id="ap-btn-cmd">Run</button>
                </div>
            </div>
            <div class="ap-section">
                <div class="ap-section-label">Text</div>
                <div class="ap-row">
                    <select id="ap-text-type" style="flex:0 0 100px">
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
            <div class="ap-section">
                <div class="ap-section-label">Join Server</div>
                <div class="ap-row">
                    <input id="ap-ip" type="text" placeholder="IP or hostname" maxlength="${MC_IP_MAX}" style="flex:2">
                    <input id="ap-port" type="text" inputmode="numeric" placeholder="25565" maxlength="5" style="flex:0 0 70px;min-width:0">
                    <button class="btn btn-accent" id="ap-btn-join">Join</button>
                </div>
            </div>
            ` : ''}
            <div class="ap-section">
                <div class="ap-section-label">Open URL</div>
                <div class="ap-row">
                    <input id="ap-url" type="text" placeholder="https://...">
                    <button class="btn btn-accent" id="ap-btn-url">Open</button>
                </div>
            </div>
            ${single && hasInGame ? `
            <div class="ap-section">
                <div class="ap-section-label">Move <button class="btn btn-sm" id="ap-move-mode" style="margin-left:8px">${_moveMode === 'single' ? 'Single' : 'Toggle'}</button></div>
                <div class="move-grid">
                    <div></div>
                    <button class="btn move-btn" data-dir="forward">W</button>
                    <div></div>
                    <button class="btn move-btn" data-dir="left">A</button>
                    <button class="btn move-btn" data-dir="back">S</button>
                    <button class="btn move-btn" data-dir="right">D</button>
                    <button class="btn move-btn" data-dir="jump">Jump</button>
                    <button class="btn move-btn" data-dir="sneak">Sneak</button>
                    <button class="btn move-btn" data-dir="sprint">Sprint</button>
                </div>
            </div>
            <div class="ap-section">
                <div class="ap-section-label">Actions</div>
                <div class="ap-btn-grid">
                    <button class="btn ap-full-btn" id="ap-btn-respawn">Respawn</button>
                    <button class="btn ap-full-btn" id="ap-btn-close">Close GUI</button>
                    <button class="btn ap-full-btn" id="ap-btn-drop">Drop Item</button>
                    <button class="btn ap-full-btn" id="ap-btn-dropall">Drop Stack</button>
                </div>
            </div>
            <div class="ap-section">
                <div class="ap-section-label">Disconnect</div>
                <button class="btn btn-danger ap-full-btn" id="ap-btn-dc">Disconnect</button>
            </div>
            ` : ''}
            ${!single && hasInGame ? `
            <div class="ap-section">
                <div class="ap-section-label">Actions</div>
                <div class="ap-btn-grid">
                    <button class="btn ap-full-btn" id="ap-btn-respawn">Respawn</button>
                    <button class="btn ap-full-btn" id="ap-btn-close">Close GUI</button>
                    <button class="btn ap-full-btn" id="ap-btn-drop">Drop Item</button>
                    <button class="btn ap-full-btn" id="ap-btn-dropall">Drop Stack</button>
                </div>
            </div>
            <div class="ap-section">
                <div class="ap-section-label">Disconnect</div>
                <button class="btn btn-danger ap-full-btn" id="ap-btn-dc">Disconnect</button>
            </div>
            ` : ''}
            <div class="ap-section">
                <div class="ap-section-label">Quit Game</div>
                <button class="btn btn-danger ap-full-btn" id="ap-btn-quit">Quit</button>
            </div>
            ${singleUuid ? `
            <div class="ap-section">
                <button class="btn ap-full-btn" id="ap-btn-chat">Chat</button>
            </div>
            ` : ''}
        </div>
    `;

    restoreMoveToggleState();
    bind(uuids);
};

const restoreMoveToggleState = () => {
    Object.keys(_moveIntervals).forEach(dir => {
        const btn = _container.querySelector(`.move-btn[data-dir="${dir}"]`);
        if (btn) btn.classList.add('move-active');
    });
};

const stopAllMove = () => {
    Object.values(_moveIntervals).forEach(id => clearInterval(id));
    _moveIntervals = {};
};

const startChatPoll = (uuid) => {
    stopChatPoll();
    _chatUuid = uuid;
    fetchChat(uuid);
    _chatPollId = setInterval(() => fetchChat(uuid), 5000);
};

const stopChatPoll = () => {
    if (_chatPollId) { clearInterval(_chatPollId); _chatPollId = null; }
    _chatUuid = null;
};

const fetchChat = async (uuid) => {
    const el = document.getElementById('ap-chat-log');
    if (!el) { stopChatPoll(); return; }
    try {
        const { key, url: base } = getConfig();
        const res = await fetch(`${base}/api/players/${uuid}/chat?limit=${CHAT_LIMIT}`, { headers: { 'Authorization': `Bearer ${key}` } });
        if (!res.ok) throw new Error();
        const data = await res.json();
        const entries = Array.isArray(data) ? data : (data.entries ?? []);
        const sorted = [...entries].sort((a, b) => new Date(a.sent_at) - new Date(b.sent_at));
        if (sorted.length === 0) {
            el.innerHTML = '<div class="ap-chat-empty">No messages</div>';
        } else {
            el.innerHTML = sorted.map(e => `<div class="ap-chat-entry"><span class="ap-chat-time">${fmtTime(e.sent_at)}</span><span class="ap-chat-kind kind-tag kind-${esc(e.kind)}">${esc(e.kind)}</span><span class="ap-chat-content">${esc(e.content)}</span></div>`).join('');
        }
        el.scrollTop = el.scrollHeight;
    } catch {
        const existing = el.querySelector('.ap-chat-entry');
        if (!existing) el.innerHTML = '<div class="ap-chat-empty">Failed to load</div>';
    }
};

const bind = (uuids) => {
    _container.querySelector('#ap-clear')?.addEventListener('click', () => { stopAllMove(); clearSelected(); });

    document.getElementById('ap-btn-chat')?.addEventListener('click', () => { _view = 'chat'; render(); });

    document.getElementById('ap-move-mode')?.addEventListener('click', () => {
        stopAllMove();
        _container.querySelectorAll('.move-btn').forEach(b => b.classList.remove('move-active'));
        _moveMode = _moveMode === 'single' ? 'toggle' : 'single';
        const btn = document.getElementById('ap-move-mode');
        if (btn) btn.textContent = _moveMode === 'single' ? 'Single' : 'Toggle';
    });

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
        if (handle(r, 'Message sent')) document.getElementById('ap-msg').value = '';
    });

    document.getElementById('ap-btn-cmd')?.addEventListener('click', async () => {
        const cmd = document.getElementById('ap-cmd').value.trim();
        if (!cmd) return;
        const r = await sendCommand(uuids, cmd).catch(() => null);
        if (handle(r, 'Command sent')) document.getElementById('ap-cmd').value = '';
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
        anyOk ? toast('Joining', false) : toast('Not connected', true);
    });

    document.getElementById('ap-btn-text')?.addEventListener('click', async () => {
        const textType = document.getElementById('ap-text-type').value;
        const text = document.getElementById('ap-text').value.trim();
        if (!text) return;
        const r = await showText(uuids, textType, text, 10, 70, 20).catch(() => null);
        handle(r, 'Sent');
    });

    document.getElementById('ap-btn-url')?.addEventListener('click', async () => {
        const url = document.getElementById('ap-url').value.trim();
        if (!url) return;
        const r = await openUrl(uuids, url).catch(() => null);
        handle(r, 'URL opened');
    });

    _container.querySelectorAll('.move-btn[data-dir]').forEach(btn => {
        btn.addEventListener('click', () => {
            const dir = btn.dataset.dir;
            if (_moveMode === 'toggle') {
                if (_moveIntervals[dir]) {
                    clearInterval(_moveIntervals[dir]);
                    delete _moveIntervals[dir];
                    btn.classList.remove('move-active');
                } else {
                    const send = () => movePlayer(uuids, dir, MOVE_DURATION_MS).catch(() => null);
                    send();
                    _moveIntervals[dir] = setInterval(send, MOVE_SEND_INTERVAL);
                    btn.classList.add('move-active');
                }
            } else {
                movePlayer(uuids, dir, MOVE_DURATION_MS).catch(() => null);
            }
        });
    });

    document.getElementById('ap-btn-respawn')?.addEventListener('click', async () => {
        const r = await respawn(uuids).catch(() => null);
        handle(r, 'Respawned');
    });

    document.getElementById('ap-btn-close')?.addEventListener('click', async () => {
        const r = await closeScreen(uuids).catch(() => null);
        handle(r, 'Screen closed');
    });

    document.getElementById('ap-btn-drop')?.addEventListener('click', async () => {
        const r = await dropItem(uuids, false).catch(() => null);
        handle(r, 'Item dropped');
    });

    document.getElementById('ap-btn-dropall')?.addEventListener('click', async () => {
        const r = await dropItem(uuids, true).catch(() => null);
        handle(r, 'Stack dropped');
    });

    document.getElementById('ap-btn-dc')?.addEventListener('click', async () => {
        const r = await disconnect(uuids).catch(() => null);
        handle(r, 'Disconnected');
    });

    document.getElementById('ap-btn-quit')?.addEventListener('click', async () => {
        const r = await quitGame(uuids).catch(() => null);
        handle(r, 'Quit sent');
    });
};

const fmtTime = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}`;
};

const isValidIp = (val) => val.length > 0 && val.length <= MC_IP_MAX && IP_PATTERN.test(val);

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
