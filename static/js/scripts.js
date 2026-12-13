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
    for (const link of links) {
        link.addEventListener('click', event => {
            if (menuButton.getAttribute('aria-expanded') === 'true') menuButton.click();
            if (link.hash === '#home') {
                event.preventDefault();
                history.replaceState(null, '', '#home');
                window.scrollTo({ top: 0 });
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
    let previousOverflow = '';
    document.addEventListener('click', (event) => {
        const trigger = event.target.closest('.paper-figure-trigger');
        if (!trigger) return;
        const image = trigger.querySelector('img');
        enlargedFigure.src = image.currentSrc || image.src;
        enlargedFigure.alt = image.alt;
        document.getElementById('paper-figure-title').textContent = trigger.dataset.figureTitle || 'Paper figure';
        previousOverflow = document.body.style.overflow;
        figureDialog.showModal();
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
                    filterPapers(filterBar.querySelector('[aria-pressed="true"]').dataset.filter);
                }
            })
            .then(() => MathJax.typeset())
            .catch((error) => console.error(`Failed to load ${name}.md:`, error));
    });
});
