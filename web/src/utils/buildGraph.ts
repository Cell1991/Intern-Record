import type { GraphEdge, GraphNode, InternRecordData, NodeKind } from '../types/graph';

export function getNodeDimensions(kind: NodeKind): { w: number; h: number } {
  switch (kind) {
    case 'week':
      return { w: 110, h: 90 };
    case 'track':
      return { w: 150, h: 110 };
    case 'workshop':
      return { w: 180, h: 92 };
    case 'service':
      return { w: 170, h: 92 };
    case 'project':
      return { w: 200, h: 108 };
  }
}

export function buildGraph(data: InternRecordData): {
  nodes: GraphNode[];
  edges: GraphEdge[];
} {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const nodeMap = new Map<string, GraphNode>();

  // 1. Place Weeks (Week 1, Week 2, ...) symmetrically along the main horizontal spine (y = 0)
  //    and branch each Track alternating Up (-135) / Down (+135) from its Week!
  const sortedTracks = [...data.tracks].sort((a, b) => a.order - b.order);
  const weekSpacingX = 320;
  // Keep Week 1..4 anchored at their original positions so adding Week 5+ never shifts existing nodes
  const startX = -((Math.min(sortedTracks.length, 4) - 1) * weekSpacingX) / 2;
  const { w: weekW, h: weekH } = getNodeDimensions('week');
  const { w: trackW, h: trackH } = getNodeDimensions('track');

  sortedTracks.forEach((track, idx) => {
    const cx = startX + idx * weekSpacingX;
    const weekId = `week-${track.order}`;

    const weekNode: GraphNode = {
      id: weekId,
      label: `Week ${track.order}`,
      kind: 'week',
      status: track.weekStatus ?? track.status,
      color: track.color,
      radius: 16,
      trackId: track.id,
      summary: `Week ${track.order} focus: ${track.label} — ${track.description}`,
      tech: [`W${track.order}`, track.label],
      highlights: [`Main topic: ${track.label}`],
      x: cx - weekW / 2,
      y: -weekH / 2,
    };
    nodes.push(weekNode);
    nodeMap.set(weekId, weekNode);

    if (idx > 0) {
      const prevWeek = sortedTracks[idx - 1];
      edges.push({
        id: `spine-week-${prevWeek.order}-${track.order}`,
        source: `week-${prevWeek.order}`,
        target: weekId,
        kind: 'progression',
        color: '#18181b',
      });
    }

    // Branch Track from its Week (alternating Up / Down so Workshops never crowd horizontally)
    const dir = idx % 2 === 0 ? -1 : 1;
    const trackCy = dir * 135;

    const extraWeeks = (track.connectsTo ?? [])
      .map((id) => Number(id.replace('week-', '')))
      .filter((n) => !Number.isNaN(n));
    const weekNums = Array.from(new Set([...extraWeeks, track.order])).sort((a, b) => a - b);
    const weekBadge = weekNums.length > 1 ? `WEEK ${weekNums[0]}–${weekNums[weekNums.length - 1]}` : `WEEK ${track.order}`;

    const trackNode: GraphNode = {
      id: track.id,
      label: track.label,
      kind: 'track',
      status: track.status,
      color: track.color,
      radius: 22,
      trackId: track.id,
      summary: track.description,
      tech: [weekBadge, track.label],
      highlights: [`Folder: ../intern-workshop/${track.folder}`],
      relativePath: `../intern-workshop/${track.folder}`,
      x: cx - trackW / 2,
      y: trackCy - trackH / 2,
    };
    nodes.push(trackNode);
    nodeMap.set(trackNode.id, trackNode);

    edges.push({
      id: `week-track-${weekId}-${track.id}`,
      source: weekId,
      target: track.id,
      kind: 'track-child',
      color: '#52525b',
    });
  });

  // Connect any additional Weeks spanned by a Track (e.g. Golang spanning Week 2 and Week 3)
  for (const track of sortedTracks) {
    for (const sourceId of track.connectsTo ?? []) {
      if (!nodeMap.has(sourceId) || sourceId === `week-${track.order}`) continue;
      edges.push({
        id: `week-track-${sourceId}-${track.id}`,
        source: sourceId,
        target: track.id,
        kind: 'track-child',
        color: '#52525b',
      });
    }
  }

  // 2. Branch Workshops outward from their parent Track
  const workshopsByTrack = new Map<string, typeof data.workshops>();
  for (const ws of data.workshops) {
    const list = workshopsByTrack.get(ws.trackId) ?? [];
    list.push(ws);
    workshopsByTrack.set(ws.trackId, list);
  }

  for (const [trackId, list] of workshopsByTrack.entries()) {
    const parent = nodeMap.get(trackId);
    if (!parent) continue;

    const parentCx = parent.x + trackW / 2;
    const parentCy = parent.y + trackH / 2;
    const dir = parentCy < 0 ? -1 : 1;
    const rowY = dir * 270;
    const { w, h } = getNodeDimensions('workshop');

    const spreadX = 185;
    const rowStartX = parentCx - ((list.length - 1) * spreadX) / 2;

    list.forEach((ws, i) => {
      const cx = rowStartX + i * spreadX;
      const node: GraphNode = {
        id: ws.id,
        label: ws.title,
        kind: 'workshop',
        status: ws.status,
        color: parent.color,
        radius: 12,
        trackId: ws.trackId,
        summary: ws.summary,
        tech: ws.tech,
        highlights: ws.highlights,
        files: ws.files,
        relativePath: ws.relativePath,
        previewUrl: ws.previewUrl,
        readmePreview: ws.readmePreview,
        x: cx - w / 2,
        y: rowY - h / 2,
      };
      nodes.push(node);
      nodeMap.set(node.id, node);

      edges.push({
        id: `ray-${parent.id}-${node.id}`,
        source: parent.id,
        target: node.id,
        kind: 'track-child',
        color: '#71717a',
      });
    });
  }

  // 3. Cross-track links (e.g., Online Shop API -> Online Shop Frontend)
  const seenCrossLinks = new Set<string>();
  for (const ws of data.workshops) {
    for (const targetId of ws.connectsTo) {
      if (!nodeMap.has(targetId) || ws.id === targetId) continue;
      const targetNode = nodeMap.get(targetId)!;
      if (targetNode.trackId === ws.trackId) continue;

      const pairKey = [ws.id, targetId].sort().join('::');
      if (seenCrossLinks.has(pairKey)) continue;
      seenCrossLinks.add(pairKey);

      edges.push({
        id: `link-${ws.id}-${targetId}`,
        source: ws.id,
        target: targetId,
        kind: 'cross-link',
        color: '#52525b',
      });
    }
  }

  // 4. Side Projects & Sub-Services placed on the opposite open side of their connected Week
  const sideCountByAnchor = new Map<string, number>();

  for (const proj of data.externalProjects) {
    const anchorKey = proj.connectsTo[0] ?? 'week-1';
    sideCountByAnchor.set(anchorKey, (sideCountByAnchor.get(anchorKey) ?? 0) + 1);
  }

  const sideIndexByAnchor = new Map<string, number>();

  data.externalProjects.forEach((proj, idx) => {
    const connectedNodes = proj.connectsTo
      .map((id) => nodeMap.get(id))
      .filter((n): n is GraphNode => Boolean(n));

    let baseCx = 0;
    let isEvenWeek = idx % 2 === 0;

    if (connectedNodes.length > 0) {
      baseCx =
        connectedNodes.reduce(
          (sum, n) => sum + (n.x + getNodeDimensions(n.kind).w / 2),
          0
        ) / connectedNodes.length;

      // Week 1 (order 1) branches Node.js UP (-), so place its Side Projects DOWN (+)
      // Week 2 (order 2) branches Vue 3 DOWN (+), so place its Side Projects UP (-)
      const firstId = connectedNodes[0].id;
      if (firstId.startsWith('week-')) {
        const weekNum = Number(firstId.replace('week-', '')) || 1;
        isEvenWeek = weekNum % 2 === 0;
      }
    }

    const anchorKey = proj.connectsTo[0] ?? 'week-1';
    const totalForAnchor = sideCountByAnchor.get(anchorKey) ?? 1;
    const slotIdx = sideIndexByAnchor.get(anchorKey) ?? 0;
    sideIndexByAnchor.set(anchorKey, slotIdx + 1);

    const spreadX = 210;
    const cx = baseCx - ((totalForAnchor - 1) * spreadX) / 2 + slotIdx * spreadX;
    const cy = isEvenWeek ? -185 : 185;

    const kind: NodeKind = proj.type === 'service' ? 'service' : 'project';
    const { w: nw, h: nh } = getNodeDimensions(kind);

    const node: GraphNode = {
      id: proj.id,
      label: proj.title,
      kind,
      status: proj.status,
      color: proj.color,
      radius: kind === 'service' ? 14 : 18,
      summary: proj.summary,
      tech: proj.tech,
      highlights: proj.highlights ?? [],
      repoPath: proj.repoPath,
      previewUrl: proj.previewUrl,
      startCommand: proj.startCommand,
      githubUrl: proj.githubUrl,
      x: cx - nw / 2,
      y: cy - nh / 2,
    };
    nodes.push(node);
    nodeMap.set(node.id, node);

    for (const targetId of proj.connectsTo) {
      if (nodeMap.has(targetId)) {
        edges.push({
          id: `proj-${proj.id}-${targetId}`,
          source: targetId,
          target: proj.id,
          kind: 'cross-link',
          color: '#52525b',
        });
      }
    }
  });

  // Apply saved custom positions if user previously arranged them
  if (data.savedPositions) {
    for (const n of nodes) {
      const saved = data.savedPositions[n.id];
      if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
        n.x = saved.x;
        n.y = saved.y;
      }
    }
  }

  return { nodes, edges };
}
