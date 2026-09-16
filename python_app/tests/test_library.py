import json
import sqlite3

import pytest

from paperorganizer.schemas import EdgeData, MapData, Named, NodeData, PaperData


def test_category_hierarchy_and_duplicate_guard(library):
    root = library.add_category("Science")
    child = library.add_category("AI", root.id)
    assert [(x.name, x.parent_id) for x in library.categories()] == [("Science", None), ("AI", root.id)]
    with pytest.raises(ValueError):
        library.add_category("ai", root.id)
    library.delete_category(root.id, "move", True)
    assert library.categories()[0].id == child.id
    assert library.categories()[0].parent_id is None


def test_paper_search_map_comments_json_and_backup(library, tmp_path):
    category = library.add_category("Networks")
    paper_id = library.save_paper(PaperData(
        title="Graph Learning", authors=[Named(name="Ada Lovelace")],
        abstract="A neural graph study", keywords=[Named(name="GNN")],
        category_ids=[category.id], reading_status="READING",
    ))
    map_data = MapData(
        nodes=[NodeData(id="a", title="Root", content="<p>Visible</p>", x=10, y=20),
               NodeData(id="b", title="Child", x=300, y=150, color_token="muted-green")],
        edges=[EdgeData(id="edge", source_id="a", target_id="b")],
    )
    library.save_map(paper_id, map_data)
    comment_id = library.add_comment(paper_id, "Important result")
    library.add_comment(paper_id, "Agreed", parent_id=comment_id, node_id="a")
    assert library.search("Lovelace")[0].id == paper_id
    assert library.search("Important")[0].id == paper_id
    assert library.papers(category.id)[0].id == paper_id
    exported = library.article_json(paper_id)
    assert exported["article"]["mindMap"]["nodes"][1]["colorToken"] == "muted-green"
    json.dumps(exported, default=str)
    backup = tmp_path / "backup.db"
    library.backup(backup)
    with sqlite3.connect(backup) as connection:
        assert connection.execute("select count(*) from Article").fetchone()[0] == 1


def test_invalid_edge_rejected():
    with pytest.raises(ValueError):
        MapData(nodes=[NodeData(id="a", x=0, y=0)], edges=[EdgeData(id="x", source_id="a", target_id="missing")])
