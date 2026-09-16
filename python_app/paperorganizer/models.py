from __future__ import annotations
from datetime import datetime
from sqlalchemy import Float,ForeignKey,Integer,String,Text,UniqueConstraint,create_engine,event
from sqlalchemy.orm import DeclarativeBase,Mapped,mapped_column,relationship,sessionmaker
from .paths import database_path

class Base(DeclarativeBase):pass
def uid()->str:
 import uuid;return uuid.uuid4().hex
class Timestamp:
 created_at:Mapped[datetime]=mapped_column("createdAt",default=datetime.utcnow)
 updated_at:Mapped[datetime]=mapped_column("updatedAt",default=datetime.utcnow,onupdate=datetime.utcnow)
class Category(Timestamp,Base):
 __tablename__="ResearchField";id:Mapped[str]=mapped_column(String,primary_key=True,default=uid);name:Mapped[str]=mapped_column(String);description:Mapped[str|None]=mapped_column(Text);parent_id:Mapped[str|None]=mapped_column("parentId",ForeignKey("ResearchField.id",ondelete="RESTRICT"));display_order:Mapped[int]=mapped_column("displayOrder",Integer,default=0)
 parent:Mapped["Category|None"]=relationship(remote_side="Category.id",back_populates="children");children:Mapped[list["Category"]]=relationship(back_populates="parent",order_by="Category.display_order")
 __table_args__=(UniqueConstraint("parentId","name"),)
class Paper(Timestamp,Base):
 __tablename__="Article";id:Mapped[str]=mapped_column(String,primary_key=True,default=uid);title:Mapped[str]=mapped_column(String);publication_date:Mapped[str|None]=mapped_column("publicationDate",String);publication_date_text:Mapped[str|None]=mapped_column("publicationDateText",String);publication_year:Mapped[int|None]=mapped_column("publicationYear",Integer);record_type:Mapped[str|None]=mapped_column("recordType",String);doi:Mapped[str|None]=mapped_column(String,unique=True);external_url:Mapped[str|None]=mapped_column("externalUrl",String);local_pdf_path:Mapped[str|None]=mapped_column("localPdfPath",String);abstract:Mapped[str|None]=mapped_column(Text);summary:Mapped[str|None]=mapped_column("personalSummary",Text);reading_status:Mapped[str]=mapped_column("readingStatus",String,default="UNREAD");priority:Mapped[int]=mapped_column(Integer,default=0);general_notes:Mapped[str|None]=mapped_column("generalNotes",Text);scope:Mapped[str|None]=mapped_column(Text);key_claims:Mapped[str|None]=mapped_column("keyClaims",Text);limitations:Mapped[str|None]=mapped_column(Text);future_work:Mapped[str|None]=mapped_column("futureWork",Text);interesting_to_me:Mapped[str|None]=mapped_column("interestingToMe",Text)
 authors:Mapped[list["PaperAuthor"]]=relationship(cascade="all,delete-orphan",order_by="PaperAuthor.display_order");keywords:Mapped[list["PaperKeyword"]]=relationship(cascade="all,delete-orphan");categories:Mapped[list["PaperCategory"]]=relationship(cascade="all,delete-orphan");custom_fields:Mapped[list["CustomField"]]=relationship(cascade="all,delete-orphan",order_by="CustomField.display_order");comments:Mapped[list["Comment"]]=relationship(cascade="all,delete-orphan",order_by="Comment.created_at");nodes:Mapped[list["MindNode"]]=relationship(cascade="all,delete-orphan");edges:Mapped[list["MindEdge"]]=relationship(cascade="all,delete-orphan")
