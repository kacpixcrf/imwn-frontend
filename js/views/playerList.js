import { getPlayers, getSelected, toggleSelect } from '../state.js';

let _container = null;

export const mount = (container) => {
    _container = container;
    full();
};

export const refresh = () => {
    if (!_container) return;
    full();
};

export const syncSelection = () => {
    if (!_container) return;
    const sel = getSelected();
    _container.querySelectorAll('.player-card[data-uuid]').forEach(card => {
        card.classList.toggle('selected', sel.has(card.dataset.uuid));
    });
};

const stateLabel = (state) => {
    if (state === 'menu') return 'Menu';
    if (state === 'singleplayer') return 'Singleplayer';
    if (state === 'on_server') return 'Server';
    return state;
};

const dimLabel = (dim) => {
    if (!dim) return '';
    if (dim.includes('nether')) return 'Nether';
    if (dim.includes('end')) return 'End';
    return '';
};

const fmtOnline = (secs) => {
    if (!secs && secs !== 0) return '';
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
};

const renderMeta = (p) => {
    const parts = [];
    if (p.state === 'on_server' && p.ip) parts.push(esc(p.ip));
    if (p.state !== 'menu') {
        const dim = dimLabel(p.dimension);
        if (dim) parts.push(dim);
        if (p.x != null) parts.push(`${Math.round(p.x)}, ${Math.round(p.y)}, ${Math.round(p.z)}`);
        if (p.health != null) parts.push(`HP ${Math.round(p.health * 10) / 10}`);
        if (p.food != null) parts.push(`Food ${p.food}`);
    }
    if (p.online_seconds != null) parts.push(fmtOnline(p.online_seconds));
    return parts.join(' \u00b7 ');
};

const full = () => {
    const players = getPlayers();
    const sel = getSelected();

    if (players.length === 0) {
        _container.innerHTML = '<div class="empty-state">No players online</div>';
        return;
    }

    _container.innerHTML = players.map(p => `
        <div class="player-card ${sel.has(p.uuid) ? 'selected' : ''}" data-uuid="${p.uuid}">
            <div class="player-dot ${p.state === 'menu' ? 'player-dot-menu' : ''}"></div>
            <div class="player-info">
                <div class="player-name">${esc(p.name)}</div>
                <div class="player-sub">${stateLabel(p.state)}</div>
                ${renderMeta(p) ? `<div class="player-meta">${renderMeta(p)}</div>` : ''}
            </div>
        </div>
    `).join('');

    _container.querySelectorAll('.player-card[data-uuid]').forEach(card => {
        card.addEventListener('click', () => toggleSelect(card.dataset.uuid));
    });
};

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
