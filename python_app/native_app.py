#!/usr/bin/env python3
"""Native macOS desktop interface for Paper Organizer (Tkinter + SQLite)."""
from __future__ import annotations

import json
import shutil
import tkinter as tk
from pathlib import Path
from tkinter import filedialog, messagebox, simpledialog, ttk

from paper_organizer import APP_NAME, COLOR_TOKENS, Store, app_database, new_id, now

PALETTE = {
    "default": ("#ffffff", "#1e293b"), "white": ("#ffffff", "#1e293b"),
    "gray": ("#e2e8f0", "#1e293b"), "slate": ("#64748b", "#ffffff"),
    "charcoal": ("#334155", "#ffffff"), "muted-blue": ("#dbeafe", "#1e3a5f"),
    "muted-green": ("#dcfce7", "#14532d"), "muted-amber": ("#fef3c7", "#78350f"),
    "muted-rose": ("#ffe4e6", "#881337"),
}
STATUS_LABEL = {"UNREAD": "Unread", "READING": "Reading", "READ": "Read"}


class PaperDialog(tk.Toplevel):
    FIELDS = [
        ("title", "Title"), ("authors", "Authors (comma separated)"),
        ("recordType", "Record Type"), ("publicationDateText", "Publication Date (e.g. May 2025)"),
        ("doi", "DOI"), ("externalUrl", "External URL"), ("localPdfPath", "Local PDF path"),
        ("abstract", "Abstract"), ("generalNotes", "General Notes"), ("scope", "Scope"),
        ("keyClaims", "Key Claims"), ("limitations", "Limitations"),
        ("futureWork", "Future Work"), ("interestingToMe", "Interesting to Me"),
        ("keywords", "Keywords (comma separated)"),
    ]

    def __init__(self, master, article=None, on_save=None):
        super().__init__(master); self.article = article or {}; self.on_save = on_save
        self.title("Edit Paper" if article else "Add Paper"); self.geometry("760x760"); self.minsize(620, 560); self.transient(master); self.grab_set()
        outer = ttk.Frame(self, padding=16); outer.pack(fill="both", expand=True)
        canvas = tk.Canvas(outer, highlightthickness=0); scroll = ttk.Scrollbar(outer, orient="vertical", command=canvas.yview); form = ttk.Frame(canvas)
        form.bind("<Configure>", lambda _e: canvas.configure(scrollregion=canvas.bbox("all"))); canvas.create_window((0, 0), window=form, anchor="nw", tags="form"); canvas.bind("<Configure>", lambda e: canvas.itemconfigure("form", width=e.width)); canvas.configure(yscrollcommand=scroll.set)
        canvas.pack(side="left", fill="both", expand=True); scroll.pack(side="right", fill="y")
        self.vars = {}; row = 0
        for key, label in self.FIELDS:
            ttk.Label(form, text=label).grid(row=row, column=0, sticky="nw", pady=(7, 3))
            if key in {"abstract", "generalNotes", "scope", "keyClaims", "limitations", "futureWork", "interestingToMe"}:
                widget = tk.Text(form, height=4, wrap="word", relief="solid", borderwidth=1); widget.insert("1.0", self.article.get(key) or ""); widget.grid(row=row+1, column=0, sticky="ew")
            else:
                value = self.article.get(key) or ""
                if key == "authors": value = ", ".join(item["author"]["name"] for item in self.article.get("authors", []))
                if key == "keywords": value = ", ".join(item["keyword"]["name"] for item in self.article.get("keywords", []))
                variable = tk.StringVar(value=value); widget = ttk.Entry(form, textvariable=variable); self.vars[key] = variable; widget.grid(row=row+1, column=0, sticky="ew")
            self.vars.setdefault(key, widget); row += 2
        ttk.Label(form, text="Reading Status").grid(row=row, column=0, sticky="w", pady=(8, 3)); self.status = tk.StringVar(value=self.article.get("readingStatus", "UNREAD")); ttk.Combobox(form, textvariable=self.status, values=list(STATUS_LABEL), state="readonly").grid(row=row+1, column=0, sticky="ew")
        ttk.Label(form, text="Priority (0–5)").grid(row=row+2, column=0, sticky="w", pady=(8, 3)); self.priority = tk.IntVar(value=self.article.get("priority", 0)); ttk.Spinbox(form, from_=0, to=5, textvariable=self.priority).grid(row=row+3, column=0, sticky="ew")
        form.columnconfigure(0, weight=1)
        buttons = ttk.Frame(self, padding=(16, 8, 16, 16)); buttons.pack(fill="x"); ttk.Button(buttons, text="Cancel", command=self.destroy).pack(side="right"); ttk.Button(buttons, text="Save Paper", command=self.save).pack(side="right", padx=8)

    def save(self):
        payload = {}
        for key, _ in self.FIELDS:
            value = self.vars[key].get("1.0", "end-1c") if isinstance(self.vars[key], tk.Text) else self.vars[key].get()
            if key in {"authors", "keywords"}: payload[key] = [{"name": item.strip()} for item in value.split(",") if item.strip()]
            else: payload[key] = value.strip() or None
        if not payload["title"]: messagebox.showerror(APP_NAME, "Title is required.", parent=self); return
        payload.update(readingStatus=self.status.get(), priority=self.priority.get(), publicationDate=None, publicationYear=None, summary=None, fieldIds=[item["field"]["id"] for item in self.article.get("fields", [])], customFields=self.article.get("customFields", []))
        try: self.on_save(payload); self.destroy()
        except Exception as error: messagebox.showerror(APP_NAME, str(error), parent=self)


