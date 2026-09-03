import { nodeColorTokens as tokens } from '../../shared/schemas';

export type NodeColorToken=typeof tokens[number];
export const nodeColorTokens:{token:NodeColorToken;label:string;color:string}[]=[
 {token:'default',label:'Default',color:'linear-gradient(135deg,#334155 50%,#fff 50%)'},
 {token:'white',label:'White',color:'#fff'},
 {token:'gray',label:'Gray',color:'#e2e8f0'},
 {token:'slate',label:'Slate',color:'#64748b'},
 {token:'charcoal',label:'Charcoal',color:'#334155'},
 {token:'muted-blue',label:'Muted blue',color:'#dbeafe'},
 {token:'muted-green',label:'Muted green',color:'#dcfce7'},
 {token:'muted-amber',label:'Muted amber',color:'#fef3c7'},
 {token:'muted-rose',label:'Muted rose',color:'#ffe4e6'},
];
