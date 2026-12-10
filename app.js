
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
  let twoPageMode = false;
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

  // Create the second page canvas.
  const secondCanvas = document.createElement('canvas');
  secondCanvas.id = 'second-page-canvas';

  const secondCtx = secondCanvas.getContext('2d');

  // Reader layout
  stage.style.overflow = 'auto';
  stage.style.minHeight = '0';
  stage.style.minWidth = '0';
  stage.style.boxSizing = 'border-box';

  wrap.style.display = 'flex';
  wrap.style.alignItems = 'center';
  wrap.style.justifyContent = 'center';
  wrap.style.gap = '12px';
  wrap.style.width = 'max-content';
  wrap.style.minWidth = '100%';
  wrap.style.minHeight = '100%';
  wrap.style.boxSizing = 'border-box';
  wrap.style.margin = 'auto';
  wrap.style.padding = '12px';

  [canvas, secondCanvas].forEach(c => {
    c.style.display = 'block';
    c.style.maxWidth = 'none';
    c.style.maxHeight = 'none';
    c.style.flex = 'none';
  });

  wrap.appendChild(secondCanvas);
  secondCanvas.style.display = 'none';

  // Create the two-page viewing button.
  const modeButton = document.createElement('button');
  modeButton.id = 'page-mode';
  modeButton.type = 'button';
  modeButton.textContent = '▤ Two Pages';
  modeButton.title = 'Switch between single-page and two-page reading';

  modeButton.style.margin = '4px';
  modeButton.style.padding = '8px 12px';
  modeButton.style.borderRadius = '8px';
  modeButton.style.border = '1px solid #aaa';
  modeButton.style.cursor = 'pointer';
  modeButton.style.fontSize = '14px';

  zoomIn.parentElement.appendChild(modeButton);

  // Automatically use single-page mode on narrow screens.
  const mobileQuery = window.matchMedia('(max-width: 650px)');

  function updateMode() {
    if (mobileQuery.matches) {
      twoPageMode = false;
      modeButton.disabled = true;
      modeButton.style.opacity = '0.5';
      modeButton.title = 'Two-page mode is available on larger screens';
    } else {
      modeButton.disabled = false;
      modeButton.style.opacity = '1';
      modeButton.title = 'Switch between single-page and two-page reading';
    }

    modeButton.textContent = twoPageMode
      ? '▤ Single Page'
      : '▤ Two Pages';
  }

  modeButton.addEventListener('click', () => {
    if (mobileQuery.matches) return;

    // Preserve the current reading position.
    if (!twoPageMode && page > 1 && page % 2 !== 0) {
      page--;
    }

    twoPageMode = !twoPageMode;
    zoom = 1;

    updateMode();
    resetScroll();
    render();
    controls();
});

  mobileQuery.addEventListener('change', () => {
    updateMode();
    page = 1;
    zoom = 1;
    resetScroll();
    render();
    controls();
  });

  updateMode();

  // Calculate the pages displayed in the current view.
  function visiblePages() {
    if (!twoPageMode || page === 1) {
      return [page];
    }

    return [page, page + 1].filter(n => pdf && n <= pdf.numPages);
  }

  // Update navigation controls.
  function controls() {
    if (!pdf) return;

    const pages = visiblePages();

    count.textContent = pages.length === 1
      ? `Page ${pages[0]} of ${pdf.numPages}`
      : `Pages ${pages[0]}–${pages[1]} of ${pdf.numPages}`;

    prev.disabled = page <= 1;

    next.disabled = twoPageMode
      ? (page === 1
          ? pdf.numPages < 2
          : page + 1 >= pdf.numPages)
      : page >= pdf.numPages;
  }

  // Reset scrolling.
  function resetScroll() {
    stage.scrollTop = 0;
    stage.scrollLeft = 0;
  }

  // Render one PDF page onto a canvas.
 
