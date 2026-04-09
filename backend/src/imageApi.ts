import { Application, Request, Response } from 'express';
import { Scanner } from './scanner';
import * as yauzl from 'yauzl';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import crypto from 'crypto';

const THUMBNAIL_DIR = path.join(__dirname, '../../.thumbnails');
if (!fs.existsSync(THUMBNAIL_DIR)) {
    fs.mkdirSync(THUMBNAIL_DIR, { recursive: true });
}

export function cleanupThumbnails(containerId: string) {
    if (!fs.existsSync(THUMBNAIL_DIR)) return;
    const files = fs.readdirSync(THUMBNAIL_DIR);
    for (const file of files) {
        if (file.startsWith(`${containerId}__`)) {
            try {
                fs.unlinkSync(path.join(THUMBNAIL_DIR, file));
            } catch (e) {
                console.error(`Failed to delete thumbnail ${file}`, e);
            }
        }
    }
}

export function setupImageRoutes(app: Application, scanner: Scanner) {
    // 1. Get List of Images for a Container
    app.get('/api/containers/:id/images', async (req: Request, res: Response) => {
        const containerId = req.params.id;
        const containers = scanner.getContainers();
        const container = containers.find(c => c.id === containerId);
        
        if (!container) return res.status(404).json({ error: 'Container not found' });
        
        try {
            const images = container.isZip 
                ? await getZipImages(container.path)
                : await getFolderImages(container.path);
            
            // Basic pagination
            const page = parseInt(req.query.page as string) || 1;
            const limit = parseInt(req.query.limit as string) || 50;
            const startIndex = (page - 1) * limit;
            const endIndex = startIndex + limit;
            
            const paginated = images.slice(startIndex, endIndex);
            res.json({
                total: images.length,
                page,
                limit,
                totalPages: Math.ceil(images.length / limit),
                images: paginated
            });
        } catch (err) {
            console.error(err);
            res.status(500).json({ error: 'Failed to read images' });
        }
    });

    // 2. Get Thumbnail for a specific image
    app.get('/api/containers/:id/thumbnail', async (req: Request, res: Response) => {
        const containerId = req.params.id;
        const imagePath = req.query.path as string;
        if (!imagePath) return res.status(400).send('Missing path');
        
        const containers = scanner.getContainers();
        const container = containers.find(c => c.id === containerId);
        if (!container) return res.status(404).send('Container not found');

        try {
            let mtime = 0;
            if (!container.isZip) {
                const fullPath = path.join(container.path, imagePath);
                if (fs.existsSync(fullPath)) {
                    const stat = await fs.promises.stat(fullPath);
                    mtime = stat.mtimeMs;
                } else {
                    return res.status(404).send('Image not found');
                }
            } else {
                // For ZIPs, we could peek entry mtime, but for now we'll use the zip's mtime
                // to keep it fast, or just the zip path.
                // Actually, let's just use the zip's mtime for all images in it for simplicity.
                const stat = await fs.promises.stat(container.path);
                mtime = stat.mtimeMs;
            }

            // Check cache with mtime in key
            // Use a structured name: containerId__imageHash__mtime.webp
            const imageHash = crypto.createHash('md5').update(imagePath).digest('hex');
            const cachedThumbPath = path.join(THUMBNAIL_DIR, `${container.id}__${imageHash}__${mtime}.webp`);
            
            if (fs.existsSync(cachedThumbPath)) {
                return res.sendFile(cachedThumbPath);
            }

            if (container.isZip) {
                await extractAndThumbnailZip(container.path, imagePath, cachedThumbPath, res);
            } else {
                const fullPath = path.join(container.path, imagePath);
                await createAndSendThumbnail(fs.createReadStream(fullPath), cachedThumbPath, res);
            }
        } catch (e) {
            console.error('Thumbnail error', e);
            if (!res.headersSent) res.status(500).send('Failed to generate thumbnail');
        }
    });

    // 3. Get Full Image (for fullscreen view)
    app.get('/api/containers/:id/image', async (req: Request, res: Response) => {
        const containerId = req.params.id;
        const imagePath = req.query.path as string;
        
        const containers = scanner.getContainers();
        const container = containers.find(c => c.id === containerId);
        if (!container) return res.status(404).send('Container not found');

        if (container.isZip) {
             yauzl.open(container.path, { lazyEntries: false }, (err, zipfile) => {
                if (err || !zipfile) return res.status(500).send('Error reading zip');
                
                let found = false;
                zipfile.on('entry', (entry) => {
                    if (entry.fileName === imagePath) {
                        found = true;
                        zipfile.openReadStream(entry, (err, stream) => {
                            if (err || !stream) return res.status(500).send('Failed to extract');
                            res.set('Content-Type', getMimeType(imagePath));
                            stream.pipe(res);
                        });
                    }
                });
                zipfile.on('end', () => {
                    if (!found) res.status(404).send('Not found in zip');
                });
            });
        } else {
            const fullPath = path.join(container.path, imagePath);
            if (fs.existsSync(fullPath)) {
                res.sendFile(fullPath);
            } else {
                res.status(404).send('Not found');
            }
        }
    });
}

