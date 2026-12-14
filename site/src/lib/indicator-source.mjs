import { buildObservatory } from './observation-source.mjs';
import { buildIndicatorModel,validateIndicatorModel } from './indicator-model.mjs';
export function buildIndicatorExplorer(){return validateIndicatorModel(buildIndicatorModel(buildObservatory().index));}
