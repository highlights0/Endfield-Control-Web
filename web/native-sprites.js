const ns='http://www.w3.org/2000/svg';
let sequence=0;
const number=(v,fallback=0)=>Number.isFinite(Number(v))?Number(v):fallback;
function svgElement(tag,attributes={}) {
  const node=document.createElementNS(ns,tag);
  for(const [key,value] of Object.entries(attributes))node.setAttribute(key,String(value));
  return node;
}

export function spritePieces(sprite,texture,data,width,height,pivot={x:.5,y:.5}) {
  if(width<=0 || height<=0)return {pieces:[]};
  if(sprite.alpha_texture)return {unsupported:'独立 alpha 贴图尚未接入'};
  if(sprite.packing&1)return {unsupported:'打包旋转或紧密网格尚未接入'};
  const rect=sprite.rect || {x:0,y:0,width:texture.width,height:texture.height};
  const source={x:rect.x,y:texture.height-rect.y-rect.height,width:rect.width,height:rect.height};
  if(source.width<=0 || source.height<=0)return {unsupported:'Sprite 矩形无效'};
  const type=number(data.m_Type),ppu=number(sprite.pixels_per_unit,100)/100*number(data.m_PixelsPerUnitMultiplier,1);
  const piece=(sx,sy,sw,sh,x,y,w,h)=>({sx,sy,sw,sh,x,y,width:w,height:h});
  let x=0,y=0,w=width,h=height;
  if(type===0 && data.m_PreserveAspect) {
    const ratio=source.width/source.height;
    if(width/height>ratio){w=height*ratio;x=(width-w)*pivot.x;}
    else {h=width/ratio;y=(height-h)*(1-pivot.y);}
  }
  if(type===1) {
    const b=sprite.border || {},left=number(b.x),right=number(b.z),top=number(b.w),bottom=number(b.y);
    if(left+right>source.width || top+bottom>source.height || ppu<=0)return {unsupported:'九宫格边界无效'};
    const kx=Math.min(1,width*ppu/(left+right || 1)),ky=Math.min(1,height*ppu/(top+bottom || 1));
    const sx=[source.x,source.x+left,source.x+source.width-right,source.x+source.width];
    const sy=[source.y,source.y+top,source.y+source.height-bottom,source.y+source.height];
    const tx=[0,left/ppu*kx,width-right/ppu*kx,width],ty=[0,top/ppu*ky,height-bottom/ppu*ky,height];
    const pieces=[];
    for(let row=0;row<3;row++)for(let col=0;col<3;col++) {
      if(row===1 && col===1 && (data.m_FillCenter===false || data.m_FillCenter===0))continue;
      if(sx[col+1]>sx[col] && sy[row+1]>sy[row] && tx[col+1]>tx[col] && ty[row+1]>ty[row])
        pieces.push(piece(sx[col],sy[row],sx[col+1]-sx[col],sy[row+1]-sy[row],tx[col],ty[row],tx[col+1]-tx[col],ty[row+1]-ty[row]));
    }
    return {pieces};
  }
  if(type===2) {
    if(Object.values(sprite.border || {}).some(v=>v>0))return {unsupported:'带边框平铺尚未接入'};
    if(ppu<=0)return {unsupported:'平铺像素比例无效'};
    return {tile:piece(source.x,source.y,source.width,source.height,0,0,source.width/ppu,source.height/ppu)};
  }
  let clip;
  if(type===3 && number(data.m_FillAmount,1)<1) {
    const amount=Math.max(0,number(data.m_FillAmount)),method=number(data.m_FillMethod);
    if(method>1)return {unsupported:'部分径向填充尚未接入'};
    clip=method===0?{x:data.m_FillOrigin?width*(1-amount):0,y:0,width:width*amount,height}:
      {x:0,y:data.m_FillOrigin?0:height*(1-amount),width,height:height*amount};
  }
  return {pieces:[piece(source.x,source.y,source.width,source.height,x,y,w,h)],clip};
}

export function renderSprite(media,component,box,pivot) {
  const data=component.data,ref=data.m_Sprite || data.m_Texture;
  if(!ref || String(ref.m_PathID)==='0')return null;
  const file=component.id.split(':')[0];
  const id=number(ref.m_FileID)?`external:${file}:${ref.m_FileID}:${ref.m_PathID}`:`${file}:${ref.m_PathID}`;
  let sprite=media?.sprites?.[id];
  const texture=media?.textures?.[sprite?.texture || id];
  if(!texture?.url)return {missing:true};
  if(!sprite) {
    const uv=data.m_UVRect || {x:0,y:0,width:1,height:1};
    sprite={rect:{x:uv.x*texture.width,y:uv.y*texture.height,width:uv.width*texture.width,height:uv.height*texture.height},pixels_per_unit:100};
  }
  const geometry=spritePieces(sprite,texture,data,box.width,box.height,pivot);
  if(geometry.unsupported)return {unsupported:geometry.unsupported};
  const uid='sprite-'+(++sequence),root=svgElement('svg',{width:'100%',height:'100%',viewBox:`0 0 ${box.width} ${box.height}`,'aria-hidden':'true'});
  root.classList.add('native-graphic','native-sprite');root.dataset.textureUrl=texture.url;
  const defs=svgElement('defs'),filter=svgElement('filter',{id:uid,'color-interpolation-filters':'sRGB',x:0,y:0,width:'100%',height:'100%'});
  const color=data.m_Color || {r:1,g:1,b:1,a:1};
  filter.append(svgElement('feColorMatrix',{type:'matrix',values:`${number(color.r,1)} 0 0 0 0 0 ${number(color.g,1)} 0 0 0 0 0 ${number(color.b,1)} 0 0 0 0 0 ${number(color.a,1)} 0`}));
  defs.append(filter);root.append(defs);
  const layer=svgElement('g',{filter:`url(#${uid})`});root.append(layer);
  function patch(p) {
    const view=svgElement('svg',{x:p.x,y:p.y,width:p.width,height:p.height,viewBox:`${p.sx} ${p.sy} ${p.sw} ${p.sh}`,preserveAspectRatio:'none',overflow:'hidden'});
    view.append(svgElement('image',{href:texture.url,width:texture.width,height:texture.height,preserveAspectRatio:'none'}));
    return view;
  }
  if(geometry.tile) {
    const p=geometry.tile,pattern=svgElement('pattern',{id:uid+'-tile',patternUnits:'userSpaceOnUse',width:p.width,height:p.height});
    pattern.append(patch(p));defs.append(pattern);
    layer.append(svgElement('rect',{width:box.width,height:box.height,fill:`url(#${uid}-tile)`}));
  } else for(const p of geometry.pieces)layer.append(patch(p));
  if(geometry.clip) {
    const clip=svgElement('clipPath',{id:uid+'-clip'});clip.append(svgElement('rect',geometry.clip));defs.append(clip);layer.setAttribute('clip-path',`url(#${uid}-clip)`);
  }
  return {element:root};
}
