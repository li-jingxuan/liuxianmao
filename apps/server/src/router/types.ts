import type { RecognitionDependencies } from "../image-to-lxmscore/types.ts";
import type { LogRequestError } from "../logger-types.ts";

export interface RouteDependencies {
  checkDatabase: () => void;
  isAccepting: () => boolean;
  recognition?: RecognitionDependencies;
  logRequestError?: LogRequestError;
}
