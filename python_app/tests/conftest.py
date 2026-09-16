from pathlib import Path

import pytest

from paperorganizer.database import migrate
from paperorganizer.services import Library


@pytest.fixture
def library(tmp_path: Path):
    return Library(migrate(tmp_path / "library.db"))
