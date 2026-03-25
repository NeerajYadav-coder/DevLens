chrome.action.onClicked.addListener(async (tab) => {
  // Guard against internal browser pages
  if (tab.url && (tab.url.startsWith('chrome://') || tab.url.startsWith('edge://') || tab.url.startsWith('about:'))) {
    console.warn("DevLens cannot run on browser settings/extension pages. Please open a normal website.");
    return;
  }

  if (tab.id) {
    try {
      // 1. First, try sending the message assuming the script is already injected
      const response = await chrome.tabs.sendMessage(tab.id, { action: 'TOGGLE_SELECTION_MODE' });
      updateBadge(response?.status, tab.id);
    } catch (error) {
      // 2. If it fails, it usually means the page was opened BEFORE you installed the extension
      // We can try to programmatically inject the script so you don't even have to refresh!
      console.log("Content script missing or error, attempting injection...");
      try {
        await chrome.scripting.insertCSS({
          target: { tabId: tab.id },
          files: ['styles.css']
        });
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['content.js']
        });

        // Wait a tiny bit for the script to initialize then try again
        setTimeout(async () => {
          try {
            const response = await chrome.tabs.sendMessage(tab.id, { action: 'TOGGLE_SELECTION_MODE' });
            updateBadge(response?.status, tab.id);
          } catch (e) {
            console.error("Failed to communicate with DevLens content script:", e);
          }
        }, 150);
      } catch (injectError) {
        console.error("Could not inject script automatically. Please refresh the page.", injectError);
      }
    }
  }
});

function updateBadge(isActive, tabId) {
  if (isActive) {
    chrome.action.setBadgeText({ text: 'ON', tabId: tabId });
    chrome.action.setBadgeBackgroundColor({ color: '#4CAF50', tabId: tabId });
  } else {
    chrome.action.setBadgeText({ text: '', tabId: tabId });
  }
}

// Reset badge if tab is reloaded or navigated to a new page
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete') {
    chrome.action.setBadgeText({ text: '', tabId: tabId });
  }
});

// -------------------------------------------------------------------
// React Fiber Scraper (Runs securely bypassing content security policies)
// -------------------------------------------------------------------
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'GET_REACT_INFO') {

    // We use chrome.scripting to inject a tiny anonymous function 
    // directly into the website's "MAIN" world to scoop the React data up.
    chrome.scripting.executeScript({
      target: { tabId: sender.tab.id },
      world: 'MAIN',
      func: (targetId) => {
        // Find the element we just clicked by its temporary ID
        const node = document.querySelector(`[data-devlens-target="${targetId}"]`);
        if (!node) return { component: null, parent: null };

        let currentDom = node;
        let fiberKey = null;

        // Traverse DOM hierarchy upwards to guarantee we find the fiber 
        // even if user clicked an unmanaged child text node.
        while (currentDom && currentDom !== document) {
          fiberKey = Object.keys(currentDom).find(key => key.startsWith('__reactFiber$') || key.startsWith('__reactInternalInstance$'));
          if (fiberKey) break;
          currentDom = currentDom.parentNode;
        }

        if (!fiberKey) return { component: null, parent: null };

        let fiber = currentDom[fiberKey];
        let tree = [];
        let fileName = null;
        let lineNumber = null;

        // Traverse React Fiber nodes upward
        while (fiber) {
          let name = null;

          if (fiber._debugSource && !fileName) {
            fileName = fiber._debugSource.fileName;
            lineNumber = fiber._debugSource.lineNumber;
          }

          if (fiber.type) {
            if (typeof fiber.type === 'function') {
              name = fiber.type.displayName || fiber.type.name;
            } else if (typeof fiber.type === 'object') {
              name = fiber.type.displayName || (fiber.type.render && fiber.type.render.name) || fiber.type.name;
            }
          } else if (fiber.elementType) {
            name = fiber.elementType.displayName || fiber.elementType.name;
          }

          // Accept the name if it's not a generic HTML DOM string
          if (name && typeof fiber.type !== 'string' && typeof fiber.elementType !== 'string') {
            if (tree.length === 0 || tree[tree.length - 1] !== name) {
              tree.push(name);
            }
          }
          fiber = fiber.return;
        }

        tree.reverse(); // from root to clicked component
        let componentName = tree.length > 0 ? tree[tree.length - 1] : null;

        return { component: componentName, tree, fileName, lineNumber };
      },
      args: [request.targetId]
    }).then((results) => {
      // Send the React info back to the Isolated world where our overlay lives
      if (results && results[0] && results[0].result) {
        sendResponse(results[0].result);
      } else {
        sendResponse({ component: null, parent: null });
      }
    }).catch(err => {
      console.warn("DevLens React Extractor blocked or failed:", err);
      sendResponse({ component: null, parent: null });
    });

    return true; // Signal that sendResponse will be asynchronous!
  }
});
