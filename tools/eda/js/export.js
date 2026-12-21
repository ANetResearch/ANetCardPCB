const a = __CLI__.args;
const f = await eda.sys_FileManager.getProjectFile(a.name, undefined, 'epro2');
if (!f) throw new Error('getProjectFile returned undefined');
const ok = await eda.sys_FileSystem.saveFileToFileSystem(a.dir, f, f.name);
if (!ok) throw new Error('saveFileToFileSystem returned false');
return { name: f.name, size: f.size };
