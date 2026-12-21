const MIL = v => v / 0.0254;
const all = await eda.pcb_PrimitiveComponent.getAll();
const sw2 = all.find(c => c.getState_Designator() === 'SW2');
const id = sw2.getState_PrimitiveId();
const byId = new Map(all.map(c => [c.getState_PrimitiveId(), c.getState_Designator()]));
const owner = x => byId.get(x) || x;
async function conflicts() {
  const res = await eda.pcb_Drc.checkDetailed({ includeGroups: false });
  const s = new Set();
  for (const v of res.violations || []) if (v.ruleName === 'otherClearance' && String(v.obj1).startsWith(id)) s.add(owner(v.obj2));
  return [...s].sort();
}
const out = {};
for (const x of __CLI__.args.xs) {
  await eda.pcb_PrimitiveComponent.modify(id, { x: MIL(x) });
  out[x] = await conflicts();
}
await eda.pcb_PrimitiveComponent.modify(id, { x: MIL(__CLI__.args.final) });
await eda.pcb_Document.save();
return out;
