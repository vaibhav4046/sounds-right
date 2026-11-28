import type { Round } from '../core/types';
import { parseRound } from './schema';
import sleep from './rounds/01-sleep.json';
import chatbots from './rounds/02-ai-chatbots.json';
import goldfish from './rounds/03-goldfish.json';
import greatWall from './rounds/04-great-wall.json';
import octopus from './rounds/05-octopus.json';
import lightning from './rounds/06-lightning.json';
import titanic from './rounds/07-titanic.json';
import harryPotter from './rounds/08-harry-potter.json';
import minecraft from './rounds/09-minecraft.json';
import sprint from './rounds/10-100m-record.json';
import youtube from './rounds/11-first-youtube-video.json';
import sharks from './rounds/12-sharks-trees.json';
import venus from './rounds/13-venus-day.json';
import bulls from './rounds/14-bulls-red.json';

const files: Record<string, unknown> = {
  '01-sleep': sleep,
  '02-ai-chatbots': chatbots,
  '03-goldfish': goldfish,
  '04-great-wall': greatWall,
  '05-octopus': octopus,
  '06-lightning': lightning,
  '07-titanic': titanic,
  '08-harry-potter': harryPotter,
  '09-minecraft': minecraft,
  '10-100m-record': sprint,
  '11-first-youtube-video': youtube,
  '12-sharks-trees': sharks,
  '13-venus-day': venus,
  '14-bulls-red': bulls,
};

export const CATALOG: Round[] = Object.entries(files).map(([name, raw]) => parseRound(raw, name));
