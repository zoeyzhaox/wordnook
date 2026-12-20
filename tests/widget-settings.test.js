import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import test from 'node:test';
import {resolveWidgetPlacement, syncWidgetSettings, trackWidgetBounds} from '../electron/widget-settings.js';

const primary = {id:1, workArea:{x:0, y:28, width:1280, height:772}};
const left = {id:2, workArea:{x:-1920, y:-100, width:1920, height:1080}};
const defaults = {widgetWidth:330, widgetHeight:432, widgetX:null, widgetY:null,
  widget:true, opacity:1, display:'primary', corner:'top-right'};

function setup(t, overrides = {}) {
  t.mock.timers.enable({apis:['setTimeout']});
  const settings = {...defaults, ...overrides};
  const changes = [];
  const screen = Object.assign(new EventEmitter(), {
    displays:[primary, left],
    getAllDisplays() { return this.displays; },
    getPrimaryDisplay() { return this.displays[0]; },
    getDisplayMatching(bounds) { return bounds.x < 0 && this.displays.includes(left) ? left : this.displays[0]; }
  });
  const widget = Object.assign(new EventEmitter(), {
    bounds:{x:0, y:0, width:330, height:432},
    getBounds() { return {...this.bounds}; },
    setBounds(bounds) {
      this.bounds = bounds;
      this.emit('move');
      this.emit('resize');
    },
    isDestroyed:() => false
  });
  const tracker = trackWidgetBounds(widget, screen, () => settings, patch => {
    changes.push(patch);
    Object.assign(settings, patch);
  });
  tracker.position(settings);
  return {screen, widget, settings, changes, tracker};
}

test('visibility, opacity and learning settings leave placement alone', () => {
  const calls = [];
  const widget = {
    setOpacity: () => calls.push('opacity'),
    hide: () => calls.push('hide'),
    showInactive: () => calls.push('show')
  };
  const settings = {...defaults, widgetX:36, widgetY:42};
  const apply = changes => syncWidgetSettings(widget,settings,{...settings,...changes},() => calls.push('position'),false);
  apply({accent:'en-GB', newLimit:5});
  apply({opacity:.9});
  apply({widget:false});
  syncWidgetSettings(widget,{...settings,widget:false},settings,() => calls.push('position'),false);
  assert.deepEqual(calls, ['opacity','hide','show']);
  apply({widgetWidth:400});
  apply({corner:'top-left'});
  apply({display:'other'});
  apply({widgetX:null,widgetY:null});
  assert.deepEqual(calls.slice(3), ['position','position','position','position']);
});

test('a cross-display drag and edge resize save one complete free placement', t => {
  const {widget, screen, settings, changes} = setup(t);
  assert.deepEqual(widget.bounds, {x:934, y:44, width:330, height:432});
  widget.bounds.x = -1780;
  widget.emit('move');
  t.mock.timers.tick(160);
  widget.bounds = {x:-1800, y:-60, width:920, height:870};
  widget.emit('resize');
  t.mock.timers.tick(160);
  assert.deepEqual(changes, []);
  t.mock.timers.tick(100);
  assert.deepEqual(changes, [{display:'2', widgetX:-1800, widgetY:-60, widgetWidth:920, widgetHeight:870}]);
  assert.deepEqual(resolveWidgetPlacement(settings, screen).bounds, widget.bounds);
  widget.emit('move');
  widget.emit('resize');
  t.mock.timers.tick(500);
  assert.equal(changes.length, 1);
});

test('resizing a default window releases the corner and flushes at quit', t => {
  const {widget, settings, tracker, changes, screen} = setup(t);
  widget.bounds.width = 200;
  widget.bounds.height = 112;
  widget.emit('resize');
  tracker.flush();
  t.mock.timers.tick(500);
  assert.deepEqual(changes, [{display:'1', widgetX:934, widgetY:44, widgetWidth:200, widgetHeight:112}]);
  assert.deepEqual(resolveWidgetPlacement(settings, screen).bounds, widget.bounds);
  tracker.position({...settings, widgetX:null, widgetY:null});
  assert.deepEqual(widget.bounds, {x:1064, y:44, width:200, height:112});
  t.mock.timers.tick(500);
  assert.equal(changes.length, 1);
});

test('temporary display changes keep the preferred position and size intact', t => {
  const {widget, screen, changes} = setup(t, {
    display:'2', widgetX:-1600, widgetY:-60, widgetWidth:1400, widgetHeight:900
  });
  const original = widget.getBounds();
  // Some window managers move the window before emitting the display event.
  widget.bounds.x = 0;
  widget.emit('move');
  screen.displays = [primary];
  screen.emit('display-removed', {}, left);
  assert.deepEqual(widget.bounds, primary.workArea);
  widget.emit('move');
  widget.emit('resize');
  t.mock.timers.tick(500);
  screen.displays.push({...left, workArea:{x:-1080, y:0, width:1080, height:1000}});
  screen.emit('display-added', {}, screen.displays[1]);
  assert.deepEqual(widget.bounds, {x:-1080, y:0, width:1080, height:900});
  screen.displays[1] = left;
  screen.emit('display-metrics-changed', {}, left, ['workArea']);
  assert.deepEqual(widget.bounds, original);
  t.mock.timers.tick(500);
  assert.deepEqual(changes, []);
});
