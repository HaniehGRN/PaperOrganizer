from paperorganizer.mindmap import MindMapEditor, NodeItem
from paperorganizer.schemas import Named, PaperData
from paperorganizer.ui import MainWindow


def test_window_renders_and_search_layout_is_separate(qtbot, library):
    library.save_paper(PaperData(title="A visible paper", authors=[Named(name="A. Author")]))
    window = MainWindow(library)
    qtbot.addWidget(window)
    window.show()
    assert window.windowTitle() == "Paper Organizer"
    window.show_search()
    assert window.search.input.placeholderText() == "Search library"
    assert window.search.input.geometry().width() > 100


def test_mind_map_content_color_undo_and_autosave(qtbot, library):
    paper_id = library.save_paper(PaperData(title="Map paper"))
    editor = MindMapEditor(library)
    qtbot.addWidget(editor)
    editor.load(library.paper(paper_id))
    editor.add_node()
    item = next(iter(editor.nodes.values()))
    assert isinstance(item, NodeItem)
    item.data.content = "<p>Social <strong>interaction</strong></p>"
    item.refresh()
    assert "Social" in item.text.toPlainText()
    item.setSelected(True)
    editor.color("muted-rose")
    assert item.data.color_token == "muted-rose"
    editor.undo()
    assert next(iter(editor.nodes.values())).data.color_token == "default"
    editor.save()
    assert library.paper(paper_id).nodes[0].content.startswith("<p>Social")
