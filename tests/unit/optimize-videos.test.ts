import { describe, it, expect } from 'vitest';
import { buildFfmpegArgs, FFMPEG_SETTINGS } from '../../scripts/optimize-videos';

function getFlagValue(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx === -1 || idx + 1 >= args.length) return undefined;
  return args.at(idx + 1);
}

describe('buildFfmpegArgs', () => {
  const inputPath = '/tmp/source/0.mp4';
  const outputPath = '/tmp/output/0.mp4';

  it('strips container/stream metadata and chapters before R2 upload', () => {
    const args = buildFfmpegArgs(inputPath, outputPath);

    expect(getFlagValue(args, '-map_metadata')).toBe('-1');
    expect(getFlagValue(args, '-map_chapters')).toBe('-1');

    // Output options must appear after -i <input> and before <output>
    const inputIdx = args.indexOf('-i');
    const metadataIdx = args.indexOf('-map_metadata');
    const chaptersIdx = args.indexOf('-map_chapters');
    const outputIdx = args.length - 1;

    expect(metadataIdx).toBeGreaterThan(inputIdx + 1);
    expect(metadataIdx).toBeLessThan(outputIdx);
    expect(chaptersIdx).toBeGreaterThan(inputIdx + 1);
    expect(chaptersIdx).toBeLessThan(outputIdx);
  });

  it('preserves faststart movflags and encoding settings', () => {
    const args = buildFfmpegArgs(inputPath, outputPath);

    expect(getFlagValue(args, '-i')).toBe(inputPath);
    expect(args.at(-1)).toBe(outputPath);
    expect(getFlagValue(args, '-movflags')).toBe('+faststart');
    expect(getFlagValue(args, '-c:v')).toBe(FFMPEG_SETTINGS.videoCodec);
    expect(getFlagValue(args, '-crf')).toBe(FFMPEG_SETTINGS.crf);
    expect(args).toContain('-y');
  });
});
