from __future__ import annotations
import json
from pathlib import Path
from PySide6.QtCore import Qt,Signal
from PySide6.QtGui import QAction,QKeySequence
from PySide6.QtWidgets import QApplication,QComboBox,QDialog,QDialogButtonBox,QFileDialog,QFormLayout,QFrame,QHBoxLayout,QInputDialog,QLabel,QLineEdit,QMainWindow,QMessageBox,QPlainTextEdit,QPushButton,QScrollArea,QSpinBox,QSplitter,QStackedWidget,QToolBar,QToolButton,QTreeWidget,QTreeWidgetItem,QVBoxLayout,QWidget
from .mindmap import MindMapEditor
from .paths import database_path
from .schemas import CustomValue,Named,PaperData

STYLE="""QMainWindow,QWidget{background:#f8fafc;color:#0f172a;font-size:13px}QToolBar{background:#fff;border-bottom:1px solid #e2e8f0;padding:7px;spacing:5px}QPushButton,QToolButton{background:#fff;border:1px solid #cbd5e1;border-radius:6px;padding:7px 11px}QPushButton:hover,QToolButton:hover{background:#f1f5f9}QLineEdit,QPlainTextEdit,QComboBox,QSpinBox,QTreeWidget,QListWidget{background:#fff;border:1px solid #cbd5e1;border-radius:6px;padding:6px}QTreeWidget::item,QListWidget::item{padding:7px}QFrame#card{background:#fff;border:1px solid #e2e8f0;border-radius:8px}QLabel#title{font-size:27px;font-weight:700}QLabel#section{font-size:17px;font-weight:700}QLabel#muted{color:#64748b}.compact{min-height:44px}QSplitter::handle{background:#cbd5e1;width:2px}"""
def clear(layout):
 while layout.count():
  item=layout.takeAt(0);widget=item.widget()
  if widget:widget.deleteLater()
class PaperRow(QPushButton):
 opened=Signal(str)
 def __init__(self,paper):super().__init__(f"{paper.title}\n{paper.reading_status.title()}");self.paper_id=paper.id;self.setProperty("class","compact");self.setStyleSheet("text-align:left;padding:10px;font-weight:600");self.clicked.connect(lambda:self.opened.emit(self.paper_id))
