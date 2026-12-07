"""Waits on conditions instead of fixed sleeps, for the Playwright checks.

    from tests.wait import quiet, until        (or put tests/ on sys.path and `from wait import ...`)
    await quiet(pg)                       the page has stopped changing: no DOM mutation for quiet_ms
    await until(pg, "document.querySelector('#x')?.textContent.includes('W')")   a specific condition

quiet() installs one MutationObserver per page (on document, subtree, attributes and text) that records the time
of the last mutation, then waits until that time is quiet_ms in the past. The app redraws with requestAnimationFrame
and setTimeout, so a redraw in flight is a mutation in flight; a wait that still needs real time (an animation, a
debounce with a known delay) stays a fixed wait_for_timeout marked `# real time`."""

_INSTALL = """() => {
  if (!window.__giQuiet) {
    window.__giQuiet = { t: performance.now() };
    new MutationObserver(() => { window.__giQuiet.t = performance.now(); })
      .observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  }
  window.__giQuiet.t = Math.max(window.__giQuiet.t, performance.now());   // count from now: the action just taken may not have mutated yet
}"""


async def quiet(pg, quiet_ms=300, timeout_ms=15000):
    """Wait until the page has not mutated for quiet_ms (at least quiet_ms from the call)."""
    await pg.evaluate(_INSTALL)
    await pg.wait_for_function('ms => performance.now() - window.__giQuiet.t >= ms', arg=quiet_ms, timeout=timeout_ms, polling=50)


async def until(pg, js, timeout_ms=15000):
    """Wait until the JS expression is truthy."""
    await pg.wait_for_function(js, timeout=timeout_ms, polling=50)
