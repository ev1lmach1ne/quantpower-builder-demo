// El índice queda accesible sin JavaScript; en móvil empieza plegado.
const indexPanel = document.querySelector('.help-sidebar .help-index');
if (indexPanel && window.matchMedia('(max-width: 820px)').matches) {
  indexPanel.open = false;
}

// Un manifiesto compartido mantiene versión y fecha visibles en cada guía.
const metadataBlock = document.querySelector('[data-help-meta]');
const helpScript = document.currentScript;
if (metadataBlock && helpScript?.src) {
  const guideId = metadataBlock.dataset.helpMeta;
  const metadataUrl = new URL('../../ayuda/meta.json', helpScript.src);
  fetch(metadataUrl, { cache: 'no-cache' })
    .then(response => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then(metadata => {
      const guide = metadata.guides?.[guideId];
      if (!guide) return;
      const version = metadataBlock.querySelector('[data-software-version]');
      const date = metadataBlock.querySelector('[data-guide-date]');
      if (version) version.textContent = metadata.softwareVersion;
      if (date) {
        date.dateTime = guide.writtenOn;
        date.textContent = guide.writtenLabel;
      }
    })
    .catch(() => {}); // El HTML conserva metadatos de respaldo si falla la red.
}

// Buscador de temas: filtro local sobre el índice público de la ayuda.
const searchInput = document.querySelector('#help-search-input');
const searchResults = document.querySelector('#help-search-results');
if (searchInput && searchResults && helpScript?.src) {
  const topicsUrl = new URL('../../ayuda/indice.json', helpScript.src);
  const helpBase = new URL('../../ayuda/', helpScript.src);
  const collator = new Intl.Collator('es', { sensitivity: 'base' });
  let topics = null;
  let failed = false;

  const normalize = value => String(value ?? '').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const words = value => normalize(value).split(/[^a-z0-9]+/).filter(Boolean);

  const hideResults = () => {
    searchResults.replaceChildren();
    searchResults.hidden = true;
    searchInput.setAttribute('aria-expanded', 'false');
  };

  const showMessage = text => {
    const message = document.createElement('p');
    message.className = 'help-search-empty';
    message.textContent = text;
    searchResults.replaceChildren(message);
    searchResults.hidden = false;
    searchInput.setAttribute('aria-expanded', 'true');
  };

  const render = query => {
    const value = query.trim();
    if (!value) {
      hideResults();
      return;
    }
    if (failed) {
      showMessage('No se pudo cargar el buscador. Usa el índice de ayuda.');
      return;
    }
    if (topics === null) {
      showMessage('Cargando el índice de ayuda…');
      return;
    }

    const tokens = words(value);
    const matches = [];
    for (const topic of topics) {
      const title = normalize(topic.title);
      const section = normalize(topic.section);
      const keywords = normalize(topic.keywords);
      const description = normalize(topic.description);
      const haystack = `${title} ${section} ${keywords} ${description}`;
      const splitWords = text => new Set(text.split(/[^a-z0-9]+/).filter(Boolean));
      const titleWords = splitWords(title);
      const keywordWords = splitWords(keywords);
      const haystackWords = splitWords(haystack);
      const contains = token => token.length <= 2
        ? haystackWords.has(token)
        : haystack.includes(token);
      if (!tokens.every(contains)) continue;

      let score = 0;
      for (const token of tokens) {
        if (token.length <= 2) {
          if (titleWords.has(token)) score += 24;
          if (keywordWords.has(token)) score += 8;
          continue;
        }
        if (title === token) score += 40;
        else if (title.startsWith(token)) score += 24;
        else if (title.includes(token)) score += 16;
        if (keywordWords.has(token)) score += 6;
        else if (keywords.includes(token)) score += 3;
        if (section.includes(token)) score += 2;
      }
      matches.push({ topic, score });
    }

    matches.sort((a, b) => b.score - a.score || collator.compare(a.topic.title, b.topic.title));
    const shown = matches.slice(0, 8);
    searchResults.replaceChildren();
    if (!shown.length) {
      showMessage(`No hay temas que coincidan con «${value}». Prueba con otra palabra.`);
      return;
    }

    const count = document.createElement('p');
    count.className = 'help-search-count';
    count.textContent = matches.length > shown.length
      ? `${shown.length} de ${matches.length} temas relacionados`
      : matches.length === 1
        ? '1 tema relacionado'
        : `${matches.length} temas relacionados`;
    searchResults.append(count);

    for (const { topic } of shown) {
      const link = document.createElement('a');
      link.href = new URL(topic.url, helpBase).href;
      const title = document.createElement('strong');
      title.textContent = topic.title;
      const section = document.createElement('span');
      section.textContent = topic.section;
      link.append(title, section);
      if (topic.description) {
        const description = document.createElement('small');
        description.textContent = topic.description;
        link.append(description);
      }
      searchResults.append(link);
    }
    searchResults.hidden = false;
    searchInput.setAttribute('aria-expanded', 'true');
  };

  searchInput.addEventListener('input', () => render(searchInput.value));
  searchInput.addEventListener('search', () => render(searchInput.value));
  searchInput.addEventListener('focus', () => {
    if (searchInput.value.trim()) render(searchInput.value);
  });
  document.addEventListener('click', event => {
    const container = searchInput.closest('.help-search');
    if (container && !container.contains(event.target)) hideResults();
  });
  searchInput.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      searchInput.value = '';
      render('');
      searchInput.blur();
    }
    if (event.key === 'ArrowDown') {
      const first = searchResults.querySelector('a');
      if (first) {
        event.preventDefault();
        first.focus();
      }
    }
    if (event.key === 'Enter') {
      const first = searchResults.querySelector('a');
      if (first) {
        event.preventDefault();
        first.click();
      }
    }
  });
  searchResults.addEventListener('keydown', event => {
    const links = [...searchResults.querySelectorAll('a')];
    const position = links.indexOf(document.activeElement);
    if (event.key === 'Escape') {
      event.preventDefault();
      searchInput.focus();
      searchInput.select();
    }
    if (event.key === 'ArrowDown' && position >= 0) {
      event.preventDefault();
      links[Math.min(position + 1, links.length - 1)].focus();
    }
    if (event.key === 'ArrowUp' && position >= 0) {
      event.preventDefault();
      if (position === 0) searchInput.focus();
      else links[position - 1].focus();
    }
  });
  document.addEventListener('keydown', event => {
    const tag = document.activeElement?.tagName || '';
    if (event.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) {
      event.preventDefault();
      searchInput.focus();
    }
  });

  fetch(topicsUrl, { cache: 'no-cache' })
    .then(response => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then(data => {
      topics = Array.isArray(data.topics) ? data.topics : [];
      if (searchInput.value.trim()) render(searchInput.value);
    })
    .catch(() => {
      failed = true;
      searchInput.disabled = true;
      searchInput.placeholder = 'Buscador no disponible';
      if (searchInput.value.trim()) render(searchInput.value);
    });
}
