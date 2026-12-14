// No game connections or persistence. The designs below are illustrative.
(() => {
'use strict';
const $ = id => document.getElementById(id);
const zh = document.documentElement.lang.startsWith('zh');
const t = (cn, en) => zh ? cn : en;
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const tag = (title, label) => `<small>${title}</small><strong>${label}</strong>`;
const icon = name => `<img src="art/${name}.webp" width="54" height="54" loading="lazy" alt="">`;
const fields = ['Nation','Background','Body','Crown','Face','Mouth','Nose','Special'];
const market = 'https://opensea.io/item/ethereum/0xd2df37a48162eeb6520e0be975d7693fd72d5316/';
// OpenSea item pages checked on 2026-12-14. Special 'nan' = no verified value.
const masks = [
  [129, ['Chayara','Nextic','Spikes','Axes','Fiery','Woot','Royal',null],
   t('荆棘反击','Spiked reprisal'),t('Spikes 与 Axes 让前排准备反击。友方第一次在嘲讽中受到直接伤害，反弹该次实际掉血的 15%。反弹不再触发反弹。','Spikes and Axes inspire a front-line counter. The first taunting ally hit directly reflects 15% of HP lost. Reflected damage cannot trigger another reflection.'),'fire','fortuity'],
  [1584, ['Chayara','Tliltic nextic','Erupted','Spikes','Mischievous','Zee Face','Chief',null],
   t('熔岩迸发','Eruption'),t('Erupted 与 Mischievous 适合后手爆发。首位血量降到一半以下且仍存活的队友，下次直接攻击多造成 10% 伤害。','Erupted and Mischievous suggest a late burst. The first ally to survive a hit below half HP gains 10% damage on their next direct attack.'),'power','ruin'],
  [760, ['Sinoru','Chocolatic','Waves','Seabed','Neutral','Happy','Balls',null],
   t('潮水回流','Returning tide'),t('Waves 与 Seabed 将第一次有效单体治疗的 20% 送给另一位血量比例最低的队友。没有第二位受伤者时保留机会。','Waves and Seabed pass 20% of the first effective single-target heal to the other ally with the lowest HP ratio. Wait if nobody else is injured.'),'water','fish'],
  [14, ['Sinoru','Tlaztalehualli','Shark teeth','Gills','Hypnotic','Excited','Balls',null],
   t('深潜','Deep dive'),t('Gills 与 Hypnotic 让首位成功闪避的队友在行动结束时恢复自身生命上限的 5%。阵亡后不触发。','Gills and Hypnotic let the first ally who dodges recover 5% of max HP at the end of their turn if still alive.'),'echo','swiftness'],
  [301, ['Takanuwa','Nextic','Tribal','Flytrap','Zen','Happy','Illusion',null],
   t('捕蝇草','Flytrap'),t('Flytrap 与 Zen 为队友拦下一击。第一次受到群攻时，血量比例最低的队友在伤害结算前获得自身生命上限 6% 的护盾，持续一轮。','Flytrap and Zen guard against the first area attack. Before damage, the ally with the lowest HP ratio gains a shield worth 6% of max HP for one round.'),'earth','guarding'],
  [2854, ['Takanuwa','Xoxoctic','Anakonda','Tree Bark','Dizzy','Uuuu','Labyrinth',null],
   t('树皮蜕变','Shed skin'),t('Anakonda 与 Tree Bark 让首位身带两种减益的队友在自己行动前移除最早的一种。不能解除眩晕。','Anakonda and Tree Bark cleanse the earliest removable debuff when the first ally with two debuffs is about to act. Cannot clear stun.'),'wither','fish']
];
const trios = [[0,1,2],[0,3,4],[1,3,5],[2,4,5]];
const squads = ['Chomp Taka Lama Ronin Rako Zoomba','Ronin Zoomba Rako Chomp Lama Taka']
  .map(roster => trios.map(row => row.map(i => roster.split(' ')[i]).join(' · ')));
const sides = [t('进攻','Attack'), t('防守','Defense')];
function draw(initial = false) {
  ['away','home'].forEach((id,i) => {
    const team = initial ? i * 2 : pick([0,1,2,3]);
    $(id).innerHTML = tag(sides[i]+' / '+'ABCD'[team],squads[i][team]);
  });
}
draw(true);
$('redraw').onclick = () => draw();
$('pools').innerHTML=squads.map((rows,i)=>`<div><b>${sides[i]}</b>${rows.map((line,k)=>`<div>${'ABCD'[k]} &nbsp; ${line}</div>`).join('')}</div>`).join('');

const families = [t('灵魂','Souls'),t('药剂','Potions'),t('熟鱼','Cooked fish')];
const data = [
  ['Soul of Fire','fire','首个伤害技能对主目标追加 5% 伤害。','The first damaging skill adds 5% damage to its primary target.','若首击暴击，目标下轮再承受该次伤害的 12%。','If the first hit crits, burn for 12% of that hit next round.'],
  ['Soul of Water','water','首次有效治疗量增加 8%。','Add 8% to the first effective heal.','若目标不足半血，首次治疗还会净化一个可移除的减益。','If the target is below half HP, the first heal also clears one removable debuff.'],
  ['Soul of Earth','earth','首位受击者获得 4% 最大生命值的护盾。','Give the first target a 4% max HP shield.','若首位受击者正在嘲讽，护盾提高至 9%，否则不触发。','Shield for 9% instead, only if the first target is taunting.'],
  ['Soul of Wither','wither','首次命中时吸取实际伤害的 6% 作为生命。','Heal for 6% of actual damage on the first hit.','第一次命中带有减益的敌人时吸取 12%。','Heal for 12% on the first hit against a debuffed enemy.'],
  ['Soul of Ruin','ruin','首次直接攻击伤害增加 4%。','Add 4% to the first direct attack.','首次攻击有盾目标时，额外削减其当前护盾的 25%。','Remove an extra 25% of the first shield hit.'],
  ['Soul of Echo','echo','首个单体技能回响 5% 的伤害，不触发附加效果。','Echo 5% of the first single-target skill’s damage without secondary effects.','首次控制落空时，释放者该技能的冷却缩短一回合。','The first missed control effect shortens that skill’s cooldown by one turn.'],
  ['Potion of Guarding','guarding','首位受到普攻的队友减伤 8%。','Reduce the first basic hit taken by 8%.','首次遭到暴击时减伤 18%。','Reduce the first critical hit taken by 18%.'],
  ['Potion of Fortuity','fortuity','首轮首个普攻暴击率增加 5 个百分点。','Add 5 percentage points to the first basic attack’s crit chance in round one.','第一次闪避后，以 18% 普攻伤害反击，不触发连锁效果。','After the first dodge, counter for 18% basic damage with no chained effects.'],
  ['Potion of Swiftness','swiftness','首轮最慢的队友增加 3% SPD。','Grant the slowest ally 3% SPD for round one.','我方首轮最后行动的 Zee 若低于半血，下一轮 SPD 增加 10%。','If the last ally to act in round one is below half HP, add 10% SPD next round.'],
  ['Potion of Power','power','首次普攻伤害增加 6%。','Deal 6% more damage on the first basic attack.','首个伤害技能若仅有一个存活目标，伤害增加 12%。','Boost the first damaging skill by 12% if only one enemy remains.'],
  ['Gloop','fish','首位受伤的队友在回合末回复 3% 最大生命。','Heal the first injured ally for 3% max HP at turn end.','首位受伤者若低于半血，回合末回复 6%。','Heal the first injured ally for 6% at turn end only if below half HP.'],
  ['Glooper','fish','首位受伤的队友连续两轮各回复 2% 最大生命。','The first injured ally recovers 2% max HP for two rounds.','首次受到持续伤害后，回复该次掉血的 40%。','Restore 40% of HP lost to the first damage-over-time tick.'],
  ['Lumigloop','fish','首次治疗溢出量的 20% 转为一轮护盾。','Convert 20% of the first overheal into a one-round shield.','首次群疗把溢出量的 40% 转为护盾，每人至多 6% 最大生命。','Convert 40% of overhealing from the first group heal into shields, capped at 6% max HP each.'],
  ['Luminara Surge','fish','首位生命低于 40% 的存活队友回复 5% 最大生命。','The first living ally below 40% HP recovers 5% max HP.','仅在受到非致命伤害并跌至 15% 以下时回复 10% 最大生命。','Restore 10% max HP only after a nonlethal hit leaves an ally below 15%.']
];
const relics = ['','Chipped Mug','Ancient Jug','Ornate Bottle','Drinking Horn','Totem Flask','Offering Jar','Sun Idol','Primordial Vessel'];
const chances = [10,12,15,18,22,26,30,35,40];
const slug = name => name.toLowerCase().replaceAll(' ','-');
const catalysts = [t('不添加','None'),'Copper Ore','Spirit Logs'];
let mask = 0, group = 0, item = 0, relic = 6, cat = 0, extra = false, switched = false;
function choices(id, labels, selected, onSelect, cls = '') {
  const target=$(id);
  target.replaceChildren();
  labels.forEach((label,i)=>{
    const el=document.createElement('button');
    el.type='button';
    el.className=cls;
    el.setAttribute('aria-pressed',String(i===selected));
    el.innerHTML=label;
    el.onclick=()=>{
      if(el.getAttribute('aria-pressed')==='true') return;
      for(const other of target.children) other.setAttribute('aria-pressed',String(other===el));
      onSelect(i);
    };
    target.append(el);
  });
}
function selectMask(i) {
  mask=i;
  if(mask===masks.length){
    $('maskview').innerHTML=`<div class="blank">✧</div><div><small>${t('公共祭坛','Public altar')}</small><h3>${t('无面具也能守库','No Mask required')}</h3><p>${t('免费守护示例。首次受到群攻时，血量比例最低的队友获得一轮 6% 生命护盾。完整方案允许从三大流派中任选基础祝福，免费祭坛没有特质共鸣。','Example free blessing. On the first area attack, shield the ally with the lowest HP ratio for 6% max HP for one round. All three basic styles would be available without Mask resonance.')}</p><a href="#offer">${t('用免费祭坛试配','Try a free altar')} ↓</a></div>`;
  }else{
    const [id,traits,name,desc,...affinities]=masks[i];
    $('maskview').innerHTML=`<img width="500" height="500" src="art/m${id}.avif" alt="Mask of Zee #${id}">
      <div><div class="headrow"><small>GENESIS MASK &nbsp; / &nbsp; #${id}</small><a href="${market+id}" target="_blank" rel="noopener noreferrer">OpenSea ↗</a></div>
      <h3>${name}</h3><p>${desc}</p><small>${t('共鸣','Affinity')} · ${affinities.map(key=>key==='fish'?families[2]:data.find(row=>row[1]===key)[0]).join(' / ')}</small>
      <dl>${fields.map((f,j)=>`<div><dt>${f}</dt><dd>${traits[j]||'—'}</dd></div>`).join('')}</dl>
      <a href="#offer">${t('为这张面具选择献祭','Choose an offering')} ↓</a></div>`;
  }
  update();
}
function affinity(){
  return masks[mask]?.slice(4).includes(data[item][1]) || false;
}
function odds(){
  return Math.min(50,chances[relic]+(affinity()?10:0));
}
function update(){
  const [name,,cn,en,advCn,advEn] = data[item];
  extra = false;
  switched = false;
  $('outcome').replaceChildren();
  $('recipe').innerHTML=`<div class="pair">${masks[mask]?`<img src="art/m${masks[mask][0]}.avif" alt="" width="60" height="60"><span>#${masks[mask][0]}</span>`:t('免费祭坛','Free altar')} + ${icon(slug(name))}${relic?' + '+icon(slug(relics[relic])):''}</div>
    <h3>${name}</h3><p>${relics[relic]||t('无容器','No relic')} · ${cat?catalysts[cat]:t('无催化剂','No catalyst')}</p>
    <div class="chance"><div>${t('进阶候选概率','Advanced option')}<br><small>${chances[relic]}% ${affinity()?t('＋ 10% 共鸣','+ 10% affinity'):t('· 无共鸣','· No match')}</small></div><strong>${odds()}%</strong></div>
    <div class="bar"><div style="width:${odds()}%"></div></div>
    <p><b>${t('基础','Base')}</b>　${t(cn,en)}</p>
    <p><b>${t('进阶','Advanced')}</b>　${t(advCn,advEn)}</p>
    <small>${[t('单场生效','One battle'),t('铜矿 · 连续两场生效','Copper · two battles'),t('灵木 · 可换一次材料','Spirit Logs · one swap')][cat]}</small>`;
}
function roll(keep = false){
  if(!keep){extra=Math.random()*100<odds();switched=false;}
  const row=data[item];
  const out=$('outcome');
  const opts=[t(row[2],row[3])];
  if(extra)opts.push(t(row[4],row[5]));
  out.innerHTML=`<b>${extra?t('出现进阶选项，二选一','Advanced roll · choose one'):t('本次获得基础效果','Base effect rolled')}</b><div id="effects"></div><p id="chosen"></p>`;
  const choose=i=>{$('chosen').textContent=t('已选 · ','Selected · ')+opts[i];};
  choices('effects',extra?[t('基础','Base'),t('进阶','Advanced')]:[t('基础','Base')],0,choose);
  choose(0);
  if(cat===2 && !switched){
    const swap=document.createElement('button');
    swap.type='button';swap.textContent=t('用灵木换一种材料，保留档位','Swap ingredient, keep tier');
    swap.onclick=()=>{
      const prev=extra;
      item=pick(data.map((_,i)=>i).filter(i=>i!==item));
      group=item<6?0:item<10?1:2;
      mainItems();
      extra=prev;switched=true;roll(true);
      $('outcome').insertAdjacentHTML('afterbegin',`<small>${t('已换材料 · 保留原档位','Swapped · original tier kept')}</small><br>`);
    };
    out.append(swap);
  }
}
function mainItems(){
  const offset=[0,6,10][group];
  choices('family',families,group,i=>{group=i;item=[0,6,10][i];mainItems();$('family').children[i].focus({preventScroll:true});});
  const subset=data.slice(offset,[6,10,14][group]);
  choices('ingredients',subset.map(([name])=>icon(slug(name))+'<span>'+name+'</span>'),item-offset,i=>{item=i+offset;update();});
  update();
}
choices('gallery',masks.map(([id,traits])=>`<img alt="" src="art/m${id}.avif" loading="lazy" width="128" height="128"><span>#${id}</span><small>${traits[0]}</small>`).concat(`<i>✧</i><span>${t('免费','Free')}</span><small>${t('公共祭坛','Basic')}</small>`),mask,selectMask);
choices('vessels',relics.map(name=>name?icon(slug(name))+'<span>'+name+'</span>':'<i>—</i>'+t('不用遗物','None')),relic,i=>{relic=i;update();});
choices('catalysts',catalysts,cat,i=>{cat=i;update();});
selectMask(mask);
mainItems();
$('roll').onclick=()=>roll();

const orders=[
 ['Ronin',t('无人嘲讽且队友需要掩护，再开启嘲讽。','Taunt if cover is needed and no ally is already taunting.'),t('蓄力达到预设层数时，释放二技能。','Use skill two at the chosen stack threshold.'),t('优先普攻可击倒的合法目标。','Use a basic attack on a legal target you can finish.')],
 ['Zoomba',t('队友被眩晕，优先群疗解除控制。','Prioritize the group cleanse when an ally is stunned.'),t('任一队友生命低于 40%，优先治疗。','Heal if an ally falls below 40% HP.'),t('敌方有两只即将行动，使用致盲。','Use blind before two enemies act.')],
 ['Rako',t('已强化且一技能可用，释放群攻。','Use the area skill when empowered and ready.'),t('下一轮一技能能用，提前用二技能强化。','Set up with skill two if skill one will be ready next round.'),t('否则普攻，保留下一轮的技能组合。','Use a basic attack and save the combo.')]
];
function showRules(i){
  $('rules').innerHTML=orders[i].slice(1).map((rule,j)=>`<li><small>0${j+1}</small>${rule}</li>`).join('');
}
choices('actors',orders.map(row=>row[0]),0,showRules);
showRules(0);
const links=Array.from(document.querySelectorAll('.rail a'));
function markSection(){
  const active=links.filter(link=>document.querySelector(link.hash).getBoundingClientRect().top < 150).pop();
  for(const link of links){
    if(link===active)link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll',markSection,{passive:true});
markSection();
})();
