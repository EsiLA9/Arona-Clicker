import {build} from 'vite'
import {readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
const out=resolve('.test-artifacts/afterclass-phase4/build'),entry='prototypes/afterclass/index.html'
await build({configFile:false,root:process.cwd(),publicDir:false,base:'./',build:{outDir:out,emptyOutDir:false,modulePreload:false,rollupOptions:{input:entry},cssCodeSplit:false}})
const path=join(out,entry)
let html=await readFile(path,'utf8')
const read=url=>readFile(join(path,'..',url),'utf8')
const js=html.match(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/),css=html.match(/<link\b[^>]*href="([^"]+\.css)"[^>]*>/)
if(!js||!css)throw Error('Missing built demo script/style')
const source=await read(js[1]),style=await read(css[1])
html=html.replace(js[0],'').replace(css[0],()=>'<style>'+style+'</style>').replace('</body>',()=>'<script type="module">'+source.replace(/<\/script/gi,'<\\/script')+'</script></body>')
await writeFile('prototypes/afterclass/AronaClicker.html',html)
console.log('Offline page: prototypes/afterclass/AronaClicker.html')