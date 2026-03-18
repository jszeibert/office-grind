import type { TileKind } from "@/constants";

export interface LevelConfig {
  id: number;
  key: string;
  title: string;
  intro: string;
  outro: string;
  introButtonLabel: string;
  outroButtonLabel: string;
  boardCols: number;
  boardRows: number;
  burnoutCount: number;
  burnoutHp: number;
  islandHp: number;
  allowedTiles: TileKind[];
  weights: Partial<Record<TileKind, number>>;
}

export const LEVELS: LevelConfig[] = [
  {
    id: 1,
    key: "internship",
    title: "Internship",
    intro:
      "Endlich ist die Schule vorbei und der erste Job unterschrieben. Die Probezeit beginnt chaotisch: Mails stapeln sich, erste Meetings wirken wichtig, und zwischen Papierkram hoffst du auf Kaffee und genau eine ruhige Toilettenpause.",
    outro:
      "Die Probezeit ist geschafft. Du hast dich durch den ersten Stapel Aufgaben gebissen und dir eine kleine Auszeit verdient. Bevor der Ernst richtig losgeht, wartet schon die erste Urlaubsinsel.",
    introButtonLabel: "Probezeit beginnen",
    outroButtonLabel: "Ab in den Urlaub",
    boardCols: 6,
    boardRows: 6,
    burnoutCount: 1,
    burnoutHp: 5,
    islandHp: 10,
    allowedTiles: ["email", "coffee", "filing", "bathroom"],
    weights: {
      email: 3,
      coffee: 2,
      filing: 3,
      bathroom: 1,
    },
  },
  {
    id: 2,
    key: "junior",
    title: "Junior",
    intro:
      "Willkommen im Junior-Alltag. Jetzt kommen nicht nur mehr Aufgaben, sondern auch mehr Erwartungen: Zwischen Meetings, Plaudereien und Papierstapeln musst du lernen, den Laden zusammenzuhalten, ohne dabei selbst auszubrennen.",
    outro:
      "Du hast dich im Team festgebissen. Der Schreibtisch ist voller, die Tage laenger, aber du wirkst inzwischen so, als haettest du den Laden im Griff. Die naechste Befoerderung rueckt naeher.",
    introButtonLabel: "Junior-Alltag starten",
    outroButtonLabel: "Ab in den Urlaub",
    boardCols: 8,
    boardRows: 8,
    burnoutCount: 1,
    burnoutHp: 12,
    islandHp: 15,
    allowedTiles: ["email", "meeting", "coffee", "socialising", "filing", "bathroom"],
    weights: {
      email: 3,
      meeting: 2,
      coffee: 2,
      socialising: 1,
      filing: 2,
      bathroom: 1,
    },
  },
  {
    id: 3,
    key: "senior",
    title: "Senior",
    intro:
      "Senior zu sein klingt besser, als es sich anfuehlt. Ueberall Meetings, ueberall Verantwortung, und ploetzlich schauen alle zuerst zu dir. Wenn du jetzt noch Zeit fuer Kaffee findest, ist das fast schon Fuehrungsqualitaet.",
    outro:
      "Der Senior-Alltag hat dich nicht kleinbekommen. Trotz Burnouts, Meetings und endloser To-do-Listen stehst du noch. Mehr Heldentum braucht dieses Buero nicht mehr, jetzt ist wirklich Feierabend.",
    introButtonLabel: "Ins Senior-Chaos",
    outroButtonLabel: "Feierabend",
    boardCols: 10,
    boardRows: 10,
    burnoutCount: 2,
    burnoutHp: 15,
    islandHp: 20,
    allowedTiles: ["email", "meeting", "coffee", "socialising", "filing", "bathroom"],
    weights: {
      email: 2,
      meeting: 4,
      coffee: 2,
      socialising: 1,
      filing: 2,
      bathroom: 1,
    },
  },
];

export function getLevelConfig(levelIndex: number): LevelConfig {
  return LEVELS[Math.max(0, Math.min(levelIndex, LEVELS.length - 1))];
}
