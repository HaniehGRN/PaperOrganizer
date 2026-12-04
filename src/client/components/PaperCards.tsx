import { BookOpen, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Article } from '../types';

type PaperRow = Pick<Article, 'id' | 'title' | 'source' | 'zoteroKey'> & { readingStatus: string };

export function PaperSummary({ article, papersSearch }: { article: PaperRow; papersSearch?: string }) {
 const href = article.id.startsWith('zotero:') && article.zoteroKey
   ? `/zotero/items/${article.zoteroKey}`
   : `/articles/${article.id}`;
 const status = article.readingStatus.toLowerCase();
 return <Link className="paper-summary-row" to={href} state={papersSearch ? { papersSearch } : undefined}>
  <strong>{article.title}</strong>
  <span className="paper-summary-badges">
   {article.source === 'ZOTERO' && <span className="status zotero-badge">Zotero</span>}
   <span className={`status ${status}`}>{status}</span>
  </span>
 </Link>;
}

export function PaperCards<T extends PaperRow>({articles,loading,emptyTitle='No papers exist',emptyText='Add a paper to begin building your library.',onAdd,renderAction,papersSearch}:{articles:T[];loading:boolean;emptyTitle?:string;emptyText?:string;onAdd?:()=>void;compact?:boolean;renderAction?:(article:T)=>ReactNode;papersSearch?:string}){
 if(loading)return <div className="paper-grid">{[1,2,3].map(number=><div className="paper-card skeleton" key={number}/>)}</div>;
 if(!articles.length)return <div className="empty-state"><BookOpen size={34}/><h2>{emptyTitle}</h2><p>{emptyText}</p>{onAdd && <button className="button primary" onClick={onAdd}><Plus size={16}/> Add Paper</button>}</div>;
 return <div className="paper-summary-list">{articles.map(article => renderAction
  ? <div className="paper-summary-with-action" key={article.id}><PaperSummary article={article} papersSearch={papersSearch}/>{renderAction(article)}</div>
  : <PaperSummary key={article.id} article={article} papersSearch={papersSearch}/>)}</div>;
}
