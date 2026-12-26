import json
import math

import httpx
import pytest

from chatbot.data.load import load_index
from chatbot.data.vectors import encode_chunks
from chatbot.llm.mock import MockOllamaChat
from chatbot.llm.ollama import NUM_CTX, OllamaChat, chat_body, native_base_url
from chatbot.retrieval.encoder import MockEncoder
from chatbot.spike.gate import evaluate, passed, time_for_300_tokens, turn_summary
from chatbot.spike.history import TURNS, history_for
from chatbot.spike.memory import MemorySampler, Probes, memory_summary
from chatbot.spike.report import build_report, format_table, write_json, write_turns_csv
from chatbot.spike.run import SpikeConfig, encode_timings, run_model
from chatbot.spike.turn import TOP_K, measure_generation

pytestmark = pytest.mark.anyio


@pytest.fixture
def loaded_client(chunks, tmp_path, client):
    vectors = tmp_path / "vectors.parquet"
    encode_chunks(chunks, MockEncoder(), vectors)
    load_index(client, chunks, vectors, None)
    return client


def ticker(step: float = 0.5):
    now = [0.0]

    def clock() -> float:
        now[0] += step
        return now[0]

    return clock


def test_history_rotates_six_turns():
    first, second = history_for(0), history_for(1)
    assert len(first) == 2 * len(TURNS) == 12
    assert first[0].role == "user" and first[1].role == "assistant"
    assert first[0].content != second[0].content


def test_ollama_body_and_url():
    assert native_base_url("http://127.0.0.1:11434/v1/") == "http://127.0.0.1:11434"
    body = chat_body("m", [{"role": "user", "content": "hi"}], NUM_CTX, 300)
    assert body["options"]["num_ctx"] == 4096 and body["stream"] is True


async def test_ollama_chat_streams_native_lines():
    lines = [
        {"message": {"content": "Xin"}, "done": False},
        {"message": {"content": " chào"}, "done": False},
        {
            "done": True,
            "prompt_eval_count": 2500,
            "prompt_eval_duration": 2_000_000_000,
            "eval_count": 2,
            "eval_duration": 100_000_000,
        },
    ]

    def handler(request: httpx.Request) -> httpx.Response:
        assert (
            request.url.path == "/api/chat" and json.loads(request.content)["options"]["num_ctx"] == NUM_CTX
        )
        return httpx.Response(200, text="\n".join(json.dumps(line) for line in lines))

    chat = OllamaChat("http://ollama/v1", "m", transport=httpx.MockTransport(handler))
    generation = await measure_generation(chat.chunks([{"role": "user", "content": "hi"}]), ticker(0.5))
    assert generation.text == "Xin chào" and generation.pieces == 2
    assert generation.promptTokens == 2500 and generation.prefillS == 2.0
    assert generation.serverTps == pytest.approx(20.0)
    assert generation.ttftS == 0.5 and generation.totalS == 1.5


def test_gate_pass_and_fail():
    good = {key: {"p50": 1.0, "p95": 2.0} for key in ("e2eTtftS", "prefillS", "encodeSearchS")}
    good["encodeSearchS"] = {"p50": 0.05, "p95": 0.1}
    good["serverTps"] = {"p50": 15.0}
    memory = {"swapGrowthMb": 10.0, "pressureMax": 1}
    assert passed(evaluate(good, memory))
    slow = {**good, "serverTps": {"p50": 5.0}}
    assert not passed(evaluate(slow, memory))
    assert not passed(evaluate(good, {"swapGrowthMb": 2048.0, "pressureMax": 4}))


def test_memory_summary_peaks_and_swap_growth():
    rows = [
        {
            "phase": "m",
            "pythonMb": 900,
            "ollamaMb": 2500,
            "qdrantMb": 150,
            "postgresMb": 30,
            "swapUsedMb": 3600,
            "pressureLevel": 1,
            "freePercent": 30,
        },
        {
            "phase": "m",
            "pythonMb": 950,
            "ollamaMb": 3000,
            "qdrantMb": 160,
            "postgresMb": 30,
            "swapUsedMb": 3700,
            "pressureLevel": 2,
            "freePercent": 20,
        },
    ]
    summary = memory_summary(rows, 3500)
    assert summary["ollamaPeakMb"] == 3000 and summary["dockerPeakMb"] == 190
    assert summary["stackPeakMb"] == 950 + 3000 + 160 + 30
    assert summary["swapGrowthMb"] == 200 and summary["pressureMax"] == 2 and summary["freePercentMin"] == 20


