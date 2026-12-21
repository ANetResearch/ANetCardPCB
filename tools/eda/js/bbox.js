const all = await eda.pcb_PrimitiveComponent.getAll();
const want = new Set(__CLI__.args.des); const out = {};
for (const c of all) { const d = c.getState_Designator(); if (!want.has(d)) continue;
  const b = await eda.pcb_Primitive.getPrimitivesBBox([c.getState_PrimitiveId()]);
  out[d] = { x: c.getState_X(), y: c.getState_Y(), r: c.getState_Rotation(), layer: c.getState_Layer(), bbox: b }; }
return out;
