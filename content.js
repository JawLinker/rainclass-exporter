(() => {
  if (window.__rainclassExporter) return window.__rainclassExporter.info();
  const state={root:null,rootPath:null,items:[],running:false,stop:false,overlay:null,status:null};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const norm=s=>(s||'').replace(/\s+/g,' ').trim();
  function visible(el){const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none';}
  function next(){
    return [...document.querySelectorAll('button,[role="button"],a,div,span')]
      .filter(e=>e.children.length===0&&norm(e.textContent)==='下一题'&&visible(e))
      .map(e=>e.closest('button,[role="button"],a')||e).find(e=>!e.disabled&&!e.matches('[aria-disabled="true"]'));
  }
  function info(){return {ready:true,hasNext:!!next(),preview:norm(document.body?.innerText).slice(0,42)};}
  function pathOf(el){const parts=[];while(el&&el!==document.body){const p=el.parentElement;if(!p)return null;parts.unshift([...p.children].indexOf(el));el=p;}return parts;}
  function resolveRoot(){
    if(state.root?.isConnected)return state.root;
    let el=document.body;
    for(const n of state.rootPath||[])el=el?.children[n];
    if(el&&el!==document.body){state.root=el;return el;}
    throw Error('题目区域已被页面重建，无法定位；请重新选择。');
  }
  function badge(msg){
    if(!state.status){const e=document.createElement('div');e.style.cssText='position:fixed;z-index:2147483647;right:16px;top:16px;background:#142c46;color:white;padding:12px 16px;border-radius:8px;max-width:390px;font:14px/1.5 sans-serif;box-shadow:0 4px 20px #0005';document.body.append(e);state.status=e;}
    state.status.textContent='题目打印助手：'+msg;
  }
  function choose(){
    badge('鼠标悬停查看蓝框，点击完整题目区域；按 Shift 选择上一级。');
    const overlay=document.createElement('div');overlay.style.cssText='position:fixed;z-index:2147483646;border:3px solid #148af4;background:#148af41c;pointer-events:none';document.body.append(overlay);state.overlay=overlay;
    let target;
    const move=e=>{
      if(e.target===state.status)return;
      target=e.shiftKey?e.target.parentElement:e.target;
      const r=target.getBoundingClientRect();overlay.style.cssText+=`;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
    };
    const click=e=>{
      if(!target||e.target===state.status)return;
      e.preventDefault();e.stopImmediatePropagation();document.removeEventListener('mousemove',move,true);document.removeEventListener('click',click,true);
      overlay.remove();state.root=target;state.rootPath=pathOf(target);state.items=[];
      badge('已选择：'+norm(target.innerText).slice(0,60)+'。重新打开助手，点击“开始逐题读取”。');
    };
    document.addEventListener('mousemove',move,true);document.addEventListener('click',click,true);
  }
  function htmlSnapshot(root){
    const clone=root.cloneNode(true);const origin=[root,...root.querySelectorAll('*')],dest=[clone,...clone.querySelectorAll('*')];
    const props=['display','font-family','font-size','font-weight','line-height','color','background-color','text-align','white-space','border','border-radius','padding','margin','width','max-width','vertical-align'];
    for(let i=0;i<dest.length;i++){
      const a=origin[i],b=dest[i];if(!a||!b)continue;
      if(['SCRIPT','STYLE','BUTTON','INPUT','TEXTAREA','IFRAME','NOSCRIPT'].includes(b.tagName)||norm(b.textContent)==='下一题') {b.remove();continue;}
      for(const attr of [...b.attributes])if(/^on/i.test(attr.name))b.removeAttribute(attr.name);
      const st=getComputedStyle(a);b.setAttribute('style',props.map(k=>`${k}:${st.getPropertyValue(k)}`).join(';'));
      if(b.tagName==='IMG')b.src=a.currentSrc||a.src;
      if(b.tagName==='A')b.removeAttribute('href');
    }
    return clone.outerHTML;
  }
  function signature(root){
    const text=norm(root.innerText).replace(/下一题\s*$/,'');
    const images=[...root.querySelectorAll('img')].map(i=>i.currentSrc||i.src);
    return {text,images,signature:JSON.stringify([text,images])};
  }
  function save(){
    if(!state.items.length){badge('没有有效题目可导出。');return;}
    const title=norm(document.title)||'雨课堂题目';
    const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const body=state.items.map((x,i)=>`<section><h2>第 ${i+1} 题</h2>${x.html}</section>`).join('\n');
    const doc=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>${esc(title)} 题目</title><style>@page{size:A4;margin:17mm}body{font:14px/1.6 Arial,'Microsoft YaHei',sans-serif;color:#222}section{break-inside:avoid;border-bottom:1px solid #ccc;padding:12px 0}h2{font-size:17px}img{max-width:100%!important;height:auto!important}button{display:none}</style><h1>${esc(title)}（${state.items.length} 题）</h1>${body}</html>`;
    const blob=new Blob([doc],{type:'text/html;charset=utf-8'}),url=URL.createObjectURL(blob);
    const a=document.createElement('a');a.href=url;a.download='雨课堂题目打印版.html';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    badge(`已导出 ${state.items.length} 题。打开下载的 HTML，按 Ctrl+P 打印。`);
  }
  async function run(){
    if(state.running)return badge('正在读取。');
    if(!state.root)return badge('请先重新选择题目区域。');
    state.running=true;state.stop=false;state.items=[];const seen=new Set();
    try{
      for(let i=0;i<300&&!state.stop;i++){
        const root=resolveRoot(),before=signature(root);
        if(before.text.length<8&&!before.images.length)throw Error('题目区域为空；检查选择区域。');
        if(seen.has(before.signature))throw Error('题目重复；翻页可能失败。');
        seen.add(before.signature);
        state.items.push({text:before.text,html:htmlSnapshot(root)});
        badge(`已读取 ${state.items.length} 题，准备下一题…`);
        const button=next();if(!button){badge('没有可用的“下一题”按钮；导出已读取内容。');break;}
        button.scrollIntoView({block:'center'});button.click();
        let changed=false;
        for(let j=0;j<40&&!state.stop;j++){
          await sleep(250);
          const after=signature(resolveRoot());
          if(after.signature!==before.signature&&after.text.length>=8){changed=true;break;}
        }
        if(!changed)throw Error('点击后 10 秒内题目未变化；停止防止重复。');
      }
    }catch(e){badge(`停止：${e.message}；已读取 ${state.items.length} 题，正在导出。`);}
    finally{state.running=false;save();}
  }
  chrome.runtime.onMessage.addListener((msg,_sender,reply)=>{
    if(msg.action==='pick'){choose();reply({message:'请到网页点击完整题目区域。'});}
    if(msg.action==='start'){run();reply({message:'开始读取；网页右上角可查看进度。'});}
    if(msg.action==='stop'){state.stop=true;reply({message:'正在停止并导出。'});}
  });
  window.__rainclassExporter={info};
  return info();
})();
