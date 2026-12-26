const escape=value=>String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const text=value=>escape(value).replace(/\n/g,'<br>');
export const characterTabs=[['overview','总览'],['upgrade','升级'],['weapon','武器'],['equip','装备'],['potential','潜能'],['profile','档案']];
const equipmentParts={0:'防具',1:'护手',2:'配件'};

export function menuMarkup(data) {
  const groups=[
    {name:'角色管理',description:'选择角色，查看属性与养成资料',items:[
      ['角色总览','等级、职业、属性','characters/overview'],
      ['角色升级','等级与突破阶段的属性对比','characters/upgrade'],
      ['角色武器','默认武器与武器资料','characters/weapon'],
      ['角色装备','装备槽位与装备资料','characters/equip'],
      ['角色潜能','潜能条目与所需材料','characters/potential'],
      ['角色档案','角色背景与档案内容','characters/profile']]},
    {name:'工业与资料',description:'查看工业研究、前置关系和物品资料',items:[
      ['工业计划','基础工业计划 / 武陵工业计划','industry'],
      ['武器资料','按名称、星级筛选武器','weapons'],
      ['装备资料','按名称、部位、品级筛选装备','equipment']]}
  ];
  return `<section class="text-menu"><header class="text-menu-heading"><div><span class="eyebrow">ENDFIELD / TERMINAL</span><h1>操作菜单</h1><p>选择功能进入，图片位置以中文名称代替。</p></div><span class="mode-label">资料模式 · 账号未连接</span></header>
    <div class="menu-summary"><span><b>${data.characters.length}</b> 角色资料</span><span><b>${Object.keys(data.weapons).length}</b> 武器资料</span><span><b>${data.equipment.length}</b> 装备资料</span><span><b>${data.industry.groups.length}</b> 地区工业计划</span></div>
    ${groups.map((g,index)=>`<section class="menu-group"><header><span class="menu-group-number">${String(index+1).padStart(2,'0')}</span><div><h2>${g.name}</h2><p>${g.description}</p></div></header><div class="menu-grid">${g.items.map(([title,description,route])=>`<a class="menu-entry" href="#${route}"><strong>${title}</strong><span>${description}</span><small aria-hidden="true">进入 →</small></a>`).join('')}</div></section>`).join('')}
    <div class="menu-secondary"><span>资料与列表均可直接浏览，账号升级、装备和研究提交尚未接入。</span><a href="#native">查看预制体布局参考 →</a></div></section>`;
}

export function upgradeMarkup(character,currentIndex,targetIndex,attributeLabels) {
  const levels=character.levels,current=levels[currentIndex] || levels[0];
  if(!current)return '<p class="muted">当前角色没有等级配置。</p>';
  const last=levels.length-1;
  const index=Math.max(currentIndex,Math.min(last,targetIndex));
  const target=levels[index],options=levels.map((level,i)=>({level,i})).filter(({i})=>i>currentIndex);
  const attrs=['1','2','3','39','40','41','42'].filter(id=>attributeLabels[id] && current.attributes[id]!=null && target.attributes[id]!=null);
  const format=value=>Number(value).toLocaleString('zh-CN',{maximumFractionDigits:1});
  return `<div class="pane-label">等级对比 <span>资料预览</span></div><div class="upgrade-selector"><label for="upgradeTarget">目标等级</label><select id="upgradeTarget" ${options.length?'':'disabled'}>${options.length?options.map(({level,i})=>`<option value="${i}" ${i===index?'selected':''}>Lv.${level.level} · 突破 ${level.break_stage}</option>`).join(''):`<option>已到配置最高等级</option>`}</select></div>
    <div class="upgrade-levels"><span>Lv.${current.level}<small>突破 ${current.break_stage}</small></span><b aria-hidden="true">→</b><span>Lv.${target.level}<small>突破 ${target.break_stage}</small></span></div>
    <table class="comparison-table"><caption class="sr-only">当前预览等级与目标等级的属性对比</caption><thead><tr><th>属性</th><th>当前</th><th>目标</th><th>变化</th></tr></thead><tbody>${attrs.map(id=>{const delta=target.attributes[id]-current.attributes[id];return `<tr><th>${escape(attributeLabels[id])}</th><td>${format(current.attributes[id])}</td><td>${format(target.attributes[id])}</td><td class="${delta>0?'positive':''}">${delta>0?'+':''}${format(delta)}</td></tr>`;}).join('')}</tbody></table>
    <button class="yellow-button full" data-action="apply-level" ${options.length?'':'disabled'}>应用为预览等级</button><p class="muted small">此操作只更新本页资料等级。实际升级材料与账号状态尚未接入。</p>`;
}

export function profileMarkup(character) {
  return `<div class="pane-label">角色档案 <span>静态资料</span></div>${character.profile.map((r,i)=>`<details class="text-profile" ${i===0?'open':''}><summary>${escape(r.title || `档案 ${i+1}`)}</summary><p>${text(r.text)}</p></details>`).join('') || '<p class="muted">当前角色没有档案资料。</p>'}`;
}

