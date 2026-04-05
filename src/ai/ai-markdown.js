/* ============================================================
   TellStory AI — Lightweight Markdown-to-HTML Renderer
   Hand-rolled ES5, no dependencies. XSS-safe: escapes HTML
   entities BEFORE markdown conversion.
   ============================================================ */
(function () {
  'use strict';

  // ── HTML entity escaping (runs FIRST, before any markdown) ──

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ── Ink syntax highlighting ───────────────────────────────
  // Colorizes Ink language tokens in already-escaped code.
  // Note: HTML is already escaped, so -> appears as -&gt;

  function highlightInk(code) {
    var lines = code.split('\n');
    var result = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      // Full-line comment (// ...)
      if (/^\s*\/\//.test(line)) {
        result.push('<span class="ink-comment">' + line + '</span>');
        continue;
      }
      // Knot headers (=== name ===)
      line = line.replace(/(===\s*\w+\s*===)/g, '<span class="ink-knot">$1</span>');
      // Stitch headers (= name)
      line = line.replace(/^(=\s+\w+)/g, '<span class="ink-stitch">$1</span>');
      // Tags (# TYPE:, # CHARACTER:, # DISPLAY_NAME:, etc.)
      line = line.replace(/(#\s*(?:TYPE|CHARACTER|DISPLAY_NAME|AUTHOR|TITLE|THEME|DAY|MOOD|GROUP|MEDIA)[^<\n]*)/gi,
        '<span class="ink-tag">$1</span>');
      // VAR / CONST / temp declarations
      line = line.replace(/^(\s*(?:VAR|CONST|temp)\s+.*)$/g, '<span class="ink-logic">$1</span>');
      // Logic lines: ~ var = value
      line = line.replace(/^(\s*~\s+.*)$/g, '<span class="ink-logic">$1</span>');
      // Choices: * and + markers
      line = line.replace(/^(\s*[*+]+)(\s)/g, '<span class="ink-choice">$1</span>$2');
      // Diverts: -&gt; target (escaped ->)
      line = line.replace(/(-&gt;\s*\w+)/g, '<span class="ink-divert">$1</span>');
      // Conditional braces { ... }
      line = line.replace(/(\{[^}]*\})/g, '<span class="ink-condition">$1</span>');
      result.push(line);
    }
    return result.join('\n');
  }

  // ── Fenced code block extraction ──────────────────────────
  // Pull out ```...``` blocks before inline processing to protect them.

  var CODE_BLOCKS = [];

  function extractCodeBlocks(text) {
    CODE_BLOCKS = [];
    return text.replace(/```(\w*)\n([\s\S]*?)```/g, function (match, lang, code) {
      var idx = CODE_BLOCKS.length;
      if (lang === 'ink') {
        CODE_BLOCKS.push('<pre><code class="ink-code">' + highlightInk(code) + '</code></pre>');
      } else {
        CODE_BLOCKS.push('<pre><code>' + code + '</code></pre>');
      }
      return '\x00CODEBLOCK' + idx + '\x00';
    });
  }

  function restoreCodeBlocks(html) {
    return html.replace(/\x00CODEBLOCK(\d+)\x00/g, function (m, idx) {
      return CODE_BLOCKS[parseInt(idx, 10)] || '';
    });
  }

  // ── Inline code extraction ────────────────────────────────
  // Pull out `...` spans before other inline processing.

  var INLINE_CODES = [];

  function extractInlineCode(text) {
    INLINE_CODES = [];
    return text.replace(/`([^`\n]+)`/g, function (match, code) {
      var idx = INLINE_CODES.length;
      INLINE_CODES.push('<code>' + code + '</code>');
      return '\x00INLINECODE' + idx + '\x00';
    });
  }

  function restoreInlineCode(html) {
    return html.replace(/\x00INLINECODE(\d+)\x00/g, function (m, idx) {
      return INLINE_CODES[parseInt(idx, 10)] || '';
    });
  }

  // ── Block-level processing ────────────────────────────────

  function processBlocks(text) {
    var lines = text.split('\n');
    var html = '';
    var inList = false;
    var listType = '';
    var inParagraph = false;

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];

      // Code block placeholder — pass through
      if (line.indexOf('\x00CODEBLOCK') !== -1) {
        if (inParagraph) { html += '</p>'; inParagraph = false; }
        if (inList) { html += '</' + listType + '>'; inList = false; }
        html += line + '\n';
        continue;
      }

      // Headers
      var headerMatch = line.match(/^(#{1,3})\s+(.+)$/);
      if (headerMatch) {
        if (inParagraph) { html += '</p>'; inParagraph = false; }
        if (inList) { html += '</' + listType + '>'; inList = false; }
        var level = headerMatch[1].length;
        html += '<h' + level + '>' + processInline(headerMatch[2]) + '</h' + level + '>\n';
        continue;
      }

      // Horizontal rule
      if (/^(\*{3,}|-{3,}|_{3,})\s*$/.test(line)) {
        if (inParagraph) { html += '</p>'; inParagraph = false; }
        if (inList) { html += '</' + listType + '>'; inList = false; }
        html += '<hr>\n';
        continue;
      }

      // Unordered list item
      var ulMatch = line.match(/^[\s]*[-*+]\s+(.+)$/);
      if (ulMatch) {
        if (inParagraph) { html += '</p>'; inParagraph = false; }
        if (inList && listType !== 'ul') { html += '</' + listType + '>'; inList = false; }
        if (!inList) { html += '<ul>'; inList = true; listType = 'ul'; }
        html += '<li>' + processInline(ulMatch[1]) + '</li>\n';
        continue;
      }

      // Ordered list item
      var olMatch = line.match(/^[\s]*\d+\.\s+(.+)$/);
      if (olMatch) {
        if (inParagraph) { html += '</p>'; inParagraph = false; }
        if (inList && listType !== 'ol') { html += '</' + listType + '>'; inList = false; }
        if (!inList) { html += '<ol>'; inList = true; listType = 'ol'; }
        html += '<li>' + processInline(olMatch[1]) + '</li>\n';
        continue;
      }

      // Close list if we're out of list items
      if (inList) {
        html += '</' + listType + '>';
        inList = false;
      }

      // Blank line
      if (line.trim() === '') {
        if (inParagraph) { html += '</p>\n'; inParagraph = false; }
        continue;
      }

      // Regular text — wrap in paragraph
      if (!inParagraph) {
        html += '<p>';
        inParagraph = true;
      } else {
        html += '<br>';
      }
      html += processInline(line) + '\n';
    }

    // Close any open tags
    if (inParagraph) html += '</p>';
    if (inList) html += '</' + listType + '>';

    return html;
  }

  // ── Inline processing ─────────────────────────────────────

  function processInline(text) {
    // Bold + italic
    text = text.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
    text = text.replace(/___(.+?)___/g, '<strong><em>$1</em></strong>');
    // Bold
    text = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/__(.+?)__/g, '<strong>$1</strong>');
    // Italic
    text = text.replace(/\*(.+?)\*/g, '<em>$1</em>');
    text = text.replace(/_(.+?)_/g, '<em>$1</em>');
    // Strikethrough
    text = text.replace(/~~(.+?)~~/g, '<del>$1</del>');
    // Restore inline code placeholders
    text = restoreInlineCode(text);
    return text;
  }

  // ── Public API ────────────────────────────────────────────

  /**
   * Render markdown text to safe HTML.
   * HTML is escaped first, then markdown syntax is converted.
   */
  function render(text) {
    if (!text) return '';
    // 1. Escape all HTML entities
    text = escapeHtml(text);
    // 2. Extract fenced code blocks (protected from further processing)
    text = extractCodeBlocks(text);
    // 3. Extract inline code
    text = extractInlineCode(text);
    // 4. Process block-level elements (headers, lists, paragraphs)
    var html = processBlocks(text);
    // 5. Restore code blocks
    html = restoreCodeBlocks(html);
    return html;
  }

  /**
   * Render inline markdown only (no block elements).
   * Useful for single-line content.
   */
  function renderInline(text) {
    if (!text) return '';
    text = escapeHtml(text);
    text = extractInlineCode(text);
    text = processInline(text);
    return text;
  }

  window.aiMarkdown = {
    render: render,
    renderInline: renderInline,
    highlightInk: highlightInk
  };

  console.log('[TellStory] ai-markdown.js loaded');
})();
