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

    _container.innerHTML = `
        <div class="selected-bar">
            ${selPlayers.map(p => `<span class="tag">${esc(p.name)}</span>`).join('')}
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
                <div class="section-label">Disconnect</div>
                <div class="row">
                    <input id="ap-dc-reason" type="text" placeholder="Reason (optional)" maxlength="${MC_REASON_MAX}">
                    <button class="btn btn-danger" id="ap-btn-dc">Disconnect</button>
                </div>
            </div>
        </div>
    `;

    bind(uuids);
};

const bind = (uuids) => {
    document.getElementById('ap-clear')?.addEventListener('click', clearSelected);

    const ipEl = document.getElementById('ap-ip');
    const portEl = document.getElementById('ap-port');

    ipEl?.addEventListener('input', () => {
        const val = ipEl.value;
        if (!IP_PATTERN.test(val)) ipEl.value = val.replace(/[^a-zA-Z0-9.\-:]/g, '');
        ipEl.classList.toggle('input-invalid', val.length > 0 && !isValidIp(ipEl.value));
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
        toast(r ? `Sent to ${r.sent?.length ?? 0}` : 'Error', !r);
        if (r) document.getElementById('ap-msg').value = '';
    });

    document.getElementById('ap-btn-cmd')?.addEventListener('click', async () => {
        const cmd = document.getElementById('ap-cmd').value.trim();
        if (!cmd) return;
        const r = await api.sendCommand(uuids, cmd).catch(() => null);
        toast(r ? `Sent to ${r.sent?.length ?? 0}` : 'Error', !r);
        if (r) document.getElementById('ap-cmd').value = '';
    });

    document.getElementById('ap-btn-join')?.addEventListener('click', async () => {
        const ip = document.getElementById('ap-ip').value.trim();
        const portRaw = document.getElementById('ap-port').value.trim() || '25565';
        const port = Number(portRaw);
        if (!ip || !isValidIp(ip)) { toast('Invalid IP', true); return; }
        if (!Number.isInteger(port) || port < PORT_MIN || port > PORT_MAX) { toast('Invalid port (1-65535)', true); return; }
        let sent = 0;
        for (const uuid of uuids) {
            const r = await api.joinServer(uuid, ip, port).catch(() => null);
            if (r?.sent?.length) sent++;
        }
        toast(`Join sent to ${sent}`);
    });

    document.getElementById('ap-btn-dc')?.addEventListener('click', async () => {
        const reason = document.getElementById('ap-dc-reason').value.trim() || null;
        const r = await api.disconnect(uuids, reason).catch(() => null);
        toast(r ? `Disconnected ${r.sent?.length ?? 0}` : 'Error', !r);
    });
};

const isValidIp = (val) => {
    if (!val || val.length === 0 || val.length > MC_IP_MAX) return false;
    return IP_PATTERN.test(val) && val.length > 0;
};

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
