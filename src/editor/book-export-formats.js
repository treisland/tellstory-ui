/* ============================================================
   TellStory — Book Export Formats
   PDF (jsPDF), EPUB (JSZip), Visual Storybook generators.
   Transforms the book model into downloadable files.
   Exposes: window.bookExportFormats
   ============================================================ */
(function () {
  'use strict';

  // ── PDF Generation (jsPDF) ──────────────────────────────

  function generatePDF(bookModel, bookConfig, progressCb, doneCb) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      doneCb(new Error('jsPDF library not loaded'), null);
      return;
    }

    var config = bookConfig || {};
    var pageW = config.pageSize ? config.pageSize.w : 152.4;
    var pageH = config.pageSize ? config.pageSize.h : 228.6;
    var margins = config.margins || { top: 12.7, bottom: 12.7, inner: 19.05, outer: 12.7 };
    var typo = config.typography || { headingFont: 'Helvetica', bodyFont: 'Times', bodySize: 11, headingSize: 18, lineHeight: 1.5 };

    var doc = new window.jspdf.jsPDF({
      orientation: pageW > pageH ? 'landscape' : 'portrait',
      unit: 'mm',
      format: [pageW, pageH]
    });

    var pageNum = 0;
    var totalSteps = bookModel.chapters.length + 4; // front matter + chapters + back matter

    try {
      // ── Front Matter ──
      if (progressCb) progressCb(0, totalSteps, 'Rendering cover page...');
      renderCoverPage(doc, bookModel, config, pageW, pageH);

      doc.addPage();
      renderTitlePage(doc, bookModel, config, pageW, pageH, typo);

      doc.addPage();
      renderCopyrightPage(doc, bookModel, config, pageW, pageH, typo);

      // Dedication
      if (bookModel.frontMatter && bookModel.frontMatter.dedication) {
        doc.addPage();
        renderDedicationPage(doc, bookModel, config, pageW, pageH, typo);
      }

      // Table of Contents
      doc.addPage();
      pageNum = renderTOC(doc, bookModel, config, pageW, pageH, margins, typo);

      // ── Chapters ──
      for (var i = 0; i < bookModel.chapters.length; i++) {
        if (progressCb) progressCb(i + 2, totalSteps, 'Rendering chapter ' + (i + 1) + '...');
        doc.addPage();
        renderChapterPDF(doc, bookModel.chapters[i], config, pageW, pageH, margins, typo, bookModel.metadata.mode === 'cyoa');
      }

      // ── Back Matter ──
      if (progressCb) progressCb(totalSteps - 2, totalSteps, 'Rendering credits...');

      // Credits
      if (bookModel.backMatter && bookModel.backMatter.credits && bookModel.backMatter.credits.length > 0) {
        doc.addPage();
        renderCreditsPage(doc, bookModel, config, pageW, pageH, margins, typo);
      }

      // About the Author
      if (bookModel.backMatter && bookModel.backMatter.aboutAuthor && bookModel.backMatter.aboutAuthor.bio) {
        doc.addPage();
        renderAboutPage(doc, bookModel, config, pageW, pageH, margins, typo);
      }

      if (progressCb) progressCb(totalSteps, totalSteps, 'Generating PDF...');

      var blob = doc.output('blob');
      doneCb(null, blob);
    } catch (e) {
      doneCb(e, null);
    }
  }

  // ── PDF Page Renderers ──────────────────────────────────

  function renderCoverPage(doc, bookModel, config, pageW, pageH) {
    // Cover image if available
    if (bookModel.coverImage) {
      try {
        doc.addImage(bookModel.coverImage, 'JPEG', 0, 0, pageW, pageH);
      } catch (e) { /* skip image errors */ }
    } else {
      // Simple text cover
      doc.setFillColor(30, 30, 40);
      doc.rect(0, 0, pageW, pageH, 'F');
    }

    // Title overlay
    doc.setTextColor(255, 255, 255);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(28);
    var title = bookModel.title || 'Untitled';
    var titleLines = doc.splitTextToSize(title, pageW * 0.7);
    var titleY = pageH * 0.4;
    doc.text(titleLines, pageW / 2, titleY, { align: 'center' });

    // Author
    if (bookModel.author) {
      doc.setFontSize(14);
      doc.setFont('Helvetica', 'normal');
      doc.text(bookModel.author, pageW / 2, titleY + titleLines.length * 12 + 10, { align: 'center' });
    }

    doc.setTextColor(0, 0, 0);
  }

  function renderTitlePage(doc, bookModel, config, pageW, pageH, typo) {
    var y = pageH * 0.35;
    doc.setFont(typo.headingFont, 'bold');
    doc.setFontSize(24);
    doc.text(bookModel.title || 'Untitled', pageW / 2, y, { align: 'center' });

    if (bookModel.frontMatter && bookModel.frontMatter.subtitle) {
      y += 12;
      doc.setFontSize(14);
      doc.setFont(typo.headingFont, 'normal');
      doc.text(bookModel.frontMatter.subtitle, pageW / 2, y, { align: 'center' });
    }

    y += 20;
    doc.setFontSize(14);
    doc.setFont(typo.bodyFont, 'normal');
    if (bookModel.author) {
      doc.text(bookModel.author, pageW / 2, y, { align: 'center' });
    }

    if (bookModel.frontMatter && bookModel.frontMatter.publisher) {
      doc.setFontSize(10);
      doc.text(bookModel.frontMatter.publisher, pageW / 2, pageH - 25, { align: 'center' });
    }
  }

  function renderCopyrightPage(doc, bookModel, config, pageW, pageH, typo) {
    var fm = bookModel.frontMatter || {};
    var y = pageH * 0.6;
    doc.setFont(typo.bodyFont, 'normal');
    doc.setFontSize(8);

    var lines = [];
    lines.push(bookModel.title || 'Untitled');
    lines.push('');
    lines.push('\u00A9 ' + (fm.copyrightYear || new Date().getFullYear()) + ' ' + (bookModel.author || ''));
    lines.push('All rights reserved.');
    lines.push('');
    if (fm.isbn) {
      lines.push('ISBN: ' + fm.isbn);
      lines.push('');
    }
    lines.push('No part of this publication may be reproduced, stored in a retrieval');
    lines.push('system, or transmitted in any form or by any means without the prior');
    lines.push('written permission of the author.');

    if (fm.publisher) {
      lines.push('');
      lines.push('Published by ' + fm.publisher);
    }

    for (var i = 0; i < lines.length; i++) {
      doc.text(lines[i], pageW / 2, y + (i * 4), { align: 'center' });
    }
  }

  function renderDedicationPage(doc, bookModel, config, pageW, pageH, typo) {
    doc.setFont(typo.bodyFont, 'italic');
    doc.setFontSize(12);
    var ded = bookModel.frontMatter.dedication;
    var dedLines = doc.splitTextToSize(ded, pageW * 0.6);
    doc.text(dedLines, pageW / 2, pageH * 0.4, { align: 'center' });
  }

  function renderTOC(doc, bookModel, config, pageW, pageH, margins, typo) {
    doc.setFont(typo.headingFont, 'bold');
    doc.setFontSize(18);
    doc.text('Contents', pageW / 2, margins.top + 15, { align: 'center' });

    doc.setFont(typo.bodyFont, 'normal');
    doc.setFontSize(10);

    var y = margins.top + 30;
    var maxWidth = pageW - margins.inner - margins.outer;

    for (var i = 0; i < bookModel.chapters.length; i++) {
      var ch = bookModel.chapters[i];
      var title = ch.title || ('Chapter ' + (i + 1));
      if (title.length > 50) title = title.substring(0, 47) + '...';

      doc.text(title, margins.inner, y);

      // Page number on the right
      var pageLabel = ch.pageNumber ? String(ch.pageNumber) : String(i + 1);
      doc.text(pageLabel, pageW - margins.outer, y, { align: 'right' });

      y += 6;
      if (y > pageH - margins.bottom) {
        doc.addPage();
        y = margins.top + 10;
      }
    }

    return y;
  }

  function renderChapterPDF(doc, chapter, config, pageW, pageH, margins, typo, isCYOA) {
    var contentW = pageW - margins.inner - margins.outer;
    var y = margins.top + 5;

    // Chapter heading
    if (isCYOA && chapter.pageNumber) {
      doc.setFont(typo.headingFont, 'bold');
      doc.setFontSize(12);
      doc.text(String(chapter.pageNumber), margins.inner, y);
      y += 8;
    }

    doc.setFont(typo.headingFont, 'bold');
    doc.setFontSize(typo.headingSize);
    var titleLines = doc.splitTextToSize(chapter.title || '', contentW);
    doc.text(titleLines, margins.inner, y);
    y += titleLines.length * (typo.headingSize * 0.5) + 8;

    // Speaker info
    if (chapter.speaker) {
      doc.setFont(typo.bodyFont, 'italic');
      doc.setFontSize(typo.bodySize);
      doc.text(chapter.speaker, margins.inner, y);
      y += 6;
    }

    // Scene illustration
    var imgPlacement = config.imageSettings ? config.imageSettings.placement : 'chapter-header';
    if (chapter.imageDataUrl && imgPlacement !== 'none' && imgPlacement !== 'full-page') {
      var imgMaxH = (config.imageSettings ? config.imageSettings.maxHeight : 50) * pageH / 100;
      var imgW = contentW;
      var imgH = imgW * (720 / 1280); // 16:9 aspect
      if (imgH > imgMaxH) {
        imgH = imgMaxH;
        imgW = imgH * (1280 / 720);
      }
      var imgX = margins.inner + (contentW - imgW) / 2;

      try {
        doc.addImage(chapter.imageDataUrl, 'JPEG', imgX, y, imgW, imgH);
        y += imgH + 5;
      } catch (e) { /* skip image errors */ }
    }

    // Body paragraphs
    doc.setFont(typo.bodyFont, 'normal');
    doc.setFontSize(typo.bodySize);
    var lineH = typo.bodySize * typo.lineHeight * 0.352778; // pt to mm

    for (var p = 0; p < chapter.paragraphs.length; p++) {
      var paraLines = doc.splitTextToSize(chapter.paragraphs[p], contentW);
      for (var l = 0; l < paraLines.length; l++) {
        if (y > pageH - margins.bottom) {
          doc.addPage();
          y = margins.top + 5;
          // Page number
          doc.setFontSize(8);
          doc.setFont(typo.bodyFont, 'normal');
          doc.setFontSize(typo.bodySize);
        }
        doc.text(paraLines[l], margins.inner, y);
        y += lineH;
      }
      y += lineH * 0.5; // Paragraph gap
    }

    // Choices
    if (chapter.choices && chapter.choices.length > 0) {
      y += 5;
      doc.setFont(typo.bodyFont, 'bold');
      doc.setFontSize(typo.bodySize);

      for (var c = 0; c < chapter.choices.length; c++) {
        var choice = chapter.choices[c];
        var choiceText = '';

        if (isCYOA && choice.targetPage) {
          var refFormat = (config.cyoa && config.cyoa.referenceFormat) || 'Turn to page {N}';
          choiceText = choice.text + ' \u2014 ' + refFormat.replace('{N}', choice.targetPage);
        } else {
          choiceText = '\u2022 ' + choice.text;
        }

        var choiceLines = doc.splitTextToSize(choiceText, contentW - 5);
        for (var cl = 0; cl < choiceLines.length; cl++) {
          if (y > pageH - margins.bottom) {
            doc.addPage();
            y = margins.top + 5;
          }
          doc.text(choiceLines[cl], margins.inner + 5, y);
          y += lineH;
        }
        y += 2;
      }
    }
  }

  function renderCreditsPage(doc, bookModel, config, pageW, pageH, margins, typo) {
    doc.setFont(typo.headingFont, 'bold');
    doc.setFontSize(14);
    doc.text('Credits & Attributions', pageW / 2, margins.top + 15, { align: 'center' });

    doc.setFont(typo.bodyFont, 'normal');
    doc.setFontSize(9);

    var y = margins.top + 30;
    var credits = bookModel.backMatter.credits || [];
    for (var i = 0; i < credits.length; i++) {
      var cr = credits[i];
      var line = cr.name;
      if (cr.source) line += ' \u2014 ' + cr.source;
      if (cr.url) line += ' (' + cr.url + ')';

      var crLines = doc.splitTextToSize(line, pageW - margins.inner - margins.outer);
      for (var l = 0; l < crLines.length; l++) {
        if (y > pageH - margins.bottom) {
          doc.addPage();
          y = margins.top + 10;
        }
        doc.text(crLines[l], margins.inner, y);
        y += 4;
      }
      y += 2;
    }
  }

  function renderAboutPage(doc, bookModel, config, pageW, pageH, margins, typo) {
    doc.setFont(typo.headingFont, 'bold');
    doc.setFontSize(14);
    doc.text('About the Author', pageW / 2, margins.top + 15, { align: 'center' });

    var y = margins.top + 30;
    var about = bookModel.backMatter.aboutAuthor;

    if (about.photoDataUrl) {
      try {
        doc.addImage(about.photoDataUrl, 'JPEG', pageW / 2 - 15, y, 30, 30);
        y += 35;
      } catch (e) { /* skip */ }
    }

    doc.setFont(typo.bodyFont, 'normal');
    doc.setFontSize(10);
    var bioLines = doc.splitTextToSize(about.bio, pageW - margins.inner - margins.outer);
    doc.text(bioLines, margins.inner, y);
  }

  // ── EPUB Generation (JSZip) ─────────────────────────────

  function generateEPUB(bookModel, bookConfig, progressCb, doneCb) {
    if (!window.JSZip) {
      doneCb(new Error('JSZip library not loaded'), null);
      return;
    }

    var config = bookConfig || {};
    var typo = config.typography || { headingFont: 'Helvetica', bodyFont: 'Times', bodySize: 11, headingSize: 18, lineHeight: 1.5 };
    var interactive = config.interactiveChoices !== false;

    try {
      var zip = new JSZip();

      if (progressCb) progressCb(0, 4, 'Building EPUB structure...');

      // mimetype must be first entry, uncompressed
      zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });

      // META-INF
      zip.file('META-INF/container.xml',
        '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">\n' +
        '  <rootfiles>\n' +
        '    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>\n' +
        '  </rootfiles>\n' +
        '</container>'
      );

      if (progressCb) progressCb(1, 4, 'Writing chapters...');

      // Collect chapter files and image references
      var manifestItems = [];
      var spineItems = [];
      var navItems = [];

      // Front matter XHTML files
      var frontMatterFiles = buildFrontMatterXHTML(bookModel, config);
      for (var fi = 0; fi < frontMatterFiles.length; fi++) {
        var fm = frontMatterFiles[fi];
        zip.file('OEBPS/' + fm.filename, fm.content);
        manifestItems.push({ id: fm.id, href: fm.filename, type: 'application/xhtml+xml' });
        spineItems.push(fm.id);
        if (fm.navTitle) navItems.push({ title: fm.navTitle, href: fm.filename });
      }

      // Chapter XHTML files
      for (var i = 0; i < bookModel.chapters.length; i++) {
        var ch = bookModel.chapters[i];
        var chFilename = 'chapter-' + padNum(i + 1) + '.xhtml';
        var chId = 'chapter-' + padNum(i + 1);

        var chXhtml = buildChapterXHTML(ch, i, bookModel, config, interactive);
        zip.file('OEBPS/' + chFilename, chXhtml);

        manifestItems.push({ id: chId, href: chFilename, type: 'application/xhtml+xml' });
        spineItems.push(chId);
        navItems.push({ title: ch.title || ('Chapter ' + (i + 1)), href: chFilename });

        // Add chapter image if present
        if (ch.imageDataUrl) {
          var imgFilename = 'images/scene-' + padNum(i + 1) + '.jpg';
          var imgId = 'img-' + padNum(i + 1);
          var imgData = dataUrlToBase64(ch.imageDataUrl);
          zip.file('OEBPS/' + imgFilename, imgData, { base64: true });
          manifestItems.push({ id: imgId, href: imgFilename, type: 'image/jpeg' });
        }
      }

      // Back matter
      var backMatterFiles = buildBackMatterXHTML(bookModel, config);
      for (var bi = 0; bi < backMatterFiles.length; bi++) {
        var bm = backMatterFiles[bi];
        zip.file('OEBPS/' + bm.filename, bm.content);
        manifestItems.push({ id: bm.id, href: bm.filename, type: 'application/xhtml+xml' });
        spineItems.push(bm.id);
        if (bm.navTitle) navItems.push({ title: bm.navTitle, href: bm.filename });
      }

      if (progressCb) progressCb(2, 4, 'Building metadata...');

      // Stylesheet
      var css = buildEPUBStylesheet(typo);
      zip.file('OEBPS/styles.css', css);
      manifestItems.push({ id: 'stylesheet', href: 'styles.css', type: 'text/css' });

      // Navigation document (EPUB3)
      var navXhtml = buildNavXHTML(navItems, bookModel.title);
      zip.file('OEBPS/nav.xhtml', navXhtml);
      manifestItems.push({ id: 'nav', href: 'nav.xhtml', type: 'application/xhtml+xml', properties: 'nav' });

      // Content OPF
      var opf = buildContentOPF(bookModel, manifestItems, spineItems);
      zip.file('OEBPS/content.opf', opf);

      // toc.ncx (EPUB2 backwards compatibility)
      var ncx = buildTocNCX(bookModel, navItems);
      zip.file('OEBPS/toc.ncx', ncx);
      manifestItems.push({ id: 'ncx', href: 'toc.ncx', type: 'application/x-dtbncx+xml' });

      if (progressCb) progressCb(3, 4, 'Generating EPUB...');

      zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip' }).then(function (blob) {
        doneCb(null, blob);
      }).catch(function (err) {
        doneCb(err, null);
      });
    } catch (e) {
      doneCb(e, null);
    }
  }

  // ── EPUB Helper Functions ───────────────────────────────

  function buildFrontMatterXHTML(bookModel, config) {
    var files = [];
    var fm = bookModel.frontMatter || {};

    // Title page
    files.push({
      id: 'title-page', filename: 'title.xhtml', navTitle: 'Title Page',
      content: xhtmlWrap('Title',
        '<div class="title-page">' +
        '<h1>' + escXml(fm.title || bookModel.title || 'Untitled') + '</h1>' +
        (fm.subtitle ? '<p class="subtitle">' + escXml(fm.subtitle) + '</p>' : '') +
        '<p class="author">' + escXml(fm.author || bookModel.author || '') + '</p>' +
        (fm.publisher ? '<p class="publisher">' + escXml(fm.publisher) + '</p>' : '') +
        '</div>')
    });

    // Copyright
    var copyrightHtml = '<div class="copyright-page">' +
      '<p>' + escXml(fm.title || bookModel.title || '') + '</p>' +
      '<p>&copy; ' + (fm.copyrightYear || new Date().getFullYear()) + ' ' + escXml(fm.author || bookModel.author || '') + '</p>' +
      '<p>All rights reserved.</p>';
    if (fm.isbn) copyrightHtml += '<p>ISBN: ' + escXml(fm.isbn) + '</p>';
    copyrightHtml += '</div>';
    files.push({ id: 'copyright', filename: 'copyright.xhtml', navTitle: null, content: xhtmlWrap('Copyright', copyrightHtml) });

    // Dedication
    if (fm.dedication) {
      files.push({
        id: 'dedication', filename: 'dedication.xhtml', navTitle: 'Dedication',
        content: xhtmlWrap('Dedication', '<div class="dedication"><p>' + escXml(fm.dedication) + '</p></div>')
      });
    }

    return files;
  }

  function buildBackMatterXHTML(bookModel, config) {
    var files = [];
    var bm = bookModel.backMatter || {};

    // Credits
    if (bm.credits && bm.credits.length > 0) {
      var creditsHtml = '<div class="credits"><h2>Credits &amp; Attributions</h2>';
      for (var i = 0; i < bm.credits.length; i++) {
        var cr = bm.credits[i];
        creditsHtml += '<p><strong>' + escXml(cr.name || '') + '</strong>';
        if (cr.source) creditsHtml += ' &mdash; ' + escXml(cr.source);
        creditsHtml += '</p>';
      }
      creditsHtml += '</div>';
      files.push({ id: 'credits', filename: 'credits.xhtml', navTitle: 'Credits', content: xhtmlWrap('Credits', creditsHtml) });
    }

    // About the Author
    if (bm.aboutAuthor && bm.aboutAuthor.bio) {
      var aboutHtml = '<div class="about-author"><h2>About the Author</h2>' +
        '<p>' + escXml(bm.aboutAuthor.bio) + '</p></div>';
      files.push({ id: 'about', filename: 'about.xhtml', navTitle: 'About the Author', content: xhtmlWrap('About the Author', aboutHtml) });
    }

    // Also By
    if (bm.alsoBy && bm.alsoBy.length > 0) {
      var alsoHtml = '<div class="also-by"><h2>Also By ' + escXml(bookModel.author || '') + '</h2><ul>';
      for (var a = 0; a < bm.alsoBy.length; a++) {
        alsoHtml += '<li>' + escXml(bm.alsoBy[a]) + '</li>';
      }
      alsoHtml += '</ul></div>';
      files.push({ id: 'also-by', filename: 'also-by.xhtml', navTitle: 'Also By', content: xhtmlWrap('Also By', alsoHtml) });
    }

    return files;
  }

  function buildChapterXHTML(chapter, index, bookModel, config, interactive) {
    var isCYOA = bookModel.metadata && bookModel.metadata.mode === 'cyoa';
    var html = '<div class="chapter">';

    // Section number for CYOA
    if (isCYOA && chapter.pageNumber) {
      html += '<div class="cyoa-section-num">' + chapter.pageNumber + '</div>';
    }

    html += '<h2>' + escXml(chapter.title || 'Chapter ' + (index + 1)) + '</h2>';

    // Speaker
    if (chapter.speaker) {
      html += '<p class="speaker">' + escXml(chapter.speaker) + '</p>';
    }

    // Scene image
    if (chapter.imageDataUrl) {
      html += '<div class="scene-image"><img src="images/scene-' + padNum(index + 1) + '.jpg" alt="Scene illustration"/></div>';
    }

    // Paragraphs
    for (var p = 0; p < chapter.paragraphs.length; p++) {
      html += '<p>' + escXml(chapter.paragraphs[p]) + '</p>';
    }

    // Choices
    if (chapter.choices && chapter.choices.length > 0) {
      html += '<div class="choices">';
      for (var c = 0; c < chapter.choices.length; c++) {
        var choice = chapter.choices[c];
        if (interactive && choice.targetChapterId) {
          var targetIdx = parseInt(choice.targetChapterId.replace('ch_', ''), 10);
          var targetFile = 'chapter-' + padNum(targetIdx + 1) + '.xhtml';
          html += '<p class="choice"><a href="' + targetFile + '">' + escXml(choice.text) + '</a></p>';
        } else if (isCYOA && choice.targetPage) {
          var refFormat = (config && config.cyoa && config.cyoa.referenceFormat) || 'Turn to page {N}';
          var ref = refFormat.replace('{N}', choice.targetPage);
          html += '<p class="choice">' + escXml(choice.text) + ' &mdash; <em>' + escXml(ref) + '</em></p>';
        } else {
          html += '<p class="choice">&bull; ' + escXml(choice.text) + '</p>';
        }
      }
      html += '</div>';
    }

    html += '</div>';
    return xhtmlWrap(chapter.title || 'Chapter', html);
  }

  function buildEPUBStylesheet(typo) {
    return 'body { font-family: ' + typo.bodyFont + ', serif; font-size: ' + typo.bodySize + 'pt; line-height: ' + typo.lineHeight + '; margin: 1em; }\n' +
      'h1, h2 { font-family: ' + typo.headingFont + ', sans-serif; }\n' +
      'h1 { font-size: 2em; text-align: center; margin: 2em 0 0.5em; }\n' +
      'h2 { font-size: 1.4em; margin: 1.5em 0 0.5em; }\n' +
      '.title-page { text-align: center; margin-top: 30%; }\n' +
      '.title-page .subtitle { font-style: italic; font-size: 1.2em; margin: 0.5em 0; }\n' +
      '.title-page .author { font-size: 1.1em; margin-top: 2em; }\n' +
      '.title-page .publisher { font-size: 0.9em; margin-top: 3em; color: #666; }\n' +
      '.copyright-page { margin-top: 60%; font-size: 0.8em; text-align: center; color: #666; }\n' +
      '.dedication { text-align: center; font-style: italic; margin-top: 30%; }\n' +
      '.speaker { font-style: italic; color: #555; margin-bottom: 0.5em; }\n' +
      '.scene-image { text-align: center; margin: 1em 0; }\n' +
      '.scene-image img { max-width: 100%; height: auto; }\n' +
      '.choices { margin-top: 1.5em; padding: 0.5em; border-top: 1px solid #ccc; }\n' +
      '.choice { margin: 0.5em 0; }\n' +
      '.choice a { color: #2563eb; text-decoration: underline; }\n' +
      '.cyoa-section-num { font-size: 2em; font-weight: bold; text-align: center; margin-bottom: 0.5em; }\n' +
      '.credits p { margin: 0.3em 0; font-size: 0.9em; }\n' +
      '.about-author { margin-top: 2em; }\n' +
      '.also-by li { margin: 0.3em 0; }\n';
  }

  function buildNavXHTML(navItems, title) {
    var html = '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<!DOCTYPE html>\n' +
      '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">\n' +
      '<head><title>' + escXml(title || 'Contents') + '</title></head>\n' +
      '<body>\n<nav epub:type="toc" id="toc">\n<h1>Contents</h1>\n<ol>\n';

    for (var i = 0; i < navItems.length; i++) {
      html += '  <li><a href="' + navItems[i].href + '">' + escXml(navItems[i].title) + '</a></li>\n';
    }

    html += '</ol>\n</nav>\n</body>\n</html>';
    return html;
  }

  function buildContentOPF(bookModel, manifestItems, spineItems) {
    var fm = bookModel.frontMatter || {};
    var isbn = fm.isbn;
    var identifier = isbn ? 'urn:isbn:' + isbn : 'urn:uuid:' + generateUUID();

    var opf = '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">\n' +
      '  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">\n' +
      '    <dc:identifier id="bookid">' + escXml(identifier) + '</dc:identifier>\n' +
      '    <dc:title>' + escXml(bookModel.title || 'Untitled') + '</dc:title>\n' +
      '    <dc:language>en</dc:language>\n';

    if (bookModel.author) {
      opf += '    <dc:creator>' + escXml(bookModel.author) + '</dc:creator>\n';
    }
    if (fm.publisher) {
      opf += '    <dc:publisher>' + escXml(fm.publisher) + '</dc:publisher>\n';
    }

    opf += '    <meta property="dcterms:modified">' + new Date().toISOString().replace(/\.\d+Z/, 'Z') + '</meta>\n' +
      '  </metadata>\n' +
      '  <manifest>\n';

    for (var m = 0; m < manifestItems.length; m++) {
      var item = manifestItems[m];
      opf += '    <item id="' + item.id + '" href="' + item.href + '" media-type="' + item.type + '"';
      if (item.properties) opf += ' properties="' + item.properties + '"';
      opf += '/>\n';
    }

    opf += '  </manifest>\n  <spine toc="ncx">\n';

    for (var s = 0; s < spineItems.length; s++) {
      opf += '    <itemref idref="' + spineItems[s] + '"/>\n';
    }

    opf += '  </spine>\n</package>';
    return opf;
  }

  function buildTocNCX(bookModel, navItems) {
    var ncx = '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">\n' +
      '<head><meta name="dtb:uid" content="' + escXml(bookModel.title || 'book') + '"/></head>\n' +
      '<docTitle><text>' + escXml(bookModel.title || 'Untitled') + '</text></docTitle>\n' +
      '<navMap>\n';

    for (var i = 0; i < navItems.length; i++) {
      ncx += '  <navPoint id="nav-' + (i + 1) + '" playOrder="' + (i + 1) + '">\n' +
        '    <navLabel><text>' + escXml(navItems[i].title) + '</text></navLabel>\n' +
        '    <content src="' + navItems[i].href + '"/>\n' +
        '  </navPoint>\n';
    }

    ncx += '</navMap>\n</ncx>';
    return ncx;
  }

  // ── Visual Storybook (PDF) ──────────────────────────────

  function generateVisualBook(bookModel, bookConfig, progressCb, doneCb) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      doneCb(new Error('jsPDF library not loaded'), null);
      return;
    }

    var config = bookConfig || {};
    var pageW = config.pageSize ? config.pageSize.w : 254.0;   // default 10x8 landscape
    var pageH = config.pageSize ? config.pageSize.h : 203.2;
    var typo = config.typography || { bodyFont: 'Helvetica', bodySize: 14, lineHeight: 1.5 };
    var showOverlay = config.textOverlay !== false;

    var doc = new window.jspdf.jsPDF({
      orientation: pageW > pageH ? 'landscape' : 'portrait',
      unit: 'mm',
      format: [pageW, pageH]
    });

    var totalSteps = bookModel.chapters.length + 1;

    try {
      // Cover page
      if (progressCb) progressCb(0, totalSteps, 'Rendering cover...');
      renderCoverPage(doc, bookModel, config, pageW, pageH);

      // Each chapter = one page with full-bleed image
      for (var i = 0; i < bookModel.chapters.length; i++) {
        if (progressCb) progressCb(i + 1, totalSteps, 'Rendering page ' + (i + 1) + '...');
        doc.addPage();

        var ch = bookModel.chapters[i];

        if (ch.imageDataUrl) {
          // Full-bleed image
          try {
            doc.addImage(ch.imageDataUrl, 'JPEG', 0, 0, pageW, pageH);
          } catch (e) { /* skip */ }
        } else {
          // Plain background
          doc.setFillColor(245, 245, 240);
          doc.rect(0, 0, pageW, pageH, 'F');
        }

        // Text overlay at bottom
        if (showOverlay && ch.paragraphs.length > 0) {
          var overlayH = Math.min(pageH * 0.3, 60);
          var overlayY = pageH - overlayH;

          // Semi-transparent background
          doc.setFillColor(0, 0, 0);
          doc.setGState(new window.jspdf.GState({ opacity: 0.6 }));
          doc.rect(0, overlayY, pageW, overlayH, 'F');
          doc.setGState(new window.jspdf.GState({ opacity: 1 }));

          // Text
          doc.setTextColor(255, 255, 255);
          doc.setFont(typo.bodyFont, 'normal');
          doc.setFontSize(typo.bodySize);

          var text = ch.paragraphs.join(' ');
          if (text.length > 300) text = text.substring(0, 297) + '...';
          var textLines = doc.splitTextToSize(text, pageW - 20);
          doc.text(textLines, 10, overlayY + 10);

          doc.setTextColor(0, 0, 0);
        }
      }

      if (progressCb) progressCb(totalSteps, totalSteps, 'Generating PDF...');
      var blob = doc.output('blob');
      doneCb(null, blob);
    } catch (e) {
      doneCb(e, null);
    }
  }

  // ── Download Helper ─────────────────────────────────────

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
  }

  // ── Utility Functions ───────────────────────────────────

  function padNum(n) {
    return n < 10 ? '00' + n : (n < 100 ? '0' + n : String(n));
  }

  function escXml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function xhtmlWrap(title, bodyHtml) {
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<!DOCTYPE html>\n' +
      '<html xmlns="http://www.w3.org/1999/xhtml">\n' +
      '<head>\n<title>' + escXml(title) + '</title>\n' +
      '<link rel="stylesheet" type="text/css" href="styles.css"/>\n' +
      '</head>\n<body>\n' + bodyHtml + '\n</body>\n</html>';
  }

  function dataUrlToBase64(dataUrl) {
    if (!dataUrl) return '';
    var idx = dataUrl.indexOf(',');
    return idx >= 0 ? dataUrl.substring(idx + 1) : dataUrl;
  }

  function generateUUID() {
    var d = Date.now();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = (d + Math.random() * 16) % 16 | 0;
      d = Math.floor(d / 16);
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }

  // ── Public API ───────────────────────────────────────────

  window.bookExportFormats = {
    generatePDF: generatePDF,
    generateEPUB: generateEPUB,
    generateVisualBook: generateVisualBook,
    downloadBlob: downloadBlob
  };

  console.log('[TellStory] book-export-formats.js loaded');
})();
