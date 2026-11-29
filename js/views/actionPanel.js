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
    preserveInputs(() => render());
};

const preserveInputs = (fn) => {
    const saved = {};
    _container.querySelectorAll('input').forEach(el => { if (el.id) saved[el.id] = el.value; });
    fn();
    Object.entries(saved).forEach(([id, val]) => {
        const el = document.getElementById(id);
        if (el && val) el.value = val;
    });
};

const render = () => {
    const sel = getSelected();
    const players = getPlayers();
    const selPlayers = players.filter(p => sel.has(p.uuid));
    const uuids = [...sel];
    const n = uuids.length;

    if (n > 0) {
        renderSelected(selPlayers, uuids);
    } else {
        renderAll();
    }
};

const renderSelected = (selPlayers, uuids) => {
    const n = uuids.length;
    _container.innerHTML = `
        <div class="selected-bar">
            ${selPlayers.map(p => `<span class="tag">${esc(p.name)}</span>`).join('')}
            <button class="btn btn-sm" id="ap-clear">Clear</button>
        </div>
        <div class="main-panel">
            <div class="section">
                <div class="section-label">Message</div>
                <div class="row">
                    <input id="ap-msg" type="text" placeholder="Message text">
                    <button class="btn btn-accent" id="ap-btn-msg">Send</button>
                </div>
            </div>
            <div class="section">
                <div class="section-label">Command</div>
                <div class="row">
                    <input id="ap-cmd" type="text" placeholder="No leading slash">
                    <button class="btn btn-accent" id="ap-btn-cmd">Run</button>
                </div>
            </div>
            <div class="section">
                <div class="section-label">Join Server</div>
                <div class="row">
                    <input id="ap-ip" type="text" placeholder="IP" style="flex:2">
                    <input id="ap-port" type="number" placeholder="25565" style="flex:1;min-width:0">
                    <button class="btn btn-accent" id="ap-btn-join">Join</button>
                </div>
            </div>
            <div class="section">
                <div class="section-label">Disconnect</div>
                <div class="row">
                    <input id="ap-dc-reason" type="text" placeholder="Reason (optional)">
                    <button class="btn btn-danger" id="ap-btn-dc">Disconnect</button>
                </div>
            </div>
        </div>
    `;
    bindSelected(uuids);
};

const renderAll = () => {
    _container.innerHTML = `
        <div class="main-panel">
            <div class="section">
                <div class="section-label">Message All</div>
                <div class="row">
                    <input id="ap-all-msg" type="text" placeholder="Message text">
                    <button class="btn btn-accent" id="ap-btn-all-msg">Send</button>
                </div>
            </div>
            <div class="section">
                <div class="section-label">Command All</div>
                <div class="row">
                    <input id="ap-all-cmd" type="text" placeholder="No leading slash">
                    <button class="btn btn-accent" id="ap-btn-all-cmd">Run</button>
                </div>
            </div>
            <div class="section">
                <div class="section-label">Join Server (menu players)</div>
                <div class="row">
                    <input id="ap-all-ip" type="text" placeholder="IP" style="flex:2">
                    <input id="ap-all-port" type="number" placeholder="25565" style="flex:1;min-width:0">
                    <button class="btn btn-accent" id="ap-btn-all-join">Join</button>
                </div>
            </div>
            <div class="section">
                <div class="section-label">Disconnect All</div>
                <div class="row">
                    <input id="ap-all-dc-reason" type="text" placeholder="Reason (optional)">
                    <button class="btn btn-danger" id="ap-btn-all-dc">Disconnect</button>
                </div>
            </div>
        </div>
    `;
    bindAll();
};

const bindSelected = (uuids) => {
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
};

const bindAll = () => {
    document.getElementById('ap-btn-all-msg')?.addEventListener('click', async () => {
        const msg = document.getElementById('ap-all-msg').value.trim();
        if (!msg) return;
        const r = await api.allMessage(msg).catch(() => null);
        toast(r ? 'Sent to all' : 'Error', !r);
        if (r) document.getElementById('ap-all-msg').value = '';
    });

    document.getElementById('ap-btn-all-cmd')?.addEventListener('click', async () => {
        const cmd = document.getElementById('ap-all-cmd').value.trim();
        if (!cmd) return;
        const r = await api.allCommand(cmd).catch(() => null);
        toast(r ? 'Command sent to all' : 'Error', !r);
        if (r) document.getElementById('ap-all-cmd').value = '';
    });

    document.getElementById('ap-btn-all-join')?.addEventListener('click', async () => {
        const ip = document.getElementById('ap-all-ip').value.trim();
        const port = document.getElementById('ap-all-port').value || '25565';
        if (!ip) return;
        const r = await api.allJoin(ip, port).catch(() => null);
        toast(r ? `Join sent to ${r.sent?.length ?? 0}` : 'Error', !r);
    });

    document.getElementById('ap-btn-all-dc')?.addEventListener('click', async () => {
        const reason = document.getElementById('ap-all-dc-reason').value.trim() || null;
        const r = await api.allDisconnect(reason).catch(() => null);
        toast(r ? 'Disconnected all' : 'Error', !r);
    });
};

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
