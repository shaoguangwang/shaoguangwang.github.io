const content_dir = 'contents/';
const config_file = 'config.yml';
const section_names = ['home', 'publications', 'news', 'background', 'awards', 'service', 'memberships'];

window.addEventListener('DOMContentLoaded', () => {
    document.getElementById('copyright-year').textContent = new Date().getFullYear();

    const links = [...document.querySelectorAll('#navbarResponsive .nav-link')];
    const sections = links.map(link => document.querySelector(link.hash));
    const menuButton = document.querySelector('.navbar-toggler');

    function highlightSection() {
        const marker = Math.max(95, window.innerHeight * 0.22);
        const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
        const current = atEnd ? sections.at(-1) :
            sections.filter(section => section.getBoundingClientRect().top <= marker).at(-1) || sections[0];
        for (const link of links) {
            const active = link.hash === '#' + current.id;
            link.classList.toggle('active', active);
            if (active) link.setAttribute('aria-current', 'location');
            else link.removeAttribute('aria-current');
        }
    }

    window.addEventListener('scroll', highlightSection, {passive: true});
    new ResizeObserver(highlightSection).observe(document.querySelector('main'));
    // Wait for the in-flow menu to finish collapsing before measuring an anchor.
    const menu = document.getElementById('navbarResponsive');
    for (const link of links) {
        link.addEventListener('click', event => {
            const home = link.hash === '#home';
            const expanded = menuButton.getAttribute('aria-expanded') === 'true';
            if (!home && !expanded && !menu.classList.contains('collapsing')) return;
            event.preventDefault();
            function navigate() {
                if (home) {
                    history.replaceState(null, '', '#home');
                    window.scrollTo({ top: 0 });
                } else {
                    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
                    document.querySelector(link.hash).scrollIntoView();
                }
            }
            if (!expanded && !menu.classList.contains('collapsing')) return navigate();
            menu.addEventListener('hidden.bs.collapse', navigate, {once: true});
            if (expanded) {
                if (menu.classList.contains('collapsing')) {
                    menu.addEventListener('shown.bs.collapse', () => menuButton.click(), {once: true});
                } else menuButton.click();
            }
        });
    }

    const filterBar = document.querySelector('.paper-filters');
    function filterPapers(area) {
        let count = 0;
        for (const option of filterBar.querySelectorAll('button')) {
            option.setAttribute('aria-pressed', String(option.dataset.filter === area));
        }
        for (const paper of document.querySelectorAll('.pub-item')) {
            paper.hidden = area !== 'all' && paper.dataset.area !== area;
            if (!paper.hidden) count++;
        }
        document.getElementById('paper-count').textContent = count + ' publications shown';
    }
    filterBar.addEventListener('click', event => {
        const option = event.target.closest('button');
        if (option) filterPapers(option.dataset.filter);
    });

    // Event delegation also covers figures loaded asynchronously from Markdown.
    const figureDialog = document.getElementById('paper-figure-dialog');
    const enlargedFigure = figureDialog.querySelector('.figure-dialog-image');
    const viewport = figureDialog.querySelector('.figure-viewport');
    const zoomControls = figureDialog.querySelector('.figure-zoom');
    let zoom = 1;
    function setZoom(level) {
        const centerX = (viewport.scrollLeft + viewport.clientWidth / 2) / zoom;
        const centerY = (viewport.scrollTop + viewport.clientHeight / 2) / zoom;
        zoom = Math.max(1, Math.min(4, level));
        enlargedFigure.style.width = zoom === 1 ? '' : (100 * zoom) + '%';
        zoomControls.querySelector('[data-step="0"]').textContent = (100 * zoom) + '%';
        zoomControls.querySelector('[data-step="-1"]').disabled = zoom === 1;
        zoomControls.querySelector('[data-step="1"]').disabled = zoom === 4;
        viewport.scrollLeft = zoom === 1 ? 0 : centerX * zoom - viewport.clientWidth / 2;
        viewport.scrollTop = zoom === 1 ? 0 : centerY * zoom - viewport.clientHeight / 2;
    }
    zoomControls.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        const step = Number(button.dataset.step);
        setZoom(step ? zoom + step : 1);
    });
    const compact = matchMedia('(max-width: 670px)');
    compact.addEventListener('change', () => { if (figureDialog.open) setZoom(1); });
    enlargedFigure.addEventListener('click', () => {
        if (compact.matches) setZoom(zoom === 1 ? 2 : 1);
    });
    function addFigureLinks() {
        for (const trigger of document.querySelectorAll('.pub-media')) {
            const links = trigger.closest('.pub-item').querySelector('.pub-links');
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'link-btn figure-link';
            button.textContent = 'Figure';
            button.setAttribute('aria-label', 'Figure: ' + trigger.dataset.figureTitle);
            button.setAttribute('aria-haspopup', 'dialog');
            links.append(button);
        }
    }
    let previousOverflow = '';
    document.addEventListener('click', (event) => {
        const control = event.target.closest('.paper-figure-trigger, .figure-link');
        if (!control) return;
        const trigger = control.closest('.pub-item').querySelector('.pub-media');
        const image = trigger.querySelector('img');
        enlargedFigure.src = (compact.matches && trigger.dataset.mobileSrc) || image.currentSrc || image.src;
        enlargedFigure.alt = image.alt;
        document.getElementById('paper-figure-title').textContent = trigger.dataset.figureTitle || 'Paper figure';
        previousOverflow = document.body.style.overflow;
        figureDialog.showModal();
        setZoom(1);
        document.body.style.overflow = 'hidden';
    });
    figureDialog.querySelector('.figure-dialog-close').addEventListener('click', () => figureDialog.close());
    figureDialog.addEventListener('close', () => { document.body.style.overflow = previousOverflow; });
    figureDialog.addEventListener('click', (event) => {
        if (event.target !== figureDialog) return;
        const bounds = figureDialog.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) figureDialog.close();
    });

    // Inject site config (title, name, etc.) from YAML.
    fetch(content_dir + config_file)
        .then((response) => response.text())
        .then((text) => {
            const yml = jsyaml.load(text);
            Object.keys(yml).forEach((key) => {
                const el = document.getElementById(key);
                if (el) {
                    el.innerHTML = yml[key];
                } else {
                    console.warn(`No element with id "${key}" — skipping.`);
                }
            });
        })
        .catch((error) => console.error('Failed to load config:', error));

    // Render Markdown sections, then trigger MathJax.
    marked.use({ mangle: false, headerIds: false });
    section_names.forEach((name) => {
        fetch(content_dir + name + '.md')
            .then((response) => response.text())
            .then((markdown) => {
                document.getElementById(name + '-md').innerHTML = marked.parse(markdown);
                if (name === 'publications') {
                    addFigureLinks();
                    filterPapers(filterBar.querySelector('[aria-pressed="true"]').dataset.filter);
                }
            })
            .then(() => MathJax.typeset())
            .catch((error) => console.error(`Failed to load ${name}.md:`, error));
    });
});