export function catalogItems(data,kind,filters) {
  const all=kind==='weapons'?Object.values(data.weapons):data.equipment;
  const search=filters.search.trim().toLowerCase();
  return all.filter(item=>(!search || item.name.toLowerCase().includes(search)) &&
    (filters.rarity==='all' || String(item.rarity)===filters.rarity) &&
    (kind==='weapons' || filters.part==='all' || String(item.part)===filters.part))
    .sort((a,b)=>(b.rarity || 0)-(a.rarity || 0) || a.name.localeCompare(b.name,'zh-CN'));
}

export function catalogMarkup(data,kind,filters) {
  const title=kind==='weapons'?'武器资料':'装备资料',all=kind==='weapons'?Object.values(data.weapons):data.equipment;
  const rarities=[...new Set(all.map(i=>i.rarity))].sort((a,b)=>a-b);
  return `<section class="text-catalog"><header class="catalog-heading"><div><span class="eyebrow">ENDFIELD / ${kind==='weapons'?'WEAPONS':'EQUIPMENT'}</span><h1>${title}</h1></div><p>静态资料目录，不代表账号持有。</p></header><div class="catalog-filters"><label class="catalog-search"><span>搜索名称</span><input id="catalogSearch" type="search" value="${escape(filters.search)}" placeholder="输入${kind==='weapons'?'武器':'装备'}名称"></label><label>${kind==='weapons'?'星级':'品级'}<select id="catalogRarity"><option value="all">全部</option>${rarities.map(r=>`<option value="${r}" ${filters.rarity===String(r)?'selected':''}>${r}${kind==='weapons'?' 星':' 级'}</option>`).join('')}</select></label>${kind==='equipment'?`<label>部位<select id="catalogPart"><option value="all">全部部位</option>${Object.entries(equipmentParts).map(([id,name])=>`<option value="${id}" ${filters.part===id?'selected':''}>${name}</option>`).join('')}</select></label>`:''}<button class="outline-button" data-action="clear-catalog">清空筛选</button><span id="catalogCount" class="muted"></span></div><div class="catalog-workspace"><div id="assetList" class="asset-list" aria-label="${title}列表"></div><aside id="assetDetail" class="asset-detail" aria-label="${title}详情"></aside></div></section>`;
}

export function catalogListMarkup(items,selected,kind) {
  return items.map(item=>`<button class="asset-row ${item.id===selected?'selected':''}" data-asset="${escape(item.id)}" aria-pressed="${item.id===selected}"><span><strong>${escape(item.name)}</strong><small>${kind==='weapons'?`${item.rarity} 星 · 等级上限 ${item.max_level}`:`${equipmentParts[item.part] || '装备'} · 穿戴等级 ${item.min_level}`}</small></span><span aria-hidden="true">→</span></button>`).join('') || '<div class="empty-state"><h2>没有匹配的资料</h2><p>试试其他名称，或清空筛选。</p></div>';
}

export function catalogDetailMarkup(item,kind) {
  if(!item)return '<p class="muted">选择一项资料查看说明。</p>';
  return `<span class="eyebrow">${kind==='weapons'?'WEAPON':'EQUIPMENT'} / DETAILS</span><span class="text-item-kind">${kind==='weapons'?`${item.rarity} 星武器`:`${equipmentParts[item.part] || '装备'} · ${item.rarity} 级`}</span><h2>${escape(item.name)}</h2><p class="paragraph">${text(item.description || '暂无说明。')}</p><div class="detail-section"><span>${kind==='weapons'?'等级上限':'穿戴等级'}</span><b>${kind==='weapons'?item.max_level:item.min_level}</b></div><p class="muted small">当前持有数量、装备状态尚未接入。</p><a class="outline-button catalog-return" href="#characters/${kind==='weapons'?'weapon':'equip'}">返回角色${kind==='weapons'?'武器':'装备'}页 →</a>`;
}

export function industryListMarkup(data,group,filters,selected) {
  const layers=group.layers.map(id=>data.industry.layers[id]).filter(Boolean).sort((a,b)=>a.order-b.order);
  const nodes=group.nodes.map(id=>data.industry.nodes[id]).filter(Boolean);
  const search=filters.search.trim().toLowerCase();
  const filtered=nodes.filter(n=>(filters.phase==='all' || n.layer===filters.phase) && (!search || n.name.toLowerCase().includes(search)));
  const visibleSelected=filtered.some(n=>n.id===selected)?selected:filtered[0]?.id || '';
  return {count:filtered.length,total:nodes.length,selected:visibleSelected,html:layers.map(layer=>{
    const list=filtered.filter(n=>n.layer===layer.id);
    if(!list.length)return '';
    return `<section class="tech-list-section"><h2>${escape(layer.name)}<small>${list.length} 项</small></h2>${list.map(n=>`<button class="tech-list-node ${n.id===visibleSelected?'selected':''}" data-node="${escape(n.id)}" aria-pressed="${n.id===visibleSelected}"><span><strong>${escape(n.name)}</strong><small>${escape(data.industry.categories[n.category]?.name || '')} · ${n.prerequisites.length?`前置 ${n.prerequisites.length} 项`:'起始节点'}</small></span><b>${n.cost_points} 点</b></button>`).join('')}</section>`;
  }).join('') || '<div class="empty-state"><h2>没有匹配的研究</h2><p>修改名称或阶段筛选。</p></div>'};
}
