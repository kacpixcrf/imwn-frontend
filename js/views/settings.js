import { getConfig, setConfig } from '../config.js';

export const renderSettings = (container, onSave) => {
    const { url, key } = getConfig();
    container.innerHTML = `
        <div class="main-panel" style="display:flex;align-items:center;justify-content:center;height:100%">
            <div class="settings-box">
                <h1>Settings</h1>
                <form id="sf">
                    <div class="field">
                        <label>Backend URL</label>
                        <input id="s-url" type="text" value="${esc(url)}" placeholder="https://imwn.onrender.com">
                    </div>
                    <div class="field">
                        <label>API Key</label>
                        <input id="s-key" type="password" value="${esc(key)}">
                    </div>
                    <button type="submit" class="btn btn-accent" style="width:100%;margin-top:8px">Save</button>
                </form>
            </div>
        </div>
    `;
    document.getElementById('sf').addEventListener('submit', e => {
        e.preventDefault();
        const u = document.getElementById('s-url').value.trim();
        const k = document.getElementById('s-key').value.trim();
        if (!u || !k) return;
        setConfig(u, k);
        onSave();
    });
};

const esc = s => s.replace(/"/g, '&quot;');
