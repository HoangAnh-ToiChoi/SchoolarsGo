"""Phép so bản đóng băng: cột thêm sau mà còn trống không phải là đổi dữ liệu."""

import runpy
from pathlib import Path

SCRIPT = runpy.run_path(str(Path(__file__).parent.parent / "eval/freezeVersion.py"))
frozen_shape, digest = SCRIPT["frozen_shape"], SCRIPT["digest"]
FROZEN = {"id": "a", "deadline": None, "title": "Học bổng mẫu"}


def test_empty_columns_added_later_keep_the_same_hash():
    row = {**FROZEN, "key_info": None, "public_url": None}
    assert digest([frozen_shape(row)]) == digest([FROZEN])


def test_a_value_in_a_new_or_an_old_column_is_a_change():
    for change in ({"key_info": "Hạn nộp: 01/02/2027"}, {"deadline": "2027-02-01"}):
        assert digest([frozen_shape({**FROZEN, **change})]) != digest([FROZEN])


def test_an_old_column_that_disappears_is_a_change():
    assert digest([frozen_shape({"id": "a", "title": "Học bổng mẫu"})]) != digest([FROZEN])
