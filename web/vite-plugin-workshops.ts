import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import type {
  ExternalProjectConfig,
  InternRecordData,
  NodeStatus,
  TrackConfig,
  WorkshopData,
} from './src/types/graph';

const VIRTUAL_MODULE_ID = 'virtual:intern-record';
const RESOLVED_VIRTUAL_MODULE_ID = '\0' + VIRTUAL_MODULE_ID;

function formatFolderTitle(folderName: string): string {
  return folderName
    .replace(/^\d+[-_]?/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim() || folderName;
}

function listFilesShallow(dirPath: string, limit = 14): string[] {
  const results: string[] = [];
  const skip = new Set(['node_modules', '.git', 'dist', 'build', '.DS_Store']);

  function walk(current: string, prefix: string, depth: number) {
    if (results.length >= limit || depth > 2) return;
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      if (results.length >= limit) break;
      if (skip.has(entry.name)) continue;
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        results.push(`${rel}/`);
        walk(path.join(current, entry.name), rel, depth + 1);
      } else {
        results.push(rel);
      }
    }
  }

  walk(dirPath, '', 0);
  return results;
}

function loadInternRecordData(rootDir: string): InternRecordData {
  const projectsJsonPath = path.join(rootDir, 'projects.json');
  const layoutJsonPath = path.join(rootDir, 'layout.json');
  const workshopsRoot = path.resolve(rootDir, '..', 'intern-workshop');

  let tracks: TrackConfig[] = [];
  let externalProjects: ExternalProjectConfig[] = [];
  let savedPositions: Record<string, { x: number; y: number }> = {};

  if (fs.existsSync(projectsJsonPath)) {
    const raw = JSON.parse(fs.readFileSync(projectsJsonPath, 'utf-8'));
    tracks = Array.isArray(raw.tracks) ? raw.tracks : [];
    externalProjects = Array.isArray(raw.externalProjects) ? raw.externalProjects : [];
  }

  if (fs.existsSync(layoutJsonPath)) {
    try {
      const rawLayout = JSON.parse(fs.readFileSync(layoutJsonPath, 'utf-8'));
      if (rawLayout && typeof rawLayout === 'object') {
        savedPositions = rawLayout;
      }
    } catch {
      // Ignore malformed layout.json
    }
  }

  const folderToTrack = new Map<string, TrackConfig>();
  for (const track of tracks) {
    folderToTrack.set(track.folder, track);
  }

  const workshops: WorkshopData[] = [];

  if (fs.existsSync(workshopsRoot)) {
    const categoryDirs = fs.readdirSync(workshopsRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const catDir of categoryDirs) {
      const matchedTrack = folderToTrack.get(catDir.name);
      const trackId = matchedTrack?.id ?? catDir.name.replace(/^\d+[-_]?/, '');
      const catPath = path.join(workshopsRoot, catDir.name);

      const workshopDirs = fs.readdirSync(catPath, { withFileTypes: true })
        .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
        .sort((a, b) => a.name.localeCompare(b.name));

      for (const wsDir of workshopDirs) {
        const wsPath = path.join(catPath, wsDir.name);
        const metaPath = path.join(wsPath, 'workshop.json');
        const readmePath = path.join(wsPath, 'README.md');

        let meta: Partial<{
          id: string;
          title: string;
          status: NodeStatus;
          summary: string;
          tech: string[];
          connectsTo: string[];
          highlights: string[];
          previewUrl: string;
        }> = {};

        if (fs.existsSync(metaPath)) {
          try {
            meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
          } catch {
            // Fallback to folder defaults if workshop.json is invalid
          }
        }

        let readmePreview: string | undefined;
        if (fs.existsSync(readmePath)) {
          readmePreview = fs.readFileSync(readmePath, 'utf-8').slice(0, 600);
        }

        workshops.push({
          id: meta.id || `${trackId}-${wsDir.name}`,
          title: meta.title || formatFolderTitle(wsDir.name),
          trackId,
          folderName: wsDir.name,
          relativePath: `../intern-workshop/${catDir.name}/${wsDir.name}`,
          status: meta.status || matchedTrack?.status || 'done',
          summary: meta.summary || `Workshop module inside ${catDir.name}/${wsDir.name}.`,
          tech: Array.isArray(meta.tech) ? meta.tech : [matchedTrack?.label ?? trackId],
          connectsTo: Array.isArray(meta.connectsTo) ? meta.connectsTo : [],
          highlights: Array.isArray(meta.highlights) ? meta.highlights : [],
          files: listFilesShallow(wsPath),
          previewUrl: meta.previewUrl,
          readmePreview,
        });
      }
    }
  }

  return {
    tracks: tracks.sort((a, b) => a.order - b.order),
    workshops,
    externalProjects,
    savedPositions,
    generatedAt: new Date().toISOString(),
  };
}

