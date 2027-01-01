// Runs before the embedded assets. Keep recovery controls usable independently
// of WebGL, of the network and of the rest of the player.
(function(){
  let saved;
  try{saved=localStorage.getItem('paperlight.language')}catch{}
  const locale=navigator.language||'';
  const lang=['en','zh-Hans','zh-Hant'].includes(saved)?saved:
    /^zh(?:-|$)/i.test(locale)?(!/^zh-Hans(?:-|$)/i.test(locale)&&/-(Hant|TW|HK|MO)(-|$)/i.test(locale)?'zh-Hant':'zh-Hans'):'en';
  document.documentElement.lang=lang;
  const panel=document.getElementById('loading');
  if(lang==='en'||!panel)return;
  const rows=`
Opening the PhantaBear Gallery|正在打开 PhantaBear 画廊|正在打開 PhantaBear 畫廊
Gallery stages|画廊加载进度|畫廊載入進度
Downloading the gallery|正在下载画廊|正在下載畫廊
Preparing the gallery|正在布置画廊|正在佈置畫廊
Tap or click the floor to walk. Select a picture to see it up close.|点地面就能行走，点画作可近距离欣赏。|點地面就能行走，點畫作可近距離欣賞。
Loading paintings|正在加载画作|正在載入畫作
Loading voices|正在加载语音|正在載入語音
Loading piano music|正在加载钢琴曲|正在載入鋼琴曲
Loading PhantaBear prints|正在加载 PhantaBear 作品|正在載入 PhantaBear 作品
Starting the player|正在启动游戏|正在啟動遊戲
Checking the collection|正在核对馆藏|正在核對館藏
Starting 3D graphics|正在启动 3D 画面|正在啟動 3D 畫面
Building the gallery|正在搭建画廊|正在搭建畫廊
Hanging the prints|正在布展
Opening the doors|正在开门|正在開門
The 3D gallery is a large download. For a quicker visit, browse the photos.|3D 画廊文件较大。想快点欣赏作品，可以先浏览图片。|3D 畫廊檔案較大。想快點欣賞作品，可以先瀏覽圖片。
Browse photos|浏览图片|瀏覽圖片
Retry|重试|重試
Backup site|备用站点|備用站點
Main site|主站
Still loading? Try the photo view or open the other site.|还在加载？可以先浏览图片或切换站点。|還在載入？可以先瀏覽圖片或切換站點。
3D graphics unavailable|无法显示 3D 画面|無法顯示 3D 畫面
Gallery could not open|无法打开画廊|無法打開畫廊
This browser could not start WebGL 2. Browse the photos here or try a different browser.|此浏览器无法启动 WebGL 2。请浏览图片或换用其他浏览器。|此瀏覽器無法啟動 WebGL 2。請瀏覽圖片或換用其他瀏覽器。
Check your connection and retry, or browse the photos without 3D.|请检查网络后重试，或直接浏览图片。|請檢查網路後重試，或直接瀏覽圖片。
`.trim().split('\n');
  const lookup=new Map(rows.map(line=>{
    const [key,hans,hant]=line.split('|');
    return [key.toLowerCase(),lang==='zh-Hant'&&hant||hans];
  }));
  function render(){
    for(const node of panel.querySelectorAll('small,p,a,button')){
      const value=lookup.get(node.textContent.toLowerCase());
      if(value&&value!==node.textContent)node.textContent=value;
    }
  }
  panel.querySelector('.bar')?.setAttribute('aria-label',lookup.get('gallery stages'));
  new MutationObserver(render).observe(panel,{childList:true,subtree:true});
  render();
})();
