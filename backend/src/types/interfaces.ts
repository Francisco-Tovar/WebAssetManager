export type AssetType = '2D Asset' | '3D Model' | 'Audio' | 'Unknown';

export interface AssetMetadata {
    Theme: string;
    InferredType: AssetType;
    UserTags: string[];
    LastScannedDate: string;
    Hidden?: boolean;
    SizeInBytes?: number;
}

export interface Container {
    id: string; // Unique identifier for the container
    name: string;
    isZip: boolean;
    path: string; // Absolute path or relative path from root
    metadata: AssetMetadata;
}
