import * as api from '../api.js';

export const mount = async (container, uuid) => {
    container.innerHTML = renderLoading();
    const data = await api.dbPlayer(uuid).catch(() => null);
    container.innerHTML = renderPage(data);
};

const renderLoading = () => `
    <div class="db-wrap">
        <div class="skeleton-wrap" style="width:100%">
            <div class="skeleton" style="height:60px;margin-bottom:16px"></div>
            <div class="skeleton" style="height:120px;margin-bottom:32px"></div>
            <div class="skeleton" style="height:32px;margin-bottom:16px"></div>
            <div class="skeleton" style="height:300px"></div>
        </div>
    </div>
`;

const renderPage = (data) => {
    if (!data?.player) return `
        <div class="db-wrap">
            <div class="panel-empty">Player not found</div>
        </div>
    `;
    const { player, chat, sessions } = data;
    return `
        <div class="db-wrap">
            <div class="db-content">
                <div class="profile-header">
                    <a href="/database" data-link="/database" class="profile-back">Back</a>
                    <span class="profile-name">${esc(player.name)}</span>
                </div>
                <div class="profile-meta">
                    <div class="profile-meta-row"><span class="profile-meta-label">UUID</span><span class="mono">${esc(player.uuid)}</span></div>
                    <div class="profile-meta-row"><span class="profile-meta-label">Last Seen</span><span>${fmtDate(player.last_seen)}</span></div>
                    <div class="profile-meta-row"><span class="profile-meta-label">Last Server</span><span>${player.last_server_ip ? `${esc(player.last_server_ip)}:${player.last_server_port}` : '-'}</span></div>
                    <div class="profile-meta-row"><span class="profile-meta-label">Total Playtime</span><span>${fmtPlaytime(player.total_seconds)}</span></div>
                </div>
                ${sessions?.length ? `
                <div class="db-section-title" style="margin-top:32px">Sessions <span class="db-count">${sessions.length}</span></div>
                ${renderSessions(sessions)}
                ` : ''}
                <div class="db-section-title" style="margin-top:32px">Chat History <span class="db-count">${chat?.length ?? 0}</span></div>
                ${renderChat(chat)}
            </div>
        </div>
    `;
};

const renderSessions = (sessions) => `
    <div class="db-table-wrap">
        <table class="db-table">
            <thead>
                <tr>
                    <th>Joined</th>
                    <th>Left</th>
                    <th>Duration</th>
                </tr>
            </thead>
            <tbody>
                ${sessions.map(s => {
                    const dur = s.left_at
                        ? Math.round((new Date(s.left_at) - new Date(s.joined_at)) / 1000)
                        : null;
                    return `
                    <tr>
                        <td class="mono dim">${fmtDate(s.joined_at)}</td>
                        <td class="mono dim">${s.left_at ? fmtDate(s.left_at) : '<span style="color:var(--success)">Online</span>'}</td>
                        <td class="dim">${dur != null ? fmtPlaytime(dur) : '-'}</td>
                    </tr>`;
                }).join('')}
            </tbody>
        </table>
    </div>
`;

const renderChat = (chat) => {
    if (!chat?.length) return '<div class="empty-state">No records</div>';
    return `
        <div class="db-table-wrap">
            <table class="db-table">
                <thead>
                    <tr>
                        <th>Time</th>
                        <th>Type</th>
                        <th>Content</th>
                    </tr>
                </thead>
                <tbody>
                    ${chat.map(c => `
                    <tr>
                        <td class="mono dim">${fmtDate(c.sent_at)}</td>
                        <td><span class="kind-tag kind-${esc(c.kind)}">${esc(c.kind)}</span></td>
                        <td class="mono">${esc(c.content)}</td>
                    </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
};

const fmtDate = (iso) => {
    if (!iso) return '-';
    return new Date(iso).toLocaleString('sv').replace('T', ' ');
};

const fmtPlaytime = (secs) => {
    if (!secs) return '-';
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
};

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
