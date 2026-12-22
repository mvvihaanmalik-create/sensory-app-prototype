import test from 'node:test';
import assert from 'node:assert/strict';
import { ZONES } from '../src/seatingData.js';
import { chairs } from '../src/seatPose.js';

test('every seat faces its own table from a unique chair inside its room',()=>{
  let tables=0;
  for(const room of Object.values(ZONES)){
    const positions=new Set();
    for(const tb of room.tables){
      tables++;
      const seats=chairs(tb);
      assert.equal(seats.length,tb.cap);
      assert.equal(seats.filter(s=>s.sign<0).length,tb.top);
      for(const s of seats){
        const key=[s.x,s.z].join();
        assert.ok(!positions.has(key));
        positions.add(key);
        assert.ok(s.x>0 && s.x<392 && s.z>0 && s.z<460);
        assert.ok(s.y>(tb.bar?44:34));
        const dx=tb.x+14+tb.w/2-s.x, dz=tb.y+14+tb.h/2-s.z;
        assert.ok(-Math.cos(s.yaw)*dz - Math.sin(s.yaw)*dx > 0);
        assert.ok(Math.abs(dz)>tb.h*.4);
      }
    }
  }
  assert.equal(tables,23);
});
