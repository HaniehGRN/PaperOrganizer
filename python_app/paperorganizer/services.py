from __future__ import annotations
import shutil
from contextlib import contextmanager
from pathlib import Path
import bleach
from sqlalchemy import delete,func,or_,select
from sqlalchemy.orm import selectinload
from .models import Author,Category,Comment,CustomField,Keyword,MindEdge,MindNode,Paper,PaperAuthor,PaperCategory,PaperKeyword,uid
from .schemas import MapData,PaperData

RICH_TAGS=["p","strong","b","ul","li","br"]
def clean_html(value:str|None)->str|None:return bleach.clean(value,tags=RICH_TAGS,strip=True).strip() if value else None
class Library:
 def __init__(self,factory):self.factory=factory
 @contextmanager
 def session(self):
  with self.factory() as s:
   try:yield s;s.commit()
   except Exception:s.rollback();raise
 def categories(self):
  with self.factory() as s:return list(s.scalars(select(Category).order_by(Category.parent_id,Category.display_order,Category.name)))
 def add_category(self,name,parent_id=None):
  with self.session() as s:
   duplicate=s.scalar(select(Category).where(Category.parent_id==parent_id,func.lower(Category.name)==name.strip().lower()))
   if duplicate:raise ValueError("A category with this name already exists here.")
   item=Category(name=name.strip(),parent_id=parent_id,display_order=s.scalar(select(func.count()).select_from(Category).where(Category.parent_id==parent_id)) or 0);s.add(item);s.flush();return item
 def rename_category(self,category_id,name):
  with self.session() as s:item=s.get(Category,category_id);item.name=name.strip();return item
 def delete_category(self,category_id,strategy="move",force=False):
  with self.session() as s:
   item=s.get(Category,category_id)
   if not item:raise ValueError("Category not found.")
   assigned=s.scalar(select(func.count()).select_from(PaperCategory).where(PaperCategory.category_id==category_id))
   if assigned and not force:raise ValueError("This category contains papers; confirm removal first.")
   if strategy=="move":
    for child in item.children:child.parent_id=item.parent_id
   elif strategy=="branch":
    for child in list(item.children):self._delete_branch(s,child)
   s.execute(delete(PaperCategory).where(PaperCategory.category_id==category_id));s.delete(item)
 def _delete_branch(self,s,item):
  for child in list(item.children):self._delete_branch(s,child)
  s.execute(delete(PaperCategory).where(PaperCategory.category_id==item.id));s.delete(item)
 def _query(self):return select(Paper).options(selectinload(Paper.authors).selectinload(PaperAuthor.author),selectinload(Paper.keywords).selectinload(PaperKeyword.keyword),selectinload(Paper.categories).selectinload(PaperCategory.category),selectinload(Paper.custom_fields),selectinload(Paper.comments),selectinload(Paper.nodes),selectinload(Paper.edges))
 def papers(self,category_id=None,direct=True):
  with self.factory() as s:
   query=self._query().order_by(Paper.updated_at.desc())
   if category_id:query=query.join(PaperCategory).where(PaperCategory.category_id==category_id)
   return list(s.scalars(query).unique())
 def paper(self,paper_id):
  with self.factory() as s:return s.scalar(self._query().where(Paper.id==paper_id))
 def save_paper(self,data:PaperData,paper_id=None):
  with self.session() as s:
   paper=s.get(Paper,paper_id) if paper_id else Paper();
   if not paper_id:s.add(paper)
   # Explicit assignment keeps the persisted desktop schema readable.
   paper.title=data.title;paper.record_type=data.record_type;paper.publication_date_text=data.date;paper.doi=data.doi or None;paper.external_url=data.url or None;paper.local_pdf_path=data.local_pdf_path;paper.abstract=data.abstract;paper.summary=data.summary;paper.reading_status=data.reading_status;paper.priority=data.priority;paper.general_notes=data.notes;paper.scope=data.scope;paper.key_claims=data.key_claims;paper.limitations=data.limitations;paper.future_work=data.future_work;paper.interesting_to_me=data.interesting_to_me
   paper.authors.clear();paper.keywords.clear();paper.categories.clear();paper.custom_fields.clear()
   for order,entry in enumerate(data.authors):
    author=s.get(Author,entry.id) if entry.id else s.scalar(select(Author).where(func.lower(Author.name)==entry.name.lower()))
    if not author:author=Author(name=entry.name.strip());s.add(author);s.flush()
    paper.authors.append(PaperAuthor(author=author,display_order=order))
   for entry in data.keywords:
    keyword=s.get(Keyword,entry.id) if entry.id else s.scalar(select(Keyword).where(func.lower(Keyword.name)==entry.name.lower()))
    if not keyword:keyword=Keyword(name=entry.name.strip());s.add(keyword);s.flush()
    paper.keywords.append(PaperKeyword(keyword=keyword))
   for category_id in dict.fromkeys(data.category_ids):paper.categories.append(PaperCategory(category_id=category_id))
   for order,custom in enumerate(data.custom_fields):paper.custom_fields.append(CustomField(id=custom.id or uid(),name=custom.name,content=custom.content,display_order=order))
   s.flush();return paper.id
 def delete_paper(self,paper_id):
  with self.session() as s:
   item=s.get(Paper,paper_id)
   if item:s.delete(item)
 def search(self,text):
  term=f"%{text.strip()}%"
  with self.factory() as s:
   ids=set(s.scalars(select(Paper.id).where(or_(Paper.title.ilike(term),Paper.record_type.ilike(term),Paper.abstract.ilike(term),Paper.summary.ilike(term),Paper.scope.ilike(term),Paper.key_claims.ilike(term),Paper.limitations.ilike(term),Paper.future_work.ilike(term),Paper.interesting_to_me.ilike(term),Paper.general_notes.ilike(term)))))
   ids.update(s.scalars(select(PaperAuthor.paper_id).join(Author).where(Author.name.ilike(term))));ids.update(s.scalars(select(PaperKeyword.paper_id).join(Keyword).where(Keyword.name.ilike(term))));ids.update(s.scalars(select(PaperCategory.paper_id).join(Category).where(Category.name.ilike(term))));ids.update(s.scalars(select(Comment.paper_id).where(Comment.body.ilike(term))));ids.update(s.scalars(select(MindNode.paper_id).where(or_(MindNode.title.ilike(term),MindNode.node_type.ilike(term),MindNode.content.ilike(term)))))
  return [paper for paper_id in ids if (paper:=self.paper(paper_id))]
 def save_map(self,paper_id,data:MapData):
  with self.session() as s:
   s.execute(delete(MindEdge).where(MindEdge.paper_id==paper_id));s.execute(delete(MindNode).where(MindNode.paper_id==paper_id))
   for n in data.nodes:s.add(MindNode(id=n.id,paper_id=paper_id,node_type=n.node_type,title=n.title,content=clean_html(n.content),x=n.x,y=n.y,style_variant=n.style_variant,color_token=n.color_token,width=n.width,height=n.height))
   s.flush()
   for e in data.edges:s.add(MindEdge(id=e.id,paper_id=paper_id,source_id=e.source_id,target_id=e.target_id,edge_type=e.edge_type))
 def add_comment(self,paper_id,body,parent_id=None,node_id=None):
  with self.session() as s:item=Comment(paper_id=paper_id,body=body.strip(),parent_id=parent_id,node_id=node_id);s.add(item);s.flush();return item.id
 def delete_comment(self,comment_id):
  with self.session() as s:
   item=s.get(Comment,comment_id)
   if item:s.delete(item)
 def article_json(self,paper_id):
  p=self.paper(paper_id)
  return {"schemaVersion":2,"article":{"title":p.title,"authors":[a.author.name for a in p.authors],"recordType":p.record_type,"date":p.publication_date_text,"doi":p.doi,"url":p.external_url,"abstract":p.abstract,"summary":p.summary,"keywords":[k.keyword.name for k in p.keywords],"categories":[c.category.name for c in p.categories],"readingStatus":p.reading_status,"priority":p.priority,"notes":p.general_notes,"scope":p.scope,"keyClaims":p.key_claims,"limitations":p.limitations,"futureWork":p.future_work,"interestingToMe":p.interesting_to_me,"customFields":[{"name":f.name,"content":f.content} for f in p.custom_fields],"comments":[{"id":c.id,"body":c.body,"parentId":c.parent_id,"nodeId":c.node_id} for c in p.comments],"mindMap":self.map_json(p)}}
 def map_json(self,p):return {"version":1,"nodes":[{"id":n.id,"title":n.title,"nodeType":n.node_type,"content":n.content,"positionX":n.x,"positionY":n.y,"styleVariant":n.style_variant,"colorToken":n.color_token,"width":n.width,"height":n.height} for n in p.nodes],"edges":[{"id":e.id,"sourceNodeId":e.source_id,"targetNodeId":e.target_id,"edgeType":e.edge_type} for e in p.edges]}
 def replace_comments(self,paper_id,comments):
  with self.session() as s:
   s.execute(delete(Comment).where(Comment.paper_id==paper_id));mapping={}
   pending=list(comments)
   while pending:
    progressed=False
    for raw in list(pending):
     old_parent=raw.get("parentId")
     if old_parent and old_parent not in mapping:continue
     new_id=uid();mapping[raw.get("id",new_id)]=new_id;s.add(Comment(id=new_id,paper_id=paper_id,body=raw["body"],parent_id=mapping.get(old_parent),node_id=raw.get("nodeId")));pending.remove(raw);progressed=True
    if not progressed:raise ValueError("Comment reply hierarchy is invalid.")
 def backup(self,path:Path):
  with self.factory() as s:s.connection().connection.driver_connection.backup(__import__('sqlite3').connect(path))
 def restore(self,path:Path,database:Path):
  with __import__('sqlite3').connect(path) as test:test.execute('PRAGMA integrity_check').fetchone()
  shutil.copy2(path,database)
