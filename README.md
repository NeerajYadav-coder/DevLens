# DevLens

DevLens is a powerful developer tool in the form of a Chrome Extension and an accompanying local Node.js server. It allows developers to seamlessly bridge the gap between their browsing context and their source code by identifying both raw DOM information and React component details just by clicking on elements on a webpage.

![DevLens Demo](https://img.shields.io/badge/Status-Active-brightgreen)
![Version](https://img.shields.io/badge/Version-1.0-blue)

Created by **NJ5.0**

## 🌟 Features

*   **DOM Element Inspector:** Hover over and click elements to see detailed DOM properties including Tag Name, ID, Classes, Inner Text, and exact DOM Path.
*   **React Component Detector:** Automatically scrapes the React Fiber tree (bypassing restrictive Content Security Policies by running in the MAIN world) to find exactly which React component rendered the clicked element.
*   **Component Hierarchy Tree:** Displays the full lineage of React parent components from root to the clicked node.
*   **One-Click Copy:** Easily copy component names, parent names, IDs, text, and paths to your clipboard.
*   **Native Code Editor Integration (VS Code):** Paired with its local Node.js server, DevLens recursively searches your local repository (`src/` folder) for the exact file and line number declaring the detected component. You can open the file natively in VS Code directly from your browser!

## 📦 Project Structure

*   **Chrome Extension:**
    *   `manifest.json`: Configuration for the Chrome extension (Manifest V3).
    *   `background.js`: Service worker managing extension state, injecting scripts, and running the MAIN world function to interact with React Fiber.
    *   `content.js`: Injects the isolated UI overlay into the current page to display gathered DOM/React information and communicate with the local server.
    *   `styles.css`: CSS styling for the extension's injected overlay.
*   **Local Backend:**
    *   `server/server.js`: An Express Node.js server that handles recursive local file searches and command-execution to open source code in VS Code.

## 🚀 Installation & Setup

### 1. Install the Chrome Extension

1. Open Google Chrome.
2. Navigate to `chrome://extensions/`.
3. Enable **Developer mode** in the top right corner.
4. Click **Load unpacked**.
5. Select the folder containing the DevLens repository.

### 2. Start the Local Server

For the "Open in Editor" and recursive file-search functionality to work, you need to run the local server inside your target React project.

1. Open your terminal.
2. Navigate to the `server/` directory of DevLens (or copy `server.js` into your target project).
3. If dependencies aren't installed, make sure to install `express` and `cors`:
   ```bash
   npm install express cors
   ```
4. Run the server from the root of your target React workspace (it expects a `src/` directory to exist):
   ```bash
   node /path/to/DevLens/server/server.js
   ```
5. The server will start on `http://localhost:3001`.

## 💻 How to Use

1. Start your local React application.
2. Ensure the DevLens Node.js server is running (`node server.js`) within the root directory of your React project.
3. Click the **DevLens icon** in your Chrome extension toolbar to toggle the tool (The badge will show `ON`, highlighted green).
4. Hover over any element on the page (it will be highlighted).
5. **Click** the element to freeze it and open the sleek DevLens Inspector overlay in the bottom right.
6. Observe the detailed DOM and React information.
7. Under **File Matches**, click **Open** to immediately launch the detected React component file inside VS Code right at the matching line number!
8. Click the `✖` button on the overlay or click the extension icon again to turn it OFF.

## 🛠️ Requirements & Compatibility

*   Google Chrome or Chromium-based browsers.
*   Node.js installed on your machine (for the backend server).
*   Your project code must follow standard structures (specifically housing React component files in a `src/` directory with standard extensions `.js`, `.jsx`, `.ts`, `.tsx`).
*   Configured to open via absolute paths using `Antigravity` or you can configure `server.js` to run `code --goto <file>:<line>` instead.

---

<p align="center">
  <b>CreatedBYNJ5.0 • DevLens</b>
</p>
