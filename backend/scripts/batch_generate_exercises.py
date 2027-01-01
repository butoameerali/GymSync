#!/usr/bin/env python3
"""
Rock-solid Batch Exercise GIF Generator for GymSync via Google Flow (flow.google.com).
Uses live CDP connection + direct flow-content.google MP4 fetch (no hover/download flakiness).
"""

import argparse
import asyncio
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path
from playwright.async_api import async_playwright

REPO_ROOT = Path('/home/mir/Documents/GymSync')
BACKEND_DIR = REPO_ROOT / 'backend'
PUBLIC_EXERCISES_DIR = REPO_ROOT / 'frontend' / 'public' / 'exercises'
PROGRESS_FILE = BACKEND_DIR / 'scripts' / 'generation_progress.json'
FLOW_PROJECT_URL = os.environ.get(
    'FLOW_PROJECT_URL',
    'https://flow.google.com/project/37a712e3-dbeb-47c4-8225-47c118fad5b7'
)


def slugify(name: str) -> str:
    s = name.lower().strip()
    s = re.sub(r'\([^)]*\)', '', s)
    s = re.sub(r'[^a-z0-9]+', '-', s)
    return s.strip('-') or 'exercise'


def build_instructor_prompt(ex: dict) -> str:
    name = ex.get('name', 'exercise').strip()
    equipment = (ex.get('equipmentRequired') or 'Bodyweight').strip()
    primary = (ex.get('primaryMuscle') or ex.get('category') or '').strip()
    eq_text = 'with no equipment' if equipment.lower() in ('bodyweight', 'none') else f'using {equipment.lower()}'
    muscle_text = f', focusing on the {primary.lower()}' if primary else ''
    return (
        f"Clean minimalist fitness studio instructional video, fixed side-three-quarter camera angle, "
        f"plain bright light-gray seamless background, professional male athletic instructor in fitted dark athletic wear "
        f"demonstrating {name} {eq_text}{muscle_text}. "
        f"Perform 2 slow, smooth, textbook-form repetitions suitable for a seamless looping exercise GIF. "
        f"No text overlays, no watermarks, no camera shake, crisp even studio lighting."
    )


def fetch_queue_from_db(pending_only: bool = False) -> list:
    node_script = """
import dns from 'dns';
dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();
import Exercise from './models/Exercise.js';

const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
await mongoose.connect(uri);

const active = await Exercise.find({ status: { $ne: 'archived' } })
  .select('exerciseId name category primaryMuscle equipmentRequired difficulty gifUrl videoUrl mediaUrl isHomeWorkout isAiTrackable')
  .lean();

const isLocal = (ex) => (ex.gifUrl || ex.videoUrl || ex.mediaUrl || '').startsWith('/exercises/');
const isMissing = (ex) => !(ex.gifUrl || ex.videoUrl || ex.mediaUrl || '').trim();

const filtered = active.filter(ex => !isLocal(ex));
filtered.sort((a, b) => {
  const am = isMissing(a) ? 0 : 1;
  const bm = isMissing(b) ? 0 : 1;
  if (am !== bm) return am - bm;

  const aa = a.isAiTrackable ? 0 : 1;
  const ba = b.isAiTrackable ? 0 : 1;
  if (aa !== ba) return aa - ba;

  const ah = a.isHomeWorkout ? 0 : 1;
  const bh = b.isHomeWorkout ? 0 : 1;
  if (ah !== bh) return ah - bh;

  return (a.name || '').localeCompare(b.name || '');
});

console.log(JSON.stringify(filtered));
await mongoose.disconnect();
"""
    res = subprocess.run(
        ['node', '--input-type=module', '-e', node_script],
        cwd=str(BACKEND_DIR),
        capture_output=True,
        text=True,
        check=True
    )
    lines = [ln.strip() for ln in res.stdout.splitlines() if ln.strip().startswith('[')]
    if not lines:
        raise RuntimeError(f"Could not parse exercise queue from DB. Output: {res.stdout[:300]}")
    items = json.loads(lines[-1])
    if pending_only:
        items = [x for x in items if not (x.get('gifUrl') or x.get('videoUrl') or x.get('mediaUrl') or '').strip()]
    return items


