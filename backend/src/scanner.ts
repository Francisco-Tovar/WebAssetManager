import fs from 'fs';
import path from 'path';
import * as yauzl from 'yauzl';
import chokidar from 'chokidar';
import { EventEmitter } from 'events';
import { AssetMetadata, AssetType, Container } from './types/interfaces';
import { loadConfig } from './configApi';
import { CacheManager } from './cacheManager';
import { cleanupThumbnails } from './imageApi';

export class Scanner extends EventEmitter {
    private watcher?: chokidar.FSWatcher;
    private containers: Map<string, Container> = new Map();
    private rootLibraryPath: string = loadConfig().libraryPath;
    private cache: CacheManager;

    constructor() {
        super();
        this.cache = new CacheManager(path.join(__dirname, '../../'));
    }

    getRootPath() {
        return this.rootLibraryPath;
    }

    async setRootPath(newPath: string) {
        this.rootLibraryPath = newPath;
        if (this.watcher) {
            await this.watcher.close();
            this.watcher = undefined;
        }
        this.containers.clear();
        this.emit('containers-cleared');
        this.startWatching();
    }

    getContainers(): Container[] {
        return Array.from(this.containers.values());
    }

    startWatching() {
        if (!fs.existsSync(this.rootLibraryPath)) {
            try {
                fs.mkdirSync(this.rootLibraryPath, { recursive: true });
            } catch (e) {
                console.error("Could not create library path", e);
                return;
            }
        }

        this.watcher = chokidar.watch(this.rootLibraryPath, {
            ignored: /(^|[\/\\])\../, 
            persistent: true,
            depth: 0 
        });

        this.watcher.on('add', (filePath) => this.processPath(filePath, false));
        this.watcher.on('addDir', (dirPath) => this.processPath(dirPath, true));
        this.watcher.on('unlink', (filePath) => this.removePath(filePath));
        this.watcher.on('unlinkDir', (dirPath) => this.removePath(dirPath));
    }

    private removePath(itemPath: string) {
        const container = this.containers.get(itemPath);
        if (container) {
            this.containers.delete(itemPath);
            this.cache.delete(itemPath);
            cleanupThumbnails(container.id);
            this.emit('container-removed', itemPath);
            console.log(`Removed container and thumbnails: ${itemPath}`);
        }
    }

    private async processPath(itemPath: string, isDir: boolean) {
        if (itemPath === this.rootLibraryPath) return;

        try {
            const stat = await fs.promises.stat(itemPath);
            const cached = this.cache.get(itemPath);

            if (cached && cached.mtime === stat.mtimeMs && cached.size === stat.size) {
                const container: Container = {
                    id: cached.id,
                    name: path.basename(itemPath),
                    isZip: !isDir,
                    path: itemPath,
                    metadata: cached.metadata
                };
                this.containers.set(itemPath, container);
                this.emit('container-added', container);
                console.log(`Cache hit: ${itemPath}`);
                return;
            }

            let type: AssetType = 'Unknown';
            if (!isDir && itemPath.toLowerCase().endsWith('.zip')) {
                type = await this.peekIntoZip(itemPath);
            } else if (isDir) {
                type = await this.peekIntoFolder(itemPath);
            } else {
                return;
            }

            const metadata = await this.ensureMetadata(itemPath, type, isDir);
            
            const container: Container = {
                id: Buffer.from(itemPath).toString('base64'),
                name: path.basename(itemPath),
                isZip: !isDir,
                path: itemPath,
                metadata
            };

            this.containers.set(itemPath, container);
            this.cache.set(itemPath, {
                id: container.id,
                mtime: stat.mtimeMs,
                size: stat.size,
                metadata: container.metadata
            });

            this.emit('container-added', container);
            console.log(`Discovered: ${itemPath} [${type}]`);
        } catch (e) {
            console.error(`Error processing path ${itemPath}:`, e);
        }
    }

