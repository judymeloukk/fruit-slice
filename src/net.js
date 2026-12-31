// Website only. The page itself is tiny; the game's code and heavy files follow in small pieces. A piece that gets cut off goes on from where it stopped, so a weak connection only makes the start slower.
var net = (() => {
  const list = /*LIST*/{}, files = {}, sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)), $ = (id) => document.getElementById(id); let tell = null, best = 0;
  const jobs = Object.values(list).flat(), total = jobs.reduce((n, j) => n + j.size, 0);
  const progress = () => { best = Math.max(best, Math.floor(jobs.reduce((n, j) => n + (j.at || 0), 0) / total * 100)); tell?.(best); };
  const more = async (job) => {
    const stop = new AbortController(); let timer; const alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), 20000); }; alive();
    try {
      const answer = await fetch('d/' + job.name, { signal: stop.signal, headers: job.at ? { Range: `bytes=${job.at}-` } : {} });
      if (!answer.ok) throw new Error(job.name + ' ' + answer.status); if (answer.status !== 206) job.at = 0;
      for (const reader = answer.body.getReader(); ;) { const { done, value } = await reader.read(); if (done) break; alive(); job.all.set(value, job.at); job.at += value.length; progress(); }
      if (job.at < job.size) throw new Error(job.name + ' was cut off');
    } finally { clearTimeout(timer); }
  };
  const piece = async (job) => {
    job.at = 0; job.all = new Uint8Array(job.size);
    for (let n = 0; job.at < job.size; n++) { const was = job.at; try { await more(job); } catch (e) { if (e instanceof RangeError) job.at = 0; if (job.at > was) n = 0; await sleep(Math.min(5000, 400 * 2 ** n)); } }
    job.ok(job.all); job.all = null;
  };
  for (const id in list) files[id] = Promise.all(list[id].map((job) => new Promise((ok) => { job.ok = ok; }))).then((parts) => new Blob(parts));
  // the code comes first and alone, so the start screen shows as early as it can; then four pieces at a time
  const say = (t) => ($('status').textContent = t); $('go').style.visibility = 'hidden'; tell = (n) => say(`Loading the game… ${n}%`); tell(0);
  (async () => {
    for (const job of list.code) await piece(job);
    const queue = jobs.filter((job) => !list.code.includes(job)), line = async () => { for (let job; (job = queue.shift());) await piece(job); }; for (let i = 0; i < 4; i++) line();
    const run = document.createElement('script'); run.textContent = await new Response((await files.code).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    tell = null; say(''); $('go').style.visibility = ''; document.body.append(run); if (document.readyState === 'complete') dispatchEvent(new Event('load'));
  })();
  return { get: (id) => files[id], show(f) { tell = f; if (f) progress(); } };
})();