async function drawPage(pageNumber, targetCanvas, targetCtx, scale) {
    if (!pageNumber || pageNumber > pdf.numPages) {
      targetCanvas.style.display = 'none';
      return;
    }

    const pdfPage = await pdf.getPage(pageNumber);
    const viewport = pdfPage.getViewport({ scale });

    const pixelRatio = Math.min(
      window.devicePixelRatio || 1,
      2
    );

    targetCanvas.width = Math.floor(viewport.width * pixelRatio);
    targetCanvas.height = Math.floor(viewport.height * pixelRatio);

    targetCanvas.style.width = viewport.width + 'px';
    targetCanvas.style.height = viewport.height + 'px';
    targetCanvas.style.display = 'block';

    await pdfPage.render({
      canvasContext: targetCtx,
      viewport,
      transform: [
        pixelRatio, 0,
        0, pixelRatio,
        0, 0
      ]
    }).promise;
}

    if (!pageNumber || pageNumber > pdf.numPages) {
      targetCanvas.style.display = 'none';
      return;
    }

    const pdfPage = await pdf.getPage(pageNumber);
    const viewport = pdfPage.getViewport({ scale });

    const pixelRatio = Math.min(
      window.devicePixelRatio || 1,
      2
    );

    targetCanvas.width = Math.floor(viewport.width * pixelRatio);
    targetCanvas.height = Math.floor(viewport.height * pixelRatio);

    targetCanvas.style.width = viewport.width + 'px';
    targetCanvas.style.height = viewport.height + 'px';
    targetCanvas.style.display = 'block';

    targetCtx.setTransform(
      pixelRatio, 0,
      0, pixelRatio,
      0, 0
    );

    await pdfPage.render({
      canvasContext: targetCtx,
      viewport,
      transform: [
        pixelRatio, 0,
        0, pixelRatio,
        0, 0
      ]
    }).promise;
  }

  // Render the current page or spread.
  async function render() {
    if (!pdf) return;

    if (rendering) {
      pending = true;

      if (renderTask) {
        try {
          renderTask.cancel();
        } catch (e) {}
      }

      return;
    }

    rendering = true;

    try {
      do {
        pending = false;

        const requestedPage = page;
        const requestedMode = twoPageMode;
        const pages = visiblePages();

        try {
          const firstPage = await pdf.getPage(pages[0]);

          if (
            requestedPage !== page ||
            requestedMode !== twoPageMode
          ) {
            pending = true;
            continue;
          }

          const base = firstPage.getViewport({ scale: 1 });

          const availableWidth = Math.max(100, stage.clientWidth - 48);
          const availableHeight = Math.max(100, stage.clientHeight - 48);

          const widthPerPage = requestedMode && pages.length === 2
            ? (availableWidth - 12) / 2
            : availableWidth;

          // Fit pages to the available reader area.
          const fitScale = Math.min(
            widthPerPage / base.width,
            availableHeight / base.height
          );

          const scale = fitScale * zoom;

          // Display the first page.
          await drawPage(pages[0], canvas, ctx, scale);

          if (
            requestedPage !== page ||
            requestedMode !== twoPageMode
          ) {
            pending = true;
            continue;
          }

          // Display the second page when required.
          if (requestedMode && pages.length === 2) {
            await drawPage(pages[1], secondCanvas, secondCtx, scale);
          } else {
            secondCanvas.style.display = 'none';
          }

          controls();

        } catch (e) {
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

  // Navigate between pages or spreads.
  function turn(direction) {
    if (!pdf) return;

    let newPage;

    if (twoPageMode) {
      if (direction > 0) {
        newPage = page === 1 ? 2 : page + 2;
      } else {
        newPage = page <= 2 ? 1 : page - 2;
      }
    } else {
      newPage = page + direction;
    }

    newPage = Math.max(1, Math.min(pdf.numPages, newPage));

    if (newPage === page) return;

    page = newPage;

    resetScroll();

    wrap.classList.remove('turn-next', 'turn-prev');
    void wrap.offsetWidth;

    wrap.classList.add(
      direction > 0 ? 'turn-next' : 'turn-prev'
    );

    render();
    controls();
  }

  prev.addEventListener('click', () => turn(-1));
  next.addEventListener('click', () => turn(1));

  // Zoom controls.
  zoomIn.addEventListener('click', () => {
    zoom = Math.min(zoom * 1.25, 3.5);
    render();
  });

  zoomOut.addEventListener('click', () => {
    zoom = Math.max(zoom / 1.25, 0.65);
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

  document.addEventListener('fullscreenchange', () => {
    fullscreen.textContent = document.fullscreenElement
      ? '✕ Exit Fullscreen'
      : '⛶ Fullscreen';

    setTimeout(() => {
      resetScroll();
      render();
    }, 150);
  });

  // Touch swipe navigation.
  let touchStartX = 0;
  let touchStartY = 0;

  stage.addEventListener('touchstart', event => {
    if (event.touches.length !== 1) return;

    const target = event.target;

    if (target.closest('button, audio')) return;

    touchStartX = event.touches[0].clientX;
    touchStartY = event.touches[0].clientY;
  }, { passive: true });

  stage.addEventListener('touchend', event => {
    if (event.changedTouches.length !== 1) return;

    // Do not turn pages while zoomed in.
    if (zoom > 1.02) return;

    // Do not turn pages if the reader is scrollable.
    if (
      stage.scrollWidth > stage.clientWidth + 5 ||
      stage.scrollHeight > stage.clientHeight + 5
    ) return;

    const dx = event.changedTouches[0].clientX - touchStartX;
    const dy = event.changedTouches[0].clientY - touchStartY;

    if (Math.abs(dx) < 55) return;
    if (Math.abs(dx) < Math.abs(dy) * 1.3) return;

    if (dx < 0) {
      turn(1);
    } else {
      turn(-1);
    }
  }, { passive: true });

  // Laptop keyboard navigation.
  document.addEventListener('keydown', event => {
    if (event.target.closest('input, textarea, select, audio')) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;

    if (event.key === 'ArrowRight') {
      event.preventDefault();
      turn(1);
    }

    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      turn(-1);
    }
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

  // Load the PDF.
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
    window.addEventListener('resize', () => render());
  }

})();
