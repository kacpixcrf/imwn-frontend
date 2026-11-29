import { getConfig } from './config.js';

const h = () => {
    const { key } = getConfig();
    return { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' };
};

const url = (path) => `${getConfig().url}${path}`;

const get = (path) => fetch(url(path), { headers: h() }).then(r => r.json());

const post = (path, body) =>
    fetch(url(path), { method: 'POST', headers: h(), body: JSON.stringify(body) }).then(r => r.json());

export const listPlayers = () => get('/api/players');
export const getPlayer = (uuid) => get(`/api/players/${uuid}`);
export const getPlayerChat = (uuid, limit = 50) => get(`/api/players/${uuid}/chat?limit=${limit}`);

export const sendMessage = (uuids, message) =>
    post('/api/chat/message', { target_uuids: uuids, message });

export const sendCommand = (uuids, command) =>
    post('/api/chat/command', { target_uuids: uuids, command });

export const joinServer = (uuid, ip, port) =>
    post('/api/control/join', { target_uuid: uuid, ip, port: Number(port) });

export const disconnect = (uuids, reason) =>
    post('/api/control/disconnect', { target_uuids: uuids, ...(reason ? { reason } : {}) });

export const allMessage = (message) =>
    post('/api/chat/all/message', { message });

export const allCommand = (command) =>
    post('/api/chat/all/command', { command });

export const allJoin = (ip, port) =>
    post('/api/control/all/join', { ip, port: Number(port) });

export const allDisconnect = (reason) =>
    post('/api/control/all/disconnect', reason ? { reason } : {});
