if (typeof window.devLensInitialized === 'undefined') {
  window.devLensInitialized = true;

  // ----------------------------------------------------
  // ISOLATED WORLD UI LOGIC
  // ----------------------------------------------------
  let isActive = false;
  let hoveredElement = null;
  let overlayContainer = null;

  // Listen for messages from background script
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'TOGGLE_SELECTION_MODE') {
      isActive = !isActive;
      sendResponse({ status: isActive });

      if (isActive) enableSelectionMode();
      else disableSelectionMode();
    }
  });

  function enableSelectionMode() {
    document.addEventListener('mouseover', handleMouseOver);
    document.addEventListener('mouseout', handleMouseOut);
    document.addEventListener('click', handleClick, { capture: true });
  }

  function disableSelectionMode() {
    document.removeEventListener('mouseover', handleMouseOver);
    document.removeEventListener('mouseout', handleMouseOut);
    document.removeEventListener('click', handleClick, { capture: true });

    if (hoveredElement) {
      hoveredElement.classList.remove('devlens-highlight');
      hoveredElement = null;
    }

    if (overlayContainer) {
      overlayContainer.remove();
      overlayContainer = null;
    }
  }

  function handleMouseOver(e) {
    if (!isActive) return;
    if (overlayContainer && overlayContainer.contains(e.target)) return;
    hoveredElement = e.target;
    hoveredElement.classList.add('devlens-highlight');
    e.stopPropagation();
  }

  function handleMouseOut(e) {
    if (!isActive) return;
    if (hoveredElement) hoveredElement.classList.remove('devlens-highlight');
  }

  function handleClick(e) {
    if (!isActive) return;
    if (overlayContainer && overlayContainer.contains(e.target)) return;

    e.preventDefault();
    e.stopPropagation();

    if (hoveredElement) hoveredElement.classList.remove('devlens-highlight');
    showOverlay(e.target);
  }

  function showOverlay(el) {
    if (overlayContainer) {
      overlayContainer.remove();
    }

    // 1. Capture basic DOM information
    const tagName = el.tagName.toLowerCase();
    const classes = Array.from(el.classList).filter(c => c !== 'devlens-highlight').join(', ') || 'None';
    const id = el.id || 'None';
    const rawText = el.innerText || el.textContent || '';
    const text = rawText.trim().substring(0, 100);
    const path = getDomPath(el);

    // 2. Prepare Loading UI for React Info
    const copyIcon = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>`;

    function createItemHtml(label, displayValue, copyValue = displayValue) {
      if ((displayValue === 'None' || displayValue === '') && (copyValue === 'None' || copyValue === '')) {
        return `<div class="item"><strong>${label}</strong> <div class="value-row"><span>${escapeHtml(displayValue || 'None')}</span></div></div>`;
      }
      return `<div class="item"><strong>${label}</strong> <div class="value-row"><span>${escapeHtml(displayValue)}</span><button class="copy-btn" data-copy="${escapeHtml(copyValue)}" title="Copy ${label}">${copyIcon}</button></div></div>`;
    }

    // 3. Render Overlay immediately
    overlayContainer = document.createElement('div');
    overlayContainer.id = 'devlens-overlay-container';
    overlayContainer.style.cssText = `
      position: fixed;
      bottom: 20px;
      right: 20px;
      z-index: 2147483647; /* Maximum z-index */
      pointer-events: auto;
    `;

    const shadow = overlayContainer.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = `
      :host {
        all: initial;
      }
      .overlay {
        width: 360px;
        background-color: #1e1e1e;
        color: #eeeeee;
        border-radius: 8px;
        box-shadow: 0 8px 24px rgba(0,0,0,0.6);
        font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
        font-size: 13px;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        border: 1px solid #333;
      }
      .header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        background-color: #252526;
        padding: 12px 16px;
        border-bottom: 1px solid #3c3c3c;
      }
      .header strong {
        color: #fff;
        font-weight: 600;
        font-size: 14px;
      }
      .close-btn {
        background: none;
        border: none;
        color: #999;
        font-size: 14px;
        cursor: pointer;
        padding: 4px;
        line-height: 1;
        border-radius: 4px;
      }
      .close-btn:hover {
        color: #fff;
        background-color: #333;
      }
      .content {
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 12px;
        max-height: 500px;
        overflow-y: auto;
      }
      .section-title {
        color: #61dafb;
        font-size: 11px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        font-weight: 600;
        margin-top: 10px;
        margin-bottom: -4px;
        border-bottom: 1px solid #3c3c3c;
        padding-bottom: 4px;
      }
      .content > .section-title:first-child {
        margin-top: 0;
      }
      .item {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .item.react-item strong {
        color: #61dafb; /* React Blue */
      }
      .item strong {
        color: #4da6ff;
        font-size: 11px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        font-weight: 600;
      }
      .item span {
        word-break: break-word;
        background: #252526;
        padding: 8px 10px;
        border-radius: 4px;
        border: 1px solid #3c3c3c;
        color: #d4d4d4;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
        font-size: 12px;
      }
      .item span.dim {
        color: #888;
        font-style: italic;
      }
      .value-row {
        display: flex;
        align-items: stretch;
        gap: 6px;
      }
      .value-row span {
        flex-grow: 1;
      }
      .copy-btn {
        background: #252526;
        border: 1px solid #3c3c3c;
        color: #999;
        cursor: pointer;
        padding: 0 8px;
        border-radius: 4px;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all 0.2s;
      }
      .copy-btn:hover {
        color: #fff;
        background-color: #333;
        border-color: #555;
      }
      .copy-btn.copied {
        color: #4CAF50;
        border-color: #4CAF50;
      }
      .tree-view {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 12px;
        background: #252526;
        padding: 8px 10px;
        border-radius: 4px;
        border: 1px solid #3c3c3c;
        color: #d4d4d4;
        white-space: pre;
        overflow-x: auto;
      }
      .file-match {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-top: 6px;
        padding: 6px;
        background: #2a2d2e;
        border: 1px solid #3c3c3c;
        border-radius: 4px;
      }
      .file-match:hover {
        background: #333638;
      }
      .open-btn {
        background: #4da6ff;
        color: #1e1e1e;
        border: none;
        padding: 4px 8px;
        border-radius: 4px;
        font-size: 11px;
        cursor: pointer;
        font-weight: 700;
        text-transform: uppercase;
        transition: background 0.2s;
      }
      .open-btn:hover {
        background: #66b5ff;
      }
      .file-path {
        font-family: ui-monospace, SFMono-Regular, monospace;
        font-size: 11px;
        color: #d4d4d4;
        word-break: break-all;
      }
      .loading-text {
        color: #888;
        font-style: italic;
        font-size: 12px;
      }
      .watermark {
        text-align: center;
        font-size: 11px;
        color: #666;
        margin-top: 12px;
        padding-top: 10px;
        border-top: 1px solid #3c3c3c;
        font-weight: 600;
        letter-spacing: 0.5px;
      }
      /* Custom scrollbar for better blend */
      ::-webkit-scrollbar {
        width: 8px;
        height: 8px;
      }
      ::-webkit-scrollbar-track {
        background: transparent;
      }
      ::-webkit-scrollbar-thumb {
        background: #555;
        border-radius: 4px;
      }
      ::-webkit-scrollbar-thumb:hover {
        background: #777;
      }
    `;

    const textDisplay = text ? (text + (rawText.length > 100 ? '...' : '')) : 'None';

    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.innerHTML = `
      <div class="header">
        <strong>DevLens Info</strong>
        <button class="close-btn" id="close-btn" title="Close">✖</button>
      </div>
      <div class="content">
        <div class="section-title">Component Info</div>
        <div class="item react-item"><strong>React Component</strong> 
          <div class="value-row"><span id="devlens-react-comp" class="dim">Detecting...</span><button class="copy-btn" id="copy-react-comp" title="Copy Component Name">${copyIcon}</button></div>
        </div>
        <div class="item react-item" id="devlens-react-parent-container" style="display:none;"><strong>Parent Component</strong> 
          <div class="value-row"><span id="devlens-react-parent"></span><button class="copy-btn" id="copy-react-parent" title="Copy Parent Name">${copyIcon}</button></div>
        </div>
        
        <div id="devlens-tree-section" style="display:none;">
          <div class="section-title">Component Tree</div>
          <div class="tree-view" id="devlens-react-tree"></div>
        </div>

        <div id="devlens-files-section" style="display:none;">
          <div class="section-title">File Matches</div>
          <div id="devlens-file-list"><span class="loading-text">Searching...</span></div>
        </div>

        <div class="section-title">DOM Elements</div>
        ${createItemHtml('Tag Name', tagName)}
        ${createItemHtml('ID', id)}
        ${createItemHtml('Classes', classes)}
        ${createItemHtml('Inner Text', textDisplay, rawText || 'None')}
        ${createItemHtml('DOM Path', path)}
        
        <div class="watermark">CreatedBYNJ5.0</div>
      </div>
    `;

    shadow.appendChild(style);
    shadow.appendChild(overlay);
    document.body.appendChild(overlayContainer);

    shadow.getElementById('close-btn').addEventListener('click', () => {
      overlayContainer.remove();
      overlayContainer = null;
    });

    const copyButtons = shadow.querySelectorAll('.copy-btn');
    copyButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();

        let textToCopy = btn.getAttribute('data-copy');

        if (btn.id === 'copy-react-comp') {
          const textSpan = shadow.getElementById('devlens-react-comp');
          textToCopy = textSpan ? textSpan.textContent : '';
          if (textToCopy === 'Detecting...' || textToCopy === 'Not detected') textToCopy = '';
        } else if (btn.id === 'copy-react-parent') {
          const textSpan = shadow.getElementById('devlens-react-parent');
          textToCopy = textSpan ? textSpan.textContent : '';
          if (textToCopy === 'None') textToCopy = '';
        }

        if (textToCopy) {
          navigator.clipboard.writeText(textToCopy).then(() => {
            const originalHtml = btn.innerHTML;
            btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
            btn.classList.add('copied');
            setTimeout(() => {
              btn.innerHTML = originalHtml;
              btn.classList.remove('copied');
            }, 1500);
          }).catch(err => {
            console.error('Failed to copy text: ', err);
          });
        }
      });
    });

    // 4. Safely request React Info via background script to bypass Content Security Policy (CSP)
    const tempTargetId = 'devlens-target-' + Date.now();
    el.setAttribute('data-devlens-target', tempTargetId);

    chrome.runtime.sendMessage({ action: 'GET_REACT_INFO', targetId: tempTargetId }, (response) => {
      // Clean up the target identifier safely
      el.removeAttribute('data-devlens-target');

      // Safety check in case the user quickly closed the overlay before response arrived
      if (!overlayContainer) return;

      const shadowRoot = overlayContainer.shadowRoot;
      const compEl = shadowRoot.getElementById('devlens-react-comp');
      const parentContainer = shadowRoot.getElementById('devlens-react-parent-container');
      const parentEl = shadowRoot.getElementById('devlens-react-parent');
      const treeSection = shadowRoot.getElementById('devlens-tree-section');
      const treeEl = shadowRoot.getElementById('devlens-react-tree');
      const filesSection = shadowRoot.getElementById('devlens-files-section');
      const fileListEl = shadowRoot.getElementById('devlens-file-list');

      if (response && response.component) {
        compEl.textContent = response.component;
        compEl.className = ''; // Remove "dim" styling

        const tree = response.tree || [];
        if (tree.length > 1) {
          parentEl.textContent = tree[tree.length - 2];
          parentContainer.style.display = 'flex';
          shadowRoot.getElementById('copy-react-parent').setAttribute('data-copy', tree[tree.length - 2]);
        }

        // Render Component Tree
        if (tree.length > 0) {
          let treeContent = '';
          tree.forEach((node, index) => {
             if (index === 0) treeContent += node + '\n';
             else {
               treeContent += '  '.repeat(index - 1) + '└── ' + node + '\n';
             }
          });
          treeEl.textContent = treeContent.trimEnd();
          treeSection.style.display = 'block';
        }

        filesSection.style.display = 'block';

        // Fetch file matches from local Node.js server
        fetch('http://localhost:3001/open-component', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            componentName: response.component
          })
        })
          .then(res => res.json())
          .then(data => {
            if (data.success && data.matches && data.matches.length > 0) {
              fileListEl.innerHTML = ''; // clear loading
              data.matches.forEach(match => {
                const row = document.createElement('div');
                row.className = 'file-match';
                
                const btn = document.createElement('button');
                btn.className = 'open-btn';
                btn.textContent = 'Open';
                btn.title = `Open ${match.filePath} at line ${match.line}`;
                btn.onclick = () => {
                  fetch('http://localhost:3001/open-file', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ filePath: match.filePath, line: match.line })
                  });
                  // Visual feedback for clicking
                  const originalText = btn.textContent;
                  btn.textContent = 'Opened ✓';
                  btn.style.background = '#4CAF50';
                  setTimeout(() => {
                    btn.textContent = originalText;
                    btn.style.background = '';
                  }, 1500);
                };

                const pathSpan = document.createElement('span');
                pathSpan.className = 'file-path';
                
                // Format path to be relative (like src/components/...) for UI if possible
                let displayPath = match.filePath;
                const srcIndex = displayPath.indexOf('/src/');
                if (srcIndex !== -1) {
                  displayPath = displayPath.substring(srcIndex + 1);
                }
                
                pathSpan.textContent = `${displayPath} (line ${match.line})`;

                row.appendChild(btn);
                row.appendChild(pathSpan);
                fileListEl.appendChild(row);
              });
            } else {
              fileListEl.innerHTML = '<span class="loading-text" style="color:#FF5252">No matches found.</span>';
            }
          })
          .catch(err => {
             fileListEl.innerHTML = '<span class="loading-text" style="color:#FF5252">Server offline ✗</span>';
          });

      } else {
        compEl.textContent = 'Not detected';
        shadowRoot.getElementById('copy-react-comp').setAttribute('data-copy', 'Not detected');
      }
    });
  }

  function getDomPath(el) {
    if (!el || el.nodeType !== 1) return '';
    let path = [];
    while (el && el.nodeType === 1) {
      let selector = el.nodeName.toLowerCase();
      if (el.id) {
        selector += '#' + el.id;
        path.unshift(selector);
        break;
      } else {
        let sib = el, nth = 1;
        while (sib = sib.previousElementSibling) {
          if (sib.nodeName.toLowerCase() === selector) nth++;
        }
        if (nth != 1) selector += ":nth-of-type(" + nth + ")";
      }
      path.unshift(selector);
      el = el.parentNode;
    }
    return path.join(' > ');
  }

  function escapeHtml(unsafe) {
    return String(unsafe)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }
}
