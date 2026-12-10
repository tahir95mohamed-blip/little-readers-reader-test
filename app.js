
(() => {
  const cfg = window.BOOK_CONFIG || {};
  const canvas = document.getElementById('page-canvas');
  const ctx = canvas.getContext('2d');
  const wrap = document.getElementById('page-wrap');

  const prev = document.getElementById('prev');
  const next = document.getElementById('next');
  const count = document.getElementById('page-count');
  const fullscreen = document.getElementById('fullscreen');

  let pdf = null;
  let page = 1;
  let zoom = 1;
  let rendering = false;
  let pending = false;
  let renderTask = null;

  if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }

  document.getElementById('book-title').textContent =
    cfg.title || 'My Book';

  function controls() {
    count.textContent = `Page ${page} of ${pdf ? pdf.numPages : 1}`;
    prev.disabled = page <= 1;
    next.disabled = !pdf || page >= pdf.numPages;
  }

  async function render() {
    if (!pdf) return;

    if (rendering) {
      pending = true;
      return;
    }

    rendering = true;

    try {
      const p = await pdf.getPage(page);
      const base = p.getViewport({ scale: 1 });

      const stage = document.querySelector('.page-stage');
      const availableWidth = Math.max(100, stage.clientWidth - 20);
      const availableHeight = Math.max(100, stage.clientHeight - 20);

      const fitScale = Math.min(
        availableWidth / base.width,
        availableHeight / base.height
      );

      const scale = Math.min(fitScale, 1.6) * zoom;
      const vp = p.getViewport({ scale });

      canvas.width = Math.floor(vp.width);
      canvas.height = Math.floor(vp.height);
      canvas.style.width = vp.width + 'px';
      canvas.style.height = vp.height + 'px';

      if (renderTask) {
        try {
          renderTask.cancel();
        } catch (e) {}
      }

      renderTask = p.render({
        canvasContext: ctx,
        viewport: vp
      });

      await renderTask.promise;
      controls();

    } catch (e) {
      if (e.name !== 'RenderingCancelledException') {
        count.textContent = 'Could not display this page.';
        console.error(e);
      }
    } finally {
      rendering = false;
      renderTask = null;

      if (pending) {
        pending = false;
        render();
      }
    }
  }

  function turn(delta) {
    if (!pdf) return;

    const n = Math.max(1, Math.min(pdf.numPages, page + delta));

    if (n === page) return;

    page = n;

    wrap.classList.remove('turn-next', 'turn-prev');
    void wrap.offsetWidth;

    wrap.classList.add(delta > 0 ? 'turn-next' : 'turn-prev');

    render();
  }

  prev.addEventListener('click', () => turn(-1));
  next.addEventListener('click', () => turn(1));

  document.getElementById('zoom-in').onclick = () => {
    zoom = Math.min(zoom * 1.15, 2.5);
    render();
  };

  document.getElementById('zoom-out').onclick = () => {
    zoom = Math.max(zoom / 1.15, 0.65);
    render();
  };

  fullscreen.onclick = async () => {
    const el = document.querySelector('.reader-layout');

    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (e) {
      console.error('Fullscreen could not be opened:', e);
    }
  };

  document.addEventListener('fullscreenchange', () => {
    fullscreen.textContent = document.fullscreenElement
      ? '✕ Exit Fullscreen'
      : '⛶ Fullscreen';

    setTimeout(render, 100);
  });

  const list = document.getElementById('audio-list');

  if (cfg.audio?.length) {
    list.innerHTML = '';

    cfg.audio.forEach(a => {
      const item = document.createElement('div');
      item.className = 'audio-item';

      const title = document.createElement('strong');
      title.textContent = a.title;

      const player = document.createElement('audio');
      player.controls = true;
      player.preload = 'none';
      player.src = a.src;

      item.append(title, player);
      list.append(item);
    });
  }

  if (!window.pdfjsLib) {
    count.textContent =
      'PDF viewer library could not load. Check your internet connection.';
    return;
  }

  window.pdfjsLib.getDocument(cfg.pdf).promise
    .then(doc => {
      pdf = doc;
      controls();

      requestAnimationFrame(() => render());
    })
    .catch(err => {
      count.textContent = 'Add a PDF at ' + cfg.pdf + ' to start testing.';
      console.warn(err);
    });

  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(() => render());
    observer.observe(document.querySelector('.page-stage'));
  } else {
    window.addEventListener('resize', render);
  }

})();
