import { useEffect } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Bold, List } from 'lucide-react';
import { sanitizeRichText } from './richText';

export function RichTextEditor({value,onChange}:{value:string;onChange:(value:string)=>void}){
 const editor=useEditor({extensions:[StarterKit.configure({heading:false,blockquote:false,code:false,codeBlock:false,horizontalRule:false})],content:sanitizeRichText(value),editorProps:{attributes:{class:'rich-text-input','aria-label':'Node content'}},onUpdate:({editor})=>onChange(editor.isEmpty?'':sanitizeRichText(editor.getHTML()))});
 useEffect(()=>{if(editor&&sanitizeRichText(editor.getHTML())!==sanitizeRichText(value))editor.commands.setContent(sanitizeRichText(value),{emitUpdate:false})},[editor,value]);
 if(!editor)return null;
 return <div className="rich-text-editor"><div className="rich-text-toolbar" role="toolbar" aria-label="Content formatting"><button type="button" aria-label="Bold" aria-pressed={editor.isActive('bold')} onClick={()=>editor.chain().focus().toggleBold().run()}><Bold size={15}/></button><button type="button" aria-label="Bullet list" aria-pressed={editor.isActive('bulletList')} onClick={()=>editor.chain().focus().toggleBulletList().run()}><List size={15}/></button></div><EditorContent editor={editor}/></div>;
}
