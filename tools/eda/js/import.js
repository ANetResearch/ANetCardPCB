const a = __CLI__.args;
const file = await eda.sys_FileSystem.readFileFromFileSystem(a.src);
if (!file) throw new Error('read failed: ' + a.src);
const res = await eda.sys_FileManager.importProjectByProjectFile(
  file, 'JLCEDA Pro',
  { importOption: 'ImportDocument' },
  { operation: 'Offline Client Local Path', folderPath: a.dest, fileFormat: 'eprj3' }
);
return { size: file.size, name: file.name, res };
