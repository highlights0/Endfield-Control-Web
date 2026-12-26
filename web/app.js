import {renderNativeLayout} from './native-layout.js';
import {characterTabs, menuMarkup, upgradeMarkup, profileMarkup, catalogMarkup, catalogItems, catalogListMarkup, catalogDetailMarkup, industryListMarkup} from './text-pages.js';
const $ = selector => document.querySelector(selector);
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const text = value => escape(value).replace(/\n/g, '<br>');
const app = $('#app');
const dialog = $('#dialog');
let data;
const state = {
  character:'',tab:'overview',level:0,upgradeLevel:1,search:'',group:'tech_group_tundra',node:'',
  industryMode:'list',industrySearch:'',industryPhase:'all',catalogKind:'weapons',
  catalogs:{weapons:{search:'',rarity:'all',part:'all',selected:''},equipment:{search:'',rarity:'all',part:'all',selected:''}}
};
const elements = {Physical:'物理', Fire:'灼热', Ice:'寒冷', Electric:'电磁', Natural:'自然', Nature:'自然', Pulse:'电磁', Cryst:'寒冷'};
const icon = (kind, size = 24) => {
  const shapes = {
    character:'<circle cx="12" cy="8" r="3"/><path d="M5 21v-3a7 7 0 0 1 14 0v3M3 3h4M3 3v4M21 3h-4M21 3v4"/>',
    industry:'<path d="M3 21V10l6 3V8l6 3V3h5v18ZM7 17h2m3 0h2m3 0h1"/>',
    diamond:'<path d="M12 2 22 12 12 22 2 12ZM12 7v10M7 12h10"/>',
    arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
    close:'<path d="m6 6 12 12M6 18 18 6"/>',
    grid:'<path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z"/>',
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">${shapes[kind] || shapes.diamond}</svg>`;
};
function openDialog(title, body, wide = false) {
  $('#dialogContent').innerHTML = `<header class="dialog-header"><div><span class="eyebrow">ENDFIELD / PREVIEW</span><h2 id="dialogTitle">${escape(title)}</h2></div><button class="icon-button" data-action="close" aria-label="关闭">${icon('close')}</button></header>${body}`;
  dialog.classList.toggle('wide', wide);
  if (!dialog.open) dialog.showModal();
}
function coverage() {
  const records = data.coverage.panels;
  openDialog('资源状态', `<p class="notice">九份预制体的控件树已导入，可在“原版布局”查看锚点、尺寸和键鼠状态。已接入本地内嵌 PNG，共享图片与字体图集仍待补齐；主界面、角色和工业计划中的资料浏览页仍采用网页预览样式。</p>
    <div class="coverage-summary"><div><b>${data.coverage.source_page_count ?? 0}/${records.length}</b><span>根预制体已提供</span></div><div><b>${records.filter(p => p.layout_available).length}/${records.length}</b><span>控件层级已导入</span></div><div><b>${data.coverage.font_metrics?.length || 0}</b><span>TMP 字形配置</span></div><div><b>${data.coverage.media_count}</b><span>可用图片 / 字体文件</span></div></div>
    <p class="muted small">${(data.coverage.font_metrics || []).map(f=>`${escape(f.name)}：${f.glyph_count} 字形`).join('；')}。字形配置与实际字体像素分别统计。</p>
    <div class="coverage-list">${records.map(p => `<article><div><strong>${escape(p.name)}</strong><span class="tag ${p.layout_available ? 'ok' : ''}">${p.layout_available ? (p.embedded_png_count ? '内嵌图片已接入，共享待补' : '层级已导入，共享图片待补') : p.source_file_present ? '文件已提供，引用需检查' : '布局尚未导出'}</span></div>${(p.import_issues || []).map(issue=>`<p class="import-issue">${escape(issue)}</p>`).join('')}${p.layout_available?`<p class="small muted">${p.node_count} 个控件 · ${p.pc_state_count || 0} 个明确的键鼠状态配置 · 内嵌 PNG ${p.embedded_png_count || 0}/${p.embedded_texture_count || 0}</p>`:''}${p.candidates.map((path, i) => `<p><span>${i ? '通用回退' : 'PC 优先'}</span><code>${escape(path)}</code><small>${p.listed.includes(path) ? '已有路径引用' : '本地路径目录未列出'}</small></p>`).join('')}</article>`).join('')}</div>
    <p class="muted">键鼠输入优先 PC 变体，没有时使用通用预制体。路径存在不等于文件已导出。资源导入只读取明文文件。</p>`, true);
}
function home() { app.innerHTML=menuMarkup(data); }
function characterList() {
  const list = data.characters.filter(c => `${c.name} ${c.english_name || ''}`.toLowerCase().includes(state.search.toLowerCase()));
  $('#characterList').innerHTML = list.map(c => `<button class="character-cell ${c.id===state.character?'selected':''}" data-character="${escape(c.id)}"><span class="avatar">${escape(c.name.slice(0,1))}</span><span><b>${escape(c.name)}</b><small>${escape(c.profession || '职业资料')} · ${escape(elements[c.element] || c.element)}</small></span><span class="cell-arrow">›</span></button>`).join('') || '<p class="muted">没有找到对应角色</p>';
  $('#characterCount').textContent = `${list.length} / ${data.characters.length}`;
}
function character() {
  const c = data.characters.find(c => c.id === state.character) || data.characters[0];
  state.character = c.id;
  state.level=Math.max(0,Math.min(state.level,c.levels.length-1));
  const level = c.levels[state.level] || c.levels[0];
  const minimumTarget=Math.min(state.level+1,c.levels.length-1);
  if(state.upgradeLevel<minimumTarget || state.upgradeLevel>=c.levels.length)state.upgradeLevel=minimumTarget;
  const attrs = ['1','2','3','39','40','41','42'].filter(id => data.attribute_labels[id] && level?.attributes[id] != null);
  const tabs = characterTabs;
  let pane = '';
  if (state.tab === 'overview') pane = `<div class="pane-label">基础属性 <span>原表静态数值</span></div><div class="attributes">${attrs.map(id => `<div><span>${escape(data.attribute_labels[id])}</span><b>${Number(level.attributes[id]).toLocaleString('zh-CN',{maximumFractionDigits:1})}</b></div>`).join('')}</div><div class="action-grid"><button class="yellow-button" data-action="upgrade">角色升级 ${icon('arrow',18)}</button><button class="outline-button" data-action="profile">查看档案</button></div><p class="muted small">当前账号等级、装备加成与持有材料尚未接入。</p>`;
  if (state.tab === 'upgrade') pane=upgradeMarkup(c,state.level,state.upgradeLevel,data.attribute_labels);
  if (state.tab === 'profile') pane=profileMarkup(c);
  if (state.tab === 'weapon') {
    const weapon = data.weapons[c.default_weapon];
    pane = `<div class="pane-label">默认武器 <span>角色配置</span></div><div class="weapon-placeholder">${icon('diamond',64)}</div><h3>${escape(weapon?.name || '未提供默认武器')}</h3><p class="paragraph">${text(weapon?.description || '')}</p><p class="muted small">这里显示配置中的默认武器，不代表账号当前装备。</p><a class="yellow-button full text-page-link" href="#weapons">浏览武器资料 →</a>`;
  }
  if (state.tab === 'equip') pane = `<div class="pane-label">装备槽位 <span>未接入账号</span></div><div class="equipment-slots">${[['防具',0],['护手',1],['配件 I',2],['配件 II',2]].map(([name,part])=>`<button data-action="equipment" data-part="${part}"><b>${name}</b><small>浏览对应部位资料 →</small></button>`).join('')}</div><button class="outline-button full" data-action="equipment">浏览装备资料</button>`;
  if (state.tab === 'potential') pane = `<div class="pane-label">潜能 <span>配置预览</span></div><div class="potential-list">${c.potential.map(p=>`<button data-potential="${p.level}"><span>${String(p.level).padStart(2,'0')}</span><b>${escape(p.name)}</b><small>查看</small></button>`).join('') || '<p class="muted">当前角色未提供潜能配置</p>'}</div><p class="muted small">潜能的实际解锁状态未接入。</p>`;
  app.innerHTML = `<section class="character-page"><aside class="character-sidebar"><div class="sidebar-heading"><h2>角色</h2><span id="characterCount"></span></div><label class="search"><span>⌕</span><input id="characterSearch" type="search" placeholder="搜索角色" value="${escape(state.search)}" aria-label="搜索角色"></label><div id="characterList" class="character-list"></div><p class="sidebar-note">静态资料目录<br>不代表账号持有角色</p></aside>
    <div class="character-stage"><div class="stage-top"><span class="eyebrow">CHARACTER / ${escape(c.profession)}</span><span class="stars">${'◆'.repeat(c.rarity || 0)}</span></div><div class="character-title"><span>${escape(c.english_name || '')}</span><h1>${escape(c.name)}</h1><div class="tag-row"><span class="tag">${escape(c.profession)}</span><span class="tag">${escape(elements[c.element] || c.element)}</span></div></div><div class="portrait-placeholder"><span>${escape(c.name.slice(0,1))}</span><small>角色资料</small></div><div class="stage-bottom"><span>${escape(c.department || 'ENDFIELD INDUSTRIES')}</span><span>资料模式</span></div></div>
    <aside class="character-detail"><nav class="character-tabs" aria-label="角色资料页签">${tabs.map(([id,name])=>`<button class="${state.tab===id?'active':''}" data-tab="${id}">${name}</button>`).join('')}</nav><div class="level-picker"><div><span>资料等级</span><b>Lv.${escape(level?.level ?? '—')}<small>突破 ${escape(level?.break_stage ?? '—')}</small></b></div><select id="levelSelect" aria-label="选择资料等级">${c.levels.map((l,i)=>`<option value="${i}" ${i===state.level?'selected':''}>Lv.${l.level} · 突破 ${l.break_stage}</option>`).join('')}</select></div><div class="detail-pane">${pane}</div><div class="detail-bottom">资料预览 · 账号等级与持有状态尚未接入</div></aside></section>`;
  characterList();
}
function industryLayout(group) {
  const table = data.industry;
  const nodes = group.nodes.map(id => table.nodes[id]).filter(Boolean);
  const categories = group.categories.map(id=>({...table.categories[id]})).sort((a,b)=>a.order-b.order);
  const layers = group.layers.map(id=>({...table.layers[id]})).sort((a,b)=>a.order-b.order);
  const native=data.industry.native_layout;
  const cw=native?.cell_width || 112,ch=native?.cell_height || 76,xd=cw*(1+group.spacing_x),yd=ch*(1+group.spacing_y),originX=native?.config?.X_ORI ?? 120;
  let width=0,height=0;
  for (const category of categories) {
    const max=Math.max(category.start_x,...nodes.filter(n=>n.category===category.id).map(n=>n.position[0]));
    category.offset=width; category.width=(max-category.start_x)*xd+(2*group.category_padding+1)*cw;
    width+=category.width;
  }
  for (const layer of layers) {
    const max=Math.max(layer.start_y,...nodes.filter(n=>n.layer===layer.id).map(n=>n.position[1]));
    layer.offset=height; layer.height=(max-layer.start_y)*yd+(2*group.layer_padding+1)*ch;
    height+=layer.height;
  }
  const positions={};
  for(const node of nodes) {
    const cat=categories.find(c=>c.id===node.category), layer=layers.find(l=>l.id===node.layer);
    if(!cat || !layer) continue;
    positions[node.id]={x:originX+cat.offset+(node.position[0]-cat.start_x)*xd+group.category_padding*cw,y:62+layer.offset+(node.position[1]-layer.start_y)*yd+group.layer_padding*ch};
  }
  return {nodes,categories,layers,positions,width:width+originX+36,height:height+100,cw,ch,originX,lineWidth:native?.config?.LINE_WIDTH || 1.2};
}
function industryHeader(group) {
  return `<header class="page-heading"><div><span class="eyebrow">INDUSTRIAL PLAN</span><h1>工业计划</h1></div><nav class="region-tabs" aria-label="工业计划地区">${data.industry.groups.slice().reverse().map(g=>`<button class="${g.id===group.id?'active':''}" data-group="${g.id}">${escape(g.name)}</button>`).join('')}</nav><div class="industry-view-switch" role="group" aria-label="工业计划视图">${[['list','文字列表'],['graph','关系图']].map(([mode,label])=>`<button data-industry-mode="${mode}" aria-pressed="${state.industryMode===mode}" class="${state.industryMode===mode?'active':''}">${label}</button>`).join('')}</div><div class="points"><small>${escape(group.point_name)}</small><b>—<span>账号未连接</span></b></div></header>`;
}
function industry() {
  const group=data.industry.groups.find(g=>g.id===state.group) || data.industry.groups[0];
  state.group=group.id;
  const graph=industryLayout(group);
  if(!graph.nodes.some(n=>n.id===state.node)) state.node=graph.nodes[0]?.id || '';
  const selected=data.industry.nodes[state.node];
  if(state.industryMode==='list') {
    app.innerHTML=`<section class="industry-page">${industryHeader(group)}<div class="industry-workspace"><div class="tech-list-area"><div class="industry-list-toolbar"><label>搜索研究<input id="industrySearch" type="search" placeholder="输入研究名称" value="${escape(state.industrySearch)}"></label><label>阶段<select id="industryPhase"><option value="all">全部阶段</option>${graph.layers.map(l=>`<option value="${l.id}" ${l.id===state.industryPhase?'selected':''}>${escape(l.name)}</option>`).join('')}</select></label><span id="industryListCount" class="muted"></span></div><div id="industryNodeList" class="industry-node-list"></div><p class="text-industry-note">消耗与前置关系为配置资料，实际研究状态尚未接入。</p></div><aside class="tech-detail" id="techDetail">${nodeDetail(selected,group)}</aside></div></section>`;
    textIndustryList();return;
  }
  const edges=graph.nodes.flatMap(n=>n.prerequisites.map(id=>[id,n.id])).filter(([from,to])=>graph.positions[from]&&graph.positions[to]);
  app.innerHTML=`<section class="industry-page">${industryHeader(group)}
    <div class="industry-workspace"><div class="tree-area"><div class="tree-toolbar"><div class="stage-links">${graph.layers.map(l=>`<button data-layer="${l.id}">${escape(l.name)}</button>`).join('')}</div><span>${graph.nodes.length} 项静态配置</span></div><div id="techViewport" class="tech-viewport" tabindex="0" aria-label="工业计划节点，支持滚动浏览"><div class="tech-canvas" style="width:${graph.width}px;height:${graph.height}px">
    ${graph.categories.map(c=>`<div class="category-heading" style="left:${graph.originX+c.offset}px;width:${c.width}px">${escape(c.name)}</div>`).join('')}
    ${graph.layers.map((l,i)=>`<div class="layer-band" id="${l.id}" style="top:${62+l.offset}px;height:${l.height}px;width:${graph.width-30}px"><span><small>PHASE ${String(i+1).padStart(2,'0')}</small>${escape(l.name)}</span></div>`).join('')}
    <svg class="tech-lines" width="${graph.width}" height="${graph.height}" style="--node-line-width:${graph.lineWidth}px" aria-hidden="true">${edges.map(([from,to])=>{const a=graph.positions[from],b=graph.positions[to];return `<path d="M${a.x+graph.cw/2},${a.y+graph.ch} V${(a.y+graph.ch+b.y)/2} H${b.x+graph.cw/2} V${b.y}"/>`;}).join('')}</svg>
    ${graph.nodes.filter(n=>graph.positions[n.id]).map(n=>{const p=graph.positions[n.id];return `<button class="tech-node ${n.id===state.node?'selected':''} ${n.default_hidden?'hidden-config':''}" data-node="${n.id}" style="left:${p.x}px;top:${p.y}px;width:${graph.cw}px;height:${graph.ch}px"><span class="node-mark">${icon('diamond',18)}</span><strong>${escape(n.name)}</strong><small>${n.cost_points} 点${n.default_hidden?' · 隐藏配置':''}</small></button>`;}).join('')}</div></div><div class="tree-hint">研究节点与前置关系 · 可切换文字列表查看</div></div><aside class="tech-detail" id="techDetail">${nodeDetail(selected,group)}</aside></div></section>`;
}
function nodeDetail(node,group) {
  if(!node) return '<p class="muted">选择一个科技节点</p>';
  return `<span class="eyebrow">RESEARCH DETAILS</span><div class="tech-emblem">${icon('industry',64)}</div><span class="tag">${escape(data.industry.categories[node.category]?.name)}</span><h2>${escape(node.name)}</h2><p class="paragraph">${text(node.description)}</p><div class="detail-section"><span>所属阶段</span><b>${escape(data.industry.layers[node.layer]?.name)}</b></div><div class="detail-section"><span>前置研究</span>${node.prerequisites.length?node.prerequisites.map(id=>`<button class="prerequisite" data-node="${id}">${escape(data.industry.nodes[id]?.name || '未解析前置节点')} ↗</button>`).join(''):'<b>配置未要求前置节点</b>'}</div><div class="detail-section"><span>研究消耗</span><b>${escape(group.point_name)} × ${node.cost_points}</b>${node.cost_items.map(c=>`<b>${escape(c.name)} × ${c.count}</b>`).join('')}</div><p class="muted small">实际解锁状态、点数与材料数量尚未接入。</p><button class="yellow-button full" data-action="research">研究 ${icon('arrow',18)}</button>`;
}
function catalogList() {
  const filters=state.catalogs[state.catalogKind];
  const items=catalogItems(data,state.catalogKind,filters);
  if(!items.some(i=>i.id===filters.selected))filters.selected=items[0]?.id || '';
  const scroll=$('#assetList').scrollTop;
  $('#assetList').innerHTML=catalogListMarkup(items,filters.selected,state.catalogKind);
  $('#assetList').scrollTop=scroll;
  $('#assetDetail').innerHTML=catalogDetailMarkup(items.find(i=>i.id===filters.selected),state.catalogKind);
  const total=state.catalogKind==='weapons'?Object.keys(data.weapons).length:data.equipment.length;
  $('#catalogCount').textContent=`${items.length} / ${total} 项`;
}
function catalog(kind) {
  state.catalogKind=kind;
  app.innerHTML=catalogMarkup(data,kind,state.catalogs[kind]);
  catalogList();
}
function textIndustryList() {
  const group=data.industry.groups.find(g=>g.id===state.group);
  const result=industryListMarkup(data,group,{search:state.industrySearch,phase:state.industryPhase},state.node);
  state.node=result.selected;
  $('#industryNodeList').innerHTML=result.html;
  $('#industryListCount').textContent=`${result.count} / ${result.total} 项`;
  $('#techDetail').innerHTML=nodeDetail(data.industry.nodes[state.node],group);
}
function render() {
  if(!data) return;
  const route=location.hash.slice(1) || 'home',parts=route.split('/'),page=parts[0];
  $('.primary-nav').querySelectorAll('a').forEach(a=>a.classList.toggle('active',a.hash===`#${page}`));
  app.removeAttribute('aria-busy');
  if(dialog.open)dialog.close();
  if(page==='native') {
    renderNativeLayout(app,data,parts[1] || 'MainHud').catch(error=>{
      if(location.hash.slice(1)===route)app.innerHTML=`<div class="loading error">布局读取失败：${escape(error.message)}</div>`;
    });
  } else if(page==='characters') {
    const id=data.characters.find(c=>c.id===parts[1])?.id;
    if(id && id!==state.character){state.character=id;state.level=0;state.upgradeLevel=1;}
    const tab=id?parts[2]:parts[1];
    state.tab=characterTabs.some(([key])=>key===tab)?tab:'overview';
    character();
  } else if(page==='industry')industry();
  else if(page==='weapons' || page==='equipment')catalog(page);
  else home();
}
document.addEventListener('native-layout-info',event=>{const d=event.detail;openDialog('原始布局状态',`<p class="notice">${escape(d.name)}：${d.controls} 个控件，${d.pc} 个键鼠状态配置，${d.gaps} 个待处理状态、${d.unknownTypes} 种脚本引用待识别，当前可见图片控件中 ${d.rendered} 个有图、${d.pixels} 个缺像素、${d.unsupported} 个绘制类型待适配。</p><p class="paragraph">根画布由网页宿主初始化；子控件读取原始锚点、尺寸、层级与状态配置。这是静态布局预览，尚未执行游戏里的动态列表和动画，也未连接账号操作。</p>`);});
document.addEventListener('native-control-preview',event=>{openDialog('控件预览',`<p class="notice">${escape(event.detail.name)}：操作尚未接入。</p><p class="muted small">该控件按原始预制体呈现，当前不会向游戏提交请求。</p>`);});
function unavailable(title, body) {
  openDialog(title, `<p class="notice">${body}</p><div class="operation-state"><span>账号连接</span><b>尚未接入</b></div><div class="dialog-actions"><button class="outline-button" data-action="close">返回</button><button class="yellow-button" disabled>提交不可用</button></div>`);
}
document.addEventListener('click', event=>{
  const element=event.target.closest('button'); if(!element || !data) return;
  if(element.dataset.character) {location.hash=`characters/${element.dataset.character}/${state.tab}`;return;}
  if(element.dataset.tab) {location.hash=`characters/${state.character}/${element.dataset.tab}`;return;}
  if(element.dataset.group) {state.group=element.dataset.group;state.node='';state.industryPhase='all';industry();return;}
  if(element.dataset.industryMode) {state.industryMode=element.dataset.industryMode;industry();return;}
  if(element.dataset.asset) {state.catalogs[state.catalogKind].selected=element.dataset.asset;catalogList();$('#assetList .selected')?.focus({preventScroll:true});return;}
  if(element.dataset.node) {
    const id=element.dataset.node, node=data.industry.nodes[id]; if(!node) return;
    state.node=id;
    if(element.classList.contains('prerequisite') && state.industryMode==='list') {
      state.industrySearch='';state.industryPhase='all';industry();
    }
    document.querySelectorAll('.tech-node,.tech-list-node').forEach(n=>{n.classList.toggle('selected',n.dataset.node===id);n.setAttribute('aria-pressed',String(n.dataset.node===id));});
    $('#techDetail').innerHTML=nodeDetail(node,data.industry.groups.find(g=>g.id===state.group));
    document.querySelector(`.tech-node[data-node="${CSS.escape(id)}"]`)?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'});
  }
  if(element.dataset.layer) {const layer=document.getElementById(element.dataset.layer);$('#techViewport').scrollTo({top:Math.max(0,layer.offsetTop-12),behavior:'smooth'});}
  if(element.dataset.potential) {
    const c=data.characters.find(c=>c.id===state.character), p=c.potential.find(p=>p.level===Number(element.dataset.potential));
    openDialog(`潜能 ${p.level} · ${p.name}`,`<p class="paragraph">所需材料：${p.items.map(i=>`${escape(i.name)} × ${i.count}`).join('、') || '未提供材料配置'}。</p><p class="muted small">持有数量和当前潜能状态尚未接入。</p>`);
  }
  switch(element.dataset.action) {
    case 'coverage': coverage(); break;
    case 'close': dialog.close(); break;
    case 'upgrade': location.hash=`characters/${state.character}/upgrade`;break;
    case 'apply-level': state.level=state.upgradeLevel;character();break;
    case 'clear-catalog': state.catalogs[state.catalogKind]={search:'',rarity:'all',part:'all',selected:''};catalog(state.catalogKind);break;
    case 'research': {
      const n=data.industry.nodes[state.node];
      unavailable(`研究 · ${n.name}`,`配置要求 ${n.cost_points} 点工业点数。当前没有账号解锁状态与材料数量，不能提交研究。`);break;
    }
    case 'profile': location.hash=`characters/${state.character}/profile`;break;
    case 'weapon': location.hash='weapons';break;
    case 'equipment': {
      if(element.dataset.part!=null)state.catalogs.equipment={search:'',rarity:'all',part:element.dataset.part,selected:''};
      location.hash='equipment';break;
    }
  }
});
document.addEventListener('input', event=>{
  if(event.target.id==='characterSearch'){state.search=event.target.value;characterList();}
  if(event.target.id==='catalogSearch'){state.catalogs[state.catalogKind].search=event.target.value;catalogList();}
  if(event.target.id==='industrySearch'){state.industrySearch=event.target.value;textIndustryList();}
});
document.addEventListener('change', event=>{
  const {id,value}=event.target;
  if(id==='levelSelect'){state.level=Number(value);state.upgradeLevel=state.level+1;character();}
  if(id==='upgradeTarget'){state.upgradeLevel=Number(value);character();}
  if(id==='catalogRarity'){state.catalogs[state.catalogKind].rarity=value;catalogList();}
  if(id==='catalogPart'){state.catalogs[state.catalogKind].part=value;catalogList();}
  if(id==='industryPhase'){state.industryPhase=value;textIndustryList();}
});
dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
window.addEventListener('hashchange',render);
try {
  const response=await fetch('data/catalog.json');
  if(!response.ok) throw new Error('本机资源目录尚未生成');
  data=await response.json();
  state.character=data.characters.find(c=>c.id==='chr_0003_endminf')?.id || data.characters[0]?.id;
  render();
} catch(error) {app.innerHTML=`<div class="loading error"><h1>无法读取本机资料</h1><p>${escape(error.message)}</p><p>请按 README 运行明文资源导入工具。</p></div>`;}
