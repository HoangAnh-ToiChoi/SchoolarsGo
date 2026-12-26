"""Phép so bản đóng băng: cột thêm sau mà còn trống không phải là đổi dữ liệu."""

import runpy
from pathlib import Path

import pytest

from chatbot.config.settings import Settings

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


def test_deadline_columns_of_migration_009_do_not_change_the_frozen_v1():
    row = {**FROZEN, "deadlines": None, "deadline_checked_at": None}
    assert digest([frozen_shape(row)]) == digest([FROZEN])


def test_a_version_is_only_frozen_from_its_own_data():
    check_name = SCRIPT["check_name"]
    check_name("v1", Settings(data_version=""))
    check_name("v2final", Settings(data_version="v2"))
    for name, serving in (("v2", ""), ("v1", "v2")):
        with pytest.raises(SystemExit):
            check_name(name, Settings(data_version=serving))
