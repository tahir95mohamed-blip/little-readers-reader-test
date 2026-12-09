(() => {
 const cfg=window.BOOK_CONFIG||{}; const pdfjs=window['pdfjs-dist/build/pdf'];
 const canvas=document.getElementById('page-canvas'),ctx=canvas.getContext('2d'),wrap=document.getElementById('page-wrap');
 const prev=document.getElementById('prev'),next=document.getElementById('next'),count=document.getElementById('page-count');
 let pdf=null,page=1,zoom=1,rendering=false,pending=null;
 if(window.pdfjsLib){window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';}
 document.getElementById('book-title').textContent=cfg.title||'My Book';
 function controls(){count.textContent=`Page ${page} of ${pdf?pdf.numPages:1}`;prev.disabled=page<=1;next.disabled=!pdf||page>=pdf.numPages;}
 async function render(){if(!pdf)return;if(rendering){pending=true;return;}rendering=true;try{const p=await pdf.getPage(page);const base=p.getViewport({scale:1});const maxW=Math.min(document.querySelector('.page-stage').clientWidth-12,760);const scale=Math.min(maxW/base.width,1.6)*zoom;const vp=p.getViewport({scale});canvas.width=vp.width;canvas.height=vp.height;canvas.style.width=vp.width+'px';canvas.style.height=vp.height+'px';await p.render({canvasContext:ctx,viewport:vp}).promise;controls();}catch(e){count.textContent='Could not display this page.';console.error(e);}finally{rendering=false;if(pending){pending=false;render();}}}
 function turn(delta){if(!pdf)return;const n=Math.max(1,Math.min(pdf.numPages,page+delta));if(n===page)return;page=n;wrap.classList.remove('turn-next','turn-prev');void wrap.offsetWidth;wrap.classList.add(delta>0?'turn-next':'turn-prev');render();}
 prev.addEventListener('click',()=>turn(-1));next.addEventListener('click',()=>turn(1));document.getElementById('zoom-in').onclick=()=>{zoom=Math.min(zoom*1.15,2.5);render()};document.getElementById('zoom-out').onclick=()=>{zoom=Math.max(zoom/1.15,.65);render()};document.getElementById('fullscreen').onclick=()=>{const el=document.querySelector('.reader');if(!document.fullscreenElement)el.requestFullscreen?.();else document.exitFullscreen?.()};
 const list=document.getElementById('audio-list');if(cfg.audio?.length){list.innerHTML='';cfg.audio.forEach(a=>{const item=document.createElement('div');item.className='audio-item';const title=document.createElement('strong');title.textContent=a.title;const player=document.createElement('audio');player.controls=true;player.preload='none';player.src=a.src;item.append(title,player);list.append(item);});}
 if(!window.pdfjsLib){count.textContent='PDF viewer library could not load. Check your internet connection.';return;}
 window.pdfjsLib.getDocument(cfg.pdf).promise.then(doc=>{pdf=doc;controls();render();}).catch(err=>{count.textContent='Add a PDF at '+cfg.pdf+' to start testing.';console.warn(err);});
 window.addEventListener('resize',()=>render());
})();
