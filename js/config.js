const KEY_URL = 'imwn_url';
const KEY_KEY = 'imwn_key';

export const getConfig = () => ({
    url: (localStorage.getItem(KEY_URL) ?? '').replace(/\/$/, ''),
    key: localStorage.getItem(KEY_KEY) ?? ''
});

export const setConfig = (url, key) => {
    localStorage.setItem(KEY_URL, url.replace(/\/$/, ''));
    localStorage.setItem(KEY_KEY, key);
};

export const isConfigured = () => {
    const { url, key } = getConfig();
    return url.length > 0 && key.length > 0;
};
