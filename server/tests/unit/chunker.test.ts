import { describe, expect, it } from 'vitest';
import { buildContextWindow, chunkDocument, retrieveRelevantChunks } from '../../src/utils/chunker.js';

describe('chunkDocument', () => {
  it('returns empty array for empty or whitespace-only text', () => {
    expect(chunkDocument('')).toEqual([]);
    expect(chunkDocument('   \n\n  \t ')).toEqual([]);
  });

  it('extracts page/slide/heading markers into chunk labels', () => {
    const sample = [
      '[Page 1]\nIntroduction to cellular respiration and ATP synthesis in eukaryotes.',
      '# Glycolysis Overview\nGlycolysis occurs in the cytoplasm and breaks glucose into two pyruvate molecules. ' +
        'It produces a net gain of two ATP and two NADH molecules across ten enzymatic reactions. '.repeat(4),
      '[Slide 3]\nOxidative phosphorylation takes place across the inner mitochondrial membrane.',
    ].join('\n\n');

    const chunks = chunkDocument(sample, 400, 50);
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    expect(chunks[0].label).toBe('Page 1');
    expect(chunks.some((c) => c.label.includes('Glycolysis') || c.label === 'Slide 3')).toBe(true);
  });

  it('splits an oversized single paragraph with overlap', () => {
    const longPara = 'Thermodynamics studies heat work temperature and energy transfer. '.repeat(40);
    const chunks = chunkDocument(longPara, 300, 60);
    expect(chunks.length).toBeGreaterThan(3);
    expect(chunks[0].text.length).toBeLessThanOrEqual(300);
    expect(chunks[1].index).toBe(1);
  });
});

describe('retrieveRelevantChunks', () => {
  it('returns all chunks when count <= topK', () => {
    const text = 'Short physics note about velocity and acceleration.';
    const result = retrieveRelevantChunks(text, 'velocity', 5);
    expect(result).toHaveLength(1);
  });

  it('ranks chunks matching query terms higher than unrelated chunks', () => {
    const pad = 'General textbook overview covering introductory definitions and supplementary notes. '.repeat(6);
    const sections = [
      `# History\nThe Industrial Revolution began in eighteenth century Britain with steam engines and textile mills. ${pad}`,
      `# Biology\nChlorophyll absorbs red and blue wavelengths during light-dependent reactions in plant chloroplasts. ${pad}`,
      `# Economics\nSupply and demand equilibrium determines market clearing prices for competitive goods. ${pad}`,
      `# Geometry\nThe Pythagorean theorem relates the hypotenuse squared to the sum of squares of both legs. ${pad}`,
      `# Chemistry\nCovalent bonds share electron pairs between nonmetal atoms forming stable molecules. ${pad}`,
      `# Astronomy\nKepler laws describe elliptical planetary orbits around the Sun with swept equal areas. ${pad}`,
    ].join('\n\n');

    const top = retrieveRelevantChunks(sections, 'chlorophyll chloroplasts plant reactions', 2);
    expect(top).toHaveLength(2);
    expect(top.some((c) => c.text.toLowerCase().includes('chlorophyll'))).toBe(true);
  });

  it('supports Devanagari tokens for Hindi/Marathi queries', () => {
    const sections = Array.from({ length: 8 }, (_, idx) =>
      idx === 4
        ? '# प्रकाशसंश्लेषण\nप्रकाशसंश्लेषण प्रक्रिया वनस्पतींमध्ये हरितद्रव्याच्या मदतीने अन्न तयार करते.'
        : `# Topic ${idx + 1}\n${'General unrelated content about algebra and calculus equations. '.repeat(6)}`
    ).join('\n\n');

    const top = retrieveRelevantChunks(sections, 'प्रकाशसंश्लेषण हरितद्रव्याच्या', 2);
    expect(top.some((c) => c.text.includes('प्रकाशसंश्लेषण'))).toBe(true);
  });

  it('falls back gracefully when query contains only stop words', () => {
    const sections = Array.from({ length: 6 }, (_, i) => `Section ${i + 1}: ${'word '.repeat(250)}`).join('\n\n');
    const top = retrieveRelevantChunks(sections, 'the and is in', 3);
    expect(top).toHaveLength(3);
  });
});

describe('buildContextWindow', () => {
  it('returns full trimmed text when within maxChars limit', () => {
    const text = '  Short biology summary about enzymes and substrates.  ';
    expect(buildContextWindow(text, 200)).toBe('Short biology summary about enzymes and substrates.');
  });

  it('samples beginning, middle, and end excerpts when text exceeds maxChars', () => {
    const text = `${'START '.repeat(80)}${'MIDDLE '.repeat(80)}${'END '.repeat(80)}`;
    const context = buildContextWindow(text, 300);
    expect(context).toContain('START');
    expect(context).toContain('[...middle excerpt...]');
    expect(context).toContain('[...later excerpt...]');
    expect(context).toContain('END');
  });
});
