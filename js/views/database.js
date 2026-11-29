import * as api from '../api.js';
import { toast } from '../toast.js';

const DB_CHAT_LIMIT = 500;
const PAGE_SIZE = 25;

let _container = null;
let _players = null;
let _chat = null;
let _chatPlayerUuid = '';

let _pSort = { col: 'name', asc: true };
let _cSort = { col: 'sent_at', asc: false };
let _pPage = 0;
let _cPage = 0;
let _pQuery = '';
let _cQuery = '';

export const mount = async (container) => {
    _container = container;
    _pPage = 0;
    _cPage = 0;
    _pQuery = '';
    _cQuery = '';
    _chatPlayerUuid = '';
    _chat = null;
    _container.innerHTML = renderLoading();
    _players = await api.dbPlayers().catch(() => null);
    renderAll();
};

const renderAll = () => {
    _container.innerHTML = renderPage();
    bindEvents();
};

const renderLoading = () => `
    <div class="db-wrap">
        <div class="skeleton-wrap" style="width:100%">
            <div class="skeleton" style="height:32px;margin-bottom:16px"></div>
            <div class="skeleton" style="height:200px;margin-bottom:32px"></div>
            <div class="skeleton" style="height:32px;margin-bottom:16px"></div>
            <div class="skeleton" style="height:300px"></div>
        </div>
    </div>
`;