// Helpers
const IMAGE_EXTS = ['.png', '.jpg', '.jpeg', '.webp', '.tga', '.bmp', '.gif'];

function isImage(filename: string) {
    return IMAGE_EXTS.includes(path.extname(filename).toLowerCase());
}

function getMimeType(filename: string) {
    const ext = path.extname(filename).toLowerCase();
    switch (ext) {
        case '.png': return 'image/png';
        case '.webp': return 'image/webp';
        case '.gif': return 'image/gif';
        case '.bmp': return 'image/bmp';
        case '.tga': return 'image/targa'; // Best effort
        case '.jpg':
        case '.jpeg':
        default: return 'image/jpeg';
    }
}

async function getFolderImages(folderPath: string, filesAccumulator: string[] = [], baseFolder: string = folderPath): Promise<string[]> {
    try {
        const files = await fs.promises.readdir(folderPath, { withFileTypes: true });
        for (const file of files) {
            const absolutePath = path.join(folderPath, file.name);
            const relativePath = path.relative(baseFolder, absolutePath);
            
            if (file.isDirectory()) {
                // Ensure we don't recurse into giant hidden dot-folders maliciously
                if (!file.name.startsWith('.')) {
                    await getFolderImages(absolutePath, filesAccumulator, baseFolder);
                }
            } else if (file.isFile() && isImage(file.name)) {
                filesAccumulator.push(relativePath.replace(/\\/g, '/')); // Normalize slashes for web
            }
        }
    } catch (e) {
        console.error(`Error scanning ${folderPath}`, e);
    }
    return filesAccumulator;
}

function getZipImages(zipPath: string): Promise<string[]> {
    return new Promise((resolve, reject) => {
        yauzl.open(zipPath, { lazyEntries: false }, (err, zipfile) => {
            if (err || !zipfile) return reject(err);
            
            const images: string[] = [];
            zipfile.on('entry', (entry) => {
                if (isImage(entry.fileName)) {
                    // Ignore macos metadata
                    if (!entry.fileName.includes('__MACOSX')) {
                        images.push(entry.fileName);
                    }
                }
            });
            
            zipfile.on('end', () => resolve(images));
            zipfile.on('error', reject);
        });
    });
}

function extractAndThumbnailZip(zipPath: string, imagePath: string, cachePath: string, res: Response) {
    return new Promise<void>((resolve, reject) => {
        yauzl.open(zipPath, { lazyEntries: false }, (err, zipfile) => {
            if (err || !zipfile) return reject(err);
            
            let found = false;
            zipfile.on('entry', (entry) => {
                if (entry.fileName === imagePath) {
                    found = true;
                    zipfile.openReadStream(entry, (err, stream) => {
                        if (err || !stream) return reject(err);
                        createAndSendThumbnail(stream, cachePath, res)
                            .then(resolve)
                            .catch(reject);
                    });
                }
            });
            
            zipfile.on('end', () => {
                if (!found) {
                    res.status(404).send('Not found');
                    resolve();
                }
            });
        });
    });
}

async function createAndSendThumbnail(readStream: NodeJS.ReadableStream, cachePath: string, res: Response) {
    try {
        const transform = sharp()
            .resize({ width: 256, height: 256, fit: 'inside', withoutEnlargement: true })
            .webp({ quality: 80 });

        // Save to cache AND send to response simultaneously
        // Alternatively, wait for it to save, then send file to ensure it's written
        const tempPath = cachePath + '.tmp';
        
        await new Promise<void>((resolve, reject) => {
            const outStream = fs.createWriteStream(tempPath);
            readStream
                .on('error', reject)
                .pipe(transform)
                .on('error', reject)
                .pipe(outStream)
                .on('finish', () => resolve())
                .on('error', reject);
        });

        // Rename for atomicity
        fs.renameSync(tempPath, cachePath);
        res.sendFile(cachePath);
    } catch (e) {
        console.error(`Sharp failed to generate thumbnail for stream:`);
        // If sharp fails (e.g., unsupported format like some esoteric GIFs or TGA), just return a 404 or a fallback image
        // instead of throwing an error that crashes the entire Node process.
        if (!res.headersSent) {
             res.status(500).send('Unsupported image format');
        }
    }
}
