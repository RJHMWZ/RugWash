/** 云存档服务（对应 Unity 版 Archive） */
import { SDKContext } from '../core/Context';
import { getJson, postJson } from '../core/Http';
import { parseObjectOrString } from '../core/Utils';
import { IvyLog } from '../core/Logger';

export type SaveCallback = (collection: string, documentId: string, success: boolean) => void;
export type ReadCallback = (collection: string, documentId: string, success: boolean, data: string) => void;

class ArchiveImpl {
    save(collection: string, documentId: string, data: string, compressed: boolean, callback?: SaveCallback): void {
        if (!SDKContext.features.cloudSave) {
            callback?.(collection, documentId, false);
            return;
        }
        const appId = SDKContext.getPlatformConfig()?.appId;
        if (!appId || !collection || !documentId || data == null) {
            callback?.(collection, documentId, false);
            return;
        }
        const body = {
            app_id: appId,
            user_id: documentId,
            collection_name: collection,
            data: parseObjectOrString(data),
            is_compressed: !!compressed,
        };
        const url = `${SDKContext.endpoints.archiveHost}/save`;
        postJson(url, body, 15000).then((reply) => {
            const parsed = JSON.parse(reply.text);
            if (Number(parsed.code) === 0) callback?.(collection, documentId, true);
            else callback?.(collection, documentId, false);
        }).catch(() => callback?.(collection, documentId, false));
    }

    read(collection: string, documentId: string, callback?: ReadCallback): void {
        if (!SDKContext.features.cloudSave) {
            callback?.(collection, documentId, false, '');
            return;
        }
        const appId = SDKContext.getPlatformConfig()?.appId;
        if (!appId || !collection || !documentId) {
            callback?.(collection, documentId, false, '');
            return;
        }
        const url = `${SDKContext.endpoints.archiveHost}/get`
            + `?app_id=${encodeURIComponent(appId)}`
            + `&user_id=${encodeURIComponent(documentId)}`
            + `&collection_name=${encodeURIComponent(collection)}`
            + '&is_crypto=false';
        getJson(url, 15000).then((reply) => {
            try {
                const parsed = JSON.parse(reply.text);
                if (Number(parsed.code) !== 0) {
                    callback?.(collection, documentId, false, parsed.message || '');
                    return;
                }
                let data = parsed.data || '{}';
                if (typeof data === 'object') data = JSON.stringify(data);
                callback?.(collection, documentId, true, data);
            } catch (e: any) {
                IvyLog.w(`archive read parse failed: ${e?.message || e}`);
                callback?.(collection, documentId, false, '');
            }
        }).catch(() => callback?.(collection, documentId, false, ''));
    }

    delete(collection: string, documentId: string, callback?: ReadCallback): void {
        if (!SDKContext.features.cloudSave) {
            callback?.(collection, documentId, false, '');
            return;
        }
        const appId = SDKContext.getPlatformConfig()?.appId;
        if (!appId || !collection || !documentId) {
            callback?.(collection, documentId, false, '');
            return;
        }
        const url = `${SDKContext.endpoints.archiveHost}/del`
            + `?app_id=${encodeURIComponent(appId)}`
            + `&user_id=${encodeURIComponent(documentId)}`
            + `&collection_name=${encodeURIComponent(collection)}`;
        getJson(url, 15000).then((reply) => {
            try {
                const parsed = JSON.parse(reply.text);
                if (Number(parsed.code) === 0) callback?.(collection, documentId, true, '');
                else callback?.(collection, documentId, false, parsed.message || '');
            } catch (e: any) {
                callback?.(collection, documentId, false, '');
            }
        }).catch(() => callback?.(collection, documentId, false, ''));
    }
}

export const Archive = new ArchiveImpl();