class PaperEditor(QDialog):
 def __init__(self,library,paper=None,parent=None):
  super().__init__(parent);self.library=library;self.paper=paper;self.setWindowTitle("Edit Paper" if paper else "Add Paper");self.resize(760,760);scroll=QScrollArea();scroll.setWidgetResizable(True);body=QWidget();form=QFormLayout(body);self.values={}
  fields=[("title","Title",False),("authors","Authors (comma separated)",False),("record_type","Record Type",False),("date","Date",False),("doi","DOI",False),("url","URL",False),("local_pdf_path","Local PDF",False),("abstract","Abstract",True),("summary","Summary",True),("scope","Scope",True),("key_claims","Key Claims",True),("limitations","Limitations",True),("future_work","Future Work",True),("interesting_to_me","Interesting to Me",True),("notes","Notes",True),("keywords","Keywords",False)]
  for key,label,multi in fields:
   widget=QPlainTextEdit() if multi else QLineEdit();
   if multi:widget.setMinimumHeight(70)
   value=""
   if paper:
    value=", ".join(x.author.name for x in paper.authors) if key=="authors" else ", ".join(x.keyword.name for x in paper.keywords) if key=="keywords" else str(getattr(paper,key if key not in {"date","url","notes"} else {"date":"publication_date_text","url":"external_url","notes":"general_notes"}[key]) or "")
   widget.setPlainText(value) if multi else widget.setText(value);self.values[key]=widget;form.addRow(label,widget)
  self.status=QComboBox();self.status.addItems(["UNREAD","READING","READ"]);self.status.setCurrentText(paper.reading_status if paper else "UNREAD");form.addRow("Reading Status",self.status);self.priority=QSpinBox();self.priority.setRange(0,5);self.priority.setValue(paper.priority if paper else 0);form.addRow("Priority",self.priority)
  self.categories=QTreeWidget();self.categories.setHeaderHidden(True);self.categories.setMinimumHeight(130);items={}
  for category in library.categories():
   item=QTreeWidgetItem([category.name]);item.setData(0,Qt.UserRole,category.id);item.setCheckState(0,Qt.Checked if paper and any(link.category_id==category.id for link in paper.categories) else Qt.Unchecked);(items.get(category.parent_id) or self.categories.invisibleRootItem()).addChild(item);items[category.id]=item
  form.addRow("Categories",self.categories);self.custom=QPlainTextEdit();self.custom.setPlaceholderText("One custom field per line: Name = Content");self.custom.setPlainText("\n".join(f"{f.name} = {f.content or ''}" for f in paper.custom_fields) if paper else "");form.addRow("Custom Fields",self.custom);scroll.setWidget(body);buttons=QDialogButtonBox(QDialogButtonBox.Save|QDialogButtonBox.Cancel);buttons.accepted.connect(self.accept);buttons.rejected.connect(self.reject);layout=QVBoxLayout(self);layout.addWidget(scroll);layout.addWidget(buttons)
 def text(self,key):w=self.values[key];return (w.toPlainText() if isinstance(w,QPlainTextEdit) else w.text()).strip() or None
 def data(self):
  title=self.text("title");
  if not title:raise ValueError("Title is required.")
  category_ids=[];root=self.categories.invisibleRootItem();stack=[root.child(i) for i in range(root.childCount())]
  while stack:
   item=stack.pop();
   if item.checkState(0)==Qt.Checked:category_ids.append(item.data(0,Qt.UserRole))
   stack.extend(item.child(i) for i in range(item.childCount()))
  custom=[]
  for index,line in enumerate(self.custom.toPlainText().splitlines()):
   if line.strip():name,_,content=line.partition("=");custom.append(CustomValue(name=name.strip(),content=content.strip() or None,display_order=index))
  def split(key):return [Named(name=x.strip()) for x in (self.text(key) or "").split(",") if x.strip()]
  return PaperData(title=title,authors=split("authors"),record_type=self.text("record_type"),date=self.text("date"),doi=self.text("doi"),url=self.text("url"),local_pdf_path=self.text("local_pdf_path"),abstract=self.text("abstract"),summary=self.text("summary"),scope=self.text("scope"),key_claims=self.text("key_claims"),limitations=self.text("limitations"),future_work=self.text("future_work"),interesting_to_me=self.text("interesting_to_me"),notes=self.text("notes"),keywords=split("keywords"),category_ids=category_ids,reading_status=self.status.currentText(),priority=self.priority.value(),custom_fields=custom)
class Collapsible(QWidget):
 def __init__(self,title,text=""):
  super().__init__();button=QToolButton(text=title,checkable=True,checked=False);button.setArrowType(Qt.RightArrow);content=QLabel(text or "No content");content.setWordWrap(True);content.setTextFormat(Qt.RichText);content.setVisible(False);button.toggled.connect(lambda open:(content.setVisible(open),button.setArrowType(Qt.DownArrow if open else Qt.RightArrow)));layout=QVBoxLayout(self);layout.setContentsMargins(0,0,0,0);layout.addWidget(button);layout.addWidget(content);self.button=button;self.content=content
class HomePage(QWidget):
 open_category=Signal(str);add_category=Signal()
 def __init__(self):super().__init__();self.box=QVBoxLayout(self)
 def load(self,categories):
  clear(self.box);title=QLabel("Paper categories");title.setObjectName("title");self.box.addWidget(title);roots=[c for c in categories if not c.parent_id]
  if not roots:self.box.addWidget(QLabel("No categories yet. Add one to organize your papers."))
  for category in roots:button=QPushButton(category.name);button.setMinimumHeight(58);button.clicked.connect(lambda _=False,c=category:self.open_category.emit(c.id));self.box.addWidget(button)
  add=QPushButton("Add Category");add.clicked.connect(self.add_category);self.box.addWidget(add);self.box.addStretch()
