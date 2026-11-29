let _t;

export const toast = (msg, isErr = false) => {
    document.querySelector('.toast')?.remove();
    clearTimeout(_t);
    const el = document.createElement('div');
    el.className = `toast ${isErr ? 'err' : 'ok'}`;
    el.textContent = msg;
    document.body.appendChild(el);
    _t = setTimeout(() => el.remove(), 2800);
};
