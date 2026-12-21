const res = await eda.pcb_Drc.checkDetailed({ includeGroups: false });
const all = await eda.pcb_PrimitiveComponent.getAll();
const byId = new Map(all.map(c => [c.getState_PrimitiveId(), c.getState_Designator()]));
const owner = id => { if (byId.has(id)) return byId.get(id); let best = null, bl = 0; for (const [k, d] of byId) if (id && id.startsWith(k) && k.length > bl) { best = d; bl = k.length; } return best || id; };
const rows = [];
for (const v of res.violations || []) {
  if (v.ruleName !== 'otherClearance') continue;
  rows.push({ region: owner(v.obj1) + (v.obj1Type === 'Prohibited Region' ? '' : '(' + v.obj1Type + ')'), other: owner(v.obj2) + '(' + v.obj2Type + ')', layer: v.layerIds, at_mm: [+(v.position.x * 0.0254).toFixed(2), +(v.position.y * 0.0254).toFixed(2)] });
}
const agg = {};
for (const r of rows) { const k = r.region + ' | L' + r.layer.join(','); (agg[k] = agg[k] || []).push(r.other.replace('(Device)', '')); }
return agg;
