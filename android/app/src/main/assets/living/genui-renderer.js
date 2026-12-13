/* H03 Generative UI 2.0 renderer — shared Android WebView + iPhone PWA.
   Declarative schema only; all text escaped; no model HTML/JS execution. */
(function () {
  "use strict";
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function stateNote(node) {
    var map = { loading: "加载中…", empty: "暂无数据", error: "加载失败，可重试", offline: "当前离线", disabled: "未启用", "permission-required": "需要授权后显示", unsupported: "当前平台暂不支持", partial: "部分内容已降级" };
    return node.state && map[node.state] ? '<p class="q-sub" data-genui-state="' + esc(node.state) + '">' + esc(map[node.state]) + "</p>" : "";
  }
  function rows(data, key) { var v = data && data[key]; return Array.isArray(v) ? v.slice(0, 50) : []; }
  function renderNode(node) {
    if (!node || typeof node !== "object") return "";
    var p = node.props || {}, d = node.data || {}, title = p.title ? "<h4 style=\"margin:0 0 6px\">" + esc(p.title) + "</h4>" : "";
    var body = "";
    try {
      switch (node.component) {
        case "SmartChart": {
          var series = rows(d, "series"), max = Math.max.apply(null, series.map(function (x) { return Number(x.value) || 0; }).concat([1]));
          body = series.length ? series.map(function (x) {
            return '<div style="display:flex;align-items:center;gap:8px;margin:4px 0"><span style="min-width:56px">' + esc(x.label) + '</span><span style="flex:1;height:10px;border-radius:5px;background:rgba(40,89,74,.15)"><span style="display:block;height:10px;border-radius:5px;background:#28594A;width:' + Math.round(100 * (Number(x.value) || 0) / max) + '%"></span></span><b>' + esc(x.value) + "</b></div>";
          }).join("") : '<p class="q-sub">暂无统计数据，记录后自动更新。</p>';
          break; }
        case "TaskBoard": {
          var tasks = rows(d, "tasks");
          body = tasks.length ? tasks.map(function (t, i) {
            return '<label style="display:flex;gap:8px;min-height:48px;align-items:center"><input type="checkbox" data-genui-task="' + esc(node.id) + ":" + i + '"' + (t.done ? " checked" : "") + "><span>" + esc(t.title || t.label || "") + "</span></label>";
          }).join("") : '<p class="q-sub">暂无任务。</p>';
          break; }
        case "Timeline": {
          var items = rows(d, "items");
          body = items.length ? items.map(function (x) { return '<p style="margin:6px 0;border-left:2px solid #B5DFC7;padding-left:10px"><small>' + esc(x.at || "") + "</small><br>" + esc(x.title || "") + (x.detail ? "<br><small>" + esc(x.detail) + "</small>" : "") + "</p>"; }).join("") : '<p class="q-sub">暂无记录。</p>';
          break; }
        case "Calendar": {
          var ev = rows(d, "events");
          body = ev.length ? ev.map(function (x) { return '<p style="margin:6px 0">' + esc(x.at || x.date || "") + " · " + esc(x.title || "") + "</p>"; }).join("") : '<p class="q-sub">暂无日程。</p>';
          break; }
        case "MediaGallery": {
          var media = rows(d, "media");
          body = media.length ? '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">' + media.map(function (x) { return '<div class="q-sub" style="aspect-ratio:1;border-radius:12px;background:rgba(40,89,74,.12);display:flex;align-items:center;justify-content:center">' + esc(x.label || "照片") + "</div>"; }).join("") + "</div>"
            : '<p class="q-sub">暂无授权照片。照片在本机时，iPhone 端读不到，不会假装展示。</p>';
          break; }
        case "DynamicForm": {
          var fields = Array.isArray(p.fields) ? p.fields : [{ key: "value", label: "内容", kind: "text" }];
          body = fields.map(function (f) {
            return '<label style="display:block;margin:8px 0">' + esc(f.label || f.key) + '<input data-genui-field="' + esc(node.id) + ":" + esc(f.key) + '" type="' + (f.kind === "number" ? "number" : f.kind === "date" ? "date" : "text") + '" style="display:block;width:100%;min-height:48px;font-size:16px"></label>';
          }).join("") + '<button class="q-button" data-genui-action="' + esc(node.id) + ':submit" style="min-height:48px">提交（需确认）</button>';
          break; }
        case "ProgressDashboard": {
          var metrics = rows(d, "metrics");
          body = metrics.length ? metrics.map(function (m) {
            var pct = Math.min(100, Math.round(100 * (Number(m.value) || 0) / Math.max(1, Number(m.max) || 100)));
            return '<p style="margin:6px 0">' + esc(m.label) + " " + pct + '%</p><div style="height:10px;border-radius:5px;background:rgba(40,89,74,.15)"><div style="height:10px;border-radius:5px;background:#28594A;width:' + pct + '%"></div></div>';
          }).join("") : '<p class="q-sub">暂无进度数据。</p>';
          break; }
        case "ComparisonCard": {
          var opts = rows(d, "options");
          body = opts.map(function (o, i) { return '<button class="q-button secondary" data-genui-action="' + esc(node.id) + ":select:" + i + '" style="display:block;width:100%;min-height:48px;margin:6px 0;text-align:left">' + esc(o.label || o.title || "") + (o.detail ? "<br><small>" + esc(o.detail) + "</small>" : "") + "</button>"; }).join("");
          break; }
        case "WorkflowPanel": {
          var steps = rows(d, "steps");
          body = steps.map(function (s, i) { return '<p style="margin:6px 0">' + (s.done ? "✓ " : (i + 1) + ". ") + esc(s.label || s.title || "") + "</p>"; }).join("");
          break; }
        case "DataEditor": {
          var recs = rows(d, "records");
          body = recs.length ? recs.map(function (r, i) { return '<p style="margin:6px 0;display:flex;justify-content:space-between"><span>' + esc(r.label || r.title || "") + '</span><button class="q-button secondary" data-genui-action="' + esc(node.id) + ":delete:" + i + '" style="min-height:48px">删除</button></p>'; }).join("") : '<p class="q-sub">暂无记录。</p>';
          break; }
        case "AiProposalPanel":
          body = (p.positioning ? '<p class="q-sub">' + esc(p.positioning) + "</p>" : "") + (p.purpose ? "<p>" + esc(p.purpose) + "</p>" : "") +
            ((p.limitations || []).length ? '<p class="q-sub">限制：' + esc((p.limitations || []).join("；")) + "</p>" : "") +
            '<p class="q-sub">确认方案不等于授权写入，发布/写入会单独确认。</p>';
          break;
        default:
          body = p.body ? "<p>" + esc(p.body) + "</p>" : "";
      }
    } catch (e) { body = '<p class="q-sub">该组件渲染失败，其余内容不受影响。</p>'; }
    var children = Array.isArray(node.children) ? node.children.map(renderNode).join("") : "";
    return '<section class="q-card" data-genui-node="' + esc(node.id) + '" data-genui-component="' + esc(node.component) + '" style="margin-top:10px;padding:14px">' + title + stateNote(node) + body + children + "</section>";
  }
  function render(doc) {
    if (!doc || !Array.isArray(doc.nodes)) return "";
    var cols = doc.layout === "two-column" || doc.layout === "grid" ? "display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px" : "";
    return '<div data-genui-doc="' + esc(doc.documentId || "") + '" style="' + cols + '">' + doc.nodes.map(renderNode).join("") + "</div>";
  }
  window.LumiGenUi = { render: render, renderNode: renderNode, version: "2.0.0" };
})();
