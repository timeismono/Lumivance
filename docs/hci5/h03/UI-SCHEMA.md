# UI Schema v2.0.0
GenUiDocument{schemaVersion,documentId,title,layout,platform,nodes,permissions,fallback}；节点{id,component,version,props,data,binding,actions,children,state}。上限 60 节点/深度5/子节点24/字符串2000/行50。禁 html/script/on*/eval/SQL/Shell 内容，校验在 server/src/genui/schema.ts，失败降级不白屏。
