/* Display saved annotations only. No semantic grouping or label generation. */
(function () {
  'use strict';

  function imagePoint(clientX, clientY, box, size) {
    const scale = Math.min(box.width / size[0], box.height / size[1]);
    const left = box.left + (box.width - size[0] * scale) / 2;
    const top = box.top + (box.height - size[1] * scale) / 2;
    const x = (clientX - left) / scale, y = (clientY - top) / scale;
    return x >= 0 && y >= 0 && x < size[0] && y < size[1] ? [x, y] : null;
  }

  function hitRegions(regions, point) {
    if (!point) return [];
    return regions.filter(region => region.rects.some(r =>
      point[0] >= r[0] && point[0] < r[0] + r[2] &&
      point[1] >= r[1] && point[1] < r[1] + r[3]))
      .sort((a, b) => {
        const area = r => r.rects.reduce((sum, box) => sum + box[2] * box[3], 0);
        return area(a) - area(b) || a.id.localeCompare(b.id);
      });
  }

  function storedSkillReferences(saved) {
    const found = [];
    function visit(value, key) {
      if (typeof value === 'string') {
        if (/skill|source|reference|citation/i.test(key) && value) found.push(value);
        if (key === 'description') {
          for (const line of value.split('\n')) {
            if (/references\/|skill:|ascii-art-authoring|§\s*\d|\b(?:rounded-constructions|art-construction|glyphs-materials-tone|proportional-sjis|sparse-line-rules|structural-line-selection|construction-examples)\b|\b(?:(?:material|proportional)\s*\d+(?:\.\d+)*|art\s*\d+(?:\.\d+)+)\b/i.test(line)) found.push(line);
          }
          // A stored comparison may cite the reference by filename and anchor.
          // Display that literal citation too; do not invent or attach a source.
          for (const citation of value.match(/\b[a-z][a-z0-9-]*\.md(?:#[a-z0-9-]+)?/gi) || []) found.push(citation);
        }
      } else if (Array.isArray(value)) value.forEach(v => visit(v, key));
      else if (value && typeof value === 'object') Object.entries(value).forEach(([k, v]) => visit(v, k));
    }
    visit(saved, '');
    return [...new Set(found)];
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {imagePoint, hitRegions, storedSkillReferences};
    return;
  }

  function node(tag, text, className) {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (className) element.className = className;
    return element;
  }
  function section(parent, title, text) {
    if (!text) return;
    parent.append(node('h3', title), node('p', text));
  }
  function details(parent, title, value) {
    const container = node('details');
    container.append(node('summary', title), node('pre', JSON.stringify(value, null, 2)));
    parent.append(container);
  }
  function label(region) {
    return region.id + ' · ' + (region.kind === 'passages' ? 'Passage' : 'Object') + ' · ' +
      (region.saved.label || region.saved.glyphs || region.saved.canonical || region.saved.description || '').slice(0, 120);
  }
  function svgRect(svg, box, className) {
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    ['x', 'y', 'width', 'height'].forEach((name, i) => rect.setAttribute(name, box[i]));
    rect.setAttribute('class', className);
    svg.append(rect);
  }

  const popover = node('aside');
  popover.id = 'annotation-popover';
  popover.hidden = true;
  popover.setAttribute('aria-label', 'Saved annotation details');
  popover.setAttribute('role', 'dialog');
  document.body.append(popover);
  let active = null, pinned = false, hideTimer = null;
  function cancelHide() { clearTimeout(hideTimer); }
  function hide() {
    if (pinned) return;
    popover.hidden = true;
    if (active) active.paint(null);
    active = null;
  }
  function close() { pinned = false; hide(); }
  function scheduleHide() { cancelHide(); hideTimer = setTimeout(hide, 220); }
  popover.addEventListener('pointerenter', cancelHide);
  popover.addEventListener('pointerleave', scheduleHide);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });
  document.addEventListener('pointerdown', event => {
    if (!popover.contains(event.target) && !event.target.closest('.annotation-card')) close();
  });
  function place(clientX, clientY) {
    const stage = active?.stage;
    if (!stage) return;
    popover.classList.remove('inline-inspector');
    document.body.append(popover);
    const image = stage.getBoundingClientRect();
    const gap = 16, width = popover.offsetWidth, height = popover.offsetHeight;
    let left;
    if (image.right + gap + width <= window.innerWidth - 12) left = image.right + gap;
    else if (image.left - gap - width >= 12) left = image.left - gap - width;
    else {
      // Narrow screens get a panel in document flow, below the artwork.
      // The active image and its exact highlights are never under the panel.
      popover.classList.add('inline-inspector');
      popover.style.left = popover.style.top = '';
      stage.insertAdjacentElement('afterend', popover);
      return;
    }
    popover.style.left = left + 'px';
    popover.style.top = Math.max(12, Math.min(image.top, window.innerHeight - height - 12)) + 'px';
  }

  function renderInfo(controller, region, matches) {
    const data = controller.data, saved = region.saved;
    popover.replaceChildren();
    const head = node('div', undefined, 'popover-head');
    head.append(node('span', data.label + ' · ' + data.status));
    const pin = node('button', pinned ? 'Unpin' : 'Pin');
    pin.type = 'button'; pin.addEventListener('click', () => { pinned = !pinned; pin.textContent = pinned ? 'Unpin' : 'Pin'; });
    const dismiss = node('button', 'Close'); dismiss.type = 'button'; dismiss.addEventListener('click', close);
    head.append(pin, dismiss); popover.append(head);
    popover.append(node('h2', saved.label || saved.glyphs || region.id));
    popover.append(node('div', region.id + ' · ' + (region.kind === 'passages' ? 'Drawing passage' : 'Object / part')));
    const tags = node('div', undefined, 'tags');
    for (const value of [saved.canonical, ...(saved.roles || []), ...(saved.plan_functions || []), ...(saved.field_tone || [])].filter(Boolean)) tags.append(node('span', value, 'tag'));
    if (saved.uncertain) tags.append(node('span', 'Uncertain', 'tag'));
    popover.append(tags);
    section(popover, 'Description', saved.description || 'No description recorded.');
    section(popover, 'Category', saved.canonical || (region.kind === 'passages' ? 'Drawing passage' : 'No category recorded.'));
    if (saved.part_of) section(popover, 'Part of', saved.part_of);
    if (saved.depicts?.length) section(popover, 'Depicts', saved.depicts.join(', '));
    const corrections = (data.corrections || []).filter(item => (item.regions || []).includes(region.id));
    for (const correction of corrections) {
      section(popover, 'Current correction', correction.latest_interpretation);
      section(popover, 'Superseded claims — do not reuse', correction.superseded_claims.join('; '));
      if (!correction.carried_forward) section(popover, 'Correction integrity', 'This saved annotation does not carry the operator correction forward. Reinspection is required.');
      if (!correction.dependency_manifest_available) section(popover, 'Dependency integrity', 'The correction dependency manifest is unavailable; propagation is not verified.');
      const unresolved = (correction.dependencies || []).filter(item => !['reviewed_current', 'historical_superseded'].includes(item.status));
      if (unresolved.length) section(popover, 'Dependent references awaiting correction or review', unresolved.map(item => item.path + ' · ' + item.status).join('\n'));
      const current = (correction.dependencies || []).filter(item => item.status === 'reviewed_current');
      if (current.length) section(popover, 'Corrected current references', current.length + ' files match their reviewed hashes. Their complete paths and hashes are in the correction record below.');
      details(popover, 'Correction and dependency record', correction);
    }
    const related = region.kind === 'objects' ? data.regions.filter(r => r.kind === 'passages' && (r.saved.depicts || []).includes(region.id)) : [];
    const refs = [...new Set([saved, ...related.map(r => r.saved)].flatMap(storedSkillReferences))];
    if (corrections.length) section(popover, 'Saved skill context', 'The following text is preserved from the exact approved annotation. References to a then-current claim describe that review-time state; use the current correction and dependency status above for subsequent changes.');
    section(popover, 'Skill references for this region', refs.length ? refs.join('\n') : 'No region-specific skill reference recorded.');
    for (const passage of related) details(popover, 'Related passage ' + passage.id + ' — description and skill context', passage.saved);
    const linked = data.operator_links.filter(link => (link.covered_objects || []).includes(region.id) || (link.covered_passages || []).includes(region.id) || saved.operator_rect === link.ref || (saved.operator_links || []).includes(link.ref));
    if (linked.length) for (const link of linked) {
      section(popover, 'Original note · ' + link.ref, link.verbatim || '(No written note recorded.)');
      section(popover, 'Original approval / selection scope', link.scope);
    } else section(popover, 'Original note', 'No original note is linked specifically to this region.');
    const contextual = data.operator_links.filter(link => !linked.includes(link) && ((link.context_objects || []).includes(region.id) || (link.context_passages || []).includes(region.id)));
    for (const link of contextual) {
      section(popover, 'Original note cited as context · ' + link.ref, link.verbatim || '(No written note recorded.)');
      section(popover, 'Context scope — not whole-region approval', link.scope);
    }
    section(popover, 'Highlight', region.rects.length ? 'Amber: exact saved row spans.' + (data.view === 'raw' ? ' Dashed blue: stored bounding extent.' : ' Displayed in the decoded art view.') : 'No glyph spans recorded for this group.' + (data.view === 'raw' ? ' Dashed blue is its stored extent.' : ' Its historical extent belongs to the raw view.'));
    if (region.unmapped_spans.length) section(popover, 'Unmapped saved spans', JSON.stringify(region.unmapped_spans));
    if (data.status !== 'Accepted') section(popover, 'Review status', 'Saved annotation awaiting reinspection. These labels are provisional.');
    if (matches.length > 1) {
      const select = node('select'); select.setAttribute('aria-label', 'Overlapping regions at this position');
      for (const item of matches) { const option = node('option', label(item)); option.value = item.id; option.selected = item.id === region.id; select.append(option); }
      select.addEventListener('change', () => { pinned = true; controller.show(data.regions.find(r => r.id === select.value), matches); });
      popover.append(select);
    }
    details(popover, 'Exact saved fields and row spans', saved);
    details(popover, 'Piece-level source citations (not region-specific approval)', data.source_evidence);
    details(popover, 'Piece-level operator notes and scope', data.operator_links);
    if (data.operator_corrections?.length) details(popover, 'Later operator corrections', data.operator_corrections);
    details(popover, 'Review provenance', data.provenance);
  }

  function initializeCorpusRegions(root = document) {
  close();
  for (const stage of root.querySelectorAll('.art-stage')) {
    if (stage.dataset.regionsBound) continue;
    stage.dataset.regionsBound = 'true';
    const card = stage.closest('.annotation-card'), svg = stage.querySelector('svg');
    const picker = card.querySelector('.region-picker'), toggle = card.querySelector('.show-boxes');
    const status = card.querySelector('.region-status');
    const controller = {
      stage,
      data: null, pending: null, current: null, allBoxes: false, lastPointer: null,
      async load() {
        if (this.data) return this.data;
        if (this.pending) return this.pending;
        this.pending = fetch(stage.dataset.regions).then(response => {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.json();
        }).then(data => {
          this.data = data;
          for (const region of data.regions) { const option = node('option', label(region)); option.value = region.id; picker.append(option); }
          status.textContent = data.regions.length + ' saved regions · hover, tap to pin, or choose a region.';
          this.paint(this.current);
          return data;
        }).catch(error => {
          this.pending = null;
          status.textContent = 'Annotations could not load: ' + error.message + '. Open the full annotation view to retry.';
          return null;
        });
        return this.pending;
      },
      paint(region) {
        svg.replaceChildren();
        if (this.allBoxes && this.data) for (const item of this.data.regions) {
          const b = item.saved.bbox_px;
          if (this.data.view === 'raw' && b?.length === 4) svgRect(svg, [b[0], b[1], b[2] - b[0], b[3] - b[1]], 'all-box' + (item.kind === 'passages' ? ' passage' : ''));
          else for (const box of item.rects) svgRect(svg, box, 'all-box' + (item.kind === 'passages' ? ' passage' : ''));
        }
        this.current = region;
        if (!region) return;
        for (const box of region.rects) svgRect(svg, box, 'span-highlight');
        // Stored boxes belong to the stored view; decoded geometry uses exact mapped spans only.
        const bounds = region.saved.bbox_px;
        if (this.data.view === 'raw' && bounds?.length === 4) svgRect(svg, [bounds[0], bounds[1], bounds[2] - bounds[0], bounds[3] - bounds[1]], 'extent-highlight');
      },
      show(region, matches = [region], x, y) {
        if (!region) return;
        cancelHide();
        const changed = active !== this || this.current?.id !== region.id || popover.hidden;
        if (active && active !== this) active.paint(null);
        active = this; this.paint(region); picker.value = region.id;
        if (changed) renderInfo(this, region, matches);
        popover.hidden = false;
        const box = stage.getBoundingClientRect();
        place(x ?? box.right, y ?? box.top);
        status.textContent = label(region) + (pinned ? ' · pinned (Escape to close)' : ' · click or tap to pin');
      },
      async pointer(event) {
        if (pinned) return;
        this.lastPointer = [event.clientX, event.clientY];
        const data = await this.load();
        if (!data || pinned || !stage.matches(':hover')) return;
        const [x, y] = this.lastPointer;
        const matches = hitRegions(data.regions, imagePoint(x, y, stage.getBoundingClientRect(), data.image_size));
        if (matches.length) this.show(matches[0], matches, x, y);
        else if (active === this) scheduleHide();
      }
    };
    stage.addEventListener('pointerenter', event => { cancelHide(); controller.pointer(event); });
    stage.addEventListener('pointermove', event => controller.pointer(event));
    stage.addEventListener('pointerleave', scheduleHide);
    stage.addEventListener('click', async event => {
      const data = await controller.load(); if (!data) return;
      const matches = hitRegions(data.regions, imagePoint(event.clientX, event.clientY, stage.getBoundingClientRect(), data.image_size));
      if (matches.length) { pinned = true; controller.current = null; controller.show(matches[0], matches, event.clientX, event.clientY); }
    });
    stage.addEventListener('focus', () => controller.load());
    stage.addEventListener('keydown', async event => {
      if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) return;
      event.preventDefault(); const data = await controller.load(); if (!data?.regions.length) return;
      const index = data.regions.findIndex(r => r.id === controller.current?.id);
      const step = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1;
      const nextIndex = index < 0 ? (step < 0 ? data.regions.length - 1 : 0) :
        (['Enter', ' '].includes(event.key) ? index : (index + step + data.regions.length) % data.regions.length);
      const next = data.regions[nextIndex];
      pinned = true; controller.current = null; controller.show(next);
    });
    picker.addEventListener('focus', () => controller.load());
    picker.addEventListener('change', async () => {
      const data = await controller.load(); if (!data) return;
      const region = data.regions.find(r => r.id === picker.value);
      if (region) { pinned = true; controller.current = null; controller.show(region); }
      else close();
    });
    toggle.addEventListener('click', async () => {
      await controller.load(); controller.allBoxes = !controller.allBoxes;
      toggle.setAttribute('aria-pressed', String(controller.allBoxes));
      toggle.textContent = controller.allBoxes ? 'Hide all boxes' : 'Show all boxes';
      controller.paint(controller.current);
    });
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) { controller.load(); observer.disconnect(); }
      }, {rootMargin: '150px'});
      observer.observe(stage);
    }
  }

  }
  window.initializeCorpusRegions = initializeCorpusRegions;
  initializeCorpusRegions();

  const query = document.querySelector('#gallery-search'), filter = document.querySelector('#gallery-status');
  const grid = document.querySelector('.cards');
  const scope = document.querySelector('#gallery-scope');
  const savedCards = new Map([...document.querySelectorAll('.cards > .annotation-card')]
    .map(card => [card.dataset.pieceId, card]));
  let catalog = null, pageOffset = 0;
  const pageSize = 48;
  let sourceDetails;
  function sourceDisclosure(entry, caption) {
    const details = node('details', undefined, 'source-details');
    const content = node('pre', '');
    details.append(node('summary', caption), content);
    details.addEventListener('toggle', async () => {
      if (!details.open || content.dataset.loaded) return;
      content.textContent = 'Loading original source record…';
      try {
        sourceDetails ||= fetch('source-details.json').then(response => {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.json();
        });
        const records = await sourceDetails;
        content.textContent = JSON.stringify({piece_id: entry.piece_id, ...records[entry.piece_id]}, null, 2);
        content.dataset.loaded = 'true';
      } catch (error) { sourceDetails = null; content.textContent = 'Source details could not load: ' + error.message; }
    });
    return details;
  }
  function queuedCard(entry) {
    const card = node('article', undefined, 'annotation-card');
    card.dataset.pieceId = entry.piece_id;
    card.dataset.state = 'not_started';
    const link = node('a', undefined, 'priority-preview');
    link.href = entry.image;
    link.setAttribute('aria-label', 'Open native preview: ' + entry.label);
    const image = node('img'); image.src = entry.image; image.alt = entry.label;
    image.loading = 'lazy'; image.decoding = 'async';
    link.append(image); card.append(link);
    const title = node('h3', entry.label + ' ');
    title.append(node('span', 'Not started', 'review-state pending'));
    card.append(title);
    if (entry.preview_note) card.append(node('p', entry.preview_note));
    if (entry.category) card.append(node('p', 'Original subpage: ' + entry.category));
    if (entry.source_heading) card.append(node('p', 'Original source heading: ' + entry.source_heading.text));
    card.append(node('p', entry.reason));
    card.append(node('p', ['mapped_queue_work', 'reconciled_source'].includes(entry.record_type)
      ? 'No saved annotation regions yet.'
      : 'Source recovery / mapping task; no accepted annotation.'));
    if (entry.original_url) {
      const original = node('a', 'Open original AAHub page');
      original.href = entry.original_url; card.append(original);
    }
    card.append(sourceDisclosure(entry, 'Exact source ID, original notes and citations'));
    return card;
  }
  function filterCards() {
    if (!query || !filter) return;
    if (catalog) {
      close();
      const term = query.value.toLowerCase();
      const scoped = catalog.filter(entry => scope?.value === 'reconciled' ? entry.reconciled : entry.in_priority);
      const filtered = scoped.filter(entry => (!filter.value || entry.state === filter.value) &&
        (entry.search + ' ' + (savedCards.get(entry.piece_id)?.dataset.search || '')).includes(term));
      pageOffset = Math.min(pageOffset, Math.max(0, Math.floor((filtered.length - 1) / pageSize) * pageSize));
      grid.replaceChildren(...filtered.slice(pageOffset, pageOffset + pageSize)
        .map(entry => { const card = savedCards.get(entry.piece_id) || queuedCard(entry);
          if (!card.querySelector('.source-details') && entry.has_saved_annotation) {
            card.append(sourceDisclosure(entry, 'Original notes and source citations'));
          }
          card.hidden = false; return card; }));
      document.querySelector('#gallery-count').textContent = (filtered.length ? pageOffset + 1 : 0) +
        '–' + Math.min(pageOffset + pageSize, filtered.length) + ' of ' +
        filtered.length.toLocaleString() + ' entries';
      document.querySelector('#gallery-title').textContent = (scope?.value === 'reconciled'
        ? 'Reconciled source shortlist — ' : 'Reference-priority queue — ') +
        scoped.length.toLocaleString() + ' entries';
      document.querySelector('#gallery-back').disabled = pageOffset === 0;
      document.querySelector('#gallery-next').disabled = pageOffset + pageSize >= filtered.length;
      return;
    }
    let count = 0;
    for (const card of document.querySelectorAll('.cards > .annotation-card')) {
      card.hidden = (filter.value && (card.dataset.state === 'accepted' ? 'accepted' : 'not_started') !== filter.value) || !card.dataset.search.includes(query.value.toLowerCase());
      if (!card.hidden) count++;
    }
    document.querySelector('#gallery-count').textContent = count + ' saved annotations';
  }
  query?.addEventListener('input', () => { pageOffset = 0; filterCards(); });
  scope?.addEventListener('change', () => { pageOffset = 0; filterCards(); });
  filter?.addEventListener('change', () => { pageOffset = 0; filterCards(); });
  document.querySelector('#gallery-back')?.addEventListener('click', () => {
    pageOffset = Math.max(0, pageOffset - pageSize); filterCards();
  });
  document.querySelector('#gallery-next')?.addEventListener('click', () => {
    pageOffset += pageSize; filterCards();
  });
  if (grid && query) fetch('priority-gallery.json').then(response => {
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return response.json();
  }).then(entries => {
    catalog = entries.sort((a, b) => Number(b.state === 'accepted') - Number(a.state === 'accepted') ||
      a.queue_position - b.queue_position);
    filterCards();
  }).catch(error => { document.querySelector('#gallery-count').textContent =
    'Priority thumbnails could not load: ' + error.message; });
  filterCards();
}());
