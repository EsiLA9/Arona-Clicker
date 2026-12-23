/** One owned CSSOM entry per Document. Each mounted plan leases shared semantic
 * blocks; losing the last reference removes the corresponding rule. No instance
 * id, source id, resource text or author data becomes a selector. */
type Fields = Readonly<Record<string, string>>;
type SheetMode = 'adopted'|'style';
interface Block { readonly id:string; readonly key:string; readonly rule:CSSRule; refs:number; declarations:number; }

const documents = new WeakMap<Document,ThemeSheet>();
const parts = ['body','muted','icon','edge'] as const;
const roleName = /^(?:primary|primary-strong|bg|bg-alt|panel|panel-light|text|muted|line|active|highlight|success|warning|danger|accent|player-bubble|npc-bubble|icon|edge)$/;
const fixed = new Set([
  '--cyan','--primary','--ac-primary','--theme-primary','--ac-primaryStrong','--ink-strong',
  '--canvas','--bg','--ac-bg','--bg-alt','--ac-bgAlt','--panel','--ac-panel','--surface',
  '--panel-light','--ac-panelAlt','--ink','--text','--ac-text','--muted','--text-dim','--ac-muted','--ac-textDim',
  '--line','--ac-line','--ac-border','--ac-active','--ac-highlight','--lime','--success','--ac-success',
  '--orange','--warning','--ac-warning','--danger','--ac-danger','--accent','--theme-accent','--ac-accent',
  '--player-bubble','--ac-playerBubble','--npc-bubble','--ac-npcBubble','--primary-rgb','--ac-primary-rgb',
  '--ac-playerBubbleText','--ac-npcBubbleText','--hero-gradient','--ui-warning','--ui-danger','--ui-success',
]);
/** Static selectors in next-surfaces.css consume only these longhands. */
export const paintFields = new Set([
  'background-color','background-image','background-position','background-size','background-repeat','background-attachment',
  'background-blend-mode','border-radius','border-color','box-shadow','color','box-decoration-break',
]);
export function paintVar(property:string) {
  if(!paintFields.has(property))throw Error('Unregistered Next paint field: '+property);
  return '--ac-next-paint-'+property;
}
/** Shared scopes never publish paint, part or specialized renderer variables. */
export function isSemanticThemeVariable(key:string) {
  return fixed.has(key)||key.startsWith('--theme-node-')&&roleName.test(key.slice(13))
    || /^--theme-palette-[1-6]$/.test(key)
    || /^--(?:ink|muted)-on-(?:primary|cyan|panel|panel-light|canvas|active|highlight|npc-bubble|player-bubble)$/.test(key)
    || /^--ui-button-(?:bg|text|line)(?:-(?:active|hover|disabled))?$/.test(key);
}
function allowedVariable(key:string) {
  return isSemanticThemeVariable(key)
    || /^--ac-next-native-(?:default|inactive|hover|active|disabled)-(?:bg|(?:body|muted|icon|edge)-(?:ink|plate))$/.test(key)
    || parts.some(p=>key==='--next-surface-'+p+'-ink'||key==='--next-surface-'+p+'-plate')
    || /^--ac-next-graph-(?:fill|edge|ring|icon|label|badge|check|badge-edge|icon-plate|label-plate)$/.test(key)
    || key.startsWith('--ac-next-paint-')&&paintFields.has(key.slice(16));
}
/** CSSOM serialization receives only values compiled from the trusted color,
 * picture and geometry contracts. Reject raw declaration syntax outside quoted
 * resource URLs; a URL containing ; or {} remains valid inside its escaped string. */
