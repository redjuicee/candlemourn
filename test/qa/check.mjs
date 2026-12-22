/** Runs one scenario and turns whatever happens into a verdict. Errors on the page count as faults even when the scenario passes. */
export async function runScenario(s, d, open) {
  const faults = []; let skipped = null, checks = 0, loadMs = 0;
  const t = { ok(c, what) { checks++; if (!c) faults.push(what); return !!c; }, skip(why) { skipped = why; } };
  try { loadMs = await open(); await s.run(d, t); } catch (e) { faults.push(`stopped: ${String(e?.message ?? e).split('\n')[0]}`); await d.shot(`${s.id.toLowerCase()}-stopped`).catch(() => {}); }
  try {
    const p = await d.probe();
    faults.push(...new Set([...p.errors.map((e) => `page ${e.kind}: ${e.text}`), ...(d.consoleErrors ?? []).map((e) => `console: ${e}`)]));
    if (p.lost) faults.push(`the graphics device was lost (${p.lost})`);
  } catch { faults.push('the page is gone'); }
  faults.push(...(d.pictureFaults ?? []));
  const verdict = faults.length ? 'FAIL' : skipped || !checks ? 'SKIP' : 'PASS';
  return { id: s.id, title: s.title, verdict, faults, why: skipped, loadMs, shots: d.shots ?? [] };
}
