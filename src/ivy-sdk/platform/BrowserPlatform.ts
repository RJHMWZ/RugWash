/** H5 / 编辑器调试环境兜底实现 */
import { BasePlatform } from './BasePlatform';
import { BoolCallback, ErrorCallback, PlatformConfig, PlatformKind, StringCallback } from '../core/Types';
import { PaymentManager } from '../payment/PaymentManager';
import { getLaya } from '../core/LayaRuntime';

export class BrowserPlatform extends BasePlatform {
    readonly kind = PlatformKind.BROWSER;

    init(config: PlatformConfig, onComplete: BoolCallback): void {
        this.config = config;
        onComplete?.(true);
    }

    isLogin(callback?: BoolCallback): void {
        callback?.(false);
    }

    login(onSuccess: StringCallback, onFail: ErrorCallback): void {
        onFail?.('login not available in browser');
    }

    openCustomerServicePage(callback?: BoolCallback): void {
        callback?.(false);
    }

    pay(product: any, payload?: string): void {
        PaymentManager.failPay(product?.payId || '');
    }

    getOS(): string {
        const browser = getLaya()?.Browser || {};
        return browser.onIOS ? 'ios' : 'android';
    }
}
