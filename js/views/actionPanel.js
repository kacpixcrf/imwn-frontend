import { getSelected, getPlayers, clearSelected } from '../state.js';
import * as api from '../api.js';
import { toast } from '../toast.js';

const MC_CHAT_MAX = 256;
const MC_COMMAND_MAX = 256;
const MC_REASON_MAX = 256;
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
    _container.querySelectorAll('input').forEach(el => { if (el.id) saved[el.id] = el.value; });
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
    const n = uuids.length;

    if (n === 0) {
        _container.innerHTML = '<div class="panel-empty">Select a player</div>';
        return;
    }

    const nameMap = Object.fromEntries(selPlayers.map(p => [p.uuid, p.name]));
    const allInMenu = selPlayers.length > 0 && selPlayers.every(p => p.state === 'menu');
    const allInGame = selPlayers.length > 0 && selPlayers.every(p => p.state !== 'menu');

    _container.innerHTML = `
        <div class="selected-bar">
            ${selPlayers.map(p => `<span class="tag ${p.state === 'menu' ? 'tag-muted' : ''}">${esc(p.name)}</span>`).join('')}
            <button class="btn btn-sm" id="ap-clear">Clear</button>
        </div>
        <div class="main-panel">
            <div class="section">
                <div class="section-label">Message</div>
                <div class="row">
                    <input id="ap-msg" type="text" placeholder="Message text" maxlength="${MC_CHAT_MAX}" ${allInMenu ? 'disabled' : ''}>
                    <button class="btn btn-accent" id="ap-btn-msg" ${allInMenu ? 'disabled' : ''}>Send</button>
                </div>
                ${allInMenu ? '<div class="field-hint">All selected players are in menu</div>' : ''}
            </div>
            <div class="section">
                <div class="section-label">Command</div>
                <div class="row">
                    <input id="ap-cmd" type="text" placeholder="No leading slash" maxlength="${MC_COMMAND_MAX}" ${allInMenu ? 'disabled' : ''}>
                    <button class="btn btn-accent" id="ap-btn-cmd" ${allInMenu ? 'disabled' : ''}>Run</button>
                </div>
                ${allInMenu ? '<div class="field-hint">All selected players are in menu</div>' : ''}
            </div>
            <div class="section">
                <div class="section-label">Join Server</div>
                <div class="row">
                    <input id="ap-ip" type="text" placeholder="IP or hostname" maxlength="${MC_IP_MAX}" style="flex:2" ${allInGame ? 'disabled' : ''}>
                    <input id="ap-port" type="text" inputmode="numeric" placeholder="25565" maxlength="5" style="flex:1;min-width:0" ${allInGame ? 'disabled' : ''}>
                    <button class="btn btn-accent" id="ap-btn-join" ${allInGame ? 'disabled' : ''}>Join</button>
                </div>
                ${allInGame ? '<div class="field-hint">No selected players are in menu</div>' : ''}
            </div>
            <div class="section">
                <div class="section-label">Disconnect</div>
                <div class="row">
                    <input id="ap-dc-reason" type="text" placeholder="Reason (optional)" maxlength="${MC_REASON_MAX}">
                    <button class="btn btn-danger" id="ap-btn-dc">Disconnect</button>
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
        const r = await api.sendMessage(uuids, msg).catch(() => null);
        const { msg: text, err } = buildToast(r, nameMap, 'message');
        toast(text, err);
        if (r && !r.error) document.getElementById('ap-msg').value = '';
    });

    document.getElementById('ap-btn-cmd')?.addEventListener('click', async () => {
        const cmd = document.getElementById('ap-cmd').value.trim();
        if (!cmd) return;
        const r = await api.sendCommand(uuids, cmd).catch(() => null);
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
        let sent = [];
        let failed = [];
        for (const uuid of uuids) {
            const r = await api.joinServer(uuid, ip, port).catch(() => null);
            if (r?.error === 'player_not_in_menu') failed.push(nameMap[uuid] || uuid);
            else if (r?.sent?.length) sent.push(nameMap[uuid] || uuid);
        }
        const parts = [];
        if (sent.length) parts.push(`Joining: ${sent.join(', ')}`);
        if (failed.length) parts.push(`In game: ${failed.join(', ')}`);
        toast(parts.join(' | ') || 'No players', !sent.length);
    });

    document.getElementById('ap-btn-dc')?.addEventListener('click', async () => {
        const reason = document.getElementById('ap-dc-reason').value.trim() || null;
        const r = await api.disconnect(uuids, reason).catch(() => null);
        const { msg: text, err } = buildToast(r, nameMap, 'disconnect');
        toast(text, err);
    });
};

const isValidIp = (val) => val.length > 0 && val.length <= MC_IP_MAX && IP_PATTERN.test(val);

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
