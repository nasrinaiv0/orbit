import {sanitizeAndInspectTarget} from './capabilityEngine.js';
export interface CatalogApp { id:string; name:string; type:string; url?:string; builtin?:string; icon:string; color:string; pinned:boolean; favorite:boolean; defaultSize:{w:number;h:number} }
export interface Workspace { id:string; name:string; layout:{appId:string;x:number;y:number;w:number;h:number}[] }
export interface OrbitSettings { dockPosition:string; theme:string; accent:string; wallpaper:string; surface:string; dockSize:string; motion:string; openBehavior:string }
export interface OrbitPermissions { overlayOverride:boolean; appAccessGranted:boolean; setupSeen:boolean }
export interface OrbitState { apps:CatalogApp[]; folders:{id:string;name:string;appIds:string[]}[]; recentIds:string[]; workspaces:Workspace[]; activeWorkspaceId:string; settings:OrbitSettings; permissions:OrbitPermissions; appData:{notes:string;tasks:{id:string;text:string;done:boolean}[]} }
const id=(v:unknown):v is string=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(v);
const str=(v:unknown,n:number,f='')=>typeof v==='string'?v.slice(0,n):f;
const arr=(v:unknown,max:number):unknown[]=>Array.isArray(v)?v.slice(0,max):[];
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
const num=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const dimension=(v:unknown,f:number)=>num(v)?Math.max(1,Math.min(2000,v)):f;
export const choices:Record<keyof OrbitSettings,readonly string[]>={dockPosition:['bottom','left','right','bubble','edge'],theme:['dark','light','system'],accent:['cobalt','emerald','violet','amber','rose','cyan','teal','purple','orange','blue','mint','indigo','graphite'],wallpaper:['obsidian','mist','carbon','aurora','minimal'],surface:['matte','solid','translucent'],dockSize:['compact','standard','large'],motion:['snappy','balanced','relaxed','reduced'],openBehavior:['cascade','split','center']};
export function restoreState(raw:unknown,defaults:OrbitState):OrbitState {
  let p:Record<string,unknown>;try{if(typeof raw!=='string'||raw.length>2_000_000)return structuredClone(defaults);p=obj(JSON.parse(raw));}catch{return structuredClone(defaults);}
  const d=structuredClone(defaults),seen=new Set<string>();
  d.apps=arr(p.apps??d.apps,300).flatMap((entry):CatalogApp[]=>{
    let a=obj(entry);if(!id(a.id)||seen.has(a.id)||!str(a.name,100)||typeof a.type!=='string')return [];
    if(a.type==='builtin'){const original=defaults.apps.find(x=>x.id===a.id&&x.type==='builtin');if(!original)return [];a={...original,pinned:!!a.pinned,favorite:!!a.favorite};}
    if(!id(a.id)||typeof a.type!=='string')return [];
    const cap=sanitizeAndInspectTarget(a.url,a.type);if(!cap.valid)return [];
    seen.add(a.id);const size=obj(a.defaultSize);return [{id:a.id,name:str(a.name,100),type:a.type,builtin:a.type==='builtin'?str(a.builtin,100):undefined,url:cap.url,icon:id(a.icon)?a.icon:'globe',color:typeof a.color==='string'&&/^#[0-9a-f]{6}$/i.test(a.color)?a.color:'#475569',pinned:!!a.pinned,favorite:!!a.favorite,defaultSize:{w:dimension(size.w,460),h:dimension(size.h,420)}}];
  });
  const folderIds=new Set<string>();
  d.folders=arr(p.folders??d.folders,100).map(obj).flatMap(f=>{if(!id(f.id)||folderIds.has(f.id))return [];folderIds.add(f.id);return [{id:f.id,name:str(f.name,100,'Folder'),appIds:[...new Set(arr(f.appIds,300).filter((x):x is string=>id(x)&&seen.has(x)))]}];});
  d.recentIds=[...new Set(arr(p.recentIds??d.recentIds,12).filter((x):x is string=>id(x)&&seen.has(x)))];
  const wsSeen=new Set<string>();d.workspaces=arr(p.workspaces??d.workspaces,30).map(obj).flatMap(w=>{if(!id(w.id)||wsSeen.has(w.id))return [];wsSeen.add(w.id);return [{id:w.id,name:str(w.name,100,'Workspace'),layout:arr(w.layout,30).map(obj).flatMap(({appId,x,y,w,h})=>id(appId)&&seen.has(appId)&&num(x)&&num(y)&&num(w)&&num(h)?[{appId,x,y,w,h}]:[])}];});
  if(!d.workspaces.length)d.workspaces=[{id:'ws-focus',name:'Focus',layout:[]}];
  d.activeWorkspaceId=typeof p.activeWorkspaceId==='string'&&d.workspaces.some(w=>w.id===p.activeWorkspaceId)?p.activeWorkspaceId:d.workspaces[0].id;
  const settings=obj(p.settings);for(const k of Object.keys(choices) as (keyof OrbitSettings)[]) { const value=settings[k]; if(typeof value==='string'&&choices[k].includes(value))d.settings[k]=value; }
  const permissions=obj(p.permissions);for(const k of ['overlayOverride','appAccessGranted','setupSeen'] as const) { const value=permissions[k]; if(typeof value==='boolean')d.permissions[k]=value; }
  const data=obj(p.appData);d.appData.notes=str(data.notes,100000,d.appData.notes);
  d.appData.tasks=arr(data.tasks??d.appData.tasks,500).map(obj).flatMap(t=>id(t.id)?[{id:t.id,text:str(t.text,1000),done:!!t.done}]:[]);
  return d;
}
