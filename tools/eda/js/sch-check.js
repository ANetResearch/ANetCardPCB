// Electrical rule check of the schematic, the BOM file and, with images: true, a picture of every sheet. Read-only.
const a = __CLI__.args, out = {};
const pages = await eda.dmt_Schematic.getAllSchematicPagesInfo();
const save = async (f, name) => f ? eda.sys_FileSystem.saveFileToFileSystem(a.dir, f, name) : false;
out.pages = pages.map(p => p.name);
let tab = await eda.dmt_EditorControl.openDocument(pages[0].uuid);
await eda.dmt_EditorControl.waitForDocumentReady(tab, 120000);
// The check reads computed data: wait until the documents are settled, then repeat until two runs agree.
await eda.sch_Document.waitForAllDocsConsistent();
let res = [], last = -1; out.runs = [];
const size = r => r.reduce((n, v) => n + ((v.primitives || []).length || 1), 0);
for (let i = 0; i < 6; i++) {
  await new Promise(r => setTimeout(r, 4000)); res = await eda.sch_Drc.check(true, false, true);
  out.runs.push(size(res)); if (i > 1 && size(res) === last) break; last = size(res);
}
out.total = res.length; out.items = res.map(v => typeof v === 'string' ? v : JSON.parse(JSON.stringify(v)));
out.bom = await save(await eda.sch_ManufactureData.getBomFile(a.name + '-BOM', 'csv'), a.name + '-BOM.csv');
if (a.images) for (const p of pages) {
  tab = await eda.dmt_EditorControl.openDocument(p.uuid); await eda.dmt_EditorControl.waitForDocumentReady(tab, 60000);
  await eda.dmt_EditorControl.activateDocument(tab); await eda.dmt_EditorControl.zoomToAllPrimitives(tab); await new Promise(r => setTimeout(r, 1200));
  await save(await eda.dmt_EditorControl.getCurrentRenderedAreaImage(tab), p.name + '.png');
}
return out;
