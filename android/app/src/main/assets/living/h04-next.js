// H04 smart-home priority: explainable scoring, no model, no fake data.
(function(root){
 function pick(todos,dayKey,skipIds){
  var skip={};(skipIds||[]).forEach(function(id){skip[String(id)]=1});
  var open=(todos||[]).filter(function(x){return x&&!x.done&&!skip[String(x.id)]});
  if(!open.length)open=(todos||[]).filter(function(x){return x&&!x.done});
  if(!open.length)return null;
  function score(x){
   var s=0,reasons=[],due=x.dueDate?String(x.dueDate).slice(0,10):"";
   if(due&&dayKey&&due<dayKey){s+=100;reasons.push("已逾期，先处理最安心")}
   else if(due&&due===dayKey){s+=60;reasons.push("今天到期")}
   else if(due){s+=10;reasons.push("有明确期限")}
   if(x.priority==="high"||x.important){s+=40;reasons.push("你标了重要")}
   if(x.createdAt){var age=(Date.now()-Date.parse(x.createdAt))/864e5;if(age>3){s+=Math.min(20,age);reasons.push("已经等了几天")}}
   if(!reasons.length)reasons.push("未完成的待办里排在前面");
   return {todo:x,score:s,reason:reasons.join(" · ")};
  }
  return open.map(score).sort(function(a,b){return b.score-a.score})[0];
 }
 root.LumiNext={pick:pick};
 if(typeof module!=="undefined")module.exports={pick:pick};
})(typeof window!=="undefined"?window:globalThis);