async def test_run_model_with_mock_chat_end_to_end(loaded_client, tmp_path):
    fake = Probes(
        python_mb=lambda: 800.0,
        ollama_mb=lambda: 2600.0,
        swap_used_mb=lambda: 3600.0,
        pressure_level=lambda: 1,
        free_percent=lambda: 25,
        docker_mb=lambda: {"qdrant": 150.0, "postgres": 30.0},
    )
    queries = ["học bổng Erasmus châu Âu", "học bổng Nhật Bản", "học bổng Úc"]
    encoder = MockEncoder()
    assert len(encode_timings(encoder, queries, rounds=2, clock=ticker(0.01))) == 5
    with MemorySampler(tmp_path / "memory.csv", probes=fake, interval=0.01) as sampler:
        config = SpikeConfig(queries, rounds=2, warmup=1, parallel_pairs=1)
        run = await run_model(
            MockOllamaChat("mock-4b"), encoder, loaded_client, config, sampler, ticker(0.01)
        )
    assert len(run.warmup) == 3 and len(run.turns) == 3 and len(run.parallel) == 1
    assert all(turn.docs == TOP_K for turn in run.turns)
    assert run.info["model"] == "mock-4b"
    summary = turn_summary(run.turns)
    assert summary["promptTokens"]["p50"] > 0 and not math.isnan(time_for_300_tokens(summary))
    report = build_report([run], sampler.rows, {"mode": "mock"})
    model = report["models"][0]
    assert model["memory"]["ollamaPeakMb"] == 2600.0 and len(model["checks"]) == 7 and model["errors"] == []
    assert "mock-4b" in format_table(report)
    write_json(report, tmp_path / "spike.json")
    write_turns_csv([run], tmp_path / "turns.csv")
    assert json.loads((tmp_path / "spike.json").read_text(encoding="utf-8"))["mode"] == "mock"
    assert len((tmp_path / "turns.csv").read_text(encoding="utf-8").splitlines()) == 4
    assert (tmp_path / "memory.csv").read_text(encoding="utf-8").startswith("t,phase,")


async def test_run_model_records_timeouts_and_keeps_going(loaded_client):
    class FlakyChat(MockOllamaChat):
        calls = 0

        async def chunks(self, messages):
            FlakyChat.calls += 1
            if FlakyChat.calls == 2:
                raise httpx.ReadTimeout("chậm")
            async for chunk in super().chunks(messages):
                yield chunk

    config = SpikeConfig(["học bổng Úc", "học bổng Nhật Bản"], rounds=1, warmup=0, parallel_pairs=0)
    run = await run_model(FlakyChat("flaky"), MockEncoder(), loaded_client, config, None, ticker(0.01))
    assert len(run.turns) == 1 and len(run.errors) == 1 and "ReadTimeout" in run.errors[0]
    report = build_report([run], [], {})
    assert report["models"][0]["passed"] is False


def test_cli_smoke_chat_in_mock(tmp_path, monkeypatch, capsys):
    from chatbot.cli.main import main

    monkeypatch.setenv("CHATBOT_MODE", "mock")
    queries = tmp_path / "q.txt"
    queries.write_text("xin chào\nhạn nộp học bổng Chevening\n", encoding="utf-8")
    main(["smokeChat", "--queries", str(queries), "--out-dir", str(tmp_path)])
    out = capsys.readouterr().out
    assert "[greeting]" in out and "[sql]" in out
    saved = json.loads(next(tmp_path.glob("smokeChat-*.json")).read_text(encoding="utf-8"))
    assert len(saved["rows"]) == 5 and saved["rows"][-1]["history"] == 2
