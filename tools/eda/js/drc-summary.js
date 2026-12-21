// Native DRC: counts per rule, plus keep-out and clearance items mapped to designators.
const res = await eda.pcb_Drc.checkDetailed({ includeGroups: false });
const all = await eda.pcb_PrimitiveComponent.getAll();
const byId = new Map(all.map(c => [c.getState_PrimitiveId(), c.getState_Designator()]));
const owner = (id, type) => { if (!id) return id; if (byId.has(id)) return byId.get(id);
  if (type && /Outline|Region|Plane|Pour/.test(type) && !/Slot/.test(type)) return type;
  let best = null, bl = 0;
  for (const [k, d] of byId) if (id.startsWith(k) && k.length > bl) { best = d; bl = k.length; } return best || id; };
const counts = {}, items = {};
for (const v of res.violations || []) {
  counts[v.ruleName] = (counts[v.ruleName] || 0) + 1;
  if (v.ruleName === 'Connection') continue;
  const k = v.ruleName;
  (items[k] = items[k] || []).push({ a: owner(v.obj1, v.obj1Type), at: v.obj1Type, b: owner(v.obj2, v.obj2Type), bt: v.obj2Type, layer: v.layerIds,
    mm: v.position ? [+(v.position.x * 0.0254).toFixed(2), +(v.position.y * 0.0254).toFixed(2)] : null });
}
const pass = await eda.pcb_Drc.check(true, false, false);
return { pass, total: (res.violations || []).length, counts, items };
