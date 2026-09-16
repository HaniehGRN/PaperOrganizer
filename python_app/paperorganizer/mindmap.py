from __future__ import annotations
import html,re
from pathlib import Path
from PySide6.QtCore import QPointF,QRectF,QTimer,Qt,Signal
from PySide6.QtGui import QAction,QBrush,QColor,QImage,QPainter,QPainterPath,QPen,QPolygonF
from PySide6.QtWidgets import QFileDialog,QGraphicsItem,QGraphicsObject,QGraphicsPathItem,QGraphicsScene,QGraphicsTextItem,QGraphicsView,QHBoxLayout,QInputDialog,QMessageBox,QPushButton,QToolBar,QVBoxLayout,QWidget
from .models import uid
from .schemas import EdgeData,MapData,NodeData

COLORS={"default":("#ffffff","#1e293b"),"white":("#ffffff","#1e293b"),"gray":("#e2e8f0","#1e293b"),"slate":("#64748b","#ffffff"),"charcoal":("#334155","#ffffff"),"muted-blue":("#dbeafe","#1e3a5f"),"muted-green":("#dcfce7","#14532d"),"muted-amber":("#fef3c7","#78350f"),"muted-rose":("#ffe4e6","#881337")}
def safe_rich(value):
 value=value or "";value=re.sub(r"<(?!/?(?:p|b|strong|ul|li|br)\b)[^>]*>","",value,flags=re.I);return value
class NodeItem(QGraphicsObject):
 changed=Signal()
 def __init__(self,data:NodeData):
  super().__init__();self.data=data;self.text=QGraphicsTextItem(self);self.setFlags(QGraphicsItem.ItemIsMovable|QGraphicsItem.ItemIsSelectable|QGraphicsItem.ItemSendsGeometryChanges);self.setPos(data.x,data.y);self.refresh()
 def refresh(self):
  label="".join(f"<div style='font-size:9px;font-weight:600'>{html.escape(self.data.node_type)}</div>" if self.data.node_type else "" for _ in [0]);label+=f"<div style='font-size:13px;font-weight:700'>{html.escape(self.data.title)}</div>" if self.data.title else "";label+=safe_rich(self.data.content);label=label or "<span style='color:#64748b'>Empty node</span>";self.text.setHtml(label);self.text.setTextWidth(210);self.text.setPos(12,9);self.prepareGeometryChange();self.update()
 def boundingRect(self):return QRectF(0,0,234,max(66,self.text.boundingRect().height()+18))
 def paint(self,p,option,widget=None):
  token=self.data.color_token;bg,fg=COLORS[token]
  if token=="default" and self.data.style_variant=="ROOT":bg,fg="#334155","#ffffff"
  self.text.setDefaultTextColor(QColor(fg));p.setBrush(QBrush(QColor(bg)));p.setPen(QPen(QColor("#2563eb" if self.isSelected() else "#94a3b8"),3 if self.isSelected() else 1));p.drawRoundedRect(self.boundingRect(),7,7)
 def itemChange(self,change,value):
  if change==QGraphicsItem.ItemPositionHasChanged:self.data.x=self.pos().x();self.data.y=self.pos().y();self.changed.emit()
  return super().itemChange(change,value)
class EdgeItem(QGraphicsPathItem):
 def __init__(self,data:EdgeData,source:NodeItem,target:NodeItem):super().__init__();self.data=data;self.source=source;self.target=target;self.setFlag(QGraphicsItem.ItemIsSelectable);self.setZValue(-2);self.source.changed.connect(self.refresh);self.target.changed.connect(self.refresh);self.refresh()
 def refresh(self):
  a=self.source.sceneBoundingRect().center();b=self.target.sceneBoundingRect().center();path=QPainterPath(a);mid=(a.y()+b.y())/2;path.cubicTo(QPointF(a.x(),mid),QPointF(b.x(),mid),b);self.setPath(path);self.setPen(QPen(QColor("#475569"),2))
 def paint(self,p,option,widget=None):
  super().paint(p,option,widget);path=self.path();end=path.pointAtPercent(1);before=path.pointAtPercent(.97);angle=__import__('math').atan2(end.y()-before.y(),end.x()-before.x());m=__import__('math');points=QPolygonF([end,QPointF(end.x()-12*m.cos(angle-.45),end.y()-12*m.sin(angle-.45)),QPointF(end.x()-12*m.cos(angle+.45),end.y()-12*m.sin(angle+.45))]);p.setBrush(QColor("#475569"));p.setPen(Qt.NoPen);p.drawPolygon(points)