class MindMapView(ttk.Frame):
    NODE_W, NODE_H = 190, 82
    def __init__(self, master, store, on_changed):
        super().__init__(master); self.store = store; self.on_changed = on_changed; self.article_id = None; self.nodes = []; self.edges = []; self.selected = None; self.drag = None; self.connection_source = None
        bar = ttk.Frame(self); bar.pack(fill="x", pady=(0, 7))
        for text, command in (("Add Node", self.add_node), ("Connect", self.connect_node), ("Delete Node", self.delete_node), ("Import JSON", self.import_json), ("Export JSON", self.export_json), ("Fit", self.fit)):
            ttk.Button(bar, text=text, command=command).pack(side="left", padx=(0, 5))
        body = ttk.Panedwindow(self, orient="horizontal"); body.pack(fill="both", expand=True)
        canvas_frame = ttk.Frame(body); editor = ttk.Frame(body, padding=10); body.add(canvas_frame, weight=5); body.add(editor, weight=2)
        self.canvas = tk.Canvas(canvas_frame, background="#f8fafc", highlightthickness=1, highlightbackground="#cbd5e1", scrollregion=(-3000,-3000,3000,3000)); xbar=ttk.Scrollbar(canvas_frame,orient="horizontal",command=self.canvas.xview); ybar=ttk.Scrollbar(canvas_frame,orient="vertical",command=self.canvas.yview); self.canvas.configure(xscrollcommand=xbar.set,yscrollcommand=ybar.set); self.canvas.grid(row=0,column=0,sticky="nsew"); xbar.grid(row=1,column=0,sticky="ew"); ybar.grid(row=0,column=1,sticky="ns"); canvas_frame.rowconfigure(0,weight=1);canvas_frame.columnconfigure(0,weight=1)
        self.canvas.bind("<Button-1>", self.canvas_click); self.canvas.bind("<B1-Motion>", self.canvas_drag); self.canvas.bind("<ButtonRelease-1>", self.canvas_drop)
        ttk.Label(editor,text="Edit Node",font=("TkDefaultFont",14,"bold")).pack(anchor="w")
        self.title_var=tk.StringVar(); self.type_var=tk.StringVar(); self.style_var=tk.StringVar(value="STANDARD")
        for label,var in (("Title",self.title_var),("Type",self.type_var)):
            ttk.Label(editor,text=label).pack(anchor="w",pady=(10,3)); entry=ttk.Entry(editor,textvariable=var);entry.pack(fill="x");entry.bind("<FocusOut>",lambda _e:self.save_editor())
        ttk.Label(editor,text="Content").pack(anchor="w",pady=(10,3)); self.content=tk.Text(editor,height=8,wrap="word");self.content.pack(fill="x");self.content.bind("<FocusOut>",lambda _e:self.save_editor())
        ttk.Label(editor,text="Style").pack(anchor="w",pady=(10,3)); style=ttk.Combobox(editor,textvariable=self.style_var,values=("STANDARD","ROOT"),state="readonly");style.pack(fill="x");style.bind("<<ComboboxSelected>>",lambda _e:self.save_editor())
        ttk.Label(editor,text="Change Color").pack(anchor="w",pady=(13,5)); palette=ttk.Frame(editor);palette.pack(anchor="w")
        for index,(token,(background,_foreground)) in enumerate(PALETTE.items()):
            button=tk.Button(palette,width=2,height=1,background=background,activebackground=background,relief="solid",borderwidth=1,command=lambda value=token:self.change_color(value)); button.grid(row=index//5,column=index%5,padx=3,pady=3); self._tooltip(button, token)
        ttk.Button(editor,text="Reset Color",command=lambda:self.change_color("default")).pack(anchor="w",pady=8)

    @staticmethod
    def _tooltip(widget, text):
        widget.bind("<Enter>", lambda _e: widget.configure(cursor="hand2")); widget.bind("<Leave>", lambda _e: widget.configure(cursor=""))

    def load(self, article): self.article_id=article["id"];self.nodes=[dict(item) for item in article.get("nodes",[])];self.edges=[dict(item) for item in article.get("edges",[])];self.selected=None;self.render();self.populate_editor()
    def render(self):
        self.canvas.delete("all")
        for edge in self.edges:
            source=self.by_id(edge["sourceNodeId"]);target=self.by_id(edge["targetNodeId"])
            if source and target:self.canvas.create_line(source["positionX"]+self.NODE_W/2,source["positionY"]+self.NODE_H,target["positionX"]+self.NODE_W/2,target["positionY"],fill="#475569",width=2,arrow="last",tags=("edge",))
        for node in self.nodes:
            x,y=node["positionX"],node["positionY"]; token=node.get("colorToken","default");bg,fg=PALETTE.get(token,PALETTE["default"])
            if token=="default" and node.get("styleVariant")=="ROOT":bg,fg="#334155","#ffffff"
            outline="#2563eb" if node["id"]==self.selected else "#94a3b8"; width=3 if node["id"]==self.selected else 1
            self.canvas.create_rectangle(x,y,x+self.NODE_W,y+self.NODE_H,fill=bg,outline=outline,width=width,tags=("node",node["id"]))
            label="\n".join(part for part in (node.get("nodeType"),node.get("title"),self.plain(node.get("content"))) if part) or "Empty node"
            self.canvas.create_text(x+10,y+10,text=label[:180],fill=fg,width=self.NODE_W-20,anchor="nw",font=("TkDefaultFont",10,"bold" if node.get("title") else "normal"),tags=("node",node["id"]))

    @staticmethod
    def plain(value): return (value or "").replace("<p>","").replace("</p>"," ").replace("<strong>","").replace("</strong>","")
    def by_id(self,node_id): return next((node for node in self.nodes if node["id"]==node_id),None)
    def canvas_click(self,event):
        current=self.canvas.find_withtag("current");tags=self.canvas.gettags(current[0]) if current else ();node_id=next((tag for tag in tags if tag not in {"node","current"}),None);self.selected=node_id
        if node_id:self.drag=(node_id,self.canvas.canvasx(event.x),self.canvas.canvasy(event.y))
        self.render();self.populate_editor()
    def canvas_drag(self,event):
        if not self.drag:return
        node=self.by_id(self.drag[0]);x,y=self.canvas.canvasx(event.x),self.canvas.canvasy(event.y);node["positionX"]+=x-self.drag[1];node["positionY"]+=y-self.drag[2];self.drag=(self.drag[0],x,y);self.render()
    def canvas_drop(self,_event):
        if self.drag:self.drag=None;self.persist()
    def populate_editor(self):
        node=self.by_id(self.selected);self.title_var.set(node.get("title") or "" if node else "");self.type_var.set(node.get("nodeType") or "" if node else "");self.style_var.set(node.get("styleVariant","STANDARD") if node else "STANDARD");self.content.delete("1.0","end");
        if node:self.content.insert("1.0",node.get("content") or "")
    def save_editor(self):
        node=self.by_id(self.selected)
        if not node:return
        node.update(title=self.title_var.get().strip() or None,nodeType=self.type_var.get().strip() or None,content=self.content.get("1.0","end-1c").strip() or None,styleVariant=self.style_var.get());self.persist();self.render()
    def change_color(self,token):
        node=self.by_id(self.selected)
        if node and token in COLOR_TOKENS:node["colorToken"]=token;self.persist();self.render()
    def add_node(self):
        if not self.article_id:return
        position=80+len(self.nodes)*35;node={"id":new_id(),"nodeType":None,"title":None,"content":None,"positionX":position,"positionY":position,"styleVariant":"ROOT" if not self.nodes else "STANDARD","colorToken":"default","width":None,"height":None};self.nodes.append(node);self.selected=node["id"];self.persist();self.render();self.populate_editor()
    def delete_node(self):
        if not self.selected:return
        self.nodes=[node for node in self.nodes if node["id"]!=self.selected];self.edges=[edge for edge in self.edges if edge["sourceNodeId"]!=self.selected and edge["targetNodeId"]!=self.selected];self.selected=None;self.persist();self.render();self.populate_editor()
    def connect_node(self):
        if not self.selected:return
        if not self.connection_source:
            self.connection_source=self.selected;messagebox.showinfo(APP_NAME,"Source selected. Select another node and click Connect again.",parent=self)
        elif self.connection_source==self.selected:
            self.connection_source=None
        else:
            if not any(edge["sourceNodeId"]==self.connection_source and edge["targetNodeId"]==self.selected for edge in self.edges):self.edges.append({"id":new_id(),"sourceNodeId":self.connection_source,"targetNodeId":self.selected,"edgeType":"SMOOTHSTEP"})
            self.connection_source=None;self.persist();self.render()
    def persist(self):
        if not self.article_id:return
        stamp=now()
        with self.store.connect() as db:
            db.execute('UPDATE "Comment" SET nodeId=NULL WHERE articleId=?',(self.article_id,));db.execute('DELETE FROM "MindMapEdge" WHERE articleId=?',(self.article_id,));db.execute('DELETE FROM "MindMapNode" WHERE articleId=?',(self.article_id,))
            for node in self.nodes:db.execute('INSERT INTO "MindMapNode"(id,articleId,nodeType,title,content,positionX,positionY,styleVariant,colorToken,width,height,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',(node["id"],self.article_id,node.get("nodeType"),node.get("title"),node.get("content"),node["positionX"],node["positionY"],node.get("styleVariant","STANDARD"),node.get("colorToken","default"),node.get("width"),node.get("height"),stamp,stamp))
            for edge in self.edges:db.execute('INSERT INTO "MindMapEdge"(id,articleId,sourceNodeId,targetNodeId,edgeType) VALUES (?,?,?,?,?)',(edge["id"],self.article_id,edge["sourceNodeId"],edge["targetNodeId"],edge.get("edgeType","SMOOTHSTEP")))
        self.on_changed()
    def import_json(self):
        filename=filedialog.askopenfilename(filetypes=(("JSON files","*.json"),),parent=self)
        if not filename:return
        try:
            data=json.loads(Path(filename).read_text());nodes=data["nodes"];edges=data["edges"]
            for i,node in enumerate(nodes):
                node.setdefault("positionX",node.get("position",{}).get("x",80+i*35));node.setdefault("positionY",node.get("position",{}).get("y",80+i*35));node.setdefault("styleVariant",node.get("data",{}).get("styleVariant","STANDARD"));node.setdefault("colorToken",node.get("data",{}).get("colorToken","default"));node.setdefault("nodeType",node.get("data",{}).get("nodeType"));node.setdefault("title",node.get("data",{}).get("title") or node.get("data",{}).get("label"));node.setdefault("content",node.get("data",{}).get("content"));node.setdefault("width",None);node.setdefault("height",None)
                if node["colorToken"] not in COLOR_TOKENS:raise ValueError(f'Unknown color token: {node["colorToken"]}')
            self.nodes=nodes;self.edges=[{"id":edge.get("id",new_id()),"sourceNodeId":edge.get("sourceNodeId") or edge.get("source"),"targetNodeId":edge.get("targetNodeId") or edge.get("target"),"edgeType":edge.get("edgeType","SMOOTHSTEP")} for edge in edges];self.selected=None;self.persist();self.render()
        except Exception as error:messagebox.showerror(APP_NAME,f"Could not import mind map:\n{error}",parent=self)
    def export_json(self):
        filename=filedialog.asksaveasfilename(defaultextension=".json",filetypes=(("JSON files","*.json"),),parent=self)
        if filename:Path(filename).write_text(json.dumps({"version":1,"nodes":self.nodes,"edges":self.edges},indent=2))
    def fit(self):
        if not self.nodes:return
        left=min(node["positionX"] for node in self.nodes);top=min(node["positionY"] for node in self.nodes);self.canvas.xview_moveto(max(0,(left+3000)/6000-.05));self.canvas.yview_moveto(max(0,(top+3000)/6000-.05))


class PaperOrganizer(tk.Tk):
    def __init__(self):
        super().__init__();self.store=Store(app_database());self.current_id=None;self.current=None
        self.title(APP_NAME);self.geometry("1320x820");self.minsize(980,640);self.configure(background="#f8fafc")
        style=ttk.Style(self)
        if "clam" in style.theme_names():style.theme_use("clam")
        style.configure("TFrame",background="#f8fafc");style.configure("TLabel",background="#f8fafc",foreground="#0f172a");style.configure("TButton",background="#ffffff",foreground="#1e293b",bordercolor="#cbd5e1",padding=(10,7));style.map("TButton",background=[("active","#e2e8f0")]);style.configure("TEntry",fieldbackground="#ffffff",foreground="#0f172a",bordercolor="#94a3b8",padding=7);style.configure("Treeview",background="#ffffff",fieldbackground="#ffffff",foreground="#1e293b",rowheight=30);style.configure("Treeview.Heading",background="#e2e8f0",foreground="#334155");style.configure("TNotebook",background="#f8fafc");style.configure("TNotebook.Tab",background="#e2e8f0",foreground="#334155",padding=(13,7));style.map("TNotebook.Tab",background=[("selected","#ffffff")]);style.configure("TPanedwindow",background="#cbd5e1")
        self.option_add("*tearOff",False);self.make_menu();self.make_ui();self.refresh()

    def make_menu(self):
        menu=tk.Menu(self);file=tk.Menu(menu);file.add_command(label="New Paper",command=self.new_paper,accelerator="⌘N");file.add_command(label="Import Backup…",command=self.import_backup);file.add_command(label="Export Backup…",command=self.export_backup);file.add_separator();file.add_command(label="Quit",command=self.destroy,accelerator="⌘Q");menu.add_cascade(label="File",menu=file);self.config(menu=menu);self.bind("<Command-n>",lambda _e:self.new_paper())

    def make_ui(self):
        header=ttk.Frame(self,padding=(18,12));header.pack(fill="x");ttk.Label(header,text="P",foreground="white",background="#1e293b",font=("Georgia",20,"bold"),padding=(11,5)).pack(side="left");brand=ttk.Frame(header);brand.pack(side="left",padx=10);ttk.Label(brand,text=APP_NAME,font=("TkDefaultFont",16,"bold")).pack(anchor="w");ttk.Label(brand,text="Research library",foreground="#64748b").pack(anchor="w")
        self.search_var=tk.StringVar();search=ttk.Entry(header,textvariable=self.search_var,width=46);search.pack(side="left",fill="x",expand=True,padx=35);search.insert(0,"");self.search_var.trace_add("write",lambda *_:self.refresh_papers())
        ttk.Button(header,text="＋ Add Paper",command=self.new_paper).pack(side="right")
        body=ttk.Panedwindow(self,orient="horizontal");body.pack(fill="both",expand=True,padx=14,pady=(0,14));left=ttk.Frame(body,padding=10);right=ttk.Frame(body,padding=10);body.add(left,weight=1);body.add(right,weight=4)
        ttk.Label(left,text="CATEGORIES",foreground="#64748b").pack(anchor="w");self.categories=ttk.Treeview(left,show="tree",height=12);self.categories.pack(fill="x",pady=(5,12));self.categories.bind("<<TreeviewSelect>>",lambda _e:self.refresh_papers())
        category_buttons=ttk.Frame(left);category_buttons.pack(fill="x");ttk.Button(category_buttons,text="＋",width=3,command=self.add_category).pack(side="left");ttk.Button(category_buttons,text="Rename",command=self.rename_category).pack(side="left",padx=4);ttk.Button(category_buttons,text="Delete",command=self.delete_category).pack(side="left")
        ttk.Separator(left).pack(fill="x",pady=12);ttk.Label(left,text="PAPERS",foreground="#64748b").pack(anchor="w");self.papers=ttk.Treeview(left,columns=("status",),show="tree headings");self.papers.heading("#0",text="Title");self.papers.heading("status",text="Status");self.papers.column("status",width=70,anchor="center");self.papers.pack(fill="both",expand=True,pady=5);self.papers.bind("<<TreeviewSelect>>",self.select_paper)
        toolbar=ttk.Frame(right);toolbar.pack(fill="x");self.article_title=ttk.Label(toolbar,text="Select a paper",font=("Georgia",24,"bold"));self.article_title.pack(side="left");ttk.Button(toolbar,text="Delete",command=self.delete_paper).pack(side="right");ttk.Button(toolbar,text="Edit",command=self.edit_paper).pack(side="right",padx=6)
        self.tabs=ttk.Notebook(right);self.tabs.pack(fill="both",expand=True,pady=(12,0));self.details=tk.Text(self.tabs,wrap="word",state="disabled",font=("TkDefaultFont",12),padx=18,pady=18);self.tabs.add(self.details,text="Paper Details")
        self.map_view=MindMapView(self.tabs,self.store,lambda:None);self.tabs.add(self.map_view,text="Mind Map")
        comments=ttk.Frame(self.tabs,padding=12);self.tabs.add(comments,text="Comments");self.comment_list=tk.Listbox(comments);self.comment_list.pack(fill="both",expand=True);composer=ttk.Frame(comments);composer.pack(fill="x",pady=(8,0));self.comment_var=tk.StringVar();ttk.Entry(composer,textvariable=self.comment_var).pack(side="left",fill="x",expand=True);ttk.Button(composer,text="Add Comment",command=self.add_comment).pack(side="left",padx=6);ttk.Button(composer,text="Delete",command=self.delete_comment).pack(side="left")

    def refresh(self):self.refresh_categories();self.refresh_papers()
    def refresh_categories(self):
        selected=self.selected_category();self.categories.delete(*self.categories.get_children());self.categories.insert("","end",iid="all",text="All Papers",open=True);fields=self.store.fields();pending=fields[:]
        while pending:
            progressed=False
            for field in pending[:]:
                parent=field["parentId"] or "all"
                if self.categories.exists(parent):self.categories.insert(parent,"end",iid=field["id"],text=field["name"],open=True);pending.remove(field);progressed=True
            if not progressed:break
        target=selected if selected and self.categories.exists(selected) else "all";self.categories.selection_set(target)
    def selected_category(self):return self.categories.selection()[0] if hasattr(self,"categories") and self.categories.selection() else "all"
    def refresh_papers(self):
        if not hasattr(self,"papers"):return
        selected=self.selected_category();query={} if selected=="all" else {"fieldId":selected};items=self.store.articles(query);term=self.search_var.get().strip().lower();items=[item for item in items if term in item["title"].lower() or any(term in author["author"]["name"].lower() for author in item["authors"])] if term else items
        self.papers.delete(*self.papers.get_children())
        for item in items:self.papers.insert("","end",iid=item["id"],text=item["title"],values=(STATUS_LABEL.get(item["readingStatus"],item["readingStatus"]),))
        if self.current_id and self.papers.exists(self.current_id):self.papers.selection_set(self.current_id)
    def select_paper(self,_event=None):
        selection=self.papers.selection()
        if not selection:return
        self.current_id=selection[0];self.current=self.store.article(self.current_id);self.article_title.configure(text=self.current["title"]);self.show_details();self.map_view.load(self.current);self.show_comments()
    def show_details(self):
        article=self.current;authors=", ".join(item["author"]["name"] for item in article["authors"]) or "No authors";keywords=", ".join(item["keyword"]["name"] for item in article["keywords"]) or "None"
        sections=[("Authors",authors),("Reading Status",STATUS_LABEL.get(article["readingStatus"],article["readingStatus"])),("Record Type",article.get("recordType")),("Publication Date",article.get("publicationDateText") or article.get("publicationDate")),("DOI",article.get("doi")),("Keywords",keywords),("Abstract",article.get("abstract")),("General Notes",article.get("generalNotes")),("Scope",article.get("scope")),("Key Claims",article.get("keyClaims")),("Limitations",article.get("limitations")),("Future Work",article.get("futureWork")),("Interesting to Me",article.get("interestingToMe"))]
        self.details.configure(state="normal");self.details.delete("1.0","end");self.details.tag_configure("heading",font=("TkDefaultFont",12,"bold"),foreground="#334155",spacing1=10,spacing3=3)
        for heading,value in sections:
            if value:self.details.insert("end",heading+"\n","heading");self.details.insert("end",str(value)+"\n")
        self.details.configure(state="disabled")
    def new_paper(self):PaperDialog(self,on_save=lambda payload:self.after_save(self.store.save_article(payload)))
    def edit_paper(self):
        if self.current:PaperDialog(self,self.current,lambda payload:self.after_save(self.store.save_article(payload,self.current_id)))
    def after_save(self,article):self.current_id=article["id"];self.refresh_papers();self.papers.selection_set(self.current_id);self.select_paper()
    def delete_paper(self):
        if self.current_id and messagebox.askyesno(APP_NAME,f'Delete “{self.current["title"]}”?',parent=self):
            with self.store.connect() as db:db.execute('DELETE FROM "Article" WHERE id=?',(self.current_id,))
            self.current_id=None;self.current=None;self.article_title.configure(text="Select a paper");self.refresh_papers()
    def add_category(self):
        name=simpledialog.askstring(APP_NAME,"Category name:",parent=self)
        if name:
            parent=self.selected_category();parent=None if parent=="all" else parent;stamp=now()
            with self.store.connect() as db:db.execute('INSERT INTO "ResearchField"(id,name,description,parentId,displayOrder,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?)',(new_id(),name.strip(),None,parent,0,stamp,stamp))
            self.refresh_categories()
    def rename_category(self):
        field_id=self.selected_category()
        if field_id=="all":return
        name=simpledialog.askstring(APP_NAME,"New category name:",initialvalue=self.categories.item(field_id,"text"),parent=self)
        if name:
            with self.store.connect() as db:db.execute('UPDATE "ResearchField" SET name=?,updatedAt=? WHERE id=?',(name.strip(),now(),field_id))
            self.refresh_categories()
    def delete_category(self):
        field_id=self.selected_category()
        if field_id!="all" and messagebox.askyesno(APP_NAME,"Delete this category and remove its paper assignments?",parent=self):
            with self.store.connect() as db:db.execute('DELETE FROM "ArticleField" WHERE fieldId=?',(field_id,));db.execute('UPDATE "ResearchField" SET parentId=NULL WHERE parentId=?',(field_id,));db.execute('DELETE FROM "ResearchField" WHERE id=?',(field_id,))
            self.refresh()
    def show_comments(self):
        self.comment_list.delete(0,"end")
        for comment in self.current.get("comments",[]):self.comment_list.insert("end",comment["body"]);self.comment_list.itemconfig("end",foreground="#334155")
    def add_comment(self):
        body=self.comment_var.get().strip()
        if not body or not self.current_id:return
        stamp=now()
        with self.store.connect() as db:db.execute('INSERT INTO "Comment"(id,articleId,parentId,nodeId,body,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?)',(new_id(),self.current_id,None,None,body,stamp,stamp))
        self.comment_var.set("");self.current=self.store.article(self.current_id);self.show_comments()
    def delete_comment(self):
        selected=self.comment_list.curselection()
        if not selected:return
        comment=self.current["comments"][selected[0]]
        with self.store.connect() as db:db.execute('DELETE FROM "Comment" WHERE id=?',(comment["id"],))
        self.current=self.store.article(self.current_id);self.show_comments()
    def export_backup(self):
        filename=filedialog.asksaveasfilename(defaultextension=".db",initialfile="paper-organizer-backup.db",filetypes=(("SQLite database","*.db"),),parent=self)
        if filename:shutil.copy2(self.store.path,filename)
    def import_backup(self):
        filename=filedialog.askopenfilename(filetypes=(("SQLite database","*.db"),),parent=self)
        if filename and messagebox.askyesno(APP_NAME,"Replace the current library with this backup?",parent=self):shutil.copy2(filename,self.store.path);self.current=None;self.current_id=None;self.refresh()


if __name__ == "__main__": PaperOrganizer().mainloop()
