import { getSelected, getPlayers, clearSelected } from '../state.js';
import { sendMessage, sendCommand, joinServer, disconnect, showText, respawn, closeScreen, openUrl, dropItem, quitGame } from '../api.js';
import { toast } from '../toast.js';

const MC_CHAT_MAX = 256;
const MC_COMMAND_MAX = 256;
const MC_IP_MAX = 253;
const PORT_MIN = 1;
const PORT_MAX = 65535;

const IP_PATTERN = /^[a-zA-Z0-9.\-:]*$/;

let _container = null;

export const mount = (container) => {
    _container = container;
    render();
};

export const refresh = () => {
    if (!_container) return;
    preserveInputs(() => render());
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

const toNames = (uuids, nameMap) => uuids.map(u => nameMap[u] || u).join(', ');

const buildToast = (r, nameMap, action) => {
    if (!r) return { msg: 'Request failed', err: true };
    if (r.error) return { msg: r.error, err: true };

    const labels = {
        message:    { sent: 'Message sent', menu: 'In menu', nc: 'Not connected' },
        command:    { sent: 'Command sent', menu: 'In menu', nc: 'Not connected' },
        disconnect: { sent: 'Disconnected', menu: 'In menu', nc: 'Not connected' },
        text:       { sent: 'Sent', menu: 'In menu', nc: 'Not connected' },
        respawn:    { sent: 'Respawned', menu: 'In menu', nc: 'Not connected' },
        close:      { sent: 'Screen closed', menu: 'In menu', nc: 'Not connected' },
        url:        { sent: 'URL opened', menu: 'In menu', nc: 'Not connected' },
        drop:       { sent: 'Item dropped', menu: 'In menu', nc: 'Not connected' },
    }[action] || { sent: 'Done', menu: 'In menu', nc: 'Not connected' };

    const parts = [];
    if (r.sent?.length) parts.push(`${labels.sent}: ${toNames(r.sent, nameMap)}`);
    if (r.in_menu?.length) parts.push(`${labels.menu}: ${toNames(r.in_menu, nameMap)}`);
    if (r.not_connected?.length) parts.push(`${labels.nc}: ${toNames(r.not_connected, nameMap)}`);

    const err = !r.sent?.length;
    return { msg: parts.join(' | ') || 'No players affected', err };
};

const render = () => {
    const sel = getSelected();
    const players = getPlayers();
    const selPlayers = players.filter(p => sel.has(p.uuid));
    const uuids = [...sel];

    if (uuids.length === 0) {
        _container.innerHTML = '<div class="panel-empty">Select a player</div>';
        return;
    }

    const nameMap = Object.fromEntries(selPlayers.map(p => [p.uuid, p.name]));

    _container.innerHTML = `
        <div class="selected-bar">
            ${selPlayers.map(p => `<span class="tag ${p.state === 'menu' ? 'tag-muted' : ''}">${esc(p.name)}</span>`).join('')}
            <button class="btn btn-sm" id="ap-clear">Clear</button>
        </div>
        <div class="main-panel">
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
                <div class="section-label">Join Server</div>
                <div class="row">
                    <input id="ap-ip" type="text" placeholder="IP or hostname" maxlength="${MC_IP_MAX}" style="flex:2">
                    <input id="ap-port" type="text" inputmode="numeric" placeholder="25565" maxlength="5" style="flex:1;min-width:0">
                    <button class="btn btn-accent" id="ap-btn-join">Join</button>
                </div>
            </div>
            <div class="section">
                <div class="section-label">Text</div>
                <div class="row">
                    <select id="ap-text-type" style="flex:0 0 auto">
                        <option value="title">Title</option>
                        <option value="subtitle">Subtitle</option>
                        <option value="actionbar">Action Bar</option>
                    </select>
                    <input id="ap-text" type="text" placeholder="Text" maxlength="256">
                    <button class="btn btn-accent" id="ap-btn-text">Send</button>
                </div>
            </div>
            <div class="section">
                <div class="section-label">Open URL</div>
                <div class="row">
                    <input id="ap-url" type="text" placeholder="https://...">
                    <button class="btn btn-accent" id="ap-btn-url">Open</button>
                </div>
            </div>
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
                <div class="section-label">Disconnect</div>
                <div class="row">
                    <button class="btn btn-danger" id="ap-btn-dc">Disconnect</button>
                </div>
            </div>
            <div class="section">
                <div class="section-label">Quit Game</div>
                <div class="row">
                    <button class="btn btn-danger" id="ap-btn-quit">Quit</button>
                </div>
            </div>
        </div>
    `;

    bind(uuids, nameMap);
};

const bind = (uuids, nameMap) => {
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
        const { msg: text, err } = buildToast(r, nameMap, 'message');
        toast(text, err);
        if (r && !r.error) document.getElementById('ap-msg').value = '';
    });

    document.getElementById('ap-btn-cmd')?.addEventListener('click', async () => {
        const cmd = document.getElementById('ap-cmd').value.trim();
        if (!cmd) return;
        const r = await sendCommand(uuids, cmd).catch(() => null);
        const { msg: text, err } = buildToast(r, nameMap, 'command');
        toast(text, err);
        if (r && !r.error) document.getElementById('ap-cmd').value = '';
    });

    document.getElementById('ap-btn-join')?.addEventListener('click', async () => {
        const ip = document.getElementById('ap-ip').value.trim();
        const portRaw = document.getElementById('ap-port').value.trim() || '25565';
        const port = Number(portRaw);
        if (!ip || !isValidIp(ip)) { toast('Invalid IP', true); return; }
        if (!Number.isInteger(port) || port < PORT_MIN || port > PORT_MAX) { toast('Invalid port (1-65535)', true); return; }
        const sent = [];
        const failed = [];
        for (const uuid of uuids) {
            const r = await joinServer(uuid, ip, port).catch(() => null);
            if (r?.error === 'player_not_in_menu') failed.push(nameMap[uuid] || uuid);
            else if (r?.sent?.length) sent.push(nameMap[uuid] || uuid);
        }
        const parts = [];
        if (sent.length) parts.push(`Joining: ${sent.join(', ')}`);
        if (failed.length) parts.push(`In game: ${failed.join(', ')}`);
        toast(parts.join(' | ') || 'No players', !sent.length);
    });

    document.getElementById('ap-btn-text')?.addEventListener('click', async () => {
        const textType = document.getElementById('ap-text-type').value;
        const text = document.getElementById('ap-text').value.trim();
        if (!text) return;
        const r = await showText(uuids, textType, text, 10, 70, 20).catch(() => null);
        const { msg, err } = buildToast(r, nameMap, 'text');
        toast(msg, err);
    });

    document.getElementById('ap-btn-url')?.addEventListener('click', async () => {
        const url = document.getElementById('ap-url').value.trim();
        if (!url) return;
        const r = await openUrl(uuids, url).catch(() => null);
        const { msg, err } = buildToast(r, nameMap, 'url');
        toast(msg, err);
    });

    document.getElementById('ap-btn-respawn')?.addEventListener('click', async () => {
        const r = await respawn(uuids).catch(() => null);
        const { msg, err } = buildToast(r, nameMap, 'respawn');
        toast(msg, err);
    });

    document.getElementById('ap-btn-close')?.addEventListener('click', async () => {
        const r = await closeScreen(uuids).catch(() => null);
        const { msg, err } = buildToast(r, nameMap, 'close');
        toast(msg, err);
    });

    document.getElementById('ap-btn-drop')?.addEventListener('click', async () => {
        const r = await dropItem(uuids, false).catch(() => null);
        const { msg, err } = buildToast(r, nameMap, 'drop');
        toast(msg, err);
    });

    document.getElementById('ap-btn-dropall')?.addEventListener('click', async () => {
        const r = await dropItem(uuids, true).catch(() => null);
        const { msg, err } = buildToast(r, nameMap, 'drop');
        toast(msg, err);
    });

    document.getElementById('ap-btn-dc')?.addEventListener('click', async () => {
        const r = await disconnect(uuids).catch(() => null);
        const { msg, err } = buildToast(r, nameMap, 'disconnect');
        toast(msg, err);
    });

    document.getElementById('ap-btn-quit')?.addEventListener('click', async () => {
        const r = await quitGame(uuids).catch(() => null);
        const { msg, err } = buildToast(r, nameMap, 'disconnect');
        toast(msg, err);
    });
};

const isValidIp = (val) => val.length > 0 && val.length <= MC_IP_MAX && IP_PATTERN.test(val);

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
