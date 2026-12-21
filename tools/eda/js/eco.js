const pcbs = await eda.dmt_Pcb.getAllPcbsInfo();
const pcb = pcbs[0];
const tab = await eda.dmt_EditorControl.openDocument(pcb.uuid);
if (!tab) throw new Error('openDocument failed');
const ready = await eda.dmt_EditorControl.waitForDocumentReady(tab, 120000);
const before = await eda.pcb_PrimitiveComponent.getAll();
const des = c => c.getState_Designator ? c.getState_Designator() : undefined;
const setB = new Set(before.map(des));
const t0 = Date.now();
const ok = await eda.pcb_Document.importChanges(undefined, true);
const t1 = Date.now();
let after = await eda.pcb_PrimitiveComponent.getAll();
const setA = new Set(after.map(des));
return { pcb: { uuid: pcb.uuid, name: pcb.name }, tab, ready, importOk: ok, ms: t1 - t0,
  before: before.length, after: after.length,
  added: [...setA].filter(x => !setB.has(x)).sort(), removed: [...setB].filter(x => !setA.has(x)).sort() };