def load_progress() -> dict:
    if PROGRESS_FILE.exists():
        try:
            return json.loads(PROGRESS_FILE.read_text())
        except Exception:
            pass
    return {'completed': {}, 'failed': {}}


def save_progress(data: dict) -> None:
    PROGRESS_FILE.write_text(json.dumps(data, indent=2))


def update_db_media(exercise_id: str, slug: str) -> None:
    gif_path = f'/exercises/{slug}.gif'
    video_path = f'/exercises/{slug}.mp4'
    node_script = f"""
import dns from 'dns';
dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();
import Exercise from './models/Exercise.js';

const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
await mongoose.connect(uri);
await Exercise.updateOne(
  {{ exerciseId: {json.dumps(exercise_id)} }},
  {{ $set: {{ mediaUrl: {json.dumps(gif_path)}, gifUrl: {json.dumps(gif_path)}, videoUrl: {json.dumps(video_path)}, updatedBy: 'FlowBatchGenerator' }} }}
);
console.log('DB_UPDATED');
await mongoose.disconnect();
"""
    subprocess.run(
        ['node', '--input-type=module', '-e', node_script],
        cwd=str(BACKEND_DIR),
        check=True,
        capture_output=True,
        text=True
    )


def convert_to_compact_gif(mp4_path: Path, gif_path: Path) -> None:
    cmd = [
        'ffmpeg', '-y', '-i', str(mp4_path),
        '-vf', 'fps=8,scale=320:180:force_original_aspect_ratio=decrease,pad=320:180:(ow-iw)/2:(oh-ih)/2:color=#f8fafc,split[s0][s1];[s0]palettegen=max_colors=64:stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=3',
        str(gif_path)
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


async def ensure_project_page(page):
    if '/edit/' in page.url or '/project/' not in page.url:
        await page.goto(FLOW_PROJECT_URL, wait_until='domcontentloaded')
    try:
        await page.wait_for_selector('[contenteditable="true"]', timeout=20000)
    except Exception:
        pass
    await asyncio.sleep(1.5)


async def get_top_card_img(page) -> str:
    return await page.evaluate('''() => {
        const imgs = Array.from(document.querySelectorAll('img')).filter(el => {
            const r = el.getBoundingClientRect();
            return r.y > 100 && r.y < 420 && r.width > 120 && el.src && el.src.includes('flow.google.com/asb/');
        }).sort((a, b) => a.getBoundingClientRect().y - b.getBoundingClientRect().y);
        return imgs.length ? imgs[0].src : '';
    }''')


async def generate_one(ctx, page, ex: dict) -> dict:
    exercise_id = ex['exerciseId']
    name = ex['name']
    slug = f"{slugify(name)}-{exercise_id.lower().split('-')[-1]}"
    prompt = build_instructor_prompt(ex)
    target_mp4 = PUBLIC_EXERCISES_DIR / f'{slug}.mp4'
    target_gif = PUBLIC_EXERCISES_DIR / f'{slug}.gif'
    PUBLIC_EXERCISES_DIR.mkdir(parents=True, exist_ok=True)

    await ensure_project_page(page)
    prev_top_img = await get_top_card_img(page)

    # Wait for Flow prompt toolbar / mode pill to mount, then verify Video mode (NOT Image!)
    mode_text = 'UNKNOWN'
    for _ in range(15):
        mode_text = await page.evaluate('''() => {
            const btns = Array.from(document.querySelectorAll('button'));
            const m = btns.find(b => {
                const t = b.innerText || '';
                return t.includes('360p') || t.includes('720p') || t.includes('1080p') || t.includes('Video ·') || t.includes('Nano Banana');
            });
            return m ? m.innerText.trim() : 'UNKNOWN';
        }''')
        if mode_text != 'UNKNOWN':
            break
        await asyncio.sleep(1)

    if 'Video' not in mode_text and '360p' not in mode_text and '720p' not in mode_text:
        return {'ok': False, 'error': f'Flow is NOT in Video mode (mode={mode_text}). Stopping to save credits.'}

    print(f"\n🎬 [{exercise_id}] {name}")
    print(f"   Mode: {mode_text.replace(chr(10), ' ')}")

    # Focus contenteditable prompt box & type text using Playwright fill + input event
    editor = page.locator('[contenteditable="true"]').first
    await editor.click(force=True)
    await asyncio.sleep(0.3)
    await page.keyboard.press('Control+A')
    await page.keyboard.press('Backspace')
    await asyncio.sleep(0.2)
    try:
        await editor.fill(prompt)
    except Exception:
        await page.keyboard.type(prompt, delay=1)
    await asyncio.sleep(0.5)

    # Fallback if editor is still empty (e.g. Angular didn't pick up fill)
    ed_len = await page.evaluate('''() => (document.querySelector('[contenteditable="true"]')?.innerText || '').trim().length''')
    if ed_len < 10:
        await editor.click(force=True)
        await page.keyboard.type(prompt, delay=1)
        await asyncio.sleep(0.5)

    # Wait up to 6s for "Start generation" button to become enabled
    clicked = False
    for _ in range(12):
        clicked = await page.evaluate('''() => {
            const btn = document.querySelector('button[aria-label="Start generation"]');
            if (btn && !btn.disabled) { btn.click(); return true; }
            return false;
        }''')
        if clicked:
            break
        await asyncio.sleep(0.5)

    if not clicked:
        page_msg = await page.evaluate('''() => (document.body.innerText || '').slice(0, 1500)''')
        if any(k in page_msg.lower() for k in ('out of credit', 'no credit', 'insufficient credit', 'quota exceeded', 'daily limit')):
            return {'ok': False, 'error': 'CREDITS_EXHAUSTED', 'stop': True}
        return {'ok': False, 'error': f'Start generation button still disabled (editorLen={ed_len})'}

    print("   ⏳ Waiting for video generation...")
    await asyncio.sleep(5)

    # Poll until generation completes (new top card image appears and no % indicator remains)
    ready = False
    for i in range(40):  # up to 200s
        state = await page.evaluate('''() => {
            const topText = (document.body.innerText || '').slice(0, 600);
            const pctMatch = topText.match(/\\b(\\d{1,2})%/);
            const imgs = Array.from(document.querySelectorAll('img')).filter(el => {
                const r = el.getBoundingClientRect();
                return r.y > 100 && r.y < 420 && r.width > 120 && el.src && el.src.includes('flow.google.com/asb/');
            }).sort((a, b) => a.getBoundingClientRect().y - b.getBoundingClientRect().y);
            return { pct: pctMatch ? pctMatch[0] : null, topImg: imgs.length ? imgs[0].src : '' };
        }''')
        if not state['pct'] and state['topImg'] and state['topImg'] != prev_top_img:
            print(f"   ✅ Generated in ~{(i + 1) * 5}s")
            ready = True
            break
        if state['pct']:
            print(f"      Progress: {state['pct']} ({(i + 1) * 5}s)")
        await asyncio.sleep(5)

    if not ready:
        return {'ok': False, 'error': 'Timed out waiting for new video card'}

    # Open the newly created top card editor page to get direct flow-content.google MP4 URL
    await page.evaluate('''() => {
        const imgs = Array.from(document.querySelectorAll('img')).filter(el => {
            const r = el.getBoundingClientRect();
            return r.y > 100 && r.y < 420 && r.width > 120 && el.src && el.src.includes('flow.google.com/asb/');
        }).sort((a, b) => a.getBoundingClientRect().y - b.getBoundingClientRect().y);
        if (imgs.length) imgs[0].click();
    }''')
    await asyncio.sleep(2.5)

    vid_url = ''
    for _ in range(20):
        vid_url = await page.evaluate('''() => {
            const v = document.querySelector('video');
            return v?.currentSrc || v?.src || '';
        }''')
        if vid_url and 'flow-content.google/video/' in vid_url:
            break
        await asyncio.sleep(1)

    if not vid_url:
        return {'ok': False, 'error': 'Could not read flow-content.google video URL on edit page'}

    resp = await ctx.request.get(vid_url)
    body = await resp.body()
    if resp.status != 200 or len(body) < 10000:
        return {'ok': False, 'error': f'Video fetch failed (status={resp.status}, bytes={len(body)})'}

    target_mp4.write_bytes(body)
    convert_to_compact_gif(target_mp4, target_gif)
    update_db_media(exercise_id, slug)
    gif_kb = target_gif.stat().st_size / 1024
    print(f"   🎉 Saved {target_gif.name} ({gif_kb:.0f} KB) & updated MongoDB!")
    return {'ok': True, 'slug': slug, 'gif': f'/exercises/{slug}.gif', 'gifKb': round(gif_kb, 1)}


async def main():
    parser = argparse.ArgumentParser(description='Batch generate original AI exercise GIFs via flow.google.com')
    parser.add_argument('--limit', type=int, default=10, help='Max exercises to process in this run')
    parser.add_argument('--pending-only', action='store_true', help='Only process exercises missing media')
    parser.add_argument('--dry-run', action='store_true', help='List queued exercises without running Flow')
    parser.add_argument('--delay', type=int, default=3, help='Seconds between generations')
    args = parser.parse_args()

    print("📋 Loading priority queue from MongoDB...")
    queue = fetch_queue_from_db(pending_only=args.pending_only)
    progress = load_progress()
    completed_ids = set(progress.get('completed', {}).keys())

    todo = [ex for ex in queue if ex['exerciseId'] not in completed_ids][:args.limit]
    print(f"   Total remaining (non-local): {len(queue)} | Already logged done: {len(completed_ids)} | This batch: {len(todo)}")

    if not todo:
        print("✅ Nothing left to generate for this filter!")
        return

    if args.dry_run:
        for idx, ex in enumerate(todo, 1):
            tag = 'HAS_GITHUB_GIF' if (ex.get('gifUrl') or ex.get('videoUrl')) else 'MISSING_MEDIA'
            print(f"{idx:2d}. [{ex['exerciseId']}] {ex['name']} ({ex['category']} / {ex['equipmentRequired']}) [{tag}]")
        return

    async with async_playwright() as p:
        try:
            browser = await p.chromium.connect_over_cdp('http://localhost:9222')
        except Exception:
            print("❌ Could not connect to Chrome CDP at http://localhost:9222")
            sys.exit(1)

        ctx = browser.contexts[0]
        page = next((pg for pg in ctx.pages if 'flow.google.com' in pg.url), None)
        if not page:
            page = ctx.pages[0] if ctx.pages else await ctx.new_page()
        await ensure_project_page(page)

        consecutive_failures = 0
        for idx, ex in enumerate(todo, 1):
            print(f"\n[{idx}/{len(todo)}] Starting {ex['exerciseId']} - {ex['name']}...")
            try:
                res = await generate_one(ctx, page, ex)
                if res['ok']:
                    consecutive_failures = 0
                    progress['completed'][ex['exerciseId']] = {
                        'name': ex['name'],
                        'gif': res['gif'],
                        'gifKb': res['gifKb'],
                        'timestamp': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
                    }
                    progress['failed'].pop(ex['exerciseId'], None)
                else:
                    consecutive_failures += 1
                    print(f"   ⚠️ Failed ({consecutive_failures} consecutive): {res['error']}")
                    progress['failed'][ex['exerciseId']] = {'name': ex['name'], 'error': res['error']}
                    if res.get('stop') or 'NOT in Video mode' in res['error']:
                        save_progress(progress)
                        print("🛑 Stopping batch: credits exhausted or mode changed.")
                        break
                    if consecutive_failures >= 3:
                        save_progress(progress)
                        print("🛑 Stopping batch after 3 consecutive failures (likely out of credits or Flow UI prompt).")
                        break
            except Exception as exc:
                consecutive_failures += 1
                print(f"   ❌ Error on {ex['exerciseId']} ({consecutive_failures} consecutive): {exc}")
                progress['failed'][ex['exerciseId']] = {'name': ex['name'], 'error': str(exc)}
                if consecutive_failures >= 3:
                    save_progress(progress)
                    print("🛑 Stopping batch after 3 consecutive errors.")
                    break
            save_progress(progress)

            if idx < len(todo):
                await asyncio.sleep(args.delay)

    print(f"\n🏁 Batch finished! Completed total: {len(progress['completed'])} | Failed: {len(progress['failed'])}")


if __name__ == '__main__':
    asyncio.run(main())
