export interface DocumentChunk {
  id: string;
  index: number;
  label: string;
  text: string;
}

const STOP_WORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'but', 'in', 'with',
  'to', 'for', 'of', 'as', 'by', 'that', 'this', 'it', 'from', 'are', 'was',
  'were', 'be', 'been', 'have', 'has', 'had', 'do', 'does', 'did', 'what',
  'when', 'where', 'why', 'how', 'can', 'could', 'would', 'should', 'will',
  'about', 'into', 'than', 'then', 'them', 'they', 'their', 'there', 'these',
  'those', 'explain', 'please', 'tell', 'me', 'give', 'example', 'summarize',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

export function chunkDocument(text: string, maxChunkChars = 1400, overlapChars = 180): DocumentChunk[] {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  // Detect explicit markers like [Page 1], [Slide 2], or markdown headings
  const paragraphs = cleaned.split(/\n{2,}/);
  const chunks: DocumentChunk[] = [];
  let current = '';
  let currentLabel = 'Section 1';
  let chunkIndex = 0;

  const extractMarker = (para: string): string | null => {
    const markerMatch = para.match(/^\[(Page|Slide|Section|Timestamp)[^\]]+\]/i);
    if (markerMatch) return markerMatch[0].replace(/^\[|\]$/g, '');
    const headingMatch = para.match(/^#{1,3}\s+(.{3,60})$/);
    if (headingMatch) return headingMatch[1].trim();
    return null;
  };

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;

    const detected = extractMarker(trimmed);
    if (detected && current.length > 250) {
      chunks.push({
        id: `chunk-${chunkIndex + 1}`,
        index: chunkIndex,
        label: currentLabel,
        text: current.trim(),
      });
      chunkIndex += 1;
      current = trimmed;
      currentLabel = detected;
      continue;
    }

    if (detected && !current) {
      currentLabel = detected;
    }

    if (current.length + trimmed.length + 2 <= maxChunkChars) {
      current = current ? `${current}\n\n${trimmed}` : trimmed;
    } else {
      if (current) {
        chunks.push({
          id: `chunk-${chunkIndex + 1}`,
          index: chunkIndex,
          label: currentLabel,
          text: current.trim(),
        });
        chunkIndex += 1;
        const overlap = current.slice(-overlapChars);
        current = `${overlap}\n\n${trimmed}`;
        currentLabel = detected || `Section ${chunkIndex + 1}`;
      } else {
        // Single very long paragraph: split by sentence or slice
        let start = 0;
        while (start < trimmed.length) {
          const slice = trimmed.slice(start, start + maxChunkChars);
          chunks.push({
            id: `chunk-${chunkIndex + 1}`,
            index: chunkIndex,
            label: detected || `Section ${chunkIndex + 1}`,
            text: slice.trim(),
          });
          chunkIndex += 1;
          start += maxChunkChars - overlapChars;
        }
        current = '';
      }
    }
  }

  if (current.trim()) {
    chunks.push({
      id: `chunk-${chunkIndex + 1}`,
      index: chunkIndex,
      label: currentLabel,
      text: current.trim(),
    });
  }

  return chunks;
}

export function retrieveRelevantChunks(
  text: string,
  query: string,
  topK = 5
): DocumentChunk[] {
  const chunks = chunkDocument(text);
  if (chunks.length <= topK) return chunks;

  const queryTokens = tokenize(query);
  if (queryTokens.length === 0) {
    return chunks.slice(0, topK);
  }

  const scored = chunks.map((chunk) => {
    const chunkLower = chunk.text.toLowerCase();
    const chunkTokens = new Set(tokenize(chunk.text));
    let score = 0;

    for (const qt of queryTokens) {
      if (chunkTokens.has(qt)) {
        score += 3;
      } else if (chunkLower.includes(qt)) {
        score += 1.5;
      }
    }

    // Bonus for exact multi-word phrase match
    const queryClean = query.toLowerCase().trim();
    if (queryClean.length > 5 && chunkLower.includes(queryClean)) {
      score += 8;
    }

    return { chunk, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, topK).map((s) => s.chunk);
  // Return in reading order for coherent context
  return top.sort((a, b) => a.index - b.index);
}

export function buildContextWindow(text: string, maxChars = 42000): string {
  const cleaned = text.trim();
  if (cleaned.length <= maxChars) return cleaned;
  // Take beginning, middle sample, and end so large documents stay representative
  const head = cleaned.slice(0, Math.floor(maxChars * 0.55));
  const midStart = Math.floor(cleaned.length * 0.48);
  const mid = cleaned.slice(midStart, midStart + Math.floor(maxChars * 0.25));
  const tail = cleaned.slice(-Math.floor(maxChars * 0.2));
  return `${head}\n\n[...middle excerpt...]\n\n${mid}\n\n[...later excerpt...]\n\n${tail}`;
}
