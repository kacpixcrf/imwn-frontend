import * as api from '../api.js';

let _container = null;

export const mount = async (container) => {
    _container = container;
    _container.innerHTML = renderLoading();
    const [players, chat] = await Promise.all([
        api.dbPlayers().catch(() => null),
        api.dbChat(200).catch(() => null),
    ]);
    _container.innerHTML = renderPage(players, chat);
};

const renderLoading = () => `
    <div class="db-wrap">
        <div class="skeleton-wrap" style="max-width:900px;width:100%">
            <div class="skeleton" style="height:32px;margin-bottom:16px"></div>
            <div class="skeleton" style="height:200px;margin-bottom:32px"></div>
            <div class="skeleton" style="height:32px;margin-bottom:16px"></div>
            <div class="skeleton" style="height:300px"></div>
        </div>
    </div>
`;

const renderPage = (players, chat) => `
    <div class="db-wrap">
        <div class="db-content">
            <div class="db-section-title">Players <span class="db-count">${players?.length ?? 0}</span></div>
            ${renderPlayers(players)}
            <div class="db-section-title" style="margin-top:40px">Chat History <span class="db-count">${chat?.length ?? 0}</span></div>
            ${renderChat(chat)}
        </div>
    </div>
`;

const renderPlayers = (players) => {
    if (!players?.length) return '<div class="empty-state">No records</div>';
    return `
        <div class="db-table-wrap">
            <table class="db-table">
                <thead>
                    <tr>
                        <th>Name</th>
                        <th>UUID</th>
                        <th>Last Seen</th>
                        <th>Last Server</th>
                        <th>Last Death</th>
                    </tr>
                </thead>
                <tbody>
                    ${players.map(p => `
                    <tr>
                        <td class="strong">${esc(p.name)}</td>
                        <td class="mono dim">${esc(p.uuid)}</td>
                        <td class="mono dim">${fmtDate(p.last_seen)}</td>
                        <td class="mono">${p.last_server_ip ? `${esc(p.last_server_ip)}:${p.last_server_port}` : '<span class="dim">—</span>'}</td>
                        <td class="mono">${p.last_death_x != null ? `${fmt(p.last_death_x)}, ${fmt(p.last_death_y)}, ${fmt(p.last_death_z)} <span class="dim">${esc(p.last_death_dimension ?? '')}</span>` : '<span class="dim">—</span>'}</td>
                    </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
};

const renderChat = (chat) => {
    if (!chat?.length) return '<div class="empty-state">No records</div>';
    return `
        <div class="db-table-wrap">
            <table class="db-table">
                <thead>
                    <tr>
                        <th>Time</th>
                        <th>Player</th>
                        <th>Type</th>
                        <th>Content</th>
                    </tr>
                </thead>
                <tbody>
                    ${chat.map(c => `
                    <tr>
                        <td class="mono dim">${fmtDate(c.sent_at)}</td>
                        <td class="strong">${esc(c.player_name ?? c.player_uuid)}</td>
                        <td><span class="kind-tag kind-${c.kind}">${esc(c.kind)}</span></td>
                        <td class="mono">${esc(c.content)}</td>
                    </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
};

const fmtDate = (iso) => {
    if (!iso) return '—';
    const d = new Date(iso);
    return d.toLocaleString('sv').replace('T', ' ');
};

const fmt = (n) => typeof n === 'number' ? Math.round(n) : n;
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
