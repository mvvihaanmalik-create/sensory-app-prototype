// Shared by the furniture and camera. An index identifies a viewpoint, never
// a booked chair. Walk clockwise, starting on the side facing into the room.
export function chairs(tb) {
  const x = tb.x + 14 + tb.w / 2, z = tb.y + 14 + tb.h / 2;
  const seats = [];
  const first = z >= 230 ? 1 : -1;
  for (const sign of [first, -first]) {
    const count = sign === 1 ? tb.bottom : tb.top;
    for (let j = 0; j < count; j++) {
      const i = sign > 0 ? count - j - 1 : j;
      const sx = x + tb.w * ((i + .5) / count - .5);
      const sz = z + sign * (tb.h * .4 + 9);
      // Face the place setting with a slight turn toward the center.
      const turn = Math.atan2(x - sx, Math.abs(z - sz)) * .22;
      seats.push({ x: sx, z: sz, sign, y: tb.bar ? 63 : 54,
        yaw: (sign > 0 ? 0 : Math.PI) - sign * turn, pitch: -.28 });
    }
  }
  return seats;
}
