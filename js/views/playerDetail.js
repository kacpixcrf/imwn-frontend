import { getDetailUuid, setView } from '../state.js';
import * as api from '../api.js';

export const renderDetail = async (container) => {
    const uuid = getDetailUuid();
    container.innerHTML = '<div class="main-panel"><div class="empty-state">Loading...</div></div>';

    const [player, chat] = await Promise.all([
        api.getPlayer(uuid).catch(() => null),
        api.getPlayerChat(uuid, 50).catch(() => [])
    ]);

    if (!player || player.error) {
        container.innerHTML = '<div class="main-panel"><div class="empty-state">Player not found</div></div>';
        return;
    }

    container.innerHTML = `
        <div class="main-panel">
            <button class="back-btn" id="dd-back">← Back</button>
            <div class="panel-title">${esc(player.name)}</div>
            <div class="panel-sub">${player.uuid}</div>

            <div class="stat-grid">
                ${buildStats(player).map(s => `
                    <div class="stat-cell">
                        <div class="stat-label">${s.label}</div>
                        <div class="stat-value">${esc(String(s.value ?? '—'))}</div>
                    </div>
                `).join('')}
            </div>

            ${player.last_death ? `
            <div class="section">
                <div class="section-label">Last Death</div>
                <div class="stat-grid" style="margin-bottom:0">
                    <div class="stat-cell"><div class="stat-label">X</div><div class="stat-value">${player.last_death.x.toFixed(1)}</div></div>
                    <div class="stat-cell"><div class="stat-label">Y</div><div class="stat-value">${player.last_death.y.toFixed(1)}</div></div>
                    <div class="stat-cell"><div class="stat-label">Z</div><div class="stat-value">${player.last_death.z.toFixed(1)}</div></div>
                    <div class="stat-cell"><div class="stat-label">Dimension</div><div class="stat-value">${esc(player.last_death.dimension)}</div></div>
                </div>
            </div>` : ''}

            <div class="section" style="margin-top:28px">
                <div class="section-label">Chat History</div>
                ${renderChatTable(chat)}
            </div>
        </div>
    `;

    document.getElementById('dd-back').addEventListener('click', () => setView('main'));
};

const buildStats = (p) => {
    const stats = [{ label: 'State', value: p.state }];
    if (p.state === 'singleplayer') {
        stats.push(
            { label: 'World', value: p.world },
            { label: 'Dimension', value: p.dimension },
            { label: 'X', value: p.x?.toFixed(1) },
            { label: 'Y', value: p.y?.toFixed(1) },
            { label: 'Z', value: p.z?.toFixed(1) },
            { label: 'Health', value: p.health?.toFixed(1) },
            { label: 'Food', value: p.food }
        );
    } else if (p.state === 'multiplayer') {
        stats.push(
            { label: 'Server', value: `${p.ip}:${p.port}` },
            { label: 'Dimension', value: p.dimension },
            { label: 'X', value: p.x?.toFixed(1) },
            { label: 'Y', value: p.y?.toFixed(1) },
            { label: 'Z', value: p.z?.toFixed(1) },
            { label: 'Health', value: p.health?.toFixed(1) },
            { label: 'Food', value: p.food }
        );
    }
    return stats;
};

const renderChatTable = (entries) => {
    if (!entries?.length) return '<div class="empty-state" style="text-align:left;padding:16px 0">No history</div>';
    return `
        <table class="chat-table">
            <thead>
                <tr><th>Time</th><th>Type</th><th>Content</th></tr>
            </thead>
            <tbody>
                ${entries.map(e => `
                    <tr>
                        <td class="mono">${fmtTime(e.sent_at)}</td>
                        <td class="kind ${e.kind}">${e.kind}</td>
                        <td>${esc(e.content)}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
};

const fmtTime = (iso) => new Date(iso).toLocaleTimeString();
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
