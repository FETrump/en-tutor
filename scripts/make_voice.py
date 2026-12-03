"""用微软 Edge 神经语音预生成离线朗读音频与 voice-map。

运行前需安装依赖：`pip install edge-tts`
生成阶段需要联网一次，产物写入 public/voice/，之后运行时完全离线。
修改 prompts.json 或字母题的 speak 后必须重跑：`npm run voice`。
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import sys
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
CONTENT_DIR = ROOT / "src" / "content"
VOICE_DIR = ROOT / "public" / "voice"
MAP_FILE = CONTENT_DIR / "voice-map.json"

# 英文统一用 Jenny（明亮亲切），中文按设置切换晓伊 / 云希
EN_VOICE = "en-US-JennyNeural"
EN_RATE = "-10%"
ZH_VOICES = {
    "xiaoyi": "zh-CN-XiaoyiNeural",
    "yunxi": "zh-CN-YunxiNeural",
}
ZH_RATE = "-5%"

# 并发过高容易被服务端限流，4 路在稳定性与速度之间比较均衡
CONCURRENCY = 4
RETRIES = 3


def load_json(path: Path) -> dict:
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def collect_entries() -> list[tuple[str, str, str, str]]:
    """收集需要预生成音频的文本，返回 (map 键, 文本, 音色, 语速)。

    键规则与 useSpeech 保持一致：英文 `en:<文本>`，中文 `zh:<音色>:<文本>`。
    同一文本只生成一次，避免重复文件。
    """
    content = load_json(CONTENT_DIR / "units.json")
    prompts = load_json(CONTENT_DIR / "prompts.json")
    entries: list[tuple[str, str, str, str]] = []
    seen: set[str] = set()

    def add(key: str, text: str, voice: str, rate: str) -> None:
        if key in seen or not text.strip():
            return
        seen.add(key)
        entries.append((key, text, voice, rate))

    # 教师指令与中文解释
    for text in prompts["en"].values():
        add(f"en:{text}", text, EN_VOICE, EN_RATE)
    for text in prompts["zh"].values():
        for voice_id, voice_name in ZH_VOICES.items():
            add(f"zh:{voice_id}:{text}", text, voice_name, ZH_RATE)

    # 题目内容只预生成字母题的单字母；图片题单词统一走系统语音，
    # 这样新增单词不必重跑脚本，也能保证自动切题与手动点音标是同一个音色。
    for unit in content["units"]:
        for level in unit["levels"]:
            for question in level["questions"]:
                if question["type"] != "letter-pick":
                    continue
                text = question["speak"]
                add(f"en:{text}", text, EN_VOICE, EN_RATE)

    return entries


def file_name(key: str) -> str:
    """用键的哈希做文件名：中文与标点不能安全出现在路径里，同时天然去重。"""
    return hashlib.sha1(key.encode("utf-8")).hexdigest()[:12] + ".mp3"


async def synthesize(entry: tuple[str, str, str, str], sem: asyncio.Semaphore) -> bool:
    key, text, voice, rate = entry
    target = VOICE_DIR / file_name(key)
    # 幂等：已生成且非空则跳过，便于只补新增文案
    if target.exists() and target.stat().st_size > 0:
        return True

    async with sem:
        for attempt in range(1, RETRIES + 1):
            try:
                communicate = edge_tts.Communicate(text, voice, rate=rate)
                tmp = target.with_suffix(".tmp")
                await communicate.save(str(tmp))
                tmp.replace(target)
                print(f"  + {target.name}  {text}")
                return True
            except Exception as exc:  # noqa: BLE001 - 网络异常类型较多，统一重试
                if attempt == RETRIES:
                    print(f"  ! failed [{voice}] {text!r}: {exc}")
                    return False
                await asyncio.sleep(attempt * 2)
    return False


async def main() -> int:
    if not (CONTENT_DIR / "units.json").exists():
        print("units.json not found", file=sys.stderr)
        return 1

    entries = collect_entries()
    VOICE_DIR.mkdir(parents=True, exist_ok=True)

    print(f"voice entries: {len(entries)}")
    sem = asyncio.Semaphore(CONCURRENCY)
    results = await asyncio.gather(*(synthesize(entry, sem) for entry in entries))

    mapping: dict[str, str] = {}
    for entry, ok in zip(entries, results):
        if not ok:
            continue
        key = entry[0]
        mapping[key] = f"voice/{file_name(key)}"

    # 清理脚本不再生成的旧条目：连同音频文件一起删除，避免废弃语音长期占用安装包。
    # 仍被其它键引用的文件必须保留，防止误删（正常情况下每个键的文件名唯一）。
    existing = load_json(MAP_FILE) if MAP_FILE.exists() else {}
    keep_files = {Path(path).name for path in mapping.values()}
    stale_files = {
        Path(path).name
        for key, path in existing.items()
        if key not in mapping and Path(path).name not in keep_files
    }
    for name in stale_files:
        (VOICE_DIR / name).unlink(missing_ok=True)

    # 排序后写入，diff 更稳定
    MAP_FILE.write_text(
        json.dumps(mapping, ensure_ascii=False, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )

    failed = results.count(False)
    total_bytes = sum((VOICE_DIR / Path(path).name).stat().st_size for path in mapping.values())
    print(f"map: {len(mapping)} entries -> {MAP_FILE.relative_to(ROOT)}")
    print(f"audio: {total_bytes / 1024:.0f} KB in {VOICE_DIR.relative_to(ROOT)}")
    if stale_files:
        print(f"pruned: {len(stale_files)} stale audio files")
    if failed:
        print(f"{failed} entries failed; re-run `npm run voice` to retry", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