class CategoryPage(QWidget):
 open_paper=Signal(str);changed=Signal()
 def __init__(self,library):
  super().__init__();self.library=library;self.category_id=None;self.split=QSplitter();self.left=QVBoxLayout();lw=QWidget();lw.setLayout(self.left);self.right=QVBoxLayout();rw=QWidget();rw.setLayout(self.right);self.split.addWidget(lw);self.split.addWidget(rw);self.split.setSizes([360,760]);layout=QVBoxLayout(self);layout.addWidget(self.split)
 def load(self,category_id):
  self.category_id=category_id;categories=self.library.categories();by={c.id:c for c in categories};current=by[category_id];clear(self.left);clear(self.right);self.left.addWidget(QLabel("Root Categories"));
  for c in categories:
   if not c.parent_id:b=QPushButton(c.name);b.clicked.connect(lambda _=False,x=c:self.load(x.id));self.left.addWidget(b)
  self.left.addWidget(QLabel(f"Parent Category\n{by[current.parent_id].name if current.parent_id else 'None'}"));self.left.addWidget(QLabel(f"Current Category\n{current.name}"));self.left.addWidget(QLabel("Subcategories"))
  for c in categories:
   if c.parent_id==current.id:b=QPushButton(c.name);b.clicked.connect(lambda _=False,x=c:self.load(x.id));self.left.addWidget(b)
  for text,slot in (("Add Subcategory",self.add_sub),("Rename",self.rename),("Delete",self.delete)):b=QPushButton(text);b.clicked.connect(slot);self.left.addWidget(b)
  title=QLabel(current.name);title.setObjectName("title");self.right.addWidget(title);add=QPushButton("Add Paper");add.clicked.connect(lambda:self.window().new_paper(category_id));self.right.addWidget(add)
  for paper in self.library.papers(category_id):row=PaperRow(paper);row.opened.connect(self.open_paper);self.right.addWidget(row)
  self.right.addStretch()
 def add_sub(self):
  name,ok=QInputDialog.getText(self,"Add Subcategory","Name")
  if ok and name:
   try:self.library.add_category(name,self.category_id);self.load(self.category_id);self.changed.emit()
   except Exception as exc:QMessageBox.critical(self,"Add failed",str(exc))
 def rename(self):
  name,ok=QInputDialog.getText(self,"Rename Category","Name")
  if ok and name:self.library.rename_category(self.category_id,name);self.load(self.category_id);self.changed.emit()
 def delete(self):
  if QMessageBox.question(self,"Delete Category","Move subcategories to its parent and remove paper assignments?")==QMessageBox.Yes:
   try:self.library.delete_category(self.category_id,"move",True);self.changed.emit();self.window().show_home()
   except Exception as exc:QMessageBox.critical(self,"Delete failed",str(exc))
class PaperListPage(QWidget):
 open_paper=Signal(str)
 def __init__(self,title):super().__init__();layout=QVBoxLayout(self);heading=QLabel(title);heading.setObjectName("title");layout.addWidget(heading);self.list=QVBoxLayout();layout.addLayout(self.list);layout.addStretch()
 def load(self,papers):
  clear(self.list)
  for paper in papers:row=PaperRow(paper);row.opened.connect(self.open_paper);self.list.addWidget(row)
class SearchPage(PaperListPage):
 def __init__(self,library):
  super().__init__("Search");self.library=library;line=QHBoxLayout();icon=QLabel("⌕");icon.setAccessibleName("Search");self.input=QLineEdit();self.input.setPlaceholderText("Search library");self.input.setClearButtonEnabled(True);line.addWidget(icon);line.addWidget(self.input);self.layout().insertLayout(1,line);self.input.textChanged.connect(lambda text:self.load(library.search(text)) if text.strip() else self.load([]))
