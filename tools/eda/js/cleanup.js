// Delete board-level primitives by ID (pours, regions, polylines, strings) inside one command group.
// args: { pours: [], regions: [], polylines: [], strings: [], fills: [], rebuild, label }
const a = __CLI__.args;
const pcb = (await eda.dmt_Pcb.getAllPcbsInfo())[0];
const tab = await eda.dmt_EditorControl.openDocument(pcb.uuid);
await eda.dmt_EditorControl.waitForDocumentReady(tab, 120000);
const kinds = { pours: eda.pcb_PrimitivePour, regions: eda.pcb_PrimitiveRegion, polylines: eda.pcb_PrimitivePolyline, strings: eda.pcb_PrimitiveString, fills: eda.pcb_PrimitiveFill };
const grp = await eda.pcb_Document.beginCommandGroup(a.label || 'cleanup');
const out = {}, errors = [];
try {
  for (const [k, cls] of Object.entries(kinds)) {
    const ids = a[k] || [];
    if (!ids.length) continue;
    const present = new Set(await cls.getAllPrimitiveId());
    const todo = ids.filter(id => present.has(id));
    const ok = todo.length ? await cls.delete(todo) : true;
    const left = new Set(await cls.getAllPrimitiveId());
    out[k] = { requested: ids.length, found: todo.length, deleted: todo.filter(id => !left.has(id)).length, ok, missing: ids.filter(id => !present.has(id)) };
  }
  await eda.pcb_Document.commitCommandGroup(grp.groupId);
  if (a.rebuild) { const t0 = Date.now(); await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); out.rebuildMs = Date.now() - t0; }
} catch (e) {
  errors.push(String(e && e.message || e));
  await eda.pcb_Document.rollbackCommandGroup(grp.groupId);
}
const saved = await eda.pcb_Document.save();
return { out, errors, saved };
