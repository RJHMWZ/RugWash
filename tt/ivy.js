import {IvySdk} from '../src/ivy-sdk/sdk/IvySdk';
import {AdEvent} from '../src/ivy-sdk/core/Types';
import {api,window} from './platform';

// Native exports do not run Laya's startup script. The build injects the panel's
// TT settings, and the SDK accepts the same object explicitly.
export function startIvy() {
  const config=IVY_SETTINGS;
  const {tt,features}=config;
  const enabled=config.forcePlatform==='tt' && tt?.enable && !!tt.appId?.trim() && !!tt.packageName?.trim();
  const slots=enabled && features?.ads ? (tt.rewardedAds||[]).filter(a=>a?.tag && a.adUnitId?.trim()) : [];
  const sdk=IvySdk.instance;
  let showing=false;
  async function init(){
    if(!enabled)return false;
    let gravity=!!features?.gravity && !!tt.gravityAccessToken?.trim();
    if(gravity && !globalThis.GravityAnalyticsAPI){
      try {
        require('../assets/libs/gravityengine.mg.layats.min.js');
        globalThis.GravityAnalyticsAPI=window.GravityAnalyticsAPI;
      } catch {console.warn('Gravity loading failed')}
      gravity=typeof globalThis.GravityAnalyticsAPI==='function';
    }
    return sdk.init({...config,features:{...features,gravity},
      tt:{...tt,rewardedAds:slots}});
  }
  const ready=init().catch(()=>{console.warn('Ivy SDK initialization failed');return false});
  function log(name,params){
    try {sdk.logEvent(name,params)} catch {console.warn('Ivy event unavailable',name)}
  }
  function track(name,level){
    if(enabled)ready.then(ok=>{if(ok)log(name,{level:'level_'+level})});
  }
  function tagFor(placement){
    const tags=[placement,placement==='revive'?'revive':'booster_refill','rugwash_video'];
    return tags.find(tag=>slots.some(a=>a.tag===tag)) || '';
  }
  async function watch(placement,signal){
    const tag=tagFor(placement);
    if(!tag || !api.createRewardedVideoAd || !await ready)return 'unavailable';
    if(signal.aborted)return 'cancelled';
    if(showing)return 'failed';
    showing=true;
    return new Promise(resolve=>{
      let rewarded=false,shown=false,done=false;
      const finish=status=>{
        if(done)return;
        done=true;
        showing=false;
        signal.removeEventListener('abort',cancel);
        resolve(status);
      };
      const cancel=()=>finish('cancelled');
      signal.addEventListener('abort',cancel,{once:true});
      try {
        sdk.showRewardedVideo(tag,event=>{
          if(done)return;
          if(event===AdEvent.SHOW_SUCCESS && !shown){
            shown=true;
            log('reward_shown',{ad_reward_type:placement});
          }
          if(event===AdEvent.REWARD_USER)rewarded=true;
          if(event===AdEvent.CLOSED)finish(rewarded?'completed':'skipped');
          if(event===AdEvent.SHOW_FAILURE)finish('failed');
        });
      } catch {finish('failed')}
    });
  }
  return {track,tagFor,watch};
}
