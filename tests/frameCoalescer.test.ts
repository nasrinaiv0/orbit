import test from 'node:test';
import assert from 'node:assert/strict';
import {createFrameCoalescer} from '../packages/core/src/frameCoalescer.js';
function setup() {
  let nextId = 0;
  const callbacks = new Map<number, () => void>();
  const values: number[] = [];
  const queue = createFrameCoalescer<number>(value => values.push(value), {
    request(callback) { const id = ++nextId; callbacks.set(id, callback); return id; },
    cancel(id) { callbacks.delete(id); }
  });
  function frame() { const work = [...callbacks.values()]; callbacks.clear(); work.forEach(callback => callback()); }
  return {queue,callbacks,values,frame};
}
test('Gesture samples coalesce into one latest-value update per frame', () => {
  const {queue,callbacks,values,frame} = setup();
  for (let i=0;i<200;i++) queue.push(i);
  assert.equal(callbacks.size, 1); assert.equal(values.length, 0);
  frame(); assert.equal(values.length, 1); assert.equal(values[0],199); assert.equal(callbacks.size,0);
  frame(); assert.equal(values.length,1);
});
test('Pointer release flushes the latest sample; cancellation discards it', () => {
  const {queue,callbacks,values,frame} = setup();
  queue.push(1); queue.push(2); queue.flush();
  assert.equal(values[0],2); assert.equal(callbacks.size,0);
  queue.push(3); queue.discard(); frame(); assert.equal(values.length,1); assert.equal(callbacks.size,0);
  queue.push(4); frame(); assert.equal(values[1],4);
});
test('Sustained gesture burst has bounded callback count and no idle work', () => {
  const {queue, callbacks, values, frame} = setup();
  const frames = 1000, samplesPerFrame = 200;
  const start = performance.now();
  for (let i=0; i<frames; i++) {
    for (let j=0; j<samplesPerFrame; j++) queue.push(i*samplesPerFrame+j);
    assert.equal(callbacks.size,1);
    frame();
  }
  const durationMs = performance.now() - start;
  assert.equal(values.length,frames);
  assert.equal(values.at(-1),frames*samplesPerFrame-1);
  assert.equal(callbacks.size,0);
  for (let i=0;i<100;i++) frame();
  assert.equal(values.length,frames);
  console.log(JSON.stringify({benchmark:'synthetic scheduler CPU work, not actual display FPS',samples:frames*samplesPerFrame,appliedUpdates:values.length,idleCallbacks:callbacks.size,durationMs}));
});
