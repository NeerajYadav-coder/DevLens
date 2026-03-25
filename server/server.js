const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = 3001;

// Recursive file search looking only inside /src matching standard React extensions
function findComponentFiles(dir, componentName, matches = []) {
    try {
        const list = fs.readdirSync(dir);
        for (const file of list) {
            const fullPath = path.join(dir, file);
            const stat = fs.statSync(fullPath);

            if (stat && stat.isDirectory()) {
                if (file === 'node_modules' || file === 'dist' || file === '.git') continue;
                findComponentFiles(fullPath, componentName, matches);
            } else {
                const ext = path.extname(file);
                const baseName = path.basename(file, ext);

                if (['.js', '.jsx', '.ts', '.tsx'].includes(ext) && baseName.includes(componentName)) {
                    matches.push(fullPath);
                }
            }
        }
    } catch (err) {
        console.error(`Error reading directory: ${dir}`, err);
    }
    return matches;
}

function findLineNumber(filePath, componentName) {
    try {
        const content = fs.readFileSync(filePath, 'utf-8');
        const lines = content.split('\n');

        // Patterns to match definition
        const patterns = [
            `function ${componentName}`,
            `const ${componentName} =`,
            `const ${componentName}=`,
            `export function ${componentName}`,
            `export const ${componentName}`
        ];

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (patterns.some(pattern => line.includes(pattern))) {
                return i + 1; // 1-indexed
            }
        }
    } catch (err) {
        console.error(`Error reading file for line number: ${filePath}`, err);
    }
    return 1;
}

app.post('/open-component', (req, res) => {
    const { componentName } = req.body;

    if (!componentName) {
        return res.status(400).json({ success: false, error: 'componentName is required' });
    }

    const srcDir = path.join(process.cwd(), 'src');

    if (!fs.existsSync(srcDir)) {
        return res.status(404).json({
            success: false,
            error: 'src directory not found. Make sure you run this script from the root of your React project.'
        });
    }

    console.log(`\n🔍 Searching for matches of <${componentName} /> in ${srcDir}...`);
    const filePaths = findComponentFiles(srcDir, componentName);

    const matches = filePaths.map(filePath => {
        const line = findLineNumber(filePath, componentName);
        return { filePath, line };
    });

    if (matches.length > 0) {
        console.log(`✅ Found ${matches.length} matches!`);
        res.json({ success: true, matches });
    } else {
        console.log(`❌ File for component <${componentName} /> not found.`);
        res.json({ success: true, matches: [] }); // return empty matches array if none found
    }
});

app.post('/open-file', (req, res) => {
    const { filePath, line } = req.body;

    if (!filePath) {
        return res.status(400).json({ success: false, error: 'filePath is required' });
    }

    const command = `/home/neeraj/Downloads/Antigravity/bin/antigravity -g "${filePath}:${line || 1}"`;
    console.log(`✅ Opening file: ${command}`);

    exec(command, (error) => {
        if (error) {
            console.error(`❌ Failed to open file: ${error.message}`);
            return res.status(500).json({ success: false, error: 'Failed to open file' });
        }
        res.json({ success: true });
    });
});

app.listen(PORT, () => {
    console.log(`🚀 DevLens Component Server running at http://localhost:${PORT}`);
    console.log(`Waiting for DevLens UI clicks to open components in VS Code...`);
});
