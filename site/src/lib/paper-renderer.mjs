// Bounded static Markdown/TeX renderer. No source HTML, live source links or images.
import MarkdownIt from 'markdown-it';
import katex from 'katex';
const MAX_SOURCE=100000,MAX_TEX=4096,MAX_MATH=500;
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function escaped(s,i){let n=0;while(i>0&&s[--i]==='\\')n++;return n%2===1;}
function stripFrontmatter(source){
  if(!source.startsWith('---\n')&&!source.startsWith('---\r\n'))return {body:source,frontmatter:null};
  const m=source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if(!m)return {body:source,frontmatter:null};
  return {body:source.slice(m[0].length),frontmatter:m[1]};
}
function inlineMath(state,silent){
  const start=state.pos,s=state.src;
  if(s[start]!=='$'||s[start+1]==='$'||escaped(s,start))return false;
  if(start>0&&/[A-Za-z0-9]/.test(s[start-1]))return false;
  for(let end=start+1;end<state.posMax&&s[end]!=='\n';end++){
    if(s[end]!=='$'||escaped(s,end))continue;
    if(s[end+1]==='$'||end===start+1)return false;
    const expr=s.slice(start+1,end);
    if(!expr.trim())return false;
    if(/[\u3000-\u303f\uff00-\uffef\u4e00-\u9fff]/.test(expr)&&!/\\text(?:rm|bf|it)?\s*\{/.test(expr))return false;
    if(!silent){const token=state.push('reader_math_inline','math',0);token.content=expr;token.markup='$';}
    state.pos=end+1;return true;
  }
  return false;
}
function blockMath(state,start,end,silent){
  const line=n=>state.src.slice(state.bMarks[n]+state.tShift[n],state.eMarks[n]);
  const first=line(start);
  if(state.sCount[start]-state.blkIndent>=4||!first.startsWith('$$'))return false;
  if(silent)return true;
  let expression,after;
  const tail=first.slice(2);
  if(tail.endsWith('$$')&&tail.length>2){expression=tail.slice(0,-2);after=start+1;}
  else{
    const parts=[tail];let closed=false;
    for(let n=start+1;n<end;n++){
      const row=line(n);
      if(row.endsWith('$$')&&!escaped(row,row.length-2)){parts.push(row.slice(0,-2));after=n+1;closed=true;break;}
      parts.push(row);
    }
    if(!closed)throw Error('Unclosed display math at line '+(start+1));
    expression=parts.join('\n');
  }
  if(!expression.trim())throw Error('Empty display math');
  const token=state.push('reader_math_block','math',0);token.block=true;token.content=expression;token.map=[start,after];token.markup='$$';state.line=after;return true;
}
const denied=/\\(?:def|gdef|edef|xdef|let|futurelet|global|newcommand|renewcommand|providecommand|csname|expandafter|noexpand|href|url|includegraphics|htmlClass|htmlId|htmlStyle|htmlData|style|class|id|require|write|input|openout|read|catcode)(?![a-zA-Z])/i;
export function renderMath(expression,display=false){
  if(typeof expression!=='string'||!expression.trim()||expression.length>MAX_TEX||denied.test(expression))throw Error('Unsafe or unsupported TeX expression');
  const output=katex.renderToString(expression,{displayMode:display,output:'mathml',throwOnError:true,strict:'error',trust:false,maxExpand:200,maxSize:20,macros:{}});
  if(!/<math(?:\s|>)/.test(output)||/<(?:script|iframe|object|embed|img|svg|a)(?:\s|>)/i.test(output)||/\s(?:href|src|xlink:href|on[a-z]+)\s*=/i.test(output))throw Error('Unexpected active math markup');
  return '<'+(display?'div':'span')+' class="reader-math-'+(display?'block':'inline')+'">'+output+'</'+(display?'div':'span')+'>';
}
function parser(){
  const md=new MarkdownIt({html:false,linkify:false,typographer:false,breaks:false,maxNesting:20});
  md.disable(['image','link','autolink','linkify'],true);
  md.inline.ruler.before('escape','reader_math_inline',inlineMath);
  md.block.ruler.before('lheading','reader_math_block',blockMath,{alt:['paragraph','reference','blockquote','list']});
  md.renderer.rules.reader_math_inline=(tokens,i)=>renderMath(tokens[i].content,false);
  md.renderer.rules.reader_math_block=(tokens,i)=>renderMath(tokens[i].content,true)+'\n';
  md.renderer.rules.link_open=()=>'<span class="reader-disabled-link">';
  md.renderer.rules.link_close=()=>'</span>';
  md.renderer.rules.image=(tokens,i)=>escape(tokens[i].content||'');
  return md;
}
export function renderPaper(source,expectedTitle){
  if(typeof source!=='string'||source.length>MAX_SOURCE)throw Error('Source size limit');
  const {body,frontmatter}=stripFrontmatter(source);
  const md=parser(),env={},tokens=md.parse(body,env);
  if(tokens[0]?.type==='heading_open'&&tokens[0].tag==='h1'&&tokens[2]?.type==='heading_close'){
    if(expectedTitle&&!frontmatter&&tokens[1]?.content!==expectedTitle)throw Error('Source title mismatch');
    tokens.splice(0,3);
  }else if(expectedTitle&&!frontmatter){
    throw Error('Source title mismatch');
  }
  const headings=[],math=[];
  function inspect(token){
    if(token.type==='reader_math_inline'||token.type==='reader_math_block'){
      math.push({tex:token.content,display:token.type==='reader_math_block'});
      if(math.length>MAX_MATH)throw Error('Math count limit');
    }
    for(const child of token.children??[])inspect(child);
  }
  for(let i=0;i<tokens.length;i++){
    const token=tokens[i];
    if(token.type==='heading_open'){
      if(token.tag==='h1'){token.tag='h2';tokens[i+2].tag='h2';}
      const id='section-'+(headings.length+1);
      token.attrSet('id',id);headings.push({id,title:tokens[i+1]?.content??'',level:Number(token.tag.slice(1))});
    }
    inspect(token);
  }
  const html=md.renderer.render(tokens,md.options,env);
  if(/<(?:script|iframe|object|embed|img|svg|a|form|input|video|audio)(?:\s|>)/i.test(html)||/<[^>]+\s(?:href|src|xlink:href|on[a-z]+)\s*=/i.test(html))throw Error('Unexpected active manuscript markup');
  return {html,headings,math,inlineCount:math.filter(x=>!x.display).length,displayCount:math.filter(x=>x.display).length};
}
