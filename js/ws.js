import { getConfig } from './config.js';

let _ws = null;
let _reconnectTimer = null;
let _onPlayers = null;

export const connect = (onPlayers) => {
    disconnect();
    _onPlayers = onPlayers;
    _tryConnect();
};

export const disconnect = () => {
    _onPlayers = null;
    clearTimeout(_reconnectTimer);
    _reconnectTimer = null;
    if (_ws) {
        _ws.onclose = null;
        _ws.close();
        _ws = null;
    }
};

const _tryConnect = () => {
    if (!_onPlayers) return;
    const { url, key } = getConfig();
    const wsUrl = url.replace(/^http/, 'ws') + `/ws/web?key=${encodeURIComponent(key)}`;
    _ws = new WebSocket(wsUrl);
    _ws.onmessage = (e) => {
        try {
            const msg = JSON.parse(e.data);
            if (msg.type === 'players' && _onPlayers) _onPlayers(msg.data);
        } catch {}
    };
    _ws.onclose = () => {
        _ws = null;
        if (_onPlayers) _reconnectTimer = setTimeout(_tryConnect, 3000);
    };
    _ws.onerror = () => {};
};