class ArticlePage(QWidget):
 back=Signal();edit=Signal(str);deleted=Signal();
 def __init__(self,library):
  super().__init__();self.library=library;self.paper=None;top=QHBoxLayout();back=QPushButton("← Back");back.clicked.connect(self.back);self.title=QLabel();self.title.setObjectName("title");top.addWidget(back);top.addWidget(self.title,1);edit=QPushButton("Edit");edit.clicked.connect(lambda:self.edit.emit(self.paper.id));delete=QPushButton("Delete");delete.clicked.connect(self.remove);self.export_button=QPushButton("Export Article JSON");self.export_button.clicked.connect(self.export_json);self.import_button=QPushButton("Import Article JSON");self.import_button.clicked.connect(self.import_json);top.addWidget(self.import_button);top.addWidget(self.export_button);top.addWidget(edit);top.addWidget(delete)
  self.body=QVBoxLayout();container=QWidget();container.setLayout(self.body);scroll=QScrollArea();scroll.setWidgetResizable(True);scroll.setWidget(container);layout=QVBoxLayout(self);layout.addLayout(top);layout.addWidget(scroll);self.map=MindMapEditor(library);self.sections=[]
 def load(self,paper_id):
  self.paper=self.library.paper(paper_id);self.title.setText(self.paper.title);clear(self.body);meta=QLabel(f"{', '.join(a.author.name for a in self.paper.authors) or 'No authors'}\n{self.paper.reading_status.title()}  ·  {self.paper.record_type or 'No record type'}  ·  {self.paper.publication_date_text or 'No date'}\n{self.paper.doi or ''}  {self.paper.external_url or ''}");meta.setWordWrap(True);self.body.addWidget(meta);self.sections=[]
  for title,attr in (("Abstract","abstract"),("Scope","scope"),("Key Claims","key_claims"),("Limitations","limitations"),("Future Work","future_work"),("Interesting to Me","interesting_to_me")):
   section=Collapsible(title,getattr(self.paper,attr) or "");self.sections.append(section);self.body.addWidget(section)
  mind=Collapsible("Mind Map");mind.content.hide();mind.layout().addWidget(self.map);self.map.hide();mind.button.toggled.connect(self.map.setVisible);self.map.load(self.paper);self.sections.append(mind);self.body.addWidget(mind)
  if self.paper.summary:self.body.addWidget(Collapsible("Summary",self.paper.summary))
  if self.paper.general_notes:self.body.addWidget(Collapsible("Notes",self.paper.general_notes))
  for field in self.paper.custom_fields:self.body.addWidget(Collapsible(field.name,field.content or ""))
  self.body.addWidget(QLabel("Comments and replies"));self.comments=QVBoxLayout();self.body.addLayout(self.comments);self.refresh_comments();add=QPushButton("Add Comment");add.clicked.connect(self.add_comment);self.body.addWidget(add);self.body.addStretch()
 def refresh_comments(self):
  clear(self.comments);paper=self.library.paper(self.paper.id);by_parent={}
  for c in paper.comments:by_parent.setdefault(c.parent_id,[]).append(c)
  for comment in by_parent.get(None,[]):self.comment_widget(comment,by_parent,0)
 def comment_widget(self,c,children,level):
  row=QFrame();layout=QHBoxLayout(row);label=QLabel(("↳ " if level else "")+c.body);label.setWordWrap(True);layout.addWidget(label,1);reply=QPushButton("Reply");reply.clicked.connect(lambda:self.add_comment(c.id));layout.addWidget(reply);delete=QPushButton("Delete");delete.clicked.connect(lambda:(self.library.delete_comment(c.id),self.refresh_comments()));layout.addWidget(delete);row.setContentsMargins(level*24,0,0,0);self.comments.addWidget(row)
  for child in children.get(c.id,[]):self.comment_widget(child,children,level+1)
 def add_comment(self,parent=None):
  body,ok=QInputDialog.getMultiLineText(self,"Comment","Text")
  if ok and body.strip():self.library.add_comment(self.paper.id,body,parent);self.refresh_comments()
 def remove(self):
  if QMessageBox.question(self,"Delete Paper",f"Delete “{self.paper.title}”? ")==QMessageBox.Yes:self.library.delete_paper(self.paper.id);self.deleted.emit()
 def export_json(self):
  path,_=QFileDialog.getSaveFileName(self,"Export Article",f"{self.paper.title}.json","JSON (*.json)")
  if path:Path(path).write_text(json.dumps(self.library.article_json(self.paper.id),indent=2,default=str))
 def import_json(self):
  path,_=QFileDialog.getOpenFileName(self,"Import Article JSON","","JSON (*.json)")
  if not path:return
  try:
   raw=json.loads(Path(path).read_text());article=raw.get("article",raw)
   preview=f"Title: {article.get('title','')}\nAuthors: {', '.join(article.get('authors',[]))}\nStatus: {article.get('readingStatus','UNREAD')}"
   if QMessageBox.question(self,"Import preview",preview+"\n\nReplace this article with the imported data?")!=QMessageBox.Yes:return
   category_ids=[];categories={c.name.casefold():c.id for c in self.library.categories()}
   for name in article.get("categories",[]):
    if name.casefold() not in categories:categories[name.casefold()]=self.library.add_category(name).id
    category_ids.append(categories[name.casefold()])
   data=PaperData(title=article["title"],authors=[Named(name=x) for x in article.get("authors",[])],record_type=article.get("recordType"),date=article.get("date"),doi=article.get("doi"),url=article.get("url"),abstract=article.get("abstract"),summary=article.get("summary"),keywords=[Named(name=x) for x in article.get("keywords",[])],category_ids=category_ids,reading_status=article.get("readingStatus","UNREAD"),priority=article.get("priority",0),notes=article.get("notes"),scope=article.get("scope"),key_claims=article.get("keyClaims"),limitations=article.get("limitations"),future_work=article.get("futureWork"),interesting_to_me=article.get("interestingToMe"),custom_fields=[CustomValue(name=x["name"],content=x.get("content")) for x in article.get("customFields",[])])
   self.library.save_paper(data,self.paper.id);mind=article.get("mindMap")
   if mind:self.library.save_map(self.paper.id,self.map.parse_json(mind))
   self.library.replace_comments(self.paper.id,article.get("comments",[]))
   self.load(self.paper.id)
  except Exception as exc:QMessageBox.critical(self,"Import failed",str(exc))
