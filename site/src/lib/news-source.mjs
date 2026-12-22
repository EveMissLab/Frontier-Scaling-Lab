import registry from '../../news/registry.json' with {type:'json'};
import {validateNewsRegistry,projectNews} from './news-registry.mjs';
export function readNewsRegistry(){return validateNewsRegistry(structuredClone(registry));}
export function buildNewsIndex(){return projectNews(readNewsRegistry());}
