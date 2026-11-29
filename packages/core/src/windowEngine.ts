// Geometry is bounded even on narrow viewports and malformed restored layouts.
export interface Rect { x: number; y: number; w: number; h: number }
export interface Bounds { left: number; top: number; right: number; bottom: number; width: number; height: number }
export interface Viewport { width: number; height: number }
const finite=(v: number,f: number)=>Number.isFinite(v)?v:f;
export function getSafeBounds(viewport: Viewport,dockPosition='bottom'): Bounds {
  const W=Math.max(1,finite(viewport.width,1)), H=Math.max(1,finite(viewport.height,1));
  const left=Math.min(dockPosition==='left'?84:16,Math.floor(W/4));
  const top=Math.min(64,Math.floor(H/4));
  const right=Math.max(left+1,W-Math.min(dockPosition==='right'?84:16,Math.floor(W/4)));
  const bottom=Math.max(top+1,H-Math.min(dockPosition==='bottom'?84:16,Math.floor(H/4)));
  return {left,top,right,bottom,width:right-left,height:bottom-top};
}
export function clampWindowRect(rect: Rect,bounds: Bounds,minW=280,minH=220): Rect {
  const w=Math.min(bounds.width,Math.max(Math.min(minW,bounds.width),finite(rect.w,minW)));
  const h=Math.min(bounds.height,Math.max(Math.min(minH,bounds.height),finite(rect.h,minH)));
  const x=Math.min(bounds.right-w,Math.max(bounds.left,finite(rect.x,bounds.left)));
  const y=Math.min(bounds.bottom-h,Math.max(bounds.top,finite(rect.y,bounds.top)));
  return {x:Math.round(x),y:Math.round(y),w:Math.round(w),h:Math.round(h)};
}
export function detectSnapZone(pointer: {x:number;y:number},bounds: Bounds,threshold=32) {
  if(pointer.x<=bounds.left+threshold)return 'left';
  if(pointer.x>=bounds.right-threshold)return 'right';
  if(pointer.y<=bounds.top+14)return 'top';
  return null;
}
export function computeSnappedRect(zone: string,bounds: Bounds,gap=12): Rect | null {
  if(zone==='top')return {x:bounds.left,y:bounds.top,w:bounds.width,h:bounds.height};
  if(!['left','right'].includes(zone))return null;
  const g=Math.min(Math.max(0,gap),Math.max(0,bounds.width-2));
  const w=Math.floor((bounds.width-g)/2);
  return {x:zone==='left'?bounds.left:bounds.left+w+g,y:bounds.top,w:zone==='left'?w:bounds.width-w-g,h:bounds.height};
}
export function computeVerticalSplitRects(ratio=0.5,bounds: Bounds,gap=16): Rect[] {
  const g=Math.min(Math.max(0,gap),Math.max(0,bounds.height-2));
  const h=Math.round((bounds.height-g)*Math.min(.8,Math.max(.2,finite(ratio,.5))));
  return [{x:bounds.left,y:bounds.top,w:bounds.width,h},{x:bounds.left,y:bounds.top+h+g,w:bounds.width,h:bounds.height-g-h}];
}
export function computeAutoTileRects(count: number,bounds: Bounds,gap=12): Rect[] {
  if(!Number.isInteger(count)||count<1||count>100)return [];
  const cols=Math.min(count,Math.max(1,Math.floor((bounds.width+gap)/(280+gap))));
  const rows=Math.min(Math.ceil(count/cols),Math.max(1,Math.floor((bounds.height+gap)/(180+gap))));
  const slots=cols*rows;
  const w=Math.floor((bounds.width-gap*(cols-1))/cols),h=Math.floor((bounds.height-gap*(rows-1))/rows);
  return Array.from({length:count},(_,i)=>{const j=i%slots;return {x:bounds.left+(j%cols)*(w+gap),y:bounds.top+Math.floor(j/cols)*(h+gap),w,h};});
}
