const a = __CLI__.args;
const pcb = (await eda.dmt_Pcb.getAllPcbsInfo())[0];
const tab = await eda.dmt_EditorControl.openDocument(pcb.uuid);
await eda.dmt_EditorControl.waitForDocumentReady(tab, 120000);
await eda.dmt_EditorControl.activateDocument(tab);
const z = await eda.pcb_Document.zoomToBoardOutline();
await new Promise(r => setTimeout(r, 1500));
const img = await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tab);
let saved = false, size = 0, type = '';
if (img) { size = img.size; type = img.type; saved = await eda.sys_FileSystem.saveFileToFileSystem(a.dir, img, a.name); }
let drc = null; try { drc = await eda.pcb_Drc.check(true, false, false); } catch (e) { drc = 'ERR ' + e.message; }
return { tab, zoom: z, size, type, saved, drcPass: drc };
