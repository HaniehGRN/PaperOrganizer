import sanitizeHtml from 'sanitize-html';

const plainTextToHtml=(value:string)=>value.split(/\n{2,}/).map(paragraph=>`<p>${paragraph.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('\n','<br>')}</p>`).join('');

export function sanitizeRichText(value:string|null|undefined){
 const trimmed=value?.trim();
 if(!trimmed)return null;
 const html=/<\/?[a-z][\s\S]*>/i.test(trimmed)?trimmed:plainTextToHtml(trimmed);
 const safe=sanitizeHtml(html,{allowedTags:['p','strong','b','ul','li','br'],allowedAttributes:{},disallowedTagsMode:'discard',allowedSchemes:[]}).trim();
 return safe&&safe!=='<p></p>'?safe:null;
}
