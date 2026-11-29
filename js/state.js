const STORAGE_KEY = 'imwn_players';

let _players = (() => { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { return []; } })();
let _selected = new Set();
let _view = 'main';
let _detailUuid = null;

const _listeners = { players: [], selection: [], view: [] };

const emit = (type) => _listeners[type].forEach(fn => fn());

export const on = (type, fn) => _listeners[type].push(fn);

export const getPlayers = () => _players;
export const setPlayers = (p) => {
    _players = p;
    _selected = new Set([..._selected].filter(uuid => p.some(pl => pl.uuid === uuid)));
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); } catch {}
    emit('players');
    emit('selection');
};

export const getSelected = () => _selected;
export const toggleSelect = (uuid) => {
    if (_selected.has(uuid)) _selected.delete(uuid);
    else _selected.add(uuid);
    emit('selection');
};
export const clearSelected = () => { _selected.clear(); emit('selection'); };
export const selectAll = () => { _players.forEach(p => _selected.add(p.uuid)); emit('selection'); };
export const isAllSelected = () => _players.length > 0 && _players.every(p => _selected.has(p.uuid));

export const getView = () => _view;
export const setView = (v) => { _view = v; emit('view'); };

export const getDetailUuid = () => _detailUuid;
export const openDetail = (uuid) => { _detailUuid = uuid; _view = 'detail'; emit('view'); };

export const getPlayerByUuid = (uuid) => _players.find(p => p.uuid === uuid);
