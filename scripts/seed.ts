import { loadEnv } from "./_env";

loadEnv();

/* eslint-disable no-console */
async function main() {
  const { eq, sql } = await import("drizzle-orm");
  const { getDb } = await import("../src/lib/db");
  const schema = await import("../src/lib/db/schema");
  const { SUBJECT_SEED } = await import("../src/lib/db/seed/taxonomy");
  const { QUESTION_SEED } = await import("../src/lib/db/seed/questions");
  const { FORMULA_SEED, DEFAULT_HABITS } = await import("../src/lib/db/seed/formulas");
  const { importQuestions } = await import("../src/lib/questions/import");
  const { hashPassword } = await import("../src/lib/auth/password");

  const db = await getDb();
  console.log("[seed] connected");

  // ---------------------------------------------------------------- taxonomy
  const chapterIdBySlug = new Map<string, string>();
  const subjectIdByCode = new Map<string, string>();

  for (const [sIdx, subject] of SUBJECT_SEED.entries()) {
    const [subjectRow] = await db
      .insert(schema.subjects)
      .values({
        code: subject.code,
        name: subject.name,
        color: subject.color,
        icon: subject.icon,
        sortOrder: sIdx,
      })
      .onConflictDoUpdate({
        target: schema.subjects.code,
        set: { name: subject.name, color: subject.color, icon: subject.icon, sortOrder: sIdx },
      })
      .returning({ id: schema.subjects.id });
    subjectIdByCode.set(subject.code, subjectRow.id);

    for (const [cIdx, chapter] of subject.chapters.entries()) {
      const [chapterRow] = await db
        .insert(schema.chapters)
        .values({
          subjectId: subjectRow.id,
          name: chapter.name,
          slug: chapter.slug,
          classLevel: chapter.classLevel,
          weightage: chapter.weightage,
          sortOrder: cIdx,
        })
        .onConflictDoUpdate({
          target: [schema.chapters.subjectId, schema.chapters.slug],
          set: {
            name: chapter.name,
            classLevel: chapter.classLevel,
            weightage: chapter.weightage,
            sortOrder: cIdx,
          },
        })
        .returning({ id: schema.chapters.id });
      chapterIdBySlug.set(`${subject.code}:${chapter.slug}`, chapterRow.id);

      for (const [tIdx, topic] of chapter.topics.entries()) {
        const slug = topic
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "");
        await db
          .insert(schema.topics)
          .values({ chapterId: chapterRow.id, name: topic, slug, sortOrder: tIdx })
          .onConflictDoNothing();
      }
    }
  }
  console.log(`[seed] taxonomy ready: ${SUBJECT_SEED.length} subjects, ${chapterIdBySlug.size} chapters`);

  // --------------------------------------------------------------- questions
  const importResult = await importQuestions(
    db,
    QUESTION_SEED.map((q) => ({
      exam: q.exam,
      subject: q.subject,
      chapter: SUBJECT_SEED.find((s) => s.code === q.subject)?.chapters.find((c) => c.slug === q.chapter)?.name ??
        q.chapter,
      topic: q.topic ?? null,
      question_type: q.type,
      difficulty: q.difficulty,
      question_text: q.text,
      options: q.options ?? [],
      correct_answer: q.answer,
      tolerance: q.tolerance ?? null,
      solution: q.solution,
      concepts: q.concepts,
      tags: ["demo"],
      source: "JEE Study OS demo bank",
    })),
    { sourceType: "demo", defaultSource: "JEE Study OS demo bank", createMissingTaxonomy: false },
  );
  console.log(
    `[seed] questions -> inserted ${importResult.inserted}, duplicates ${importResult.duplicates}, failed ${importResult.failed}`,
  );
  if (importResult.errors.length) console.log("[seed] question errors:", importResult.errors.slice(0, 5));

  // ---------------------------------------------------------------- formulas
  let formulaCount = 0;
  for (const formula of FORMULA_SEED) {
    const subjectId = subjectIdByCode.get(formula.subject)!;
    const chapterId = chapterIdBySlug.get(`${formula.subject}:${formula.chapter}`) ?? null;
    const existing = await db
      .select({ id: schema.formulas.id })
      .from(schema.formulas)
      .where(sql`${schema.formulas.subjectId} = ${subjectId} and ${schema.formulas.title} = ${formula.title}`)
      .limit(1);
    if (existing.length) continue;
    await db.insert(schema.formulas).values({
      subjectId,
      chapterId,
      topic: formula.topic,
      title: formula.title,
      expression: formula.expression,
      description: formula.description ?? null,
      tags: formula.tags ?? [],
      source: "Standard textbook relation",
    });
    formulaCount += 1;
  }
  console.log(`[seed] formulas inserted: ${formulaCount}`);

  // -------------------------------------------------------------- demo user
  if (process.env.SEED_DEMO_USER === "false") {
    console.log("[seed] skipping demo user");
    process.exit(0);
  }

  const demoEmail = "demo@jeestudyos.app";
  const existingUser = await db.select().from(schema.users).where(eq(schema.users.email, demoEmail)).limit(1);
  if (existingUser.length) {
    console.log("[seed] demo user already exists — skipping demo data");
    process.exit(0);
  }

  const [demoUser] = await db
    .insert(schema.users)
    .values({ email: demoEmail, passwordHash: await hashPassword("demo1234"), role: "admin" })
    .returning({ id: schema.users.id });

  const examDate = new Date();
  examDate.setDate(examDate.getDate() + 128);
  const startedPrep = new Date();
  startedPrep.setDate(startedPrep.getDate() - 146);

  await db.insert(schema.profiles).values({
    userId: demoUser.id,
    name: "Demo Student",
    classLevel: "12",
    targetExam: "both",
    examDate: examDate.toISOString().slice(0, 10),
    prepLevel: "intermediate",
    dailyStudyMinutes: 300,
    targetScore: 250,
    targetRank: 2000,
    onboardingCompleted: true,
    startedPrepOn: startedPrep.toISOString().slice(0, 10),
  });
  await db.insert(schema.userSettings).values({ userId: demoUser.id });

  for (const [i, habit] of DEFAULT_HABITS.entries()) {
    await db.insert(schema.habits).values({ userId: demoUser.id, ...habit, sortOrder: i });
  }
  const habitRows = await db.select().from(schema.habits).where(eq(schema.habits.userId, demoUser.id));

  await db.insert(schema.exams).values([
    { userId: demoUser.id, name: "JEE Main (Session 1)", examDate, isPrimary: true, target: "250+ marks", color: "indigo" },
    {
      userId: demoUser.id,
      name: "School Pre-Board",
      examDate: new Date(Date.now() + 26 * 86400000),
      color: "amber",
    },
  ]);

  const allQuestions = await db
    .select({
      id: schema.questions.id,
      subjectId: schema.questions.subjectId,
      chapterId: schema.questions.chapterId,
      difficulty: schema.questions.difficulty,
      correctAnswer: schema.questions.correctAnswer,
      questionType: schema.questions.questionType,
    })
    .from(schema.questions);

  const accuracyBySubject: Record<string, number> = {
    [subjectIdByCode.get("physics")!]: 0.62,
    [subjectIdByCode.get("chemistry")!]: 0.79,
    [subjectIdByCode.get("mathematics")!]: 0.68,
  };

  let attemptCount = 0;
  const mistakeMap = new Map<string, { count: number; last: Date; type: string }>();
  const mistakeTypes = ["conceptual", "calculation", "careless", "formula", "time-pressure", "misread"];

  // 18 days of realistic-looking practice history for the demo account.
  for (let dayOffset = 18; dayOffset >= 0; dayOffset -= 1) {
    if (dayOffset % 7 === 3) continue; // a rest day each week
    const day = new Date();
    day.setDate(day.getDate() - dayOffset);
    day.setHours(17, 30, 0, 0);

    const sessionQuestionCount = 6 + ((dayOffset * 3) % 7);
    const picked = allQuestions
      .slice()
      .sort(() => Math.random() - 0.5)
      .slice(0, sessionQuestionCount);
    if (picked.length === 0) break;

    const subjectId = picked[0].subjectId;
    const [session] = await db
      .insert(schema.practiceSessions)
      .values({
        userId: demoUser.id,
        mode: dayOffset % 5 === 0 ? "timed" : "practice",
        title: "Demo practice session",
        subjectId,
        questionCount: picked.length,
        status: "completed",
        startedAt: day,
        completedAt: new Date(day.getTime() + picked.length * 90_000),
      })
      .returning({ id: schema.practiceSessions.id });

    let correct = 0;
    for (const [idx, q] of picked.entries()) {
      const targetAccuracy = accuracyBySubject[q.subjectId] ?? 0.7;
      const difficultyPenalty = q.difficulty === "hard" ? 0.18 : q.difficulty === "easy" ? -0.08 : 0;
      const isCorrect = Math.random() < targetAccuracy - difficultyPenalty;
      const timeTaken = Math.round(60 + Math.random() * 150 + (q.difficulty === "hard" ? 60 : 0));
      const attemptedAt = new Date(day.getTime() + idx * 95_000);
      if (isCorrect) correct += 1;

      const selected = isCorrect
        ? q.correctAnswer
        : q.questionType === "numerical"
          ? String(Number(q.correctAnswer) + 1)
          : ["A", "B", "C", "D"].filter((k) => k !== q.correctAnswer)[Math.floor(Math.random() * 3)];

      const mistakeType = isCorrect ? null : mistakeTypes[Math.floor(Math.random() * mistakeTypes.length)];

      await db.insert(schema.questionAttempts).values({
        userId: demoUser.id,
        questionId: q.id,
        sessionId: session.id,
        selectedAnswer: selected,
        isCorrect,
        timeTakenSeconds: timeTaken,
        confidence: isCorrect ? "sure" : "unsure",
        mistakeType,
        mode: "practice",
        attemptedAt,
      });
      await db.insert(schema.practiceSessionQuestions).values({
        sessionId: session.id,
        questionId: q.id,
        position: idx,
        selectedAnswer: selected,
        isCorrect,
        timeTakenSeconds: timeTaken,
        status: "answered",
        answeredAt: attemptedAt,
      });
      attemptCount += 1;

      if (!isCorrect) {
        const prev = mistakeMap.get(q.id);
        mistakeMap.set(q.id, {
          count: (prev?.count ?? 0) + 1,
          last: attemptedAt,
          type: mistakeType ?? "other",
        });
      }
    }

    const accuracy = picked.length ? (correct / picked.length) * 100 : 0;
    await db
      .update(schema.practiceSessions)
      .set({
        correct,
        incorrect: picked.length - correct,
        accuracy,
        score: correct * 4 - (picked.length - correct),
        maxScore: picked.length * 4,
        durationSeconds: picked.length * 95,
      })
      .where(eq(schema.practiceSessions.id, session.id));

    await db.insert(schema.studySessions).values({
      userId: demoUser.id,
      type: "practice",
      subjectId,
      topic: "Practice session",
      minutes: Math.round((picked.length * 95) / 60),
      startedAt: day,
      endedAt: new Date(day.getTime() + picked.length * 95_000),
    });
    await db.insert(schema.studySessions).values({
      userId: demoUser.id,
      type: "pomodoro",
      subjectId,
      topic: "Focused revision",
      minutes: 25 + (dayOffset % 3) * 25,
      startedAt: new Date(day.getTime() - 3 * 3600_000),
      endedAt: new Date(day.getTime() - 2 * 3600_000),
    });

    for (const habit of habitRows) {
      if (habit.key === "mock" && dayOffset % 7 !== 1) continue;
      if (habit.key === "notes" && dayOffset % 2 === 0) continue;
      await db
        .insert(schema.habitEntries)
        .values({
          userId: demoUser.id,
          habitId: habit.id,
          entryDate: day.toISOString().slice(0, 10),
          completed: true,
        })
        .onConflictDoNothing();
    }
  }

  for (const [questionId, info] of mistakeMap.entries()) {
    await db
      .insert(schema.mistakes)
      .values({
        userId: demoUser.id,
        questionId,
        mistakeType: info.type,
        timesIncorrect: info.count,
        lastAttemptedAt: info.last,
        nextReviewAt: new Date(Date.now() + 86400000),
      })
      .onConflictDoNothing();
  }
  console.log(`[seed] demo attempts: ${attemptCount}, mistakes: ${mistakeMap.size}`);

  // Tasks
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  await db.insert(schema.tasks).values([
    {
      userId: demoUser.id,
      title: "Solve 25 Electrostatics questions",
      subjectId: subjectIdByCode.get("physics")!,
      chapterId: chapterIdBySlug.get("physics:electrostatics") ?? null,
      priority: "high",
      dueDate: today,
      estimatedMinutes: 60,
      actionHref: "/practice/new?subject=physics&chapter=electrostatics&count=25",
    },
    {
      userId: demoUser.id,
      title: "Revise Chemical Bonding notes",
      subjectId: subjectIdByCode.get("chemistry")!,
      chapterId: chapterIdBySlug.get("chemistry:chemical-bonding") ?? null,
      priority: "medium",
      dueDate: today,
      estimatedMinutes: 45,
      actionHref: "/learn/revision",
    },
    {
      userId: demoUser.id,
      title: "20 Integration problems (timed)",
      subjectId: subjectIdByCode.get("mathematics")!,
      chapterId: chapterIdBySlug.get("mathematics:integration") ?? null,
      priority: "high",
      dueDate: today,
      estimatedMinutes: 40,
      actionHref: "/practice/new?subject=mathematics&chapter=integration&count=20&mode=timed",
    },
    {
      userId: demoUser.id,
      title: "Full JEE Main mock test",
      priority: "medium",
      dueDate: tomorrow,
      estimatedMinutes: 180,
      actionHref: "/practice/mock",
    },
  ]);

  // Notes + flashcards (clearly marked as demo content)
  await db.insert(schema.notes).values([
    {
      userId: demoUser.id,
      title: "Kirchhoff's laws — quick recap",
      content:
        "KCL: algebraic sum of currents at a junction is zero (charge conservation).\nKVL: algebraic sum of potential differences around a closed loop is zero (energy conservation).\n\nSign convention: drop potential when moving through a resistor along the current; rise when passing from - to + inside a battery.\n\nCommon slip: forgetting internal resistance of the cell in loop equations.",
      subjectId: subjectIdByCode.get("physics")!,
      chapterId: chapterIdBySlug.get("physics:current-electricity") ?? null,
      tags: ["circuits", "demo"],
      isPinned: true,
      isDemo: true,
    },
    {
      userId: demoUser.id,
      title: "Integration — substitution checklist",
      content:
        "1. Spot the inner function whose derivative is present.\n2. Trig substitutions: a² - x² → x = a sinθ, a² + x² → x = a tanθ, x² - a² → x = a secθ.\n3. For rational functions, try partial fractions before anything clever.\n4. Definite integrals: change limits when you change the variable.",
      subjectId: subjectIdByCode.get("mathematics")!,
      chapterId: chapterIdBySlug.get("mathematics:integration") ?? null,
      tags: ["calculus", "demo"],
      isDemo: true,
    },
  ]);

  const [deck] = await db
    .insert(schema.flashcardDecks)
    .values({ userId: demoUser.id, name: "High-yield formulas", description: "Demo deck", color: "indigo" })
    .returning({ id: schema.flashcardDecks.id });

  await db.insert(schema.flashcards).values([
    {
      userId: demoUser.id,
      deckId: deck.id,
      front: "Escape velocity from a planet of mass M, radius R",
      back: "v = √(2GM/R) — independent of the escaping body's mass.",
      subjectId: subjectIdByCode.get("physics")!,
      tags: ["gravitation", "demo"],
      isDemo: true,
    },
    {
      userId: demoUser.id,
      deckId: deck.id,
      front: "Relation between Kp and Kc",
      back: "Kp = Kc(RT)^Δn where Δn = moles of gaseous products − reactants.",
      subjectId: subjectIdByCode.get("chemistry")!,
      tags: ["equilibrium", "demo"],
      isDemo: true,
    },
    {
      userId: demoUser.id,
      deckId: deck.id,
      front: "Integrating factor for dy/dx + Py = Q",
      back: "IF = e^(∫P dx); solution: y·IF = ∫Q·IF dx + C.",
      subjectId: subjectIdByCode.get("mathematics")!,
      tags: ["differential equations", "demo"],
      isDemo: true,
    },
  ]);

  // Revision queue entries
  await db.insert(schema.revisionItems).values([
    {
      userId: demoUser.id,
      itemType: "chapter",
      title: "Electrostatics",
      subjectId: subjectIdByCode.get("physics")!,
      chapterId: chapterIdBySlug.get("physics:electrostatics") ?? null,
      dueAt: new Date(),
      intervalDays: 3,
      repetitions: 2,
      confidence: 3,
    },
    {
      userId: demoUser.id,
      itemType: "chapter",
      title: "Chemical Bonding & Molecular Structure",
      subjectId: subjectIdByCode.get("chemistry")!,
      chapterId: chapterIdBySlug.get("chemistry:chemical-bonding") ?? null,
      dueAt: new Date(Date.now() - 86400000),
      intervalDays: 5,
      repetitions: 3,
      confidence: 4,
    },
    {
      userId: demoUser.id,
      itemType: "chapter",
      title: "Integration",
      subjectId: subjectIdByCode.get("mathematics")!,
      chapterId: chapterIdBySlug.get("mathematics:integration") ?? null,
      dueAt: new Date(Date.now() + 2 * 86400000),
      intervalDays: 2,
      repetitions: 1,
      confidence: 2,
    },
  ]);

  console.log("[seed] demo account ready → demo@jeestudyos.app / demo1234");
  process.exit(0);
}

main().catch((error) => {
  console.error("[seed] failed:", error);
  process.exit(1);
});
