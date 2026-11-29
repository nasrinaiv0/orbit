import {sanitizeAndInspectTarget} from './capabilityEngine.js';
const id=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v);
const str=(v,n,f='')=>typeof v==='string'?v.slice(0,n):f;
const arr=(v,max)=>Array.isArray(v)?v.slice(0,max):[];
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const choices={dockPosition:['bottom','left','right','bubble','edge'],theme:['dark','light','system'],accent:['cobalt','emerald','violet','amber','rose','cyan','teal','purple','orange','blue','mint','indigo','graphite'],wallpaper:['obsidian','mist','carbon','aurora','minimal'],surface:['matte','solid','translucent'],dockSize:['compact','standard','large'],motion:['snappy','balanced','relaxed','reduced'],openBehavior:['cascade','split','center']};
export function restoreState(raw,defaults){
  let p;try{if(typeof raw!=='string'||raw.length>2_000_000)return structuredClone(defaults);p=obj(JSON.parse(raw));}catch{return structuredClone(defaults);}
  const d=structuredClone(defaults),seen=new Set();
  d.apps=arr(p.apps??d.apps,300).flatMap(a=>{
    a=obj(a);if(!id(a.id)||seen.has(a.id)||!str(a.name,100))return [];
    if(a.type==='builtin'){const original=defaults.apps.find(x=>x.id===a.id&&x.type==='builtin');if(!original)return [];a={...original,pinned:!!a.pinned,favorite:!!a.favorite};}
    const cap=sanitizeAndInspectTarget(a.url,a.type);if(!cap.valid)return [];
    seen.add(a.id);return [{id:a.id,name:str(a.name,100),type:a.type,builtin:a.builtin&&a.type==='builtin'?a.builtin:undefined,url:cap.url,icon:id(a.icon)?a.icon:'globe',color:typeof a.color==='string'&&/^#[0-9a-f]{6}$/i.test(a.color)?a.color:'#475569',pinned:!!a.pinned,favorite:!!a.favorite,defaultSize:{w:Math.max(1,Math.min(2000,Number(a.defaultSize?.w)||460)),h:Math.max(1,Math.min(2000,Number(a.defaultSize?.h)||420))}}];
  });
  d.folders=arr(p.folders??d.folders,100).filter(f=>f&&id(f.id)).map(f=>({id:f.id,name:str(f.name,100,'Folder'),appIds:[...new Set(arr(f.appIds,300).filter(x=>seen.has(x)))]}));
  d.recentIds=[...new Set(arr(p.recentIds??d.recentIds,12).filter(x=>seen.has(x)))];
  const wsSeen=new Set();d.workspaces=arr(p.workspaces??d.workspaces,30).filter(w=>w&&id(w.id)&&!wsSeen.has(w.id)&&wsSeen.add(w.id)).map(w=>({id:w.id,name:str(w.name,100,'Workspace'),layout:arr(w.layout,30).filter(x=>x&&seen.has(x.appId)&&['x','y','w','h'].every(k=>Number.isFinite(x[k]))).map(({appId,x,y,w,h})=>({appId,x,y,w,h}))}));
  if(!d.workspaces.length)d.workspaces=[{id:'ws-focus',name:'Focus',layout:[]}];
  d.activeWorkspaceId=d.workspaces.some(w=>w.id===p.activeWorkspaceId)?p.activeWorkspaceId:d.workspaces[0].id;
  for(const [k,values] of Object.entries(choices))if(values.includes(p.settings?.[k]))d.settings[k]=p.settings[k];
  for(const k of ['overlayOverride','appAccessGranted','setupSeen'])if(typeof p.permissions?.[k]==='boolean')d.permissions[k]=p.permissions[k];
  d.appData.notes=str(p.appData?.notes,100000,d.appData.notes);
  d.appData.tasks=arr(p.appData?.tasks??d.appData.tasks,500).filter(t=>t&&id(t.id)).map(t=>({id:t.id,text:str(t.text,1000),done:!!t.done}));
  return d;
}
