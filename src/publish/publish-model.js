/* ============================================================
   TellStory Publish Model
   Text-first book/manuscript helpers for Publish Mode.
   Exposes: window.publishModel
   ============================================================ */
(function () {
  'use strict';

  var LS_PREFIX = 'tellstory_publish_';
  var VERSION = 2;

  function slug(value) {
    return String(value || 'book')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'book';
  }

  function esc(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function storyId() {
    var state = window.TSCore && window.TSCore.state ? window.TSCore.state : {};
    if (state.projectId) return state.projectId;
    var fileName = state.fileName || 'untitled';
    var source = state.rawSource || '';
    var hash = 0;
    for (var i = 0; i < source.length; i++) hash = ((hash << 5) - hash + source.charCodeAt(i)) | 0;
    return slug(fileName.replace(/\.ink$/i, '') || 'untitled') + '-' + Math.abs(hash || 0);
  }

  function storageKey(id) { return LS_PREFIX + (id || storyId()); }

  function newChapter(opts) {
    opts = opts || {};
    return {
      id: opts.id || ('chapter_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7)),
      title: opts.title || 'Untitled Chapter',
      sourceType: opts.sourceType || 'manual',
      sourceId: opts.sourceId || '',
      include: opts.include !== false,
      status: opts.status || 'draft',
      bodyMarkdown: opts.bodyMarkdown || ''
    };
  }

  function deriveTitle() {
    var state = window.TSCore && window.TSCore.state ? window.TSCore.state : {};
    var name = (state.fileName || '').replace(/\.ink$/i, '').replace(/[_-]+/g, ' ').trim();
    return name || 'Untitled Book';
  }

  function defaultProject(opts) {
    opts = opts || {};
    return {
      version: VERSION,
      updatedAt: new Date().toISOString(),
      metadata: {
        title: opts.title || deriveTitle(),
        subtitle: opts.subtitle || '',
        author: opts.author || '',
        series: opts.series || '',
        volume: opts.volume || '',
        description: opts.description || '',
        copyright: opts.copyright || ''
      },
      manuscriptMarkdown: opts.manuscriptMarkdown || '',
      frontMatter: opts.frontMatter || '',
      backMatter: opts.backMatter || '',
      chapterMeta: opts.chapterMeta || {},
      chapters: opts.chapters || []
    };
  }

  function ensureHeading(md, title) {
    md = String(md || '').trim();
    title = title || 'Untitled Chapter';
    if (!md) return '# ' + title;
    if (!/^#\s+/m.test(md)) return '# ' + title + '\n\n' + md;
    return md;
  }

  function legacyChaptersToManuscript(chapters) {
    var parts = [];
    (chapters || []).forEach(function (chapter) {
      if (chapter.include === false) return;
      parts.push(ensureHeading(chapter.bodyMarkdown, chapter.title));
    });
    return parts.join('\n\n').replace(/\n{4,}/g, '\n\n\n').trim();
  }

  function normalizeProject(project) {
    project = project || defaultProject();
    var legacyChapters = project.chapters || [];
    project.version = VERSION;
    project.metadata = project.metadata || {};
    var d = defaultProject().metadata;
    Object.keys(d).forEach(function (key) {
      if (project.metadata[key] === undefined || project.metadata[key] === null) project.metadata[key] = d[key];
    });
    project.frontMatter = project.frontMatter || '';
    project.backMatter = project.backMatter || '';
    project.chapterMeta = project.chapterMeta || {};
    if (project.manuscriptMarkdown === undefined || project.manuscriptMarkdown === null || (!project.manuscriptMarkdown && legacyChapters.length)) {
      project.manuscriptMarkdown = legacyChaptersToManuscript(legacyChapters);
    }
    project.manuscriptMarkdown = project.manuscriptMarkdown || '';
    project.chapters = (legacyChapters || []).map(function (chapter) { return newChapter(chapter); });
    return project;
  }

  function load(id) {
    var key = id || storyId();
    try {
      if (window.tellstoryProjectStore) {
        var stored = window.tellstoryProjectStore.getValue('publish', key);
        if (stored) return normalizeProject(stored);
      }
      var raw = localStorage.getItem(storageKey(id));
      if (raw) return normalizeProject(JSON.parse(raw));
    } catch (e) {
      console.warn('[Publish] Failed to load project:', e.message);
    }
    return defaultProject();
  }

  function save(project, id) {
    var key = id || storyId();
    project = normalizeProject(project);
    project.updatedAt = new Date().toISOString();
    if (window.tellstoryProjectStore) {
      window.tellstoryProjectStore.setValue('publish', key, project);
    } else {
      localStorage.setItem(storageKey(id), JSON.stringify(project));
    }
    return project;
  }

  function titleFromKnotName(name) {
    return String(name || 'Chapter')
      .replace(/^chapter[_-]*/i, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\b\w/g, function (m) { return m.toUpperCase(); }) || 'Chapter';
  }

  function chapterTitle(parsedData, knotName) {
    var knot = parsedData && parsedData.knots && parsedData.knots[knotName];
    var meta = window.TSCore && window.TSCore.getEffectiveKnotMeta
      ? (window.TSCore.getEffectiveKnotMeta(knot, 'CHAPTER', parsedData) || window.TSCore.getEffectiveKnotMeta(knot, 'DISPLAY_NAME', parsedData))
      : null;
    return meta || titleFromKnotName(knotName);
  }

  function stripInkMechanics(line) {
    return String(line || '')
      .replace(/<>/g, '')
      .replace(/\{[^}]+\}/g, '')
      .replace(/\s*~\s*[^\n\r]*/g, '')
      .replace(/\s*->\s*[A-Za-z0-9_.$-]+\s*$/g, '')
      .replace(/\s*<-\s*[A-Za-z0-9_.$-]+\s*$/g, '')
      .replace(/\s*\[[^\]]*\]\s*$/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  function cleanInkToMarkdown(knot) {
    var raw = (knot && knot.rawSource) || '';
    var lines = raw.split('\n');
    var out = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var trimmed = line.trim();
      if (!trimmed) { out.push(''); continue; }
      if (/^===\s*\w+\s*===\s*$/.test(trimmed)) continue;
      if (/^#\s*(TYPE|CHAPTER|GROUP|LOCATION|BACKGROUND|MUSIC|MOOD|DAY|CHARACTER|DISPLAY_NAME)\s*:/i.test(trimmed)) continue;
      if (/^#/.test(trimmed)) continue;
      if (/^VAR\s+/i.test(trimmed)) continue;
      if (/^~\s*/.test(trimmed)) continue;
      if (/^->\s*/.test(trimmed)) continue;
      if (/^<-\s*/.test(trimmed)) continue;
      if (/^[+*]\s*(?:\[[^\]]*\]|[^\-]+)\s*(?:->|\{)/.test(trimmed)) continue;
      if (/^[+*]\s+/.test(trimmed)) continue;
      line = stripInkMechanics(line);
      if (line) out.push(line);
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function buildFromStory(parsedData, opts) {
    opts = opts || {};
    parsedData = parsedData || (window.TSCore && window.TSCore.state && window.TSCore.state.parsedData);
    var project = defaultProject({ title: opts.title || deriveTitle() });
    if (!parsedData || !parsedData.knots) return project;

    var knotNames = Object.keys(parsedData.knots).sort(function (a, b) {
      return (parsedData.knots[a].line || 0) - (parsedData.knots[b].line || 0);
    });
    var chapterOrder = (parsedData._chapterOrder || []).filter(function (name) { return parsedData.knots[name]; });
    var selected = chapterOrder.length ? chapterOrder : knotNames.filter(function (name) { return parsedData.knots[name].type !== 'ending'; });
    if (!selected.length && knotNames.length) selected = knotNames;

    var parts = [];
    selected.forEach(function (name) {
      var title = chapterTitle(parsedData, name);
      var body = cleanInkToMarkdown(parsedData.knots[name]);
      if (!body) body = '<!-- Draft prose for ' + title + ' -->';
      var headingId = slug(title);
      project.chapterMeta[headingId] = {
        status: 'draft',
        include: true,
        sourceType: 'knot',
        sourceId: name
      };
      parts.push('# ' + title + '\n\n' + body);
    });
    project.manuscriptMarkdown = parts.join('\n\n').trim();
    project.chapters = selected.map(function (name, idx) {
      var title = chapterTitle(parsedData, name);
      return newChapter({
        id: 'chapter_' + slug(name) + '_' + (idx + 1),
        title: title,
        sourceType: 'knot',
        sourceId: name,
        include: true,
        status: 'draft',
        bodyMarkdown: '# ' + title + '\n\n' + cleanInkToMarkdown(parsedData.knots[name])
      });
    });
    return project;
  }

  function wordCount(text) {
    var fenceRe = new RegExp('`{3}[\\s\\S]*?`{3}', 'g');
    var clean = String(text || '')
      .replace(fenceRe, ' ')
      .replace(/<!--([\s\S]*?)-->/g, ' ')
      .replace(/[#*_>`\[\]()!-]/g, ' ')
      .trim();
    return clean ? clean.split(/\s+/).filter(Boolean).length : 0;
  }

  function headingId(title, offset) {
    return slug(title || 'heading') + '-' + offset;
  }

  function extractOutline(project) {
    project = normalizeProject(project);
    var markdown = project.manuscriptMarkdown || '';
    var lines = markdown.split('\n');
    var items = [];
    var offset = 0;
    lines.forEach(function (line) {
      var m = line.match(/^(#{1,4})\s+(.+)$/);
      if (m) {
        var title = m[2].trim();
        items.push({
          type: m[1].length === 1 ? 'chapter' : 'heading',
          chapterId: headingId(title, offset),
          id: headingId(title, offset),
          level: m[1].length,
          title: title,
          startOffset: offset,
          endOffset: markdown.length
        });
      }
      offset += line.length + 1;
    });
    for (var i = 0; i < items.length; i++) {
      items[i].endOffset = i + 1 < items.length ? items[i + 1].startOffset : markdown.length;
    }
    return items;
  }

  function inlineMarkdown(text) {
    return esc(text)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>');
  }

  function markdownToHtml(markdown) {
    var lines = String(markdown || '').split('\n');
    var html = [];
    var para = [];
    function flushPara() {
      if (para.length) {
        html.push('<p>' + inlineMarkdown(para.join(' ')) + '</p>');
        para = [];
      }
    }
    lines.forEach(function (line) {
      var trimmed = line.trim();
      if (!trimmed) { flushPara(); return; }
      if (/^<!--/.test(trimmed)) return;
      if (/^---+$/.test(trimmed)) { flushPara(); html.push('<div class="book-scene-break">*</div>'); return; }
      var h = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (h) {
        flushPara();
        html.push('<h' + h[1].length + '>' + inlineMarkdown(h[2]) + '</h' + h[1].length + '>');
        return;
      }
      para.push(trimmed);
    });
    flushPara();
    return html.join('\n');
  }

  function exportManuscriptMarkdown(project) {
    project = normalizeProject(project);
    var markdown = project.manuscriptMarkdown || '';
    var outline = extractOutline(project);
    if (!outline.length) return markdown;
    var parts = [];
    var chapterItems = outline.filter(function (item) { return item.level === 1; });
    for (var i = 0; i < chapterItems.length; i++) {
      var item = chapterItems[i];
      var next = chapterItems[i + 1];
      var meta = project.chapterMeta && project.chapterMeta[slug(item.title)] || {};
      if (meta.include === false) continue;
      parts.push(markdown.substring(item.startOffset, next ? next.startOffset : markdown.length).trim());
    }
    if (!chapterItems.length) return markdown;
    return parts.join('\n\n').trim();
  }
  function renderHtml(project) {
    project = normalizeProject(project);
    var meta = project.metadata;
    var parts = ['<article class="book-preview-document">'];
    parts.push('<section class="book-title-page"><h1>' + esc(meta.title || 'Untitled Book') + '</h1>');
    if (meta.subtitle) parts.push('<p class="book-subtitle">' + esc(meta.subtitle) + '</p>');
    if (meta.author) parts.push('<p class="book-author">' + esc(meta.author) + '</p>');
    parts.push('</section>');
    if (project.frontMatter) parts.push('<section class="book-front-matter">' + markdownToHtml(project.frontMatter) + '</section>');
    var manuscript = exportManuscriptMarkdown(project);
    if (manuscript) parts.push('<section class="book-manuscript">' + markdownToHtml(manuscript) + '</section>');
    if (project.backMatter) parts.push('<section class="book-back-matter">' + markdownToHtml(project.backMatter) + '</section>');
    parts.push('</article>');
    return parts.join('\n');
  }

  function exportMarkdown(project) {
    project = normalizeProject(project);
    var meta = project.metadata;
    var out = ['# ' + (meta.title || 'Untitled Book')];
    if (meta.subtitle) out.push('\n_' + meta.subtitle + '_');
    if (meta.author) out.push('\nby ' + meta.author);
    if (meta.series || meta.volume) out.push('\n' + [meta.series, meta.volume].filter(Boolean).join(' - '));
    if (project.frontMatter) out.push('\n\n' + project.frontMatter.trim());
    var manuscript = exportManuscriptMarkdown(project);
    if (manuscript) out.push('\n\n' + manuscript.trim());
    if (project.backMatter) out.push('\n\n' + project.backMatter.trim());
    return out.join('').replace(/\n{4,}/g, '\n\n\n').trim() + '\n';
  }

  function exportPlainText(project) {
    return exportMarkdown(project)
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/\*(.+?)\*/g, '$1')
      .replace(/^---+$/gm, '* * *')
      .replace(/<!--([\s\S]*?)-->/g, '')
      .trim() + '\n';
  }

  function exportHtmlDocument(project) {
    project = normalizeProject(project);
    var title = esc(project.metadata.title || 'TellStory Book');
    return '<!doctype html>\n<html><head><meta charset="utf-8"><title>' + title + '</title>' +
      '<style>body{font-family:Georgia,serif;line-height:1.65;max-width:760px;margin:48px auto;padding:0 24px;color:#181818}.book-title-page{text-align:center;margin:20vh 0 18vh}.book-title-page h1{font-size:2.4rem}.book-subtitle,.book-author{font-size:1.1rem}.book-chapter{page-break-before:always}.book-scene-break{text-align:center;margin:2em 0;letter-spacing:.4em}</style>' +
      '</head><body>' + renderHtml(project) + '</body></html>\n';
  }


  function exportWordHtmlDocument(project) {
    project = normalizeProject(project);
    var title = esc(project.metadata.title || 'TellStory Book');
    return '\ufeff<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">' +
      '<head><meta charset="utf-8"><title>' + title + '</title>' +
      '<style>@page{size:6in 9in;margin:.75in}body{font-family:Georgia,serif;font-size:12pt;line-height:1.6;color:#111}h1{font-size:22pt;font-weight:bold;line-height:1.2;margin:24pt 0 16pt;text-align:center;page-break-before:always}h2{font-size:16pt;font-weight:bold;margin:20pt 0 10pt}h3{font-size:13.5pt;font-weight:bold;margin:16pt 0 8pt}h4{font-size:12pt;font-weight:bold;font-style:italic;margin:14pt 0 8pt}.book-title-page{text-align:center;margin:2.5in 0 2in}.book-title-page h1{font-size:24pt;page-break-before:auto}.book-subtitle,.book-author{font-size:13pt}.book-chapter{page-break-before:always}.book-scene-break{text-align:center;margin:18pt 0;letter-spacing:6pt}</style>' +
      '</head><body>' + renderHtml(project) + '</body></html>\n';
  }

  function xmlEsc(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function stripInlineMarkdown(text) {
    return String(text || '')
      .replace(/<!--([\s\S]*?)-->/g, '')
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/\*(.+?)\*/g, '$1')
      .replace(/\`(.+?)\`/g, '$1')
      .replace(/\[(.*?)\]\((.*?)\)/g, '$1')
      .replace(/[_#>\`]/g, '')
      .trim();
  }

  function wordRunProperties(style) {
    if (style === 'Title') return '<w:rPr><w:b/><w:sz w:val="48"/><w:szCs w:val="48"/></w:rPr>';
    if (style === 'Subtitle') return '<w:rPr><w:i/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr>';
    if (style === 'Heading1') return '<w:rPr><w:b/><w:sz w:val="36"/><w:szCs w:val="36"/></w:rPr>';
    if (style === 'Heading2') return '<w:rPr><w:b/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr>';
    if (style === 'Heading3') return '<w:rPr><w:b/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr>';
    if (style === 'Heading4') return '<w:rPr><w:i/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr>';
    return '';
  }

  function wordParagraph(text, style, opts) {
    opts = opts || {};
    var pPr = [];
    if (style) pPr.push('<w:pStyle w:val="' + style + '"/>');
    if (style === 'Heading1' || opts.center) pPr.push('<w:jc w:val="center"/>');
    if (opts.pageBreakBefore) pPr.push('<w:pageBreakBefore/>');
    var rPr = wordRunProperties(style);
    var run = opts.breakOnly ? '<w:r><w:br w:type="page"/></w:r>' : '<w:r>' + rPr + '<w:t xml:space="preserve">' + xmlEsc(text) + '</w:t></w:r>';
    return '<w:p>' + (pPr.length ? '<w:pPr>' + pPr.join('') + '</w:pPr>' : '') + run + '</w:p>';
  }

  function markdownToWordParagraphs(markdown, firstPageBreak) {
    var lines = String(markdown || '').split('\n');
    var out = [];
    var para = [];
    function flush() {
      var text = stripInlineMarkdown(para.join(' '));
      if (text) out.push(wordParagraph(text, '', { pageBreakBefore: firstPageBreak }));
      firstPageBreak = false;
      para = [];
    }
    lines.forEach(function (line) {
      var trimmed = line.trim();
      if (!trimmed) { flush(); return; }
      if (/^<!--/.test(trimmed)) return;
      if (/^---+$/.test(trimmed)) { flush(); out.push(wordParagraph('* * *', '', { center: true, pageBreakBefore: firstPageBreak })); firstPageBreak = false; return; }
      var h = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (h) {
        flush();
        out.push(wordParagraph(stripInlineMarkdown(h[2]), 'Heading' + Math.min(h[1].length, 4), { pageBreakBefore: firstPageBreak }));
        firstPageBreak = false;
        return;
      }
      para.push(trimmed);
    });
    flush();
    return out.join('');
  }

  function crc32(bytes) {
    var table = crc32.table;
    if (!table) {
      table = [];
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        table[n] = c >>> 0;
      }
      crc32.table = table;
    }
    var crc = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) crc = table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  }

  function utf8Bytes(text) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text);
    var encoded = unescape(encodeURIComponent(text));
    var bytes = new Uint8Array(encoded.length);
    for (var i = 0; i < encoded.length; i++) bytes[i] = encoded.charCodeAt(i);
    return bytes;
  }

  function push16(out, value) { out.push(value & 255, (value >>> 8) & 255); }
  function push32(out, value) { out.push(value & 255, (value >>> 8) & 255, (value >>> 16) & 255, (value >>> 24) & 255); }

  function concatBytes(parts) {
    var length = parts.reduce(function (sum, part) { return sum + part.length; }, 0);
    var out = new Uint8Array(length);
    var offset = 0;
    parts.forEach(function (part) { out.set(part, offset); offset += part.length; });
    return out;
  }

  function bytesFromArray(values) { return new Uint8Array(values); }

  function zipStore(files) {
    var parts = [];
    var central = [];
    var offset = 0;
    files.forEach(function (file) {
      var name = utf8Bytes(file.name);
      var data = file.bytes || utf8Bytes(file.text || '');
      var crc = crc32(data);
      var local = [];
      push32(local, 0x04034b50); push16(local, 20); push16(local, 2048); push16(local, 0); push16(local, 0); push16(local, 0);
      push32(local, crc); push32(local, data.length); push32(local, data.length); push16(local, name.length); push16(local, 0);
      var localBytes = concatBytes([bytesFromArray(local), name, data]);
      parts.push(localBytes);
      var cd = [];
      push32(cd, 0x02014b50); push16(cd, 20); push16(cd, 20); push16(cd, 2048); push16(cd, 0); push16(cd, 0); push16(cd, 0);
      push32(cd, crc); push32(cd, data.length); push32(cd, data.length); push16(cd, name.length); push16(cd, 0); push16(cd, 0); push16(cd, 0); push16(cd, 0); push32(cd, 0); push32(cd, offset);
      central.push(concatBytes([bytesFromArray(cd), name]));
      offset += localBytes.length;
    });
    var centralOffset = offset;
    var centralBytes = concatBytes(central);
    var end = [];
    push32(end, 0x06054b50); push16(end, 0); push16(end, 0); push16(end, files.length); push16(end, files.length); push32(end, centralBytes.length); push32(end, centralOffset); push16(end, 0);
    return concatBytes(parts.concat([centralBytes, bytesFromArray(end)]));
  }

  function wordDocumentXml(project) {
    project = normalizeProject(project);
    var meta = project.metadata || {};
    var body = [];
    body.push(wordParagraph(meta.title || 'Untitled Book', 'Title', { center: true }));
    if (meta.subtitle) body.push(wordParagraph(meta.subtitle, 'Subtitle', { center: true }));
    if (meta.author) body.push(wordParagraph('by ' + meta.author, '', { center: true }));
    if (project.frontMatter) body.push(markdownToWordParagraphs(project.frontMatter, true));
    var manuscript = exportManuscriptMarkdown(project);
    if (manuscript) body.push(markdownToWordParagraphs(manuscript, true));
    if (project.backMatter) body.push(markdownToWordParagraphs(project.backMatter, true));
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      body.join('') +
      '<w:sectPr><w:pgSz w:w="8640" w:h="12960"/><w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>' +
      '</w:body></w:document>';
  }

  function exportDocx(project) {
    var documentXml = wordDocumentXml(project);
    var stylesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:rFonts w:ascii="Georgia" w:hAnsi="Georgia"/><w:sz w:val="24"/></w:rPr><w:pPr><w:spacing w:after="160" w:line="360" w:lineRule="auto"/></w:pPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="48"/></w:rPr><w:pPr><w:spacing w:before="2400" w:after="240"/></w:pPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="Normal"/><w:rPr><w:i/><w:sz w:val="28"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="32"/></w:rPr><w:pPr><w:spacing w:before="240" w:after="240"/></w:pPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="26"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:i/><w:sz w:val="24"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Heading4"><w:name w:val="heading 4"/><w:basedOn w:val="Normal"/><w:rPr><w:i/><w:sz w:val="22"/></w:rPr></w:style>' +
      '</w:styles>';
    return zipStore([
      { name: '[Content_Types].xml', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>' },
      { name: '_rels/.rels', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
      { name: 'word/document.xml', text: documentXml },
      { name: 'word/_rels/document.xml.rels', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>' },
      { name: 'word/styles.xml', text: stylesXml }
    ]);
  }

  function stats(project) {
    project = normalizeProject(project);
    var outline = extractOutline(project);
    var chapterCount = outline.filter(function (item) {
      var meta = project.chapterMeta && project.chapterMeta[slug(item.title)] || {};
      return item.level === 1 && meta.include !== false;
    }).length;
    var words = wordCount(project.frontMatter) + wordCount(project.backMatter) + wordCount(exportManuscriptMarkdown(project));
    return { words: words, chapters: chapterCount, kindlePages: Math.max(1, Math.ceil(words / 250)) };
  }

  window.publishModel = {
    VERSION: VERSION,
    storyId: storyId,
    storageKey: storageKey,
    slug: slug,
    defaultProject: defaultProject,
    newChapter: newChapter,
    normalizeProject: normalizeProject,
    load: load,
    save: save,
    buildFromStory: buildFromStory,
    cleanInkToMarkdown: cleanInkToMarkdown,
    extractOutline: extractOutline,
    markdownToHtml: markdownToHtml,
    renderHtml: renderHtml,
    exportManuscriptMarkdown: exportManuscriptMarkdown,
    exportMarkdown: exportMarkdown,
    exportPlainText: exportPlainText,
    exportHtmlDocument: exportHtmlDocument,
    exportWordHtmlDocument: exportWordHtmlDocument,
    exportDocx: exportDocx,
    wordCount: wordCount,
    stats: stats,
    _test: { titleFromKnotName: titleFromKnotName, chapterTitle: chapterTitle, stripInkMechanics: stripInkMechanics }
  };

  console.log('[TellStory] publish-model.js loaded');
})();