function safeValue(value:string) {
  if(!value)return false;
  // Plain CSS values (colours, geometry, gradients) need only the browser's
  // native regex scan. The exceptional ASCII characters determine quoting,
  // escaping and declaration safety; ordinary code points cannot change them.
  const special=/[\u0000-\u001f\u007f"'\\;{}!]/g;
  let quote='',escapedAt=-1,match:RegExpExecArray|null;
  while((match=special.exec(value))!==null){
    const c=match[0],code=c.charCodeAt(0);
    // Control characters are invalid even when an immediately preceding slash
    // appears to escape them. Outside quotes slashes never escape punctuation.
    if(code<=31||code===127)return false;
    if(match.index===escapedAt)continue;
    if(quote){
      if(c==='\\')escapedAt=match.index+1;
      else if(c===quote)quote='';
    }else if(c==='"'||c==="'")quote=c;
    else if(c===';'||c==='{'||c==='}'||c==='!')return false;
  }
  // A trailing escape can only occur inside a still-open quote.
  return !quote;
}
export function validateCssValue(key:string,value:string){
  if(!safeValue(value))throw Error('Invalid Next theme value: '+key);
}
export function validateThemeValue(key:string,value:string){
  if(!allowedVariable(key))throw Error('Invalid Next theme value: '+key);
  validateCssValue(key,value);
}
class ThemeSheet {
  readonly blocks=new Map<string,Block>();
  mode?:SheetMode;
  sheet?:CSSStyleSheet;
  element?:HTMLStyleElement;
  private serial=0;
  private readonly views=new Map<string,number>();
  constructor(readonly document:Document){}
  private open():CSSStyleSheet {
    if(this.sheet)return this.sheet;
    const doc=this.document;
    if(doc.defaultView && 'adoptedStyleSheets' in doc) {
      let sheet:CSSStyleSheet|undefined;
      try {
        sheet=new doc.defaultView.CSSStyleSheet();
        sheet.insertRule(':where([data-next-rule]) {}');
        sheet.deleteRule(0);
        doc.adoptedStyleSheets=[...doc.adoptedStyleSheets,sheet];
        if(!doc.adoptedStyleSheets.includes(sheet))throw Error('adopt failed');
        this.mode='adopted';this.sheet=sheet;return sheet;
      } catch {
        if(sheet&&doc.adoptedStyleSheets?.includes(sheet))
          doc.adoptedStyleSheets=doc.adoptedStyleSheets.filter(s=>s!==sheet);
      }
    }
    const style=doc.createElement('style');style.setAttribute('data-next-theme-sheet','');
    try{
      (doc.head??doc.documentElement).append(style);
      if(!style.sheet)throw Error('Next dynamic styles disabled');
      style.sheet.insertRule(':where([data-next-rule]) {}');
      style.sheet.deleteRule(0);
      this.mode='style';this.element=style;this.sheet=style.sheet;return this.sheet;
    }catch(error){style.remove();throw error;}
  }
  private close() {
    if(this.mode==='adopted'&&this.sheet)
      this.document.adoptedStyleSheets=this.document.adoptedStyleSheets.filter(s=>s!==this.sheet);
    this.element?.remove();
    this.sheet=undefined;this.mode=undefined;this.element=undefined;
  }
  acquire(fields:Fields,view:string):Block {
    const entries=Object.entries(fields).sort(([a],[b])=>a.localeCompare(b));
    const key=JSON.stringify(entries);
    let block=this.blocks.get(key);
    if(!block){
      for(const [prop,value] of entries){
        validateThemeValue(prop,value);
      }
      const id='n'+(++this.serial).toString(36);
      const selector='[data-next-rule~="'+id+'"]';
      const sheet=this.open();
      const index=sheet.cssRules.length;
      try {
        // Only trusted compiler variables and compiler-generated keys. Never
        // interpolate unescaped selector text. Existing sheets remain untouched.
        sheet.insertRule(selector+'{'+entries.map(([p,v])=>p+':'+v+';').join('')+'}',index);
        const rule=sheet.cssRules[index] as CSSStyleRule;
        if(!rule?.style||entries.some(([p])=>!rule.style.getPropertyValue(p)))throw Error('Browser discarded Next theme rule');
        block={id,key,rule,refs:0,declarations:entries.length};
        this.blocks.set(key,block);
      }catch(error){
        if(sheet.cssRules.length>index)sheet.deleteRule(index);
        if(!this.blocks.size)this.close();
        throw error;
      }
    }
    block.refs++;
    this.views.set(view,(this.views.get(view)??0)+1);
    return block;
  }
  release(block:Block,view:string){
    // If CSSOM throws, the old binding still owns this reference and may
    // retry after rollback. Never decrement counters before a failed delete.
    if(block.refs===1){
      const sheet=this.sheet!;
      const index=Array.from(sheet.cssRules).indexOf(block.rule);
      if(index!==-1)sheet.deleteRule(index);
      this.blocks.delete(block.key);
    }
    const viewRefs=this.views.get(view)!;
    if(viewRefs<=1)this.views.delete(view);else this.views.set(view,viewRefs-1);
    block.refs--;
    if(!this.blocks.size)this.close();
  }
  metrics(){
    return {mode:this.mode??'none',sheets:this.sheet?1:0,rules:this.blocks.size,
      declarations:[...this.blocks.values()].reduce((n,b)=>n+b.declarations,0),
      refs:[...this.blocks.values()].reduce((n,b)=>n+b.refs,0),views:this.views.size};
  }
}
const manager=(doc:Document)=>{
  let result=documents.get(doc);
  if(!result){result=new ThemeSheet(doc);documents.set(doc,result);}
  return result;
};
export interface ThemeRuleBinding {
  readonly view:string;
  readonly document:Document;
  readonly blocks:readonly Block[];
  readonly signature:string;
  release():void;
}
export function bindThemeRules(doc:Document,view:string,groups:readonly Fields[],previous?:ThemeRuleBinding):ThemeRuleBinding|undefined{
  const populated=groups.filter(g=>Object.keys(g).length);
  if(!populated.length)return undefined;
  const signature=JSON.stringify(populated);
  if(previous?.document===doc&&previous.view===view&&previous.signature===signature)return previous;
  const owner=manager(doc),blocks:Block[]=[];
  try{
    for(const group of populated)blocks.push(owner.acquire(group,view));
  }catch(error){for(const block of blocks)owner.release(block,view);throw error;}
  const pending=[...blocks];
  return {view,document:doc,blocks,signature,release(){
    while(pending.length){owner.release(pending[0],view);pending.shift();}
  }};
}
export function nextThemeSheetMetrics(doc:Document){
  return documents.get(doc)?.metrics()??{mode:'none',sheets:0,rules:0,declarations:0,refs:0,views:0};
}
