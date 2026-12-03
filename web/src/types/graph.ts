export type NodeStatus = 'done' | 'in_progress' | 'upcoming';
export type NodeKind = 'week' | 'track' | 'workshop' | 'project' | 'service';

export interface TrackConfig {
  id: string;
  label: string;
  folder: string;
  order: number;
  status: NodeStatus;
  weekStatus?: NodeStatus;
  connectsTo?: string[];
  color: string;
  description: string;
}

export interface ExternalProjectConfig {
  id: string;
  title: string;
  type: 'project' | 'service';
  status: NodeStatus;
  color: string;
  summary: string;
  tech: string[];
  connectsTo: string[];
  highlights?: string[];
  repoPath?: string;
  previewUrl?: string;
  startCommand?: string;
  githubUrl?: string;
}

export interface WorkshopData {
  id: string;
  title: string;
  trackId: string;
  folderName: string;
  relativePath: string;
  status: NodeStatus;
  summary: string;
  tech: string[];
  connectsTo: string[];
  highlights: string[];
  files: string[];
  previewUrl?: string;
  readmePreview?: string;
}

export interface InternRecordData {
  tracks: TrackConfig[];
  workshops: WorkshopData[];
  externalProjects: ExternalProjectConfig[];
  savedPositions?: Record<string, { x: number; y: number }>;
  generatedAt: string;
}

export interface GraphNode {
  id: string;
  label: string;
  kind: NodeKind;
  status: NodeStatus;
  color: string;
  radius: number;
  trackId?: string;
  summary: string;
  tech: string[];
  highlights: string[];
  files?: string[];
  relativePath?: string;
  repoPath?: string;
  previewUrl?: string;
  startCommand?: string;
  githubUrl?: string;
  readmePreview?: string;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  fx?: number | null;
  fy?: number | null;
}

export interface GraphEdge {
  id: string;
  source: string | GraphNode;
  target: string | GraphNode;
  kind: 'progression' | 'track-child' | 'cross-link';
  color: string;
}
