import { getPlayers, getSelected, toggleSelect } from '../state.js';

let _container = null;

export const mount = (container) => {
    _container = container;
    full();
};

export const refresh = () => {
    if (!_container) return;
    full();
    refreshMobileList();
};

export const syncSelection = () => {
    if (!_container) return;
    const sel = getSelected();
    _container.querySelectorAll('.player-card[data-uuid]').forEach(card => {
        card.classList.toggle('selected', sel.has(card.dataset.uuid));
    });
    document.querySelectorAll('.mobile-player-card[data-uuid]').forEach(card => {
        card.classList.toggle('selected', sel.has(card.dataset.uuid));
    });
};

const stateLabel = (state) => {
    if (state === 'menu') return 'Menu';
    if (state === 'singleplayer') return 'Singleplayer';
    if (state === 'on_server') return 'Server';
    return state;
};

const fmtOnline = (secs) => {
    if (secs == null) return '';
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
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
                <div class="player-sub">${stateLabel(p.state)}${p.online_seconds != null ? ` - ${fmtOnline(p.online_seconds)}` : ''}</div>
            </div>
        </div>
    `).join('');

    _container.querySelectorAll('.player-card[data-uuid]').forEach(card => {
        card.addEventListener('click', () => toggleSelect(card.dataset.uuid));
    });
};

export const refreshMobileList = () => {
    const wrap = document.getElementById('mobile-player-list');
    if (!wrap) return;
    const players = getPlayers();
    const sel = getSelected();
    if (players.length === 0) {
        wrap.innerHTML = '<div class="mobile-player-empty">No players online</div>';
        return;
    }
    wrap.innerHTML = players.map(p => `
        <div class="mobile-player-card player-card ${sel.has(p.uuid) ? 'selected' : ''}" data-uuid="${p.uuid}">
            <div class="player-dot ${p.state === 'menu' ? 'player-dot-menu' : ''}"></div>
            <div class="player-info">
                <div class="player-name">${esc(p.name)}</div>
                <div class="player-sub">${stateLabel(p.state)}</div>
            </div>
        </div>
    `).join('');
    wrap.querySelectorAll('.mobile-player-card[data-uuid]').forEach(card => {
        card.addEventListener('click', () => {
            toggleSelect(card.dataset.uuid);
        });
    });
};

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
