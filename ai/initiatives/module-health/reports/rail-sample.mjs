import fs from 'node:fs';
const template=fs.readFileSync('tests/engineering-modularization/entity-panel.test.ts','utf8');
const target='tests/tooling/module-health-rail.test.ts';
const source=template.slice(0,template.indexOf("it('opens a read-only"))+template.slice(template.indexOf("it('fills an editing Rail"));
if(!source.includes("it('fills an editing Rail"))throw Error('fixture changed');
fs.writeFileSync(target,source
.replace("    root.querySelector<HTMLButtonElement>", "    const t0=performance.now();\n    root.querySelector<HTMLButtonElement>")
.replace("    expect(ctrl.workbench.activeExplorerType)", "    const switchMs=performance.now()-t0;\n    expect(ctrl.workbench.activeExplorerType)")
.replace("    const reads = read.mock.calls.length;",`    const readyMs=performance.now()-t0;
    const saved=find('characterVariants','default');
    const reads=read.mock.calls.length, indexes=index.mock.calls.length;
    const observer=new MutationObserver(()=>{});observer.observe(root,{subtree:true,childList:true});`)
.replace("    expect(read).toHaveBeenCalledTimes(reads);",`    const changes=observer.takeRecords();observer.disconnect();
    console.log('RAIL',JSON.stringify({switchMs,readyMs,reads,indexes,newReads:read.mock.calls.length-reads,newIndexes:index.mock.calls.length-indexes,same:saved===find('characterVariants','default'),removed:changes.reduce((s,r)=>s+r.removedNodes.length,0),added:changes.reduce((s,r)=>s+r.addedNodes.length,0)}));
    expect(read).toHaveBeenCalledTimes(reads);`),{flag:'wx'});
