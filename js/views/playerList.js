import { getPlayers, getSelected, toggleSelect, openDetail } from '../state.js';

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
    _container.querySelectorAll('.player-card').forEach(card => {
        const on = sel.has(card.dataset.uuid);
        card.classList.toggle('selected', on);
    });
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
            <div class="player-dot"></div>
            <div class="player-info">
                <div class="player-name">${esc(p.name)}</div>
                <div class="player-sub">${p.state}</div>
            </div>
            <button class="detail-btn" data-uuid="${p.uuid}" title="Details">›</button>
        </div>
    `).join('');

    _container.querySelectorAll('.player-card').forEach(card => {
        card.addEventListener('click', e => {
            if (e.target.closest('.detail-btn')) return;
            toggleSelect(card.dataset.uuid);
        });
    });

    _container.querySelectorAll('.detail-btn').forEach(btn => {
        btn.addEventListener('click', e => {
            e.stopPropagation();
            openDetail(btn.dataset.uuid);
        });
    });
};

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
