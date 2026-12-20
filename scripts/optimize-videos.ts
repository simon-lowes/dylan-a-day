import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const execFileAsync = promisify(execFile);

const SOURCE_DIR = path.join(process.cwd(), 'images');
const OUTPUT_DIR = path.join(process.cwd(), 'public', 'videos');
const TOTAL_VIDEOS = 30;

/**
 * FFmpeg compression settings for web delivery
 * Target: 5-20MB per video, optimized for fast streaming
 *
 * Changes from previous version:
 * - CRF 28 (was 23): ~50% smaller files while maintaining quality
 * - High profile (was baseline): 2x better compression with modern codec features
 * - 720p (was 1080p): Better for web/mobile, ~75% of 1080p size
 * - 24fps: Reduces file size by ~20% for videos with higher source fps
 * - Level 4.0: Ensures compatibility with all modern browsers
 * - Metadata stripping (-map_metadata -1, -map_chapters -1): removes GPS/device PII before R2 upload
 */
export const FFMPEG_SETTINGS = {
  videoCodec: 'libx264',
  crf: '28',
  preset: 'slow',
  profile: 'high',
  level: '4.0',
  maxWidth: 1280,
  maxHeight: 720,
  fps: '24',
  audioCodec: 'aac',
  audioBitrate: '128k',
  movflags: '+faststart'
};

/**
 * Build FFmpeg arguments array (execFile avoids shell injection from file paths).
 * Strips global/stream metadata and chapters so smartphone GPS coordinates,
 * camera make/model, and creation timestamps are not uploaded to public R2.
 */
export function buildFfmpegArgs(inputPath: string, outputPath: string): string[] {
  return [
    '-i', inputPath,
    '-map_metadata', '-1',
    '-map_chapters', '-1',
    '-c:v', FFMPEG_SETTINGS.videoCodec,
    '-crf', FFMPEG_SETTINGS.crf,
    '-preset', FFMPEG_SETTINGS.preset,
    '-profile:v', FFMPEG_SETTINGS.profile,
    '-level', FFMPEG_SETTINGS.level,
    '-vf', `scale='min(${FFMPEG_SETTINGS.maxWidth},iw)':'min(${FFMPEG_SETTINGS.maxHeight},ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,fps=${FFMPEG_SETTINGS.fps}`,
    '-c:a', FFMPEG_SETTINGS.audioCodec,
    '-b:a', FFMPEG_SETTINGS.audioBitrate,
    '-movflags', FFMPEG_SETTINGS.movflags,
    '-y', // Overwrite output
    outputPath
  ];
}

async function optimizeVideo(index: number): Promise<void> {
  const inputPath = path.join(SOURCE_DIR, `${index}.mp4`);
  const outputPath = path.join(OUTPUT_DIR, `${index}.mp4`);

  if (!fs.existsSync(inputPath)) {
    console.log(`⏭️  Skipping ${index}.mp4 (not found)`);
    return;
  }

  const args = buildFfmpegArgs(inputPath, outputPath);

  const inputStats = fs.statSync(inputPath);
  const inputSizeMB = (inputStats.size / 1024 / 1024).toFixed(2);

  console.log(`🎬 Processing ${index}.mp4 (${inputSizeMB}MB)...`);

  try {
    await execFileAsync('ffmpeg', args);

    const outputStats = fs.statSync(outputPath);
    const outputSizeMB = (outputStats.size / 1024 / 1024).toFixed(2);
    const savings = (((inputStats.size - outputStats.size) / inputStats.size) * 100).toFixed(1);

    console.log(`   ✅ ${outputSizeMB}MB (saved ${savings}%)`);
  } catch (error) {
    console.error(`   ❌ Error processing ${index}.mp4:`, error);
  }
}

async function main() {
  console.log('🎥 Starting video optimization...\n');

  // Create output directory
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  // Process videos sequentially to avoid overwhelming CPU
  for (let i = 0; i < TOTAL_VIDEOS; i++) {
    await optimizeVideo(i);
  }

  console.log('\n✅ Video optimization complete!');
}

const isDirectRun =
  typeof process !== 'undefined' &&
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  main().catch(console.error);
}