    private peekIntoZip(zipPath: string): Promise<AssetType> {
        return new Promise((resolve) => {
            yauzl.open(zipPath, { lazyEntries: true }, (err, zipfile) => {
                if (err || !zipfile) return resolve('Unknown');
                
                let foundType: AssetType = 'Unknown';
                
                zipfile.readEntry();
                zipfile.on('entry', (entry) => {
                    const ext = path.extname(entry.fileName).toLowerCase();
                    foundType = this.inferTypeFromExtension(ext);
                    
                    if (foundType !== 'Unknown') {
                        zipfile.close(); 
                    } else {
                        zipfile.readEntry();
                    }
                });

                zipfile.on('end', () => resolve(foundType));
                zipfile.on('close', () => resolve(foundType));
            });
        });
    }

    private async peekIntoFolder(dirPath: string): Promise<AssetType> {
        try {
            const files = await fs.promises.readdir(dirPath, { withFileTypes: true });
            for (const file of files) {
                // Avoid hidden dirs
                if (file.isDirectory() && !file.name.startsWith('.')) {
                    const type = await this.peekIntoFolder(path.join(dirPath, file.name));
                    if (type !== 'Unknown') return type;
                } else if (file.isFile()) {
                    const ext = path.extname(file.name).toLowerCase();
                    const type = this.inferTypeFromExtension(ext);
                    if (type !== 'Unknown') return type;
                }
            }
        } catch (e) {
            console.error(`Error reading directory ${dirPath}:`, e);
        }
        return 'Unknown';
    }

    private inferTypeFromExtension(ext: string): AssetType {
        if (['.fbx', '.obj', '.gltf', '.glb'].includes(ext)) return '3D Model';
        if (['.png', '.jpg', '.jpeg', '.tga', '.webp'].includes(ext)) return '2D Asset';
        if (['.wav', '.mp3', '.ogg'].includes(ext)) return 'Audio';
        return 'Unknown';
    }

    private async getContainerSize(containerPath: string, isDir: boolean): Promise<number> {
        let totalSize = 0;
        if (!isDir) {
            try {
                const stat = await fs.promises.stat(containerPath);
                totalSize = stat.size;
            } catch (e) {}
        } else {
            // Recursive directory size calculation
            const recurse = async (dir: string): Promise<number> => {
                let size = 0;
                try {
                    const files = await fs.promises.readdir(dir, { withFileTypes: true });
                    for (const file of files) {
                        const fullPath = path.join(dir, file.name);
                        if (file.isDirectory() && !file.name.startsWith('.')) {
                            size += await recurse(fullPath);
                        } else if (file.isFile()) {
                            const stat = await fs.promises.stat(fullPath);
                            size += stat.size;
                        }
                    }
                } catch (e) {}
                return size;
            };
            totalSize = await recurse(containerPath);
        }
        return totalSize;
    }

    private async ensureMetadata(containerPath: string, inferredType: AssetType, isDir: boolean): Promise<AssetMetadata> {
        const isZip = !fs.statSync(containerPath).isDirectory();
        const metaPath = isZip 
            ? `${containerPath}.metadata.json` 
            : path.join(containerPath, '.metadata.json');

        const currentSize = await this.getContainerSize(containerPath, isDir);

        let metadata: AssetMetadata = {
            Theme: '',
            InferredType: inferredType,
            UserTags: [],
            LastScannedDate: new Date().toISOString(),
            Hidden: false,
            SizeInBytes: currentSize
        };

        if (!fs.existsSync(metaPath)) {
            await fs.promises.writeFile(metaPath, JSON.stringify(metadata, null, 2));
        } else {
            try {
                const diskMeta = JSON.parse(await fs.promises.readFile(metaPath, 'utf-8'));
                let updated = false;

                if (diskMeta.InferredType === 'Unknown' && inferredType !== 'Unknown') {
                    diskMeta.InferredType = inferredType;
                    updated = true;
                }
                
                if (diskMeta.Hidden === undefined) {
                    diskMeta.Hidden = false;
                    updated = true;
                }

                if (diskMeta.SizeInBytes !== currentSize) {
                    diskMeta.SizeInBytes = currentSize;
                    updated = true;
                }

                if (updated) {
                    diskMeta.LastScannedDate = new Date().toISOString();
                    await fs.promises.writeFile(metaPath, JSON.stringify(diskMeta, null, 2));
                }
                metadata = { ...metadata, ...diskMeta };
            } catch (e) {
                console.error(`Failed to parse metadata for ${metaPath}:`, e);
            }
        }
        return metadata;
    }
}
