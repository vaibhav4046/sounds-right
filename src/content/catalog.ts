import type { Round } from '../core/types';
import { parseRound } from './schema';
import sleep from './rounds/01-sleep.json';
import chatbots from './rounds/02-ai-chatbots.json';
import goldfish from './rounds/03-goldfish.json';
import greatWall from './rounds/04-great-wall.json';
import octopus from './rounds/05-octopus.json';
import lightning from './rounds/06-lightning.json';

const files: Record<string, unknown> = {
  '01-sleep': sleep,
  '02-ai-chatbots': chatbots,
  '03-goldfish': goldfish,
  '04-great-wall': greatWall,
  '05-octopus': octopus,
  '06-lightning': lightning,
};

export const CATALOG: Round[] = Object.entries(files).map(([name, raw]) => parseRound(raw, name));