class Author(Timestamp,Base):__tablename__="Author";id:Mapped[str]=mapped_column(String,primary_key=True,default=uid);name:Mapped[str]=mapped_column(String,unique=True)
class Keyword(Timestamp,Base):__tablename__="Keyword";id:Mapped[str]=mapped_column(String,primary_key=True,default=uid);name:Mapped[str]=mapped_column(String,unique=True)
class PaperAuthor(Base):__tablename__="ArticleAuthor";paper_id:Mapped[str]=mapped_column("articleId",ForeignKey("Article.id",ondelete="CASCADE"),primary_key=True);author_id:Mapped[str]=mapped_column("authorId",ForeignKey("Author.id"),primary_key=True);display_order:Mapped[int]=mapped_column("displayOrder",default=0);author:Mapped[Author]=relationship()
class PaperKeyword(Base):__tablename__="ArticleKeyword";paper_id:Mapped[str]=mapped_column("articleId",ForeignKey("Article.id",ondelete="CASCADE"),primary_key=True);keyword_id:Mapped[str]=mapped_column("keywordId",ForeignKey("Keyword.id"),primary_key=True);keyword:Mapped[Keyword]=relationship()
class PaperCategory(Base):__tablename__="ArticleField";paper_id:Mapped[str]=mapped_column("articleId",ForeignKey("Article.id",ondelete="CASCADE"),primary_key=True);category_id:Mapped[str]=mapped_column("fieldId",ForeignKey("ResearchField.id"),primary_key=True);category:Mapped[Category]=relationship()
class CustomField(Timestamp,Base):__tablename__="ArticleCustomField";id:Mapped[str]=mapped_column(String,primary_key=True,default=uid);paper_id:Mapped[str]=mapped_column("articleId",ForeignKey("Article.id",ondelete="CASCADE"));name:Mapped[str]=mapped_column(String);content:Mapped[str|None]=mapped_column(Text);display_order:Mapped[int]=mapped_column("displayOrder",default=0)
class MindNode(Timestamp,Base):__tablename__="MindMapNode";id:Mapped[str]=mapped_column(String,primary_key=True,default=uid);paper_id:Mapped[str]=mapped_column("articleId",ForeignKey("Article.id",ondelete="CASCADE"));node_type:Mapped[str|None]=mapped_column("nodeType",String);title:Mapped[str|None]=mapped_column(String);content:Mapped[str|None]=mapped_column(Text);x:Mapped[float]=mapped_column("positionX",Float);y:Mapped[float]=mapped_column("positionY",Float);style_variant:Mapped[str]=mapped_column("styleVariant",String,default="STANDARD");color_token:Mapped[str]=mapped_column("colorToken",String,default="default");width:Mapped[float|None]=mapped_column(Float);height:Mapped[float|None]=mapped_column(Float)
class MindEdge(Base):__tablename__="MindMapEdge";id:Mapped[str]=mapped_column(String,primary_key=True,default=uid);paper_id:Mapped[str]=mapped_column("articleId",ForeignKey("Article.id",ondelete="CASCADE"));source_id:Mapped[str]=mapped_column("sourceNodeId",ForeignKey("MindMapNode.id",ondelete="CASCADE"));target_id:Mapped[str]=mapped_column("targetNodeId",ForeignKey("MindMapNode.id",ondelete="CASCADE"));edge_type:Mapped[str]=mapped_column("edgeType",String,default="SMOOTHSTEP")
class Comment(Timestamp,Base):__tablename__="Comment";id:Mapped[str]=mapped_column(String,primary_key=True,default=uid);paper_id:Mapped[str]=mapped_column("articleId",ForeignKey("Article.id",ondelete="CASCADE"));parent_id:Mapped[str|None]=mapped_column("parentId",ForeignKey("Comment.id",ondelete="CASCADE"));node_id:Mapped[str|None]=mapped_column("nodeId",ForeignKey("MindMapNode.id",ondelete="SET NULL"));body:Mapped[str]=mapped_column(Text)
def engine_for(path=None):
 engine=create_engine(f"sqlite:///{path or database_path()}",future=True)
 @event.listens_for(engine,"connect")
 def pragmas(dbapi,_):dbapi.execute("PRAGMA foreign_keys=ON");dbapi.execute("PRAGMA journal_mode=WAL")
 return engine
def initialize(path=None):
 engine=engine_for(path);Base.metadata.create_all(engine);return sessionmaker(engine,expire_on_commit=False)
