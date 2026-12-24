export type GraphicsPresetId = 'auto' | 'mobile' | 'balanced' | 'high' | 'ultra';
export type ShadowQuality = 'off' | '1024' | '2048' | '4096';
export type TargetFpsCap = 30 | 60 | 120;

export interface GraphicsSettings {
  preset: GraphicsPresetId;
  resolutionScale: number; // 0.65 .. 2.0 (relative to CSS pixels, clamped to device DPR)
  shadowQuality: ShadowQuality;
  postProcessing: boolean;
  bloomStrength: number; // 0 .. 0.65
  depthOfField: boolean;
  reflections: 'standard' | 'enhanced';
  atmosphereDetail: number; // 0.4 .. 1.0 (rain/particles/clouds scale)
  targetFps: TargetFpsCap;
  adaptiveResolution: boolean;
  autoDayNightCycle: boolean;
  dayNightTime: number; // 0..24 hours (used when autoDayNightCycle is enabled or scrubbing)
}

export interface LivePerfStats {
  fps: number;
  frameMs: number;
  effectivePixelRatio: number;
  isSoftwareGl: boolean;
  drawCalls: number;
  triangles: number;
}

const STORAGE_KEY = 'vfx_football_graphics_v2';

export function detectIsMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || window.innerWidth < 768;
}

export function getPresetSettings(preset: GraphicsPresetId): GraphicsSettings {
  const isMobile = detectIsMobileDevice();
  switch (preset) {
    case 'mobile':
      return {
        preset: 'mobile',
        resolutionScale: 1.0,
        shadowQuality: 'off',
        postProcessing: false,
        bloomStrength: 0,
        depthOfField: false,
        reflections: 'standard',
        atmosphereDetail: 0.5,
        targetFps: 30,
        adaptiveResolution: false,
        autoDayNightCycle: false,
        dayNightTime: 20.5,
      };
    case 'balanced':
      return {
        preset: 'balanced',
        resolutionScale: 1.0,
        shadowQuality: '1024',
        postProcessing: false,
        bloomStrength: 0,
        depthOfField: false,
        reflections: 'standard',
        atmosphereDetail: 0.75,
        targetFps: 60,
        adaptiveResolution: false,
        autoDayNightCycle: false,
        dayNightTime: 18.2,
      };
    case 'high':
      return {
        preset: 'high',
        resolutionScale: 1.5,
        shadowQuality: '2048',
        postProcessing: false,
        bloomStrength: 0,
        depthOfField: false,
        reflections: 'enhanced',
        atmosphereDetail: 0.9,
        targetFps: 60,
        adaptiveResolution: false,
        autoDayNightCycle: false,
        dayNightTime: 18.2,
      };
    case 'ultra':
      return {
        preset: 'ultra',
        resolutionScale: 2.0,
        shadowQuality: '4096',
        postProcessing: false,
        bloomStrength: 0,
        depthOfField: false,
        reflections: 'enhanced',
        atmosphereDetail: 1.0,
        targetFps: 120,
        adaptiveResolution: false,
        autoDayNightCycle: false,
        dayNightTime: 17.8,
      };
    case 'auto':
    default:
      return {
        preset: 'auto',
        resolutionScale: isMobile ? 1.25 : 1.5,
        shadowQuality: isMobile ? '1024' : '2048',
        postProcessing: false,
        bloomStrength: 0,
        depthOfField: false,
        reflections: 'enhanced',
        atmosphereDetail: isMobile ? 0.65 : 1.0,
        targetFps: 60,
        adaptiveResolution: false,
        autoDayNightCycle: false,
        dayNightTime: 20.0,
      };
  }
}

export function loadGraphicsSettings(): GraphicsSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getPresetSettings('auto');
    const parsed = JSON.parse(raw) as Partial<GraphicsSettings>;
    const base = getPresetSettings(parsed.preset ?? 'auto');
    return {
      ...base,
      ...parsed,
    };
  } catch {
    return getPresetSettings('auto');
  }
}

export function saveGraphicsSettings(settings: GraphicsSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}
