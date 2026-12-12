(() => {
  let engine;
  let camera;

  function loadEngine() {
    if (!engine) engine = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'atlas/vendor/globe.gl.min.js';
      script.onload = resolve;
      script.onerror = () => { engine = null; reject(new Error('engine')); };
      document.head.append(script);
    });
    return engine;
  }
  let geography;
  async function borders() {
    if (!geography) geography = fetch('atlas/borders.json').then(r => {
      if (!r.ok) throw new Error('map');
      return r.json();
    }).then(data => data.features).catch(error => { geography = null; throw error; });
    return geography;
  }
  class TravelAtlas extends HTMLElement {
    connectedCallback() {
      if (this.closest('[inert],[aria-hidden="true"]')) return;
      this.rows = [];
      this.savedCamera = camera;
      this.attachShadow({mode:'open'});
      this.shadowRoot.innerHTML = '<link rel="stylesheet" href="atlas/style.css"><header><h1>旅迹星球</h1><button id="settings">设置</button></header><section class="world"><div id="map"></div><div class="caption">我的足迹</div><button id="explore">全屏探索</button><div id="stats"></div></section><p id="status" role="status">正在准备地球…</p><nav><button id="add">＋ 添加旅行照片</button><button id="timeline">时间轴</button></nav><h2>最近的旅程</h2><div id="album"></div><dialog></dialog>';
      this.el = id => this.shadowRoot.getElementById(id);
      this.el('explore').onclick = () => this.shadowRoot.querySelector('.world').classList.toggle('expanded');
      this.visibility = () => { if (this.globe) document.hidden ? this.globe.pauseAnimation() : this.globe.resumeAnimation(); };
      document.addEventListener('visibilitychange',this.visibility);
      this.startMap();
      this.update();
      this.setupActions?.();
    }
    async startMap() {
      try {
        const [, features] = await Promise.all([loadEngine(), borders()]);
        if (!this.isConnected || this.quality === 'Static') return;
        const host = this.el('map');
        const globe = this.globe = new Globe(host,{animateIn:false,rendererConfig:{alpha:true,antialias:true}});
        globe.width(host.clientWidth).height(host.clientHeight).backgroundColor('#102b29')
          .globeMaterial(Object.assign(globe.globeMaterial(),{shininess:14})).atmosphereColor('#82ae9c').atmosphereAltitude(.095)
          .polygonsData(features).polygonAltitude(.002).polygonSideColor(()=>'#254137')
          .polygonStrokeColor(()=>'#456457').polygonLabel(()=>'').pointsMerge(false)
          .pointColor(()=>'#ebcc8e').pointAltitude(.012).pointRadius(.45)
          .ringColor(()=>t=>'rgba(231,201,144,'+(1-t)+')').ringMaxRadius(4).ringsData([]);
        globe.globeMaterial().color.set('#132f2c');
        globe.controls().autoRotate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
        globe.controls().autoRotateSpeed = .38;
        globe.controls().enableDamping = true;
        globe.controls().addEventListener('start',()=>{ globe.controls().autoRotate=false; });
        globe.pointOfView(this.savedCamera || {lat:25,lng:55,altitude:2.3});
        this.features = features;
        this.resize = new ResizeObserver(()=>globe.width(host.clientWidth).height(host.clientHeight));
        this.resize.observe(host);
        globe.renderer().domElement.addEventListener('webglcontextlost',()=>this.fallback());
        this.el('status').textContent = '';
        this.update();
        this.bindMap?.();
        this.visibility();
      } catch { if (this.isConnected) this.fallback(); }
    }
    fallback() { this.el('status').textContent='三维地球不可用，仍可查看和管理足迹。'; this.disposeMap(); }
    disposeMap() { this.resize?.disconnect(); if(this.globe){ const g=this.globe; this.globe=null; camera = g.pointOfView(); g.pauseAnimation(); g._destructor(); } }
    disconnectedCallback() { document.removeEventListener('visibilitychange',this.visibility); this.disposeMap(); }
    update() {
      const located=this.rows.filter(r=>Number.isFinite(r.latitude));
      const regions=new Set(located.map(r=>r.regionId).filter(Boolean));
      const places=new Map(located.map(r=>[r.placeId,r]));
      this.el('stats').textContent=regions.size+' 个地区　'+places.size+' 个地点　'+this.rows.length+' 张照片';
      if(this.globe) this.globe.polygonCapColor(f=>regions.has(String(f.id))?'#c5a775':'#254b40')
        .pointsData([...places.values()].map(r=>({lat:r.latitude,lng:r.longitude,row:r})));
      this.el('album').textContent=this.rows.length?'':'世界，等待你点亮。';
      this.drawAlbum?.();
    }
  }
  customElements.define('travel-atlas',TravelAtlas);
})();