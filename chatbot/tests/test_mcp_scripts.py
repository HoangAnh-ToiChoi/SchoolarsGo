"""Hai script của phần xếp hạng: biến môi trường sai thì chỉ nêu tên biến, không in giá trị."""

import pytest

from scripts import rank_snapshot, warm_rank

SECRET = "zqxprivate"


@pytest.mark.parametrize("script", [rank_snapshot, warm_rank])
@pytest.mark.parametrize(
    ("name", "value"),
    [("RANK_KEY", f"{SECRET}é"), ("RANK_URL", f"http://{SECRET}.example"), ("DATA_VERSION", f"{SECRET}!")],
)
def test_bad_environment_names_the_variable_only(monkeypatch, capsys, script, name, value):
    monkeypatch.setenv("MCP_DATABASE_URL", "postgresql://127.0.0.1:1/none")
    monkeypatch.setenv(name, value)
    with pytest.raises(SystemExit) as stopped:
        script.main()
    assert name in str(stopped.value) and SECRET not in str(stopped.value)
    # Traceback in cả lỗi gốc nếu còn nối với nó
    assert stopped.value.__suppress_context__
    output = capsys.readouterr()
    assert SECRET not in output.out + output.err