class MapView(QGraphicsView):
 changed=Signal()
 def __init__(self,scene):super().__init__(scene);self.pan_origin=None;self.setRenderHint(QPainter.Antialiasing);self.setDragMode(QGraphicsView.RubberBandDrag);self.setTransformationAnchor(QGraphicsView.AnchorUnderMouse);self.setBackgroundBrush(QColor("#f8fafc"))
 def wheelEvent(self,event):
  factor=1.18 if event.angleDelta().y()>0 else 1/1.18;current=self.transform().m11();factor=max(.05,min(4,current*factor))/current;self.scale(factor,factor)
 def mousePressEvent(self,event):
  if event.button()==Qt.MiddleButton:self.pan_origin=event.position();self.setCursor(Qt.ClosedHandCursor);event.accept();return
  super().mousePressEvent(event)
 def mouseMoveEvent(self,event):
  if self.pan_origin is not None:
   delta=event.position()-self.pan_origin;self.pan_origin=event.position();self.horizontalScrollBar().setValue(self.horizontalScrollBar().value()-int(delta.x()));self.verticalScrollBar().setValue(self.verticalScrollBar().value()-int(delta.y()));event.accept();return
  super().mouseMoveEvent(event)
 def mouseReleaseEvent(self,event):self.pan_origin=None;self.unsetCursor();super().mouseReleaseEvent(event);self.changed.emit()
