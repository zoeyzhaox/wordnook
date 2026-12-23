// Browser-only movement. Electron uses native drag regions and OS resize handles.
const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
const minWidth = 200, minHeight = 112;
const edges = ['n','e','s','w','ne','se','sw','nw'];

export const handles = edges.map(edge =>
  '<i class="widget-edge" aria-hidden="true" data-edge="' + edge + '"></i>'
).join('');

export function cornerPosition(corner) {
  return {previewX:Number(corner.endsWith('right')), previewY:Number(corner.startsWith('bottom'))};
}

export function createPlacement(root, settings, persist) {
  let stage, frame, box, gesture;
  const observer = new ResizeObserver(() => { if (!gesture) layout(); });

  function limits() {
    return {width:stage.clientWidth, height:stage.clientHeight};
  }

  function fittedSize(widgetWidth, widgetHeight) {
    const {width,height} = limits();
    // If a desktop-sized card overflows a phone, leave room to drag it.
    // A deliberate resize to the full available width or height still works.
    const live = stage.classList.contains('floating-layer');
    const fit = (size,available,min) => live && size>available
      ? Math.min(available,Math.max(min,available-48)) : Math.min(size,available);
    return {w:fit(widgetWidth,width,minWidth), h:fit(widgetHeight,height,minHeight)};
  }

  // Changing the card format should keep the drag handle where the user left it.
  // Store the requested dimensions even if a small screen can only show part of them.
  async function resizeInPlace(widgetWidth, widgetHeight) {
    if (!stage?.isConnected || gesture) return;
    const {width,height} = limits();
    const {w,h} = fittedSize(widgetWidth,widgetHeight);
    const patch = {widgetWidth,widgetHeight};
    if (width>w) patch.previewX = Math.min(1,box.x/(width-w));
    if (height>h) patch.previewY = Math.min(1,box.y/(height-h));
    await persist(patch);
    if (!gesture) layout();
  }

  function draw({x,y,w,h}) {
    box = {x,y,w,h};
    Object.assign(frame.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
    const output = root.querySelector('#widget-dimensions');
    if (output) output.textContent = w+' × '+h;
    for (const button of root.querySelectorAll('.widget-presets button')) {
      button.setAttribute('aria-pressed', button.dataset.action === 'widgetSize:'+w+':'+h);
    }
    const {width,height} = limits();
    const px = width > w ? x/(width-w) : settings().previewX;
    const py = height > h ? y/(height-h) : settings().previewY;
    for (const button of root.querySelectorAll('.placement-tools button')) {
      const anchor = button.dataset.action.split(':')[1];
      const pos = anchor ? cornerPosition(anchor) : {previewX:.5,previewY:.5};
      const active = Math.abs(pos.previewX-px) < .002 && Math.abs(pos.previewY-py) < .002;
      button.setAttribute('aria-pressed',active);
    }
  }

  function layout() {
    if (!stage?.isConnected) return;
    const {widgetWidth,widgetHeight,previewX=.5,previewY=.5} = settings();
    const {width,height} = limits();
    const {w,h} = fittedSize(widgetWidth,widgetHeight);
    draw({x:Math.round((width-w)*previewX),y:Math.round((height-h)*previewY),w,h});
  }

  function mount() {
    observer.disconnect();
    gesture = null;
    frame = root.querySelector('.preview-widget');
    stage = frame?.parentElement;
    if (stage) {
      layout();
      observer.observe(stage);
    }
  }

  function adjust(start, edge, dx, dy) {
    const {width,height} = limits();
    const {x,y,w,h} = start;
    if (!edge) {
      draw({x:clamp(x+dx,0,width-w),y:clamp(y+dy,0,height-h),w,h});
      return;
    }
    // Anchor the opposite edge, even when resizing from the top or left.
    const left = edge.includes('w') ? clamp(x+dx,0,x+w-Math.min(width,minWidth)) : x;
    const top = edge.includes('n') ? clamp(y+dy,0,y+h-Math.min(height,minHeight)) : y;
    const right = edge.includes('e') ? clamp(x+w+dx,x+Math.min(width,minWidth),width) : x+w;
    const bottom = edge.includes('s') ? clamp(y+h+dy,y+Math.min(height,minHeight),height) : y+h;
    draw({x:left,y:top,w:right-left,h:bottom-top});
  }

  async function save(start) {
    const {width,height} = limits();
    const lastChange = box;
    const {x,y,w,h} = lastChange;
    const patch = {};
    // A smaller viewport only clips the visible size. Do not replace the user's
    // preferred dimensions when simply moving the card or rotating the device.
    if (width>w && (x!==start.x || w!==start.w)) patch.previewX = x/(width-w);
    if (height>h && (y!==start.y || h!==start.h)) patch.previewY = y/(height-h);
    if (w!==start.w) patch.widgetWidth = clamp(w,minWidth,32768);
    if (h!==start.h) patch.widgetHeight = clamp(h,minHeight,32768);
    if (Object.keys(patch).length) await persist(patch);
    if (!gesture && box === lastChange) layout();
  }

  root.addEventListener('pointerdown', event => {
    if (!frame || gesture || !event.isPrimary || event.button !== 0 || !frame.contains(event.target)) return;
    const handle = event.target.closest('.widget-drag,.widget-word,[data-edge]');
    if (!handle || event.target.closest('button,a,input')) return;
    event.preventDefault();
    const edge = handle.dataset.edge;
    gesture = {edge,start:box,id:event.pointerId,x:event.clientX,y:event.clientY};
    frame.setPointerCapture(event.pointerId);
    frame.querySelector('.widget-shell')?.focus({preventScroll:true});
    frame.dataset.dragging = edge || 'move';
    frame.style.cursor = edge ? edge+'-resize' : 'grabbing';
  });
  function move(event) {
    if (!gesture || gesture.id !== event.pointerId) return;
    adjust(gesture.start,gesture.edge,Math.round(event.clientX-gesture.x),Math.round(event.clientY-gesture.y));
  }
  root.addEventListener('pointermove',move);
  function finish(event) {
    if (!gesture || event.pointerId !== gesture.id) return;
    // A release can be delivered before the last coalesced move.
    if (event.type === 'pointerup') move(event);
    const {start} = gesture;
    gesture = null;
    delete frame.dataset.dragging;
    frame.style.cursor = '';
    if (event.type === 'pointerup') save(start);
    else layout();
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) root.addEventListener(type,finish);

  // Keep unmodified left/right available for vocabulary navigation.
  root.addEventListener('keydown', event => {
    if (!frame?.contains(event.target) || gesture || !event.shiftKey || event.metaKey || event.ctrlKey) return;
    const delta = {ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-8],ArrowDown:[0,8]}[event.key];
    if (!delta) return;
    event.preventDefault();
    event.stopPropagation();
    const start = box;
    adjust(start,event.altKey?'se':null,...delta);
    save(start);
  });
  return {mount,resizeInPlace,get dragging(){ return Boolean(gesture); }};
}
