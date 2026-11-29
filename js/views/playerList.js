import { getPlayers, getSelected, toggleSelect, selectAll, isAllSelected, clearSelected } from '../state.js';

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
    const allSelected = isAllSelected();

    _container.querySelector('.player-card-all')?.classList.toggle('selected', allSelected);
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

const full = () => {
    const players = getPlayers();
    const sel = getSelected();
    const allSelected = isAllSelected();

    if (players.length === 0) {
        _container.innerHTML = '<div class="empty-state">No players online</div>';
        return;
    }

    _container.innerHTML = `
        <div class="player-card player-card-all ${allSelected ? 'selected' : ''}">
            <div class="player-info">
                <div class="player-name">All Players</div>
                <div class="player-sub">${players.length} online</div>
            </div>
        </div>
        <div class="list-divider"></div>
        ${players.map(p => `
        <div class="player-card ${sel.has(p.uuid) ? 'selected' : ''}" data-uuid="${p.uuid}">
            <div class="player-dot ${p.state === 'menu' ? 'player-dot-menu' : ''}"></div>
            <div class="player-info">
                <div class="player-name">${esc(p.name)}</div>
                <div class="player-sub">${stateLabel(p.state)}</div>
            </div>
        </div>
        `).join('')}
    `;

    _container.querySelector('.player-card-all').addEventListener('click', () => {
        if (isAllSelected()) clearSelected();
        else selectAll();
    });

    _container.querySelectorAll('.player-card[data-uuid]').forEach(card => {
        card.addEventListener('click', () => toggleSelect(card.dataset.uuid));
    });
};

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
