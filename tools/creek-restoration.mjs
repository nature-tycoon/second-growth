// One intervention for the website's stills and time-lapse, using player tools.
import {ToolActions} from '../js/tool-actions.js';
import {T,isWater} from '../js/config.js';

export function restoreBanks(g, actionsLog = []) {
  const w=g.world,actions=new ToolActions(g,{refreshEnvironment:false});
  const tiles=[];for(let y=62;y<=83;y++)for(let x=48;x<=61;x++)if(w.inb(x,y))tiles.push(w.idx(x,y));
  const bank=tiles.filter(i=>!isWater(w.terrain[i])&&w.terrain[i]!==T.ROAD&&w.struct[i]<0);
  const use=(key,ids)=>{const stroke=actions.apply(key,ids,{random:g.rng});if(!stroke)throw Error('Unavailable restoration tool '+key);actionsLog.push({tool:key,count:stroke.count,cost:stroke.cost});};
  use('demolish',[w.idx(54,75)]);use('pull',bank);use('rip',bank);use('mulch',bank);
  const streamside=bank.filter(i=>Math.abs(i%w.w-54)<=3);
  use('mix_riparian',streamside);
  // A wide band of pioneer trees along both banks; the mix picks alder, cottonwood,
  // maple or ash per tile from moisture and light, as it does for a player.
  use('mix_pioneer',bank.filter(i=>{const d=Math.abs(i%w.w-54);return d>=1&&d<=6;}));
  use('mix_meadow',bank);g.refreshEnvironment();
}