export function workshopsPlugin(): Plugin {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

  return {
    name: 'vite-plugin-intern-record',
    resolveId(id) {
      if (id === VIRTUAL_MODULE_ID) {
        return RESOLVED_VIRTUAL_MODULE_ID;
      }
    },
    load(id) {
      if (id === RESOLVED_VIRTUAL_MODULE_ID) {
        const data = loadInternRecordData(repoRoot);
        return `export default ${JSON.stringify(data)};`;
      }
    },
    configureServer(server) {
      const runningProcs = new Map<string, ChildProcess>();

      function killProcessTree(proc: ChildProcess) {
        if (!proc.pid) return;
        if (process.platform === 'win32') {
          spawn('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { shell: true });
        } else {
          proc.kill('SIGTERM');
        }
      }

      server.httpServer?.on('close', () => {
        for (const proc of runningProcs.values()) {
          killProcessTree(proc);
        }
        runningProcs.clear();
      });

      server.middlewares.use('/__intern-record/runner', (req, res) => {
        res.setHeader('Content-Type', 'application/json');

        if (req.method === 'GET') {
          res.statusCode = 200;
          res.end(JSON.stringify({ running: Array.from(runningProcs.keys()) }));
          return;
        }

        if (req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });
          req.on('end', () => {
            try {
              const { id, action, cwd, startCommand } = JSON.parse(body) as {
                id: string;
                action: 'start' | 'stop';
                cwd?: string;
                startCommand?: string;
              };

              if (action === 'stop') {
                const existing = runningProcs.get(id);
                if (existing) {
                  killProcessTree(existing);
                  runningProcs.delete(id);
                }
                res.statusCode = 200;
                res.end(JSON.stringify({ ok: true, running: Array.from(runningProcs.keys()) }));
                return;
              }

              if (action === 'start' && cwd) {
                if (!runningProcs.has(id)) {
                  const targetDir = path.resolve(repoRoot, cwd);
                  if (!fs.existsSync(targetDir)) {
                    res.statusCode = 404;
                    res.end(JSON.stringify({ ok: false, error: 'Directory not found' }));
                    return;
                  }
                  const isWin = process.platform === 'win32';
                  const child = startCommand
                    ? spawn(startCommand, {
                        cwd: targetDir,
                        stdio: 'ignore',
                        shell: true,
                      })
                    : spawn(isWin ? 'npm.cmd' : 'npm', ['run', 'dev'], {
                        cwd: targetDir,
                        stdio: 'ignore',
                        shell: isWin,
                      });
                  child.on('exit', () => {
                    runningProcs.delete(id);
                  });
                  runningProcs.set(id, child);
                }
                res.statusCode = 200;
                res.end(JSON.stringify({ ok: true, running: Array.from(runningProcs.keys()) }));
                return;
              }

              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: 'Invalid request' }));
            } catch {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false }));
            }
          });
          return;
        }

        res.statusCode = 405;
        res.end();
      });

      server.middlewares.use('/__intern-record/layout', (req, res) => {
        if (req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });
          req.on('end', () => {
            try {
              const parsed = JSON.parse(body);
              const layoutPath = path.join(repoRoot, 'layout.json');
              fs.writeFileSync(layoutPath, JSON.stringify(parsed, null, 2), 'utf-8');
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: true }));
            } catch {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false }));
            }
          });
          return;
        }
        res.statusCode = 405;
        res.end();
      });

      const watchPaths = [
        path.join(repoRoot, 'projects.json'),
        path.resolve(repoRoot, '..', 'intern-workshop'),
      ];
      server.watcher.add(watchPaths);

      const reloadVirtualModule = (changedPath: string) => {
        if (
          changedPath.includes('projects.json') ||
          changedPath.includes(`${path.sep}intern-workshop${path.sep}`)
        ) {
          const mod = server.moduleGraph.getModuleById(RESOLVED_VIRTUAL_MODULE_ID);
          if (mod) {
            server.moduleGraph.invalidateModule(mod);
            server.ws.send({ type: 'full-reload' });
          }
        }
      };

      server.watcher.on('add', reloadVirtualModule);
      server.watcher.on('change', reloadVirtualModule);
      server.watcher.on('unlink', reloadVirtualModule);
    },
  };
}
