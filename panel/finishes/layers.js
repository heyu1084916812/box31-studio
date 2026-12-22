// Ordered edits belong to one layer and one source. Keep this independent of
// the DOM and preserve layer identity while an Illustrator capture is pending.
(function (B) {
  'use strict';
  B.createFinishLayers = function (defaults) {
    let serial = 0, active = 0;
    const create = values => ({
      id: ++serial, values: { ...defaults, ...values }, tones: new Map(), edits: [], hidden: false,
    });
    const layers = [create()];
    const current = () => layers[active];
    const scopedEdits = (layer, source) => layer.edits.filter(edit => edit.source === source);
    const additions = (layer, source) => scopedEdits(layer, source).filter(e => !e.erase).map(e => e.area);

    function select(index) {
      if (!layers[index]) throw RangeError('Unknown finish layer');
      active = index;
      return current();
    }
    function add(values) {
      layers.push(create(values));
      return select(layers.length - 1);
    }
    function remove() {
      layers.splice(active, 1);
      if (!layers.length) layers.push(create());
      return select(Math.min(active, layers.length - 1));
    }
    function move(offset) {
      const next = active + offset;
      if (!layers[next]) return false;
      [layers[next], layers[active]] = [layers[active], layers[next]];
      active = next;
      return true;
    }
    function record(source, area, erase) {
      current().edits.push({ source, area, erase });
    }
    function undo(source, erase) {
      const { edits } = current();
      for (let i = edits.length - 1; i >= 0; i--) {
        if (edits[i].source === source && edits[i].erase === erase) {
          edits.splice(i, 1);
          break;
        }
      }
    }
    function clear(source) {
      const layer = current();
      layer.edits = layer.edits.filter(e => e.source !== source);
    }
    return {
      layers, current, select, add, remove, move, scopedEdits, additions, record, undo, clear,
      get active() { return active; },
    };
  };
})(globalThis.Box31);
