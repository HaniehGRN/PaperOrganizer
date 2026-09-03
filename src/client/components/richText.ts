import DOMPurify from 'dompurify';

const escape=(value:string)=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

export function sanitizeRichText(value:string|null|undefined){
 const trimmed=value?.trim();
 if(!trimmed)return '';
 const html=/<\/?[a-z][\s\S]*>/i.test(trimmed)?trimmed:trimmed.split(/\n{2,}/).map(paragraph=>`<p>${escape(paragraph).replaceAll('\n','<br>')}</p>`).join('');
 return DOMPurify.sanitize(html,{ALLOWED_TAGS:['p','strong','b','ul','li','br'],ALLOWED_ATTR:[]});
}
