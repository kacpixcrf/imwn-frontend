import { getConfig } from './config.js';

export const listPlayers = () => get('/api/players');

export const sendMessage = (uuids, message) =>
    post('/api/chat/message', { target_uuids: uuids, message });

export const sendCommand = (uuids, command) =>
    post('/api/chat/command', { target_uuids: uuids, command });

export const joinServer = (uuid, ip, port) =>
    post('/api/control/join', { target_uuid: uuid, ip, port: Number(port) });

export const disconnect = (uuids, reason) =>
    post('/api/control/disconnect', { target_uuids: uuids, ...(reason ? { reason } : {}) });

export const showText = (uuids, textType, text, fadeIn, stay, fadeOut) =>
    post('/api/control/text', { target_uuids: uuids, text_type: textType, text, fade_in: fadeIn, stay, fade_out: fadeOut });

export const respawn = (uuids) =>
    post('/api/control/respawn', { target_uuids: uuids });

export const closeScreen = (uuids) =>
    post('/api/control/close_screen', { target_uuids: uuids });

export const openUrl = (uuids, url) =>
    post('/api/control/open_url', { target_uuids: uuids, url });

export const dropItem = (uuids, all) =>
    post('/api/control/drop_item', { target_uuids: uuids, all });

export const quitGame = (uuids) =>
    post('/api/control/quit', { target_uuids: uuids });

export const movePlayer = (uuids, direction, durationMs) =>
    post('/api/control/move', { target_uuids: uuids, direction, duration_ms: durationMs });

export const requestInventory = (uuids) =>
    post('/api/control/inventory', { target_uuids: uuids });

export const dbPlayers = () => get('/api/db/players');
export const dbPlayer = (uuid) => get(`/api/db/players/${encodeURIComponent(uuid)}`);
export const dbChat = (limit = 500) => get(`/api/db/chat?limit=${limit}`);
export const dbClear = () => post('/api/db/clear', {});

const h = () => {
    const { key } = getConfig();
    return { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' };
};

const url = (path) => `${getConfig().url}${path}`;

const get = (path) => fetch(url(path), { headers: h() }).then(r => r.json());

const post = (path, body) =>
    fetch(url(path), { method: 'POST', headers: h(), body: JSON.stringify(body) }).then(r => r.json());