class BackupPage(QWidget):
 def __init__(self,library):
  super().__init__();self.library=library;layout=QVBoxLayout(self);title=QLabel("Backup & Restore");title.setObjectName("title");layout.addWidget(title);export=QPushButton("Export Complete Backup");export.clicked.connect(self.export);restore=QPushButton("Restore Backup");restore.clicked.connect(self.restore);layout.addWidget(export);layout.addWidget(restore);layout.addStretch()
 def export(self):
  path,_=QFileDialog.getSaveFileName(self,"Export Backup","paper-organizer-backup.db","SQLite (*.db)")
  if path:self.library.backup(Path(path))
 def restore(self):
  path,_=QFileDialog.getOpenFileName(self,"Restore Backup","","SQLite (*.db)")
  if path and QMessageBox.question(self,"Restore","Replace all current data after validation?")==QMessageBox.Yes:self.library.restore(Path(path),database_path());QMessageBox.information(self,"Restore","Backup restored. Restart Paper Organizer.")
class MainWindow(QMainWindow):
 def __init__(self,library):
  super().__init__();self.library=library;self.setWindowTitle("Paper Organizer");self.resize(1320,840);self.setStyleSheet(STYLE);self.history=[];self.forward_history=[];self.stack=QStackedWidget();self.setCentralWidget(self.stack);self.home=HomePage();self.category=CategoryPage(library);self.all=PaperListPage("All Papers");self.search=SearchPage(library);self.article=ArticlePage(library);self.backup=BackupPage(library)
  for page in (self.home,self.category,self.all,self.search,self.article,self.backup):self.stack.addWidget(page)
  self.home.open_category.connect(self.show_category);self.home.add_category.connect(self.add_category);self.category.open_paper.connect(self.show_article);self.category.changed.connect(self.refresh);self.all.open_paper.connect(self.show_article);self.search.open_paper.connect(self.show_article);self.article.back.connect(self.go_back);self.article.edit.connect(self.edit_paper);self.article.deleted.connect(self.show_all);self.make_toolbar();self.make_menu();self.show_home()
 def make_toolbar(self):
  bar=QToolBar();self.addToolBar(bar)
  for text,slot in (("Back",self.go_back),("Forward",self.go_forward),("Home/Categories",self.show_home),("All Papers",self.show_all),("Search",self.show_search),("Backup & Restore",self.show_backup),("Add Paper",self.new_paper)):
   action=QAction(text,self);action.triggered.connect(slot);bar.addAction(action)
 def make_menu(self):
  file=self.menuBar().addMenu("File");add=QAction("Add Paper",self,shortcut=QKeySequence.New);add.triggered.connect(self.new_paper);file.addAction(add);quit_action=QAction("Quit",self,shortcut=QKeySequence.Quit);quit_action.triggered.connect(QApplication.quit);file.addAction(quit_action);find=QAction("Search",self,shortcut=QKeySequence.Find);find.triggered.connect(self.show_search);self.addAction(find);save=QAction("Save",self,shortcut=QKeySequence.Save);save.triggered.connect(lambda:self.article.map.save() if self.stack.currentWidget()==self.article else None);self.addAction(save);undo=QAction("Undo",self,shortcut=QKeySequence.Undo);undo.triggered.connect(lambda:self.article.map.undo());self.addAction(undo);redo=QAction("Redo",self,shortcut=QKeySequence.Redo);redo.triggered.connect(lambda:self.article.map.redo());self.addAction(redo)
 def navigate(self,page):
  if self.stack.currentWidget()!=page:self.history.append(self.stack.currentIndex());self.forward_history=[];self.stack.setCurrentWidget(page)
 def go_back(self):
  if self.history:self.forward_history.append(self.stack.currentIndex());self.stack.setCurrentIndex(self.history.pop())
 def go_forward(self):
  if self.forward_history:self.history.append(self.stack.currentIndex());self.stack.setCurrentIndex(self.forward_history.pop())
 def refresh(self):self.home.load(self.library.categories());self.all.load(self.library.papers())
 def show_home(self):self.refresh();self.navigate(self.home)
 def show_category(self,category_id):self.category.load(category_id);self.navigate(self.category)
 def show_all(self):self.all.load(self.library.papers());self.navigate(self.all)
 def show_search(self):self.navigate(self.search);self.search.input.setFocus()
 def show_backup(self):self.navigate(self.backup)
 def show_article(self,paper_id):self.article.load(paper_id);self.navigate(self.article)
 def new_paper(self,category_id=None):
  dialog=PaperEditor(self.library,parent=self)
  if dialog.exec()==QDialog.Accepted:
   try:data=dialog.data();data.category_ids=data.category_ids or ([category_id] if category_id else []);paper_id=self.library.save_paper(data);self.show_article(paper_id)
   except Exception as exc:QMessageBox.critical(self,"Save failed",str(exc))
 def edit_paper(self,paper_id):
  dialog=PaperEditor(self.library,self.library.paper(paper_id),self)
  if dialog.exec()==QDialog.Accepted:
   try:self.library.save_paper(dialog.data(),paper_id);self.show_article(paper_id)
   except Exception as exc:QMessageBox.critical(self,"Save failed",str(exc))
 def add_category(self):
  name,ok=QInputDialog.getText(self,"Add Category","Name")
  if ok and name:self.library.add_category(name);self.show_home()
