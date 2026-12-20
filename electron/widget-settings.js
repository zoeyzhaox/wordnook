const placementKeys = ['corner', 'display', 'widgetX', 'widgetY', 'widgetWidth', 'widgetHeight'];
const sameBounds = (a, b) => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

// Electron reports both window bounds and display work areas in desktop DIP.
// Clamp only the visible window. The saved position may belong to an unplugged monitor.
export function resolveWidgetPlacement(settings, screen) {
  const display = screen.getAllDisplays().find(d => String(d.id) === settings.display) || screen.getPrimaryDisplay();
  const area = display.workArea;
  const width = Math.max(200, Math.min(settings.widgetWidth, area.width));
  const height = Math.max(112, Math.min(settings.widgetHeight, area.height));
  const free = Number.isInteger(settings.widgetX) && Number.isInteger(settings.widgetY);
  function axis(origin, available, size, coordinate, farEdge) {
    const room = Math.max(0, available - size);
    if (free) return Math.min(origin + room, Math.max(origin, coordinate));
    const inset = Math.min(16, Math.floor(room / 2));
    return origin + (farEdge ? room - inset : inset);
  }
  const x = axis(area.x, area.width, width, settings.widgetX, settings.corner.endsWith('right'));
  const y = axis(area.y, area.height, height, settings.widgetY, settings.corner.startsWith('bottom'));
  return {display, bounds:{x, y, width, height}};
}

export function trackWidgetBounds(widget, screen, getSettings, save) {
  let display, settled, timer;
  function cancel() {
    clearTimeout(timer);
    timer = undefined;
  }
  function position(settings) {
    cancel();
    const placement = resolveWidgetPlacement(settings, screen);
    display = placement.display;
    // A single setBounds avoids a transient resize at the old position. Read back
    // the OS result, which can differ from the request due to menu bars or DPI.
    settled = undefined;
    if (!sameBounds(placement.bounds, widget.getBounds())) widget.setBounds(placement.bounds);
    settled = widget.getBounds();
  }
  function flush() {
    if (!timer) return;
    cancel();
    if (widget.isDestroyed()) return;
    const bounds = widget.getBounds();
    if (sameBounds(bounds, settled)) return;
    display = screen.getDisplayMatching(bounds);
    settled = bounds;
    save({
      display:String(display.id), widgetX:bounds.x, widgetY:bounds.y,
      widgetWidth:Math.min(32768, Math.max(200, bounds.width)),
      widgetHeight:Math.min(32768, Math.max(112, bounds.height))
    });
  }
  function changed() {
    if (!settled) return;
    cancel();
    if (!sameBounds(widget.getBounds(), settled)) timer = setTimeout(flush, 250);
  }
  function screensChanged() {
    if (!display || widget.isDestroyed()) return;
    const settings = getSettings();
    const next = resolveWidgetPlacement(settings, screen).display;
    if (next.id !== display.id || !sameBounds(next.workArea, display.workArea)) position(settings);
  }
  widget.on('move', changed);
  widget.on('resize', changed);
  screen.on('display-removed', screensChanged);
  screen.on('display-added', screensChanged);
  screen.on('display-metrics-changed', screensChanged);
  return {position, flush};
}

export function syncWidgetSettings(widget, previous, next, position, snoozing) {
  if (!previous || placementKeys.some(key => previous[key] !== next[key])) position(next);
  if (!previous || previous.opacity !== next.opacity) widget.setOpacity(next.opacity);
  if (!previous || previous.widget !== next.widget) {
    if (next.widget && !snoozing) widget.showInactive();
    else widget.hide();
  }
}
