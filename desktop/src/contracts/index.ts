import type { ShortcutField } from './shortcut-display';

/** Shared contracts. The integration lead owns this file; coordinate changes before editing. */
export const PROVIDERS = ['OpenAI', 'Groq', 'Gemini', 'Mistral', 'OpenRouter', 'DeepSeek'] as const;
export type ApiProvider = typeof PROVIDERS[number];
export type PipelineMode = 'Thorough' | 'Direct';
export type DeepSeekReasoning = 'None' | 'Low' | 'High' | 'Max';
export const RESPONSE_MODES = ['Default', 'Brief', 'Explain steps', 'Translate to English', 'Summarize', 'Custom'] as const;
export type ResponseMode = typeof RESPONSE_MODES[number];
export interface HotkeyBinding { Modifiers: number; Key: number }
export interface AppearanceSettings {
  TransparencyPercent: number; TextOpacityPercent: number; TextSizePoints: number;
  BackgroundColor: string; TextColor: string; AccentColor: string;
}
export interface ModelSelection {
  Provider: ApiProvider; AnswerModel: string; VisionModel: string;
  Thinking: DeepSeekReasoning; AnswerTokenLimit: number | null;
}
export type ModelField = keyof ModelSelection;
export interface ModelPipelinePreference { Provider: ApiProvider; AnswerModel: string; PipelineMode: PipelineMode }
/** PascalCase names and enum strings are the existing SSK3 serialized contract. */
export interface VaultData {
  ApiKey: string; ResponseMode: ResponseMode; CustomInstruction: string;
  Capture: HotkeyBinding; Visibility: HotkeyBinding; Test: HotkeyBinding;
  SettingsShortcut: HotkeyBinding; ExitShortcut: HotkeyBinding; InputShortcut: HotkeyBinding;
  Appearance: AppearanceSettings; CommandsShown: boolean; Models: ModelSelection | null;
  PipelineMode: PipelineMode | null; ModelPipelines: ModelPipelinePreference[]; ProviderKeys: Record<ApiProvider, string>;
}
export type AppAction = 'capture' | 'test' | 'visibility' | 'settings' | 'exit' | 'input';
export type DesktopAction = AppAction | 'input-with-screenshot';
export type LinuxDesktop = 'plasma' | 'hyprland' | 'other';
export interface PixelBounds { x: number; y: number; width: number; height: number }
export interface PanelSize { Width: number; Height: number }
export interface NormalizedRegion { x: number; y: number; width: number; height: number }
/** Linux portal bounds use frame-local coordinates; Windows bounds use desktop coordinates. */
export interface CapturedFrame { jpeg: Buffer; bounds: PixelBounds }
export type ResizeEdge = 'left' | 'right' | 'top' | 'bottom' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
export type CaptureProtectionResult = 'Excluded' | 'ContentHidden' | 'Failed';
export interface HttpRequest {
  url: string; headers: Record<string, string>; body: Buffer;
  connectTimeoutMs?: number; timeoutMs?: number;
}
export interface HttpResponse { status: number; headers: Record<string, string>; body: Buffer }
export interface HttpTransport { send(request: HttpRequest, signal?: AbortSignal): Promise<HttpResponse> }
export interface ImageCropper { crop(jpeg: Buffer, region: NormalizedRegion): Promise<Buffer> }
export interface DesktopPlatform extends HttpTransport, ImageCropper {
  readonly captureSelection?: 'portal';
  startActionDispatch?(onAction: (action: DesktopAction) => void): void;
  acquireInstance(onActivate: () => void): Promise<boolean>;
  startCaptureProtection(): void;
  protectWindow(handle: Buffer): CaptureProtectionResult;
  activeMonitor(): PixelBounds;
  monitorForWindow(handle: Buffer): PixelBounds;
  captureMonitor(bounds?: PixelBounds): Promise<CapturedFrame>;
  applyShortcuts(settings: VaultData, recording: boolean, onAction: (action: DesktopAction) => void): Promise<void>;
  attachPanel(handle: Buffer, onWheel: (delta: number) => void): () => void;
  setHoverInputHeight(heightPixels: number): void;
  setPanelResizeEnabled(handle: Buffer, enabled: boolean, minimumHeight?: number): void;
  beginMove(handle: Buffer): void;
  beginResize(handle: Buffer, edge: ResizeEdge): void;
  cancelPanelInteraction(handle: Buffer): void;
  chooseColor(owner: Buffer, initialColor: string): Promise<string | null>;
  setOwnedDialogsVisible(owner: Buffer, visible: boolean): void;
  closeOwnedDialogs(owner: Buffer): void;
  protectData(plaintext: Buffer): Buffer;
  unprotectData(ciphertext: Buffer): Buffer;
  dispose(): void;
}
export type WindowsPlatform = DesktopPlatform;
export interface SettingsStore {
  load(): Promise<VaultData | null>;
  save(settings: VaultData): Promise<void>;
  loadWindowSize(): Promise<(PanelSize & { logical?: true }) | null>;
  saveWindowSize(size: PanelSize): Promise<boolean>;
  legacyPasswordVaultExists(executableDirectory?: string): Promise<boolean>;
}
export interface PipelineConfiguration {
  provider: ApiProvider; answerModel: string; visionModel: string; mode: PipelineMode;
  assessmentMode: 'standard' | 'qa'; enableQuestionCropping: boolean; enableRefusalRetry: boolean;
  imageRegionPadding: number; questionRegion: NormalizedRegion | null;
  extractionMaxOutputTokens: number; answerMaxOutputTokens: number; thinking: DeepSeekReasoning;
}
export interface ModelUsage {
  inputTokens: number | null; outputTokens: number | null; cachedInputTokens: number | null;
  cacheWriteTokens: number | null; reasoningTokens: number | null;
}
export interface PipelineEvent {
  kind: 'pipeline' | 'pipeline_usage'; requestId: string; stage: string; attempt: number;
  outcome?: string; elapsedMilliseconds?: number; code?: string; detail?: string;
  httpStatus?: number | null; provider?: ApiProvider; requestCount?: number;
  responseReceived?: boolean; usage?: ModelUsage | null;
}
export interface PipelineInput {
  jpeg: Buffer | null; typedQuestion?: string; apiKey: string; responseMode: ResponseMode;
  customInstruction: string; configuration: PipelineConfiguration; signal: AbortSignal;
  onEvent?: (event: PipelineEvent) => void;
}
export interface PipelineResult { text: string; requestId: string }
export interface PipelineRunner { run(input: PipelineInput): Promise<PipelineResult> }
export interface DisplayError { message: string; code: string; reportId: string; hint: string; logSaved: boolean }
export type Surface = 'setup' | 'answer' | 'input' | 'settings' | 'captureTest';
export type UpdateAction = 'check' | 'download' | 'install';
export interface UpdateState {
  status: 'disabled' | 'idle' | 'checking' | 'current' | 'available' | 'downloading' | 'downloaded' | 'installing' | 'error';
  version: string | null; progress: number | null; message: string;
}
export interface AppState {
  platform: 'windows' | 'linux';
  linuxDesktop?: LinuxDesktop;
  ready: boolean; surface: Surface; visible: boolean; busy: boolean; answer: string;
  error: DisplayError | null; appearance: AppearanceSettings; shortcuts: Record<AppAction, HotkeyBinding>;
  captureProtection: CaptureProtectionResult; version: string; setupLegacyNotice: boolean;
  updates: UpdateState; settingsSession: number; settingsRevision: number; settingsFocusRevision: number; settingsDirty: boolean; settingsSaving: boolean;
  settingsKeyPresence: SettingsDraft['keyPresence'] | null;
  settingsModels: ModelSelection | null; settingsModelPipelines: ModelPipelinePreference[] | null; shortcutRecovery: DisplayError | null;
}
export interface SettingsDraft {
  session: number;
  values: Omit<VaultData, 'ApiKey' | 'ProviderKeys'>;
  modelEdits?: ModelField[];
  shortcutEdits?: ShortcutField[];
  responseEdits?: ('ResponseMode' | 'CustomInstruction')[];
  appearanceEdits?: (keyof AppearanceSettings)[];
  keyPresence: Record<ApiProvider, boolean>;
  keyUpdates: Partial<Record<ApiProvider, string>>;
  pipelineUpdates: ModelPipelinePreference[];
}
export type SettingsSaveResult = 'saved' | 'busy' | 'shortcut-restore-failed' | { error: string };
export type AppCommandResult = 'clear-question' | 'copied' | void;
export type AppCommand =
  | { type: 'capture' | 'showInput' | 'toggleVisibility' | 'settings' | 'captureTest' | 'exit' | 'escape' | 'beginMove' }
  | { type: 'copyLinuxCommand'; action: DesktopAction }
  | { type: 'copyDiagnostic'; surface: 'answer' | 'input' | 'settings' | 'startup'; reportId: string }
  | { type: 'copyAnswer' }
  | { type: 'submit'; question: string; includeScreenshot: boolean }
  | { type: 'inputHeight'; height: number }
  | { type: 'recordShortcut'; recording: boolean; session: number; focusRevision: number }
  | { type: 'settingsDraftChanged'; dirty: boolean; session: number }
  | { type: 'beginResize'; edge: ResizeEdge };
export interface SetupRequest { provider: ApiProvider; apiKey: string }
export interface DesktopApi {
  getState(): Promise<AppState>;
  setup(request: SetupRequest): Promise<void>;
  command(command: AppCommand): Promise<AppCommandResult>;
  getSettingsDraft(): Promise<SettingsDraft>;
  saveSettings(draft: SettingsDraft): Promise<SettingsSaveResult>;
  discardSettings(session: number): Promise<void>;
  chooseColor(initialColor: string): Promise<string | null>;
  update(action: UpdateAction): Promise<void>;
  subscribe(listener: (state: AppState) => void): () => void;
  onScroll(listener: (delta: number) => void): () => void;
  onInputAction(listener: (submitScreenshot: boolean) => void): () => void;
}
