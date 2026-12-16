const $ = id => document.getElementById(id);
let tabId, frameId;
async function status(message){ $('status').textContent = message; }
async function request(action){
  if(frameId === undefined) return status('未找到题目页面。');
  try { const reply=await chrome.tabs.sendMessage(tabId,{action},{frameId}); status(reply?.message || '已发送指令，请到网页查看状态。'); }
  catch(e){ status('页面已刷新，请关闭并重新打开助手。'+e.message); }
}
async function boot(){
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  if(!tab?.url?.startsWith('https://changjiang.yuketang.cn/')) return status('请先打开长江雨课堂作业。');
  tabId=tab.id;
  try{
    const frames=await chrome.scripting.executeScript({target:{tabId,allFrames:true},files:['content.js']});
    const opts=frames.filter(f=>f.result?.ready);
    $('frame').replaceChildren(...opts.map((f,i)=>{
      const o=document.createElement('option');o.value=f.frameId;
      o.textContent=`区域 ${i+1}：${f.result.preview || '空页面'}${f.result.hasNext?'（有下一题）':''}`;return o;
    }));
    const preferred=opts.find(f=>f.result.hasNext)||opts[0];
    if(!preferred) return status('没有找到可读取的页面。');
    $('frame').value=preferred.frameId;frameId=preferred.frameId;
    status('就绪。先选择题目卡片。');
  }catch(e){status('注入失败：'+e.message);}
}
$('frame').addEventListener('change',e=>frameId=Number(e.target.value));
$('pick').onclick=()=>request('pick');
$('start').onclick=()=>request('start');
$('stop').onclick=()=>request('stop');
boot();
