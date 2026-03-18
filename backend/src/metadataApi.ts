import { Application, Request, Response } from 'express';
import { Scanner } from './scanner';
import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';

export function setupMetadataRoutes(app: Application, scanner: Scanner) {
    app.post('/api/containers/:id/metadata', async (req: Request, res: Response) => {
        const containerId = req.params.id;
        const updates = req.body;
        
        const containers = scanner.getContainers();
        const container = containers.find(c => c.id === containerId);
        
        if (!container) return res.status(404).send('Container not found');

        const metaPath = container.isZip 
            ? `${container.path}.metadata.json` 
            : path.join(container.path, '.metadata.json');

        try {
            let diskMeta;
            if (fs.existsSync(metaPath)) {
                diskMeta = JSON.parse(await fs.promises.readFile(metaPath, 'utf-8'));
            } else {
                diskMeta = container.metadata;
            }
            
            const newMeta = { ...diskMeta, ...updates, LastScannedDate: new Date().toISOString() };
            await fs.promises.writeFile(metaPath, JSON.stringify(newMeta, null, 2));
            
            // Re-emit update to all clients
            container.metadata = newMeta;
            scanner.emit('container-updated', container);
            
            res.json(newMeta);
        } catch (e) {
            console.error(e);
            res.status(500).send('Failed to update metadata');
        }
    });

    app.post('/api/containers/:id/rename', async (req: Request, res: Response) => {
        const containerId = req.params.id;
        const { newName } = req.body;
        
        if (!newName || typeof newName !== 'string') {
            return res.status(400).send('Invalid new name');
        }

        const containers = scanner.getContainers();
        const container = containers.find(c => c.id === containerId);
        
        if (!container) return res.status(404).send('Container not found');

        const oldPath = container.path;
        const dir = path.dirname(oldPath);
        const newPath = path.join(dir, newName);

        try {
            // If it's a zip, rename its sidecar first
            if (container.isZip) {
                const oldMetaPath = `${oldPath}.metadata.json`;
                const newMetaPath = `${newPath}.metadata.json`;
                if (fs.existsSync(oldMetaPath)) {
                    await fs.promises.rename(oldMetaPath, newMetaPath);
                }
            }
            // Rename the actual folder or zip
            await fs.promises.rename(oldPath, newPath);
            
            // Note: Chokidar in Scanner will naturally pick this up as an unlink/add combo.
            res.json({ success: true, newPath });
        } catch (e) {
            console.error('Rename failed:', e);
            res.status(500).send('Failed to rename container');
        }
    });

    app.post('/api/containers/:id/explore', (req: Request, res: Response) => {
        const containerId = req.params.id;
        const containers = scanner.getContainers();
        const container = containers.find(c => c.id === containerId);
        
        if (!container) return res.status(404).send('Container not found');

        // Open the folder directly instead of just selecting it
        const command = `explorer.exe "${container.path}"`;
        exec(command, (error) => {
            if (error) {
                console.error('Failed to open explorer:', error);
                return res.status(500).json({ success: false, error: 'Failed' });
            }
            res.json({ success: true });
        });
    });
}
