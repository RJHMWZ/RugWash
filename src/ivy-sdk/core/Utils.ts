/** 无第三方依赖的通用工具：UUID / MD5 / SHA1 / Base64 / GZIP / JSONPath */

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function base64Encode(bytes: Uint8Array): string {
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
        const a = bytes[i];
        const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
        const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
        const n = (a << 16) | (b << 8) | c;
        out += B64_CHARS[(n >> 18) & 63] + B64_CHARS[(n >> 12) & 63];
        out += i + 1 < bytes.length ? B64_CHARS[(n >> 6) & 63] : '=';
        out += i + 2 < bytes.length ? B64_CHARS[n & 63] : '=';
    }
    return out;
}

export function base64EncodeUtf8(text: string): string {
    const bytes = utf8Bytes(text);
    return base64Encode(bytes);
}

export function uuid(): string {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
}

const RANDOM_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
export function randomString(length = 8): string {
    let out = '';
    for (let i = 0; i < length; i++) out += RANDOM_CHARS[(Math.random() * RANDOM_CHARS.length) | 0];
    return out;
}

/** 生成不超过 32 字符的订单号，规则与 Unity 版 PaymentManager.GenerateOrderNo 一致 */
export function generateOrderNo(appId: string, channel: string): string {
    let prefix = 'WX';
    const ch = (channel || '').toLowerCase();
    if (ch === 'douyin' || ch === 'dy') prefix = 'DY';
    else if (ch === 'tt' || ch === 'tiktok') prefix = 'TT';
    const timestamp = String(Date.now());
    const remain = 32 - appId.length - prefix.length - timestamp.length;
    const random = remain > 0 ? randomString(remain) : '';
    return `${appId}${prefix}${random}${timestamp}`;
}

/* ------------------------------------------------------------------ */
/* MD5                                                                 */
/* ------------------------------------------------------------------ */

const MD5_S = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];
const MD5_K = new Uint32Array(64);
for (let i = 0; i < 64; i++) MD5_K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;

export function md5(input: string): string {
    const bytes = utf8Bytes(input);
    const bitLen = bytes.length * 8;
    const paddedLen = (((bytes.length + 8) >> 6) + 1) * 64;
    const buf = new Uint8Array(paddedLen);
    buf.set(bytes);
    buf[bytes.length] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(paddedLen - 8, bitLen >>> 0, true);
    view.setUint32(paddedLen - 4, Math.floor(bitLen / 4294967296), true);

    let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    for (let off = 0; off < paddedLen; off += 64) {
        let a = a0, b = b0, c = c0, d = d0;
        for (let i = 0; i < 64; i++) {
            let f: number;
            let g: number;
            if (i < 16) { f = (b & c) | (~b & d); g = i; }
            else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
            else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; }
            else { f = c ^ (b | ~d); g = (7 * i) % 16; }
            const tmp = d;
            d = c;
            c = b;
            const sum = (a + f + MD5_K[i] + view.getUint32(off + g * 4, true)) >>> 0;
            b = (b + (((sum << MD5_S[i]) | (sum >>> (32 - MD5_S[i]))) >>> 0)) >>> 0;
            a = tmp;
        }
        a0 = (a0 + a) >>> 0; b0 = (b0 + b) >>> 0; c0 = (c0 + c) >>> 0; d0 = (d0 + d) >>> 0;
    }
    const result = new Uint8Array(16);
    const rv = new DataView(result.buffer);
    rv.setUint32(0, a0, true); rv.setUint32(4, b0, true);
    rv.setUint32(8, c0, true); rv.setUint32(12, d0, true);
    return Array.from(result).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/* ------------------------------------------------------------------ */
/* SHA1                                                                */
/* ------------------------------------------------------------------ */