class MindMapEditor(QWidget):
 saved=Signal()
 def __init__(self,library,parent=None):
  super().__init__(parent);self.library=library;self.paper_id=None;self.scene=QGraphicsScene(self);self.view=MapView(self.scene);self.nodes={};self.edges={};self.undo_stack=[];self.redo_stack=[];self.connect_source=None;self.timer=QTimer(self,interval=500,singleShot=True);self.timer.timeout.connect(self.save);self.view.changed.connect(self.schedule)
  bar=QToolBar();actions=[("Add Node",self.add_node),("Edit",self.edit_node),("Connect",self.connect_nodes),("Delete",self.delete_selected),("Undo",self.undo),("Redo",self.redo),("Fit View",self.fit),("Reset View",self.reset),("Import JSON",self.import_json),("Export JSON",self.export_json),("Export as PNG",self.export_png),("Full Screen",self.fullscreen)]
  for text,slot in actions:action=QAction(text,self);action.triggered.connect(slot);bar.addAction(action)
  palette=QHBoxLayout();palette.setSpacing(4)
  for token,(color,_text) in COLORS.items():button=QPushButton();button.setAccessibleName(f"Use {token} node color");button.setFixedSize(24,24);button.setStyleSheet(f"background:{color};border:1px solid #64748b;border-radius:4px");button.clicked.connect(lambda _=False,t=token:self.color(t));palette.addWidget(button)
  reset=QPushButton("Reset Color");reset.clicked.connect(lambda:self.color("default"));palette.addWidget(reset);palette.addStretch()
  layout=QVBoxLayout(self);layout.addWidget(bar);layout.addLayout(palette);layout.addWidget(self.view)
 def load(self,paper):
  self.paper_id=paper.id;data=MapData(nodes=[NodeData(id=n.id,title=n.title,node_type=n.node_type,content=n.content,x=n.x,y=n.y,style_variant=n.style_variant,color_token=n.color_token,width=n.width,height=n.height) for n in paper.nodes],edges=[EdgeData(id=e.id,source_id=e.source_id,target_id=e.target_id,edge_type=e.edge_type) for e in paper.edges]);self.apply(data);self.undo_stack=[];self.redo_stack=[]
 def apply(self,data):
  self.scene.clear();self.nodes={};self.edges={}
  for node in data.nodes:item=NodeItem(node);item.changed.connect(self.schedule);self.nodes[node.id]=item;self.scene.addItem(item)
  for edge in data.edges:
   if edge.source_id in self.nodes and edge.target_id in self.nodes:item=EdgeItem(edge,self.nodes[edge.source_id],self.nodes[edge.target_id]);self.edges[edge.id]=item;self.scene.addItem(item)
 def data(self):return MapData(nodes=[n.data for n in self.nodes.values()],edges=[e.data for e in self.edges.values()])
 def snapshot(self):self.undo_stack.append(self.data().model_dump(mode="json"));self.undo_stack=self.undo_stack[-50:];self.redo_stack=[]
 def schedule(self):self.timer.start()
 def save(self):
  if self.paper_id:self.library.save_map(self.paper_id,self.data());self.saved.emit()
 def add_node(self):
  self.snapshot();center=self.view.mapToScene(self.view.viewport().rect().center());occupied=[item.sceneBoundingRect() for item in self.nodes.values()];point=QPointF(center.x()-117,center.y()-33)
  while any(rect.adjusted(-12,-12,12,12).contains(point) for rect in occupied):point+=QPointF(34,34)
  data=NodeData(id=uid(),x=point.x(),y=point.y(),style_variant="ROOT" if not self.nodes else "STANDARD");item=NodeItem(data);item.changed.connect(self.schedule);self.scene.addItem(item);self.nodes[data.id]=item;self.scene.clearSelection();item.setSelected(True);self.schedule()
 def edit_node(self):
  item=next((i for i in self.scene.selectedItems() if isinstance(i,NodeItem)),None)
  if not item:return
  self.snapshot();title,ok=QInputDialog.getText(self,"Node title","Title (optional)",text=item.data.title or "");
  if not ok:return
  kind,ok=QInputDialog.getText(self,"Node type","Type (optional)",text=item.data.node_type or "");
  if not ok:return
  content,ok=QInputDialog.getMultiLineText(self,"Node content","Content (HTML paragraphs, bold, bullets)",item.data.content or "");
  if ok:item.data.title=title or None;item.data.node_type=kind or None;item.data.content=safe_rich(content) or None;item.refresh();self.schedule()
 def connect_nodes(self):
  item=next((i for i in self.scene.selectedItems() if isinstance(i,NodeItem)),None)
  if not item:return
  if not self.connect_source:self.connect_source=item;return
  if item is self.connect_source:self.connect_source=None;return
  self.snapshot();data=EdgeData(id=uid(),source_id=self.connect_source.data.id,target_id=item.data.id);edge=EdgeItem(data,self.connect_source,item);self.edges[data.id]=edge;self.scene.addItem(edge);self.connect_source=None;self.schedule()
 def delete_selected(self):
  self.snapshot()
  for item in list(self.scene.selectedItems()):
   if isinstance(item,EdgeItem):self.edges.pop(item.data.id,None);self.scene.removeItem(item)
   elif isinstance(item,NodeItem):
    for edge in list(self.edges.values()):
     if edge.source is item or edge.target is item:self.edges.pop(edge.data.id);self.scene.removeItem(edge)
    self.nodes.pop(item.data.id,None);self.scene.removeItem(item)
  self.schedule()
 def color(self,token):
  selected=[i for i in self.scene.selectedItems() if isinstance(i,NodeItem)]
  if selected:self.snapshot()
  for item in selected:item.data.color_token=token;item.update()
  self.schedule()
 def undo(self):
  if not self.undo_stack:return
  self.redo_stack.append(self.data().model_dump(mode="json"));self.apply(MapData.model_validate(self.undo_stack.pop()));self.schedule()
 def redo(self):
  if not self.redo_stack:return
  self.undo_stack.append(self.data().model_dump(mode="json"));self.apply(MapData.model_validate(self.redo_stack.pop()));self.schedule()
 def fit(self):self.view.fitInView(self.scene.itemsBoundingRect().adjusted(-50,-50,50,50),Qt.KeepAspectRatio)
 def reset(self):self.view.resetTransform();self.view.centerOn(self.scene.itemsBoundingRect().center())
 def fullscreen(self):self.window().showFullScreen() if not self.window().isFullScreen() else self.window().showNormal()
 def import_json(self):
  path,_=QFileDialog.getOpenFileName(self,"Import Mind Map","","JSON (*.json)")
  if path:
   try:
    raw=json_load(Path(path));self.snapshot();self.apply(self.parse_json(raw));self.schedule()
   except Exception as exc:QMessageBox.critical(self,"Import failed",str(exc))
 def export_json(self):
  path,_=QFileDialog.getSaveFileName(self,"Export Mind Map","mind-map.json","JSON (*.json)")
  if path:Path(path).write_text(self.data().model_dump_json(indent=2))
 def export_png(self):
  path,_=QFileDialog.getSaveFileName(self,"Export as PNG","mind-map.png","PNG (*.png)")
  if not path:return
  selected=self.scene.selectedItems();self.scene.clearSelection();bounds=self.scene.itemsBoundingRect().adjusted(-64,-64,64,64);image=QImage(int(bounds.width()*2),int(bounds.height()*2),QImage.Format_ARGB32);image.fill(QColor("#ffffff"));p=QPainter(image);p.setRenderHint(QPainter.Antialiasing);p.scale(2,2);self.scene.render(p,QRectF(0,0,bounds.width(),bounds.height()),bounds);p.end();image.save(path,"PNG");[i.setSelected(True) for i in selected]
 def parse_json(self,raw):
  raw=raw.get("mindMap",raw);nodes=[{"id":n["id"],"title":n.get("title") or n.get("data",{}).get("title"),"node_type":n.get("nodeType",n.get("node_type")) or n.get("data",{}).get("nodeType"),"content":n.get("content") or n.get("data",{}).get("content"),"x":n.get("positionX",n.get("x",n.get("position",{}).get("x",0))),"y":n.get("positionY",n.get("y",n.get("position",{}).get("y",0))),"style_variant":n.get("styleVariant",n.get("style_variant",n.get("data",{}).get("styleVariant","STANDARD"))),"color_token":n.get("colorToken",n.get("color_token",n.get("data",{}).get("colorToken","default")))} for n in raw["nodes"]];edges=[{"id":e.get("id",uid()),"source_id":e.get("sourceNodeId",e.get("source_id",e.get("source"))),"target_id":e.get("targetNodeId",e.get("target_id",e.get("target"))),"edge_type":e.get("edgeType",e.get("edge_type","SMOOTHSTEP"))} for e in raw["edges"]];return MapData(nodes=nodes,edges=edges)
def json_load(path):
 import json;return json.loads(path.read_text())
