/* An action list is plain, bounded text. Only the host can approve a snapshot. */
(function () {
  "use strict";
  const header = "【行动清单】";
  const preference = "lumi.focus.minutes";
  const durations = [15, 30, 45, 60, 90];
  function parse(text) {
    if (!text || !String(text).includes("分钟")) return [];
    const lines = String(text || "").split(/\r?\n/);
    const rows = [];
    for (const line of lines) {
      const m = line.trim().match(/^(?:[-•*]|\d+[.、)])\s*(?:\[([ xX])\]\s*)?(\d{1,3})\s*分钟\s*[·｜|：:—-]\s*(.+)$/);
      if (m && +m[2] > 0) rows.push({ done: !!(m[1] || "").trim(), min:+m[2], text:m[3].trim() });
    }
    return rows;
  }
  function serialize(rows, budget) {
    return [header + ' ' + budget + ' 分钟'].concat(rows.map(r => "- ["+(r.done?"x":" ")+"] "+r.min+" 分钟 · "+r.text)).join("\n");
  }
  function open(opts) {
    const {wrap, close, submit, draft, toast, text, title} = opts;
    const root = wrap("focusPlan","行动清单",
      '<div class="fp-hero"><small>FOCUS　/　行动预算</small><strong id="fpTotal" aria-live="polite"></strong><progress aria-label="完成进度"></progress><div id="fpStatus"></div></div>'+
      '<label class="sheet-label" for="fpGoal">想完成什么？</label><input class="input" id="fpGoal" maxlength="80" placeholder="例如，准备明天的英语演讲">'+
      '<div class="fp-times">'+durations.map(t=>'<button data-time="'+t+'">'+t+' 分</button>').join("")+'</div>'+
      '<label class="fp-remember"><input type="checkbox">在这台设备记住时长（所有账号共用）</label>'+
      '<label class="sheet-label" for="fpContext">有什么限制？（选填，仅用于草稿）</label>'+
      '<input id="fpContext" class="input" maxlength="180" placeholder="例如，在图书馆，不能大声朗读">'+
      '<button class="fp-ai q-button q-full">让 Lumi 拆解 · 先看草稿</button>'+
      '<div class="fp-head"><b>执行步骤</b><button class="q-textbtn" id="fpAdd">＋ 添加一步</button></div>'+
      '<div id="fpRows"></div><p class="sheet-note" id="fpNote"></p>');
    const $ = sel=>root.querySelector(sel);
    const goal=$("#fpGoal"), list=$("#fpRows"), remember=$(".fp-remember input");
    const ok=$('[data-u02-prompt="ok"]');
    ok.textContent="另存至日记";
    goal.value=goal.defaultValue=title||"";
    let saved;
    try { saved=Number(localStorage.getItem(preference)); } catch {}
    const original = opts.minutes || Number((String(text||"").match(/^【行动清单】 (\d+) 分钟/)||[])[1]);
    let budget=durations.includes(original)?original:durations.includes(saved)?saved:30;
    remember.defaultChecked=remember.checked=durations.includes(saved);
    function rows(){
      return Array.from(list.children,el=>({done:el.children[0].checked,text:el.children[1].value.trim(),min:Number(el.children[2].value)}));
    }
    function update(){
      const data=rows(), total=data.reduce((a,b)=>a+b.min,0), done=data.filter(r=>r.done).length;
      $("#fpTotal").textContent=total+" / "+budget+" 分钟";
      $("progress").max=data.length||1;
      $("progress").value=done;
      $("#fpStatus").textContent="已完成 "+done+" / "+data.length+"　·　"+(total>budget?"超出 "+(total-budget):"剩余 "+(budget-total))+" 分钟";
      root.querySelectorAll("[data-time]").forEach(el=>el.setAttribute("aria-pressed",+el.dataset.time===budget));
      const size=serialize(data,budget).length;
      $("#fpNote").textContent="日记快照 "+size+"/280 字 · 保存标题与步骤，保留原记录。";
      ok.disabled=!goal.value.trim()||!data.length||size>280||data.some(r=>!r.text||!Number.isInteger(r.min)||r.min<1||r.min>999);
      $("#fpAdd").disabled=data.length>=10;
    }
    function add(r){
      const el=document.createElement("div");
      el.className="fp-row";
      el.innerHTML='<input type="checkbox" aria-label="完成步骤"><input aria-label="步骤内容" placeholder="输入具体动作"><input type="number" min="1" max="999" aria-label="用时（分钟）"><button aria-label="移除步骤">×</button>';
      const [check,name,time,remove]=el.children;
      check.defaultChecked=check.checked=r.done;
      name.value=name.defaultValue=r.text;
      time.value=time.defaultValue=r.min;
      remove.onclick=()=>{el.remove();update()};
      list.appendChild(el);
      return name;
    }
    const parsed=parse(text);
    parsed.slice(0,10).forEach(add);
    if(parsed.length>10)toast("已取前 10 步，完整内容仍在原文中");
    function saveTime(){
      try {
        if(remember.checked)localStorage.setItem(preference,budget);
        else localStorage.removeItem(preference);
      }catch{toast("本机无法保存偏好")}
    }
    remember.onchange=saveTime;
    root.oninput=update;
    root.onclick=e=>{
      const t=e.target;
      if(t===root||t.dataset.u02Prompt==="cancel")return close(root);
      if(t.dataset.time){budget=+t.dataset.time;saveTime();update()}
    };
    $("#fpAdd").onclick=()=>{add({done:false,text:"",min:5}).focus();update()};
    if(text) {
      $(".fp-ai").remove();
      $("#fpContext").remove();
      $('label[for="fpContext"]').remove();
    } else $(".fp-ai").onclick=()=>{
      if(rows().length){toast("请先保存或移除已有步骤，避免丢失编辑");return}
      if(!goal.value.trim()){goal.focus();toast("请先写下目标");return}
      const context=$("#fpContext").value.trim();
      const prompt="【行动规划】目标："+goal.value.trim()+"\n可用时间："+budget+" 分钟。"+(context?"\n限制："+context:"")+
       "\n请先判断目标和限制是否冲突，关键条件不明时只追问一个问题。条件充分时按实际需要拆成 1 至 6 个可验证的动作，不超时，每行按「- N 分钟 · 具体动作」书写。不要代我执行。";
      if(draft(prompt))root.remove();
    };
    ok.onclick=()=>{
      if(ok.disabled)return;
      ok.disabled=true;
      submit("diary.create",{title:goal.value.trim(),body:serialize(rows(),budget)});
      close(root);
    };
    update();
  }
  window.LumiFocus={open,parse,header};
})();
