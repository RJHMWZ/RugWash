let silent = false;

export function setSilent(value: boolean): void {
    silent = !!value;
}

export const IvyLog = {
    d(msg: any): void {
        if (!silent) console.log('[IvySDK]', msg);
    },
    w(msg: any): void {
        if (!silent) console.warn('[IvySDK]', msg);
    },
    e(msg: any): void {
        console.error('[IvySDK]', msg);
    },
};
