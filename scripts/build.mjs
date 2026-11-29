import {cp,mkdir,rm,writeFile} from 'node:fs/promises';
await rm('dist',{recursive:true,force:true});
await mkdir('dist/apps',{recursive:true});
await cp('apps/web','dist/apps/web',{recursive:true});
await mkdir('dist/packages/core',{recursive:true});
await cp('packages/core/src','dist/packages/core/src',{recursive:true});
await writeFile('dist/index.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=/apps/web/"><title>Orbit</title><a href="/apps/web/">Open Orbit</a></html>');