export function sha1Hex(input: string): string {
    const bytes = utf8Bytes(input);
    const bitLen = bytes.length * 8;
    const paddedLen = (((bytes.length + 8) >> 6) + 1) * 64;
    const buf = new Uint8Array(paddedLen);
    buf.set(bytes);
    buf[bytes.length] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(paddedLen - 8, Math.floor(bitLen / 4294967296), false);
    view.setUint32(paddedLen - 4, bitLen >>> 0, false);

    let h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe, h3 = 0x10325476, h4 = 0xc3d2e1f0;
    const w = new Uint32Array(80);
    for (let off = 0; off < paddedLen; off += 64) {
        for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4, false);
        for (let i = 16; i < 80; i++) w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
        let a = h0, b = h1, c = h2, d = h3, e = h4;
        for (let i = 0; i < 80; i++) {
            let f: number, k: number;
            if (i < 20) { f = (b & c) | (~b & d); k = 0x5a827999; }
            else if (i < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
            else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc; }
            else { f = b ^ c ^ d; k = 0xca62c1d6; }
            const temp = (rotl(a, 5) + f + e + k + w[i]) >>> 0;
            e = d; d = c; c = rotl(b, 30); b = a; a = temp;
        }
        h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0;
        h3 = (h3 + d) >>> 0; h4 = (h4 + e) >>> 0;
    }
    return [h0, h1, h2, h3, h4].map((v) => v.toString(16).padStart(8, '0')).join('').toUpperCase();
}

function rotl(value: number, shift: number): number {
    return ((value << shift) | (value >>> (32 - shift))) >>> 0;
}

/* ------------------------------------------------------------------ */
/* GZIP（Stored 块，格式合法，不追求压缩率）                            */
/* ------------------------------------------------------------------ */

const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        table[n] = c >>> 0;
    }
    return table;
})();

function crc32(bytes: Uint8Array): number {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}

/** 输出 GZip + Base64，与 Unity 版 IvyTracker.EncodeData 兼容 */
export function gzipBase64(text: string): string {
    const input = utf8Bytes(text);
    const chunks: Uint8Array[] = [];
    const header = new Uint8Array([0x1f, 0x8b, 0x08, 0x00, 0, 0, 0, 0, 0x00, 0x03]);
    chunks.push(header);
    const blockSize = 65535;
    for (let off = 0; off < input.length; off += blockSize) {
        const size = Math.min(blockSize, input.length - off);
        const isLast = off + size >= input.length;
        const block = new Uint8Array(5 + size);
        block[0] = isLast ? 1 : 0; // BFINAL=1/0, BTYPE=00
        block[1] = size & 0xff;
        block[2] = (size >> 8) & 0xff;
        block[3] = (~size) & 0xff;
        block[4] = ((~size) >> 8) & 0xff;
        block.set(input.subarray(off, off + size), 5);
        chunks.push(block);
    }
    if (input.length === 0) chunks.push(new Uint8Array([1, 0, 0, 255, 255]));
    const tail = new Uint8Array(8);
    const tv = new DataView(tail.buffer);
    tv.setUint32(0, crc32(input), true);
    tv.setUint32(4, input.length >>> 0, true);
    chunks.push(tail);

    const total = chunks.reduce((sum, c) => sum + c.length, 0);
    const output = new Uint8Array(total);
    let pos = 0;
    for (const c of chunks) { output.set(c, pos); pos += c.length; }
    return base64Encode(output);
}

/** 简单的点号路径读取，支持 a.b.c */
export function jsonPath(root: any, path: string): any {
    if (!root || !path) return undefined;
    let cur = root;
    for (const part of path.split('.')) {
        if (cur == null || typeof cur !== 'object') return undefined;
        cur = cur[part];
    }
    return cur;
}

export function parseObjectOrString(value: string): any {
    try {
        return JSON.parse(value);
    } catch (e) {
        return value;
    }
}

// The mini-game webview may omit TextEncoder.
function utf8Bytes(text: string): Uint8Array {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text);
    const bytes: number[] = [];
    for (const ch of text) {
        let n = ch.codePointAt(0)!;
        if (n >= 0xd800 && n <= 0xdfff) n = 0xfffd;
        if (n < 128) bytes.push(n);
        else if (n < 2048) bytes.push(192 | (n >> 6), 128 | (n & 63));
        else if (n < 65536) bytes.push(224 | (n >> 12), 128 | ((n >> 6) & 63), 128 | (n & 63));
        else bytes.push(240 | (n >> 18), 128 | ((n >> 12) & 63), 128 | ((n >> 6) & 63), 128 | (n & 63));
    }
    return new Uint8Array(bytes);
}
