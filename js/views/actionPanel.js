import { getSelected, getPlayers, clearSelected } from '../state.js';
import * as api from '../api.js';
import { toast } from '../toast.js';

let _container = null;

export const mount = (container) => {
    _container = container;
    render();
};

export const refresh = () => {
    if (!_container) return;
    render();
};

const render = () => {
    const sel = getSelected();
    const players = getPlayers();
    const selPlayers = players.filter(p => sel.has(p.uuid));
    const uuids = [...sel];
    const n = uuids.length;

    _container.innerHTML = `
        ${n > 0 ? `
        <div class="selected-bar">
            <span>Selected:</span>
            ${selPlayers.map(p => `<span class="tag">${esc(p.name)}</span>`).join('')}
            <button class="btn btn-sm" id="ap-clear">Clear</button>
        </div>` : ''}
        <div class="main-panel">
            <div class="section">
                <div class="section-label">Message</div>
                <div class="row">
                    <input id="ap-msg" type="text" placeholder="Message text">
                    <button class="btn btn-accent" id="ap-btn-msg" ${n === 0 ? 'disabled' : ''}>Send</button>
                </div>
            </div>
            <div class="section">
                <div class="section-label">Command</div>
                <div class="row">
                    <input id="ap-cmd" type="text" placeholder="Command (no leading slash)">
                    <button class="btn btn-accent" id="ap-btn-cmd" ${n === 0 ? 'disabled' : ''}>Run</button>
                </div>
            </div>
            <div class="section">
                <div class="section-label">Join Server</div>
                <div class="row">
                    <input id="ap-ip" type="text" placeholder="IP" style="flex:2">
                    <input id="ap-port" type="number" placeholder="25565" value="25565" style="flex:1;min-width:0">
                    <button class="btn btn-accent" id="ap-btn-join" ${n === 0 ? 'disabled' : ''}>Join</button>
                </div>
            </div>
            <div class="section">
                <div class="section-label">Disconnect</div>
                <div class="row">
                    <input id="ap-dc-reason" type="text" placeholder="Reason (optional, default: Disconnected)">
                    <button class="btn btn-danger" id="ap-btn-dc" ${n === 0 ? 'disabled' : ''}>Disconnect</button>
                </div>
            </div>
            <div class="section">
                <div class="section-label">Broadcast Disconnect</div>
                <div class="row">
                    <input id="ap-bdc-reason" type="text" placeholder="Reason (optional)">
                    <button class="btn btn-danger" id="ap-btn-bdc">Disconnect All</button>
                </div>
            </div>
        </div>
    `;

    bind(uuids);
};

const bind = (uuids) => {
    document.getElementById('ap-clear')?.addEventListener('click', clearSelected);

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
        const port = document.getElementById('ap-port').value || '25565';
        if (!ip) return;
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

    document.getElementById('ap-btn-bdc')?.addEventListener('click', async () => {
        const reason = document.getElementById('ap-bdc-reason').value.trim() || null;
        const r = await api.broadcastDisconnect(reason).catch(() => null);
        toast(r ? `Broadcast disconnect sent` : 'Error', !r);
    });
};

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
