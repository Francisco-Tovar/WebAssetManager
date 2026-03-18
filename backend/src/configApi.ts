import { Application, Request, Response } from 'express';
import { Scanner } from './scanner';
import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';

const CONFIG_FILE = path.join(__dirname, '../../.config.json');

export function loadConfig() {
    if (fs.existsSync(CONFIG_FILE)) {
        try {
            return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
        } catch (e) {
            console.error('Failed to parse config file', e);
        }
    }
    return { libraryPath: path.join(__dirname, '../../library') };
}

export function saveConfig(config: any) {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
}

export function setupConfigRoutes(app: Application, scanner: Scanner) {
    app.get('/api/config', (req: Request, res: Response) => {
        res.json({ libraryPath: scanner.getRootPath() });
    });

    app.post('/api/config', async (req: Request, res: Response) => {
        const { libraryPath } = req.body;
        if (!libraryPath) return res.status(400).send('libraryPath is required');

        if (!fs.existsSync(libraryPath)) {
            return res.status(400).send('Directory does not exist');
        }

        try {
            await scanner.setRootPath(libraryPath);
            const currentConfig = loadConfig();
            currentConfig.libraryPath = libraryPath;
            saveConfig(currentConfig);
            
            res.json({ libraryPath });
        } catch (e) {
            console.error(e);
            res.status(500).send('Failed to update library path');
        }
    });

    app.get('/api/config/browse', (req: Request, res: Response) => {
        // Write a temporary .ps1 file and execute it to avoid all escaping issues
        const os = require('os');
        const scriptPath = path.join(os.tmpdir(), 'wam_browse_dialog.ps1');
        const psScript = [
            'Add-Type -AssemblyName System.Windows.Forms',
            '$form = New-Object System.Windows.Forms.Form',
            '$form.TopMost = $true',
            '$browser = New-Object System.Windows.Forms.FolderBrowserDialog',
            '$browser.Description = "Select your Library Root Folder"',
            '$browser.ShowNewFolderButton = $true',
            '$result = $browser.ShowDialog($form)',
            'if ($result -eq [System.Windows.Forms.DialogResult]::OK) {',
            '    Write-Output $browser.SelectedPath',
            '}',
            '$form.Dispose()',
        ].join('\r\n');

        fs.writeFileSync(scriptPath, psScript, 'utf-8');

        exec(`powershell -ExecutionPolicy Bypass -File "${scriptPath}"`, (error, stdout, stderr) => {
            // Clean up the temp script
            try { fs.unlinkSync(scriptPath); } catch (_) {}

            if (error) {
                console.error("Folder browser failed:", error, stderr);
                return res.status(500).send("Failed to open folder browser");
            }
            const selectedPath = stdout.trim();
            if (selectedPath) {
                res.json({ selectedPath });
            } else {
                res.status(204).send(); // Cancelled
            }
        });
    });
}
