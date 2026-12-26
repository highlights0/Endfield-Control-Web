import {renderSprite} from './native-sprites.js';
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels = {MainHud:'主 UI',QuickMenu:'快捷菜单',CharInfo:'角色总览',CharUpgrade:'角色升级',CharInfoWeapon:'角色武器',CharInfoEquip:'角色装备',CharInfoPotential:'角色潜能',CharInfoProfile:'角色档案',FacTechTree:'工业计划'};
const num = (value,fallback=0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const rgba = (color,opacity=1) => color ? `rgba(${Math.round(color.r*255)},${Math.round(color.g*255)},${Math.round(color.b*255)},${num(color.a,1)*opacity})` : 'transparent';
const dataOf = (node,type) => node.components.find(c=>c.type.endsWith(type) && c.data.m_Enabled!==0 && c.data.m_Enabled!==false)?.data;
const plain = text => String(text || '').replace(/<[^>]*>/g,'');

export function rectWithin(rect,parent) {
  const amin=rect.m_AnchorMin || {x:0,y:0},amax=rect.m_AnchorMax || amin;
  const pivot=rect.m_Pivot || {x:.5,y:.5},size=rect.m_SizeDelta || {x:0,y:0},pos=rect.m_AnchoredPosition || rect.m_LocalPosition || {x:0,y:0};
  const width=Math.max(0,num(rect._previewWidth,parent.width*(amax.x-amin.x)+num(size.x)));
  const height=Math.max(0,num(rect._previewHeight,parent.height*(amax.y-amin.y)+num(size.y)));
  return {width,height,x:parent.width*(amin.x+(amax.x-amin.x)*pivot.x)+num(pos.x)-width*pivot.x,
          y:parent.height-(parent.height*(amin.y+(amax.y-amin.y)*pivot.y)+num(pos.y)+height*(1-pivot.y))};
}

function layoutGroup(node) {
  const value=node.components.find(c=>/\.(Horizontal|Vertical|Grid)LayoutGroup$/.test(c.type) && c.data.m_Enabled!==0 && c.data.m_Enabled!==false);
  return value ? {kind:value.type.split('.').at(-1),data:value.data} : null;
}

function createScene(model,width,height,showHidden,showMissing,fontMetrics) {
  const nodes=new Map(model.nodes.map(n=>[n.id,n]));
  const root=nodes.get(model.root || model.roots[0]);
  const exclusions=new Set();
  if(model.name?.toLowerCase()==='mainhudpanel') {
    for(const [key,ref] of Object.entries(model.bindings || {})) {
      if(/(^|\.)(inventoryBtn|weekRaidBackpackBtn|bottomRightNode|attackButton|guideAttackNode|disabledFakeAttackButton|jumpBtn|sprintBtn|miniMap)$/.test(key) && ref.node) exclusions.add(ref.node);
    }
  }
  const byBinding=new Map();
  for(const [name,ref] of Object.entries(model.bindings || {})) if(ref.node && !byBinding.has(ref.node)) byBinding.set(ref.node,name);
  const preferredCache=new Map();
  const children=node=>(node.children || []).map(id=>nodes.get(id)).filter(Boolean);
  const participating=node=>children(node).filter(n=>n.active && !dataOf(n,'.LayoutElement')?.m_IgnoreLayout && !exclusions.has(n.id));
  function preferred(node,axis,seen=new Set()) {
    const key=node.id+axis;if(preferredCache.has(key)) return preferredCache.get(key);
    if(seen.has(node.id)) return 0;
    seen=new Set(seen).add(node.id);
    const element=dataOf(node,'.LayoutElement');
    const suffix=axis==='x'?'Width':'Height';
    if(element && num(element['m_Preferred'+suffix],-1)>=0) return num(element['m_Preferred'+suffix]);
    let result=Math.max(0,num(node.rect.m_SizeDelta?.[axis]));
    const group=layoutGroup(node);
    if(group && group.kind!=='GridLayoutGroup') {
      const d=group.data,p=d.m_Padding || {},along=(group.kind==='HorizontalLayoutGroup')===(axis==='x');
      const list=participating(node).map(n=>preferred(n,axis,seen));
      result=(along?list.reduce((a,b)=>a+b,0)+Math.max(0,list.length-1)*num(d.m_Spacing):Math.max(0,...list))+(axis==='x'?num(p.m_Left)+num(p.m_Right):num(p.m_Top)+num(p.m_Bottom));
    }
    const text=node.components.find(c=>'m_text' in c.data && c.data.m_Enabled!==0)?.data;
    if(text) {
      const size=num(text.m_fontSize,20),content=plain(text._resolvedText || text.m_text);
      if(axis==='y') result=Math.max(result,size*num(fontMetrics?.line_height,49)/num(fontMetrics?.point_size,42));
      else result=Math.max(result,Array.from(content).reduce((sum,c)=>sum+num(fontMetrics?.advances?.[String(c.codePointAt(0))],num(fontMetrics?.point_size,42)),0)*size/num(fontMetrics?.point_size,42));
    }
    result=Math.max(result,num(element?.['m_Min'+suffix]));
    preferredCache.set(key,result);return result;
  }
  function childOverrides(node,box) {
    const group=layoutGroup(node),overrides=new Map();
    if(!group) return overrides;
    const d=group.data,p=d.m_Padding || {},list=participating(node);
    const left=num(p.m_Left),top=num(p.m_Top),iw=Math.max(0,box.width-left-num(p.m_Right)),ih=Math.max(0,box.height-top-num(p.m_Bottom));
    if(group.kind==='GridLayoutGroup') {
      const cell=d.m_CellSize || {x:100,y:100},gap=d.m_Spacing || {x:0,y:0};
      const cols=d.m_Constraint===1 ? Math.max(1,num(d.m_ConstraintCount,1)) : d.m_Constraint===2 ? Math.max(1,Math.ceil(list.length/Math.max(1,num(d.m_ConstraintCount,1)))) : Math.max(1,Math.floor((iw+gap.x)/(cell.x+gap.x)));
      list.forEach((n,i)=>overrides.set(n.id,{x:left+(i%cols)*(cell.x+gap.x),y:top+Math.floor(i/cols)*(cell.y+gap.y),width:cell.x,height:cell.y}));
      return overrides;
    }
    const horizontal=group.kind==='HorizontalLayoutGroup',axis=horizontal?'x':'y',available=horizontal?iw:ih;
    if(d.m_ReverseArrangement)list.reverse();
    const sizes=list.map(n=>{const base=rectWithin(n.rect,box);return d[horizontal?'m_ChildControlWidth':'m_ChildControlHeight'] ? preferred(n,axis) : base[horizontal?'width':'height'];});
    const flexible=list.map(n=>Math.max(num(dataOf(n,'.LayoutElement')?.[horizontal?'m_FlexibleWidth':'m_FlexibleHeight']),d[horizontal?'m_ChildForceExpandWidth':'m_ChildForceExpandHeight']?1:0));
    const consumed=sizes.reduce((a,b)=>a+b,0)+num(d.m_Spacing)*Math.max(0,list.length-1),extra=Math.max(0,available-consumed),total=flexible.reduce((a,b)=>a+b,0);
    const align=num(d.m_ChildAlignment),mainAlignment=horizontal?(align%3)/2:Math.floor(align/3)/2;
    let at=(horizontal?left:top)+(total?0:extra*mainAlignment);
    list.forEach((n,i)=>{
      const base=rectWithin(n.rect,box),length=sizes[i]+(total?extra*flexible[i]/total:0);
      const controlCross=d[horizontal?'m_ChildControlHeight':'m_ChildControlWidth'],expandCross=d[horizontal?'m_ChildForceExpandHeight':'m_ChildForceExpandWidth'];
      const availableCross=horizontal?ih:iw,cross=controlCross ? (expandCross?availableCross:Math.min(availableCross,preferred(n,horizontal?'y':'x'))) : base[horizontal?'height':'width'];
      const crossAlign=horizontal?Math.floor(align/3)/2:(align%3)/2,crossAt=(horizontal?top:left)+(availableCross-cross)*crossAlign;
      overrides.set(n.id,horizontal?{x:at,y:crossAt,width:length,height:cross}:{x:crossAt,y:at,width:cross,height:length});
      at+=length+num(d.m_Spacing);
    });return overrides;
  }
  let count=0,missingImages=0,renderedImages=0,unsupportedImages=0;
  const scene=document.createElement('div');scene.className='native-scene';scene.style.width=width+'px';scene.style.height=height+'px';
  function render(node,parentBox,parentElement,override,isRoot=false,ancestry=new Set()) {
    if(!node || exclusions.has(node.id) || ancestry.has(node.id))return;
    if(!showHidden && !node.active && !isRoot)return;
    const localScale=node.rect.m_LocalScale || {x:1,y:1};
    if(!showHidden && !isRoot && (!localScale.x || !localScale.y))return;
    let box=isRoot?{x:0,y:0,width,height}:override || rectWithin(node.rect,parentBox);
    const fitter=dataOf(node,'.ContentSizeFitter');
    if(fitter && !override && !isRoot) {
      const rect={...node.rect,m_SizeDelta:{...node.rect.m_SizeDelta}};
      if(fitter.m_HorizontalFit===2)rect._previewWidth=preferred(node,'x');
      if(fitter.m_VerticalFit===2)rect._previewHeight=preferred(node,'y');
      box=rectWithin(rect,parentBox);
    }
    if(!Number.isFinite(box.width+box.height+box.x+box.y))return;
    const el=document.createElement('div');el.className='native-node';el.dataset.nativeId=node.id;el.title=node.name;
    Object.assign(el.style,{left:box.x+'px',top:box.y+'px',width:box.width+'px',height:box.height+'px'});
    if(!node.active)el.classList.add('initially-hidden');
    if(!isRoot) {
      const q=node.rect.m_LocalRotation || {x:0,y:0,z:0,w:1};
      const angle=node.rect._previewRotation?.z ?? Math.atan2(2*(q.w*q.z+q.x*q.y),1-2*(q.y*q.y+q.z*q.z))*180/Math.PI;
      el.style.transform=`rotate(${-angle}deg) scale(${showHidden&&localScale.x===0?1:localScale.x},${showHidden&&localScale.y===0?1:localScale.y})`;
      const pivot=node.rect.m_Pivot || {x:.5,y:.5};el.style.transformOrigin=`${pivot.x*100}% ${(1-pivot.y)*100}%`;
    }
    const group=dataOf(node,'CanvasGroup');if(group && !isRoot)el.style.opacity=showHidden?Math.max(.2,num(group.m_Alpha,1)):num(group.m_Alpha,1);
    if(dataOf(node,'.RectMask2D') || dataOf(node,'.Mask'))el.style.overflow='hidden';
    let button=false,interactable=true;
    for(const component of node.components) {
      const d=component.data;if(d.m_Enabled===0 || d.m_Enabled===false)continue;
      if('m_text' in d) {
        const content=plain(d._resolvedText || d.m_text);if(!content)continue;
        const span=document.createElement('span');span.className='native-text';span.textContent=content;
        const size=num(d.m_fontSize,20),color=d.m_fontColor || d.m_Color;
        const h=num(d.m_HorizontalAlignment),v=num(d.m_VerticalAlignment);
        Object.assign(span.style,{color:rgba(color),fontSize:size+'px',fontWeight:String(num(d.m_fontWeight,400)),
          lineHeight:String(num(fontMetrics?.line_height,49)/num(fontMetrics?.point_size,42)),
          justifyContent:(h&4)?'flex-end':(h&2)?'center':'flex-start',alignItems:(v&1024)?'flex-end':(v&512)?'center':'flex-start',
          textAlign:(h&4)?'right':(h&2)?'center':'left',whiteSpace:d.m_enableWordWrapping?'pre-wrap':'pre',
          letterSpacing:num(d.m_characterSpacing)+'px'});
        const margin=d.m_margin;if(margin)span.style.padding=`${num(margin.y)}px ${num(margin.z)}px ${num(margin.w)}px ${num(margin.x)}px`;
        el.append(span);
      } else if(/\.(UIImage|Image|UIRawImage|RawImage)$/.test(component.type)) {
        const pixels=renderSprite(model.media,component,box,node.rect.m_Pivot);
        if(pixels?.element) {
          el.prepend(pixels.element);renderedImages++;continue;
        }
        const graphic=document.createElement('div');graphic.className='native-graphic';
        const sprite=d.m_Sprite || d.m_Texture;
        if(sprite && String(sprite.m_PathID)!=='0') {
          if(pixels?.unsupported){unsupportedImages++;graphic.title=pixels.unsupported;}else missingImages++;
          graphic.classList.add('missing-pixels');
          graphic.style.backgroundColor=rgba(d.m_Color,.05);
          if(showMissing && box.width>18 && box.height>16)graphic.textContent=pixels?.unsupported?'绘制待适配':'缺贴图';
        } else graphic.style.backgroundColor=rgba(d.m_Color);
        el.prepend(graphic);
      }
      if(/\.(UIButton|Button)$/.test(component.type)) {
        button=true;
        interactable=d.m_Interactable!==0 && d.m_Interactable!==false;
      }
    }
    if(button) {
      el.setAttribute('role','button');el.tabIndex=interactable?0:-1;el.classList.add('native-button');
      el.setAttribute('aria-disabled',String(!interactable));
      el.dataset.binding=byBinding.get(node.id) || '';
    }
    parentElement.append(el);count++;
    const nextAncestry=new Set(ancestry).add(node.id),overrides=childOverrides(node,box);
    for(const child of children(node))render(child,box,el,overrides.get(child.id),false,nextAncestry);
    if(button) {
      const caption=Array.from(el.querySelectorAll('.native-text')).map(n=>n.textContent.trim()).filter(Boolean).join(' ');
      el.setAttribute('aria-label',caption || node.name || '未命名按钮');
    }
  }
  render(root,{width,height},scene,null,true);
  return {scene,count,missingImages,renderedImages,unsupportedImages};
}

export async function renderNativeLayout(host,catalog,panel='MainHud') {
  const available=catalog.coverage.panels.filter(p=>p.layout_available);
  const record=available.find(p=>p.name===panel) || available[0];
  if(!record) {host.innerHTML='<div class="loading">尚无可用的结构化预制体。</div>';return;}
  host.innerHTML=`<section class="native-page"><div class="native-toolbar"><label>原版布局 <select id="nativePanel">${available.map(p=>`<option value="${p.name}" ${p.name===record.name?'selected':''}>${labels[p.name] || esc(p.name)}</option>`).join('')}</select></label><label>预览画布 <select id="nativeSize"><option value="1920,1080">1920 × 1080</option><option value="2560,1440">2560 × 1440</option><option value="1280,720">1280 × 720</option></select></label><label><input id="nativeHidden" type="checkbox">显示初始隐藏项</label><label><input id="nativeMissing" type="checkbox">标记缺失贴图</label><button id="nativeInspect" class="outline-button">查看当前状态</button></div><p class="native-notice">控件层级、PC 状态与布局来自实际预制体，已提供的 PNG 按 Sprite 引用和颜色显示。共享图集、动态列表和原生动画仍待补齐，字体使用系统替代字形。</p><div id="nativeViewport" class="native-viewport"><div class="loading">正在读取原始控件布局…</div></div><div id="nativeStats" class="native-stats"></div></section>`;
  const mount=host.firstElementChild;
  const [model,fonts]=await Promise.all([fetch(record.layout).then(r=>{if(!r.ok)throw Error('布局文件读取失败');return r.json();}),fetch('data/fonts.json').then(r=>r.ok?r.json():[])]);
  if(host.firstElementChild!==mount)return;
  const viewport=host.querySelector('#nativeViewport'),font=fonts.find(f=>f.name.includes('3500')) || fonts[0];
  const unknownTypes=Object.keys(model.unknown_script_references || {}).length;
  let last;
  function draw() {
    if(host.firstElementChild!==mount)return;
    const [width,height]=host.querySelector('#nativeSize').value.split(',').map(Number);
    last=createScene(model,width,height,host.querySelector('#nativeHidden').checked,host.querySelector('#nativeMissing').checked,font);
    const scale=Math.min(1,(viewport.clientWidth-20)/width,(viewport.clientHeight-20)/height);
    const frame=document.createElement('div');frame.className='native-frame';frame.style.width=width*scale+'px';frame.style.height=height*scale+'px';
    last.scene.style.transform=`scale(${scale})`;frame.append(last.scene);viewport.replaceChildren(frame);
    host.querySelector('#nativeStats').textContent=`${labels[record.name]} · 控件 ${last.count}/${model.nodes.length} · 图片控件有图 ${last.renderedImages} / 待补 ${last.missingImages}${last.unsupportedImages?` / 绘制待适配 ${last.unsupportedImages}`:''} · PC 状态 ${model.pc_states.applied.length}${unknownTypes?` · 脚本类型待识别 ${unknownTypes}`:''}`;
  }
  host.querySelector('#nativePanel').onchange=event=>{location.hash=`native/${event.target.value}`;};
  for(const id of ['nativeSize','nativeHidden','nativeMissing'])host.querySelector('#'+id).onchange=draw;
  host.querySelector('#nativeInspect').onclick=()=>{
    const event=new CustomEvent('native-layout-info',{detail:{name:record.name,roots:model.roots.length,controls:model.nodes.length,pc:model.pc_states.applied.length,gaps:model.pc_states.unsupported.length,pixels:last.missingImages,rendered:last.renderedImages,unsupported:last.unsupportedImages,unknownTypes}});
    document.dispatchEvent(event);
  };
  viewport.onclick=event=>{
    const button=event.target.closest('.native-button');if(!button || button.getAttribute('aria-disabled')==='true')return;
    const binding=button.dataset.binding;
    const routes={'topRightBtns.characterBtn':'CharInfo','topLeftBtns.techTreeBtn':'FacTechTree'};
    if(record.name==='MainHud' && routes[binding])location.hash=`native/${routes[binding]}`;
    else document.dispatchEvent(new CustomEvent('native-control-preview',{detail:{name:button.getAttribute('aria-label'),binding}}));
  };
  viewport.onkeydown=event=>{const button=event.target.closest('.native-button');if(button && ['Enter',' '].includes(event.key)){event.preventDefault();button.click();}};
  const observer=new ResizeObserver(draw);observer.observe(viewport);
  const cleanup=()=>{observer.disconnect();window.removeEventListener('hashchange',cleanup);};window.addEventListener('hashchange',cleanup);
  draw();
}
