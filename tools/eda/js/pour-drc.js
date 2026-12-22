// Rebuild every pour, save, and run the native DRC. Items are grouped by rule and object types; positions in mm.
const pcb = (await eda.dmt_Pcb.getAllPcbsInfo())[0];
const tab = await eda.dmt_EditorControl.openDocument(pcb.uuid);
await eda.dmt_EditorControl.waitForDocumentReady(tab, 120000);
const t0 = Date.now(), out = {};
out.lines = (await eda.pcb_PrimitiveLine.getAllPrimitiveId()).length; out.vias = (await eda.pcb_PrimitiveVia.getAllPrimitiveId()).length;
const l = await eda.pcb_PrimitivePour.rebuildAllCopperRegions(); out.rebuilt = l && l.length; out.rebuildMs = Date.now() - t0;
out.saved = await eda.pcb_Document.save();
const res = await eda.pcb_Drc.checkDetailed({ includeGroups: false });
const comps = await eda.pcb_PrimitiveComponent.getAll(), byId = new Map(comps.map(c => [c.getState_PrimitiveId(), c.getState_Designator()]));
const owner = id => { if (!id) return ''; let best = '', n = 0; for (const [k, d] of byId) if (id.startsWith(k) && k.length > n) { best = d; n = k.length; } return best || id; };
const g = {}; out.total = (res.violations || []).length;
for (const v of res.violations || []) { const k = [v.ruleName, v.obj1Type, v.obj2Type].join(' | '); (g[k] = g[k] || []).push([owner(v.obj1), owner(v.obj2), v.layerIds, v.position ? +(v.position.x * .0254).toFixed(2) : null, v.position ? +(v.position.y * .0254).toFixed(2) : null, v.netName || v.net || '']); }
out.sample = (res.violations || [])[0];
out.groups = Object.fromEntries(Object.entries(g).map(([k, v]) => [k, { n: v.length, items: v.slice(0, __CLI__.args.max || 8) }]));
return out;
