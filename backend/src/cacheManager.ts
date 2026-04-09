import fs from 'fs';
import path from 'path';

export interface ContainerIndex {
    [path: string]: {
        id: string;
        mtime: number;
        size: number;
        metadata: any;
        thumbnails?: { [imagePath: string]: string };
    };
}

export class CacheManager {
    private indexPath: string;
    private index: ContainerIndex = {};

    constructor(rootPath: string) {
        this.indexPath = path.join(rootPath, '.index.json');
        this.load();
    }

    private load() {
        if (fs.existsSync(this.indexPath)) {
            try {
                this.index = JSON.parse(fs.readFileSync(this.indexPath, 'utf-8'));
            } catch (e) {
                console.error('Failed to load index, starting fresh', e);
                this.index = {};
            }
        }
    }

    public save() {
        try {
            fs.writeFileSync(this.indexPath, JSON.stringify(this.index, null, 2));
        } catch (e) {
            console.error('Failed to save index', e);
        }
    }

    public get(containerPath: string) {
        return this.index[containerPath];
    }

    public set(containerPath: string, data: any) {
        this.index[containerPath] = data;
        this.save();
    }

    public delete(containerPath: string) {
        delete this.index[containerPath];
        this.save();
    }

    public getAll() {
        return this.index;
    }
}
