let _players = [];
let _selected = new Set();
let _view = 'main';
let _loading = true;

const _listeners = { players: [], selection: [], view: [] };

const emit = (type) => _listeners[type].forEach(fn => fn());

export const on = (type, fn) => _listeners[type].push(fn);

export const getPlayers = () => _players;
export const setPlayers = (p) => {
    _loading = false;
    _players = p;
    const filtered = new Set([..._selected].filter(uuid => p.some(pl => pl.uuid === uuid)));
    const selectionChanged = filtered.size !== _selected.size;
    _selected = filtered;
    emit('players');
    if (selectionChanged) emit('selection');
};

export const isLoading = () => _loading;

export const getSelected = () => _selected;
export const toggleSelect = (uuid) => {
    if (_selected.has(uuid)) _selected.delete(uuid);
    else _selected.add(uuid);
    emit('selection');
};
export const clearSelected = () => { _selected.clear(); emit('selection'); };

export const getView = () => _view;
export const setView = (v) => { _view = v; emit('view'); };

export const getDetailUuid = () => null;

export const getPlayerByUuid = (uuid) => _players.find(p => p.uuid === uuid);