const renderPage = () => `
    <div class="db-wrap">
        <div class="db-content">
            <div class="db-section-title">Players <span class="db-count">${_players?.length ?? 0}</span></div>
            <input class="db-search" id="db-p-search" type="text" placeholder="Search by name or UUID" value="${esc(_pQuery)}">
            ${renderPlayers()}
            <div class="db-section-title" style="margin-top:40px">
                Chat History
                ${_chat?.length ? `<button class="btn-ghost" id="btn-export-csv" style="margin-left:auto">Export CSV</button>` : ''}
            </div>
            <div class="db-chat-controls">
                <select class="db-player-select" id="db-player-select">
                    <option value="">Select a player...</option>
                    ${(_players ?? []).map(p => `<option value="${esc(p.uuid)}" ${_chatPlayerUuid === p.uuid ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
                </select>
            </div>
            ${renderChat()}
            <div style="margin-top:40px">
                <button class="btn btn-danger" id="btn-clear-db">Clear Database</button>
            </div>
        </div>
    </div>
`;

const filteredPlayers = () => {
    let rows = _players ?? [];
    if (_pQuery) {
        const q = _pQuery.toLowerCase();
        rows = rows.filter(p =>
            p.name?.toLowerCase().includes(q) ||
            p.uuid?.toLowerCase().includes(q)
        );
    }
    rows = [...rows].sort((a, b) => {
        const av = (a[_pSort.col] ?? '').toString().toLowerCase();
        const bv = (b[_pSort.col] ?? '').toString().toLowerCase();
        return _pSort.asc ? av.localeCompare(bv) : bv.localeCompare(av);
    });
    return rows;
};

const filteredChat = () => {
    let rows = _chat ?? [];
    if (_cQuery) {
        const q = _cQuery.toLowerCase();
        rows = rows.filter(c =>
            c.player_name?.toLowerCase().includes(q) ||
            c.player_uuid?.toLowerCase().includes(q) ||
            c.content?.toLowerCase().includes(q)
        );
    }
    rows = [...rows].sort((a, b) => {
        const av = (a[_cSort.col] ?? '').toString().toLowerCase();
        const bv = (b[_cSort.col] ?? '').toString().toLowerCase();
        return _cSort.asc ? av.localeCompare(bv) : bv.localeCompare(av);
    });
    return rows;
};

const sortArrow = (col, sort) => {
    if (sort.col !== col) return '<span class="sort-arrow sort-none">⇅</span>';
    return sort.asc
        ? '<span class="sort-arrow sort-asc">↑</span>'
        : '<span class="sort-arrow sort-desc">↓</span>';
};

const paginationBar = (total, page, prefix) => {
    const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (pages <= 1) return '';
    return `
        <div class="db-pagination">
            <button class="btn btn-sm" id="${prefix}-prev" ${page === 0 ? 'disabled' : ''}>Prev</button>
            <span class="db-page-info">${page + 1} / ${pages}</span>
            <button class="btn btn-sm" id="${prefix}-next" ${page >= pages - 1 ? 'disabled' : ''}>Next</button>
        </div>
    `;
};

const renderPlayers = () => {
    if (!_players?.length && !_pQuery) return '<div class="empty-state">No records</div>';
    const rows = filteredPlayers();
    if (!rows.length) return '<div class="empty-state">No results</div>';
    const start = _pPage * PAGE_SIZE;
    const page = rows.slice(start, start + PAGE_SIZE);
    const pCols = [
        { key: 'name', label: 'Name' },
        { key: 'uuid', label: 'UUID' },
        { key: 'last_seen', label: 'Last Seen' },
        { key: 'last_server_ip', label: 'Last Server' },
        { key: 'total_seconds', label: 'Playtime' },
    ];
    return `
        <div class="db-table-wrap">
            <table class="db-table">
                <thead>
                    <tr>
                        ${pCols.map(c => `<th class="sortable" data-ptable="${c.key}">${c.label} ${sortArrow(c.key, _pSort)}</th>`).join('')}
                    </tr>
                </thead>
                <tbody>
                    ${page.map(p => `
                    <tr>
                        <td class="strong"><a href="/player/${esc(p.uuid)}" data-link="/player/${esc(p.uuid)}">${esc(p.name)}</a></td>
                        <td class="mono dim">${esc(p.uuid)}</td>
                        <td class="mono dim">${fmtDate(p.last_seen)}</td>
                        <td class="dim">${esc(p.last_server_ip ?? '-')}</td>
                        <td class="dim">${fmtPlaytime(p.total_seconds)}</td>
                    </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
        ${paginationBar(rows.length, _pPage, 'pp')}
    `;
};

const renderChat = () => {
    if (!_chatPlayerUuid) {
        return '<div class="empty-state">Select a player to view chat history</div>';
    }
    if (!_chat) {
        return '<div class="empty-state">Loading...</div>';
    }
    const rows = filteredChat();
    if (!rows.length && !_cQuery) return '<div class="empty-state">No messages</div>';
    if (!rows.length) return '<div class="empty-state">No results</div>';
    const start = _cPage * PAGE_SIZE;
    const page = rows.slice(start, start + PAGE_SIZE);
    const cCols = [
        { key: 'sent_at', label: 'Time' },
        { key: 'kind', label: 'Type' },
        { key: 'content', label: 'Content' },
    ];
    return `
        <input class="db-search" id="db-c-search" type="text" placeholder="Search messages" value="${esc(_cQuery)}">
        <div class="db-table-wrap">
            <table class="db-table">
                <thead>
                    <tr>
                        ${cCols.map(c => `<th class="sortable" data-ctable="${c.key}">${c.label} ${sortArrow(c.key, _cSort)}</th>`).join('')}
                    </tr>
                </thead>
                <tbody>
                    ${page.map(c => `
                    <tr>
                        <td class="mono dim">${fmtDate(c.sent_at)}</td>
                        <td><span class="kind-tag kind-${esc(c.kind)}">${esc(c.kind)}</span></td>
                        <td class="mono">${esc(c.content)}</td>
                    </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
        ${paginationBar(rows.length, _cPage, 'cp')}
    `;
};

const loadChat = async (uuid) => {
    _chatPlayerUuid = uuid;
    _chat = null;
    _cPage = 0;
    _cQuery = '';
    rerenderContent();
    if (!uuid) return;
    _chat = await api.dbChat(DB_CHAT_LIMIT, uuid).catch(() => []);
    rerenderContent();
};

const bindEvents = () => {
    document.getElementById('btn-export-csv')?.addEventListener('click', () => exportCsv(_chat));
    document.getElementById('btn-clear-db')?.addEventListener('click', async () => {
        const r = await api.dbClear().catch(() => null);
        if (r?.cleared) {
            toast('Database cleared', false);
            await mount(_container);
        } else {
            toast('Clear failed', true);
        }
    });

    document.getElementById('db-player-select')?.addEventListener('change', (e) => {
        loadChat(e.target.value);
    });

    document.getElementById('db-p-search')?.addEventListener('input', (e) => {
        _pQuery = e.target.value;
        _pPage = 0;
        rerenderContent();
    });

    document.getElementById('db-c-search')?.addEventListener('input', (e) => {
        _cQuery = e.target.value;
        _cPage = 0;
        rerenderContent();
    });

    _container.querySelectorAll('th[data-ptable]').forEach(th => {
        th.addEventListener('click', () => {
            const col = th.dataset.ptable;
            if (_pSort.col === col) _pSort.asc = !_pSort.asc;
            else { _pSort.col = col; _pSort.asc = true; }
            _pPage = 0;
            rerenderContent();
        });
    });

    _container.querySelectorAll('th[data-ctable]').forEach(th => {
        th.addEventListener('click', () => {
            const col = th.dataset.ctable;
            if (_cSort.col === col) _cSort.asc = !_cSort.asc;
            else { _cSort.col = col; _cSort.asc = true; }
            _cPage = 0;
            rerenderContent();
        });
    });

    document.getElementById('pp-prev')?.addEventListener('click', () => { _pPage--; rerenderContent(); });
    document.getElementById('pp-next')?.addEventListener('click', () => { _pPage++; rerenderContent(); });
    document.getElementById('cp-prev')?.addEventListener('click', () => { _cPage--; rerenderContent(); });
    document.getElementById('cp-next')?.addEventListener('click', () => { _cPage++; rerenderContent(); });
};

const rerenderContent = () => {
    const content = _container.querySelector('.db-content');
    if (!content) return;
    content.innerHTML = `
        <div class="db-section-title">Players <span class="db-count">${_players?.length ?? 0}</span></div>
        <input class="db-search" id="db-p-search" type="text" placeholder="Search by name or UUID" value="${esc(_pQuery)}">
        ${renderPlayers()}
        <div class="db-section-title" style="margin-top:40px">
            Chat History
            ${_chat?.length ? `<button class="btn-ghost" id="btn-export-csv" style="margin-left:auto">Export CSV</button>` : ''}
        </div>
        <div class="db-chat-controls">
            <select class="db-player-select" id="db-player-select">
                <option value="">Select a player...</option>
                ${(_players ?? []).map(p => `<option value="${esc(p.uuid)}" ${_chatPlayerUuid === p.uuid ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
            </select>
        </div>
        ${renderChat()}
        <div style="margin-top:40px">
            <button class="btn btn-danger" id="btn-clear-db">Clear Database</button>
        </div>
    `;
    bindEvents();
};

const exportCsv = (chat) => {
    if (!chat?.length) return;
    const rows = [['Time', 'Player', 'Type', 'Content']];
    chat.forEach(c => rows.push([
        fmtDate(c.sent_at),
        c.player_name ?? c.player_uuid,
        c.kind,
        c.content,
    ]));
    const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'chat.csv';
    a.click();
    URL.revokeObjectURL(a.href);
};

const fmtDate = (iso) => {
    if (!iso) return '-';
    return new Date(iso).toLocaleString('sv').replace('T', ' ');
};

const fmtPlaytime = (secs) => {
    if (!secs) return '-';
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m`;
    return `${secs}s`;
};

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
