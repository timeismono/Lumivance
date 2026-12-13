(() => {
  const atlas = customElements.get('travel-atlas').prototype;
  const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const image = (r,size='thumb') => '/atlas-media/'+encodeURIComponent(r.mediaId)+'/'+size;
  const media = r => '<img loading="lazy" alt="" src="'+image(r)+'">';
  const button = (label,fn) => { const b=document.createElement('button'); b.textContent=label; b.onclick=fn; return b; };
  let cityIndex, geo;
  function fetchJson(path){return fetch('atlas/'+path).then(r=>{if(!r.ok)throw Error('data');return r.json()});}
  function loadScript(src){return new Promise((resolve,reject)=>{let s=document.createElement('script');s.src='atlas/vendor/'+src;s.onload=resolve;s.onerror=reject;document.head.append(s)});}
  function geography(){
    if(!geo)geo=Promise.all([fetchJson('borders.json'),loadScript('d3-array.min.js').then(()=>loadScript('d3-geo.min.js'))])
      .then(([data])=>data.features).catch(e=>{geo=null;throw e});
    return geo;
  }
  function regionAt(features,lat,lng){return features.find(f=>d3.geoContains(f,[lng,lat]));}
  atlas.refresh=async function(){
    const res=await atlasRequest('list');
    if(!this.isConnected)return;
    if(!res?.ok){this.notice('无法读取当前空间的足迹。');return;}
    this.rows=res.rows; this.drafts=res.drafts; this.pinned=res.pinned; this.emptyNote=res.emptyNote||'';
    this.applyQuality(res.quality);
    this.update();
    if(this.emptyNote && !this.rows.length)this.notice(this.emptyNote);
  };
  atlas.notice=function(msg){this.el('status').textContent=msg;};
  atlas.sheet=function(title,body=''){
    const d=this.shadowRoot.querySelector('dialog');
    d.innerHTML='<header><h2>'+esc(title)+'</h2><button aria-label="关闭">×</button></header>'+body;
    d.querySelector('button').onclick=()=>d.close();
    if(!d.open)d.showModal();
    return d;
  };
  atlas.setupActions=function(){
    this.el('add').onclick=()=>{
      const d=this.sheet('添加旅行照片','<p>仅在本机读取所选照片的拍摄位置。确认后才会点亮地区。</p>');
      d.append(button('选择照片',async()=>{
        d.close();this.notice('等待系统选图并解析照片…');
        const r=await atlasRequest('pick');if(!r.ok)this.notice(r.message||'未获得照片访问权限，请重试。');
      }));
      d.append(button('从文件选择原图',async()=>{
        d.close();this.notice('等待读取所选原图…');
        const r=await atlasRequest('pickFile');if(!r.ok)this.notice(r.message||'未获得文件访问权限。');
      }));
    };
    this.el('settings').onclick=()=>this.settings();
    this.el('timeline').onclick=()=>this.collection('旅行时间轴',[...this.rows].sort((a,b)=>(b.capturedAt||'').localeCompare(a.capturedAt||'')));
    this.refresh();
  };
  atlas.afterPick=async function(evt){
    await this.refresh();if(!this.isConnected)return;
    this.notice(evt.cancelled?'已取消选择':'已解析。重复 '+evt.duplicates+' 张，失败 '+evt.failed+' 张。');
    if(!evt.cancelled && this.drafts?.length)this.edit(this.drafts[0]);
  };
  atlas.applyQuality=function(q){
    const last=this.quality;this.quality=q;
    if(q==='Static'){this.disposeMap();this.notice('静态模式 · 足迹列表');return;}
    if(last==='Static'&&!this.globe)this.startMap();
    if(this.globe){
      const ratio={Ultra:2,High:1.5,Balanced:1.25,Eco:1}[q]||1;
      this.globe.renderer().setPixelRatio(Math.min(devicePixelRatio,ratio));
      this.globe.showAtmosphere(q!=='Eco');
    }
  };
  atlas.handleBack=function(){
    const dialog=this.shadowRoot.querySelector('dialog');
    if(dialog.open){dialog.close();return true;}
    if(this.picking){this.picking=null;this.notice('已取消选点');return true;}
    const world=this.shadowRoot.querySelector('.expanded');
    if(world){world.classList.remove('expanded');return true;}
    return false;
  };
  atlas.memoryAction=function(d,r){
    d.append(button('关联到 Memory',()=>{
      const sheet=this.sheet('保存到 Memory','<p>仅写入这条足迹的标题。可在记忆中心查看和撤销。</p><p>'+esc(r.title)+'</p>');
      sheet.append(button('确认关联',async()=>{
        const result=await atlasRequest('memory',{id:r.footprintId});
        if(result.ok){sheet.close();this.notice('标题已关联到 Memory。');}
        else this.notice(result.code==='memory_disabled'?'请先在记忆中心启用长期记忆。':'关联失败。');
      }));
    }));
  };
  atlas.settings=function(){
    const d=this.sheet('星球设置','<label>渲染质量<select>'+['Ultra','High','Balanced','Eco','Static'].map(q=>'<option '+(q===this.quality?'selected':'')+'>'+q+'</option>').join('')+'</select></label><p>照片和坐标保存在当前设备的私人空间。当前没有已接入的视觉定位模型，可手动选点。</p>');
    d.querySelector('select').onchange=async e=>{const q=e.target.value;if((await atlasRequest('quality',{value:q})).ok)this.applyQuality(q);};
    d.append(button(this.pinned?'取消固定到 Today':'固定到 Today',async()=>{if((await atlasRequest('pin',{value:!this.pinned})).ok){this.pinned=!this.pinned;window.dispatchEvent(new Event('atlas-pin'));d.close();}}));
  };
  atlas.bindMap=function(){
    const g=this.globe;this.applyQuality(this.quality||'Balanced');
    const pick=pos=>{if(!this.picking)return false;const cb=this.picking;this.picking=null;cb(pos);return true;};
    g.onGlobeClick(pos=>pick(pos)).onPolygonClick((f,e,pos)=>{if(!pick(pos))this.collection(f.properties.name,this.rows.filter(r=>r.regionId===String(f.id)));})
      .onPointClick(p=>{if(!pick(p))this.collection(p.row.placeId,this.rows.filter(r=>r.placeId===p.row.placeId));});
  };
  atlas.flight=function(r){
    if(!this.globe || !Number.isFinite(r.latitude))return 0;
    const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:650;
    const start=this.globe.pointOfView().lng;
    const lng=start+((r.longitude-start+540)%360-180);
    this.globe.controls().autoRotate=false;
    this.globe.pointOfView({lat:r.latitude,lng,altitude:1.35},duration);
    this.globe.ringsData(this.quality==='Eco'||!duration?[]:[{lat:r.latitude,lng:r.longitude}]);
    const target=this.globe;setTimeout(()=>{if(this.globe===target)target.ringsData([])},2400);
    return duration;
  };
  atlas.recordButton=function(r,fn){
    const b=button('',fn);b.className='record';b.innerHTML=media(r)+'<span><b>'+esc(r.title)+'</b><br><small>'+esc(r.capturedAt||'日期未记录')+' · '+esc(r.placeId||'待定位')+'</small></span>';return b;
  };
  atlas.drawAlbum=function(){
    const host=this.el('album');host.replaceChildren();
    for(const r of this.drafts||[])host.append(this.recordButton({...r,title:'继续确认照片'},()=>this.edit(r)));
    if(!this.rows.length)host.append(document.createTextNode('世界，等待你点亮。'));
    for(const r of this.rows)host.append(this.recordButton(r,()=>{
      const prior=this.globe?.pointOfView();const delay=this.flight(r);
      setTimeout(()=>{if(!this.isConnected)return;this.detail(r);
        if(prior)this.shadowRoot.querySelector('dialog').addEventListener('close',()=>this.globe?.pointOfView(prior,300),{once:true});},delay);
    }));
  };
  atlas.collection=function(title,rows){
    const d=this.sheet(title);if(!rows.length)d.append('这里还没有照片。');
    for(const r of rows)d.append(this.recordButton(r,()=>this.detail(r)));
  };
  atlas.detail=function(r){
    const d=this.sheet(r.title,'<img class="preview" src="'+image(r,'full')+'" alt="旅行照片"><p>'+esc(r.placeId||'待定位')+' · '+esc(r.capturedAt||'日期未记录')+'</p>');
    d.append(button('编辑',()=>this.edit(r)),button('地点相册',()=>this.collection(r.placeId||'待定位',this.rows.filter(a=>a.placeId===r.placeId))),button('删除',()=>this.remove(r)));
    this.memoryAction?.(d,r);
  };
  atlas.remove=function(r){
    const d=this.sheet('删除这条足迹？','<p>原始系统照片会保留。</p>');
    d.append(button('确认删除',async()=>{if((await atlasRequest('delete',{id:r.footprintId})).ok){d.close();await this.refresh();}else this.notice('删除失败，请重试。');}));
  };
  atlas.edit=async function(r,override={}){
    const val={...r,...override};
    const d=this.sheet('确认旅行位置','<img class="preview" src="'+image(r)+'" alt="待确认照片"><p id="source"></p><label>标题<input id="title" maxlength="120"></label><label>拍摄日期<input id="date" type="date"></label><label>搜索城市（英文或当地名称）<input id="search" type="search"></label><div id="matches"></div><label>地点名称<input id="place" maxlength="96"></label><label>纬度<input id="lat" type="number" step="any" min="-90" max="90"></label><label>经度<input id="lng" type="number" step="any" min="-180" max="180"></label><p id="region"></p>');
    const field=id=>d.querySelector('#'+id);
    field('title').value=val.title;field('date').value=val.capturedAt||'';field('place').value=val.placeId||'';
    field('lat').value=val.latitude??'';field('lng').value=val.longitude??'';
    field('source').textContent=val.latitude==null?'无 GPS，可手动定位或保留待定位。':val.locationSource==='exif'?'定位来源 · 照片 EXIF GPS':'定位来源 · 手动标记';
    let features;
    const lookup=()=>{const lat=field('lat').valueAsNumber,lng=field('lng').valueAsNumber;
      const region=features&&Number.isFinite(lat)&&Number.isFinite(lng)?regionAt(features,lat,lng):null;
      field('region').textContent=region?'匹配地区 · '+region.properties.name:'未匹配地区';return region;};
    field('lat').oninput=field('lng').oninput=lookup;
    field('search').oninput=async e=>{
      const q=e.target.value.trim().toLowerCase(),box=field('matches');box.replaceChildren();if(q.length<2)return;
      try{cityIndex ||= await fetchJson('cities.json');if(!d.open||field('search')?.value.trim().toLowerCase()!==q)return;
        cityIndex.filter(c=>c[0].toLowerCase().startsWith(q)).slice(0,8).forEach(c=>box.append(button(c[0]+' · '+c[1],()=>{field('place').value=c[0];field('lat').value=c[2];field('lng').value=c[3];box.replaceChildren();lookup();})));
      }catch{this.notice('城市索引不可用，可输入坐标。');}
    };
    if(this.globe)d.append(button('在地球上选点',()=>{const draft={title:field('title').value,capturedAt:field('date').value,placeId:field('place').value};
      d.close();this.notice('请点选地球上的位置。');this.picking=p=>this.edit(r,{...draft,latitude:p.lat,longitude:p.lng,locationSource:'manual'});}));
    const submit=button('确认保存',async()=>{
      const lat=field('lat'),lng=field('lng');
      if(!lat.checkValidity()||!lng.checkValidity()||Boolean(lat.value)!==Boolean(lng.value)){field('region').textContent='请填写有效经纬度，或同时留空。';return;}
      const region=lookup(), located=lat.value!=='';
      const data={id:r.footprintId,title:field('title').value,capturedAt:field('date').value,latitude:located?lat.valueAsNumber:null,longitude:located?lng.valueAsNumber:null,placeId:field('place').value,regionId:region?.id==null?'':String(region.id)};
      submit.disabled=true;
      if((await atlasRequest('save',data)).ok){d.close();await this.refresh();this.flight(data);this.notice(located?'已保存旅行足迹。':'已保存至待定位。');}
      else{submit.disabled=false;field('region').textContent='保存失败。照片仍可重新确认。';}
    });
    submit.disabled=true;d.append(submit,button('删除这张记录',()=>this.remove(r)));
    try{features=await geography();if(d.contains(submit))lookup();}catch{this.notice('地图数据不可用，将保留坐标。');}
    submit.disabled=false;
  };
})();