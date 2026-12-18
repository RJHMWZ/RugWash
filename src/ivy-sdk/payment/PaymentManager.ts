/** 支付商品表与支付回调管理（对应 Unity 版 PaymentManager） */
import { PayData, Product } from '../core/Types';
import { SDKContext } from '../core/Context';
import { Scheduler } from '../core/Scheduler';
import { IvyLog } from '../core/Logger';
import { generateOrderNo } from '../core/Utils';

let products: Record<string, Product> = {};

export type SuccessPayCallback = (billId: string, data: PayData) => void;
export type FailPayCallback = (billId: string) => void;

let successCallback: SuccessPayCallback | null = null;
let failCallback: FailPayCallback | null = null;

export const PaymentManager = {
    loadProducts(list?: Product[]): void {
        products = {};
        for (const item of list || []) {
            if (item?.payId) products[String(item.payId)] = item;
        }
    },

    getPayConfig(payId: string): Product | null {
        return products[String(payId)] || null;
    },

    get allProducts(): Product[] {
        return Object.keys(products).map((k) => products[k]);
    },

    generateOrderNo(appId: string, channel: string): string {
        return generateOrderNo(appId, channel);
    },

    setCallbacks(success: SuccessPayCallback, fail: FailPayCallback): void {
        successCallback = success;
        failCallback = fail;
    },

    successPay(payId: string, data: PayData): void {
        IvyLog.d(`pay success: ${payId}`);
        successCallback?.(String(payId), data);
    },

    failPay(payId: string): void {
        IvyLog.w(`pay failed or cancelled: ${payId}`);
        failCallback?.(String(payId));
    },

    /** 云函数支付查询响应解析 */
    parsePayResponse(action: string, content: string): void {
        if (action !== 'pay_queryOrderDouYin' && action !== 'pay_queryOrderLocal') return;
        Scheduler.add(() => {
            try {
                const parsed = JSON.parse(content);
                const data = parsed.data;
                if (!data) {
                    PaymentManager.failPay(String(data?.billId ?? ''));
                    return;
                }
                PaymentManager.successPay(String(data.billId), {
                    billId: Number(data.billId) || 0,
                    orderId: data.orderId || '',
                    payload: data.payload || '',
                });
            } catch (e: any) {
                IvyLog.e(`parsePayResponse: ${e?.message || e}`);
            }
        });
    },

    pay(billId: string, payload?: string): void {
        if (!SDKContext.features.payment) {
            PaymentManager.failPay(billId);
            return;
        }
        const product = PaymentManager.getPayConfig(billId);
        if (!product) {
            PaymentManager.failPay(billId);
            return;
        }
        const platform = SDKContext.platform;
        if (!platform) {
            PaymentManager.failPay(billId);
            return;
        }
        platform.pay(product, payload);
    },
};
