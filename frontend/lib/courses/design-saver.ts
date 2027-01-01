import { DebouncedSaver } from "@nayanjaiswal1/kit/lib/debounced-saver";
import type { DesignScene } from "@/lib/design";

type Scenes = Record<string, DesignScene>;
type SaveScene = (attemptId: string, scene: DesignScene) => Promise<{ error?: string }>;

export class DesignSceneSaver {
  private unsaved: Scenes = {};
  private readonly saver: DebouncedSaver<Scenes>;

  constructor(save: SaveScene, onError: (message: string) => void) {
    this.saver = new DebouncedSaver<Scenes>(
      async (scenes) => {
        for (const [attemptId, scene] of Object.entries(scenes)) {
          if (!scene) continue;
          const result = await save(attemptId, scene);
          if (result.error) return { ok: false, error: result.error };
        }
        return { ok: true };
      },
      {
        delayMs: 800,
        maxWaitMs: 5000,
        onError: (message, failed) => {
          this.unsaved = { ...this.unsaved, ...(failed as Scenes) };
          onError(message);
        },
      },
    );
  }

  queue(attemptId: string, scene: DesignScene): void {
    this.unsaved = Object.fromEntries(Object.entries(this.unsaved).filter(([id]) => id !== attemptId));
    this.saver.queue({ [attemptId]: scene });
  }

  async flush(): Promise<boolean> {
    const retry = this.unsaved;
    this.unsaved = {};
    if (Object.keys(retry).length > 0) this.saver.queue(retry);
    await this.saver.flush();
    return Object.keys(this.unsaved).length === 0;
  }

  flushWhenHidden(): () => void {
    const onHide = () => {
      if (document.visibilityState === "hidden") void this.flush();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }
}
