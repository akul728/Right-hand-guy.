/**
 * Badge definitions. Deliberately reward consistency and volume of *work*,
 * never sleep deprivation or marathon sessions.
 */
export type AchievementDefinition = {
  key: string;
  title: string;
  description: string;
  icon: string;
  target: number;
};

export const ACHIEVEMENTS: AchievementDefinition[] = [
  { key: "first-question", title: "First step", description: "Answer your first question", icon: "target", target: 1 },
  { key: "hundred-questions", title: "Century", description: "Answer 100 questions", icon: "layers", target: 100 },
  { key: "five-hundred", title: "Grinder", description: "Answer 500 questions", icon: "flame", target: 500 },
  { key: "first-mock", title: "Dress rehearsal", description: "Finish your first mock test", icon: "clipboard", target: 1 },
  { key: "five-mocks", title: "Match fit", description: "Finish five mock tests", icon: "clipboard", target: 5 },
  { key: "week-streak", title: "Seven straight", description: "Practise seven days in a row", icon: "flame", target: 7 },
  { key: "mistake-fixer", title: "Mistake fixer", description: "Mark 25 mistakes as revised", icon: "bug", target: 25 },
  { key: "revision-habit", title: "Spaced out", description: "Complete 50 revision reviews", icon: "repeat", target: 50 },
  { key: "note-taker", title: "In your own words", description: "Write 10 notes", icon: "notebook", target: 10 },
  { key: "deep-work", title: "Deep work", description: "Log 10 hours of study time", icon: "clock", target: 600 },
];
