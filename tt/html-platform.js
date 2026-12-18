// Local bindings for the standalone HTML only. No TT SDK or ad requests.
export const Laya = { URL: { formatURL: file => HTML_ART[file] } };
export const showToolAd = async () => 'completed';
export const reviveUnit = () => '';
export const showRewardedAd = async () => 'unavailable';
