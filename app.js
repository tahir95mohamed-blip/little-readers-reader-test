
(() => {
  const cfg = window.BOOK_CONFIG || {};

  const canvas = document.getElementById('page-canvas');
  const ctx = canvas.getContext('2d');
  const wrap = document.getElementById('page-wrap');
  const stage = document.querySelector('.page-stage');

  const prev = document.getElementById('prev');
  const next = document.getElementById('next');
  const count = document.getElementById('page-count');
  const fullscreen = document.getElementById('fullscreen');

  const zoomIn = document.getElementById('zoom-in');
  const zoomOut = document.getElementById('zoom-out');

  const list = document.getElementById('audio-list');

  let pdf = null;
  let page = 1;
  let zoom = 1;
  let rendering = false;
  let pending = false;
  let renderTask = null;

  // PDF.js configuration
  if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }

  // Book title
  document.getElementById('book-title').textContent =
    cfg.title || 'My Book';

  // Make the page area independently scrollable when zoomed.
  stage.style.overflow = 'auto';
  stage.style.minHeight = '0';
  stage.style.minWidth = '0';

  canvas.style.display = 'block';
  canvas.style.maxWidth = 'none';
  canvas.style.maxHeight = 'none';

  // Update navigation controls
  function controls() {
    count.textContent =
      `Page ${page} of ${pdf ? pdf.numPages : 1}`;

    prev.disabled = !pdf || page <= 1;
    next.disabled = !pdf || page >= pdf.numPages;
  }

  // Reset scroll when changing pages or zooming.
  function resetScroll() {
    stage.scrollTop = 0;
    stage.scrollLeft = 0;
  }

  // Render the current page safely.
  async function render() {
    if (!pdf) return;

    if (rendering) {
      pending = true;
      return;
    }

    rendering = true;

    try {
      do {
        pending = false;

        const requestedPage = page;

        try {
          const p = await pdf.getPage(requestedPage);

          if (requestedPage !== page) {
            pending = true;
            continue;
          }

          const base = p.getViewport({ scale: 1 });

          const availableWidth = Math.max(
            100,
            stage.clientWidth - 24
          );

          const availableHeight = Math.max(
            100,
            stage.clientHeight - 24
          );

          // Fit the page to the available reader area.
          const fitScale = Math.min(
            availableWidth / base.width,
            availableHeight / base.height,
            1.6
          );

          const scale = fitScale * zoom;
          const viewport = p.getViewport({ scale });

          // Improve sharpness on high-density screens.
          const pixelRatio = Math.min(
            window.devicePixelRatio || 1,
            2
          );

          canvas.width = Math.floor(
            viewport.width * pixelRatio
          );

          canvas.height = Math.floor(
            viewport.height * pixelRatio
          );

          canvas.style.width = viewport.width + 'px';
          canvas.style.height = viewport.height + 'px';

          ctx.setTransform(
            pixelRatio, 0,
            0, pixelRatio,
            0, 0
          );

          renderTask = p.render({
            canvasContext: ctx,
            viewport,
            transform: [
              pixelRatio, 0,
              0, pixelRatio,
              0, 0
            ]
          });

          await renderTask.promise;

          renderTask = null;

          if (requestedPage === page) {
            controls();
          }

        } catch (e) {
          renderTask = null;

          if (e.name !== 'RenderingCancelledException') {
            count.textContent = 'Could not display this page.';
            console.error('PDF rendering error:', e);
          }
        }

      } while (pending);

    } finally {
      rendering = false;

      if (pending) {
        pending = false;
        render();
      }
    }
  }

  // Navigate between pages.
  function turn(delta) {
    if (!pdf) return;

    const newPage = Math.max(
      1,
      Math.min(pdf.numPages, page + delta)
    );

    if (newPage === page) return;

    page = newPage;

    resetScroll();

    wrap.classList.remove('turn-next', 'turn-prev');
    void wrap.offsetWidth;

    wrap.classList.add(
      delta > 0 ? 'turn-next' : 'turn-prev'
    );

    render();
    controls();
  }

  prev.addEventListener('click', () => turn(-1));
  next.addEventListener('click', () => turn(1));

  // Zoom in.
  zoomIn.addEventListener('click', () => {
    zoom = Math.min(zoom * 1.15, 2.5);
    resetScroll();
    render();
  });

  // Zoom out.
  zoomOut.addEventListener('click', () => {
    zoom = Math.max(zoom / 1.15, 0.65);
    resetScroll();
    render();
  });

  // Fullscreen mode.
  fullscreen.addEventListener('click', async () => {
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
  });

  // Update the interface when entering or leaving fullscreen.
  document.addEventListener('fullscreenchange', () => {
    fullscreen.textContent = document.fullscreenElement
      ? '✕ Exit Fullscreen'
      : '⛶ Fullscreen';

    setTimeout(() => {
      resetScroll();
      render();
    }, 150);
  });

  // Load audio tracks.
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

  // Check PDF.js availability.
  if (!window.pdfjsLib) {
    count.textContent =
      'PDF viewer library could not load. Check your internet connection.';
    return;
  }

  // Load the PDF document.
  window.pdfjsLib.getDocument(cfg.pdf).promise
    .then(doc => {
      pdf = doc;
      controls();

      requestAnimationFrame(() => {
        render();
      });
    })
    .catch(err => {
      count.textContent =
        'Could not load the PDF. Check the book configuration.';

      console.error('PDF loading error:', err);
    });

  // Re-render when the reader changes size.
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(() => {
      render();
    });

    observer.observe(stage);
  } else {
    window.addEventListener('resize', () => {
      render();
    });
  }

})();
