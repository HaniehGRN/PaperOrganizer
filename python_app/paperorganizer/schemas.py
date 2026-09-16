from __future__ import annotations
from typing import Literal
from pydantic import BaseModel,Field,field_validator,model_validator
Color=Literal['default','white','gray','slate','charcoal','muted-blue','muted-green','muted-amber','muted-rose']
Status=Literal['UNREAD','READING','READ']
class Named(BaseModel):id:str|None=None;name:str=Field(min_length=1,max_length=200)
class CustomValue(BaseModel):id:str|None=None;name:str=Field(min_length=1,max_length=120);content:str|None=None;display_order:int=0
class PaperData(BaseModel):
 title:str=Field(min_length=1,max_length=500);authors:list[Named]=[];record_type:str|None=None;date:str|None=None;doi:str|None=None;url:str|None=None;local_pdf_path:str|None=None;abstract:str|None=None;summary:str|None=None;keywords:list[Named]=[];category_ids:list[str]=[];reading_status:Status='UNREAD';priority:int=Field(0,ge=0,le=5);notes:str|None=None;scope:str|None=None;key_claims:str|None=None;limitations:str|None=None;future_work:str|None=None;interesting_to_me:str|None=None;custom_fields:list[CustomValue]=[]
 @field_validator('title')
 @classmethod
 def clean_title(cls,v):return v.strip()
class NodeData(BaseModel):id:str;title:str|None=None;node_type:str|None=None;content:str|None=None;x:float;y:float;style_variant:Literal['ROOT','STANDARD']='STANDARD';color_token:Color='default';width:float|None=None;height:float|None=None
class EdgeData(BaseModel):id:str;source_id:str;target_id:str;edge_type:Literal['SMOOTHSTEP','STRAIGHT','BEZIER']='SMOOTHSTEP'
class MapData(BaseModel):
 version:int=1;nodes:list[NodeData]=[];edges:list[EdgeData]=[]
 @model_validator(mode='after')
 def valid_edges(self):
  ids={n.id for n in self.nodes}
  if len(ids)!=len(self.nodes):raise ValueError('Node IDs must be unique.')
  if any(e.source_id not in ids or e.target_id not in ids or e.source_id==e.target_id for e in self.edges):raise ValueError('Every edge must connect two different included nodes.')
  return self
