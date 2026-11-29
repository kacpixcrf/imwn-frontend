import * as api from '../api.js';
import { toast } from '../toast.js';

const DB_CHAT_LIMIT = 500;

let _container = null;
let _chat = null;

export const mount = async (container) => {
    _container = container;
    _container.innerHTML = renderLoading();
    const [players, chat] = await Promise.all([
        api.dbPlayers().catch(() => null),
        api.dbChat(DB_CHAT_LIMIT).catch(() => null),
    ]);
    _chat = chat;
    _container.innerHTML = renderPage(players, chat);
    document.getElementById('btn-export-csv')?.addEventListener('click', () => exportCsv(_chat));
    document.getElementById('btn-clear-db')?.addEventListener('click', async () => {
        const r = await api.dbClear().catch(() => null);
        if (r?.cleared) {
            toast('Database cleared', false);
            await mount(_container);
        } else {
            toast('Clear failed', true);
        }
    });
};

const renderLoading = () => `
    <div class="db-wrap">
        <div class="skeleton-wrap" style="width:100%">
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
            <div class="db-section-title" style="margin-top:40px">
                Chat History <span class="db-count">${chat?.length ?? 0}</span>
                ${chat?.length ? `<button class="btn-ghost" id="btn-export-csv" style="margin-left:auto">Export CSV</button>` : ''}
            </div>
            ${renderChat(chat)}
            <div style="margin-top:40px">
                <button class="btn btn-danger" id="btn-clear-db">Clear Database</button>
            </div>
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
                    </tr>
                </thead>
                <tbody>
                    ${players.map(p => `
                    <tr>
                        <td class="strong"><a href="/player/${esc(p.uuid)}" data-link="/player/${esc(p.uuid)}">${esc(p.name)}</a></td>
                        <td class="mono dim">${esc(p.uuid)}</td>
                        <td class="mono dim">${fmtDate(p.last_seen)}</td>
                        <td class="mono">${p.last_server_ip ? `${esc(p.last_server_ip)}:${p.last_server_port}` : '<span class="dim">—</span>'}</td>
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
                        <td class="strong"><a href="/player/${esc(c.player_uuid)}" data-link="/player/${esc(c.player_uuid)}">${esc(c.player_name ?? c.player_uuid)}</a></td>
                        <td><span class="kind-tag kind-${c.kind}">${esc(c.kind)}</span></td>
                        <td class="mono">${esc(c.content)}</td>
                    </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
};

const exportCsv = (chat) => {
    if (!chat?.length) return;
    const rows = [['Time', 'Player', 'Type', 'Content']];
    chat.forEach(c => rows.push([
        fmtDate(c.sent_at),
        c.player_name ?? c.player_uuid,
        c.kind,
        c.content,
    ]));
    const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'chat.csv';
    a.click();
    URL.revokeObjectURL(a.href);
};

const fmtDate = (iso) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('sv').replace('T', ' ');
};

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
