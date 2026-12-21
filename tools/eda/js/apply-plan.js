// Apply a placement plan (mm, board origin lower-left) to the open PCB. Units in the API are mil.
const { plan, clearRouting } = __CLI__.args;
const MIL = v => v / 0.0254;
const pcb = (await eda.dmt_Pcb.getAllPcbsInfo())[0];
const tab = await eda.dmt_EditorControl.openDocument(pcb.uuid);
await eda.dmt_EditorControl.waitForDocumentReady(tab, 120000);
const all = await eda.pcb_PrimitiveComponent.getAll();
const byDes = new Map(all.map(c => [c.getState_Designator(), c]));
const grp = await eda.pcb_Document.beginCommandGroup(__CLI__.args.label || 'placement');
const applied = [], missing = [], errors = [];
try {
  for (const it of plan) {
    const c = byDes.get(it.des);
    if (!c) { missing.push(it.des); continue; }
    const id = c.getState_PrimitiveId();
    const props = { layer: it.layer };
    if (typeof it.rot === 'number') props.rotation = it.rot;
    if (it.mode === 'origin') { props.x = MIL(it.x); props.y = MIL(it.y); }
    await eda.pcb_PrimitiveComponent.modify(id, props);
    if (it.mode === 'bboxcenter') {
      const b = await eda.pcb_Primitive.getPrimitivesBBox([id]);
      const cur = await eda.pcb_PrimitiveComponent.get(id);
      const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;
      await eda.pcb_PrimitiveComponent.modify(id, { x: cur.getState_X() + MIL(it.x) - cx, y: cur.getState_Y() + MIL(it.y) - cy });
    }
    const r = await eda.pcb_PrimitiveComponent.get(id);
    applied.push({ des: it.des, x: +(r.getState_X() * 0.0254).toFixed(3), y: +(r.getState_Y() * 0.0254).toFixed(3), rot: r.getState_Rotation(), layer: r.getState_Layer() });
  }
  if (clearRouting) await eda.pcb_Document.clearRouting('all');
  await eda.pcb_Document.commitCommandGroup(grp.groupId);
} catch (e) {
  errors.push(String(e && e.message || e));
  await eda.pcb_Document.rollbackCommandGroup(grp.groupId);
}
const planned = new Set(plan.map(p => p.des));
const unplanned = (await eda.pcb_PrimitiveComponent.getAll()).filter(c => !planned.has(c.getState_Designator()))
  .map(c => ({ des: c.getState_Designator(), x: +(c.getState_X() * 0.0254).toFixed(2), y: +(c.getState_Y() * 0.0254).toFixed(2), layer: c.getState_Layer() }));
const saved = await eda.pcb_Document.save();
return { applied: applied.length, missing, errors, unplanned, saved, sample: applied.filter(a => ['SW1','SW2','SW4','LCD1','J2','SW3','U1','MOTOR','COB','POWER','Speaker'].includes(a.des)) };
